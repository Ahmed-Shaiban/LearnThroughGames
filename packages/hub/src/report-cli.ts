// Progress report for a pack: pnpm report [--pack <dir>] [--all] [--json]
import { resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { formatReport, packReport } from './report.ts';
import { loadSettings } from './settings.ts';

const { values } = parseArgs({
  options: {
    pack: { type: 'string' },
    all: { type: 'boolean', default: false },
    json: { type: 'boolean', default: false },
  },
});

// Default: the pack the app studies (settings.json), like the app itself.
const pack = values.pack
  ? resolve(process.env.INIT_CWD ?? process.cwd(), values.pack)
  : loadSettings().packDir;
if (!pack) {
  console.error('Usage: pnpm report --pack <content pack folder> [--all] [--json]');
  process.exit(2);
}

const report = await packReport(pack);
console.log(
  values.json ? JSON.stringify(report, null, 2) : formatReport(report, { all: values.all }),
);
