using System.Text.Json;
using StudySpace.Application.ContentPacks;

namespace StudySpace.Application.Tests.ContentPacks;

/// Guard rails G1 to G6 and G8 (docs/03 'Guard rails'). Each test changes one thing in a clean pack.
[Trait("Req", "REQ-IMP-001")]
public class PackLintTests
{
    private sealed record Q(string Id, string Type, string Prompt, string[] Correct, string[] Wrong, string? Part, string? ScenarioId = null);

    private static readonly string[] Pool = ["Alpha service", "Beta service", "Gamma service", "Delta service", "Epsilon service", "Zeta service", "Eta service", "Theta service", "Iota service", "Kappa service", "Lambda service", "Mu service"];

    private static string Opt(int seed, int n) => Pool[(seed * 3 + n) % Pool.Length];

    private static Q Single(string id, int seed, string? prompt = null, string? part = "single") =>
        new(id, "mcq", prompt ?? $"Which service number {seed} fits the need?", [Opt(seed, 0)], [Opt(seed, 1), Opt(seed, 2)], part);

    private static string QuestionJson(Q q)
    {
        var options = q.Correct.Select(t => (t, true)).Concat(q.Wrong.Select(t => (t, false)))
            .Select((o, i) => new Dictionary<string, object> { ["id"] = $"o{i + 1}", ["text"] = o.t, ["correct"] = o.Item2 }).ToList();
        var d = new Dictionary<string, object>
        {
            ["id"] = q.Id, ["type"] = q.Type, ["difficulty"] = 1, ["tags"] = Array.Empty<string>(), ["prompt"] = q.Prompt,
            ["options"] = options, ["explanation"] = "Because.", ["sources"] = new[] { "https://example.com/s" },
        };
        if (q.Part is not null) { d["part"] = q.Part; }
        if (q.ScenarioId is not null) { d["scenarioId"] = q.ScenarioId; }
        return JsonSerializer.Serialize(d);
    }

    private static string TopicJson(string topicId, IEnumerable<string> questionJson) => $$"""
    {
      "schemaVersion": 1, "topicId": "{{topicId}}", "domainId": "secure", "name": "{{topicId}}",
      "lesson": { "summary": "S.", "keyPoints": [ "K" ], "docLinks": [ "https://example.com/d" ] },
      "scenarios": [ { "id": "sc-1", "text": "A story." } ],
      "questions": [ {{string.Join(",", questionJson)}} ]
    }
    """;

    private static string CardsJson(bool distractors) => distractors
        ? """{ "schemaVersion": 1, "cards": [ { "id": "fc-1", "term": "T", "definition": "Right.", "distractors": [ "Wrong one.", "Wrong two." ], "sources": [ "https://example.com/s" ] } ] }"""
        : """{ "schemaVersion": 1, "cards": [ { "id": "fc-1", "term": "T", "definition": "Right.", "sources": [ "https://example.com/s" ] } ] }""";

    /// Step a = topic t1, step b = topic t2. Without questions for t2 the pack has one step.
    private static List<PackFile> Pack(Q[] t1, Q[]? t2 = null, bool path = true, bool distractors = true)
    {
        var files = new List<PackFile>
        {
            new("pack.json", PackSamples.Manifest),
            new("topics/t1.json", TopicJson("t1", t1.Select(QuestionJson))),
            new("flashcards.json", CardsJson(distractors)),
        };
        if (t2 is not null)
        {
            files.Add(new("topics/t2.json", TopicJson("t2", t2.Select(QuestionJson))));
        }

        if (path)
        {
            var steps = t2 is null
                ? """{ "id": "step-a", "title": "A", "topicIds": [ "t1" ], "passMarkPercent": 80 }"""
                : """{ "id": "step-a", "title": "A", "topicIds": [ "t1" ], "passMarkPercent": 80 }, { "id": "step-b", "title": "B", "topicIds": [ "t2" ], "passMarkPercent": 80 }""";
            files.Add(new("path.json", $$"""{ "schemaVersion": 1, "steps": [ {{steps}} ] }"""));
        }

        return files;
    }

    private static Q[] Clean() => [Single("q-one", 1), Single("q-two", 2), Single("q-three", 3)];

    private static LintResult Run(List<PackFile> files, bool strict = false)
    {
        var structural = PackValidator.Validate(files);
        Assert.True(structural.IsValid, string.Join("; ", structural.Errors.Select(e => $"{e.File} {e.Path}: {e.Message}")));
        return PackLint.Run(files, strict);
    }

    private static bool Has(IEnumerable<ValidationError> list, string rule) => list.Any(e => e.Message.StartsWith($"[{rule}]", StringComparison.Ordinal));

    [Fact]
    public void Run_CleanPack_NoFindings()
    {
        var result = Run(Pack(Clean()), strict: true);
        Assert.Empty(result.Errors);
        Assert.Empty(result.Warnings);
    }

