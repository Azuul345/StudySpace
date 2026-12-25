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
        Assert.Equal(9, view.OverallPercent); // 7 of the full path's 77 parts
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

    private static StepInput Complete(string slug) => Step(slug, 80, [.. First(6), Done("check", 90)]);

    private static StepInput[] Pack(int count, int? mixScore = 90)
    {
        var steps = Enumerable.Range(1, count - 1).Select(i => Complete($"s{i}")).ToList();
        steps.Add(mixScore is { } m ? Step($"s{count}", 80, [.. First(6), Done("check", m)]) : Step($"s{count}"));
        return [.. steps];
    }

    [Fact]
    public void Ready_WhenAllElevenStepsDoneAndMixAtLeast80()
    {
        var view = PathState.Build(Pack(11, 80));

        Assert.True(view.SaaReady);
        Assert.Equal(11, view.StepsDone);
        Assert.Equal(11, view.StepsTotal);
        Assert.Equal(0, view.PercentToGo);
    }

    [Fact]
    public void NotReady_WhenMixBelow80_EvenIfItsOwnPassMarkIsLower()
    {
        var steps = Pack(11, 75);
        steps[10] = steps[10] with { PassMarkPercent = 70 };

        Assert.False(PathState.Build(steps).SaaReady);
    }

    [Fact]
    public void NotReady_WhenMixNotTaken()
    {
        Assert.False(PathState.Build(Pack(11, null)).SaaReady);
    }

    [Fact]
    public void NotReady_WhenALearningStepIsIncomplete()
    {
        var steps = Pack(11);
        steps[4] = Step("s5", 80, [.. First(6), Done("check", 50)]);

        var view = PathState.Build(steps);

        Assert.False(view.SaaReady);
        Assert.Equal(10, view.StepsDone);
    }

    [Fact]
    public void NeverReadyEarly_PackWithFewerThanElevenSteps()
    {
        Assert.False(PathState.Build(Pack(1)).SaaReady);
        Assert.False(PathState.Build(Pack(10)).SaaReady);
        Assert.False(PathState.Build([]).SaaReady);
    }

    [Fact]
    public void Counts_StepsDoneOutOfEleven_AndPercentToGo()
    {
        var view = PathState.Build(Pack(3, null).Take(2).ToArray());

        Assert.Equal(2, view.StepsDone);
        Assert.Equal(2, view.StepsTotal); // steps that exist in the pack
        Assert.Equal(11, view.StepsExpected);
        Assert.Equal(82, view.PercentToGo); // 100 - round(2/11)
    }

    [Fact]
    public void OverallAndToGo_AreMeasuredAgainstAllElevenSteps_AndAgree()
    {
        var view = PathState.Build([Step("s1", 80, First(7))]);

        Assert.Equal(100, view.Steps[0].Percent);
        Assert.Equal(9, view.OverallPercent); // 7 of 77 parts
        Assert.Equal(91, view.PercentToGo);
    }

    private static StepInput WithServices(string slug, params PartRecord[] done) => new(slug, slug, 80, done, HasServices: true);

    [Fact]
    public void Services_ComesAfterNameIt_OnlyForStepsThatHaveServiceCards()
    {
        var view = PathState.Build([WithServices("s1", Done("summary"), Done("nameIt")), Step("s2")]);

        Assert.Equal(new NextPart("s1", "services"), view.Next);
        Assert.Equal(["summary", "nameIt", "services", "single", "multi", "scenario", "decisionCard", "check", "tryIt"],
            view.Steps[0].Parts.Select(p => p.Part));
        Assert.DoesNotContain(view.Steps[1].Parts, p => p.Part == "services");
        Assert.Equal(25, view.Steps[0].Percent); // 2 of 8
    }

    [Fact]
    public void Services_GatesTheLaterParts_AndSkippingUnlocksThem()
    {
        Assert.False(PathState.IsUnlocked(WithServices("s1", Done("summary"), Done("nameIt")), "single"));
        Assert.True(PathState.IsUnlocked(WithServices("s1", Done("summary"), Done("nameIt"), Skip("services")), "single"));
    }

    [Fact]
    public void Overall_WeighsEveryStepTheSame()
    {
        var all = PathParts.RequiredFor(true).Select(p => Done(p)).ToArray();
        var view = PathState.Build([WithServices("s1", all)]);

        Assert.Equal(100, view.Steps[0].Percent);
        Assert.Equal(9, view.OverallPercent); // 1 of 11 steps
    }

    [Fact]
    public void EleventhStepIsTheMix_WithOnlyTheCheck()
    {
        var view = PathState.Build([.. Enumerable.Range(1, 10).Select(i => Complete($"s{i}")), Step("s11")]);

        Assert.Equal(["check"], view.Steps[10].Parts.Select(p => p.Part));
        Assert.Equal(new NextPart("s11", "check"), view.Next);
    }

    [Fact]
    public void PassingTheMix_GivesTheStepFullProgress_AndReady()
    {
        var view = PathState.Build([.. Enumerable.Range(1, 10).Select(i => Complete($"s{i}")), Step("s11", 80, Done("check", 80))]);

        Assert.Equal((100, true), (view.Steps[10].Percent, view.Steps[10].Complete));
        Assert.Equal(100, view.OverallPercent);
        Assert.True(view.SaaReady);
    }

    [Fact]
    public void TenthStepKeepsAllItsParts()
    {
        var view = PathState.Build([.. Enumerable.Range(1, 10).Select(i => Step($"s{i}"))]);

        Assert.Equal(PathParts.All, view.Steps[9].Parts.Select(p => p.Part));
    }
    [Fact]
    public void ExpectedSteps_ComeFromThePath()
    {
        Assert.Equal(11, PathState.ExpectedStepsFor("CLF-SAA"));
        Assert.Equal(14, PathState.ExpectedStepsFor("SAA-PATH"));
    }

    [Fact]
    public void LongerPath_CountsAgainstItsOwnLength_AndKeepsStepElevenOrdinary()
    {
        var view = PathState.Build(Pack(11), 14);

        Assert.Equal(14, view.StepsExpected);
        Assert.False(view.SaaReady);
        Assert.Contains(view.Steps[10].Parts, p => p.Part == PathParts.Summary);
        Assert.True(PathState.Build(Pack(14), 14).SaaReady);
    }

}
