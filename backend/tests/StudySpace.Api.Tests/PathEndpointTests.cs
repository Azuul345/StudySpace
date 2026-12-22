using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using StudySpace.Api.Tests.Support;
using StudySpace.Application.Path;

namespace StudySpace.Api.Tests;

public class PathEndpointTests : ApiTestBase
{
    private const string PathJson = """
        { "schemaVersion": 1, "steps": [
          { "id": "step-1", "title": "Secure first", "topicIds": [ "s3-sec" ], "passMarkPercent": 80 },
          { "id": "step-2", "title": "Then resilient", "topicIds": [ "ha" ], "passMarkPercent": 70 } ] }
        """;

    public override async Task InitializeAsync()
    {
        Client = Factory.CreateClient();
        await Factory.SeedAsync(ApiSamples.VerifiedPack(path: PathJson));
    }

    private Task<HttpResponseMessage> Complete(object body) => Client.PostAsJsonAsync("/api/v1/exams/API-1/path/complete", body);

    private async Task<JsonElement> GetPath() => await Client.GetFromJsonAsync<JsonElement>("/api/v1/exams/API-1/path");

    private async Task CompleteParts(string step, int count)
    {
        foreach (var part in PathParts.Required.Take(count))
        {
            Assert.Equal(HttpStatusCode.OK, (await Complete(new { stepId = step, part, skipped = part == PathParts.Check })).StatusCode);
        }
    }

    [Fact]
    public async Task Get_StepsCarryTheirTopicIdsAsDatabaseIds()
    {
        var path = await GetPath();
        var exam = await Client.GetFromJsonAsync<JsonElement>("/api/v1/exams/API-1");
        var ids = exam.GetProperty("domains").EnumerateArray()
            .SelectMany(d => d.GetProperty("topics").EnumerateArray())
            .ToDictionary(t => t.GetProperty("name").GetString()!, t => t.GetProperty("id").GetInt32());

        var steps = path.GetProperty("steps").EnumerateArray().ToList();

        Assert.Equal([ids["S3 security"]], steps[0].GetProperty("topicIds").EnumerateArray().Select(i => i.GetInt32()));
        Assert.Equal([ids["High availability"]], steps[1].GetProperty("topicIds").EnumerateArray().Select(i => i.GetInt32()));
    }

    [Fact]
    public async Task Topic_ReturnsStoryAndTriggerWords()
    {
        var path = await GetPath();
        var topicId = path.GetProperty("steps")[0].GetProperty("topicIds")[0].GetInt32();

        var lesson = (await Client.GetFromJsonAsync<JsonElement>($"/api/v1/topics/{topicId}")).GetProperty("lesson");

        Assert.Equal(JsonValueKind.String, lesson.GetProperty("story").ValueKind);
        Assert.Equal(JsonValueKind.Array, lesson.GetProperty("triggerWords").ValueKind);
    }

    [Fact]
    public async Task Topic_ReturnsDecisionCardsAndOptionalTryIt()
    {
        var path = await GetPath();
        var topicId = path.GetProperty("steps")[0].GetProperty("topicIds")[0].GetInt32();

        var lesson = (await Client.GetFromJsonAsync<JsonElement>($"/api/v1/topics/{topicId}")).GetProperty("lesson");

        Assert.Equal(JsonValueKind.Array, lesson.GetProperty("decisionCards").ValueKind);
        Assert.Equal(JsonValueKind.Null, lesson.GetProperty("tryIt").ValueKind);
    }

    [Fact]
    public async Task Get_FreshState_NextIsStepOneSummary()
    {
        var path = await GetPath();

        var steps = path.GetProperty("steps").EnumerateArray().ToList();
        Assert.Equal(["step-1", "step-2"], steps.Select(s => s.GetProperty("id").GetString()));
        Assert.Equal("Secure first", steps[0].GetProperty("title").GetString());
        Assert.Equal(80, steps[0].GetProperty("passMarkPercent").GetInt32());
        Assert.Equal(PathParts.All, steps[0].GetProperty("parts").EnumerateArray().Select(p => p.GetProperty("part").GetString()));
        Assert.All(steps[0].GetProperty("parts").EnumerateArray(), p => Assert.Equal("todo", p.GetProperty("status").GetString()));
        Assert.Equal(0, path.GetProperty("overallPercent").GetInt32());
        Assert.False(path.GetProperty("saaReady").GetBoolean());
        Assert.Equal(0, path.GetProperty("stepsDone").GetInt32());
        Assert.Equal(2, path.GetProperty("stepsTotal").GetInt32());
        Assert.Equal(11, path.GetProperty("stepsExpected").GetInt32());
        Assert.Equal(100, path.GetProperty("percentToGo").GetInt32());
        Assert.Equal("step-1", path.GetProperty("next").GetProperty("stepId").GetString());
        Assert.Equal("summary", path.GetProperty("next").GetProperty("part").GetString());
    }

