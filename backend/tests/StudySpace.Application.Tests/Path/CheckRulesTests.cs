using StudySpace.Application.Path;

namespace StudySpace.Application.Tests.Path;

public class CheckRulesTests
{
    private static readonly DateTimeOffset Start = new(2026, 10, 1, 0, 0, 0, TimeSpan.Zero);

    private static List<RotationCandidate> Pool(int count, Func<int, bool> seen) =>
        Enumerable.Range(1, count).Select(i => new RotationCandidate(i, seen(i) ? Start : null)).ToList();

    [Fact]
    public void PickMix_TakesThePreviewQuotaAndSharesTheRestEvenlyOverTheSteps()
    {
        var preview = Pool(18, _ => true);
        var steps = Enumerable.Range(1, 10)
            .Select(s => (IReadOnlyList<RotationCandidate>)Enumerable.Range(s * 100, 25).Select(i => new RotationCandidate(i, null)).ToList())
            .ToList();

        var ids = QuestionRotation.PickMix(preview, steps, 7, total: 60, previewQuota: 10);

        Assert.Equal(60, ids.Distinct().Count());
        Assert.Equal(10, ids.Count(id => id <= 18)); // seen preview questions are not crowded out by unseen ones
        Assert.All(Enumerable.Range(1, 10), s => Assert.Equal(5, ids.Count(id => id / 100 == s)));
    }

    [Fact]
    public void Pick_DrawsTwentyFromABiggerPool()
    {
        var ids = QuestionRotation.Pick(Pool(30, _ => false), 7, 20);

        Assert.Equal(20, ids.Count);
        Assert.Equal(20, ids.Distinct().Count());
    }

    [Fact]
    public void Pick_UsesTheWholePoolWhenSmallerThanTwenty()
    {
        var ids = QuestionRotation.Pick(Pool(12, _ => false), 7, 20);

        Assert.Equal(Enumerable.Range(1, 12).Order(), ids.Order());
    }

    [Fact]
    public void Pick_PrefersUnseenQuestions()
    {
        var ids = QuestionRotation.Pick(Pool(30, i => i <= 18), 3, 20); // 12 unseen (19..30), 18 seen

        Assert.All(Enumerable.Range(19, 12), id => Assert.Contains(id, ids));
        Assert.Equal(8, ids.Count(id => id <= 18));
    }

    [Fact]
    public void Pick_WithEnoughUnseen_NeverTakesSeen()
    {
        var ids = QuestionRotation.Pick(Pool(40, i => i <= 15), 3, 20); // 25 unseen

        Assert.All(ids, id => Assert.True(id > 15));
    }

    [Fact]
    public void Pick_WhenAllAreSeen_TakesTheLeastRecentlySeen()
    {
        var pool = Enumerable.Range(1, 30).Select(i => new RotationCandidate(i, Start.AddMinutes(30 - i))).ToList(); // 30 is the oldest

        var ids = QuestionRotation.Pick(pool, 3, 8);

        Assert.Equal(Enumerable.Range(23, 8), ids.Order());
        Assert.NotEqual(ids.Order(), ids); // the order asked is shuffled
    }

    [Fact]
    public void Pick_SameSeedGivesTheSameDraw_DifferentSeedsDiffer()
    {
        var pool = Pool(30, _ => false);

        Assert.Equal(QuestionRotation.Pick(pool, 42, 20), QuestionRotation.Pick(pool, 42, 20));
        Assert.NotEqual(QuestionRotation.Pick(pool, 42, 20), QuestionRotation.Pick(pool, 43, 20));
    }

    [Fact]
    public void Pick_EmptyPool_IsEmpty() => Assert.Empty(QuestionRotation.Pick([], 1, 20));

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
