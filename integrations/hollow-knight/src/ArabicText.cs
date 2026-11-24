using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;

namespace GameLearning.HollowKnight;

/// <summary>
/// Makes Arabic readable in Unity's built-in text, which neither joins letters nor lays text out
/// right to left. Shape() picks each letter's joined form (Unicode presentation forms);
/// Lines() wraps a paragraph and puts each line in visual order. English text passes through.
/// </summary>
internal static class ArabicText
{
    // Base letter → presentation forms: isolated, final, initial, medial.
    // Letters with two forms only join to the letter before them (right-joining).
    private static readonly Dictionary<char, char[]> Forms = new()
    {
        ['ء'] = new[] { 'ﺀ' },
        ['آ'] = new[] { 'ﺁ', 'ﺂ' },
        ['أ'] = new[] { 'ﺃ', 'ﺄ' },
        ['ؤ'] = new[] { 'ﺅ', 'ﺆ' },
        ['إ'] = new[] { 'ﺇ', 'ﺈ' },
        ['ئ'] = new[] { 'ﺉ', 'ﺊ', 'ﺋ', 'ﺌ' },
        ['ا'] = new[] { 'ﺍ', 'ﺎ' },
        ['ب'] = new[] { 'ﺏ', 'ﺐ', 'ﺑ', 'ﺒ' },
        ['ة'] = new[] { 'ﺓ', 'ﺔ' },
        ['ت'] = new[] { 'ﺕ', 'ﺖ', 'ﺗ', 'ﺘ' },
        ['ث'] = new[] { 'ﺙ', 'ﺚ', 'ﺛ', 'ﺜ' },
        ['ج'] = new[] { 'ﺝ', 'ﺞ', 'ﺟ', 'ﺠ' },
        ['ح'] = new[] { 'ﺡ', 'ﺢ', 'ﺣ', 'ﺤ' },
        ['خ'] = new[] { 'ﺥ', 'ﺦ', 'ﺧ', 'ﺨ' },
        ['د'] = new[] { 'ﺩ', 'ﺪ' },
        ['ذ'] = new[] { 'ﺫ', 'ﺬ' },
        ['ر'] = new[] { 'ﺭ', 'ﺮ' },
        ['ز'] = new[] { 'ﺯ', 'ﺰ' },
        ['س'] = new[] { 'ﺱ', 'ﺲ', 'ﺳ', 'ﺴ' },
        ['ش'] = new[] { 'ﺵ', 'ﺶ', 'ﺷ', 'ﺸ' },
        ['ص'] = new[] { 'ﺹ', 'ﺺ', 'ﺻ', 'ﺼ' },
        ['ض'] = new[] { 'ﺽ', 'ﺾ', 'ﺿ', 'ﻀ' },
        ['ط'] = new[] { 'ﻁ', 'ﻂ', 'ﻃ', 'ﻄ' },
        ['ظ'] = new[] { 'ﻅ', 'ﻆ', 'ﻇ', 'ﻈ' },
        ['ع'] = new[] { 'ﻉ', 'ﻊ', 'ﻋ', 'ﻌ' },
        ['غ'] = new[] { 'ﻍ', 'ﻎ', 'ﻏ', 'ﻐ' },
        ['ف'] = new[] { 'ﻑ', 'ﻒ', 'ﻓ', 'ﻔ' },
        ['ق'] = new[] { 'ﻕ', 'ﻖ', 'ﻗ', 'ﻘ' },
        ['ك'] = new[] { 'ﻙ', 'ﻚ', 'ﻛ', 'ﻜ' },
        ['ل'] = new[] { 'ﻝ', 'ﻞ', 'ﻟ', 'ﻠ' },
        ['م'] = new[] { 'ﻡ', 'ﻢ', 'ﻣ', 'ﻤ' },
        ['ن'] = new[] { 'ﻥ', 'ﻦ', 'ﻧ', 'ﻨ' },
        ['ه'] = new[] { 'ﻩ', 'ﻪ', 'ﻫ', 'ﻬ' },
        ['و'] = new[] { 'ﻭ', 'ﻮ' },
        ['ى'] = new[] { 'ﻯ', 'ﻰ' },
        ['ي'] = new[] { 'ﻱ', 'ﻲ', 'ﻳ', 'ﻴ' },
    };

    // Lam followed by an alef becomes one ligature: isolated, final.
    private static readonly Dictionary<char, char[]> LamAlef = new()
    {
        ['آ'] = new[] { 'ﻵ', 'ﻶ' },
        ['أ'] = new[] { 'ﻷ', 'ﻸ' },
        ['إ'] = new[] { 'ﻹ', 'ﻺ' },
        ['ا'] = new[] { 'ﻻ', 'ﻼ' },
    };

    private const char Lam = 'ل';
    private const char Tatweel = 'ـ';

    public static bool HasArabic(string text) =>
        text.Any(c => (c >= '؀' && c <= 'ۿ') || (c >= 'ﹰ' && c <= '﻿'));

