using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using StudySpace.Application.ContentPacks;
using StudySpace.Domain.Bank;
using StudySpace.Infrastructure.Persistence;

namespace StudySpace.Api.Endpoints;

/// An active bank question with its weak-spot group. StepId is "" when no path step holds its topic.
internal sealed record ActiveBankQuestion(int QuestionId, int TopicId, string Prompt, int ConsecutiveCorrect, DateTimeOffset? LastWrongAt, string StepId, string Part);

/// The exam's active bank questions from verified packs. The counts on screen and the questions served
/// both come from here, so they cannot drift apart.
internal static class ActiveBank
{
    private const string OtherPart = "other";

    public static async Task<(List<ActiveBankQuestion> Questions, List<object> Groups)> Load(StudySpaceDbContext db, int examId, CancellationToken ct)
    {
        var rows = await db.BankItems.Where(b => b.Status == BankStatus.Active)
            .Join(db.Questions.Where(q => q.ExamId == examId && q.VerificationStatus == VerificationStatus.Verified), b => b.QuestionId, q => q.Id,
                (b, q) => new { b.QuestionId, b.ConsecutiveCorrect, b.LastWrongAt, q.Prompt, q.TopicId, q.Part, q.Type })
            .ToListAsync(ct);

        var steps = await db.PathSteps.Where(s => s.ExamId == examId)
            .Join(db.ContentPacks.Where(p => p.VerificationStatus == VerificationStatus.Verified), s => s.PackId, p => p.Id, (s, _) => s)
            .OrderBy(s => s.SortOrder).ToListAsync(ct);
        var topics = await db.Topics.Where(t => t.ExamId == examId).ToDictionaryAsync(t => t.Slug, t => t.Id, ct);
        var stepOfTopic = new Dictionary<int, string>();
        foreach (var step in steps)
        {
            foreach (var slug in JsonSerializer.Deserialize<List<string>>(step.TopicIdsJson) ?? [])
            {
                if (topics.TryGetValue(slug, out var topicId))
                {
                    stepOfTopic.TryAdd(topicId, step.Slug); // a topic in two steps counts once, in the first
                }
            }
        }

        var questions = rows.Select(r => new ActiveBankQuestion(
            r.QuestionId, r.TopicId, r.Prompt, r.ConsecutiveCorrect, r.LastWrongAt,
            stepOfTopic.GetValueOrDefault(r.TopicId, ""),
            r.Part ?? (r.Type == "matching" ? "multi" : OtherPart))).ToList();

        string[] partOrder = ["single", "multi", "scenario", OtherPart];
        var groups = steps.Select(s => (Id: s.Slug, s.Title)).Append((Id: "", Title: "Other"))
            .Select(step => (step.Id, step.Title, Mine: questions.Where(q => q.StepId == step.Id).ToList()))
            .Where(g => g.Mine.Count > 0)
            .Select(g => (object)new
            {
                StepId = g.Id,
                g.Title,
                g.Mine.Count,
                Sections = partOrder.Select(part => new { Part = part, Count = g.Mine.Count(q => q.Part == part) }).Where(s => s.Count > 0).ToList(),
            })
            .ToList();

        return (questions, groups);
    }
}
