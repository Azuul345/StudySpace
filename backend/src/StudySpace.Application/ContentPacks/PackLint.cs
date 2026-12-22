using System.Text.RegularExpressions;

namespace StudySpace.Application.ContentPacks;

/// Findings of the guard-rail pass. Strict mode moves every warning into Errors.
public sealed record LintResult(IReadOnlyList<ValidationError> Errors, IReadOnlyList<ValidationError> Warnings)
{
    public bool IsValid => Errors.Count == 0;

    /// Facts for the author, never findings: pool counts per step and section.
    public IReadOnlyList<string> Info { get; init; } = [];
}

/// Content guard rails (docs/03 'Guard rails'). Runs only on a pack that already passed PackValidator, and only from the
/// `validate` tool: importing never depends on it. Every message starts with its rule id, e.g. "[G2]".
public static class PackLint
{
    private const int MaxReuse = 2;
    private const int MinComparesPerCard = 3;
    private const int LongestMinSample = 10;
    private const int LongestMaxPercent = 40;
    private const int OpeningWords = 3;
    private const int OpeningMaxCount = 3;
    private const int OpeningMaxPercent = 10;

    private static readonly Regex MultiCue = new(@"\b(two|three|four|five|all that apply|all correct|select all|choose all)\b", RegexOptions.IgnoreCase | RegexOptions.CultureInvariant);

    private sealed record Q(string File, string Path, string TopicId, ParsedQuestion Question)
    {
        public string Id => Question.Id;
    }

    public static LintResult Run(IReadOnlyList<PackFile> files, bool strict)
    {
        var pack = PackParser.Parse(files);
        var errors = new List<ValidationError>();
        var warnings = new List<ValidationError>();

        var topicFiles = files.Where(f => f.Name.StartsWith("topics/", StringComparison.Ordinal))
            .OrderBy(f => f.Name, StringComparer.Ordinal).Select(f => f.Name).ToList();
        var questions = new List<Q>();
        for (var t = 0; t < pack.Topics.Count; t++)
        {
            for (var i = 0; i < pack.Topics[t].Questions.Count; i++)
            {
                questions.Add(new Q(topicFiles[t], $"questions[{i}]", pack.Topics[t].Id, pack.Topics[t].Questions[i]));
            }
        }

        var cards = pack.Topics.SelectMany((topic, t) => (topic.DecisionCards ?? [])
                .Select((card, i) => (File: topicFiles[t], Path: $"decisionCards[{i}]", Card: card)))
            .Where(c => c.Card.Options is not null).ToList();
        var comparedNames = cards.SelectMany(c => c.Card.Options!).Select(o => PackText.Normalize(o.Name)).ToHashSet(StringComparer.Ordinal);
        // The learner meets a step's pool as a whole, so pool-wide rules look at one step at a time.
        var scopes = pack.Path is { } path
            ? path.Steps.Select(s => (Name: $"step {s.Id}", Questions: questions.Where(q => s.TopicIds.Contains(q.TopicId)).ToList())).ToList()
            : [(Name: "the pack", Questions: questions)];

        PartMatchesType(pack, questions, errors);
        OptionReuse(pack, questions, comparedNames, errors, warnings);
        NearDuplicatePrompts(questions, warnings);
        AnswerLeak(questions, warnings);
        OptionCountAndCue(questions, errors, warnings);
        SingleCorrectScenario(questions, warnings);
        MissingDistractors(pack, warnings);
        CardCoverage(cards, questions, warnings);
        foreach (var (name, pool) in scopes)
        {
            CorrectIsLongest(name, pool, warnings);
            RepeatedOpenings(name, pool, warnings);
            GivenAway(pool, comparedNames, warnings);
        }

        var info = pack.Path is null ? [] : scopes.Select(s => PoolCounts(s.Name, s.Questions)).ToList();
        return strict
            ? new LintResult([.. errors, .. warnings], []) { Info = info }
            : new LintResult(errors, warnings) { Info = info };
    }

    /// G1. A path pack needs a part on every question; a part present must fit the question.
    /// single: mcq or truefalse without a scenarioId. multi: multi, matching, ordering or typed. scenario: a scenarioId.
    private static void PartMatchesType(ParsedPack pack, List<Q> questions, List<ValidationError> errors)
    {
        foreach (var q in questions)
        {
            var (type, part, hasScenario) = (q.Question.Type, q.Question.Part, q.Question.ScenarioId is not null);
            if (part is null)
            {
                if (pack.Path is not null)
                {
                    errors.Add(new(q.File, q.Path, $"[G1] Question {q.Id} has no part. Every question of a pack with a path needs one."));
                }

                continue;
            }

            var ok = part switch
            {
                "single" => type is "mcq" or "truefalse" && !hasScenario,
                "multi" => type is "multi" or "matching" or "ordering" or "typed",
                "scenario" => hasScenario,
                _ => false,
            };
            if (!ok)
            {
                errors.Add(new(q.File, q.Path, $"[G1] Question {q.Id} is type {type}{(hasScenario ? " with a scenarioId" : "")} but part {part}."
                    + " single takes mcq or truefalse without a scenarioId; multi takes multi, matching, ordering or typed; scenario takes questions with a scenarioId."));
            }
        }
    }

