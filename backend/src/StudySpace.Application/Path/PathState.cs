namespace StudySpace.Application.Path;

/// The parts of a path step, in order. All but tryIt gate each other and count toward progress. services exists only on steps with service cards.
public static class PathParts
{
    public const string Summary = "summary";
    public const string Single = "single";
    public const string Multi = "multi";
    public const string Scenario = "scenario";
    public const string Check = "check";
    public const string TryIt = "tryIt";
    public const string Services = "services";

    public static readonly IReadOnlyList<string> All =
        ["summary", "nameIt", "single", "multi", "scenario", "decisionCard", "check", "tryIt"];

    public static readonly IReadOnlyList<string> Required = All.Take(7).ToList();

    private static readonly IReadOnlyList<string> RequiredWithServices = [.. Required.Take(2), Services, .. Required.Skip(2)];

    public static IReadOnlyList<string> RequiredFor(bool hasServices) => hasServices ? RequiredWithServices : Required;

    /// The final mix step has no lesson or practice parts: only its check.
    public static IReadOnlyList<string> RequiredFor(StepInput step) => step.IsMix ? [Check] : RequiredFor(step.HasServices);

    public static bool IsKnown(string? part) => part is not null && (part == Services || All.Contains(part));
}

/// A part the user finished (or skipped). Score is only set on the check part.
public sealed record PartRecord(string Part, bool Skipped, int? Score);

public sealed record StepInput(string Slug, string Title, int PassMarkPercent, IReadOnlyList<PartRecord> Done, bool HasServices = false, bool IsMix = false);

public sealed record PartView(string Part, string Status);

public sealed record StepView(string Slug, string Title, int PassMarkPercent, IReadOnlyList<PartView> Parts, int Percent, int? BestCheckScore, bool Complete, string Status, bool WarnOnContinue);

public sealed record NextPart(string StepId, string Part);

/// StepsTotal is how many steps the pack has now; StepsExpected is the full path. OverallPercent is measured against the full path, and PercentToGo is what is left of it (100 - OverallPercent).
public sealed record PathView(IReadOnlyList<StepView> Steps, int OverallPercent, NextPart? Next,
    int StepsDone, int StepsTotal, int StepsExpected, int PercentToGo, bool SaaReady);

/// Pure "what is next" logic. Skipping a part unlocks the next one but earns no progress; the step check is a soft gate.
public static class PathState
{
    public const int ExpectedSteps = 11;
    public const int MixReadyScore = 80;

    /// Steps of the full path of an exam, final mix included. A pack may hold only the first ones so far.
    public static int ExpectedStepsFor(string examCode) =>
        string.Equals(examCode, "SAA-PATH", StringComparison.OrdinalIgnoreCase) ? 14 : ExpectedSteps;

    /// The last step of the full path (counted from 0) is the final mix.
    public static int MixStepIndex(int expectedSteps) => expectedSteps - 1;

    public static PathView Build(IReadOnlyList<StepInput> input, int expected = ExpectedSteps)
    {
        var steps = input.Select((s, i) => i == MixStepIndex(expected) ? s with { IsMix = true } : s).ToList();
        var views = steps.Select(BuildStep).ToList();
        var next = steps
            .SelectMany(s => PathParts.RequiredFor(s).Where(p => !IsFinished(s, p)).Take(1).Select(p => new NextPart(s.Slug, p)))
            .FirstOrDefault();
        // Against the full path, not the steps the pack has so far, so a part-built pack never reads as finished.
        var overall = (int)Math.Round(100.0 * steps.Sum(Share) / Math.Max(steps.Count, expected), MidpointRounding.AwayFromZero);
        var done = views.Count(v => v.Complete);
        // Ready only on the full path: every step before the mix complete and the mix step's best check at 80 or more.
        var ready = views.Count == expected && views.Take(expected - 1).All(v => v.Complete)
            && views[^1].BestCheckScore is >= MixReadyScore;
        return new PathView(views, overall, next, done, views.Count, expected, 100 - overall, ready);
    }

    /// A required part opens once every earlier required part is done or skipped. tryIt is never locked.
    public static bool IsUnlocked(StepInput step, string part)
    {
        var required = PathParts.RequiredFor(step).ToList();
        var index = required.IndexOf(part);
        return index <= 0 || required.Take(index).All(p => IsFinished(step, p));
    }

    private static StepView BuildStep(StepInput step)
    {
        var parts = PathParts.RequiredFor(step).Concat(step.IsMix ? [] : [PathParts.TryIt]).Select(p => new PartView(p, StatusOf(step, p))).ToList();
        var best = step.Done.FirstOrDefault(d => d.Part == PathParts.Check && !d.Skipped)?.Score;
        var complete = best is { } score && CheckGate.Passed(score, step.PassMarkPercent);
        // A check taken below the pass mark, or skipped, leaves the step "not yet complete": the next step stays open, with a warning.
        var needsRetry = !complete && IsFinished(step, PathParts.Check);
        return new StepView(step.Slug, step.Title, step.PassMarkPercent, parts,
            (int)Math.Round(100 * Share(step), MidpointRounding.AwayFromZero), best, complete,
            complete ? "complete" : needsRetry ? "needsRetry" : "open", needsRetry);
    }

    private static string StatusOf(StepInput step, string part) =>
        step.Done.FirstOrDefault(d => d.Part == part) is { } d ? (d.Skipped ? "skipped" : "done") : "todo";

    private static bool IsFinished(StepInput step, string part) => step.Done.Any(d => d.Part == part);

    /// Done parts out of the step's required parts, 0 to 1.
    private static double Share(StepInput step)
    {
        var required = PathParts.RequiredFor(step);
        return (double)required.Count(p => StatusOf(step, p) == "done") / required.Count;
    }
}
