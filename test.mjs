import { spawnSync } from 'node:child_process';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const main = fileURLToPath(new URL('./main.ts', import.meta.url));

function run(input) {
  const res = spawnSync(process.execPath, [main], { input, maxBuffer: 64 * 1024 * 1024 });
  assert.equal(res.status, 0, res.stderr?.toString());
  return res.stdout;
}

const cases = [
  ['', ''], // empty input
  ['\n', '\n'], // single empty line
  ['\n\n\n', '\n\n\n'], // consecutive empty lines keep structure
  ['   \n\t \n', '\n\n'], // whitespace-only lines become empty
  ['  hello   world  \n', 'hello world\n'], // trim + collapse
  ['a\t\tb\t c\n', 'a b c\n'], // tabs collapse to one space
  ['\ta\tb\t', 'a b'], // no trailing newline: none is added
  ['a  b\r\n  c\td  \r\n\r\ne', 'a b\r\nc d\r\n\r\ne'], // CRLF preserved, no trailing NL
  ['a\vb\fc\rd\n', 'a b c d\n'], // VT / FF / lone CR are whitespace
  ['  你好   世界  \n', '你好 世界\n'], // multibyte content untouched
  ['no-change\n', 'no-change\n'],
  ['   ', ''], // only whitespace, no newline
];

for (const [input, expected] of cases) {
  assert.deepEqual(run(Buffer.from(input)), Buffer.from(expected), JSON.stringify(input));
}

// Large input: ~3.6 MB in, exact expected bytes out.
const reps = 200_000;
const bigIn = Buffer.from('  aaa \t\t bbb   \r\n'.repeat(reps));
const bigExpected = Buffer.from('aaa bbb\r\n'.repeat(reps));
const t0 = Date.now();
assert.deepEqual(run(bigIn), bigExpected);
// File argument argv[2] instead of stdin.
const dir = mkdtempSync(join(tmpdir(), 'ws-'));
const file = join(dir, 'in.txt');
writeFileSync(file, '  a \t b  \r\n  c');
const fileRes = spawnSync(process.execPath, [main, file], { input: Buffer.from('ignored stdin') });
assert.equal(fileRes.status, 0, fileRes.stderr?.toString());
assert.deepEqual(fileRes.stdout, Buffer.from('a b\r\nc'));

console.log(`whitespace: ${cases.length + 2} cases passed (large ${(bigIn.length / 1e6).toFixed(1)}MB in ${Date.now() - t0}ms)`);
