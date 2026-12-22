using System.Text.RegularExpressions;

namespace StudySpace.Application.ContentPacks;

/// Findings of the guard-rail pass. Strict mode moves every warning into Errors.
public sealed record LintResult(IReadOnlyList<ValidationError> Errors, IReadOnlyList<ValidationError> Warnings)
{
    public bool IsValid => Errors.Count == 0;
}

/// Content guard rails (docs/03 'Guard rails'). Runs only on a pack that already passed PackValidator, and only from the
/// `validate` tool: importing never depends on it. Every message starts with its rule id, e.g. "[G2]".
public static class PackLint
{
    private const int MaxReuse = 2;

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

        PartMatchesType(pack, questions, errors);
        OptionReuse(pack, questions, errors, warnings);
        NearDuplicatePrompts(questions, warnings);
        AnswerLeak(questions, warnings);
        OptionCountAndCue(questions, errors, warnings);
        SingleCorrectScenario(questions, warnings);
        MissingDistractors(pack, warnings);

        return strict ? new LintResult([.. errors, .. warnings], []) : new LintResult(errors, warnings);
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
    private static void OptionReuse(ParsedPack pack, List<Q> questions, List<ValidationError> errors, List<ValidationError> warnings)
    {
        var flagged = new HashSet<string>(StringComparer.Ordinal);
        foreach (var step in pack.Path?.Steps ?? [])
        {
            var inStep = questions.Where(q => step.TopicIds.Contains(q.TopicId)).ToList();
            foreach (var (text, users) in UsersByOption(inStep).Where(g => g.Value.Count > MaxReuse))
            {
                flagged.Add(text);
                errors.Add(new(users[0].File, users[0].Path, $"[G2] Option text \"{Shown(users, text)}\" is used in {users.Count} questions of step {step.Id} (max {MaxReuse}): {Ids(users)}."));
            }
        }

        foreach (var (text, users) in UsersByOption(questions).Where(g => g.Value.Count > MaxReuse && !flagged.Contains(g.Key)))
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
}
