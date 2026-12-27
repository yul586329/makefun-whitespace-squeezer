// Works in both CommonJS and ESM (.ts module type follows package.json);
// getBuiltinModule exists since Node 22.3, require is the fallback.
const fs = process.getBuiltinModule ? process.getBuiltinModule('fs') : require('fs');
const b = fs.readFileSync(process.argv[2]);
// Single in-place byte scan: output is never longer than input, so we
// compact into the same buffer (no second 50MB allocation, no UTF-8
// decode/encode round-trip; space/tab/newline are ASCII and every
// multi-byte UTF-8 byte is > 32, so it passes through untouched).
// pend = a whitespace run follows content on this line and may become
// one space; it is dropped at end-of-line (trim) and never set before
// the first content byte of a line (leading trim).
let o = 0, pend = 0, started = 0;
const len = b.length;
for (let i = 0; i < len; i++) {
  const c = b[i];
  if (c > 32) {
    if (pend) { b[o++] = 32; pend = 0; }
    b[o++] = c; started = 1;
  } else if (c === 10) {
    pend = 0; started = 0; b[o++] = 10;
  } else if (c === 32 || c === 9) {
    if (started) pend = 1;
  } else { // other control bytes: content, preserved as-is
    if (pend) { b[o++] = 32; pend = 0; }
    b[o++] = c; started = 1;
  }
}
process.stdout.write(b.subarray(0, o));
