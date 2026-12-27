import { readFileSync } from 'node:fs';

// Whitespace squeezer: file argv[2] (or stdin) -> stdout.
// Per line: collapse runs of internal whitespace to one space and trim
// leading/trailing whitespace, while keeping the line-break structure.
// Single in-place pass over the input Buffer (write index never passes
// the read index), so no second buffer proportional to the input is used.
const buf: Buffer = readFileSync(process.argv[2] ?? 0);

let w = 0; // write index
let pendingSpace = false; // a whitespace run followed real content on this line
let lineStarted = false; // current line has emitted non-whitespace

for (let r = 0; r < buf.length; r++) {
  const b: number = buf[r];

  if (b === 0x0a || (b === 0x0d && buf[r + 1] === 0x0a)) {
    // LF or CRLF: end of line, drop any pending (trailing) space and
    // emit the original line-break bytes unchanged.
    pendingSpace = false;
    lineStarted = false;
    buf[w++] = b;
    if (b === 0x0d) buf[w++] = buf[++r]; // consume the LF of a CRLF pair
  } else if (b === 0x20 || b === 0x09 || b === 0x0b || b === 0x0c || b === 0x0d) {
    // Space / tab / VT / FF / lone CR: remember it only if the line
    // already has content, so leading and trailing runs vanish and an
    // internal run becomes exactly one space.
    if (lineStarted) pendingSpace = true;
  } else {
    if (pendingSpace) {
      buf[w++] = 0x20;
      pendingSpace = false;
    }
    buf[w++] = b;
    lineStarted = true;
  }
}

process.stdout.write(buf.subarray(0, w));
