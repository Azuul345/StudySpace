using StudySpace.Domain.Bank;

namespace StudySpace.Domain.Tests.Bank;

[Trait("Req", "REQ-BANK-001")]
public class BankEntryTests
{
    private static BankEntry Answer(BankEntry entry, bool correct, int times)
    {
        for (var i = 0; i < times; i++)
        {
            entry = entry.RecordAnswer(correct);
        }

        return entry;
    }

    [Fact]
    public void EnterAfterWrong_StartsActiveWithZeroStreak()
    {
        var entry = BankEntry.EnterAfterWrong("q1");

        Assert.Equal(BankStatus.Active, entry.Status);
        Assert.Equal(0, entry.ConsecutiveCorrect);
    }

    [Fact]
    public void RecordAnswer_ThreeCorrectInRow_StaysActive()
    {
        var entry = Answer(BankEntry.EnterAfterWrong("q1"), correct: true, times: 3);

        Assert.Equal(BankStatus.Active, entry.Status);
        Assert.Equal(3, entry.ConsecutiveCorrect);
    }

    [Fact]
    public void RecordAnswer_FourthCorrectInRow_MarksMastered()
    {
        var entry = Answer(BankEntry.EnterAfterWrong("q1"), correct: true, times: 4);

        Assert.Equal(BankStatus.Mastered, entry.Status);
    }

    [Fact]
    public void RecordAnswer_WrongAfterStreak_ResetsStreakToZero()
    {
        var entry = Answer(BankEntry.EnterAfterWrong("q1"), correct: true, times: 3)
            .RecordAnswer(false);

        Assert.Equal(BankStatus.Active, entry.Status);
        Assert.Equal(0, entry.ConsecutiveCorrect);
    }

    [Fact]
    public void RecordAnswer_WrongAfterMastered_ReturnsToActive()
    {
        var mastered = Answer(BankEntry.EnterAfterWrong("q1"), correct: true, times: 4);

        var entry = mastered.RecordAnswer(false);

        Assert.Equal(BankStatus.Active, entry.Status);
        Assert.Equal(0, entry.ConsecutiveCorrect);
    }

    [Fact]
    public void RecordAnswer_CorrectWhenTodayIsAlreadyCounted_ChangesNothing()
    {
        var entry = Answer(BankEntry.EnterAfterWrong("q1"), correct: true, times: 3);

        Assert.Equal(entry, entry.RecordAnswer(true, countedToday: true));
    }

    [Fact]
    public void RecordAnswer_WrongWhenTodayIsAlreadyCounted_StillResets()
    {
        var entry = Answer(BankEntry.EnterAfterWrong("q1"), correct: true, times: 3).RecordAnswer(false, countedToday: true);

        Assert.Equal(0, entry.ConsecutiveCorrect);
    }

    [Theory]
    [InlineData(4)]
    [InlineData(6)]
    public void RecordAnswer_ActiveEntryAlreadyAtTheStreak_IsReleasedOnItsNextCountedCorrect(int streak)
    {
        var entry = new BankEntry("q1", BankStatus.Active, streak); // stored under the old rule of 5

        Assert.Equal(BankStatus.Mastered, entry.RecordAnswer(true).Status);
        Assert.Equal(BankStatus.Active, entry.RecordAnswer(true, countedToday: true).Status);
    }

    [Fact]
    public void RecordAnswer_CorrectAfterMastered_StaysMastered()
    {
        var mastered = Answer(BankEntry.EnterAfterWrong("q1"), correct: true, times: 4);

        var entry = mastered.RecordAnswer(true);

        Assert.Equal(BankStatus.Mastered, entry.Status);
    }
}
