using StudySpace.Application.Path;

namespace StudySpace.Application.Tests.Path;

public class CheckRulesTests
{
    private static List<CheckCandidate> Pool(int count, Func<int, bool> seen) =>
        Enumerable.Range(1, count).Select(i => new CheckCandidate(i, seen(i))).ToList();

    [Fact]
    public void Pick_DrawsTwentyFromABiggerPool()
    {
        var ids = CheckSelector.Pick(Pool(30, _ => false), 7);

        Assert.Equal(20, ids.Count);
        Assert.Equal(20, ids.Distinct().Count());
    }

    [Fact]
    public void Pick_UsesTheWholePoolWhenSmallerThanTwenty()
    {
        var ids = CheckSelector.Pick(Pool(12, _ => false), 7);

        Assert.Equal(Enumerable.Range(1, 12).Order(), ids.Order());
    }

    [Fact]
    public void Pick_PrefersUnseenQuestions()
    {
        var ids = CheckSelector.Pick(Pool(30, i => i <= 18), 3); // 12 unseen (19..30), 18 seen

        Assert.All(Enumerable.Range(19, 12), id => Assert.Contains(id, ids));
        Assert.Equal(8, ids.Count(id => id <= 18));
    }

    [Fact]
    public void Pick_WithEnoughUnseen_NeverTakesSeen()
    {
        var ids = CheckSelector.Pick(Pool(40, i => i <= 15), 3); // 25 unseen

        Assert.All(ids, id => Assert.True(id > 15));
    }

    [Fact]
    public void Pick_SameSeedGivesTheSameDraw_DifferentSeedsDiffer()
    {
        var pool = Pool(30, _ => false);

        Assert.Equal(CheckSelector.Pick(pool, 42), CheckSelector.Pick(pool, 42));
        Assert.NotEqual(CheckSelector.Pick(pool, 42), CheckSelector.Pick(pool, 43));
    }

    [Fact]
    public void Pick_EmptyPool_IsEmpty() => Assert.Empty(CheckSelector.Pick([], 1));

    [Theory]
    [InlineData(16, 20, 80)]
    [InlineData(0, 20, 0)]
    [InlineData(1, 3, 33)]
    [InlineData(0, 0, 0)]
    public void Score_IsAWholePercentOfTheQuestionsAsked(int correct, int total, int expected) =>
        Assert.Equal(expected, CheckGate.Score(correct, total));

    [Fact]
    public void Best_KeepsTheHigherScore()
    {
        Assert.Equal(70, CheckGate.Best(null, 70));
        Assert.Equal(90, CheckGate.Best(90, 60));
        Assert.Equal(85, CheckGate.Best(60, 85));
    }

    [Theory]
    [InlineData(79, false)]
    [InlineData(80, true)]
    [InlineData(100, true)]
    public void Passed_IsAtOrAboveThePassMark(int score, bool passed) => Assert.Equal(passed, CheckGate.Passed(score, 80));
}
