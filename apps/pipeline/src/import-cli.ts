#!/usr/bin/env -S npx tsx
// Turn flashcards (Anki .apkg, CSV, TSV, Quizlet export) into a content pack. No AI needed.
//   pnpm import-deck <file> --out <pack folder> [--title "…"] [--language ar] [--typed]
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, extname, join, resolve } from 'node:path';
import { Pack } from '@game-learning/content/fs';
import { Command } from 'commander';
import { readApkg } from './import/anki.ts';
import { cardsToPack } from './import/cards.ts';
import { parseCardsCsv } from './import/csv.ts';

const program = new Command()
  .name('import-deck')
  .description(
    'Make a content pack from flashcards: Anki (.apkg) or CSV/TSV (question, answer, deck)',
  )
  .argument('<file>', 'the deck file')
  .requiredOption('-o, --out <dir>', 'folder for the new pack')
  .option('-t, --title <title>', 'pack title (default: the file name)')
  .option('-l, --language <code>', 'language code, e.g. ar or en (default: guessed)')
  .option('--typed', 'short answers become typed questions instead of multiple choice', false)
  .option('--license <license>', 'license of the deck, e.g. CC-BY-4.0')
  .option('-f, --force', 'overwrite an existing pack', false)
  .action(
    async (
      file: string,
      opts: {
        out: string;
        title?: string;
        language?: string;
        typed: boolean;
        license?: string;
        force: boolean;
      },
    ) => {
      const cwd = process.env.INIT_CWD ?? process.cwd();
      const input = resolve(cwd, file);
      const out = resolve(cwd, opts.out);
      if (existsSync(join(out, 'pack.json')) && !opts.force) {
        throw new Error(`${out} already has a pack.json (use --force to replace it)`);
      }
      const name = basename(input, extname(input));
      const cards =
        extname(input).toLowerCase() === '.apkg'
          ? readApkg(new Uint8Array(readFileSync(input)))
          : parseCardsCsv(readFileSync(input, 'utf8'), name);
      if (cards.length === 0)
        throw new Error('No cards found (need a question and an answer each)');

      const title = opts.title ?? name;
      const language = opts.language ?? (cards.some((c) => /[؀-ۿ]/.test(c.front)) ? 'ar' : 'en');
      const pack = cardsToPack(cards, {
        id: slug(title),
        title,
        language,
        typed: opts.typed,
        sourceTitle: `Imported from ${basename(input)}`,
        ...(opts.license ? { license: opts.license } : {}),
      });

      mkdirSync(out, { recursive: true });
      writeFileSync(join(out, 'pack.json'), `${JSON.stringify(pack.manifest, null, 2)}\n`);
      const target = new Pack(out);
      await target.writeFacts(pack.facts);
      await target.writeQuestions(pack.questions);

      const kinds = new Map<string, number>();
      for (const q of pack.questions) kinds.set(q.type, (kinds.get(q.type) ?? 0) + 1);
      console.log(
        `Imported ${cards.length} cards into ${pack.manifest.units.length} unit(s): ${[...kinds]
          .map(([k, n]) => `${n} ${k}`)
          .join(', ')}`,
      );
      console.log(`Pack: ${out}`);
      console.log(
        'Optional: pnpm pipeline audio -p <pack> (voice), then choose the pack in the app.',
      );
    },
  );

function slug(text: string): string {
  const s = text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  return s || `deck-${Date.now().toString(36)}`;
}

await program.parseAsync();
