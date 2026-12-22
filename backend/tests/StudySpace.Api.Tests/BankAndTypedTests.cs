using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using StudySpace.Api.Tests.Support;
using StudySpace.Domain.Bank;

namespace StudySpace.Api.Tests;

public class BankAndTypedTests : ApiTestBase
{
    private async Task WrongThenRight(int rightCount)
    {
        var first = await StartDrill("High availability");
        await Answer(first, Question(first, "HA one?"), new { selected = new[] { "b" } });
        for (var i = 0; i < rightCount; i++)
        {
            Factory.Clock.Advance(TimeSpan.FromDays(1)); // one counted correct answer per day
            var attempt = await StartDrill("High availability");
            await Answer(attempt, Question(attempt, "HA one?"), new { selected = new[] { "a" } });
        }
    }

    [Trait("Req", "REQ-BANK-001")]
    [Fact]
    public async Task WrongAnswer_EntersTheBank_AndFourCorrectInARowMasterIt()
    {
        await WrongThenRight(3);
        var item = await Factory.QueryAsync(c => Task.FromResult(c.BankItems.Single()));
        Assert.Equal(BankStatus.Active, item.Status);
        Assert.Equal(3, item.ConsecutiveCorrect);

        Factory.Clock.Advance(TimeSpan.FromDays(1));
        await AnswerHaOne(correct: true);

        item = await Factory.QueryAsync(c => Task.FromResult(c.BankItems.Single()));
        Assert.Equal(BankStatus.Mastered, item.Status);
    }

    [Trait("Req", "REQ-BANK-002")]
    [Fact]
    public async Task WrongAnswer_ReactivatesAMasteredItem()
    {
        await WrongThenRight(4);

        var again = await StartDrill("High availability");
        await Answer(again, Question(again, "HA one?"), new { selected = new[] { "b" } });

        var item = await Factory.QueryAsync(c => Task.FromResult(c.BankItems.Single()));
        Assert.Equal(BankStatus.Active, item.Status);
        Assert.Equal(0, item.ConsecutiveCorrect);
    }

    private async Task AnswerHaOne(bool correct)
    {
        var attempt = await StartDrill("High availability");
        await Answer(attempt, Question(attempt, "HA one?"), new { selected = new[] { correct ? "a" : "b" } });
    }

    private Task<int> Streak() => Factory.QueryAsync(c => Task.FromResult(c.BankItems.Single().ConsecutiveCorrect));

    private async Task<JsonElement> BankItem()
    {
        var bank = await Client.GetFromJsonAsync<JsonElement>("/api/v1/bank?examCode=API-1");
        return bank.GetProperty("categories")[0].GetProperty("items")[0];
    }

    [Trait("Req", "REQ-BANK-001")]
    [Fact]
    public async Task OnlyOneCorrectAnswerPerDayCounts()
    {
        await AnswerHaOne(false);
        Assert.False((await BankItem()).GetProperty("countedToday").GetBoolean());

        await AnswerHaOne(true);
        await AnswerHaOne(true);

        Assert.Equal(1, await Streak());
        Assert.True((await BankItem()).GetProperty("countedToday").GetBoolean());

        Factory.Clock.Advance(TimeSpan.FromDays(1));
        Assert.False((await BankItem()).GetProperty("countedToday").GetBoolean());
        await AnswerHaOne(true);

        Assert.Equal(2, await Streak());
    }

    [Trait("Req", "REQ-BANK-001")]
    [Fact]
    public async Task AWrongAnswerResets_AndACorrectOneLaterTheSameDayCounts()
    {
        await AnswerHaOne(false);
        await AnswerHaOne(true);
        await AnswerHaOne(false);
        Assert.Equal(0, await Streak());

        await AnswerHaOne(true);

        Assert.Equal(1, await Streak());
    }

    [Trait("Req", "REQ-BANK-001")]
    [Theory]
    [InlineData(10, 3, 2)]   // 22:00 then 01:00 local: a new local day, although the UTC day is the same
    [InlineData(-5, 14, 1)]  // 07:00 then 21:00 local: the same local day, although the UTC day changed
    public async Task TheDayIsTheLocalCalendarDay(int utcOffsetHours, int hoursLater, int expected)
    {
        var offset = TimeSpan.FromHours(utcOffsetHours);
        Factory.Clock.Zone = TimeZoneInfo.CreateCustomTimeZone("test", offset, "test", "test");
        await AnswerHaOne(false); // the clock starts at 12:00 UTC
        await AnswerHaOne(true);

        Factory.Clock.Advance(TimeSpan.FromHours(hoursLater));
        await AnswerHaOne(true);

        Assert.Equal(expected, await Streak());
    }

