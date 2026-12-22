using StudySpace.Application.ContentPacks;

namespace StudySpace.Application.Tests.ContentPacks;

[Trait("Req", "REQ-IMP-001")]
public class PathFieldsTests
{
    private const string TopicFile = "topics/s3-security.json";

    private const string ValidPath = """
    {
      "schemaVersion": 1,
      "steps": [
        { "id": "step-1", "title": "Cloud basics", "topicIds": [ "s3-security" ], "passMarkPercent": 80 }
      ]
    }
    """;

    private static string Msg(ValidationResult r) => string.Join("; ", r.Errors.Select(e => $"{e.File} {e.Path}: {e.Message}"));

    private static List<PackFile> Pack(string? topic = null, string? path = null)
    {
        var files = PackSamples.ValidPack();
        if (topic is not null)
        {
            files[files.FindIndex(f => f.Name == TopicFile)] = new(TopicFile, topic);
        }

        if (path is not null)
        {
            files.Add(new("path.json", path));
        }

        return files;
    }

    private static string TopicWith(string field) =>
        PackSamples.Replace(PackSamples.Topic, "\"scenarios\":", field + ", \"scenarios\":");

    private static string QuestionWith(string field) =>
        PackSamples.Replace(PackSamples.Topic, "\"explanation\":", field + ", \"explanation\":");

    private const string Story = "\"story\": \"Chapter one of the running example.\"";
    private const string Words = "\"triggerWords\": [ \"cheapest\", \"least effort\" ]";
    private const string Cards = "\"decisionCards\": [ { \"title\": \"Pick a store\", \"chooseWhen\": [ \"Choose S3 when you need objects.\" ] } ]";
    private const string TryIt = "\"tryIt\": { \"title\": \"Make a bucket\", \"minutes\": 10, \"steps\": [ \"Open the console.\", \"Create a bucket.\" ] }";

    [Fact]
    public void Validate_OptionalTopicFields_Accepted()
    {
        var result = PackValidator.Validate(Pack(TopicWith($"{Story}, {Words}, {Cards}, {TryIt}")));
        Assert.True(result.IsValid, Msg(result));
    }

    [Theory]
    [InlineData("\"story\": \"<b>x</b>\"")]
    [InlineData("\"triggerWords\": [ \"<i>x</i>\" ]")]
    [InlineData("\"decisionCards\": [ { \"title\": \"A\", \"chooseWhen\": [ \"<b>x</b>\" ] } ]")]
    [InlineData("\"decisionCards\": [ { \"title\": \"A\", \"chooseWhen\": [ \"x\" ], \"extra\": 1 } ]")]
    [InlineData("\"decisionCards\": [ { \"title\": \"A\", \"chooseWhen\": [ ] } ]")]
    [InlineData("\"tryIt\": { \"title\": \"A\", \"minutes\": 0, \"steps\": [ \"x\" ] }")]
    [InlineData("\"tryIt\": { \"title\": \"A\", \"minutes\": 5, \"steps\": [ ] }")]
    [InlineData("\"tryIt\": { \"title\": \"A\", \"minutes\": 5, \"steps\": [ \"x\" ], \"extra\": 1 }")]
    [InlineData("\"tryIt\": { \"title\": \"<a>\", \"minutes\": 5, \"steps\": [ \"x\" ] }")]
    public void Validate_BadTopicFields_Rejected(string field)
    {
        var result = PackValidator.Validate(Pack(TopicWith(field)));
        Assert.Contains(result.Errors, e => e.File == TopicFile);
    }

    [Theory]
    [InlineData("single")]
    [InlineData("multi")]
    [InlineData("scenario")]
    public void Validate_QuestionPart_Accepted(string part)
    {
        var result = PackValidator.Validate(Pack(QuestionWith($"\"part\": \"{part}\", \"checkPool\": true")));
        Assert.True(result.IsValid, Msg(result));
    }

    [Theory]
    [InlineData("\"part\": \"other\"")]
    [InlineData("\"part\": 3")]
    [InlineData("\"checkPool\": \"yes\"")]
    public void Validate_BadQuestionPartOrCheckPool_Rejected(string field)
    {
        var result = PackValidator.Validate(Pack(QuestionWith(field)));
        Assert.Contains(result.Errors, e => e.File == TopicFile && e.Path.Contains("questions", StringComparison.Ordinal));
    }