    /// G2. The same option text in more than 2 questions of one step is an error; in more than 2 questions of the pack, a warning.
    /// Names compared on a decision card are meant to come back, so they are exempt.
    private static void OptionReuse(ParsedPack pack, List<Q> questions, HashSet<string> comparedNames, List<ValidationError> errors, List<ValidationError> warnings)
    {
        var flagged = new HashSet<string>(StringComparer.Ordinal);
        foreach (var step in pack.Path?.Steps ?? [])
        {
            var inStep = questions.Where(q => step.TopicIds.Contains(q.TopicId)).ToList();
            foreach (var (text, users) in UsersByOption(inStep).Where(g => g.Value.Count > MaxReuse && !comparedNames.Contains(g.Key)))
            {
                flagged.Add(text);
                errors.Add(new(users[0].File, users[0].Path, $"[G2] Option text \"{Shown(users, text)}\" is used in {users.Count} questions of step {step.Id} (max {MaxReuse}): {Ids(users)}."));
            }
        }

        foreach (var (text, users) in UsersByOption(questions).Where(g => g.Value.Count > MaxReuse && !flagged.Contains(g.Key) && !comparedNames.Contains(g.Key)))
        {
            warnings.Add(new(users[0].File, users[0].Path, $"[G2] Option text \"{Shown(users, text)}\" is used in {users.Count} questions of the pack (max {MaxReuse}): {Ids(users)}."));
        }
    }

    private static Dictionary<string, List<Q>> UsersByOption(IEnumerable<Q> questions)
    {
        var map = new Dictionary<string, List<Q>>(StringComparer.Ordinal);
        foreach (var q in questions)
        {
            foreach (var text in q.Question.Options.Select(o => PackText.Normalize(o.Text)).Distinct())
            {
                if (!map.TryGetValue(text, out var list))
                {
                    map[text] = list = [];
                }

                list.Add(q);
            }
        }

        return map;
    }

    private static string Shown(List<Q> users, string normalised) =>
        users[0].Question.Options.First(o => PackText.Normalize(o.Text) == normalised).Text;

    private static string Ids(IEnumerable<Q> users) => string.Join(", ", users.Select(u => u.Id));

    /// G3. Prompts with the same set of words once case and punctuation are ignored.
    private static void NearDuplicatePrompts(List<Q> questions, List<ValidationError> warnings)
    {
        var groups = questions.GroupBy(q => string.Join(' ', PackText.Normalize(q.Question.Prompt).Split(' ').Distinct().Order(StringComparer.Ordinal)));
        foreach (var group in groups.Where(g => g.Count() > 1))
        {
            var users = group.ToList();
            warnings.Add(new(users[0].File, users[0].Path, $"[G3] Near-duplicate prompts (same words): {Ids(users)}."));
        }
    }

    /// G4. The prompt repeats a correct option word for word. Options of one word are skipped: a single term is often a topic name.
    private static void AnswerLeak(List<Q> questions, List<ValidationError> warnings)
    {
        foreach (var q in questions)
        {
            var prompt = $" {PackText.Normalize(q.Question.Prompt)} ";
            foreach (var option in q.Question.Options.Where(o => o.IsCorrect))
            {
                var text = PackText.Normalize(option.Text);
                if (text.Contains(' ') && prompt.Contains($" {text} ", StringComparison.Ordinal))
                {
                    warnings.Add(new(q.File, q.Path, $"[G4] The prompt of {q.Id} contains the correct option \"{option.Text}\" word for word."));
                }
            }
        }
    }

    /// G5. mcq, multi and scenario questions have 3 to 5 options (error); a multi or scenario prompt names how many to pick (warning).
    private static void OptionCountAndCue(List<Q> questions, List<ValidationError> errors, List<ValidationError> warnings)
    {
        foreach (var q in questions.Where(q => q.Question.Type is "mcq" or "multi" or "scenario"))
        {
            var count = q.Question.Options.Count;
            if (count is < 3 or > 5)
            {
                errors.Add(new(q.File, q.Path, $"[G5] Question {q.Id} has {count} options; use 3 to 5."));
            }

            if (q.Question.Type is "multi" or "scenario" && !MultiCue.IsMatch(q.Question.Prompt))
            {
                warnings.Add(new(q.File, q.Path, $"[G5] The prompt of {q.Id} does not say how many to pick (TWO, THREE or 'select all that apply')."));
            }
        }
    }

