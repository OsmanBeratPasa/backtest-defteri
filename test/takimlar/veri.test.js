"use strict";

// Veri çözücü (veri.js). Tur 6'da hızlandırıldı (dizi baştan ayrılıyor, varint'ler döngüde açık yazılı); sonuç eski
// çözücüyle bit bit aynı olmalı. Saf hesap: tarayıcı açılmaz (t.betik).
//   - Eski çözücü (aşağıda ESKI, sürüm 1 ve 2 destekli bağımsız eş) her veri dosyasıyla karşılaştırılır.
//   - Elle kurulmuş küçük örnekler (sürüm 1 ve sürüm 2): boşluk, negatif farklar, 2^32'yi aşan hacim/alıcı, çok baytlı varint.
//   - Bozuk dosya (bayt sayısı tutmuyor) ve bilinmeyen sürüm hata verir.
const fs = require("node:fs");
const path = require("node:path");
const { spawnSync } = require("node:child_process");

// Çapraz sınama (5): veri_hazirla.py'nin kodla() fonksiyonu sentetik mumlarla çağrılır; çıkan nesne veri.js ile çözülür.
// ESKI çözücü aynı yazarın kopyası olduğundan tek başına döngüsel kalırdı; yazıcı (Python) ile çözücü (JS) ayrı kodlardır.
const PY_BETIK = `
import sys, json, random
from decimal import Decimal as D
sys.path.insert(0, sys.argv[1])
import veri_hazirla as v
random.seed(3)
m = []; k = D('90000.00'); t = 1000
for i in range(3000):
    a = k
    k = max(D('0.01'), k + D(random.randint(-200000, 200000)) / 100)
    y = max(a, k) + D(random.randint(0, 5000)) / 100
    d = min(a, k) - D(random.randint(0, 5000)) / 100
    h = (D(random.randint(0, 9 * 10 ** 15)) / 10 ** 6).quantize(D('0.000001'))
    al = (h * D(random.random()).quantize(D('0.000001'))).quantize(D('0.000001'))
    m.append([t, a, y, d, k, h, al])
    t += 900 if i != 50 else 9000
n = v.kodla(m, 900)
assert v.coz(n) == [[r[0]] + r[1:] for r in m]
print(json.dumps({"n": n, "m": [[r[0]] + [str(x) for x in r[1:]] for r in m]}))
`;

function pythonCalistir(kok) {
  for (const [exe, on] of [["py", ["-3"]], ["python3", []], ["python", []]]) {
    const r = spawnSync(exe, [...on, "-I", "-c", PY_BETIK, kok], { encoding: "utf8", maxBuffer: 1 << 26, timeout: 60000 });
    if (!r.error && r.status === 0) return JSON.parse(r.stdout);
    if (!r.error && r.status !== 0 && !/not found|bulunamad|No installed Python/i.test(r.stderr || "")) throw new Error(`${exe}: ${r.stderr}`);
  }
  return null;
}

const ESKI = `function eskiCoz(p) {
  const b = veriBase64Bayt(p.veri);
  const F = VERI_ON_KUVVETLERI[p.fiyatOndalik], H = VERI_ON_KUVVETLERI[p.hacimOndalik];
  let j = 0;
  const oku = () => { let x = b[j++]; if (x < 128) return x; x &= 127; let c, carpan = 128;
    do { c = b[j++]; x += (c & 127) * carpan; carpan *= 128; } while (c >= 128); return x; };
  const zz = () => { const x = oku(); return x & 1 ? -(x + 1) / 2 : x / 2; };
  const n = p.adet, adim = p.adim, bosluklar = p.bosluklar, s2 = p.surum === 2;
  let bi = 0, sonrakiBosluk = bosluklar.length ? bosluklar[0][0] : -1, zaman = p.ilk, oncekiK = 0;
  const mumlar = [];
  for (let i = 0; i < n; i++) {
    if (i === sonrakiBosluk) { zaman = bosluklar[bi][1]; bi++; sonrakiBosluk = bi < bosluklar.length ? bosluklar[bi][0] : -1; }
    const k = oncekiK + zz(), a = oncekiK + zz(), y = (a > k ? a : k) + zz(), d = (a < k ? a : k) - zz(), h = oku();
    mumlar.push(s2 ? [zaman, a / F, y / F, d / F, k / F, h / H, oku() / H] : [zaman, a / F, y / F, d / F, k / F, h / H]);
    zaman += adim; oncekiK = k;
  }
  if (j !== b.length) throw new Error("bozuk");
  return mumlar;
}`;

