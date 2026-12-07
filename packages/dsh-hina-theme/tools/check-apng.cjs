// Validate every PNG chunk CRC and report APNG frame delays.
const fs = require("fs");
const zlib = require("zlib");
const file = "lib/assets/hina-loop.png";
const buf = fs.readFileSync(file);
let off = 8, bad = 0, frames = 0, delays = [], plays = null, w = 0, h = 0;
const table = (() => { const t = new Int32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c; } return t; })();
const crc32 = (b) => { let c = 0xffffffff; for (let i = 0; i < b.length; i++) c = table[(c ^ b[i]) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
while (off < buf.length) {
  const len = buf.readUInt32BE(off);
  const type = buf.toString("ascii", off + 4, off + 8);
  const data = buf.subarray(off + 8, off + 8 + len);
  const crc = buf.readUInt32BE(off + 8 + len);
  if (crc32(Buffer.concat([Buffer.from(type, "ascii"), data])) !== crc) bad += 1;
  if (type === "IHDR") { w = data.readUInt32BE(0); h = data.readUInt32BE(4); }
  if (type === "acTL") { frames = data.readUInt32BE(0); plays = data.readUInt32BE(4); }
  if (type === "fcTL") delays.push([data.readUInt16BE(20), data.readUInt16BE(22)]);
  off += 12 + len;
}
const total = delays.reduce((s, [n, d]) => s + n / d, 0);
console.log(JSON.stringify({ size: `${w}x${h}`, frames, plays, badCrcChunks: bad, firstDelays: delays.slice(0, 3), seconds: Number(total.toFixed(2)), bytes: buf.length }));
