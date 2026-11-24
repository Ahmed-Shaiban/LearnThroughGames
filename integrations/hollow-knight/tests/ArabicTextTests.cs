using System.Linq;
using GameLearning.HollowKnight;
using Xunit;

public class ArabicTextTests
{
    // Unity draws characters left to right as given, so "visual" strings read right to left.
    private static string Draw(string line) => ArabicText.Lines(line, 10_000f, s => s.Length).Single();

    [Fact]
    public void JoinsLettersWithTheirInitialMedialAndFinalForms()
    {
        // ب ي ت → initial, medial, final
        Assert.Equal("ﺑﻴﺖ", ArabicText.Shape("بيت"));
    }

    [Fact]
    public void JoinsLamAndAlefIntoOneLigature()
    {
        Assert.Equal("ﻻ", ArabicText.Shape("لا"));
        Assert.Equal("ﺳﻼﻡ", ArabicText.Shape("سلام"));
    }

    [Fact]
    public void LettersThatJoinOnlyBackwardsBreakTheWord()
    {
        // د does not join to the next letter: ر after it is isolated.
        Assert.Equal("ﺩﺭ", ArabicText.Shape("در"));
    }

    [Fact]
    public void DropsVowelMarksTheGameFontCannotDraw()
    {
        Assert.Equal(ArabicText.Shape("الخلية"), ArabicText.Shape("الخَلِيَّة"));
    }

    [Fact]
    public void PutsArabicWordsRightToLeft()
    {
        // "في البيت": the first word ends up on the right.
        var drawn = Draw("في البيت");
        Assert.Equal(new string(ArabicText.Shape("البيت").Reverse().ToArray()), drawn.Split(' ')[0]);
        Assert.Equal(new string(ArabicText.Shape("في").Reverse().ToArray()), drawn.Split(' ')[1]);
    }

    [Fact]
    public void KeepsNumbersInReadingOrderNextToArabicPunctuation()
    {
        // "1-4،" must still read 1-4 (left to right), with the Arabic comma after it (on its left).
        var drawn = Draw("الأرقام 1-4، ثم");
        Assert.Contains("،1-4", drawn);
    }

    [Fact]
    public void KeepsSeveralLatinWordsInTheirOwnOrder()
    {
        var drawn = Draw("افتح Game Learning الآن");
        Assert.Contains("Game Learning", drawn);
        // Read right to left: افتح, then "Game Learning", then الآن (leftmost).
        Assert.StartsWith(new string(ArabicText.Shape("الآن").Reverse().ToArray()), drawn);
        Assert.EndsWith(new string(ArabicText.Shape("افتح").Reverse().ToArray()), drawn);
    }

    [Fact]
    public void LeavesEnglishLinesUnchanged()
    {
        Assert.Equal("Press Jump to answer (2 left).", Draw("Press Jump to answer (2 left)."));
    }

    [Fact]
    public void MirrorsBracketsInsideArabic()
    {
        // «كلمة» keeps its quotes around the word after reversing.
        var drawn = Draw("«كلمة»");
        Assert.StartsWith("«", drawn);
        Assert.EndsWith("»", drawn);
    }

    [Fact]
    public void WrapsLongLinesWithoutBreakingWords()
    {
        var lines = ArabicText.Lines("واحد اثنان ثلاثة أربعة خمسة", 12f, s => s.Length);
        Assert.True(lines.Count > 1);
        Assert.All(lines, l => Assert.True(l.Length <= 12 || !l.Contains(' ')));
    }
}
