using Microsoft.EntityFrameworkCore;
using StudySpace.Application.ContentPacks;
using StudySpace.Infrastructure.ContentPacks;
using StudySpace.Infrastructure.Persistence;

namespace StudySpace.Infrastructure.Tests;

[Trait("Req", "REQ-IMP-002")]
public class PathImportTests
{
    private static string FixtureDir => Path.Combine(AppContext.BaseDirectory, "TestData", "clf-saa-fixture");

    private static async Task<ImportOutcome> Import(TestDb db)
    {
        var (files, errors) = PackFolderReader.Read(FixtureDir);
        Assert.Empty(errors);
        await using var c = db.NewContext();
        return (await new PackImporter(new EfPackRepository(c)).ImportAsync(files, CancellationToken.None)).Outcome;
    }

    [Fact]
    public async Task Import_Fixture_StoresStepsInOrder()
    {
        using var db = new TestDb();

        Assert.Equal(ImportOutcome.Imported, await Import(db));

        await using var c = db.NewContext();
        var steps = await c.PathSteps.OrderBy(s => s.SortOrder).ToListAsync();
        Assert.Equal(["step-1", "step-2"], steps.Select(s => s.Slug));
        Assert.Equal("Cloud basics", steps[0].Title);
        Assert.Equal(80, steps[0].PassMarkPercent);
        Assert.Equal(70, steps[1].PassMarkPercent);
        Assert.Equal("[\"cloud-concepts\"]", steps[0].TopicIdsJson);
        Assert.All(steps, s => Assert.True(s.PackId > 0 && s.ExamId > 0));
        Assert.Equal("CLF-SAA", (await c.Exams.SingleAsync()).Code);
    }

    [Fact]
    public async Task Import_Fixture_StoresNewTopicAndQuestionFields()
    {
        using var db = new TestDb();
        await Import(db);

        await using var c = db.NewContext();
        var topic = await c.Topics.Include(t => t.Lesson).SingleAsync(t => t.Slug == "cloud-concepts");
        Assert.Equal("Maya launches a small shop and grows it on AWS.", topic.Lesson!.Story);
        Assert.Contains("elasticity", topic.Lesson.TriggerWordsJson);
        Assert.Contains("Pick a Region", topic.Lesson.DecisionCardsJson);
        Assert.Contains("Open the console", topic.Lesson.TryItJson!);

        var plain = await c.Topics.Include(t => t.Lesson).SingleAsync(t => t.Slug == "iam-basics");
        Assert.Equal("", plain.Lesson!.Story);
        Assert.Equal("[]", plain.Lesson.TriggerWordsJson);
        Assert.Null(plain.Lesson.TryItJson);

        var q1 = await c.Questions.SingleAsync(q => q.Slug == "cc-001");
        Assert.Equal("single", q1.Part);
        Assert.False(q1.CheckPool);
        var q2 = await c.Questions.SingleAsync(q => q.Slug == "cc-002");
        Assert.Equal("scenario", q2.Part);
        Assert.True(q2.CheckPool);
        Assert.Null((await c.Questions.SingleAsync(q => q.Slug == "iam-002")).Part);
        Assert.Equal(3, await c.Flashcards.CountAsync());
    }

    [Fact]
    public async Task Import_FixtureTwice_IsNoOp()
    {
        using var db = new TestDb();
        await Import(db);

        Assert.Equal(ImportOutcome.AlreadyImported, await Import(db));

        await using var c = db.NewContext();
        Assert.Equal(2, await c.PathSteps.CountAsync());
        Assert.Equal(4, await c.Questions.CountAsync());
        Assert.Equal(1, await c.ContentPacks.CountAsync());
    }

    [Fact]
    public async Task Save_NewVersion_UpdatesStepsAndDropsRemovedOnes()
    {
        using var db = new TestDb();
        await Import(db);
        var (files, _) = PackFolderReader.Read(FixtureDir);
        var edited = files.Select(f => f.Name switch
        {
            "pack.json" => f with { Content = f.Content.Replace("2026.12.1", "2026.12.2", StringComparison.Ordinal) },
            "path.json" => f with { Content = """{ "schemaVersion": 1, "steps": [ { "id": "step-1", "title": "Renamed", "topicIds": [ "cloud-concepts", "iam-basics" ], "passMarkPercent": 90 } ] }""" },
            _ => f,
        }).ToList();

        await using (var c = db.NewContext())
        {
            Assert.Equal(ImportOutcome.Imported, (await new PackImporter(new EfPackRepository(c)).ImportAsync(edited, CancellationToken.None)).Outcome);
        }

        await using var r = db.NewContext();
        var step = await r.PathSteps.SingleAsync();
        Assert.Equal("Renamed", step.Title);
        Assert.Equal(90, step.PassMarkPercent);
        Assert.Contains("iam-basics", step.TopicIdsJson);
    }

    [Fact]
    public async Task Import_PackWithoutPath_StoresNoSteps()
    {
        using var db = new TestDb();
        await using var c = db.NewContext();
        await new EfPackRepository(c).SaveAsync(
            new ParsedPack("p", "1", "X-1", "X", VerificationStatus.Verified, [], [], []), "h", CancellationToken.None);

        await using var r = db.NewContext();
        Assert.Empty(await r.PathSteps.ToListAsync());
    }
}

[Trait("Req", "REQ-IMP-002")]
public class ShippedPacksImportTests
{
    [Fact]
    public async Task EveryPackUnderContent_Imports()
    {
        var dir = new DirectoryInfo(AppContext.BaseDirectory);
        while (dir is not null && !Directory.Exists(Path.Combine(dir.FullName, "content", "aws")))
        {
            dir = dir.Parent;
        }

        Assert.NotNull(dir);
        using var db = new TestDb();
        var packs = Directory.EnumerateFiles(Path.Combine(dir.FullName, "content"), "pack.json", SearchOption.AllDirectories)
            .Select(Path.GetDirectoryName).Where(p => !p!.Contains("_templates", StringComparison.Ordinal)).ToList();
        Assert.NotEmpty(packs);

        foreach (var pack in packs)
        {
            var (files, errors) = PackFolderReader.Read(pack!);
            Assert.Empty(errors);
            await using var c = db.NewContext();
            var result = await new PackImporter(new EfPackRepository(c)).ImportAsync(files, CancellationToken.None);
            Assert.True(result.Outcome != ImportOutcome.Invalid, $"{pack}: {string.Join("; ", result.Errors.Select(e => e.Message))}");
        }
    }
}
