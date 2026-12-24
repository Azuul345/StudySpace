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

    /// The final mix: up to previewQuota of its own preview questions, the rest shared evenly over the earlier steps
    /// (a remainder goes to random steps). Picked per group, so unseen questions of one group never crowd out another.
    public static List<int> PickMix(IReadOnlyList<RotationCandidate> preview, IReadOnlyList<IReadOnlyList<RotationCandidate>> steps,
        int seed, int total, int previewQuota)
    {
        var picked = Pick(preview, seed, previewQuota);
        var rest = total - picked.Count;
        var order = Shuffle(Enumerable.Range(0, steps.Count), new Random(seed));
        for (var i = 0; i < order.Length; i++)
        {
            picked.AddRange(Pick(steps[order[i]], seed + i, rest / steps.Count + (i < rest % steps.Count ? 1 : 0)));
        }

        return Shuffle(picked, new Random(seed)).ToList();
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
