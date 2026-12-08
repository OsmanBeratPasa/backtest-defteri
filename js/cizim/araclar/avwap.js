"use strict";

// Çapalı VWAP: tıklanan mumdan (çapa) başlayan VWAP: Σ(tipik × hacim) / Σ hacim, tipik = (y + d + k) / 3.
// Oturum VWAP'ından farkı sıfırlanmaması: "şu dipten/kırılımdan beri alanların ortalama maliyeti".
// Yalnızca açılmış mumlar kullanılır; çapa henüz açılmamış bir mumdaysa çizgi hiç çizilmez.
// Çapa zamana bağlı (c.n[0].t); zaman dilimi değişince o anı içeren mumdan yeniden hesaplanır.

// Her yeni mumda baştan hesaplamamak için birikim saklanır. Çapa, parite, zaman dilimi değişirse
// ya da replay geriye alınırsa (son > durum.i) baştan kurulur.
const avwapBellek = new Map();
function avwapDegerleri(c) {
  const m = durum.mumlar;
  const bas = Math.max(0, Math.floor(zamandanDizi(c.n[0].t) + 1e-9));
  if (bas > durum.i) return null;
  const anahtar = `${durum.parite}|${durum.zd}|${bas}`;
  let o = avwapBellek.get(c.id);
  if (!o || o.anahtar !== anahtar || o.son > durum.i) {
    o = { anahtar, bas, son: bas - 1, pv: 0, v: 0, degerler: [] };
    avwapBellek.set(c.id, o);
  }
  for (let j = o.son + 1; j <= durum.i; j++) {
    const tipik = (m[j][2] + m[j][3] + m[j][4]) / 3;
    o.pv += tipik * m[j][5];
    o.v += m[j][5];
    o.degerler.push(o.v > 0 ? o.pv / o.v : tipik);
  }
  o.son = durum.i;
  return o;
}

cizim.turEkle("avwap", {
  ad: "Çapalı VWAP",
  ikon: '<path d="M3 15c3-1 4-6 7-6s4 3 7 1" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M3 12v5M1.5 17h3" stroke="currentColor" stroke-width="1.4"/>',
  tus: "A",
  kategori: "olcum", bolum: "Hacim", sira: 50,
  ipucuEk: "Başlangıç mumuna tıkla",
  nokta: 1,
  varsayilanStil: { renk: "var(--m-gosterge-3)", kalinlik: 2, cizgi: "duz" },
  stilAlanlari: [
    { alan: "renk", tip: "renk", ad: "Çizgi" },
    { alan: "kalinlik", tip: "kalinlik" }, { alan: "cizgi", tip: "cizgi" },
  ],
  // Tek tutamak: çapa mumunda. Yalnızca zamanı taşır (fiyat hesaptan gelir).
  tutamaklar(c) {
    const o = avwapDegerleri(c);
    return o ? [{ ti: 0, pi: null, t: durum.mumlar[o.bas][0], p: o.degerler[0] }] : [];
  },
  // Değerler bütün diziden (çapadan son açık muma) hesaplanır, ama çizgi yalnızca grafikteki mumların
  // üstüne (pencerenin içine) ve ekranda görünen kısma çizilir.
  ciz(ctx, c, boyut, secili, stil) {
    const o = avwapDegerleri(c);
    const r = gorunenDizi();
    if (!o || !r) return;
    const bas = Math.max(o.bas, durum.ofset, Math.floor(r.from) - 1);
    const bit = Math.min(o.son, durum.bitis, Math.ceil(r.to) + 1);
    cizgiUygula(ctx, stil, secili ? 0.5 : 0); // seçiliyken yarım piksel kalın
    ctx.lineJoin = "round"; // kalın çizgide köşeler sivrilmesin
    ctx.beginPath();
    let ilk = true;
    for (let j = bas; j <= bit; j++) {
      const x = diziX(j), y = yHesapla(o.degerler[j - o.bas]);
      if (x == null || y == null) continue;
      if (ilk) { ctx.moveTo(x, y); ilk = false; } else ctx.lineTo(x, y);
    }
    ctx.stroke();
    ctx.setLineDash([]);
    // Çapada küçük bir işaret ve ad (çapa pencerenin içindeyse)
    const xa = o.bas >= durum.ofset && o.bas <= durum.bitis ? diziX(o.bas) : null, ya = yHesapla(o.degerler[0]);
    if (xa != null && ya != null) {
      ctx.fillStyle = stil.renk;
      ctx.beginPath(); ctx.arc(xa, ya, 3, 0, Math.PI * 2); ctx.fill();
      ctx.font = "11px system-ui, sans-serif"; ctx.textBaseline = "bottom";
      ctx.fillText("AVWAP", xa + 6, ya - 4);
    }
  },
  isabet(c, x, y) {
    const o = avwapDegerleri(c);
    const jx = xtenDizi(x);
    if (!o || jx == null) return null;
    const j = Math.round(jx);
    if (j < Math.max(o.bas, durum.ofset) || j > Math.min(o.son, durum.bitis)) return null;
    const yy = yHesapla(o.degerler[j - o.bas]);
    return yy != null && Math.abs(y - yy) <= YAKINLIK ? "govde" : null;
  },
  silinince: (c) => avwapBellek.delete(c.id),
  eksen(c) {
    const o = avwapDegerleri(c);
    return o ? { p: o.degerler[o.degerler.length - 1], renk: cizimStili(c).renk } : null;
  },
});

modulHazir("avwap");