    /// <summary>Joined letter forms, still in reading (logical) order. Vowel marks are dropped.</summary>
    public static string Shape(string text)
    {
        var letters = text.Where(c => !IsMark(c)).ToArray();
        var output = new StringBuilder(letters.Length);
        for (var i = 0; i < letters.Length; i++)
        {
            var c = letters[i];
            var prev = i > 0 ? letters[i - 1] : '\0';
            var joinsPrev = JoinsToNext(prev) && JoinsToPrevious(c);

            if (c == Lam && i + 1 < letters.Length && LamAlef.TryGetValue(letters[i + 1], out var ligature))
            {
                output.Append(ligature[joinsPrev ? 1 : 0]);
                i++;
                continue;
            }
            if (!Forms.TryGetValue(c, out var forms))
            {
                output.Append(c);
                continue;
            }
            var next = i + 1 < letters.Length ? letters[i + 1] : '\0';
            var joinsNext = forms.Length == 4 && JoinsToPrevious(next);
            var form = joinsPrev && joinsNext ? 3 : joinsPrev ? 1 : joinsNext ? 2 : 0;
            output.Append(forms[Math.Min(form, forms.Length - 1)]);
        }
        return output.ToString();
    }

    /// <summary>
    /// Wraps a paragraph to lines no wider than <paramref name="maxWidth"/> (measured with the
    /// game's font) and returns them ready to draw: shaped, and in visual order for Arabic.
    /// </summary>
    public static List<string> Lines(string text, float maxWidth, Func<string, float> measure)
    {
        var rtl = HasArabic(text);
        var lines = new List<string>();
        foreach (var paragraph in text.Replace("\r", "").Split('\n'))
        {
            var current = "";
            foreach (var word in paragraph.Split(new[] { ' ' }, StringSplitOptions.RemoveEmptyEntries))
            {
                var candidate = current.Length == 0 ? word : current + " " + word;
                if (current.Length > 0 && measure(Shape(candidate)) > maxWidth)
                {
                    lines.Add(current);
                    current = word;
                }
                else
                {
                    current = candidate;
                }
            }
            if (current.Length > 0) lines.Add(current);
        }
        return lines.Select(l => rtl ? Visual(Shape(l)) : l).ToList();
    }

    /// <summary>
    /// Right-to-left visual order for one line (a simplified Unicode bidi layout): the line is
    /// cut into runs of Arabic words and runs of other words. Runs go right to left; inside an
    /// Arabic run the words and their letters are reversed; a run of Latin words or numbers keeps
    /// its own order ("Game Learning", "1-4"), also when it is glued to Arabic punctuation.
    /// </summary>
    public static string Visual(string shapedLine)
    {
        var runs = new List<(bool Rtl, List<string> Words)>();
        foreach (var word in shapedLine.Split(' '))
        {
            var rtl = HasArabic(word);
            if (runs.Count > 0 && runs[runs.Count - 1].Rtl == rtl) runs[runs.Count - 1].Words.Add(word);
            else runs.Add((rtl, new List<string> { word }));
        }
        var parts = new List<string>();
        for (var r = runs.Count - 1; r >= 0; r--)
        {
            var (rtl, words) = runs[r];
            if (!rtl)
            {
                parts.Add(string.Join(" ", words.ToArray()));
                continue;
            }
            for (var w = words.Count - 1; w >= 0; w--) parts.Add(ReverseArabicWord(words[w]));
        }
        return string.Join(" ", parts.ToArray());
    }

    /// <summary>
    /// Reverses an Arabic word for drawing, but keeps runs of digits and Latin letters (with
    /// the - . / : , between them) in reading order, so "1-4،" stays "1-4" with the comma on its left.
    /// </summary>
    private static string ReverseArabicWord(string word)
    {
        var segments = new List<(bool Ltr, string Text)>();
        var i = 0;
        while (i < word.Length)
        {
            var ltr = IsLtr(word, i);
            var start = i;
            while (i < word.Length && IsLtr(word, i) == ltr) i++;
            segments.Add((ltr, word.Substring(start, i - start)));
        }
        segments.Reverse();
        return string.Concat(segments.Select(s => s.Ltr ? s.Text : Mirror(Reverse(s.Text))).ToArray());
    }

    /// <summary>Digits and Latin letters, plus separators that sit between two of them.</summary>
    private static bool IsLtr(string word, int i)
    {
        static bool Strong(char ch) => char.IsDigit(ch) || (ch < 128 && char.IsLetter(ch));
        var c = word[i];
        if (Strong(c)) return true;
        return "-./:,%".IndexOf(c) >= 0 && i > 0 && i + 1 < word.Length && Strong(word[i - 1]) && Strong(word[i + 1]);
    }

    private static string Reverse(string word)
    {
        var chars = word.ToCharArray();
        Array.Reverse(chars);
        return new string(chars);
    }

    private static string Mirror(string word) =>
        new(word.Select(c => c switch { '(' => ')', ')' => '(', '[' => ']', ']' => '[', '«' => '»', '»' => '«', _ => c }).ToArray());

    private static bool IsMark(char c) => (c >= 'ً' && c <= 'ٟ') || c == 'ٰ';

    private static bool JoinsToPrevious(char c) => c == Tatweel || (Forms.TryGetValue(c, out var f) && f.Length > 1);

    private static bool JoinsToNext(char c) => c == Tatweel || (Forms.TryGetValue(c, out var f) && f.Length == 4);
}
