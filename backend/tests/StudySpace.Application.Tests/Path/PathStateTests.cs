using StudySpace.Application.Path;

namespace StudySpace.Application.Tests.Path;

public class PathStateTests
{
    private static StepInput Step(string slug, int passMark = 80, params PartRecord[] done) => new(slug, slug.ToUpperInvariant(), passMark, done);

    private static PartRecord Done(string part, int? score = null) => new(part, false, score);

    private static PartRecord Skip(string part) => new(part, true, null);

    private static PartRecord[] First(int count) => PathParts.Required.Take(count).Select(p => Done(p)).ToArray();

    [Fact]
    public void Fresh_NextIsStepOneSummary()
    {
        var view = PathState.Build([Step("s1"), Step("s2")]);

        Assert.Equal(new NextPart("s1", "summary"), view.Next);
        Assert.Equal(0, view.OverallPercent);
        Assert.All(view.Steps, s => Assert.Equal(0, s.Percent));
    }

    [Fact]
    public void Next_IsTheExactNextUnfinishedPart()
    {
        var view = PathState.Build([Step("s1", 80, First(3))]);

        Assert.Equal(new NextPart("s1", "multi"), view.Next);
    }

    [Fact]
    public void Skipped_UnlocksNextButDoesNotCountAsProgress()
    {
        var view = PathState.Build([Step("s1", 80, Done("summary"), Skip("nameIt"))]);

        Assert.Equal(new NextPart("s1", "single"), view.Next);
        Assert.Equal("skipped", view.Steps[0].Parts.Single(p => p.Part == "nameIt").Status);
        Assert.Equal(14, view.Steps[0].Percent); // 1 of 7 required parts
    }

    [Fact]
    public void Next_MovesToNextStepWhenRequiredPartsAreDone()
    {
        var view = PathState.Build([Step("s1", 80, First(7)), Step("s2")]);

        Assert.Equal(new NextPart("s2", "summary"), view.Next);
    }

    [Fact]
    public void TryIt_IsOptionalAndNeverTheNextPartOrCounted()
    {
        var view = PathState.Build([Step("s1", 80, First(7))]);

        Assert.Null(view.Next);
        Assert.Equal(100, view.Steps[0].Percent);
        Assert.Equal("todo", view.Steps[0].Parts.Single(p => p.Part == "tryIt").Status);
    }

    [Fact]
    public void Percents_PerStepAndOverall()
    {
        var view = PathState.Build([Step("s1", 80, First(7)), Step("s2", 80, First(0)), Step("s3", 80, First(0))]);

        Assert.Equal([100, 0, 0], view.Steps.Select(s => s.Percent));
        Assert.Equal(33, view.OverallPercent);
    }

    [Fact]
    public void StepComplete_NeedsBestCheckScoreAtThePassMark()
    {
        var below = PathState.Build([Step("s1", 80, Done("check", 79))]).Steps[0];
        var at = PathState.Build([Step("s1", 80, Done("check", 80))]).Steps[0];
        var skippedCheck = PathState.Build([Step("s1", 80, Skip("check"))]).Steps[0];

        Assert.False(below.Complete);
        Assert.Equal(79, below.BestCheckScore);
        Assert.True(at.Complete);
        Assert.False(skippedCheck.Complete);
        Assert.Null(skippedCheck.BestCheckScore);
    }

    [Fact]
    public void SoftGate_LowCheckDoesNotBlockNextStep()
    {
        var view = PathState.Build([Step("s1", 80, [.. First(6), Done("check", 50)]), Step("s2")]);

        Assert.Equal(new NextPart("s2", "summary"), view.Next);
        Assert.False(view.Steps[0].Complete);
    }

    [Fact]
    public void NoSteps_NoNextAndZeroPercent()
    {
        var view = PathState.Build([]);

        Assert.Null(view.Next);
        Assert.Equal(0, view.OverallPercent);
    }

    [Theory]
    [InlineData("summary", true)]
    [InlineData("nameIt", false)]
    [InlineData("tryIt", true)]
    public void IsUnlocked_NeedsEarlierRequiredPartsFinished(string part, bool expected)
    {
        Assert.Equal(expected, PathState.IsUnlocked(Step("s1"), part));
    }

    [Fact]
    public void IsUnlocked_SkippedCountsAsFinished()
    {
        Assert.True(PathState.IsUnlocked(Step("s1", 80, Done("summary"), Skip("nameIt")), "single"));
        Assert.False(PathState.IsUnlocked(Step("s1", 80, Done("summary")), "single"));
    }

    [Theory]
    [InlineData("summary", true)]
    [InlineData("tryIt", true)]
    [InlineData("nope", false)]
    [InlineData("", false)]
    [InlineData("Summary", false)]
    public void IsKnownPart(string part, bool expected) => Assert.Equal(expected, PathParts.IsKnown(part));

    [Fact]
    public void Status_CompleteNeedsRetryOrOpen_AndTheWarningFollowsNeedsRetry()
    {
        var passed = PathState.Build([Step("s1", 80, Done("check", 80))]).Steps[0];
        var failed = PathState.Build([Step("s1", 80, Done("check", 79))]).Steps[0];
        var skipped = PathState.Build([Step("s1", 80, Skip("check"))]).Steps[0];
        var fresh = PathState.Build([Step("s1")]).Steps[0];

        Assert.Equal(("complete", false), (passed.Status, passed.WarnOnContinue));
        Assert.Equal(("needsRetry", true), (failed.Status, failed.WarnOnContinue));
        Assert.Equal(("needsRetry", true), (skipped.Status, skipped.WarnOnContinue));
        Assert.Equal(("open", false), (fresh.Status, fresh.WarnOnContinue));
    }
}

