using System.Text;

namespace StudySpace.Application.ContentPacks;

/// Text helpers shared by the validator and the guard-rail lint.
internal static class PackText
{
    /// Lower case, letters and digits only, single spaces. Used to compare texts that differ only in case or punctuation.
    public static string Normalize(string text)
    {
        var sb = new StringBuilder(text.Length);
        var space = true;
        foreach (var ch in text)
        {
            if (char.IsLetterOrDigit(ch))
            {
                sb.Append(char.ToLowerInvariant(ch));
                space = false;
            }
            else if (!space)
            {
                sb.Append(' ');
                space = true;
            }
        }

        return sb.ToString().TrimEnd();
    }

    /// Zero-width and other invisible format characters: space, joiners, word joiner, BOM, soft hyphen, bidi marks.
    public static bool HasInvisible(string text) =>
        text.Any(ch => ch is '\u200B' or '\u200C' or '\u200D' or '\u2060' or '\uFEFF' or '\u00AD' or '\u200E' or '\u200F' or '\u180E');
}
