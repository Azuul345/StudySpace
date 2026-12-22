namespace StudySpace.Application.Path;

/// A question that could go into an attempt. LastSeen = when the user last answered it, null if never.
public sealed record RotationCandidate(int Id, DateTimeOffset? LastSeen);

/// Picks the questions of a path part or step check: unseen first, then the least recently seen,
/// in a seeded (repeatable) order.
public static class QuestionRotation
{
    public static List<int> Pick(IReadOnlyList<RotationCandidate> pool, int seed, int size)
    {
        var random = new Random(seed);
        // Sort by id first so the result depends only on the seed; the stable sort keeps the shuffle among equals.
        var picked = Shuffle(pool.OrderBy(c => c.Id), random)
            .OrderBy(c => c.LastSeen ?? DateTimeOffset.MinValue)
            .Take(size).Select(c => c.Id);
        return Shuffle(picked, random).ToList(); // so unseen ones are not always asked first
    }

    public static T[] Shuffle<T>(IEnumerable<T> items, Random random)
    {
        var shuffled = items.ToArray();
        random.Shuffle(shuffled);
        return shuffled;
    }
}

/// Score and pass rules of a step check. Unanswered questions count as wrong.
public static class CheckGate
{
    public static int Score(int correct, int total) =>
        total <= 0 ? 0 : (int)Math.Round(100.0 * correct / total, MidpointRounding.AwayFromZero);

    public static int Best(int? previous, int score) => Math.Max(previous ?? 0, score);

    public static bool Passed(int score, int passMarkPercent) => score >= passMarkPercent;
}
