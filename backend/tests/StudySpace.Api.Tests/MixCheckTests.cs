using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using StudySpace.Api.Tests.Support;
using StudySpace.Application.ContentPacks;
using StudySpace.Infrastructure.Persistence;

namespace StudySpace.Api.Tests;

/// Step 11 (the final mix): no parts but the check, which draws the X-vs-Y (scenario part) questions of steps 1 to 10
/// plus a few of its own SAA preview questions.
public class MixCheckTests : ApiTestBase
{
    private const int PreviewPool = 12;

    public override async Task InitializeAsync()
    {
        Client = Factory.CreateClient();
        await Factory.SeedAsync(Pack());
    }

    private static string Question(string id, string part, bool checkPool = false) => $$"""
        { "id": "{{id}}", "type": "mcq", "part": "{{part}}", {{(part == "scenario" ? "\"scenarioId\": \"sc\"," : "")}} "checkPool": {{(checkPool ? "true" : "false")}},
          "difficulty": 1, "tags": [], "prompt": "{{id}}?",
          "options": [ { "id": "a", "text": "A", "correct": true }, { "id": "b", "text": "B", "correct": false } ],
          "explanation": "A.", "sources": [ "https://example.com/s" ] }
        """;

    private static PackFile Topic(string id, IEnumerable<string> questions) => new($"topics/{id}.json", $$"""
        { "schemaVersion": 1, "topicId": "{{id}}", "domainId": "secure", "name": "Topic {{id}}",
          "lesson": { "summary": "S.", "keyPoints": [ "P" ], "docLinks": [ "https://example.com/doc" ] },
          "scenarios": [ { "id": "sc", "text": "A company." } ],
          "questions": [ {{string.Join(",", questions)}} ] }
        """);

    private static List<PackFile> Pack()
    {
        var files = ApiSamples.VerifiedPack().Where(f => f.Name == "pack.json").ToList();
        files.AddRange(Enumerable.Range(1, 10).Select(i => Topic($"t{i}",
            [Question($"q{i}-single", "single"), Question($"q{i}-xy", "scenario"), Question($"q{i}-held", "scenario", checkPool: true)])));
        files.Add(Topic("preview", Enumerable.Range(1, PreviewPool).Select(i => Question($"p-{i}", "scenario", checkPool: true))));
        var steps = Enumerable.Range(1, 11).Select(i =>
            $$"""{ "id": "step-{{i}}", "title": "Step {{i}}", "topicIds": [ "{{(i == 11 ? "preview" : $"t{i}")}}" ], "passMarkPercent": 80 }""");
        files.Add(new("path.json", $$"""{ "schemaVersion": 1, "steps": [ {{string.Join(",", steps)}} ] }"""));
        files.Add(new("verification.json", """{"status":"verified","items":[]}"""));
        return files;
    }

    private Task<HttpResponseMessage> Complete(object body) => Client.PostAsJsonAsync("/api/v1/exams/API-1/path/complete", body);

    private static List<string> Refs(JsonElement attempt) =>
        attempt.GetProperty("questions").EnumerateArray().Select(q => q.GetProperty("ref").GetString()!).ToList();

    private Task<JsonElement> StartMix() => StartAttempt(new { examCode = "API-1", form = "path", stepId = "step-11", part = "check" });

    [Fact]
    public async Task Mix_HasEveryEarlierStepsXvsYQuestions_AndTenPreviewOnes_AlsoOnARetry()
    {
        for (var round = 0; round < 2; round++)
        {
            var attempt = await StartMix();
            var refs = Refs(attempt);

            Assert.Equal(30, refs.Count);
            Assert.Equal(10, refs.Count(r => r.StartsWith("p-", StringComparison.Ordinal)));
            Assert.DoesNotContain(refs, r => r.EndsWith("-single", StringComparison.Ordinal));
            foreach (var i in Enumerable.Range(1, 10))
            {
                Assert.Contains($"q{i}-xy", refs);
                Assert.Contains($"q{i}-held", refs);
            }

            foreach (var q in attempt.GetProperty("questions").EnumerateArray())
            {
                await Answer(attempt, q, new { selected = new[] { "a" } });
            }

            await Finish(attempt);
        }
    }

    [Fact]
    public async Task Mix_ScoreIsStored_AndSaaReadyFollowsIt()
    {
        await Factory.QueryAsync(async db =>
        {
            foreach (var step in db.PathSteps.Where(s => s.Slug != "step-11").ToList())
            {
                db.PathProgress.Add(new PathProgressEntity { StepId = step.Id, Part = "check", BestCheckScore = 90 });
            }

            return await db.SaveChangesAsync();
        });
        var attempt = await StartMix();
        foreach (var q in attempt.GetProperty("questions").EnumerateArray())
        {
            await Answer(attempt, q, new { selected = new[] { "a" } });
        }

        await Finish(attempt);
        var response = await Complete(new { stepId = "step-11", part = "check", attemptId = attempt.GetProperty("attemptId").GetInt32() });

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var path = await Json(response);
        Assert.Equal(100, path.GetProperty("steps")[10].GetProperty("bestCheckScore").GetInt32());
        Assert.True(path.GetProperty("saaReady").GetBoolean());
    }

    [Theory]
    [InlineData("summary")]
    [InlineData("single")]
    [InlineData("tryIt")]
    public async Task Mix_HasNoOtherParts(string part)
    {
        var response = await Complete(new { stepId = "step-11", part });

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }
}
