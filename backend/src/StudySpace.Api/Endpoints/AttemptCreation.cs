using Microsoft.EntityFrameworkCore;
using System.Text.Json;
using StudySpace.Application.ContentPacks;
using StudySpace.Application.Path;
using StudySpace.Application.Practice;
using StudySpace.Domain.Bank;
using StudySpace.Domain.Progress;
using StudySpace.Infrastructure.Persistence;

namespace StudySpace.Api.Endpoints;

public sealed record CreateAttemptRequest(string? ExamCode, string? Form, int? TopicId, int? DomainId, int? ScenarioId, int? Count, string? StepId = null, string? Part = null);

/// Starts a practice attempt (REQ-PRAC-001..005). Only questions from verified packs are ever picked (REQ-IMP-003).
internal static class AttemptCreation
{
    private const int ExamQuestions = 65;
    private const int ExamSeconds = 130 * 60;
    private const int MaxCount = 100;
    private const int CheckQuestions = 60;
    private const int MixPreviewQuestions = 10;
    private const int MaxMissedOnTop = 4;
    private static readonly string[] Forms = ["full", "drill", "daily", "bank", "scenario", "path"];
    private static readonly Dictionary<string, int> PathPartSizes = new() { ["single"] = 8, ["multi"] = 6, ["scenario"] = 6 };
    public const string CheckForm = "check";
    private const string MissedPart = "missed"; // practice only, not a part of the path

    private sealed record Row(int Id, int TopicId, int DomainId, int? ScenarioId);

    public static async Task<IResult> Create(CreateAttemptRequest? request, StudySpaceDbContext db, TimeProvider clock, CancellationToken ct)
    {
        var form = request?.Form;
        if (request is null || form is null || !Forms.Contains(form))
        {
            return Bad($"form must be one of: {string.Join(", ", Forms)}.");
        }

        if (string.IsNullOrWhiteSpace(request.ExamCode))
        {
            return Bad("examCode is required.");
        }

        var exam = await db.Exams.FirstOrDefaultAsync(e => e.Code == request.ExamCode, ct);
        if (exam is null)
        {
            return Results.Problem(statusCode: 404, title: "Exam not found.");
        }

        var count = request.Count;
        var (min, max, fallback) = form == "daily" ? (10, 15, 12) : (1, MaxCount, form == "drill" ? 10 : 20);
        if (count is not null && (count < min || count > max))
        {
            return Bad($"count must be between {min} and {max}.");
        }

        var now = clock.GetUtcNow();
        var seed = Seed(now);
        var rows = await LoadVerified(db, exam.Id, ct);
        List<int> ids;

        switch (form)
        {
            case "drill":
                if (request.TopicId is null && request.DomainId is null)
                {
                    return Bad("A drill needs a topicId or a domainId.");
                }

                var chosen = rows.Where(r => request.TopicId is { } t ? r.TopicId == t : r.DomainId == request.DomainId);
                ids = chosen.Select(r => r.Id).OrderBy(id => id).OrderBy(_ => Random.Shared.Next()).Take(count ?? fallback).ToList();
                break;
            case "path":
                var (pathIds, pathError) = request.Part == PathParts.Check
                    ? await StepCheckQuestions(db, exam.Id, request.StepId, seed, ct)
                    : request.Part == MissedPart
                        ? await MissedQuestions(db, exam.Id, request.StepId, seed, ct)
                        : await PathPartQuestions(db, exam.Id, request.StepId, request.Part, seed, ct);
                if (pathError is not null)
                {
                    return pathError;
                }

                ids = pathIds!;
                break;
            case "scenario":
                if (request.ScenarioId is null)
                {
                    return Bad("A scenario attempt needs a scenarioId.");
                }

                ids = rows.Where(r => r.ScenarioId == request.ScenarioId).Select(r => r.Id).OrderBy(id => id).ToList();
                break;
            case "bank":
                // StepId and Part narrow it to one weak-spot group. Without a count, "all" really is all of them.
                var (banked, _) = await ActiveBank.Load(db, exam.Id, ct);
                var oldest = banked
                    .Where(q => (request.StepId is null || q.StepId == request.StepId) && (request.Part is null || q.Part == request.Part))
                    .Select(q => q.QuestionId).OrderBy(id => id).Take(count ?? int.MaxValue);
                ids = QuestionRotation.Shuffle(oldest, new Random(seed)).ToList();
                break;
            case "daily":
                ids = DailyDrillPlanner.Plan(await DailyPools(db, exam.Id, rows, now, ct), count ?? fallback);
                break;
            default:
                var weights = await db.Domains.Where(d => d.ExamId == exam.Id).ToDictionaryAsync(d => d.Id, d => d.WeightPercent, ct);
                ids = ExamPlanner.Pick(rows.Select(r => new PlanCandidate(r.Id, r.DomainId)).ToList(), weights, ExamQuestions, seed);
                break;
        }

        if (ids.Count == 0)
        {
            return Results.Problem(statusCode: 409, title: "No verified questions are available for this practice form.");
        }

        var attempt = new AttemptEntity
        {
            ExamId = exam.Id,
            Form = form == "path" && request.Part == PathParts.Check ? CheckForm : form,
            StartedAt = now,
            TimeLimitSeconds = form == "full" ? ExamSeconds : null,
            Questions = ids.Select((id, position) => new AttemptQuestionEntity { QuestionId = id, Position = position }).ToList(),
        };
        db.Attempts.Add(attempt);
        await db.SaveChangesAsync(ct);

        return Results.Json(new
        {
            AttemptId = attempt.Id,
            attempt.Form,
            attempt.StartedAt,
            attempt.TimeLimitSeconds,
            Questions = await Views(db, exam.Id, ids, seed, ct),
        }, statusCode: 201);
    }