    [Fact]
    public void Validate_UnknownTopicField_StillRejected()
    {
        var result = PackValidator.Validate(Pack(TopicWith("\"bogus\": 1")));
        Assert.Contains(result.Errors, e => e.File == TopicFile);
    }

    [Fact]
    public void Validate_ValidPathFile_Accepted()
    {
        var result = PackValidator.Validate(Pack(path: ValidPath));
        Assert.True(result.IsValid, Msg(result));
    }

    [Fact]
    public void Validate_PathUnknownTopic_Rejected()
    {
        var result = PackValidator.Validate(Pack(path: ValidPath.Replace("[ \"s3-security\" ]", "[ \"nope\" ]", StringComparison.Ordinal)));
        Assert.Contains(result.Errors, e => e.File == "path.json" && e.Path.Contains("topicIds", StringComparison.Ordinal));
    }

    [Theory]
    [InlineData("\"passMarkPercent\": 80", "\"passMarkPercent\": 101")]
    [InlineData("\"passMarkPercent\": 80", "\"passMarkPercent\": 0")]
    [InlineData("\"passMarkPercent\": 80", "\"passMarkPercent\": 80, \"extra\": 1")]
    [InlineData("\"id\": \"step-1\"", "\"id\": \"Bad Id\"")]
    [InlineData("\"title\": \"Cloud basics\"", "\"title\": \"<b>x</b>\"")]
    [InlineData("\"schemaVersion\": 1", "\"schemaVersion\": 1, \"extra\": 1")]
    public void Validate_BadPathFile_Rejected(string from, string to)
    {
        var result = PackValidator.Validate(Pack(path: PackSamples.Replace(ValidPath, from, to)));
        Assert.Contains(result.Errors, e => e.File == "path.json");
    }

    [Fact]
    public void Validate_PathDuplicateStepId_Rejected()
    {
        var step = "{ \"id\": \"step-1\", \"title\": \"A\", \"topicIds\": [ \"s3-security\" ], \"passMarkPercent\": 80 }";
        var path = "{ \"schemaVersion\": 1, \"steps\": [ " + step + ", " + step + " ] }";
        var result = PackValidator.Validate(Pack(path: path));
        Assert.Contains(result.Errors, e => e.File == "path.json" && e.Message.Contains("Duplicate", StringComparison.Ordinal));
    }

    [Fact]
    public void Parse_MapsPathAndNewFields()
    {
        var topic = QuestionWith("\"part\": \"multi\", \"checkPool\": true")
            .Replace("\"scenarios\":", $"{Story}, {Words}, {Cards}, {TryIt}, \"scenarios\":", StringComparison.Ordinal);
        var parsed = PackParser.Parse(Pack(topic, ValidPath));

        var step = Assert.Single(parsed.Path!.Steps);
        Assert.Equal("step-1", step.Id);
        Assert.Equal("Cloud basics", step.Title);
        Assert.Equal(["s3-security"], step.TopicIds);
        Assert.Equal(80, step.PassMarkPercent);

        var t = parsed.Topics.Single();
        Assert.Equal("Chapter one of the running example.", t.Story);
        Assert.Equal(["cheapest", "least effort"], t.TriggerWords);
        var card = Assert.Single(t.DecisionCards!);
        Assert.Equal("Pick a store", card.Title);
        Assert.Equal(["Choose S3 when you need objects."], card.ChooseWhen);
        Assert.Equal("Make a bucket", t.TryIt!.Title);
        Assert.Equal(10, t.TryIt.Minutes);
        Assert.Equal(2, t.TryIt.Steps.Count);

        var q = t.Questions.First();
        Assert.Equal("multi", q.Part);
        Assert.True(q.CheckPool);
    }

    private const string Option = "{ \"name\": \"S3\", \"what\": \"Object storage.\", \"chooseWhen\": \"You need objects.\", \"dontChooseWhen\": \"You need a disk.\" }";
    private const string Option2 = "{ \"name\": \"EBS\", \"what\": \"Block storage.\", \"chooseWhen\": \"You need a disk.\", \"dontChooseWhen\": \"You need objects.\" }";

    private static string Card(string extra, string id = "cmp-store") =>
        $"{{ \"title\": \"Pick a store\", \"chooseWhen\": [ \"x\" ], \"id\": \"{id}\", {extra} }}";

