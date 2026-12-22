using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using System.Text.Json.Nodes;
using StudySpace.Api.Tests.Support;
using StudySpace.Application.ContentPacks;

namespace StudySpace.Api.Tests;

/// S8: what a newer pack version dropped is never served or counted again, and answer history stays.
public class RetiredContentTests : ApiTestBase
{
    private const string PathJson = """
        { "schemaVersion": 1, "steps": [ { "id": "step-1", "title": "Secure", "topicIds": [ "s3-sec" ], "passMarkPercent": 80 } ] }
        """;

    private static readonly string[] Dropped = ["Pick b.", "Scenario two?"];

    public override async Task InitializeAsync()
    {
        Client = Factory.CreateClient();
        await Factory.SeedAsync(ApiSamples.VerifiedPack(path: PathJson));
    }

    /// Version 2 of the same pack without q-mcq (it has the only caveat), q-scn2 and flashcard fc-2.
    private Task ImportSmaller(params string[] alsoDropped) => Factory.SeedAsync(ApiSamples.VerifiedPack("2026.10.2", path: PathJson).Select(f => f.Name switch
    {
        "topics/secure.json" => Without(f, "questions", [.. alsoDropped, "q-mcq", "q-scn2"]),
        "flashcards.json" => Without(f, "cards", "fc-2"),
        "verification.json" => new PackFile(f.Name, """{"status":"verified","items":[]}"""),
        _ => f,
    }).ToList());

    private static PackFile Without(PackFile file, string list, params string[] ids)
    {
        var root = JsonNode.Parse(file.Content)!;
        var items = root[list]!.AsArray();
        foreach (var item in items.Where(i => ids.Contains((string)i!["id"]!)).ToList())
        {
            items.Remove(item);
        }

        return new PackFile(file.Name, root.ToJsonString());
    }

    private static List<string> Prompts(JsonElement attempt) =>
        attempt.GetProperty("questions").EnumerateArray().Select(q => q.GetProperty("prompt").GetString()!).ToList();

    private Task<JsonElement> Get(string url) => Client.GetFromJsonAsync<JsonElement>(url);

    private async Task AnswerWrong(JsonElement attempt, string prompt) =>
        Assert.Equal(HttpStatusCode.OK, (await Answer(attempt, Question(attempt, prompt), new { selected = new[] { "a" } })).StatusCode);

    [Fact]
    public async Task DroppedQuestions_AreNeverServed_ByAnyForm()
    {
        var before = await StartDrill("S3 security");
        await AnswerWrong(before, "Pick b."); // puts it in the bank
        var topicId = await TopicId("S3 security");
        var scenarioId = Question(before, "Scenario one?").GetProperty("scenario").GetProperty("id").GetInt32();

        await ImportSmaller();

        object[] bodies =
        [
            new { examCode = "API-1", form = "drill", topicId, count = 50 },
            new { examCode = "API-1", form = "scenario", scenarioId },
            new { examCode = "API-1", form = "daily", count = 15 },
            new { examCode = "API-1", form = "full" },
            new { examCode = "API-1", form = "path", stepId = "step-1", part = "check" },
        ];
        foreach (var body in bodies)
        {
            var prompts = Prompts(await StartAttempt(body));
            Assert.NotEmpty(prompts);
            Assert.Empty(prompts.Intersect(Dropped));
        }

        // The only bank question and the only "multi"/scenario leftovers: the bank is now empty.
        var bank = await Client.PostAsJsonAsync("/api/v1/attempts", new { examCode = "API-1", form = "bank" });
        Assert.Equal(HttpStatusCode.Conflict, bank.StatusCode);
    }

