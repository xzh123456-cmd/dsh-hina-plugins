// Slow the loop down by rewriting the APNG frame delays (fcTL delay_num/delay_den),
// which keeps the 8 fps sampling and the exact same pixels: 1/8 s per frame -> 1/4 s.
const fs = require("fs");
const file = "lib/assets/hina-loop.png";
const buf = fs.readFileSync(file);
const NUM = 1;
const DEN = 4;
let off = 8;
let patched = 0;
while (off < buf.length) {
  const len = buf.readUInt32BE(off);
  const type = buf.toString("ascii", off + 4, off + 8);
  if (type === "fcTL") {
    buf.writeUInt16BE(NUM, off + 28);
    buf.writeUInt16BE(DEN, off + 30);
    patched += 1;
  }
  off += 12 + len;
}
fs.writeFileSync(file, buf);
console.log(`patched ${patched} frame delays to ${NUM}/${DEN}s -> ${(patched * NUM / DEN).toFixed(0)}s loop, ${buf.length} bytes`);
