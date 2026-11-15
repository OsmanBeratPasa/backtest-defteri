"use strict";

// Veri çözücü (veri.js). Tur 6'da hızlandırıldı (dizi baştan ayrılıyor, varint'ler döngüde açık yazılı); sonuç eski
// çözücüyle bit bit aynı olmalı. Saf hesap: tarayıcı açılmaz (t.betik).
//   - Eski çözücü (aşağıda ESKI, Tur 3'ten Tur 6'ya kadar veri.js'teki hâli) bağımsız eş olarak kullanılır.
//   - Bütün veri dosyaları (veri/*.js) iki çözücüyle de çözülür; her mumun her sayısı Object.is ile aynı.
//   - Elle kurulmuş küçük bir örnek: boşluk (bakım arası), negatif farklar, 2^32'yi aşan hacim, çok baytlı varint'ler.
//   - Bozuk dosya (bayt sayısı tutmuyor) ve bilinmeyen sürüm hata verir.
const fs = require("node:fs");
const path = require("node:path");

const ESKI = `function eskiCoz(p) {
  const b = veriBase64Bayt(p.veri);
  const F = VERI_ON_KUVVETLERI[p.fiyatOndalik], H = VERI_ON_KUVVETLERI[p.hacimOndalik];
  let j = 0;
  const oku = () => { let x = b[j++]; if (x < 128) return x; x &= 127; let c, carpan = 128;
    do { c = b[j++]; x += (c & 127) * carpan; carpan *= 128; } while (c >= 128); return x; };
  const zz = () => { const x = oku(); return x & 1 ? -(x + 1) / 2 : x / 2; };
  const n = p.adet, adim = p.adim, bosluklar = p.bosluklar;
  let bi = 0, sonrakiBosluk = bosluklar.length ? bosluklar[0][0] : -1, zaman = p.ilk, oncekiK = 0;
  const mumlar = [];
  for (let i = 0; i < n; i++) {
    if (i === sonrakiBosluk) { zaman = bosluklar[bi][1]; bi++; sonrakiBosluk = bi < bosluklar.length ? bosluklar[bi][0] : -1; }
    const k = oncekiK + zz(), a = oncekiK + zz(), y = (a > k ? a : k) + zz(), d = (a < k ? a : k) - zz(), h = oku();
    mumlar.push([zaman, a / F, y / F, d / F, k / F, h / H]);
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
      const a = eskiCoz(ham), y = veriCoz(ham);
      if (a.length !== y.length || a.length !== ham.adet) return "adet " + a.length + " / " + y.length;
      for (let i = 0; i < a.length; i++) for (let k = 0; k < 6; k++) if (!Object.is(a[i][k], y[i][k])) return "mum " + i + " alan " + k + ": " + a[i][k] + " / " + y[i][k];
      // Mumun kendi tutarlılığı: zaman artıyor, yüksek ≥ açılış/kapanış ≥ düşük, hacim ≥ 0.
      for (let i = 0; i < y.length; i++) {
        const [z, ac, yu, du, ka, h] = y[i];
        if (i && z <= y[i - 1][0]) return "zaman artmıyor: " + i;
        if (!(yu >= Math.max(ac, ka) && du <= Math.min(ac, ka) && h >= 0)) return "tutarsız mum: " + i;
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

  // 3. Hatalar
  const hata = (p) => b.calistir((p) => { try { veriCoz(p); return null; } catch (e) { return e.message; } }, p);
  t.dogru(/bozuk/.test(hata({ ...nesne, adet: 4 }) || ""), "fazla bayt: bozuk dosya hatası");
  t.dogru(/bozuk/.test(hata({ ...nesne, veri: Buffer.from(bayt.slice(0, -3)).toString("base64") }) || ""), "eksik bayt: bozuk dosya hatası");
  t.dogru(/sürüm 2/.test(hata({ ...nesne, surum: 2 }) || ""), "bilinmeyen sürüm hatası");
};
