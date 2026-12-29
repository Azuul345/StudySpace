using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using StudySpace.Api.Tests.Support;

namespace StudySpace.Api.Tests;

/// Question totals and correct answers per step and section on the path page.
public class PathCountTests : ApiTestBase
{
    private const string PathJson = """
        { "schemaVersion": 1, "steps": [
          { "id": "step-1", "title": "Secure first", "topicIds": [ "s3-sec" ], "passMarkPercent": 80 },
          { "id": "step-2", "title": "Then resilient", "topicIds": [ "ha" ], "passMarkPercent": 70 } ] }
        """;

    public override async Task InitializeAsync()
    {
        Client = Factory.CreateClient();
        // single: q-mcq. multi: q-multi and q-match (matching without a part). scenario: q-scn1.
        // check only: q-scn2 and q-tf. no section: q-order and q-typed. Step 2 is two single questions.
        await Factory.SeedAsync(ApiSamples.VerifiedPack(path: PathJson).Select(f => f.Name == "topics/resilient.json" ? f with { Content = f.Content.Replace("\"type\": \"mcq\",", "\"type\": \"mcq\", \"part\": \"single\",", StringComparison.Ordinal) }
            : f.Name != "topics/secure.json" ? f : f with
        {
            Content = f.Content
                .Replace("\"tags\": []", "\"tags\": [ \"Sharing\" ]", StringComparison.Ordinal)
                .Replace("\"id\": \"q-mcq\",","\"id\": \"q-mcq\", \"part\": \"single\",", StringComparison.Ordinal)
                .Replace("\"id\": \"q-multi\",", "\"id\": \"q-multi\", \"part\": \"multi\",", StringComparison.Ordinal)
                .Replace("\"id\": \"q-scn1\",", "\"id\": \"q-scn1\", \"part\": \"scenario\",", StringComparison.Ordinal)
                .Replace("\"id\": \"q-scn2\",", "\"id\": \"q-scn2\", \"part\": \"scenario\", \"checkPool\": true,", StringComparison.Ordinal)
                .Replace("\"id\": \"q-tf\",", "\"id\": \"q-tf\", \"part\": \"single\", \"checkPool\": true,", StringComparison.Ordinal),
        }).ToList());
    }

    private async Task<JsonElement> Counts(int step = 0) =>
        (await Json(await Client.GetAsync("/api/v1/exams/API-1/path"))).GetProperty("steps")[step].GetProperty("questions");

    private static (int Correct, int Total) Pair(JsonElement e) => (e.GetProperty("correct").GetInt32(), e.GetProperty("total").GetInt32());

    private static (int Correct, int Total) Section(JsonElement counts, string part) =>
        Pair(counts.GetProperty("sections").EnumerateArray().Single(s => s.GetProperty("part").GetString() == part));

    private async Task Play(string prompt, object answer)
    {
        Factory.Clock.Advance(TimeSpan.FromMinutes(1));
        var attempt = await StartDrill("S3 security");
        var response = await Answer(attempt, Question(attempt, prompt), answer);
        Assert.True(response.IsSuccessStatusCode);
    }

    private static object Pick(params string[] ids) => new { selected = ids };

    [Fact]
    public async Task Get_Unanswered_SectionsAddUpToTheStepTotal()
    {
        var counts = await Counts();

        Assert.Equal((0, 8), Pair(counts));
        Assert.Equal(["single", "multi", "scenario", "check", "other"], counts.GetProperty("sections").EnumerateArray().Select(s => s.GetProperty("part").GetString()));
        Assert.Equal((0, 1), Section(counts, "single"));
        Assert.Equal((0, 2), Section(counts, "multi"));
        Assert.Equal((0, 1), Section(counts, "scenario"));
        Assert.Equal((0, 2), Section(counts, "check"));
        Assert.Equal((0, 2), Section(counts, "other"));
    }

    [Fact]
    public async Task Get_EmptyOtherSection_IsLeftOut()
    {
        var sections = (await Counts(1)).GetProperty("sections").EnumerateArray().Select(s => s.GetProperty("part").GetString());

        Assert.Equal(["single", "multi", "scenario", "check"], sections);
    }

    [Fact]
    public async Task Get_LatestAnswerDecides()
    {
        await Play("Pick b.", Pick("b"));
        Assert.Equal((1, 8), Pair(await Counts()));

        await Play("Pick b.", Pick("a"));
        Assert.Equal((0, 8), Pair(await Counts()));

        await Play("Pick b.", Pick("b"));
        var counts = await Counts();
        Assert.Equal((1, 8), Pair(counts));
        Assert.Equal((1, 1), Section(counts, "single"));
    }

    [Fact]
    public async Task Get_Areas_CountAnsweredAndRightPerFirstTag()
    {
        await Play("Pick b.", Pick("b"));

        var areas = (await Json(await Client.GetAsync("/api/v1/exams/API-1/path"))).GetProperty("steps")[0].GetProperty("areas").EnumerateArray().ToList();

        Assert.Equal(8, areas.Sum(a => a.GetProperty("total").GetInt32()));
        Assert.Equal(1, areas.Sum(a => a.GetProperty("answered").GetInt32()));
        Assert.Equal(1, areas.Sum(a => a.GetProperty("correct").GetInt32()));
    }

    [Fact]
    public async Task Get_CheckPoolQuestion_CountsInTheCheckSection()
    {
        await Play("Scenario two?", Pick("b"));

        var counts = await Counts();

        Assert.Equal((1, 2), Section(counts, "check"));
        Assert.Equal((0, 1), Section(counts, "scenario"));
    }

    [Fact]
    public async Task Get_UnconfirmedTypedAnswer_DoesNotCount()
    {
        await Play("Name an encryption service.", new { text = "kms" });

        Assert.Equal((0, 8), Pair(await Counts()));
    }

    [Fact]
    public async Task Get_RetiredQuestion_DoesNotCount()
    {
        await Play("Pick b.", Pick("b"));
        await Factory.QueryAsync(db => db.Questions.Where(q => q.Slug == "q-mcq").ExecuteUpdateAsync(s => s.SetProperty(q => q.Retired, true)));

        var counts = await Counts();

        Assert.Equal((0, 7), Pair(counts));
        Assert.Equal((0, 0), Section(counts, "single"));
    }
}
