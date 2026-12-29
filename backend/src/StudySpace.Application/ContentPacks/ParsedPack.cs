namespace StudySpace.Application.ContentPacks;

public enum VerificationStatus { Pending, Verified, Failed }

/// Caveats map a question id to what the verifier could not fully confirm. A question without an entry was fully verified.
public sealed record ParsedPack(
    string PackId,
    string Version,
    string ExamCode,
    string ExamName,
    VerificationStatus Status,
    IReadOnlyList<ParsedDomain> Domains,
    IReadOnlyList<ParsedTopic> Topics,
    IReadOnlyList<ParsedFlashcard> Flashcards,
    IReadOnlyDictionary<string, string>? Caveats = null,
    ParsedPath? Path = null);

public sealed record ParsedPath(IReadOnlyList<ParsedPathStep> Steps);

public sealed record ParsedPathStep(string Id, string Title, IReadOnlyList<string> TopicIds, int PassMarkPercent);

/// A card with Options is shown as a comparison table; without, as the ChooseWhen list.
public sealed record ParsedDecisionCard(string Title, IReadOnlyList<string> ChooseWhen, string? Id = null, string? Purpose = null, IReadOnlyList<ParsedCardOption>? Options = null);

public sealed record ParsedCardOption(string Name, string What, string ChooseWhen, string DontChooseWhen);

public sealed record ParsedTryIt(string Title, int Minutes, IReadOnlyList<string> Steps);

public sealed record ParsedDomain(string Id, string Name, int WeightPercent, int SortOrder);

public sealed record ParsedTopic(
    string Id,
    string DomainId,
    string Name,
    int SortOrder,
    string Summary,
    IReadOnlyList<string> KeyPoints,
    IReadOnlyList<string> DocLinks,
    IReadOnlyList<ParsedScenario> Scenarios,
    IReadOnlyList<ParsedQuestion> Questions,
    IReadOnlyList<string>? Diagrams = null,
    string? SimpleSummary = null,
    string? Mnemonic = null,
    string? Story = null,
    IReadOnlyList<string>? TriggerWords = null,
    IReadOnlyList<ParsedDecisionCard>? DecisionCards = null,
    ParsedTryIt? TryIt = null,
    IReadOnlyList<ParsedSection>? Sections = null);

public sealed record ParsedSection(string Title, string Body, string? Diagram = null, IReadOnlyList<string>? Areas = null);

public sealed record ParsedScenario(string Id, string Text);

public sealed record ParsedOption(string Id, string Text, bool IsCorrect);

/// Options hold mcq, multi and scenario answers. DataJson holds the validated type-specific payload
/// for matching (pairs), ordering (steps and correctOrder), truefalse (answer) and typed (rubric).
public sealed record ParsedQuestion(
    string Id,
    string Type,
    string Prompt,
    string Explanation,
    int Difficulty,
    string? ScenarioId,
    IReadOnlyList<string> Tags,
    IReadOnlyList<string> Sources,
    IReadOnlyList<ParsedOption> Options,
    string? DataJson,
    string? SimplePrompt = null,
    string? SimpleExplanation = null,
    string? Mnemonic = null,
    string? Part = null,
    bool CheckPool = false,
    string? Compares = null);

public sealed record ParsedFlashcard(string Id, string Term, string Definition, string? TopicId = null, IReadOnlyList<string>? Distractors = null, string? Deck = null);

/// Named flashcard decks. A card without a deck is a plain term card (Name it).
public static class FlashcardDecks
{
    public const string Services = "services";
}
