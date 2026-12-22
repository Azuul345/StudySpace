using System.Net.Http.Json;
using System.Text.Json;
using StudySpace.Api.Tests.Support;

namespace StudySpace.Api.Tests;

/// Weak spots grouped by step, then section (S6): counts, playing one group or all.
public class WeakGroupTests : ApiTestBase
{
    private const string SecureStep = """{ "id": "step-1", "title": "Secure first", "topicIds": [ "s3-sec" ], "passMarkPercent": 80 }""";
    private const string ResilientStep = """{ "id": "step-2", "title": "Then resilient", "topicIds": [ "ha" ], "passMarkPercent": 70 }""";

    public override Task InitializeAsync()
    {
        Client = Factory.CreateClient();
        return Task.CompletedTask; // each test seeds its own path
    }

    /// The big topic (single, multi with a part-less matching question, scenario, check pool) plus the two part-less HA questions.
    private Task Seed(params string[] steps)
    {
        var path = steps.Length == 0 ? null : $$"""{ "schemaVersion": 1, "steps": [ {{string.Join(",", steps)}} ] }""";
        return Factory.SeedAsync(ApiSamples.VerifiedPack(path: path)
            .Select(f => f.Name == "topics/secure.json" ? f with { Content = RotationTests.BigTopic() } : f).ToList());
    }

    /// Answers every listed question of the exam wrongly, so it enters the bank.
    private async Task Miss(params string[] prompts)
    {
        foreach (var topic in new[] { "S3 security", "High availability" })
        {
            var attempt = await StartAttempt(new { examCode = "API-1", form = "drill", topicId = await TopicId(topic), count = 100 });
            foreach (var q in attempt.GetProperty("questions").EnumerateArray().Where(q => prompts.Contains(q.GetProperty("prompt").GetString())))
            {
                object answer = q.GetProperty("type").GetString() == "matching"
                    ? new { pairs = new[] { new { left = "KMS", right = "Filter" }, new { left = "WAF", right = "Keys" } } }
                    : new { selected = new[] { q.GetProperty("options").EnumerateArray().Any(o => o.GetProperty("id").GetString() == "c") ? "c" : "b" } };
                Assert.True((await Answer(attempt, q, answer)).IsSuccessStatusCode);
            }
        }
    }

    private async Task<List<string>> Groups()
    {
        var bank = await Client.GetFromJsonAsync<JsonElement>("/api/v1/bank?examCode=API-1");
        var groups = bank.GetProperty("groups").EnumerateArray().ToList();
        Assert.Equal(bank.GetProperty("total").GetInt32(), groups.Sum(g => g.GetProperty("count").GetInt32()));
        return groups.Select(g => $"{g.GetProperty("stepId").GetString()}|{g.GetProperty("title").GetString()}|{g.GetProperty("count").GetInt32()}|" +
            string.Join(",", g.GetProperty("sections").EnumerateArray().Select(s => $"{s.GetProperty("part").GetString()}:{s.GetProperty("count").GetInt32()}"))).ToList();
    }

    private async Task<string[]> Play(string? stepId = null, string? part = null)
    {
        var attempt = await StartAttempt(new { examCode = "API-1", form = "bank", stepId, part });
        return attempt.GetProperty("questions").EnumerateArray().Select(q => q.GetProperty("prompt").GetString()!).Order(StringComparer.Ordinal).ToArray();
    }

    [Fact]
    public async Task Groups_FollowThePathsStepOrder_ThenSingleMultiScenario()
    {
        await Seed(ResilientStep, SecureStep);
        await Miss("scenario-1", "multi-match", "multi-1", "check-1", "single-1", "HA one?");

        Assert.Equal(
            ["step-2|Then resilient|1|other:1", "step-1|Secure first|5|single:2,multi:2,scenario:1"],
            await Groups());
    }

    [Fact]
    public async Task OneStepOrOneSectionCanBePlayed()
    {
        await Seed(SecureStep, ResilientStep);
        await Miss("scenario-1", "multi-match", "single-1", "check-1", "HA one?");

        Assert.Equal(["check-1", "single-1"], await Play("step-1", "single"));
        Assert.Equal(["multi-match"], await Play("step-1", "multi"));
        Assert.Equal(["check-1", "multi-match", "scenario-1", "single-1"], await Play("step-1"));
        Assert.Equal(["HA one?"], await Play("step-2"));
    }

    [Fact]
    public async Task QuestionsOutsideEveryStep_FormAnOtherGroup_ThatCanBePlayed()
    {
        await Seed(SecureStep);
        await Miss("single-1", "HA one?", "HA two?");

        Assert.Equal(["step-1|Secure first|1|single:1", "|Other|2|other:2"], await Groups());
        Assert.Equal(["HA one?", "HA two?"], await Play(""));
    }

    [Fact]
    public async Task All_IsNotCutOffAtTwenty()
    {
        await Seed(SecureStep);
        var missed = Enumerable.Range(1, 25).Select(i => $"single-{i}").ToArray();
        await Miss(missed);

        Assert.Equal(25, (await Play()).Length);
    }

    [Fact]
    public async Task AnExamWithoutAPath_HasOneGroup_AndStillPlays()
    {
        await Seed();
        await Miss("single-1", "HA one?");

        Assert.Equal(["|Other|2|single:1,other:1"], await Groups());
        Assert.Equal(["HA one?", "single-1"], await Play());
    }
}
