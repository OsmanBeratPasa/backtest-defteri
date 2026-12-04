"use strict";

// Tur 36: killzone kutu + pivot tasarımı (js/gosterge/killzone.js). Kutu = killzone'un yüksek/düşüğü; pivot alındığı ilk
// mumda biter (kaba kuvvetle karşılaştırılır), geleceğe bakmaz; pivot kapalıyken ekran soluna geri gidilmez.
const { ac, veriBekle, DEPO } = require("./_yardimci");

module.exports = async (t) => {
  const s = await ac(t, { [DEPO.konum]: { parite: "BTCUSDT", zd: "15m", replay: false } });
  await veriBekle(s, "BTCUSDT", "15m");
  await s.calistir(() => { gosterge.acKapat("killzone", true); diziyiGoster(durum.i - 400, durum.i); });
  await s.kare(4);

  const k = await s.calistir(() => {
    const m = durum.mumlar, z = kzAraliklar();
    // Kaba kuvvet: her killzone'un yüksek/düşüğü ve pivotunun alındığı ilk mum.
    const dogru = z.every((a) => {
      let H = -Infinity, L = Infinity;
      for (let j = a.ja; j <= a.jb; j++) { H = Math.max(H, m[j][2]); L = Math.min(L, m[j][3]); }
      let yb = -1, db = -1;
      for (let j = a.jb + 1; j <= durum.i; j++) { if (yb < 0 && m[j][2] >= H) yb = j; if (db < 0 && m[j][3] <= L) db = j; }
      return a.yuksek === H && a.dusuk === L && a.yBit === yb && a.dBit === db;
    });
    const bas = Math.max(0, Math.floor(gorunenDizi().from));
    return { sayi: z.length, dogru, alinan: z.filter((a) => a.yBit >= 0 || a.dBit >= 0).length,
      solda: z.filter((a) => a.jb < bas).length, gelecek: z.filter((a) => a.jb > durum.i || a.yBit > durum.i || a.dBit > durum.i).length };
  });
  t.dogru(k.sayi >= 8, `killzone'lar bulundu (${k.sayi})`);
  t.dogru(k.dogru, "kutu yüksek/düşüğü ve pivotun alındığı mum kaba kuvvetle aynı");
  t.dogru(k.alinan > 0, `alınan pivot var (${k.alinan})`);
  t.esit(k.gelecek, 0, "geleceğe bakılmıyor");
  await s.ekranGoruntusu(t.cikti("killzone-15m.png"));

  // Replay'de geriye gidince alınma anı da geri çekilir: durum.i'den sonraki mumlar pivotu bitiremez.
  const geri = await s.calistir(() => {
    const eski = durum.i;
    durum.i = eski - 60;
    const z = kzAraliklar();
    const ok = z.every((a) => a.jb <= durum.i && a.yBit <= durum.i && a.dBit <= durum.i);
    durum.i = eski;
    return ok;
  });
  t.dogru(geri, "geri sarınca pivot ve kutu açılmış mumlarla sınırlı");

  // Pivot kapalı: ekranın solundaki killzone tutulmaz, alınma aranmaz.
  await s.calistir(() => kzAyarYaz({ seviye: false }));
  const kapali = await s.calistir(() => {
    const bas = Math.max(0, Math.floor(gorunenDizi().from)), z = kzAraliklar();
    return { solda: z.filter((a) => a.jb < bas).length, bit: z.filter((a) => a.yBit !== -1 || a.dBit !== -1).length };
  });
  t.esit(kapali, { solda: 0, bit: 0 }, "pivot kapalıyken yalnız ekrandaki kutular");
  await s.calistir(() => kzAyarYaz({ seviye: true }));
  await s.kare(2);

  t.esit(s.hatalar.length, 0, `sayfa hatası yok ${JSON.stringify(s.hatalar.slice(0, 3))}`);
};
