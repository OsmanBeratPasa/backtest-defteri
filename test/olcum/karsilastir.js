// node karsilastir.js A B : iki klasördeki aynı adlı png'leri karşılaştırır (bayt; farklıysa piksel sayar).
const fs = require("node:fs"), path = require("node:path"), zlib = require("node:zlib");
const [A, B] = process.argv.slice(2);
function png(buf) {
  let o = 8, w = 0, h = 0, ct = 0; const idat = [];
  while (o < buf.length) {
    const len = buf.readUInt32BE(o), tip = buf.toString("ascii", o + 4, o + 8), d = buf.subarray(o + 8, o + 8 + len);
    if (tip === "IHDR") { w = d.readUInt32BE(0); h = d.readUInt32BE(4); ct = d[9]; } else if (tip === "IDAT") idat.push(d);
    o += 12 + len;
  }
  const bpp = ct === 6 ? 4 : ct === 2 ? 3 : 1, ham = zlib.inflateSync(Buffer.concat(idat)), satir = w * bpp, cikti = Buffer.alloc(h * satir);
  for (let y = 0; y < h; y++) {
    const f = ham[y * (satir + 1)];
    for (let x = 0; x < satir; x++) {
      const r = ham[y * (satir + 1) + 1 + x], a = x >= bpp ? cikti[y * satir + x - bpp] : 0, b = y ? cikti[(y - 1) * satir + x] : 0, c = x >= bpp && y ? cikti[(y - 1) * satir + x - bpp] : 0;
      let v = r;
      if (f === 1) v = r + a; else if (f === 2) v = r + b; else if (f === 3) v = r + ((a + b) >> 1);
      else if (f === 4) { const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c); v = r + (pa <= pb && pa <= pc ? a : pb <= pc ? b : c); }
      cikti[y * satir + x] = v & 255;
    }
  }
  return { w, h, bpp, d: cikti };
}
let fark = 0;
for (const f of fs.readdirSync(A).filter((x) => x.endsWith(".png")).sort()) {
  const a = fs.readFileSync(path.join(A, f));
  let b;
  try { b = fs.readFileSync(path.join(B, f)); } catch { console.log(`YOK   ${f}`); fark++; continue; }
  if (a.equals(b)) { console.log(`aynı  ${f}`); continue; }
  const pa = png(a), pb = png(b);
  if (pa.w !== pb.w || pa.h !== pb.h) { console.log(`BOYUT ${f}`); fark++; continue; }
  let n = 0, x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1;
  for (let i = 0; i < pa.d.length; i += pa.bpp) {
    let e = true;
    for (let k = 0; k < pa.bpp; k++) if (pa.d[i + k] !== pb.d[i + k]) e = false;
    if (!e) { n++; const px = (i / pa.bpp) % pa.w, py = Math.floor(i / pa.bpp / pa.w); x0 = Math.min(x0, px); x1 = Math.max(x1, px); y0 = Math.min(y0, py); y1 = Math.max(y1, py); }
  }
  if (n) { fark++; console.log(`FARK  ${f}: ${n} piksel, kutu x ${x0}-${x1}, y ${y0}-${y1}`); } else console.log(`aynı* ${f} (bayt farklı, piksel aynı)`);
}
console.log(fark ? `${fark} dosya farklı` : "hepsi aynı");
process.exit(fark ? 1 : 0);