    [Trait("Req", "REQ-BANK-001")]
    [Fact]
    public async Task ATypedAnswerCountsForTheDayItWasGiven_NotTheDayItWasConfirmed()
    {
        async Task<Func<Task>> AnswerTyped(string text)
        {
            var attempt = await StartDrill("S3 security");
            var question = Question(attempt, "Name an encryption service.");
            await Answer(attempt, question, new { text });
            return async () => await Finish(attempt);
        }

        await (await AnswerTyped("no idea"))();
        Factory.Clock.Advance(TimeSpan.FromDays(1));
        var confirmLater = await AnswerTyped("kms");
        Factory.Clock.Advance(TimeSpan.FromDays(1));
        await confirmLater();
        await (await AnswerTyped("kms"))();

        Assert.Equal(2, await Streak());
    }

    [Fact]
    public async Task CorrectAnswer_ForAQuestionNotInTheBank_DoesNotCreateAnItem()
    {
        var attempt = await StartDrill("High availability");
        await Answer(attempt, Question(attempt, "HA one?"), new { selected = new[] { "a" } });

        Assert.Equal(0, await Factory.QueryAsync(c => Task.FromResult(c.BankItems.Count())));
    }

    [Trait("Req", "REQ-Q-007")]
    [Fact]
    public async Task Typed_IsGradedByKeywordThenConfirmedByTheUser()
    {
        var attempt = await StartDrill("S3 security");
        var question = Question(attempt, "Name an encryption service.");

        var graded = await Json(await Answer(attempt, question, new { text = "I would use KMS" }));
        Assert.True(graded.GetProperty("isCorrect").GetBoolean());
        Assert.True(graded.GetProperty("needsConfirmation").GetBoolean());

        var overridden = await Client.PostAsJsonAsync($"/api/v1/typed/{question.GetProperty("id").GetInt32()}/override",
            new { attemptId = attempt.GetProperty("attemptId").GetInt32(), correct = false });

        Assert.Equal(HttpStatusCode.OK, overridden.StatusCode);
        var stored = await Factory.QueryAsync(c => Task.FromResult(c.AnswerRecords.Single()));
        Assert.False(stored.IsCorrect);
        Assert.False(stored.SelfOverride);
        Assert.Equal(BankStatus.Active, (await Factory.QueryAsync(c => Task.FromResult(c.BankItems.Single()))).Status);
    }

    [Fact]
    public async Task Typed_DoesNotTouchTheBankUntilConfirmed()
    {
        var attempt = await StartDrill("S3 security");

        await Answer(attempt, Question(attempt, "Name an encryption service."), new { text = "no idea" });

        Assert.Equal(0, await Factory.QueryAsync(c => Task.FromResult(c.BankItems.Count())));
    }

    [Fact]
    public async Task Typed_FinishConfirmsWhatTheKeywordsDecided()
    {
        var attempt = await StartDrill("S3 security");
        await Answer(attempt, Question(attempt, "Name an encryption service."), new { text = "no idea" });

        await Finish(attempt);

        Assert.Equal(1, await Factory.QueryAsync(c => Task.FromResult(c.BankItems.Count())));
    }

    [Fact]
    public async Task Override_UnansweredIs404_TwiceIs409_NonTypedIs400()
    {
        var attempt = await StartDrill("S3 security");
        var typed = Question(attempt, "Name an encryption service.");
        var attemptId = attempt.GetProperty("attemptId").GetInt32();
        var typedId = typed.GetProperty("id").GetInt32();

        var unanswered = await Client.PostAsJsonAsync($"/api/v1/typed/{typedId}/override", new { attemptId, correct = true });
        Assert.Equal(HttpStatusCode.NotFound, unanswered.StatusCode);

        await Answer(attempt, typed, new { text = "kms" });
        Assert.Equal(HttpStatusCode.OK, (await Client.PostAsJsonAsync($"/api/v1/typed/{typedId}/override", new { attemptId, correct = true })).StatusCode);
        Assert.Equal(HttpStatusCode.Conflict, (await Client.PostAsJsonAsync($"/api/v1/typed/{typedId}/override", new { attemptId, correct = false })).StatusCode);

        var mcq = Question(attempt, "Pick b.");
        await Answer(attempt, mcq, new { selected = new[] { "b" } });
        var notTyped = await Client.PostAsJsonAsync($"/api/v1/typed/{mcq.GetProperty("id").GetInt32()}/override", new { attemptId, correct = true });
        Assert.Equal(HttpStatusCode.BadRequest, notTyped.StatusCode);
    }
}
