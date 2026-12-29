using StudySpace.Application.ContentPacks;
using StudySpace.Domain.Bank;

namespace StudySpace.Infrastructure.Persistence;

// Slug columns hold the ids from the content pack. They are the stable natural keys used to upsert.
// List-like fields (key points, links, tags, sources) are stored as JSON text arrays.

public class ExamEntity
{
    public int Id { get; set; }
    public string Code { get; set; } = "";
    public string Name { get; set; } = "";
    public string Version { get; set; } = "";
}

public class DomainEntity
{
    public int Id { get; set; }
    public int ExamId { get; set; }
    public string Slug { get; set; } = "";
    public string Name { get; set; } = "";
    public int WeightPercent { get; set; }
    public int SortOrder { get; set; }
}

public class TopicEntity
{
    public int Id { get; set; }
    public int ExamId { get; set; }
    public int DomainId { get; set; }
    public string Slug { get; set; } = "";
    public string Name { get; set; } = "";
    public int SortOrder { get; set; }
    public LessonEntity? Lesson { get; set; }
    public List<ScenarioEntity> Scenarios { get; set; } = [];
}

public class LessonEntity
{
    public int Id { get; set; }
    public int TopicId { get; set; }
    public string Summary { get; set; } = "";
    public string KeyPointsJson { get; set; } = "[]";
    public string DocLinksJson { get; set; } = "[]";
    public string DiagramsJson { get; set; } = "[]";
    public string SectionsJson { get; set; } = "[]";
    public string SimpleSummary { get; set; } = "";
    public string Mnemonic { get; set; } = "";
    public string Story { get; set; } = "";
    public string TriggerWordsJson { get; set; } = "[]";
    public string DecisionCardsJson { get; set; } = "[]";
    /// Null when the topic has no "try it" exercise.
    public string? TryItJson { get; set; }
}

public class ScenarioEntity
{
    public int Id { get; set; }
    public int TopicId { get; set; }
    public string Slug { get; set; } = "";
    public string Text { get; set; } = "";
}

public class QuestionEntity
{
    public int Id { get; set; }
    public int ExamId { get; set; }
    public int TopicId { get; set; }
    public int? ScenarioId { get; set; }
    public string Slug { get; set; } = "";
    public string Type { get; set; } = "";
    public string Prompt { get; set; } = "";
    public string Explanation { get; set; } = "";
    public string SimplePrompt { get; set; } = "";
    public string SimpleExplanation { get; set; } = "";
    public string Mnemonic { get; set; } = "";
    public int Difficulty { get; set; }
    public string TagsJson { get; set; } = "[]";
    public string SourcesJson { get; set; } = "[]";
    public string? DataJson { get; set; }
    /// single, multi or scenario for guided-path question parts. Null for questions outside the path.
    public string? Part { get; set; }
    /// True when the question is used only in the step check.
    public bool CheckPool { get; set; }
    public int PackId { get; set; }
    public VerificationStatus VerificationStatus { get; set; }
    /// What the verifier could not fully confirm. Null means fully verified.
    public string? VerificationCaveat { get; set; }
    /// Set when a newer version of the pack no longer contains the question. Kept for answer history.
    public bool Retired { get; set; }
    public List<QuestionOptionEntity> Options { get; set; } = [];
}

public class QuestionOptionEntity
{
    public int Id { get; set; }
    public int QuestionId { get; set; }
    public string Slug { get; set; } = "";
    public string Text { get; set; } = "";
    public bool IsCorrect { get; set; }
    public int SortOrder { get; set; }
}

public class FlashcardEntity
{
    public int Id { get; set; }
    public int ExamId { get; set; }
    public string Slug { get; set; } = "";
    public string Term { get; set; } = "";
    public string Definition { get; set; } = "";
    public int PackId { get; set; }

    /// Optional link to a topic (and so to a path step), and two hand-written wrong descriptions as a JSON array.
    public int? TopicId { get; set; }
    public string? DistractorsJson { get; set; }
    public string? Deck { get; set; }

    /// Set when a newer version of the pack no longer contains the card. Kept for its review schedule.
    public bool Retired { get; set; }
}

public class ContentPackEntity
{
    public int Id { get; set; }
    public int ExamId { get; set; }
    public string PackSlug { get; set; } = "";
    public string Version { get; set; } = "";
    public string FileHash { get; set; } = "";
    public DateTimeOffset ImportedAt { get; set; }
    public VerificationStatus VerificationStatus { get; set; }
}

/// One step of a pack's guided path. Matched by (ExamId, Slug) so a new pack version updates in place.
public class PathStepEntity
{
    public int Id { get; set; }
    public int ExamId { get; set; }
    public int PackId { get; set; }
    public string Slug { get; set; } = "";
    public string Title { get; set; } = "";
    public int SortOrder { get; set; }
    public string TopicIdsJson { get; set; } = "[]";
    public int PassMarkPercent { get; set; }
}

/// One finished or skipped part of a path step. BestCheckScore (percent) is only used by the check part.
public class PathProgressEntity
{
    public int Id { get; set; }
    public int StepId { get; set; }
    public string Part { get; set; } = "";
    public DateTimeOffset CompletedAt { get; set; }
    public bool Skipped { get; set; }
    public int? BestCheckScore { get; set; }
}

public class AttemptEntity
{
    public int Id { get; set; }
    public int ExamId { get; set; }
    public string Form { get; set; } = "";
    public DateTimeOffset StartedAt { get; set; }
    public DateTimeOffset? FinishedAt { get; set; }
    public int? TimeLimitSeconds { get; set; }
    public List<AttemptQuestionEntity> Questions { get; set; } = [];
}

public class AttemptQuestionEntity
{
    public int Id { get; set; }
    public int AttemptId { get; set; }
    public int QuestionId { get; set; }
    public int Position { get; set; }
}

public class AnswerRecordEntity
{
    public int Id { get; set; }
    public int AttemptId { get; set; }
    public int QuestionId { get; set; }
    public DateTimeOffset AnsweredAt { get; set; }
    public string GivenAnswerJson { get; set; } = "{}";
    public bool IsCorrect { get; set; }

    /// Typed answers are graded by keyword, then the user confirms or overrides. Until then they do not touch the bank.
    public bool Confirmed { get; set; }
    public bool? SelfOverride { get; set; }
}

public class BankItemEntity
{
    public int QuestionId { get; set; }
    public BankStatus Status { get; set; }
    public int ConsecutiveCorrect { get; set; }
    public DateTimeOffset? LastWrongAt { get; set; }
}

public class FlashcardScheduleEntity
{
    public int FlashcardId { get; set; }
    public int Repetitions { get; set; }
    public int IntervalDays { get; set; }
    public double EaseFactor { get; set; }
    public DateTimeOffset DueAt { get; set; }
}
