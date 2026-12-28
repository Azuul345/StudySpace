using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using StudySpace.Api.Tests.Support;
using StudySpace.Application.Path;

namespace StudySpace.Api.Tests;

/// The step check (T9): 60 from the step's pool (all questions of its topics), best score stored, soft gate at the pass mark.
public class StepCheckTests : ApiTestBase
{
    private const string PathJson = """
        { "schemaVersion": 1, "steps": [
          { "id": "step-1", "title": "Secure first", "topicIds": [ "s3-sec" ], "passMarkPercent": 80 },
          { "id": "step-2", "title": "Then resilient", "topicIds": [ "ha" ], "passMarkPercent": 70 } ] }
        """;

    public override async Task InitializeAsync()
    {
        Client = Factory.CreateClient();
        await Factory.SeedAsync(ApiSamples.VerifiedPack(path: PathJson));
    }

    private async Task<JsonElement> StartCheck(string stepId = "step-1")
    {
        var response = await Client.PostAsJsonAsync("/api/v1/attempts", new { examCode = "API-1", form = "path", stepId, part = "check" });
        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        return await response.Content.ReadFromJsonAsync<JsonElement>();
    }

    private async Task UnlockCheck(string stepId = "step-1")
    {
        foreach (var part in PathParts.Required.TakeWhile(p => p != "check"))
        {
            await Client.PostAsJsonAsync("/api/v1/exams/API-1/path/complete", new { stepId, part });
        }
    }

    private async Task<JsonElement> Finish(JsonElement attempt) =>
        await (await Client.PostAsync($"/api/v1/attempts/{attempt.GetProperty("attemptId").GetInt32()}/finish", null)).Content.ReadFromJsonAsync<JsonElement>();

    /// Correct answers by question id, learned by answering a throwaway attempt wrongly (the finish call reveals them).
    private async Task<Dictionary<int, JsonElement>> LearnAnswers()
    {
        var probe = await StartCheck();
        var summary = await Finish(probe);
        return summary.GetProperty("results").EnumerateArray().ToDictionary(r => r.GetProperty("questionId").GetInt32(), r => r.GetProperty("correct").Clone());
    }

    private async Task<int> PlayCheck(Dictionary<int, JsonElement> answers, int correctCount)
    {
        var attempt = await StartCheck();
        var id = attempt.GetProperty("attemptId").GetInt32();
        var given = 0;
        foreach (var q in attempt.GetProperty("questions").EnumerateArray())
        {
            var qid = q.GetProperty("id").GetInt32();
            if (given < correctCount && answers[qid].TryGetProperty("selected", out _) | answers[qid].TryGetProperty("value", out _)
                | answers[qid].TryGetProperty("order", out _) | answers[qid].TryGetProperty("pairs", out _))
            {
                await Client.PostAsJsonAsync($"/api/v1/attempts/{id}/answers", new { questionId = qid, answer = answers[qid] });
                given++;
            }
        }

        await Finish(attempt);
        return id;
    }

    private Task<HttpResponseMessage> CompleteCheck(string stepId, int? attemptId) =>
        Client.PostAsJsonAsync("/api/v1/exams/API-1/path/complete", new { stepId, part = "check", attemptId });

    private async Task<JsonElement> Step(string id) =>
        (await Client.GetFromJsonAsync<JsonElement>("/api/v1/exams/API-1/path")).GetProperty("steps").EnumerateArray().Single(s => s.GetProperty("id").GetString() == id);

    [Fact]
    public async Task Check_DrawsEveryQuestionOfTheStepsTopics_CheckPoolOnesIncluded_WithoutAnswers()
    {
        var attempt = await StartCheck();

        Assert.Equal(8, attempt.GetProperty("questions").GetArrayLength()); // fewer than 60 in the pool: all of them
        Assert.DoesNotContain("\"correct\"", attempt.GetRawText());
        Assert.DoesNotContain("\"explanation\"", attempt.GetRawText());
    }

    [Fact]
    public async Task Check_OtherStepsQuestionsAreNotMixedIn()
    {
        var attempt = await StartCheck("step-2");

        Assert.Equal(2, attempt.GetProperty("questions").GetArrayLength());
    }

    [Fact]
    public async Task Complete_StoresTheScoreFromTheServerAndPassingMarksTheStepComplete()
    {
        var answers = await LearnAnswers();
        await UnlockCheck();
        var id = await PlayCheck(answers, 7); // 7 of 8 = 88%

        var response = await CompleteCheck("step-1", id);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var step = await Step("step-1");
        Assert.Equal(88, step.GetProperty("bestCheckScore").GetInt32());
        Assert.Equal("complete", step.GetProperty("status").GetString());
        Assert.False(step.GetProperty("warnOnContinue").GetBoolean());
    }

