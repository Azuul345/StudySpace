using Microsoft.EntityFrameworkCore;
using StudySpace.Application.ContentPacks;
using StudySpace.Application.Path;
using StudySpace.Infrastructure.Persistence;

namespace StudySpace.Api.Endpoints;

public sealed record CompletePartRequest(string? StepId, string? Part, bool? Skipped, int? AttemptId = null);

/// The guided path: steps from verified packs, per-part status, and the exact next part.
public static class PathEndpoints
{
    public static void MapPath(this RouteGroupBuilder api)
    {
        api.MapGet("/exams/{code}/path", GetPath);
        api.MapPost("/exams/{code}/path/complete", Complete);
    }

    private static async Task<IResult> GetPath(string code, StudySpaceDbContext db, CancellationToken ct)
    {
        var (exam, error) = await ProgressEndpoints.FindExam(code, db, ct);
        return exam is null ? error! : Results.Ok(await Load(exam.Id, db, ct));
    }

    private static async Task<IResult> Complete(string code, CompletePartRequest? request, StudySpaceDbContext db, TimeProvider clock, CancellationToken ct)
    {
        var (exam, error) = await ProgressEndpoints.FindExam(code, db, ct);
        if (exam is null)
        {
            return error!;
        }

        if (request?.StepId is not { Length: > 0 and <= 100 } stepId || !PathParts.IsKnown(request.Part))
        {
            return Results.Problem(statusCode: 400, title: "Invalid request.", detail: "stepId and a known part are required.");
        }

        var part = request.Part!;
        var step = await VerifiedSteps(exam.Id, db).FirstOrDefaultAsync(s => s.Slug == stepId, ct);
        if (step is null)
        {
            return Results.Problem(statusCode: 404, title: "Step not found.");
        }

        var rows = await db.PathProgress.Where(p => p.StepId == step.Id).ToListAsync(ct);
        var existing = rows.FirstOrDefault(r => r.Part == part);
        var skipped = request.Skipped ?? false;
        var hasServices = (await StepsWithServices(exam.Id, [step], db, ct)).Contains(step.Id);
        if (part == PathParts.Services && !hasServices)
        {
            return Results.Problem(statusCode: 400, title: "Invalid request.", detail: "This step has no services part.");
        }

        var isMix = await AttemptCreation.IsMixStep(db, exam.Id, stepId, ct);
        if (isMix && part != PathParts.Check)
        {
            return Results.Problem(statusCode: 400, title: "Invalid request.", detail: "The final mix step has only its check.");
        }

        var input = new StepInput(step.Slug, step.Title, step.PassMarkPercent, rows.Select(ToRecord).ToList(), hasServices, isMix);
        if (existing is null && !PathState.IsUnlocked(input, part))
        {
            return Results.Problem(statusCode: 409, title: "Part is locked.", detail: "Finish or skip the earlier parts first.");
        }

        // The check score is never taken from the client: the server grades the finished check attempt.
        int? score = null;
        if (part == PathParts.Check && !skipped)
        {
            var (graded, scoreError) = await CheckScore(db, exam.Id, stepId, request.AttemptId, ct);
            if (scoreError is not null)
            {
                return scoreError;
            }

            score = graded;
        }

        if (existing is null)
        {
            db.PathProgress.Add(new PathProgressEntity
            {
                StepId = step.Id, Part = part, Skipped = skipped, CompletedAt = clock.GetUtcNow(),
                BestCheckScore = score is { } s ? CheckGate.Best(null, s) : null,
            });
            await db.SaveChangesAsync(ct);
        }
        else if ((existing.Skipped && !skipped) || score is not null)
        {
            existing.Skipped = skipped && existing.Skipped; // finishing a part that was skipped earlier
            if (score is { } s)
            {
                existing.BestCheckScore = CheckGate.Best(existing.BestCheckScore, s);
            }

            await db.SaveChangesAsync(ct);
        }

        await CreditPassedSteps(db, exam.Id, clock, ct);
        return Results.Ok(await Load(exam.Id, db, ct));
    }

