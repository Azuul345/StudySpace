using Microsoft.EntityFrameworkCore;
using StudySpace.Application.ContentPacks;
using StudySpace.Application.Path;
using StudySpace.Infrastructure.Persistence;

namespace StudySpace.Api.Endpoints;

public sealed record CompletePartRequest(string? StepId, string? Part, bool? Skipped);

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
        if (existing is null)
        {
            var input = new StepInput(step.Slug, step.Title, step.PassMarkPercent, rows.Select(ToRecord).ToList());
            if (!PathState.IsUnlocked(input, part))
            {
                return Results.Problem(statusCode: 409, title: "Part is locked.", detail: "Finish or skip the earlier parts first.");
            }

            db.PathProgress.Add(new PathProgressEntity { StepId = step.Id, Part = part, Skipped = skipped, CompletedAt = clock.GetUtcNow() });
            await db.SaveChangesAsync(ct);
        }
        else if (existing.Skipped && !skipped)
        {
            existing.Skipped = false; // finishing a part that was skipped earlier
            await db.SaveChangesAsync(ct);
        }

        return Results.Ok(await Load(exam.Id, db, ct));
    }

    private static IQueryable<PathStepEntity> VerifiedSteps(int examId, StudySpaceDbContext db) =>
        db.PathSteps.Where(s => s.ExamId == examId)
            .Join(db.ContentPacks.Where(p => p.VerificationStatus == VerificationStatus.Verified), s => s.PackId, p => p.Id, (s, _) => s);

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
        var view = PathState.Build(steps
            .Select(s => new StepInput(s.Slug, s.Title, s.PassMarkPercent, progress[s.Id].Select(ToRecord).ToList())).ToList());

        return new
        {
            steps = view.Steps.Select(s => new
            {
                id = s.Slug, title = s.Title, topicIds = topicsByStep[s.Slug], passMarkPercent = s.PassMarkPercent,
                parts = s.Parts.Select(p => new { part = p.Part, status = p.Status }),
                percent = s.Percent, bestCheckScore = s.BestCheckScore, complete = s.Complete,
            }),
            overallPercent = view.OverallPercent,
            next = view.Next is null ? null : new { stepId = view.Next.StepId, part = view.Next.Part },
        };
    }
}