    [Fact]
    public async Task Complete_BelowThePassMark_NeedsRetry_NextStepStaysReachable_AndBestScoreIsKept()
    {
        var answers = await LearnAnswers();
        await UnlockCheck();
        await CompleteCheck("step-1", await PlayCheck(answers, 5)); // 63%

        var step = await Step("step-1");
        Assert.Equal(63, step.GetProperty("bestCheckScore").GetInt32());
        Assert.Equal("needsRetry", step.GetProperty("status").GetString());
        Assert.True(step.GetProperty("warnOnContinue").GetBoolean());
        var path = await Client.GetFromJsonAsync<JsonElement>("/api/v1/exams/API-1/path");
        Assert.Equal("step-2", path.GetProperty("next").GetProperty("stepId").GetString());

        await CompleteCheck("step-1", await PlayCheck(answers, 0)); // worse retry (nothing answered, so no answer turns right)
        Assert.Equal(63, (await Step("step-1")).GetProperty("bestCheckScore").GetInt32());

        await CompleteCheck("step-1", await PlayCheck(answers, 7)); // better retry
        Assert.Equal(88, (await Step("step-1")).GetProperty("bestCheckScore").GetInt32());
    }

    [Fact]
    public async Task Complete_RejectsMissingUnfinishedWrongStepAndNonCheckAttempts()
    {
        await UnlockCheck();
        var open = await StartCheck();
        var openId = open.GetProperty("attemptId").GetInt32();
        var practice = await (await Client.PostAsJsonAsync("/api/v1/attempts", new { examCode = "API-1", form = "drill", domainId = 1 })).Content.ReadFromJsonAsync<JsonElement>();
        var practiceId = practice.GetProperty("attemptId").GetInt32();
        await Client.PostAsync($"/api/v1/attempts/{practiceId}/finish", null);
        await UnlockCheck("step-2");
        var other = await StartCheck("step-2");
        await Finish(other);

        Assert.Equal(HttpStatusCode.BadRequest, (await CompleteCheck("step-1", null)).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await CompleteCheck("step-1", 9999)).StatusCode);
        Assert.Equal(HttpStatusCode.Conflict, (await CompleteCheck("step-1", openId)).StatusCode); // not finished
        Assert.Equal(HttpStatusCode.BadRequest, (await CompleteCheck("step-1", practiceId)).StatusCode); // not a check
        Assert.Equal(HttpStatusCode.BadRequest, (await CompleteCheck("step-1", other.GetProperty("attemptId").GetInt32())).StatusCode); // other step
        Assert.Null((await Step("step-1")).GetProperty("bestCheckScore").GetString());
    }

    [Fact]
    public async Task Complete_CheckIsLockedUntilEarlierPartsAreDone()
    {
        var attempt = await StartCheck();
        await Finish(attempt);

        var response = await CompleteCheck("step-1", attempt.GetProperty("attemptId").GetInt32());

        Assert.Equal(HttpStatusCode.Conflict, response.StatusCode);
    }

    [Fact]
    public async Task Complete_SkippingTheCheckIsAllowed_AndLeavesTheStepNeedingRetry()
    {
        await UnlockCheck();

        await Client.PostAsJsonAsync("/api/v1/exams/API-1/path/complete", new { stepId = "step-1", part = "check", skipped = true });

        Assert.Equal("needsRetry", (await Step("step-1")).GetProperty("status").GetString());
    }

    [Fact]
    public async Task WrongAnswersInACheck_FeedTheBank()
    {
        var attempt = await StartCheck();
        var q = attempt.GetProperty("questions").EnumerateArray().First(x => x.GetProperty("type").GetString() == "mcq");
        await Client.PostAsJsonAsync($"/api/v1/attempts/{attempt.GetProperty("attemptId").GetInt32()}/answers",
            new { questionId = q.GetProperty("id").GetInt32(), answer = new { selected = new[] { "a" } } });

        var bank = await (await Client.PostAsJsonAsync("/api/v1/attempts", new { examCode = "API-1", form = "bank" })).Content.ReadFromJsonAsync<JsonElement>();

        Assert.Equal(q.GetProperty("prompt").GetString(), bank.GetProperty("questions")[0].GetProperty("prompt").GetString());
    }

    [Fact]
    public async Task An_unfinished_check_reads_back_with_its_saved_answers_only()
    {
        var started = await StartCheck();
        var id = started.GetProperty("attemptId").GetInt32();
        var questions = started.GetProperty("questions");
        var first = questions[0];
        var questionId = first.GetProperty("id").GetInt32();
        var answer = first.GetProperty("type").GetString() switch
        {
            "truefalse" => (object)new { value = true },
            "typed" => new { text = "something" },
            _ => new { selected = new[] { first.GetProperty("options")[0].GetProperty("id").GetString() } },
        };
        var posted = await Client.PostAsJsonAsync($"/api/v1/attempts/{id}/answers", new { questionId, answer });
        Assert.Equal(HttpStatusCode.OK, posted.StatusCode);

        var read = await Client.GetFromJsonAsync<JsonElement>($"/api/v1/attempts/{id}");

        // Same questions in the same order, with the same option order.
        Assert.Equal(questions.GetRawText(), read.GetProperty("questions").GetRawText());
        Assert.Equal(JsonValueKind.Null, read.GetProperty("finishedAt").ValueKind);
        var saved = Assert.Single(read.GetProperty("answers").EnumerateArray());
        Assert.Equal(questionId, saved.GetProperty("questionId").GetInt32());
        Assert.Equal(JsonSerializer.Serialize(answer), saved.GetProperty("given").GetRawText());

        Assert.Equal(HttpStatusCode.NotFound, (await Client.GetAsync("/api/v1/attempts/99999")).StatusCode);
    }

    private async Task<JsonElement> StepOne() =>
        (await Client.GetFromJsonAsync<JsonElement>("/api/v1/exams/API-1/path")).GetProperty("steps")[0];

    /// Answers every question of an attempt correctly (typed ones are confirmed as right).
    private async Task AnswerAll(JsonElement attempt, Dictionary<int, JsonElement> answers, int take)
    {
        var id = attempt.GetProperty("attemptId").GetInt32();
        foreach (var q in attempt.GetProperty("questions").EnumerateArray().Take(take))
        {
            var qid = q.GetProperty("id").GetInt32();
            var typed = q.GetProperty("type").GetString() == "typed";
            var posted = await Client.PostAsJsonAsync($"/api/v1/attempts/{id}/answers",
                new { questionId = qid, answer = typed ? JsonSerializer.SerializeToElement(new { text = "x" }) : answers[qid] });
            Assert.Equal(HttpStatusCode.OK, posted.StatusCode);
            if (typed)
            {
                await Client.PostAsJsonAsync($"/api/v1/typed/{qid}/override", new { attemptId = id, correct = true });
            }
        }
    }

    private async Task<HttpResponseMessage> PostMissed() =>
        await Client.PostAsJsonAsync("/api/v1/attempts", new { examCode = "API-1", form = "path", stepId = "step-1", part = "missed" });

    [Fact]
    public async Task Getting_the_pass_mark_right_in_practice_passes_a_skipped_check()
    {
        var answers = await LearnAnswers();
        await UnlockCheck();
        await Client.PostAsJsonAsync("/api/v1/exams/API-1/path/complete", new { stepId = "step-1", part = "check", skipped = true });
        var total = (await StepOne()).GetProperty("questions").GetProperty("total").GetInt32();

        var missed = await (await PostMissed()).Content.ReadFromJsonAsync<JsonElement>();
        Assert.Equal("path", missed.GetProperty("form").GetString());
        Assert.Equal(total, missed.GetProperty("questions").GetArrayLength());

        var needed = (int)Math.Ceiling(total * 0.8);
        await AnswerAll(missed, answers, needed - 1);
        Assert.NotEqual("complete", (await StepOne()).GetProperty("status").GetString());

        var rest = await (await PostMissed()).Content.ReadFromJsonAsync<JsonElement>();
        Assert.Equal(total - needed + 1, rest.GetProperty("questions").GetArrayLength());
        await AnswerAll(rest, answers, 1);
        Assert.Equal("complete", (await StepOne()).GetProperty("status").GetString());

        // A later wrong answer does not take the pass back.
        var check = await StartCheck();
        var first = check.GetProperty("questions")[0];
        object wrong = first.GetProperty("type").GetString() switch
        {
            "truefalse" => new { value = !answers[first.GetProperty("id").GetInt32()].GetProperty("value").GetBoolean() },
            _ => new { selected = Array.Empty<string>() },
        };
        await Client.PostAsJsonAsync($"/api/v1/attempts/{check.GetProperty("attemptId").GetInt32()}/answers", new { questionId = first.GetProperty("id").GetInt32(), answer = wrong });
        Assert.Equal("complete", (await StepOne()).GetProperty("status").GetString());
    }

    [Fact]
    public async Task A_locked_check_is_not_passed_by_practice_until_it_opens()
    {
        var answers = await LearnAnswers();
        var missed = await (await PostMissed()).Content.ReadFromJsonAsync<JsonElement>();
        await AnswerAll(missed, answers, int.MaxValue);
        Assert.NotEqual("complete", (await StepOne()).GetProperty("status").GetString());
        Assert.Equal(HttpStatusCode.Conflict, (await PostMissed()).StatusCode);

        await UnlockCheck();
        Assert.Equal("complete", (await StepOne()).GetProperty("status").GetString());
    }
}