    /// A step check also counts as passed once enough of the step's questions were right the last time they were
    /// answered, in any practice. Stored, so a later wrong answer does not take it back. Call after answers are saved.
    /// Only steps whose check is open are credited, and never the final mix: it needs a real check.
    internal static async Task CreditPassedSteps(StudySpaceDbContext db, int examId, TimeProvider clock, CancellationToken ct)
    {
        var steps = await VerifiedSteps(examId, db).ToListAsync(ct);
        if (steps.Count == 0)
        {
            return;
        }

        var ids = steps.Select(s => s.Id).ToList();
        var progress = (await db.PathProgress.Where(p => ids.Contains(p.StepId)).ToListAsync(ct)).ToLookup(p => p.StepId);
        var topicIds = await db.Topics.Where(t => t.ExamId == examId).ToDictionaryAsync(t => t.Slug, t => t.Id, ct);
        var counted = await CountedQuestions(examId, db, ct);
        var withServices = await StepsWithServices(examId, steps, db, ct);

        foreach (var step in steps)
        {
            var topics = (System.Text.Json.JsonSerializer.Deserialize<List<string>>(step.TopicIdsJson) ?? [])
                .Where(topicIds.ContainsKey).Select(slug => topicIds[slug]).ToHashSet();
            var mine = counted.Where(q => topics.Contains(q.TopicId)).ToList();
            if (mine.Count == 0)
            {
                continue;
            }

            var score = CheckGate.Score(mine.Count(q => q.Correct), mine.Count);
            if (!CheckGate.Passed(score, step.PassMarkPercent) || await AttemptCreation.IsMixStep(db, examId, step.Slug, ct))
            {
                continue;
            }

            var check = progress[step.Id].FirstOrDefault(p => p.Part == PathParts.Check);
            if (check is null)
            {
                var input = new StepInput(step.Slug, step.Title, step.PassMarkPercent, progress[step.Id].Select(ToRecord).ToList(), withServices.Contains(step.Id));
                if (!PathState.IsUnlocked(input, PathParts.Check))
                {
                    continue;
                }

                db.PathProgress.Add(new PathProgressEntity { StepId = step.Id, Part = PathParts.Check, CompletedAt = clock.GetUtcNow(), BestCheckScore = score });
            }
            else if (check.Skipped || check.BestCheckScore is not { } best || !CheckGate.Passed(best, step.PassMarkPercent))
            {
                check.Skipped = false;
                check.BestCheckScore = CheckGate.Best(check.BestCheckScore, score);
            }
        }

        await db.SaveChangesAsync(ct);
    }

    /// Percent correct of a finished check attempt of this step. Unanswered questions count as wrong.
    private static async Task<(int?, IResult?)> CheckScore(StudySpaceDbContext db, int examId, string stepId, int? attemptId, CancellationToken ct)
    {
        if (attemptId is null)
        {
            return (null, Results.Problem(statusCode: 400, title: "Invalid request.", detail: "attemptId is required to complete the check."));
        }

        var attempt = await db.Attempts.Include(a => a.Questions).FirstOrDefaultAsync(a => a.Id == attemptId && a.ExamId == examId, ct);
        if (attempt is null)
        {
            return (null, Results.Problem(statusCode: 404, title: "Attempt not found."));
        }

        var pool = await AttemptCreation.StepPoolIds(db, examId, stepId, ct, includeRetired: true);
        var ids = attempt.Questions.Select(q => q.QuestionId).ToList();
        if (attempt.Form != AttemptCreation.CheckForm || pool is null || ids.Count == 0 || ids.Any(id => !pool.Contains(id)))
        {
            return (null, Results.Problem(statusCode: 400, title: "Not a check for this step.", detail: "The attempt must be a step check for this step."));
        }

        if (attempt.FinishedAt is null)
        {
            return (null, Results.Problem(statusCode: 409, title: "The check is not finished.", detail: "Finish the attempt first."));
        }

        var correct = await db.AnswerRecords.CountAsync(a => a.AttemptId == attempt.Id && a.IsCorrect, ct);
        return (CheckGate.Score(correct, ids.Count), null);
    }

    private static IQueryable<PathStepEntity> VerifiedSteps(int examId, StudySpaceDbContext db) =>
        db.PathSteps.Where(s => s.ExamId == examId)
            .Join(db.ContentPacks.Where(p => p.VerificationStatus == VerificationStatus.Verified), s => s.PackId, p => p.Id, (s, _) => s);

    /// Ids of the steps whose topics have at least one card in the services deck (from a verified pack).
    private static async Task<HashSet<int>> StepsWithServices(int examId, IReadOnlyList<PathStepEntity> steps, StudySpaceDbContext db, CancellationToken ct)
    {
        var slugs = (await db.Flashcards
            .Where(f => f.ExamId == examId && f.Deck == FlashcardDecks.Services)
            .Join(db.ContentPacks.Where(p => p.VerificationStatus == VerificationStatus.Verified), f => f.PackId, p => p.Id, (f, _) => f)
            .Join(db.Topics, f => f.TopicId, t => (int?)t.Id, (_, t) => t.Slug)
            .Distinct().ToListAsync(ct)).ToHashSet();
        return steps
            .Where(s => (System.Text.Json.JsonSerializer.Deserialize<List<string>>(s.TopicIdsJson) ?? []).Any(slugs.Contains))
            .Select(s => s.Id).ToHashSet();
    }

    private static PartRecord ToRecord(PathProgressEntity r) => new(r.Part, r.Skipped, r.BestCheckScore);