// Varint + zigzag yazıcı (veri_hazirla.py'nin yaptığının küçük eşi), elle örnek kurmak için.
function varint(x, cikti) {
  while (x >= 128) { cikti.push((x % 128) + 128); x = Math.floor(x / 128); }
  cikti.push(x);
}
const zigzag = (x) => (x >= 0 ? 2 * x : -2 * x - 1);

module.exports = async (t) => {
  const b = t.betik("veri.js");
  b.ata("atob", atob); // tarayıcısız kapsamda yok; Uint8Array.fromBase64 de yok, veri.js atob yolunu kullanır
  b.calistir(`${ESKI}; globalThis.eskiCoz = eskiCoz;
    globalThis.ham = null;
    globalThis.yakala = (p) => { ham = p; return []; };
    globalThis.karsilastir = () => {
      const a = eskiCoz(ham), y = veriCoz(ham), alan = ham.surum === 2 ? 7 : 6;
      if (a.length !== y.length || a.length !== ham.adet) return "adet " + a.length + " / " + y.length;
      for (let i = 0; i < a.length; i++) {
        if (y[i].length !== alan) return "alan sayısı " + y[i].length;
        for (let k = 0; k < alan; k++) if (!Object.is(a[i][k], y[i][k])) return "mum " + i + " alan " + k + ": " + a[i][k] + " / " + y[i][k];
      }
      // Mumun kendi tutarlılığı: zaman artıyor, yüksek ≥ açılış/kapanış ≥ düşük, hacim ≥ 0.
      for (let i = 0; i < y.length; i++) {
        const [z, ac, yu, du, ka, h, al] = y[i];
        if (i && z <= y[i - 1][0]) return "zaman artmıyor: " + i;
        if (!(yu >= Math.max(ac, ka) && du <= Math.min(ac, ka) && h >= 0)) return "tutarsız mum: " + i;
        if (alan === 7 && !(al >= 0 && al <= h + 1e-9)) return "tutarsız alıcı hacmi: " + i;
      }
      return "aynı";
    };`);

  // 1. Bütün veri dosyaları
  const dosyalar = fs.readdirSync(path.join(t.kok, "veri")).filter((d) => /^[A-Z]+_(15m|1h|4h|1D)\.js$/.test(d)).sort();
  t.dogru(dosyalar.includes("BTCUSDT_4h.js") && dosyalar.includes("BTCUSDT_15m.js"), "veri dosyaları var (BTCUSDT 4h ve 15m)");
  for (const d of dosyalar) {
    // Dosya veriCoz'u adıyla çağırır; çağrı yakalanır, ham nesne iki çözücüye ayrı ayrı verilir.
    b.calistir("globalThis.__veriCoz = veriCoz; veriCoz = yakala; window.VERI = {};");
    b.calistir(fs.readFileSync(path.join(t.kok, "veri", d), "utf8"));
    b.calistir("veriCoz = __veriCoz;");
    t.esit(b.calistir("karsilastir()"), "aynı", `${d}: yeni çözücü eskisiyle bit bit aynı (${b.calistir("ham.adet")} mum)`);
  }

  // 2. Elle örnek: 5 mum, 2. mumdan sonra boşluk; fiyat 2 ondalık, hacim 3 ondalık.
  const MUMLAR = [
    [1000, 100.25, 101.5, 99.75, 100.5, 12.345],
    [1060, 100.5, 100.5, 98.01, 98.02, 0],
    [9000, 97.99, 120, 97.5, 119.99, 5000000.001],     // boşluk sonrası; 2^32'yi aşan hacim tam sayısı (5e9+1)
    [9060, 119.99, 119.99, 1.01, 1.02, 0.001],          // büyük düşüş: çok baytlı varint
    [9120, 2.5, 3, 2, 2.75, 1.5],                       // boşluklu açılış (açılış ≠ önceki kapanış)
  ];
  const bayt = [];
  let onceki = 0;
  for (const [, a, y, d, k, h] of MUMLAR) {
    const [A, Y, D, K, Hc] = [a, y, d, k].map((v) => Math.round(v * 100)).concat(Math.round(h * 1000));
    varint(zigzag(K - onceki), bayt);
    varint(zigzag(A - onceki), bayt);
    varint(zigzag(Y - Math.max(A, K)), bayt);
    varint(zigzag(Math.min(A, K) - D), bayt);
    varint(Hc, bayt);
    onceki = K;
  }
  const nesne = { surum: 1, adet: 5, ilk: 1000, adim: 60, bosluklar: [[2, 9000]], fiyatOndalik: 2, hacimOndalik: 3,
    veri: Buffer.from(bayt).toString("base64") };
  t.esit(b.calistir((p) => veriCoz(p), nesne), MUMLAR, "elle örnek: zaman, boşluk, negatif fark, büyük hacim");
  t.esit(b.calistir((p) => JSON.stringify(eskiCoz(p)) === JSON.stringify(veriCoz(p)), nesne), true, "elle örnek: eski çözücüyle aynı");

  // 3. Elle örnek (sürüm 2): 5 mum, 2. mumdan sonra boşluk, alıcı hacmi dahil.
  const MUMLAR_V2 = [
    [1000, 100.25, 101.5, 99.75, 100.5, 12.345, 7.125],
    [1060, 100.5, 100.5, 98.01, 98.02, 10, 0],
    [9000, 97.99, 120, 97.5, 119.99, 5000000.001, 4500000.001], // 2^32'yi aşan hacim ve alıcı hacmi
    [9060, 119.99, 119.99, 1.01, 1.02, 0.001, 0.001],
    [9120, 2.5, 3, 2, 2.75, 1.5, 0.75],
  ];
  const bayt2 = [];
  onceki = 0;
  for (const [, a, y, d, k, h, al] of MUMLAR_V2) {
    const [A, Y, D, K, Hc, Al] = [a, y, d, k].map((v) => Math.round(v * 100)).concat(Math.round(h * 1000), Math.round(al * 1000));
    varint(zigzag(K - onceki), bayt2);
    varint(zigzag(A - onceki), bayt2);
    varint(zigzag(Y - Math.max(A, K)), bayt2);
    varint(zigzag(Math.min(A, K) - D), bayt2);
    varint(Hc, bayt2);
    varint(Al, bayt2);
    onceki = K;
  }
  const nesne2 = { surum: 2, adet: 5, ilk: 1000, adim: 60, bosluklar: [[2, 9000]], fiyatOndalik: 2, hacimOndalik: 3,
    veri: Buffer.from(bayt2).toString("base64") };
  t.esit(b.calistir((p) => veriCoz(p), nesne2), MUMLAR_V2, "sürüm 2 elle örnek: 7 alanlı mumlar, boşluk, büyük alıcı hacmi");
  t.esit(b.calistir((p) => JSON.stringify(eskiCoz(p)) === JSON.stringify(veriCoz(p)), nesne2), true, "sürüm 2 elle örnek: bağımsız çözücüyle aynı");

  // 3b. Python yazıcı → JS çözücü (çapraz): 3000 mum, boşluk, 2^32'yi aşan hacim, alıcı hacmi.
  const py = pythonCalistir(t.kok);
  if (!py) console.log("    (atlandı: Python bulunamadı; veri_hazirla.py → veri.js çapraz sınaması çalışmadı)");
  else {
    const cozulen = b.calistir((p) => veriCoz(p), py.n);
    let fark = null;
    if (cozulen.length !== py.m.length) fark = `adet ${cozulen.length} / ${py.m.length}`;
    for (let i = 0; !fark && i < py.m.length; i++) {
      if (cozulen[i].length !== 7) { fark = `alan sayısı ${cozulen[i].length}`; break; }
      for (let j = 0; j < 7; j++) {
        const beklenen = j ? Number(py.m[i][j]) : py.m[i][j];
        if (!Object.is(cozulen[i][j], beklenen)) { fark = `mum ${i} alan ${j}: ${py.m[i][j]} / ${cozulen[i][j]}`; break; }
      }
    }
    t.esit(fark, null, `Python kodla() → JS veriCoz: ${py.m.length} mum, 7 alan, değerler birebir`);
    t.dogru(py.n.bosluklar.length === 1 && py.m.some((m) => Number(m[5]) > 2 ** 32), "çapraz örnekte boşluk ve 2^32'yi aşan hacim var");
  }

  // 4. Hatalar
  const hata = (p) => b.calistir((p) => { try { veriCoz(p); return null; } catch (e) { return e.message; } }, p);
  t.dogru(/bozuk/.test(hata({ ...nesne, adet: 4 }) || ""), "sürüm 1 fazla bayt: bozuk dosya hatası");
  t.dogru(/bozuk/.test(hata({ ...nesne, veri: Buffer.from(bayt.slice(0, -3)).toString("base64") }) || ""), "sürüm 1 eksik bayt: bozuk dosya hatası");
  t.dogru(/bozuk/.test(hata({ ...nesne2, adet: 4 }) || ""), "sürüm 2 fazla bayt: bozuk dosya hatası");
  t.dogru(/bozuk/.test(hata({ ...nesne2, veri: Buffer.from(bayt2.slice(0, -1)).toString("base64") }) || ""), "sürüm 2 eksik bayt: bozuk dosya hatası");
  t.dogru(/sürüm 3/.test(hata({ ...nesne2, surum: 3 }) || ""), "bilinmeyen sürüm hatası");
};
