using System.Net.Http.Json;
using System.Text.Json;
using StudySpace.Api.Tests.Support;
using StudySpace.Application.ContentPacks;

namespace StudySpace.Api.Tests;

/// Retry rotation (S4): single 8, multiple 6, scenario 6, unseen then least recently seen, missed ones added on top.
public class RotationTests : ApiTestBase
{
    private const string PathJson = """
        { "schemaVersion": 1, "steps": [
          { "id": "step-1", "title": "Secure first", "topicIds": [ "s3-sec" ], "passMarkPercent": 80 } ] }
        """;

    public override async Task InitializeAsync()
    {
        Client = Factory.CreateClient();
        await Factory.SeedAsync(ApiSamples.VerifiedPack(path: PathJson)
            .Select(f => f.Name == "topics/secure.json" ? f with { Content = BigTopic() } : f).ToList());
    }

    /// 30 single, 20 multi (one of them a matching question without a part), 20 scenario and 15 check-pool questions.
    internal static string BigTopic()
    {
        object Choice(string id, string part, bool checkPool = false) => new
        {
            id, part, checkPool, type = part == "multi" ? "multi" : "mcq", difficulty = 1, tags = Array.Empty<string>(), prompt = id,
            options = new[] { "a", "b", "c", "d" }.Select(o => new { id = o, text = o, correct = o == "a" || (part == "multi" && o == "b") }),
            explanation = "Because.", sources = new[] { "https://example.com/s" },
        };

        var questions = Enumerable.Range(1, 30).Select(i => Choice($"single-{i}", "single"))
            .Concat(Enumerable.Range(1, 19).Select(i => Choice($"multi-{i}", "multi")))
            .Append(new
            {
                id = "multi-match", type = "matching", difficulty = 1, tags = Array.Empty<string>(), prompt = "multi-match",
                pairs = new[] { new { left = "KMS", right = "Keys" }, new { left = "WAF", right = "Filter" } },
                explanation = "Because.", sources = new[] { "https://example.com/s" },
            })
            .Concat(Enumerable.Range(1, 20).Select(i => Choice($"scenario-{i}", "scenario")))
            .Concat(Enumerable.Range(1, 15).Select(i => Choice($"check-{i}", "single", checkPool: true)))
            .ToList();

        return JsonSerializer.Serialize(new
        {
            schemaVersion = 1, topicId = "s3-sec", domainId = "secure", name = "S3 security",
            lesson = new { summary = "Summary.", keyPoints = new[] { "Point" }, docLinks = new[] { "https://example.com/doc" } },
            scenarios = Array.Empty<object>(), questions,
        });
    }

    [Fact]
    public async Task TheStepCheck_Asks60DifferentQuestions()
    {
        var prompts = Prompts(await Start("check"));

        Assert.Equal(60, prompts.Count);
        Assert.Equal(60, prompts.Distinct().Count());
    }

    private Task<JsonElement> Start(string part) => StartAttempt(new { examCode = "API-1", form = "path", stepId = "step-1", part });

    private static List<JsonElement> Questions(JsonElement attempt) => attempt.GetProperty("questions").EnumerateArray().ToList();

    private static List<string> Prompts(JsonElement attempt) => Questions(attempt).Select(q => q.GetProperty("prompt").GetString()!).ToList();

    private async Task AnswerEach(JsonElement attempt, bool correct)
    {
        foreach (var q in Questions(attempt))
        {
            object answer = q.GetProperty("type").GetString() switch
            {
                "matching" => new { pairs = new[] { new { left = "KMS", right = correct ? "Keys" : "Filter" }, new { left = "WAF", right = correct ? "Filter" : "Keys" } } },
                "multi" => new { selected = correct ? new[] { "a", "b" } : ["c"] },
                _ => new { selected = correct ? new[] { "a" } : ["c"] },
            };
            Assert.True((await Answer(attempt, q, answer)).IsSuccessStatusCode);
        }
    }

