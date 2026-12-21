namespace StudySpace.Application.Path;

/// A question that could go into a step check. Seen = the user has answered it before.
public sealed record CheckCandidate(int Id, bool Seen);

/// Picks the questions of a step check: up to 20, unseen first, in a seeded (repeatable) order.
public static class CheckSelector
{
    public const int Size = 20;

    public static List<int> Pick(IReadOnlyList<CheckCandidate> pool, int seed, int size = Size)
    {
        var random = new Random(seed);
        return Shuffle(pool.Where(c => !c.Seen).Select(c => c.Id), random)
            .Concat(Shuffle(pool.Where(c => c.Seen).Select(c => c.Id), random))
            .Take(size).ToList();
    }

    private static List<int> Shuffle(IEnumerable<int> ids, Random random)
    {
        var list = ids.Order().ToList(); // sort first so the result depends only on the seed
        for (var i = list.Count - 1; i > 0; i--)
        {
            var j = random.Next(i + 1);
            (list[i], list[j]) = (list[j], list[i]);
        }

        return list;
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