    private static async Task<object> Load(int examId, StudySpaceDbContext db, CancellationToken ct)
    {
        var steps = await VerifiedSteps(examId, db).OrderBy(s => s.SortOrder).ToListAsync(ct);
        var ids = steps.Select(s => s.Id).ToList();
        var progress = (await db.PathProgress.Where(p => ids.Contains(p.StepId)).ToListAsync(ct)).ToLookup(p => p.StepId);
        var topicIds = (await db.Topics.Where(t => t.ExamId == examId).Select(t => new { t.Slug, t.Id }).ToListAsync(ct))
            .ToDictionary(t => t.Slug, t => t.Id);
        var topicsByStep = steps.ToDictionary(s => s.Slug, s =>
            (System.Text.Json.JsonSerializer.Deserialize<List<string>>(s.TopicIdsJson) ?? [])
                .Where(topicIds.ContainsKey).Select(slug => topicIds[slug]).ToList());
        var counted = await CountedQuestions(examId, db, ct);
        var withServices = await StepsWithServices(examId, steps, db, ct);
        var code = await db.Exams.Where(e => e.Id == examId).Select(e => e.Code).SingleAsync(ct);
        var view = PathState.Build(steps
            .Select(s => new StepInput(s.Slug, s.Title, s.PassMarkPercent, progress[s.Id].Select(ToRecord).ToList(), withServices.Contains(s.Id))).ToList(), PathState.ExpectedStepsFor(code));

        return new
        {
            steps = view.Steps.Select(s => new
            {
                id = s.Slug, title = s.Title, topicIds = topicsByStep[s.Slug], passMarkPercent = s.PassMarkPercent,
                parts = s.Parts.Select(p => new { part = p.Part, status = p.Status }),
                percent = s.Percent, bestCheckScore = s.BestCheckScore, complete = s.Complete,
                status = s.Status, warnOnContinue = s.WarnOnContinue,
                questions = QuestionCounts(counted.Where(q => topicsByStep[s.Slug].Contains(q.TopicId)).ToList()),
                areas = AreaCounts(counted.Where(q => topicsByStep[s.Slug].Contains(q.TopicId)).ToList()),
            }),
            overallPercent = view.OverallPercent,
            stepsDone = view.StepsDone, stepsTotal = view.StepsTotal, stepsExpected = view.StepsExpected,
            percentToGo = view.PercentToGo, saaReady = view.SaaReady,
            next = view.Next is null ? null : new { stepId = view.Next.StepId, part = view.Next.Part },
        };
    }

    private sealed record Counted(int TopicId, string Section, bool Correct, bool Answered, string? Area);

    /// Per study area (a question's first tag): how many were ever answered, and how many of those were right last time.
    private static IEnumerable<object> AreaCounts(IReadOnlyList<Counted> questions) => questions
        .Where(q => q.Area is not null)
        .GroupBy(q => q.Area!)
        .Select(g => (object)new { area = g.Key, total = g.Count(), answered = g.Count(q => q.Answered), correct = g.Count(q => q.Correct) });

    private const string OtherSection = "other";
    private static readonly string[] Sections = [PathParts.Single, PathParts.Multi, PathParts.Scenario, PathParts.Check, OtherSection];

    /// Every verified question of the exam (retired ones are filtered out) with the section it belongs to and whether
    /// its latest confirmed answer was correct. "check" holds the questions kept back for the step check.
    private static async Task<List<Counted>> CountedQuestions(int examId, StudySpaceDbContext db, CancellationToken ct)
    {
        var questions = await db.Questions
            .Where(q => q.ExamId == examId && q.VerificationStatus == VerificationStatus.Verified)
            .Select(q => new { q.Id, q.TopicId, q.Part, q.Type, q.CheckPool, q.TagsJson })
            .ToListAsync(ct);
        // Ordered in memory: SQLite cannot compare DateTimeOffset.
        var latest = (await db.AnswerRecords.Where(a => a.Confirmed)
                .Join(db.Questions.Where(q => q.ExamId == examId), a => a.QuestionId, q => q.Id, (a, _) => a)
                .Select(a => new { a.Id, a.QuestionId, a.AnsweredAt, a.IsCorrect }).ToListAsync(ct))
            .GroupBy(a => a.QuestionId)
            .ToDictionary(g => g.Key, g => g.OrderBy(a => a.AnsweredAt).ThenBy(a => a.Id).Last().IsCorrect);

        return questions.Select(q =>
        {
            var part = q.Part ?? (q.Type == "matching" ? PathParts.Multi : OtherSection);
            var section = q.CheckPool ? PathParts.Check : Sections.Contains(part) ? part : OtherSection;
            var area = System.Text.Json.JsonSerializer.Deserialize<List<string>>(q.TagsJson)?.FirstOrDefault();
            return new Counted(q.TopicId, section, latest.GetValueOrDefault(q.Id), latest.ContainsKey(q.Id), area);
        }).ToList();
    }

    /// The step's numbers. Each question is in exactly one section, so the sections add up to the total.
    private static object QuestionCounts(IReadOnlyList<Counted> questions) => new
    {
        total = questions.Count,
        correct = questions.Count(q => q.Correct),
        sections = Sections
            .Select(part => new { part, total = questions.Count(q => q.Section == part), correct = questions.Count(q => q.Section == part && q.Correct) })
            .Where(x => x.part != OtherSection || x.total > 0),
    };
}