    private static string Comparison => Card($"\"purpose\": \"Where data lives.\", \"options\": [ {Option}, {Option2} ]");

    private static string Decisions(params string[] cards) => $"\"decisionCards\": [ {string.Join(", ", cards)} ]";

    [Fact]
    public void Validate_ComparisonCardAndCompares_AcceptedAndParsed()
    {
        var topic = PackSamples.Replace(QuestionWith("\"compares\": \"cmp-store\""), "\"scenarios\":", Decisions(Comparison) + ", \"scenarios\":");
        var result = PackValidator.Validate(Pack(topic));
        Assert.True(result.IsValid, Msg(result));

        var t = PackParser.Parse(Pack(topic)).Topics.Single();
        var card = Assert.Single(t.DecisionCards!);
        Assert.Equal("cmp-store", card.Id);
        Assert.Equal("Where data lives.", card.Purpose);
        Assert.Equal(new ParsedCardOption("S3", "Object storage.", "You need objects.", "You need a disk."), card.Options![0]);
        Assert.All(t.Questions, q => Assert.Equal("cmp-store", q.Compares)); // the helper adds it to every question, truefalse too
    }

    [Fact]
    public void Validate_ComparesAcrossTopics_Accepted()
    {
        var other = PackSamples.Topic.Replace("\"s3-security\"", "\"other-topic\"", StringComparison.Ordinal)
            .Replace("\"s3sec-", "\"oth-", StringComparison.Ordinal)
            .Replace("\"scenarios\":", Decisions(Comparison) + ", \"scenarios\":", StringComparison.Ordinal);
        var files = Pack(QuestionWith("\"compares\": \"cmp-store\""));
        files.Add(new("topics/zz-other.json", other));

        var result = PackValidator.Validate(files);
        Assert.True(result.IsValid, Msg(result));
    }

    [Fact]
    public void Validate_ComparesUnknownCard_Rejected()
    {
        var result = PackValidator.Validate(Pack(QuestionWith("\"compares\": \"cmp-nope\"")));
        Assert.Contains(result.Errors, e => e.File == TopicFile && e.Path == "questions[0].compares");
    }

    [Fact]
    public void Validate_DuplicateCardId_Rejected()
    {
        var result = PackValidator.Validate(Pack(TopicWith(Decisions(Comparison, Comparison))));
        Assert.Contains(result.Errors, e => e.Path == "decisionCards[1].id");
    }

    [Theory]
    [InlineData("\"purpose\": \"<b>x</b>\"")]
    [InlineData("\"options\": [ ]")]
    [InlineData("\"options\": [ { \"name\": \"a\", \"what\": \"b\", \"chooseWhen\": \"c\" }, { \"name\": \"d\", \"what\": \"e\", \"chooseWhen\": \"f\", \"dontChooseWhen\": \"g\" } ]")]
    [InlineData("\"options\": [ { \"name\": \"a\", \"what\": \"b\", \"chooseWhen\": \"c\", \"dontChooseWhen\": \"<i>\", \"extra\": 1 }, 3 ]")]
    public void Validate_BadComparisonFields_Rejected(string field)
    {
        var result = PackValidator.Validate(Pack(TopicWith(Decisions(Card(field)))));
        Assert.Contains(result.Errors, e => e.Path.StartsWith("decisionCards[0]", StringComparison.Ordinal));
    }

    [Fact]
    public void Validate_BadCardId_Rejected()
    {
        var result = PackValidator.Validate(Pack(TopicWith(Decisions(Card("\"purpose\": \"p\"", id: "Bad Id")))));
        Assert.Contains(result.Errors, e => e.Path == "decisionCards[0].id");
    }

    [Fact]
    public void Parse_OldPack_HasNoPathAndNullFields()
    {
        var parsed = PackParser.Parse(PackSamples.ValidPack());
        Assert.Null(parsed.Path);
        var t = parsed.Topics.Single();
        Assert.Null(t.Story);
        Assert.Null(t.TryIt);
        Assert.Empty(t.TriggerWords ?? []);
        Assert.Empty(t.DecisionCards ?? []);
        Assert.Null(t.Questions.First().Part);
        Assert.False(t.Questions.First().CheckPool);
    }
}