    /// G8. A scenario-type question has checkboxes. With one correct answer it should be an mcq that carries the scenarioId.
    private static void SingleCorrectScenario(List<Q> questions, List<ValidationError> warnings)
    {
        foreach (var q in questions.Where(q => q.Question.Type == "scenario" && q.Question.Options.Count(o => o.IsCorrect) == 1))
        {
            warnings.Add(new(q.File, q.Path, $"[G8] Question {q.Id} is type scenario with one correct answer. Make it an mcq with a scenarioId so it shows radio buttons."));
        }
    }

    /// G6. A card without two hand-written wrong descriptions makes Name-it fall back to random ones.
    private static void MissingDistractors(ParsedPack pack, List<ValidationError> warnings)
    {
        for (var i = 0; i < pack.Flashcards.Count; i++)
        {
            if (pack.Flashcards[i].Distractors is null)
            {
                warnings.Add(new("flashcards.json", $"cards[{i}]", $"[G6] Flashcard {pack.Flashcards[i].Id} has no distractors."));
            }
        }
    }

    /// G9 and G10. Every comparison card needs enough questions, and every scenario question says which card it compares.
    private static void CardCoverage(List<(string File, string Path, ParsedDecisionCard Card)> cards, List<Q> questions, List<ValidationError> warnings)
    {
        if (cards.Count == 0)
        {
            return;
        }

        foreach (var (file, path, card) in cards)
        {
            if (card.Id is null)
            {
                warnings.Add(new(file, path, $"[G9] Decision card \"{card.Title}\" has options but no id, so no question can compare it."));
                continue;
            }

            var count = questions.Count(q => q.Question.Compares == card.Id);
            if (count < MinComparesPerCard)
            {
                warnings.Add(new(file, path, $"[G9] Decision card {card.Id} has {count} questions with compares (needs {MinComparesPerCard})."));
            }
        }

        foreach (var q in questions.Where(q => (q.Question.Part == "scenario" || q.Question.ScenarioId is not null) && q.Question.Compares is null))
        {
            warnings.Add(new(q.File, q.Path, $"[G10] Scenario question {q.Id} has no compares."));
        }
    }

    /// G11. Over the single-answer choice questions, the correct option is strictly the longest too often.
    private static void CorrectIsLongest(string scope, List<Q> pool, List<ValidationError> warnings)
    {
        var single = pool.Where(q => q.Question.Options.Count(o => o.IsCorrect) == 1).ToList();
        var longest = single.Where(q =>
        {
            var length = q.Question.Options.Single(o => o.IsCorrect).Text.Length;
            return q.Question.Options.All(o => o.IsCorrect || o.Text.Length < length);
        }).ToList();
        if (single.Count >= LongestMinSample && longest.Count * 100 > single.Count * LongestMaxPercent)
        {
            warnings.Add(new(longest[0].File, longest[0].Path,
                $"[G11] In {scope} the correct option is the longest in {longest.Count} of {single.Count} single-answer questions (max {LongestMaxPercent}%): {Ids(longest)}."));
        }
    }

    /// G12. Too many prompts start with the same words.
    private static void RepeatedOpenings(string scope, List<Q> pool, List<ValidationError> warnings)
    {
        var max = Math.Max(OpeningMaxCount, pool.Count * OpeningMaxPercent / 100);
        foreach (var group in pool.GroupBy(q => string.Join(' ', PackText.Normalize(q.Question.Prompt).Split(' ').Take(OpeningWords))).Where(g => g.Count() > max))
        {
            var users = group.ToList();
            warnings.Add(new(users[0].File, users[0].Path, $"[G12] {users.Count} prompts of {scope} start with \"{group.Key}\" (max {max}): {Ids(users)}."));
        }
    }

    /// G13. A correct option appears word for word in another question's prompt. One-word options are skipped, as in G4.
    private static void GivenAway(List<Q> pool, HashSet<string> comparedNames, List<ValidationError> warnings)
    {
        var prompts = pool.Select(q => (Question: q, Text: $" {PackText.Normalize(q.Question.Prompt)} ")).ToList();
        foreach (var q in pool)
        {
            foreach (var option in q.Question.Options.Where(o => o.IsCorrect))
            {
                var text = PackText.Normalize(option.Text);
                if (!text.Contains(' ') || comparedNames.Contains(text))
                {
                    continue;
                }

                var givers = prompts.Where(p => p.Question != q && p.Text.Contains($" {text} ", StringComparison.Ordinal)).Select(p => p.Question).ToList();
                if (givers.Count > 0)
                {
                    warnings.Add(new(givers[0].File, givers[0].Path, $"[G13] The correct option \"{option.Text}\" of {q.Id} is given away in the prompt of {Ids(givers)}."));
                }
            }
        }
    }

    private static string PoolCounts(string scope, List<Q> pool)
    {
        int Count(string part) => pool.Count(q => !q.Question.CheckPool && q.Question.Part == part);
        return $"{char.ToUpperInvariant(scope[0])}{scope[1..]}: single {Count("single")}, multi {Count("multi")}, scenario {Count("scenario")}, "
            + $"held back {pool.Count(q => q.Question.CheckPool)}, total {pool.Count}.";
    }
}
