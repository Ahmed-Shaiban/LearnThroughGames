import { readFile } from 'node:fs/promises';
import { SourcePage } from '@game-learning/content';
import { z } from 'zod';
import { range, type StepContext, selectedUnits } from '../context.ts';
import { isTextSource, splitNotes } from '../notes.ts';
import { PdfSource } from '../pdf.ts';
import { READ_SYSTEM } from '../prompts.ts';

const BATCH = 4;

/**
 * Step 1: turn the source into `source/pNNN.json` pages.
 * - Notes (.md, .txt): split into pages without AI (see splitNotes).
 * - PDF: transcribe every page of the selected units from the page images.
 */
export async function read(ctx: StepContext): Promise<void> {
  const file = await ctx.pack.sourceFile();
  if (isTextSource(file)) return readNotes(ctx, file);
  const pdf = await PdfSource.open(file);
  const offset = ctx.manifest.source.pageOffset;
  const pages = selectedUnits(ctx).flatMap((u) => [
    ...u.lessons.flatMap((l) => range(l.pages)),
    ...(u.reviewPages ? range(u.reviewPages) : []),
  ]);
  const todo = [...new Set(pages)].filter(
    (p) => ctx.force || !ctx.pack.has(...ctx.pack.sourcePageFile(p)),
  );
  ctx.log(`read: ${todo.length} of ${pages.length} pages to transcribe`);

  for (let i = 0; i < todo.length; i += BATCH) {
    const batch = todo.slice(i, i + BATCH);
    const pdfBytes = await pdf.extract(batch.map((p) => p + offset));
    const result = await ctx.llm.generateJson({
      models: ctx.models.hard,
      system: READ_SYSTEM,
      schema: z.object({ pages: z.array(SourcePage) }),
      temperature: 0,
      parts: [
        { file: { mimeType: 'application/pdf', data: pdfBytes } },
        {
          text: `These are printed pages ${batch.join(', ')} of "${ctx.manifest.title}", in order. Return exactly ${batch.length} pages with those page numbers.`,
        },
      ],
    });
    for (const [j, page] of result.pages.entries()) {
      const expected = batch[j];
      if (expected === undefined) break;
      await ctx.pack.writeSourcePage({ ...page, page: expected });
    }
    if (result.pages.length !== batch.length) {
      ctx.log(
        `read: expected ${batch.length} pages, got ${result.pages.length}; missing ones will be retried next run`,
      );
    }
    ctx.log(`read: pages ${batch.join(', ')} done`);
  }
}

/** Notes are already text: each `## ` section becomes one page. No AI call, so it always reruns. */
async function readNotes(ctx: StepContext, file: string): Promise<void> {
  const pages = splitNotes(await readFile(file, 'utf8'));
  for (const page of pages) await ctx.pack.writeSourcePage(page);
  ctx.log(`read: ${pages.length} pages from notes (one per "## " section)`);
  const last = Math.max(0, ...ctx.manifest.units.flatMap((u) => u.lessons.map((l) => l.pages[1])));
  if (last > pages.length) {
    ctx.log(
      `read: warning: lessons point at page ${last}, but the notes have only ${pages.length}`,
    );
  }
}