    [Fact]
    public void Run_Strict_TurnsWarningsIntoErrors()
    {
        var files = Pack(Clean(), distractors: false);
        Assert.Empty(Run(files).Errors);
        Assert.Contains(Run(files, strict: true).Errors, e => e.Message.StartsWith("[G6]", StringComparison.Ordinal));
        Assert.Empty(Run(files, strict: true).Warnings);
    }

    // G1: part must match type
    [Fact]
    public void G1_PackWithPath_QuestionWithoutPart_Error()
    {
        var qs = Clean();
        qs[0] = Single("q-one", 1, part: null);
        Assert.Contains(Run(Pack(qs)).Errors, e => e.Path == "questions[0]" && Has([e], "G1"));
    }

    [Fact]
    public void G1_PackWithoutPath_QuestionWithoutPart_Fine()
    {
        var qs = Clean();
        qs[0] = Single("q-one", 1, part: null);
        Assert.Empty(Run(Pack(qs, path: false)).Errors);
    }

    [Theory]
    [InlineData("mcq", "multi")]
    [InlineData("mcq", "scenario")]
    [InlineData("multi", "single")]
    [InlineData("multi", "scenario")]
    public void G1_PartDoesNotMatchType_Error(string type, string part)
    {
        var q = type == "mcq"
            ? new Q("q-x", "mcq", "Which service fits?", ["Alpha service"], ["Beta service", "Gamma service"], part)
            : new Q("q-x", "multi", "Which TWO services fit?", ["Alpha service", "Beta service"], ["Gamma service", "Delta service"], part);
        Assert.Contains(Run(Pack([q])).Errors, e => Has([e], "G1"));
    }

    [Fact]
    public void G1_SingleQuestionWithScenarioId_Error()
    {
        var q = new Q("q-x", "mcq", "Which service fits?", ["Alpha service"], ["Beta service", "Gamma service"], "single", "sc-1");
        Assert.Contains(Run(Pack([q])).Errors, e => Has([e], "G1"));
    }

    [Fact]
    public void G1_ScenarioPartNeedsScenarioId()
    {
        var bad = new Q("q-x", "mcq", "Which service fits?", ["Alpha service"], ["Beta service", "Gamma service"], "scenario");
        var good = bad with { ScenarioId = "sc-1" };
        Assert.Contains(Run(Pack([bad])).Errors, e => Has([e], "G1"));
        Assert.DoesNotContain(Run(Pack([good])).Errors, e => Has([e], "G1"));
    }

    [Fact]
    public void G1_McqWithScenarioId_IsAllowedInScenarioPart()
    {
        var mcq = new Q("q-x", "mcq", "Which service fits?", ["Alpha service"], ["Beta service", "Gamma service"], "scenario", "sc-1");
        var multi = new Q("q-y", "scenario", "Which TWO services fit?", ["Alpha service", "Beta service"], ["Gamma service", "Delta service"], "scenario", "sc-1");
        Assert.Empty(Run(Pack([mcq, multi])).Errors);
    }

    [Fact]
    public void G1_OrderingAndTypedLiveInTheMultiPart()
    {
        var files = PackSamples.ValidPack();
        var topic = PackSamples.Topic.Replace("\"id\": \"s3sec-006\",", "\"id\": \"s3sec-006\", \"part\": \"multi\",", StringComparison.Ordinal)
            .Replace("\"id\": \"s3sec-007\",", "\"id\": \"s3sec-007\", \"part\": \"single\",", StringComparison.Ordinal);
        files[files.FindIndex(f => f.Name == "topics/s3-security.json")] = new("topics/s3-security.json", topic);
        var errors = Run(files).Errors.Where(e => Has([e], "G1")).ToList();
        Assert.Single(errors);
        Assert.Contains("s3sec-007", errors[0].Message);
    }

    // G2: option reuse
    [Fact]
    public void G2_SameOptionInThreeQuestionsOfOneStep_Error()
    {
        var qs = new[]
        {
            new Q("q-a", "mcq", "First prompt about apples?", ["Shared option"], ["Beta service", "Gamma service"], "single"),
            new Q("q-b", "mcq", "Second prompt about pears?", ["Delta service"], ["shared option!", "Gamma service"], "single"),
            new Q("q-c", "mcq", "Third prompt about plums?", ["Epsilon service"], ["Zeta service", "SHARED   option"], "single"),
        };
        var error = Assert.Single(Run(Pack(qs)).Errors, e => Has([e], "G2"));
        Assert.Contains("q-a", error.Message);
        Assert.Contains("q-b", error.Message);
        Assert.Contains("q-c", error.Message);
    }