    [Theory]
    [InlineData("single", 8, 30)]
    [InlineData("multi", 6, 20)]
    [InlineData("scenario", 6, 20)]
    public async Task FourAttempts_UseTheWholeSectionPool(string part, int size, int pool)
    {
        var seen = new HashSet<string>();
        for (var i = 0; i < 4; i++)
        {
            var attempt = await Start(part);
            Assert.Equal(size, Prompts(attempt).Count);
            Assert.All(Prompts(attempt), p => Assert.StartsWith(part, p));
            await AnswerEach(attempt, correct: true);
            seen.UnionWith(Prompts(attempt));
            Factory.Clock.Advance(TimeSpan.FromDays(1));
        }

        Assert.Equal(pool, seen.Count);
    }

    [Fact]
    public async Task OnceEverythingIsSeen_TheLeastRecentlySeenComeFirst()
    {
        var attempts = new List<List<string>>();
        for (var i = 0; i < 5; i++)
        {
            var attempt = await Start("single");
            await AnswerEach(attempt, correct: true);
            attempts.Add(Prompts(attempt));
            Factory.Clock.Advance(TimeSpan.FromDays(1));
        }

        // Attempt 4 took the last 6 unseen and 2 of attempt 1, so attempt 5 is the other 6 of attempt 1 and 2 of attempt 2.
        var oldest = attempts[0].Except(attempts[3]).ToList();
        Assert.Equal(6, oldest.Count);
        Assert.All(oldest, p => Assert.Contains(p, attempts[4]));
        Assert.All(attempts[4].Except(oldest), p => Assert.Contains(p, attempts[1]));
    }

    [Theory]
    [InlineData("single", 8)]
    [InlineData("multi", 6)]
    [InlineData("scenario", 6)]
    public async Task MissedQuestionsOfTheSection_AreAddedOnTop_AtMostFour_WithoutDuplicates(string part, int size)
    {
        var first = await Start(part);
        await AnswerEach(first, correct: false);
        Factory.Clock.Advance(TimeSpan.FromDays(1));

        var second = Prompts(await Start(part));

        Assert.Equal(size + 4, second.Count);
        Assert.Equal(second.Count, second.Distinct().Count());
        Assert.Equal(4, second.Intersect(Prompts(first)).Count());
        Assert.All(second, p => Assert.StartsWith(part, p));
    }

    [Fact]
    public async Task CheckPoolQuestionsInTheBank_AreNeverAddedToAPart()
    {
        for (var i = 0; i < 4; i++) // miss every check question the step checks serve
        {
            await AnswerEach(await Start("check"), correct: false);
            Factory.Clock.Advance(TimeSpan.FromDays(1));
        }

        for (var i = 0; i < 6; i++)
        {
            var attempt = await Start("single");
            Assert.DoesNotContain(Prompts(attempt), p => p.StartsWith("check", StringComparison.Ordinal));
            Factory.Clock.Advance(TimeSpan.FromDays(1));
        }
    }

    [Fact]
    public async Task QuestionAndOptionOrder_AreShuffled()
    {
        var attempt = await Start("single");

        var ids = Questions(attempt).Select(q => q.GetProperty("id").GetInt32()).ToList();
        Assert.NotEqual(ids.Order(), ids);
        var orders = Questions(attempt).Select(q => string.Concat(q.GetProperty("options").EnumerateArray().Select(o => o.GetProperty("id").GetString()))).ToList();
        Assert.True(orders.Distinct().Count() > 1, string.Join(",", orders));
        Assert.All(orders, o => Assert.Equal("abcd", string.Concat(o.Order())));
    }

    [Fact]
    public async Task OtherForms_OfAnExamWithAPath_ShuffleOptionsToo()
    {
        var attempt = await StartDrill("S3 security");

        var orders = Questions(attempt).Where(q => q.GetProperty("type").GetString() != "matching")
            .Select(q => string.Concat(q.GetProperty("options").EnumerateArray().Select(o => o.GetProperty("id").GetString())));
        Assert.True(orders.Distinct().Count() > 1);
    }

    [Fact]
    public async Task BankReview_IsShuffledToo()
    {
        await AnswerEach(await Start("single"), correct: false);

        var ids = Questions(await StartAttempt(new { examCode = "API-1", form = "bank" })).Select(q => q.GetProperty("id").GetInt32()).ToList();

        Assert.NotEqual(ids.Order(), ids);
    }
}
