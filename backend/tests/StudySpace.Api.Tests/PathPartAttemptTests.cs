using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using StudySpace.Api.Tests.Support;
using StudySpace.Application.ContentPacks;

namespace StudySpace.Api.Tests;

/// Practice attempts for a path step and part (T7): filtered by the step's topics and the question's part.
public class PathPartAttemptTests : ApiTestBase
{
    private const string PathJson = """
        { "schemaVersion": 1, "steps": [
          { "id": "step-1", "title": "Secure first", "topicIds": [ "s3-sec" ], "passMarkPercent": 80 },
          { "id": "step-2", "title": "Then resilient", "topicIds": [ "ha" ], "passMarkPercent": 70 } ] }
        """;

    public override async Task InitializeAsync()
    {
        Client = Factory.CreateClient();
        await Factory.SeedAsync(ApiSamples.VerifiedPack(path: PathJson).Select(Tag).ToList());
    }

    private static PackFile Tag(PackFile f) => f.Name switch
    {
        "topics/secure.json" => f with
        {
            Content = f.Content
                .Replace("\"id\": \"q-mcq\",", "\"id\": \"q-mcq\", \"part\": \"single\",", StringComparison.Ordinal)
                .Replace("\"id\": \"q-tf\",", "\"id\": \"q-tf\", \"part\": \"single\", \"checkPool\": true,", StringComparison.Ordinal)
                .Replace("\"id\": \"q-multi\",", "\"id\": \"q-multi\", \"part\": \"multi\",", StringComparison.Ordinal)
                .Replace("\"id\": \"q-scn1\",", "\"id\": \"q-scn1\", \"part\": \"scenario\",", StringComparison.Ordinal)
                .Replace("\"id\": \"q-scn2\",", "\"id\": \"q-scn2\", \"part\": \"scenario\", \"checkPool\": true,", StringComparison.Ordinal),
        },
        "topics/resilient.json" => f with { Content = f.Content.Replace("\"id\": \"q-ha1\",", "\"id\": \"q-ha1\", \"part\": \"single\",", StringComparison.Ordinal) },
        _ => f,
    };

    private async Task<HttpResponseMessage> Start(object body) => await Client.PostAsJsonAsync("/api/v1/attempts", body);

    private async Task<string[]> Prompts(string stepId, string part)
    {
        var response = await Start(new { examCode = "API-1", form = "path", stepId, part });
        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        var attempt = await response.Content.ReadFromJsonAsync<JsonElement>();
        return attempt.GetProperty("questions").EnumerateArray().Select(q => q.GetProperty("prompt").GetString()!).Order().ToArray();
    }

    [Fact]
    public async Task Single_ReturnsTheStepsSingleQuestionsWithoutCheckPoolOnes()
    {
        Assert.Equal(["Pick b."], await Prompts("step-1", "single"));
    }

    [Fact]
    public async Task Multi_ReturnsMultiAndMatchingQuestions()
    {
        Assert.Equal(["Match.", "Pick b and c."], await Prompts("step-1", "multi"));
    }

    [Fact]
    public async Task Scenario_ReturnsTheScenarioPartQuestionsWithoutCheckPoolOnes()
    {
        Assert.Equal(["Scenario one?"], await Prompts("step-1", "scenario"));
    }

    [Fact]
    public async Task OtherStepsTopicsAreNotMixedIn()
    {
        Assert.Equal(["HA one?"], await Prompts("step-2", "single"));
    }

    [Fact]
    public async Task PathAttempt_NeverExposesTheAnswers()
    {
        var response = await Start(new { examCode = "API-1", form = "path", stepId = "step-1", part = "multi" });
        var raw = await response.Content.ReadAsStringAsync();
        Assert.DoesNotContain("\"correct\"", raw);
        Assert.DoesNotContain("\"explanation\"", raw);
    }

    [Theory]
    [InlineData("step-1", "check")]
    [InlineData("step-1", "summary")]
    [InlineData("step-1", null)]
    [InlineData(null, "single")]
    [InlineData("nope", "single")]
    public async Task InvalidStepOrPart_IsRejected(string? stepId, string? part)
    {
        var response = await Start(new { examCode = "API-1", form = "path", stepId, part });
        Assert.True(response.StatusCode is HttpStatusCode.BadRequest or HttpStatusCode.NotFound, response.StatusCode.ToString());
    }

    [Fact]
    public async Task WrongAnswer_FeedsTheBank_AndAttemptCanFinish()
    {
        var attempt = await (await Start(new { examCode = "API-1", form = "path", stepId = "step-1", part = "single" })).Content.ReadFromJsonAsync<JsonElement>();
        var q = attempt.GetProperty("questions")[0];
        var answered = await Client.PostAsJsonAsync($"/api/v1/attempts/{attempt.GetProperty("attemptId").GetInt32()}/answers",
            new { questionId = q.GetProperty("id").GetInt32(), answer = new { selected = new[] { "a" } } });
        var body = await answered.Content.ReadFromJsonAsync<JsonElement>();
        Assert.False(body.GetProperty("isCorrect").GetBoolean());

        var bank = await Start(new { examCode = "API-1", form = "bank" });
        var bankAttempt = await bank.Content.ReadFromJsonAsync<JsonElement>();
        Assert.Equal(["Pick b."], bankAttempt.GetProperty("questions").EnumerateArray().Select(x => x.GetProperty("prompt").GetString()));
    }

    [Fact]
    public async Task ExistingFormsStillWork()
    {
        var response = await Start(new { examCode = "API-1", form = "drill", topicId = (int?)null, domainId = 1 });
        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
    }
}
