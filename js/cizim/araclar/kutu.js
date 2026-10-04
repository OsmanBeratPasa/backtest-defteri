"use strict";

// Dikdörtgen: iki köşeyle çizilir (sürükle-bırak ya da iki tık). Dört köşeden ve dört kenardan boyutlanır.

cizim.turEkle("kutu", {
  ad: "Dikdörtgen",
  ikon: '<rect x="3.5" y="5" width="13" height="10" rx="1" fill="none" stroke="currentColor" stroke-width="1.5"/>',
  tus: "K",
  sira: 30,
  nokta: 2,
  varsayilanStil: { renk: "#9c27b0", kalinlik: 1, cizgi: "duz", dolgu: "#9c27b0", dolguSaydamlik: 0.12 },
  stilAlanlari: [
    { alan: "renk", tip: "renk", ad: "Kenar" },
    { alan: "dolgu", tip: "dolgu", ad: "Dolgu", saydamlik: "dolguSaydamlik" },
    { alan: "kalinlik", tip: "kalinlik" }, { alan: "cizgi", tip: "cizgi" },
  ],
  // Dört köşe ve dört kenarın ortası. Köşe iki yönde, kenar tek yönde taşır.
  tutamaklar: (c) => [
    tut(c, 0, 0), tut(c, 1, 1), tut(c, 0, 1), tut(c, 1, 0),
    tut(c, 0, null), tut(c, 1, null), tut(c, null, 0), tut(c, null, 1),
  ],
  ciz(ctx, c, boyut, secili, stil) {
    const x1 = xHesapla(c.n[0].t), x2 = xHesapla(c.n[1].t), y1 = yHesapla(c.n[0].p), y2 = yHesapla(c.n[1].p);
    if ([x1, x2, y1, y2].includes(null)) return;
    ctx.fillStyle = cizimRgba(stil.dolgu, stil.dolguSaydamlik);
    ctx.fillRect(x1, y1, x2 - x1, y2 - y1);
    cizgiUygula(ctx, stil);
    ctx.strokeRect(x1, y1, x2 - x1, y2 - y1);
  },
  // Kenarın herhangi bir yerinden tutmak o kenarı taşır; içi bütün kutuyu taşır.
  isabet(c, x, y) {
    const x1 = xHesapla(c.n[0].t), x2 = xHesapla(c.n[1].t), y1 = yHesapla(c.n[0].p), y2 = yHesapla(c.n[1].p);
    if ([x1, x2, y1, y2].includes(null)) return null;
    const icinde = x >= Math.min(x1, x2) - YAKINLIK && x <= Math.max(x1, x2) + YAKINLIK &&
                   y >= Math.min(y1, y2) - YAKINLIK && y <= Math.max(y1, y2) + YAKINLIK;
    if (!icinde) return null;
    if (Math.abs(x - x1) <= YAKINLIK) return { ti: 0, pi: null };
    if (Math.abs(x - x2) <= YAKINLIK) return { ti: 1, pi: null };
    if (Math.abs(y - y1) <= YAKINLIK) return { ti: null, pi: 0 };
    if (Math.abs(y - y2) <= YAKINLIK) return { ti: null, pi: 1 };
    return "govde";
  },
});

modulHazir("kutu");