    /// Decides every random choice of an attempt, so reading it back gives the same option order.
    private static int Seed(DateTimeOffset startedAt) => (int)(startedAt.UtcTicks % int.MaxValue);

    /// The attempt's questions as served while answering, in order. Includes questions retired since the attempt started.
    private static async Task<List<QuestionView>> Views(StudySpaceDbContext db, int examId, List<int> ids, int seed, CancellationToken ct)
    {
        var questions = await db.Questions.IgnoreQueryFilters().Include(q => q.Options).Where(q => ids.Contains(q.Id)).ToDictionaryAsync(q => q.Id, ct);
        var scenarios = await db.Scenarios.IgnoreQueryFilters().ToDictionaryAsync(s => s.Id, ct);

        // Older packs refer to options by position ("the first option"), so only guided-path exams are shuffled.
        var shuffleOptions = await db.PathSteps.AnyAsync(s => s.ExamId == examId, ct);
        return ids.Select(id => QuestionViews.ForAnswering(questions[id], questions[id].ScenarioId is { } s ? scenarios[s] : null, shuffleOptions ? new Random(unchecked(seed * 397 ^ id)) : null)).ToList();
    }

    /// A practice attempt read back with the answers saved so far, so it can be continued after leaving the page.
    /// Correct answers are only sent for answered questions. The timed exam is not readable.
    public static async Task<IResult> Read(int id, StudySpaceDbContext db, CancellationToken ct)
    {
        var attempt = await db.Attempts.Include(a => a.Questions).FirstOrDefaultAsync(a => a.Id == id, ct);
        if (attempt is null || attempt.TimeLimitSeconds is not null)
        {
            return Results.Problem(statusCode: 404, title: "Attempt not found.");
        }

        var ids = attempt.Questions.OrderBy(q => q.Position).Select(q => q.QuestionId).ToList();
        var records = await db.AnswerRecords.Where(a => a.AttemptId == id).ToListAsync(ct);
        var answered = await db.Questions.IgnoreQueryFilters().Include(q => q.Options)
            .Where(q => db.AnswerRecords.Any(a => a.AttemptId == id && a.QuestionId == q.Id)).ToDictionaryAsync(q => q.Id, ct);

        return Results.Ok(new
        {
            AttemptId = id,
            attempt.Form,
            attempt.StartedAt,
            attempt.TimeLimitSeconds,
            attempt.FinishedAt,
            Questions = await Views(db, attempt.ExamId, ids, Seed(attempt.StartedAt), ct),
            Answers = records.Select(r => new
            {
                r.QuestionId,
                Given = JsonDocument.Parse(r.GivenAnswerJson).RootElement,
                r.IsCorrect,
                NeedsConfirmation = !r.Confirmed,
                answered[r.QuestionId].Explanation,
                SimpleExplanation = answered[r.QuestionId].SimpleExplanation == "" ? null : answered[r.QuestionId].SimpleExplanation,
                Caveat = answered[r.QuestionId].VerificationCaveat,
                Correct = QuestionViews.CorrectAnswer(answered[r.QuestionId]),
            }),
        });
    }