    [Fact]
    public void G2_SameOptionInTwoQuestions_Fine()
    {
        var qs = new[]
        {
            new Q("q-a", "mcq", "First prompt about apples?", ["Shared option"], ["Beta service", "Gamma service"], "single"),
            new Q("q-b", "mcq", "Second prompt about pears?", ["Delta service"], ["Shared option", "Gamma service2"], "single"),
        };
        var result = Run(Pack(qs));
        Assert.Empty(result.Errors);
        Assert.False(Has(result.Warnings, "G2"));
    }

    [Fact]
    public void G2_SameOptionInThreeQuestionsAcrossSteps_Warning()
    {
        var t1 = new[]
        {
            new Q("q-a", "mcq", "First prompt about apples?", ["Shared option"], ["Beta service", "Gamma service"], "single"),
            new Q("q-b", "mcq", "Second prompt about pears?", ["Delta service"], ["Shared option", "Gamma service2"], "single"),
        };
        var t2 = new[] { new Q("q-c", "mcq", "Third prompt about plums?", ["Epsilon service"], ["Zeta service", "Shared option"], "single") };
        var result = Run(Pack(t1, t2));
        Assert.Empty(result.Errors);
        var warning = Assert.Single(result.Warnings, w => Has([w], "G2"));
        Assert.Contains("q-c", warning.Message);
    }

    // G3: near-duplicate prompts
    [Fact]
    public void G3_SamePromptWords_Warning()
    {
        var qs = Clean();
        qs[1] = Single("q-two", 2, prompt: "Which service number 1 fits the need");
        var warning = Assert.Single(Run(Pack(qs)).Warnings, w => Has([w], "G3"));
        Assert.Contains("q-one", warning.Message);
        Assert.Contains("q-two", warning.Message);
    }

    [Fact]
    public void G3_ReorderedWordsAndPunctuation_StillDuplicate()
    {
        var qs = Clean();
        qs[1] = Single("q-two", 2, prompt: "Need the fits service, which number 1?");
        Assert.Contains(Run(Pack(qs)).Warnings, w => Has([w], "G3"));
    }

    // G4: answer leak
    [Fact]
    public void G4_PromptContainsCorrectOption_Warning()
    {
        var qs = Clean();
        qs[0] = Single("q-one", 1, prompt: "Is the Beta service the right choice here?") with { Correct = ["Beta service"], Wrong = ["Gamma service", "Delta service"] };
        var warning = Assert.Single(Run(Pack(qs)).Warnings, w => Has([w], "G4"));
        Assert.Contains("q-one", warning.Message);
    }

    [Fact]
    public void G4_PromptContainsWrongOption_Fine()
    {
        var qs = Clean();
        qs[0] = Single("q-one", 1, prompt: "Is the Gamma service the right choice here?") with { Correct = ["Beta service"], Wrong = ["Gamma service", "Delta service"] };
        Assert.False(Has(Run(Pack(qs)).Warnings, "G4"));
    }

    // G5: option count and multi cue
    [Theory]
    [InlineData(2, true)]
    [InlineData(3, false)]
    [InlineData(5, false)]
    [InlineData(6, true)]
    public void G5_OptionCount_ThreeToFive(int count, bool error)
    {
        var wrong = Enumerable.Range(0, count - 1).Select(i => $"Wrong option number {i}").ToArray();
        var q = new Q("q-x", "mcq", "Which option fits here?", ["The right option"], wrong, "single");
        Assert.Equal(error, Has(Run(Pack([q])).Errors, "G5"));
    }

    [Fact]
    public void G5_MultiPromptWithoutCue_Warning()
    {
        var bad = new Q("q-x", "multi", "Which services fit here?", ["Alpha service", "Beta service"], ["Gamma service", "Delta service"], "multi");
        Assert.Contains(Run(Pack([bad])).Warnings, w => Has([w], "G5"));
    }

    [Theory]
    [InlineData("Which TWO services fit here?")]
    [InlineData("Which three services fit here?")]
    [InlineData("Which services fit here? Select all that apply.")]
    public void G5_MultiPromptWithCue_Fine(string prompt)
    {
        var q = new Q("q-x", "multi", prompt, ["Alpha service", "Beta service"], ["Gamma service", "Delta service"], "multi");
        Assert.Empty(Run(Pack([q])).Warnings);
    }

    // G6: flashcards without distractors
    [Fact]
    public void G6_CardWithoutDistractors_Warning()
    {
        var warning = Assert.Single(Run(Pack(Clean(), distractors: false)).Warnings, w => Has([w], "G6"));
        Assert.Contains("fc-1", warning.Message);
    }

    // G8: type scenario with one correct answer
    [Fact]
    public void G8_ScenarioTypeWithOneCorrect_Warning()
    {
        var q = new Q("q-x", "scenario", "Which service fits here?", ["Alpha service"], ["Beta service", "Gamma service"], "scenario", "sc-1");
        Assert.Contains(Run(Pack([q])).Warnings, w => Has([w], "G8"));
    }
}
