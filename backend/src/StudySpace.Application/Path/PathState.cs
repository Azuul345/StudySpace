namespace StudySpace.Application.Path;

/// The eight parts of a path step, in order. The first seven gate each other and count toward progress; tryIt is optional.
public static class PathParts
{
    public const string Summary = "summary";
    public const string Check = "check";
    public const string TryIt = "tryIt";

    public static readonly IReadOnlyList<string> All =
        ["summary", "nameIt", "single", "multi", "scenario", "decisionCard", "check", "tryIt"];

    public static readonly IReadOnlyList<string> Required = All.Take(7).ToList();

    public static bool IsKnown(string? part) => part is not null && All.Contains(part);
}

/// A part the user finished (or skipped). Score is only set on the check part.
public sealed record PartRecord(string Part, bool Skipped, int? Score);

public sealed record StepInput(string Slug, string Title, int PassMarkPercent, IReadOnlyList<PartRecord> Done);

public sealed record PartView(string Part, string Status);

public sealed record StepView(string Slug, string Title, int PassMarkPercent, IReadOnlyList<PartView> Parts, int Percent, int? BestCheckScore, bool Complete, string Status, bool WarnOnContinue);

public sealed record NextPart(string StepId, string Part);

/// StepsTotal is how many steps the pack has now; StepsExpected is the full path (11). OverallPercent is measured against the full path, and PercentToGo is what is left of it (100 - OverallPercent).
public sealed record PathView(IReadOnlyList<StepView> Steps, int OverallPercent, NextPart? Next,
    int StepsDone, int StepsTotal, int StepsExpected, int PercentToGo, bool SaaReady);

/// Pure "what is next" logic. Skipping a part unlocks the next one but earns no progress; the step check is a soft gate.
public static class PathState
{
    public const int ExpectedSteps = 11;
    public const int MixReadyScore = 80;

    public static PathView Build(IReadOnlyList<StepInput> steps)
    {
        var views = steps.Select(BuildStep).ToList();
        var next = steps
            .SelectMany(s => PathParts.Required.Where(p => !IsFinished(s, p)).Take(1).Select(p => new NextPart(s.Slug, p)))
            .FirstOrDefault();
        // Against the full path, not the steps the pack has so far, so a part-built pack never reads as finished.
        var overall = Percent(steps.Sum(Earned), Math.Max(steps.Count, ExpectedSteps) * PathParts.Required.Count);
        var done = views.Count(v => v.Complete);
        // Ready only on the full path: steps 1 to 10 complete and the final mix step's best check at 80 or more.
        var ready = views.Count == ExpectedSteps && views.Take(ExpectedSteps - 1).All(v => v.Complete)
            && views[^1].BestCheckScore is >= MixReadyScore;
        return new PathView(views, overall, next, done, views.Count, ExpectedSteps, 100 - overall, ready);
    }

    /// A required part opens once every earlier required part is done or skipped. tryIt is never locked.
    public static bool IsUnlocked(StepInput step, string part)
    {
        var index = PathParts.Required.ToList().IndexOf(part);
        return index <= 0 || PathParts.Required.Take(index).All(p => IsFinished(step, p));
    }

    private static StepView BuildStep(StepInput step)
    {
        var parts = PathParts.All.Select(p => new PartView(p, StatusOf(step, p))).ToList();
        var best = step.Done.FirstOrDefault(d => d.Part == PathParts.Check && !d.Skipped)?.Score;
        var complete = best is { } score && CheckGate.Passed(score, step.PassMarkPercent);
        // A check taken below the pass mark, or skipped, leaves the step "not yet complete": the next step stays open, with a warning.
        var needsRetry = !complete && IsFinished(step, PathParts.Check);
        return new StepView(step.Slug, step.Title, step.PassMarkPercent, parts,
            Percent(Earned(step), PathParts.Required.Count), best, complete,
            complete ? "complete" : needsRetry ? "needsRetry" : "open", needsRetry);
    }

    private static string StatusOf(StepInput step, string part) =>
        step.Done.FirstOrDefault(d => d.Part == part) is { } d ? (d.Skipped ? "skipped" : "done") : "todo";

    private static bool IsFinished(StepInput step, string part) => step.Done.Any(d => d.Part == part);

    private static int Earned(StepInput step) => PathParts.Required.Count(p => StatusOf(step, p) == "done");

    private static int Percent(int part, int whole) => (int)Math.Round(100.0 * part / whole, MidpointRounding.AwayFromZero);
}