    /// Practice questions of one path step and part: a rotating slice of the section, plus up to 4 missed ones from it.
    /// Check-pool-only questions are kept for the step check (REQ-PATH), even when they are in the bank.
    private static async Task<(List<int>?, IResult?)> PathPartQuestions(StudySpaceDbContext db, int examId, string? stepId, string? part, int seed, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(stepId) || part is null || !PathPartSizes.TryGetValue(part, out var size))
        {
            return (null, Bad($"A path attempt needs a stepId and a part, one of: {string.Join(", ", PathPartSizes.Keys)}, check, {MissedPart}."));
        }

        var topicIds = await StepTopicIds(db, examId, stepId, ct);
        if (topicIds is null)
        {
            return (null, Results.Problem(statusCode: 404, title: "Step not found."));
        }

        var found = await db.Questions
            .Where(q => q.ExamId == examId && q.VerificationStatus == VerificationStatus.Verified && !q.CheckPool && topicIds.Contains(q.TopicId))
            .Select(q => new { q.Id, q.Part, q.Type })
            .ToListAsync(ct);
        var section = found
            .Where(q => q.Part == part || (part == "multi" && q.Part is null && q.Type == "matching"))
            .Select(q => q.Id).ToList();

        var candidates = await Candidates(db, section, ct);
        var picked = QuestionRotation.Pick(candidates, seed, size);
        var active = await db.BankItems.Where(b => b.Status == BankStatus.Active && section.Contains(b.QuestionId)).Select(b => b.QuestionId).ToListAsync(ct);
        var missed = candidates.Where(c => active.Contains(c.Id) && !picked.Contains(c.Id))
            .OrderBy(c => c.LastSeen).ThenBy(c => c.Id)
            .Take(MaxMissedOnTop).Select(c => c.Id);
        return (QuestionRotation.Shuffle(picked.Concat(missed), new Random(seed)).ToList(), null);
    }

    /// The step's questions that were not right the last time they were answered: wrong ones first, then never answered.
    private static async Task<(List<int>?, IResult?)> MissedQuestions(StudySpaceDbContext db, int examId, string? stepId, int seed, CancellationToken ct)
    {
        var pool = string.IsNullOrWhiteSpace(stepId) ? null : await StepPoolIds(db, examId, stepId, ct);
        if (pool is null)
        {
            return (null, Results.Problem(statusCode: 404, title: "Step not found."));
        }

        var latest = (await db.AnswerRecords.Where(a => a.Confirmed && pool.Contains(a.QuestionId))
                .Select(a => new { a.Id, a.QuestionId, a.AnsweredAt, a.IsCorrect }).ToListAsync(ct))
            .GroupBy(a => a.QuestionId)
            .ToDictionary(g => g.Key, g => g.OrderBy(a => a.AnsweredAt).ThenBy(a => a.Id).Last().IsCorrect);
        var missed = pool.Where(id => !latest.GetValueOrDefault(id))
            .OrderBy(id => latest.ContainsKey(id) ? 0 : 1).ThenBy(id => id)
            .Take(CheckQuestions).ToList();
        return missed.Count == 0
            ? (null, Results.Problem(statusCode: 409, title: "Nothing missed: every question of this step was right last time."))
            : (QuestionRotation.Shuffle(missed, new Random(seed)).ToList(), null);
    }

    /// The step check: up to 60 questions from every verified question of the step's topics (check-pool ones included).
    private static async Task<(List<int>?, IResult?)> StepCheckQuestions(StudySpaceDbContext db, int examId, string? stepId, int seed, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(stepId))
        {
            return (null, Bad("A step check needs a stepId."));
        }

        if (await MixPool(db, examId, stepId, ct) is { } mix)
        {
            var earlier = new List<IReadOnlyList<RotationCandidate>>();
            foreach (var ids in mix.Earlier)
            {
                earlier.Add(await Candidates(db, ids, ct));
            }

            return (QuestionRotation.PickMix(await Candidates(db, mix.Own, ct), earlier, seed, CheckQuestions, MixPreviewQuestions), null);
        }

        var pool = await StepPoolIds(db, examId, stepId, ct);
        return pool is null
            ? (null, Results.Problem(statusCode: 404, title: "Step not found."))
            : (QuestionRotation.Pick(await Candidates(db, pool, ct), seed, CheckQuestions), null);
    }

    /// Each question with the time of its latest confirmed answer. Aggregated in memory: SQLite cannot compare DateTimeOffset.
    private static async Task<List<RotationCandidate>> Candidates(StudySpaceDbContext db, List<int> ids, CancellationToken ct)
    {
        var lastSeen = (await db.AnswerRecords.Where(a => a.Confirmed && ids.Contains(a.QuestionId))
                .Select(a => new { a.QuestionId, a.AnsweredAt }).ToListAsync(ct))
            .GroupBy(a => a.QuestionId).ToDictionary(g => g.Key, g => g.Max(a => a.AnsweredAt));
        return ids.Select(id => new RotationCandidate(id, lastSeen.TryGetValue(id, out var at) ? at : null)).ToList();
    }

    /// True when stepId is the final mix step of the exam's path.
    internal static async Task<bool> IsMixStep(StudySpaceDbContext db, int examId, string stepId, CancellationToken ct) =>
        (await OrderedSteps(db, examId, ct)).ElementAtOrDefault(await MixIndex(db, examId, ct))?.Slug == stepId;

    private static async Task<int> MixIndex(StudySpaceDbContext db, int examId, CancellationToken ct) =>
        PathState.MixStepIndex(PathState.ExpectedStepsFor(await db.Exams.Where(e => e.Id == examId).Select(e => e.Code).SingleAsync(ct)));

    /// The final mix draws on its own preview questions and, from each earlier step, the X-vs-Y ones (the scenario part).
    /// Null for every other step.
    private static async Task<(List<int> Own, List<List<int>> Earlier)?> MixPool(StudySpaceDbContext db, int examId, string stepId, CancellationToken ct, bool includeRetired = false)
    {
        var steps = await OrderedSteps(db, examId, ct);
        var mix = await MixIndex(db, examId, ct);
        if (steps.ElementAtOrDefault(mix)?.Slug != stepId)
        {
            return null;
        }

        var questions = includeRetired ? db.Questions.IgnoreQueryFilters() : db.Questions;
        var rows = await questions.Where(q => q.ExamId == examId && q.VerificationStatus == VerificationStatus.Verified)
            .Select(q => new { q.Id, q.TopicId, q.Part }).ToListAsync(ct);
        var topicIds = await db.Topics.Where(t => t.ExamId == examId).ToDictionaryAsync(t => t.Slug, t => t.Id, ct);
        HashSet<int> TopicsOf(PathStepEntity step) =>
            (JsonSerializer.Deserialize<List<string>>(step.TopicIdsJson) ?? []).Where(topicIds.ContainsKey).Select(s => topicIds[s]).ToHashSet();

        var own = TopicsOf(steps[mix]);
        var earlier = steps.Take(mix).Select(TopicsOf)
            .Select(topics => rows.Where(r => r.Part == PathParts.Scenario && topics.Contains(r.TopicId)).Select(r => r.Id).ToList())
            .ToList();
        return (rows.Where(r => own.Contains(r.TopicId)).Select(r => r.Id).ToList(), earlier);
    }

    /// The exam's path steps from verified packs, in path order.
    private static Task<List<PathStepEntity>> OrderedSteps(StudySpaceDbContext db, int examId, CancellationToken ct) =>
        db.PathSteps.Where(s => s.ExamId == examId)
            .Join(db.ContentPacks.Where(p => p.VerificationStatus == VerificationStatus.Verified), s => s.PackId, p => p.Id, (s, _) => s)
            .OrderBy(s => s.SortOrder).ToListAsync(ct);

    /// Database ids of the step's topics, or null when the step does not exist in a verified pack.
    private static async Task<List<int>?> StepTopicIds(StudySpaceDbContext db, int examId, string stepId, CancellationToken ct)
    {
        var step = await db.PathSteps.Where(s => s.ExamId == examId && s.Slug == stepId)
            .Join(db.ContentPacks.Where(p => p.VerificationStatus == VerificationStatus.Verified), s => s.PackId, p => p.Id, (s, _) => s)
            .FirstOrDefaultAsync(ct);
        if (step is null)
        {
            return null;
        }

        var slugs = JsonSerializer.Deserialize<List<string>>(step.TopicIdsJson) ?? [];
        return await db.Topics.Where(t => t.ExamId == examId && slugs.Contains(t.Slug)).Select(t => t.Id).ToListAsync(ct);
    }

    /// Every verified question of the step's topics: the pool a step check draws from.
    /// includeRetired is for grading a check that was started before an import; never for serving.
    internal static async Task<List<int>?> StepPoolIds(StudySpaceDbContext db, int examId, string stepId, CancellationToken ct, bool includeRetired = false)
    {
        if (await MixPool(db, examId, stepId, ct, includeRetired) is { } mix)
        {
            return [.. mix.Own, .. mix.Earlier.SelectMany(ids => ids)];
        }

        var topicIds = await StepTopicIds(db, examId, stepId, ct);
        var questions = includeRetired ? db.Questions.IgnoreQueryFilters() : db.Questions;
        return topicIds is null ? null : await questions
            .Where(q => q.ExamId == examId && q.VerificationStatus == VerificationStatus.Verified && topicIds.Contains(q.TopicId))
            .Select(q => q.Id).ToListAsync(ct);
    }

    private static IResult Bad(string detail) => Results.Problem(statusCode: 400, title: "Invalid request.", detail: detail);

    private static async Task<List<Row>> LoadVerified(StudySpaceDbContext db, int examId, CancellationToken ct)
    {
        var topicDomain = await db.Topics.Where(t => t.ExamId == examId).ToDictionaryAsync(t => t.Id, t => t.DomainId, ct);
        var questions = await db.Questions
            .Where(q => q.ExamId == examId && q.VerificationStatus == VerificationStatus.Verified)
            .Select(q => new { q.Id, q.TopicId, q.ScenarioId })
            .ToListAsync(ct);
        return questions.Select(q => new Row(q.Id, q.TopicId, topicDomain[q.TopicId], q.ScenarioId)).ToList();
    }

    /// One pool per topic. Weak and unseen topics weigh more, and within a topic unseen and least recently asked questions come first.
    private static async Task<List<TopicPool>> DailyPools(StudySpaceDbContext db, int examId, List<Row> rows, DateTimeOffset now, CancellationToken ct)
    {
        var answers = await db.AnswerRecords
            .Where(a => a.Confirmed)
            .Join(db.Questions.Where(q => q.ExamId == examId), a => a.QuestionId, q => q.Id, (a, q) => new { q.TopicId, a.QuestionId, a.AnsweredAt, a.IsCorrect })
            .ToListAsync(ct);

        return rows.GroupBy(r => r.TopicId).Select(g =>
        {
            var weight = MasteryCalculator.ReviewWeight(MasteryCalculator.Calculate(
                answers.Where(a => a.TopicId == g.Key).Select(a => new AnswerEvent(a.AnsweredAt, a.IsCorrect)), now));
            var lastAsked = answers.Where(a => a.TopicId == g.Key).GroupBy(a => a.QuestionId).ToDictionary(x => x.Key, x => x.Max(a => a.AnsweredAt));
            var ordered = g.Select(r => r.Id)
                .OrderBy(id => lastAsked.TryGetValue(id, out var at) ? at : DateTimeOffset.MinValue)
                .ThenBy(id => id)
                .ToList();
            return new TopicPool(g.Key, weight, ordered);
        }).ToList();
    }
}