    [Fact]
    public async Task Complete_AdvancesNextAndPercent()
    {
        var response = await Complete(new { stepId = "step-1", part = "summary" });

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var body = await Json(response);
        Assert.Equal("nameIt", body.GetProperty("next").GetProperty("part").GetString());
        var step = body.GetProperty("steps")[0];
        Assert.Equal("done", step.GetProperty("parts")[0].GetProperty("status").GetString());
        Assert.Equal(14, step.GetProperty("percent").GetInt32());
        Assert.Equal(1, body.GetProperty("overallPercent").GetInt32()); // 1 of 77 parts
        Assert.Equal("nameIt", (await GetPath()).GetProperty("next").GetProperty("part").GetString());
    }

    [Fact]
    public async Task Complete_RepeatIsIgnored()
    {
        await Complete(new { stepId = "step-1", part = "summary" });
        Factory.Clock.Advance(TimeSpan.FromHours(1));

        var again = await Complete(new { stepId = "step-1", part = "summary" });

        Assert.Equal(HttpStatusCode.OK, again.StatusCode);
        var rows = await Factory.QueryAsync(async db => (await Task.FromResult(db.PathProgress.ToList())));
        Assert.Single(rows);
        Assert.Equal(new DateTimeOffset(2026, 10, 23, 12, 0, 0, TimeSpan.Zero), rows[0].CompletedAt);
    }

    [Fact]
    public async Task Complete_SkipUnlocksNextWithoutProgress()
    {
        await Complete(new { stepId = "step-1", part = "summary" });

        var body = await Json(await Complete(new { stepId = "step-1", part = "nameIt", skipped = true }));

        Assert.Equal("single", body.GetProperty("next").GetProperty("part").GetString());
        Assert.Equal("skipped", body.GetProperty("steps")[0].GetProperty("parts")[1].GetProperty("status").GetString());
        Assert.Equal(14, body.GetProperty("steps")[0].GetProperty("percent").GetInt32());
    }

    [Fact]
    public async Task Complete_AllRequiredPartsMovesToStepTwo()
    {
        await CompleteParts("step-1", 7);

        var path = await GetPath();

        Assert.Equal(86, path.GetProperty("steps")[0].GetProperty("percent").GetInt32()); // the check is skipped: soft gate, no credit
        Assert.Equal("step-2", path.GetProperty("next").GetProperty("stepId").GetString());
        Assert.Equal("summary", path.GetProperty("next").GetProperty("part").GetString());
    }

    [Fact]
    public async Task Complete_LockedPartIsRefused()
    {
        var response = await Complete(new { stepId = "step-1", part = "single" });

        Assert.Equal(HttpStatusCode.Conflict, response.StatusCode);
        Assert.Equal("summary", (await GetPath()).GetProperty("next").GetProperty("part").GetString());
    }

    [Fact]
    public async Task Complete_TryItIsAlwaysAllowed()
    {
        Assert.Equal(HttpStatusCode.OK, (await Complete(new { stepId = "step-1", part = "tryIt" })).StatusCode);
    }

    [Theory]
    [InlineData("nope", "summary")]
    [InlineData("step-1", "nope")]
    [InlineData("step-1", "")]
    [InlineData("", "summary")]
    [InlineData("step-1", "Summary")]
    public async Task Complete_InvalidIdsAreRejected(string step, string part)
    {
        var response = await Complete(new { stepId = step, part });

        Assert.Equal(step == "nope" ? HttpStatusCode.NotFound : HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Empty(await Factory.QueryAsync(async db => await Task.FromResult(db.PathProgress.ToList())));
    }

    [Fact]
    public async Task Complete_MissingBodyIsRejected()
    {
        var response = await Client.PostAsync("/api/v1/exams/API-1/path/complete", new StringContent("", System.Text.Encoding.UTF8, "application/json"));

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }

    [Fact]
    public async Task Unknown_ExamIs404()
    {
        Assert.Equal(HttpStatusCode.NotFound, (await Client.GetAsync("/api/v1/exams/NOPE/path")).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await Client.PostAsJsonAsync("/api/v1/exams/NOPE/path/complete", new { stepId = "step-1", part = "summary" })).StatusCode);
    }

    [Fact]
    public async Task Get_ExamWithoutPathHasNoSteps()
    {
        using var other = new ApiFactory();
        var client = other.CreateClient();
        await other.SeedAsync(ApiSamples.VerifiedPack());

        var path = await client.GetFromJsonAsync<JsonElement>("/api/v1/exams/API-1/path");

        Assert.Equal(0, path.GetProperty("steps").GetArrayLength());
        Assert.Equal(JsonValueKind.Null, path.GetProperty("next").ValueKind);
    }

    [Fact]
    public async Task Get_UnverifiedPackHasNoSteps()
    {
        using var other = new ApiFactory();
        var client = other.CreateClient();
        await other.SeedAsync(ApiSamples.VerifiedPack(status: "pending", path: PathJson));

        var path = await client.GetFromJsonAsync<JsonElement>("/api/v1/exams/API-1/path");

        Assert.Equal(0, path.GetProperty("steps").GetArrayLength());
    }
}
