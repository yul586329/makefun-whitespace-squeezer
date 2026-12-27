import { spawnSync } from 'node:child_process';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { fileURLToPath } from 'node:url';
const dir = path.dirname(fileURLToPath(import.meta.url));
let pass = 0, fail = 0;
function eq(name, input, expected) {
  const f = path.join(os.tmpdir(), 'b4-ws-' + process.pid + '-' + Math.random() + '.txt');
  fs.writeFileSync(f, input);
  const r = spawnSync(process.execPath, [path.join(dir, 'main.ts'), f], { maxBuffer: 128 * 1024 * 1024 });
  fs.unlinkSync(f);
  const exp = Buffer.isBuffer(expected) ? expected : Buffer.from(expected);
  if (r.status === 0 && r.stdout.equals(exp)) { pass++; console.log('ok', name); }
  else { fail++; console.log('FAIL', name, 'status', r.status, 'got', JSON.stringify(r.stdout.toString().slice(0, 200)), 'exp', JSON.stringify(exp.toString().slice(0, 200)), r.stderr.toString()); }
}
eq('basic collapse+trim', '  a  b\t\tc  \n\td   e\t\n', 'a b c\nd e\n');
eq('empty file', '', '');
eq('no trailing newline', '  a  b  ', 'a b');
eq('trailing newline kept', 'a  b\n', 'a b\n');
eq('blank lines preserved', 'a\n\n\nb\n', 'a\n\n\nb\n');
eq('all-whitespace lines', '   \n\t\t\na\n  \t ', '\n\n a\n'.replace(' a', 'a'));
eq('single newline', '\n', '\n');
eq('only spaces no newline', '     ', '');
eq('tabs only', '\t\t', '');
eq('unicode preserved', '  héllo   你好\t\t世界 😀  \n', 'héllo 你好 世界 😀\n');
eq('internal single spaces untouched', 'a b c\nd e f', 'a b c\nd e f');
eq('long line', 'x'.repeat(100000) + '   ' + 'y'.repeat(100000), 'x'.repeat(100000) + ' ' + 'y'.repeat(100000));
// randomized fuzz vs reference implementation
let seed = 42; const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
const alphabet = ['a', 'bb', ' ', '  ', '\t', '\t\t', 'é', '你', '\n', 'ccc'];
for (let t = 0; t < 30; t++) {
  let s = ''; const n = Math.floor(rnd() * 500);
  for (let i = 0; i < n; i++) s += alphabet[Math.floor(rnd() * alphabet.length)];
  const exp = s.split('\n').map(l => l.replace(/[ \t]+/g, ' ').replace(/^ | $/g, '')).join('\n');
  eq('fuzz' + t, s, exp);
}
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
