using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using StudySpace.Api.Tests.Support;

namespace StudySpace.Api.Tests;

/// Optional flashcard fields on the list endpoint, and a single-answer scenario (mcq with a scenarioId).
[Trait("Req", "REQ-FC-001")]
public class FlashcardLinkTests : ApiTestBase
{
    private const string PathJson = """
        { "schemaVersion": 1, "steps": [
          { "id": "step-1", "title": "Secure first", "topicIds": [ "s3-sec" ], "passMarkPercent": 80 },
          { "id": "step-2", "title": "Then resilient", "topicIds": [ "ha" ], "passMarkPercent": 70 } ] }
        """;

    private const string Cards = """
        { "schemaVersion": 1, "cards": [
          { "id": "fc-1", "term": "KMS", "definition": "Key service.", "topicId": "s3-sec", "distractors": [ "Web filter.", "Object store." ], "sources": [ "https://example.com/s" ] },
          { "id": "fc-2", "term": "WAF", "definition": "Web filter.", "topicId": "ha", "sources": [ "https://example.com/s" ] },
          { "id": "fc-3", "term": "S3", "definition": "Object store.", "sources": [ "https://example.com/s" ] },
          { "id": "fc-4", "term": "EC2", "definition": "Virtual servers.", "topicId": "ha", "deck": "services", "sources": [ "https://example.com/s" ] }
        ] }
        """;

    public override async Task InitializeAsync()
    {
        Client = Factory.CreateClient();
        await Factory.SeedAsync(ApiSamples.VerifiedPack(path: PathJson, flashcards: Cards, singleAnswerScenario: true));
    }

    private async Task<List<JsonElement>> List(string query = "") =>
        (await Client.GetFromJsonAsync<JsonElement>($"/api/v1/flashcards?examCode=API-1{query}")).EnumerateArray().ToList();

    private static string[] Terms(IEnumerable<JsonElement> cards) => cards.Select(c => c.GetProperty("term").GetString()!).Order().ToArray();

    [Fact]
    public async Task List_ReturnsTopicIdAndDistractors()
    {
        var cards = await List();
        var kms = cards.Single(c => c.GetProperty("term").GetString() == "KMS");

        Assert.Equal(await TopicId("S3 security"), kms.GetProperty("topicId").GetInt32());
        Assert.Equal(["Web filter.", "Object store."], kms.GetProperty("distractors").EnumerateArray().Select(d => d.GetString()));
    }

    [Fact]
    public async Task List_CardWithoutTheFields_HasNullTopicAndNoDistractors()
    {
        var s3 = (await List()).Single(c => c.GetProperty("term").GetString() == "S3");

        Assert.Equal(JsonValueKind.Null, s3.GetProperty("topicId").ValueKind);
        Assert.Empty(s3.GetProperty("distractors").EnumerateArray());
    }

    [Fact]
    public async Task List_FilterByTopicId()
    {
        Assert.Equal(["EC2", "WAF"], Terms(await List($"&topicId={await TopicId("High availability")}")));
    }

    [Fact]
    public async Task List_FilterByStepId_OnlyCardsOfThatStepsTopics()
    {
        Assert.Equal(["KMS"], Terms(await List("&stepId=step-1")));
        Assert.Equal(["EC2", "WAF"], Terms(await List("&stepId=step-2")));
    }

    [Fact]
    public async Task List_UnknownStepId_NotFound()
    {
        Assert.Equal(HttpStatusCode.NotFound, (await Client.GetAsync("/api/v1/flashcards?examCode=API-1&stepId=nope")).StatusCode);
    }

    [Fact]
    public async Task McqWithScenario_ShowsTheScenarioAndGradesOneAnswer()
    {
        var drill = await StartDrill("S3 security");
        var question = Question(drill, "Scenario two?");
        Assert.Equal("mcq", question.GetProperty("type").GetString());
        Assert.Equal("A company stores logs.", question.GetProperty("scenario").GetProperty("text").GetString());

        Assert.Equal(HttpStatusCode.BadRequest, (await Answer(drill, question, new { selected = new[] { "a", "b" } })).StatusCode);
        var graded = await Json(await Answer(drill, question, new { selected = new[] { "b" } }));
        Assert.True(graded.GetProperty("isCorrect").GetBoolean());
    }

    [Fact]
    public async Task List_ReturnsTheDeck()
    {
        var cards = await List();

        Assert.Equal("services", cards.Single(c => c.GetProperty("term").GetString() == "EC2").GetProperty("deck").GetString());
        Assert.Equal(JsonValueKind.Null, cards.Single(c => c.GetProperty("term").GetString() == "KMS").GetProperty("deck").ValueKind);
    }

    [Fact]
    public async Task Path_HasServicesPart_OnlyOnTheStepWithServiceCards()
    {
        var path = await Client.GetFromJsonAsync<JsonElement>("/api/v1/exams/API-1/path");
        string[] Parts(int step) => path.GetProperty("steps")[step].GetProperty("parts").EnumerateArray().Select(p => p.GetProperty("part").GetString()!).ToArray();

        Assert.DoesNotContain("services", Parts(0));
        Assert.Equal("services", Parts(1)[2]);
    }

    [Fact]
    public async Task Complete_ServicesOnAStepWithoutServiceCards_IsRejected()
    {
        var response = await Client.PostAsJsonAsync("/api/v1/exams/API-1/path/complete", new { stepId = "step-1", part = "services", skipped = true });

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }
}
