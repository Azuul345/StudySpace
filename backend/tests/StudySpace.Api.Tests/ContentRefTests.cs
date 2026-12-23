using System.Net.Http.Json;
using System.Text.Json;

namespace StudySpace.Api.Tests;

/// Questions and flashcards carry their content id, so the app can treat named items differently on screen.
public class ContentRefTests : Support.ApiTestBase
{
    [Fact]
    public async Task Attempt_QuestionsCarryTheirContentId()
    {
        var attempt = await StartDrill("S3 security");

        Assert.Equal("q-mcq", Question(attempt, "Pick b.").GetProperty("ref").GetString());
    }

    [Theory]
    [InlineData("/api/v1/flashcards?examCode=API-1")]
    [InlineData("/api/v1/flashcards/due?examCode=API-1")]
    public async Task Flashcards_CarryTheirContentId(string url)
    {
        var cards = await Client.GetFromJsonAsync<JsonElement>(url);

        Assert.Equal(["fc-1", "fc-2"], cards.EnumerateArray().Select(c => c.GetProperty("ref").GetString()).Order());
    }
}