    [Fact]
    public async Task DroppedQuestions_AreNotCounted_AndDroppedCardsNotShown()
    {
        var before = await StartDrill("S3 security");
        await AnswerWrong(before, "Pick b.");
        var cardId = (await Get("/api/v1/flashcards?examCode=API-1")).EnumerateArray()
            .Single(c => c.GetProperty("term").GetString() == "WAF").GetProperty("id").GetInt32();

        await ImportSmaller();

        Assert.Equal(0, (await Get("/api/v1/bank?examCode=API-1")).GetProperty("total").GetInt32());
        Assert.Equal(0, (await Get("/api/v1/needs-checking?examCode=API-1")).GetProperty("total").GetInt32());
        var secure = (await Get("/api/v1/progress?examCode=API-1")).GetProperty("domains")[0];
        Assert.Equal(0, secure.GetProperty("answered").GetInt32());
        Assert.Equal(0, secure.GetProperty("activeBankCount").GetInt32());
        var topic = (await Get("/api/v1/exams/API-1")).GetProperty("domains")[0].GetProperty("topics")[0];
        Assert.Equal(6, topic.GetProperty("questionCount").GetInt32());
        Assert.Equal(6, (await Get($"/api/v1/topics/{await TopicId("S3 security")}")).GetProperty("questionCount").GetInt32());

        foreach (var url in new[] { "/api/v1/flashcards?examCode=API-1", "/api/v1/flashcards/due?examCode=API-1" })
        {
            Assert.Equal(["KMS"], (await Get(url)).EnumerateArray().Select(c => c.GetProperty("term").GetString()));
        }

        var review = await Client.PostAsJsonAsync($"/api/v1/flashcards/{cardId}/review", new { quality = 5 });
        Assert.Equal(HttpStatusCode.NotFound, review.StatusCode);
    }

    [Fact]
    public async Task AttemptStartedBeforeTheImport_CanStillBeAnsweredFinishedAndCompletedAsACheck()
    {
        foreach (var part in StudySpace.Application.Path.PathParts.Required.TakeWhile(p => p != "check"))
        {
            await Client.PostAsJsonAsync("/api/v1/exams/API-1/path/complete", new { stepId = "step-1", part });
        }

        var check = await StartAttempt(new { examCode = "API-1", form = "path", stepId = "step-1", part = "check" });
        var typed = Question(check, "Name an encryption service.");

        await ImportSmaller("q-typed");

        await AnswerWrong(check, "Pick b.");
        await Answer(check, typed, new { text = "kms" });
        var overridden = await Client.PostAsJsonAsync(
            $"/api/v1/typed/{typed.GetProperty("id").GetInt32()}/override",
            new { attemptId = check.GetProperty("attemptId").GetInt32(), correct = true });
        Assert.Equal(HttpStatusCode.OK, overridden.StatusCode);
        var finished = await Finish(check);
        Assert.Equal(HttpStatusCode.OK, finished.StatusCode);
        Assert.Equal(8, (await Json(finished)).GetProperty("total").GetInt32()); // history stays

        var completed = await Client.PostAsJsonAsync("/api/v1/exams/API-1/path/complete",
            new { stepId = "step-1", part = "check", attemptId = check.GetProperty("attemptId").GetInt32() });
        Assert.Equal(HttpStatusCode.OK, completed.StatusCode);
    }

    [Fact]
    public async Task DroppedQuestion_IsNotServedInAPathPart_EvenAsAMissedOne()
    {
        var part = new { examCode = "API-1", form = "path", stepId = "step-1", part = "multi" };
        var before = await StartAttempt(part);
        await Answer(before, Question(before, "Match."), new { pairs = new[] { new { left = "KMS", right = "Filter" }, new { left = "WAF", right = "Keys" } } });
        Assert.Equal(1, (await Get("/api/v1/bank?examCode=API-1")).GetProperty("total").GetInt32());

        await Factory.SeedAsync(ApiSamples.VerifiedPack("2026.10.2", path: PathJson).Select(f => f.Name switch
        {
            "topics/secure.json" => Without(f, "questions", "q-match"),
            _ => f,
        }).ToList());

        // It was the only question of this part.
        Assert.Equal(HttpStatusCode.Conflict, (await Client.PostAsJsonAsync("/api/v1/attempts", part)).StatusCode);
    }

    [Fact]
    public async Task ReturningQuestion_IsServedAndCountedAgain()
    {
        var before = await StartDrill("S3 security");
        await AnswerWrong(before, "Pick b.");
        await ImportSmaller();

        await Factory.SeedAsync(ApiSamples.VerifiedPack("2026.10.3", path: PathJson));

        Assert.Contains("Pick b.", Prompts(await StartDrill("S3 security")));
        Assert.Equal(1, (await Get("/api/v1/bank?examCode=API-1")).GetProperty("total").GetInt32());
    }
}
