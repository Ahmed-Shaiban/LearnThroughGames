# Pipeline results on the Gemini free tier (2026-11-22)

First full AI run of the content pipeline, on a real school book: grade 4 science (Arabic, scanned-quality PDF with a broken text layer), **Unit 2, 8 lessons, 38 pages**. The book is copyrighted, so only numbers and findings are published here, not its text.

## Setup

- Free Gemini API keys (two keys; the provider rotates between them on limits).
- Text model: `gemini-3.5-flash` (the default `gemini-flash-latest` was overloaded that morning, HTTP 503; the provider now falls back automatically).
- Voice model: `gemini-2.5-flash-preview-tts`.

## Numbers

| Step                      | Calls             | Time        | Output                          |
| ------------------------- | ----------------- | ----------- | ------------------------------- |
| read (page images → text) | 10 (4 pages each) | ~4 min      | 38 pages, figures described     |
| facts                     | 8                 | ~1.5 min    | 111 facts with page numbers     |
| rework                    | 8                 | ~3 min      | 8 lessons, 7–10 sections each   |
| verify                    | 8                 | ~1 min      | 6 issues (1 serious)            |
| questions                 | 8                 | ~3 min      | 183 questions                   |
| check (offline)           | –                 | 1 s         | 111/111 facts taught and tested |
| **Total**                 | **42**            | **~12 min** |                                 |

Rate limits: a few HTTP 429 (per-minute), handled by switching keys. No daily text limit was reached.

**Voice (TTS) is the bottleneck:** about 10–15 audio files per key per day on the free tier. A unit with ~200 questions would take weeks. Recommendation: keep Gemini TTS for small packs, and add another `TtsProvider` (a dedicated Arabic TTS service or an offline engine) for big ones.

## Quality

**Reading:** a page with a diagram and an activity was transcribed word for word, diacritics included, and the diagram was described correctly.

**Facts:** complete and faithful in the samples checked; the "core / supporting" split looks sensible.

**Lessons:** clear structure (hook → explanations → activity → summary), all facts cited. Weaker than a careful human rework: fewer comparisons and memory tricks, and some small language slips (one typo, one grammar slip, one English word fragment inside an Arabic word).

**Verify step:** worth it. It caught a **wrong health claim** the rework had invented (that brushing teeth prevents colds), the English fragment, and an ambiguous word. It also gave two false alarms: facts taught in the next lesson were called "not in the source", because verify only compares a lesson with its own pages.

**Questions:** correct answers in a random sample of 10; some wrong choices are too easy (obviously absurd), and questions are not verified at all today.

## Recommendations

1. Keep a person in the loop: read `coverage.json` issues and the lessons before a child sees them (V2: review screen, #35).
2. Verify questions too, not only lessons → #45.
3. Verify against the whole unit's pages to avoid false alarms → #46.
4. Ask for harder wrong choices in the questions prompt → done in `prompts.ts`.
5. Add a second TTS provider for large packs.
6. Automatic model fallback on overload → done in the provider.
