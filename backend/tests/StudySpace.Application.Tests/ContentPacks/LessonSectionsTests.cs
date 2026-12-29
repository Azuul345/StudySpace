using StudySpace.Application.ContentPacks;

namespace StudySpace.Application.Tests.ContentPacks;

[Trait("Req", "REQ-IMP-001")]
public class LessonSectionsTests
{
    private const string TopicFile = "topics/s3-security.json";

    private static List<PackFile> Pack(string lessonFields)
    {
        var topic = PackSamples.Replace(PackSamples.Topic, "\"keyPoints\":", lessonFields + ", \"keyPoints\":");
        var files = PackSamples.ValidPack();
        files[files.FindIndex(f => f.Name == TopicFile)] = new(TopicFile, topic);
        return files;
    }

    private const string Sections =
        "\"diagrams\": [ \"clf-s3\" ], \"sections\": [ { \"title\": \"Buckets\", \"body\": \"One.\\n\\n- two\", \"diagram\": \"clf-s3\" }, { \"title\": \"Keys\", \"body\": \"Three.\" } ]";

    [Fact]
    public void Validate_Sections_Accepted()
    {
        var result = PackValidator.Validate(Pack(Sections));
        Assert.True(result.IsValid, string.Join("; ", result.Errors.Select(e => $"{e.Path}: {e.Message}")));
    }

    [Theory]
    [InlineData("\"sections\": [ ]")]
    [InlineData("\"sections\": [ { \"title\": \"A\" } ]")]
    [InlineData("\"sections\": [ { \"body\": \"x\" } ]")]
    [InlineData("\"sections\": [ { \"title\": \"A\", \"body\": \"<b>x</b>\" } ]")]
    [InlineData("\"sections\": [ { \"title\": \"A\", \"body\": \"x\", \"extra\": 1 } ]")]
    [InlineData("\"sections\": [ { \"title\": \"A\", \"body\": \"x\", \"diagram\": \"not-listed\" } ]")]
    [InlineData("\"diagrams\": [ \"d\" ], \"sections\": [ { \"title\": \"A\", \"body\": \"x\", \"diagram\": \"d\" }, { \"title\": \"B\", \"body\": \"y\", \"diagram\": \"d\" } ]")]
    public void Validate_BadSections_Rejected(string fields)
    {
        var result = PackValidator.Validate(Pack(fields));
        Assert.Contains(result.Errors, e => e.File == TopicFile);
    }

    [Fact]
    public void Parse_Sections_KeptInOrder()
    {
        var sections = PackParser.Parse(Pack(Sections)).Topics.Single().Sections!;
        Assert.Equal(["Buckets", "Keys"], sections.Select(s => s.Title));
        Assert.Equal("clf-s3", sections[0].Diagram);
        Assert.Null(sections[1].Diagram);
    }
}
