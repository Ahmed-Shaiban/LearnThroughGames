import { Pack } from '@game-learning/content/fs';
import { buildReport, type FactStatus, type ProgressReport } from '@game-learning/core';
import { type ProgressFile, progressFile, readProgressFile } from './progress-store.ts';

/** Builds the progress report of one pack from its files and the saved progress. */
export async function packReport(
  packDir: string,
  progress?: ProgressFile,
): Promise<ProgressReport> {
  const pack = new Pack(packDir);
  const manifest = await pack.manifest();
  const saved = progress ?? readProgressFile(progressFile(manifest.id));
  return buildReport({
    lessons: manifest.units.flatMap((u) =>
      u.lessons.map((l) => ({ id: l.id, title: l.title, unitTitle: u.title })),
    ),
    facts: await pack.readFacts(),
    questions: await pack.readQuestions(),
    cards: saved.cards as Record<string, { state?: number; reps?: number; lapses?: number }>,
    ...(saved.answers ? { answers: saved.answers } : {}),
    xp: saved.xp,
  });
}

const MARK: Record<FactStatus, string> = {
  strong: '✅',
  learning: '📈',
  weak: '⚠️',
  'not-seen': '·',
};

/** A readable text version: totals, a table per lesson, then the weak facts to practise. */
export function formatReport(report: ProgressReport, options: { all?: boolean } = {}): string {
  const t = report.totals;
  const percent = t.asked ? Math.round((100 * t.right) / t.asked) : 0;
  const lines = [
    `XP ${report.xp} · ${t.asked} answers, ${percent}% right`,
    `Facts: ${t.strong} strong, ${t.learning} learning, ${t.weak} weak, ${t['not-seen']} not seen (of ${t.facts})`,
    '',
    'Lesson                                    strong  learning  weak  not seen',
  ];
  for (const lesson of report.lessons) {
    if (lesson.facts.length === 0) continue;
    const c = lesson.counts;
    const name = `${lesson.id} ${lesson.title}`.slice(0, 40).padEnd(40);
    lines.push(
      `${name}  ${pad(c.strong, 6)}  ${pad(c.learning, 8)}  ${pad(c.weak, 4)}  ${pad(c['not-seen'], 8)}`,
    );
  }

  const shown: FactStatus[] = options.all ? ['weak', 'learning', 'strong'] : ['weak'];
  for (const status of shown) {
    const facts = report.lessons.flatMap((l) => l.facts.filter((f) => f.status === status));
    lines.push('', `${MARK[status]} ${status} (${facts.length})`);
    if (facts.length === 0) lines.push('  none');
    for (const f of facts) lines.push(`  ${f.id}  ${f.right}/${f.asked}  ${f.statement}`);
  }
  return lines.join('\n');
}

const pad = (n: number, width: number) => String(n).padStart(width);
