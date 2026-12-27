// Benchmark: 50 MiB synthetic inputs, several profiles, best of 3.
// Every variant is verified byte-for-byte against the reference first.
function gen(profile, target = 50 * 1024 * 1024) {
  const parts = [];
  let n = 0, i = 0;
  while (n < target) {
    let line;
    if (profile === 'typical') line = `  the  quick\t brown fox ${i} jumps   over\tthe lazy dog and runs far away  `;
    else if (profile === 'dense') line = ` a  b\t\tc   d e\t f  g   h i  j\tk l   m n  o\tp q  r   s t  `;
    else if (profile === 'long') line = 'x'.repeat(500) + '  ' + 'word '.repeat(100) + '\t' + 'y'.repeat(500);
    else if (profile === 'clean') line = `the quick brown fox ${i} jumps over the lazy dog and runs far away home`;
    else line = `  héllo   wörld\t你好   世界 ${i}  テスト\tデータ  `;
    parts.push(line); n += Buffer.byteLength(line) + 1; i++;
  }
  return Buffer.from(parts.join('\n'));
}
const reference = b => b.toString('utf8').split('\n')
  .map(l => l.replace(/[ \t]+/g, ' ').replace(/^ | $/g, '')).join('\n');

function scanInPlace(b) { // b is mutated; caller supplies a fresh copy
  let o = 0, pend = 0, started = 0;
  const len = b.length;
  for (let i = 0; i < len; i++) {
    const c = b[i];
    if (c > 32) { if (pend) { b[o++] = 32; pend = 0; } b[o++] = c; started = 1; }
    else if (c === 10) { pend = 0; started = 0; b[o++] = 10; }
    else if (c === 32 || c === 9) { if (started) pend = 1; }
    else { if (pend) { b[o++] = 32; pend = 0; } b[o++] = c; started = 1; }
  }
  return b.subarray(0, o);
}
const variants = {
  splitMap: b => reference(b),
  splitTrim: b => b.toString('utf8').split('\n').map(l => l.replace(/[ \t]+/g, ' ').trim()).join('\n'),
  collapseSplitTrim: b => b.toString('utf8').replace(/[ \t]+/g, ' ').split('\n').map(l => l.trim()).join('\n'),
  regex2_utf8: b => b.toString('utf8').replace(/[ \t]+/g, ' ').replace(/^ | $/gm, ''),
  regex2_latin1: b => Buffer.from(b.toString('latin1').replace(/[ \t]+/g, ' ').replace(/^ | $/gm, ''), 'latin1'),
  regexNL_latin1: b => Buffer.from(b.toString('latin1').replace(/[ \t]+/g, ' ').replace(/ ?\n ?/g, '\n').replace(/^ | $/g, ''), 'latin1'),
  regex1cb_latin1: b => Buffer.from(b.toString('latin1').replace(/(^|\n)[ \t]+|([ \t]+)(?=\n|$)|[ \t]+/g,
    (m, g1, g2) => g1 !== undefined ? g1 : g2 ? '' : ' '), 'latin1'),
  bufScanAlloc: b => {
    const out = Buffer.allocUnsafe(b.length);
    let o = 0, pend = 0, started = 0;
    for (let i = 0; i < b.length; i++) {
      const c = b[i];
      if (c > 32) { if (pend) { out[o++] = 32; pend = 0; } out[o++] = c; started = 1; }
      else if (c === 10) { pend = 0; started = 0; out[o++] = 10; }
      else if (c === 32 || c === 9) { if (started) pend = 1; }
      else { if (pend) { out[o++] = 32; pend = 0; } out[o++] = c; started = 1; }
    }
    return out.subarray(0, o);
  },
  bufScanInPlace: null, // special: needs fresh copies, prepared outside timing
};

for (const profile of ['typical', 'dense', 'long', 'clean', 'unicode']) {
  const data = gen(profile);
  const expected = Buffer.from(reference(data));
  console.log(`\n${profile} ${(data.length / 1048576).toFixed(1)} MiB`);
  for (const [name, fn] of Object.entries(variants)) {
    let best = Infinity, ok;
    if (name === 'bufScanInPlace') {
      const copies = [Buffer.from(data), Buffer.from(data), Buffer.from(data), Buffer.from(data)];
      ok = scanInPlace(copies[0]).equals(expected);
      for (let r = 1; r < 4; r++) {
        const t = performance.now(); scanInPlace(copies[r]); best = Math.min(best, performance.now() - t);
      }
    } else {
      const out = fn(data);
      ok = (Buffer.isBuffer(out) ? out : Buffer.from(out)).equals(expected);
      for (let r = 0; r < 3; r++) {
        const t = performance.now(); fn(data); best = Math.min(best, performance.now() - t);
      }
    }
    console.log(name.padEnd(16), ok ? 'OK ' : 'BAD', best.toFixed(1) + 'ms');
  }
}
