using Microsoft.EntityFrameworkCore;
using StudySpace.Domain.Bank;
using StudySpace.Infrastructure.Persistence;

namespace StudySpace.Api.Endpoints;

/// Applies one confirmed answer to the wrong-answer bank (REQ-BANK-001, REQ-BANK-002) using the domain rules.
public static class BankUpdater
{
    /// The record's own answer time decides the day, so confirming a typed answer later does not move it.
    public static async Task ApplyAsync(StudySpaceDbContext db, AnswerRecordEntity record, TimeZoneInfo zone, CancellationToken ct)
    {
        var item = await db.BankItems.FindAsync([record.QuestionId], ct);
        if (item is null)
        {
            if (!record.IsCorrect)
            {
                db.BankItems.Add(new BankItemEntity { QuestionId = record.QuestionId, Status = BankStatus.Active, ConsecutiveCorrect = 0, LastWrongAt = record.AnsweredAt });
            }

            return;
        }

        var previous = await db.AnswerRecords
            .Where(a => a.Confirmed && a.QuestionId == record.QuestionId && a.Id != record.Id)
            .OrderByDescending(a => a.Id)
            .FirstOrDefaultAsync(ct);
        var next = new BankEntry(record.QuestionId.ToString(), item.Status, item.ConsecutiveCorrect)
            .RecordAnswer(record.IsCorrect, CountedOn(previous, record.AnsweredAt, zone));
        item.Status = next.Status;
        item.ConsecutiveCorrect = next.ConsecutiveCorrect;
        if (!record.IsCorrect)
        {
            item.LastWrongAt = record.AnsweredAt;
        }
    }

    /// True when a correct answer is already counted on the local day of <paramref name="at"/>:
    /// the latest earlier answer to the question was correct and on that day.
    public static bool CountedOn(AnswerRecordEntity? latest, DateTimeOffset at, TimeZoneInfo zone) =>
        latest is { IsCorrect: true } && TimeZoneInfo.ConvertTime(latest.AnsweredAt, zone).Date == TimeZoneInfo.ConvertTime(at, zone).Date;
}
