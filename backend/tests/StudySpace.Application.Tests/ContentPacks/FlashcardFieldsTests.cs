using StudySpace.Application.ContentPacks;

namespace StudySpace.Application.Tests.ContentPacks;

/// Optional flashcard fields (topicId, distractors), scenarioId on mcq, and zero-width text (guard rail 6 and 7).
[Trait("Req", "REQ-IMP-001")]
public class FlashcardFieldsTests
{
    private const string TopicFile = "topics/s3-security.json";

    private static string Msg(ValidationResult r) => string.Join("; ", r.Errors.Select(e => $"{e.File} {e.Path}: {e.Message}"));

    private static List<PackFile> WithCard(string extra)
    {
        var files = PackSamples.ValidPack();
        var cards = PackSamples.Replace(PackSamples.Flashcards, "\"definition\":", extra + ", \"definition\":");
        files[files.FindIndex(f => f.Name == "flashcards.json")] = new("flashcards.json", cards);
        return files;
    }

    private static List<PackFile> WithTopic(string topic)
    {
        var files = PackSamples.ValidPack();
        files[files.FindIndex(f => f.Name == TopicFile)] = new(TopicFile, topic);
        return files;
    }

    [Fact]
    public void Validate_TopicIdAndDistractors_Accepted()
    {
        var result = PackValidator.Validate(WithCard("\"topicId\": \"s3-security\", \"distractors\": [ \"A wrong idea.\", \"Another wrong idea.\" ]"));
        Assert.True(result.IsValid, Msg(result));
    }

    [Fact]
    public void Validate_UnknownTopicId_Rejected()
    {
        var result = PackValidator.Validate(WithCard("\"topicId\": \"nope-topic\""));
        Assert.Contains(result.Errors, e => e.File == "flashcards.json" && e.Path == "cards[0].topicId");
    }

    [Theory]
    [InlineData("\"distractors\": [ \"Only one.\" ]")]
    [InlineData("\"distractors\": [ \"One.\", \"Two.\", \"Three.\" ]")]
    [InlineData("\"distractors\": [ ]")]
    [InlineData("\"distractors\": \"text\"")]
    [InlineData("\"distractors\": [ \"Same.\", \"same \" ]")]
    [InlineData("\"distractors\": [ \"AWS key management service!\", \"Other.\" ]")]
    [InlineData("\"distractors\": [ \"<b>bold</b>\", \"Other.\" ]")]
    [InlineData("\"distractors\": [ \"Zero\\u200bwidth.\", \"Other.\" ]")]
    public void Validate_BadDistractors_Rejected(string field)
    {
        var result = PackValidator.Validate(WithCard(field));
        Assert.Contains(result.Errors, e => e.File == "flashcards.json" && e.Path.StartsWith("cards[0].distractors", StringComparison.Ordinal));
    }

    [Fact]
    public void Validate_McqWithScenarioId_Accepted()
    {
        var topic = PackSamples.Replace(PackSamples.Topic, "\"id\": \"s3sec-001\", \"type\": \"mcq\",", "\"id\": \"s3sec-001\", \"type\": \"mcq\", \"scenarioId\": \"sc-1\",");
        var result = PackValidator.Validate(WithTopic(topic));
        Assert.True(result.IsValid, Msg(result));
    }

    [Fact]
    public void Validate_McqWithUnknownScenarioId_Rejected()
    {
        var topic = PackSamples.Replace(PackSamples.Topic, "\"id\": \"s3sec-001\", \"type\": \"mcq\",", "\"id\": \"s3sec-001\", \"type\": \"mcq\", \"scenarioId\": \"sc-9\",");
        var result = PackValidator.Validate(WithTopic(topic));
        Assert.Contains(result.Errors, e => e.File == TopicFile && e.Path == "questions[0].scenarioId");
    }

    [Theory]
    [InlineData("\"name\": \"S3 security\"", "\"name\": \"S3\\u200b security\"", "name")]
    [InlineData("\"summary\": \"Block", "\"summary\": \"Block\\ufeff", "lesson.summary")]
    [InlineData("\"text\": \"Block Public Access\", \"correct\": true }", "\"text\": \"Block\\u2060 Public Access\", \"correct\": true }", "questions[0].options[1].text")]
    public void Validate_ZeroWidthCharacter_Rejected(string from, string to, string path)
    {
        var result = PackValidator.Validate(WithTopic(PackSamples.Replace(PackSamples.Topic, from, to)));
        Assert.Contains(result.Errors, e => e.File == TopicFile && e.Path.StartsWith(path, StringComparison.Ordinal) && e.Message.Contains("zero-width", StringComparison.OrdinalIgnoreCase));
    }

    [Theory]
    [InlineData("\"deck\": \"services\"", true)]
    [InlineData("\"deck\": \"other\"", false)]
    [InlineData("\"deck\": 1", false)]
    public void Deck_OnlyServicesIsKnown(string field, bool valid)
    {
        Assert.Equal(valid, PackValidator.Validate(WithCard(field)).IsValid);
    }
}
