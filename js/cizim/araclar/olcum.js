"use strict";

// Ölçüm aracı: iki nokta arasındaki fiyat farkı, yüzde değişim, seçili zaman dilimindeki mum sayısı ve süre.
// Fiyat yükseliyorsa --m-kazanc, düşüyorsa --m-zarar rengiyle hafif dolgulu bir dikdörtgen, yön okları ve ortada
// bilgi kutusu çizer. Zaman dilimi değişince mum sayısı yeniden hesaplanır; gelecekteki mumlara hiç bakılmaz.

const OLCUM_YAZI_ANA = `600 11px ${YAZI_TIPI}`;
const OLCUM_YAZI_ALT = `11px ${YAZI_TIPI}`;
const OLCUM_YUZDE_BICIMI = new Intl.NumberFormat("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const OLCUM_TAM_BICIMI = new Intl.NumberFormat("tr-TR", { maximumFractionDigits: 0 });
const OLCUM_VARSAYILAN_STIL = { kazanc: "var(--m-kazanc)", zarar: "var(--m-zarar)", dolguSaydamlik: 0.14 };

// Dar ölçümlerde etiket kutusunun üstünden de seçilip sürüklenebilmesi için son kutu konumu tutulur.
const olcumEtiketYeri = new Map(); // id → { x, y, w, h }

// ─── Saf hesaplar ────────────────────────────────────────────────────────────
function olcumFiyatFarki(p1, p2) {
  return Number.isFinite(p1) && Number.isFinite(p2) ? p2 - p1 : 0;
}

function olcumYuzde(p1, p2) {
  if (!Number.isFinite(p1) || !Number.isFinite(p2) || p1 === 0) return 0;
  return ((p2 - p1) / p1) * 100;
}

// Mum sayısı = iki zamanın dizi indeksleri arasındaki fark (diziBul: zaman → kesirli dizi indeksi). Veride boşluk
// varsa (ör. 24.03.2023 12:30–14:00 UTC) zaman farkı ÷ süre fazla sayardı; indeks farkı yalnızca gerçek mumları
// sayar. diziBul verilmezse (ya da sonlu sonuç vermezse) zaman farkı ÷ zaman diliminin süresi.
function olcumMumSayisi(t1, t2, zdSuresi, diziBul) {
  if (!Number.isFinite(t1) || !Number.isFinite(t2)) return 0;
  if (typeof diziBul === "function") {
    const j1 = diziBul(t1), j2 = diziBul(t2);
    if (Number.isFinite(j1) && Number.isFinite(j2)) return Math.round(Math.abs(j2 - j1));
  }
  const sure = typeof zdSuresi === "string" ? ZD[zdSuresi] : zdSuresi;
  if (!Number.isFinite(sure) || sure <= 0) return 0;
  return Math.round(Math.abs(t2 - t1) / sure);
}

// Grafikteki zaman → dizi indeksi (js/cizim/cekirdek.js zamandanDizi). Replay'de açılmış son mumdan (durum.i)
// sonraki zamanlar gelecekteki mumların zaman damgalarına bakılmadan süreyle ileri sayılır: oradaki veri
// boşlukları ölçüme sızmaz.
function olcumDizi(t) {
  const m = durum.mumlar, i = durum.i;
  if (Number.isInteger(i) && i >= 0 && i < m.length && t > m[i][0]) return i + (t - m[i][0]) / ZD[durum.zd];
  return zamandanDizi(t);
}
// Sayfada (mumlar yüklüyken) olcumDizi, tarayıcısız saf hesapta yok (zaman farkı ÷ süre).
const olcumVarsayilanDizi = () =>
  typeof zamandanDizi === "function" && typeof durum === "object" && durum?.mumlar?.length ? olcumDizi : null;

function olcumSureMetni(saniye) {
  if (!Number.isFinite(saniye)) return "0dk";
  const toplamDk = Math.round(Math.abs(saniye) / 60);
  if (toplamDk === 0) return "0dk";
  const gun = Math.floor(toplamDk / 1440);
  const saat = Math.floor((toplamDk % 1440) / 60);
  const dk = toplamDk % 60;
  const parcalar = [];
  if (gun > 0) parcalar.push(`${gun}g`);
  if (saat > 0) parcalar.push(`${saat}sa`);
  if (dk > 0) parcalar.push(`${dk}dk`);
  return parcalar.join(" ");
}

function olcumFarkMetni(fark) {
  const sifir = fiyatBicimle(0);
  if (!Number.isFinite(fark)) return sifir;
  const bicimli = fiyatBicimle(Math.abs(fark));
  if (bicimli === sifir) return sifir;
  return (fark > 0 ? "+" : "\u2212") + bicimli;
}

function olcumYuzdeMetni(yuzde) {
  const sifir = OLCUM_YUZDE_BICIMI.format(0);
  if (!Number.isFinite(yuzde)) return "%" + sifir;
  const bicimli = OLCUM_YUZDE_BICIMI.format(Math.abs(yuzde));
  if (bicimli === sifir) return "%" + sifir;
  return (yuzde > 0 ? "+%" : "\u2212%") + bicimli;
}

function olcumHesapla(n0, n1, zdSuresi, diziBul = olcumVarsayilanDizi()) {
  const fark = olcumFiyatFarki(n0?.p, n1?.p);
  const yuzde = olcumYuzde(n0?.p, n1?.p);
  const mum = olcumMumSayisi(n0?.t, n1?.t, zdSuresi, diziBul);
  const sureSn = Number.isFinite(n0?.t) && Number.isFinite(n1?.t) ? Math.abs(n1.t - n0.t) : 0;
  const sure = olcumSureMetni(sureSn);
  const yukselis = fark >= 0;
  const farkMetni = olcumFarkMetni(fark);
  const yuzdeMetni = olcumYuzdeMetni(yuzde);
  const satir1 = `${farkMetni} (${yuzdeMetni})`;
  const satir2 = `${OLCUM_TAM_BICIMI.format(mum)} mum · ${sure}`;
  return { fark, yuzde, mum, sureSn, sure, yukselis, farkMetni, yuzdeMetni, satir1, satir2 };
}

// ─── Çizim yardımcısı ────────────────────────────────────────────────────────
function olcumOkCiz(ctx, ax, ay, bx, by, renk) {
  const dx = bx - ax, dy = by - ay;
  const boy = Math.hypot(dx, dy);
  if (boy < 14) return;
  const ux = dx / boy, uy = dy / boy;
  const bas = 6;
  ctx.save();
  ctx.strokeStyle = renk;
  ctx.lineWidth = 1.25;
  ctx.setLineDash([]);
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.beginPath();
  ctx.moveTo(ax, ay);
  ctx.lineTo(bx, by);
  ctx.moveTo(bx - ux * bas - uy * 3.5, by - uy * bas + ux * 3.5);
  ctx.lineTo(bx, by);
  ctx.lineTo(bx - ux * bas + uy * 3.5, by - uy * bas - ux * 3.5);
  ctx.stroke();
  ctx.restore();
}

// ─── Tür kaydı ───────────────────────────────────────────────────────────────
cizim.turEkle("olcum", {
  ad: "Ölçüm",
  ikon: '<path d="M4.5 15.5l11-11M11.5 4.5h4v4M8.5 15.5h-4v-4M8.5 8.5l1.5 1.5M10.5 6.5l1.5 1.5M6.5 10.5l1.5 1.5" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/>',
  tus: "M",
  kategori: "olcum", bolum: "Ölçüm", sira: 80,
  grup: "cizim",
  ipucuEk: "İki nokta arası fiyat farkı, yüzde, mum ve süre",
  nokta: 2,
  varsayilanStil: OLCUM_VARSAYILAN_STIL,
  tutamaklar: (c) => [tut(c, 0, 0), tut(c, 1, 1)],
  ciz(ctx, c, boyut, secili, stil) {
    const x1 = xHesapla(c.n[0].t), x2 = xHesapla(c.n[1].t);
    const y1 = yHesapla(c.n[0].p), y2 = yHesapla(c.n[1].p);
    if ([x1, x2, y1, y2].includes(null)) { olcumEtiketYeri.delete(c.id); return; }

    const sol = Math.min(x1, x2), sag = Math.max(x1, x2);
    const ust = Math.min(y1, y2), alt = Math.max(y1, y2);
    if (sag < 0 || sol > boyut.width || alt < 0 || ust > boyut.height) {
      olcumEtiketYeri.delete(c.id);
      return;
    }

    const o = olcumHesapla(c.n[0], c.n[1], ZD[durum.zd]);
    const anaRenk = o.yukselis ? stil.kazanc : stil.zarar;
    const kal = secili ? 1.5 : 1;
    const xSol = cizimKeskinX(sol, kal), xSag = cizimKeskinX(sag, kal);
    const yUst = cizimKeskinY(ust, kal), yAlt = cizimKeskinY(alt, kal);
    const opaklik = Number.isFinite(Number(stil.dolguSaydamlik)) ? Number(stil.dolguSaydamlik) : OLCUM_VARSAYILAN_STIL.dolguSaydamlik;

    ctx.fillStyle = cizimRgba(anaRenk, secili ? Math.min(1, opaklik + 0.05) : opaklik);
    ctx.fillRect(xSol, yUst, xSag - xSol, yAlt - yUst);
    ctx.strokeStyle = cizimRgba(anaRenk, secili ? 0.85 : 0.5);
    ctx.lineWidth = kal;
    ctx.setLineDash([]);
    ctx.strokeRect(xSol, yUst, xSag - xSol, yAlt - yUst);

    const okRenk = cizimRgba(anaRenk, 0.75);
    const ortaX = (sol + sag) / 2, ortaY = (ust + alt) / 2;
    olcumOkCiz(ctx, x1, ortaY, x2, ortaY, okRenk);
    olcumOkCiz(ctx, ortaX, y1, ortaX, y2, okRenk);

    ctx.font = OLCUM_YAZI_ANA;
    const w1 = ctx.measureText(o.satir1).width;
    ctx.font = OLCUM_YAZI_ALT;
    const w2 = ctx.measureText(o.satir2).width;

    const padX = 10, padY = 6, satirH = 15, ara = 2;
    const w = Math.ceil(Math.max(w1, w2)) + padX * 2;
    const h = satirH * 2 + ara + padY * 2;
    const bx = Math.max(4, Math.min(boyut.width - w - 4, ortaX - w / 2));
    const by = Math.max(4, Math.min(boyut.height - h - 4, ortaY - h / 2));

    ctx.beginPath();
    ctx.roundRect(bx, by, w, h, 4);
    ctx.fillStyle = anaRenk;
    ctx.fill();

    ctx.fillStyle = zemineYazi(anaRenk);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const cx = bx + w / 2;
    ctx.font = OLCUM_YAZI_ANA;
    ctx.fillText(o.satir1, cx, by + padY + satirH / 2);
    ctx.font = OLCUM_YAZI_ALT;
    ctx.fillText(o.satir2, cx, by + padY + satirH + ara + satirH / 2);

    olcumEtiketYeri.set(c.id, { x: bx, y: by, w, h });
  },
  isabet(c, x, y) {
    const x1 = xHesapla(c.n[0].t), x2 = xHesapla(c.n[1].t);
    const y1 = yHesapla(c.n[0].p), y2 = yHesapla(c.n[1].p);
    if ([x1, x2, y1, y2].includes(null)) return null;
    const sol = Math.min(x1, x2), sag = Math.max(x1, x2);
    const ust = Math.min(y1, y2), alt = Math.max(y1, y2);
    if (x >= sol - YAKINLIK && x <= sag + YAKINLIK && y >= ust - YAKINLIK && y <= alt + YAKINLIK) return "govde";
    const k = olcumEtiketYeri.get(c.id);
    if (k && x >= k.x && x <= k.x + k.w && y >= k.y && y <= k.y + k.h) return "govde";
    return null;
  },
  silinince(c) {
    olcumEtiketYeri.delete(c.id);
  },
});

// ─── Fiyat aralığı ve tarih aralığı (Tur 45, TradingView taramasından) ─────────
// Ölçümün iki yarısı ayrı araç olarak ("Ölçüm ve hacim" kategorisinin "Ölçüm" bölümü). İkisi de iki noktalıdır.
//   Fiyat aralığı   iki fiyatta yatay çizgi, aralarında dikey ok ve hafif dolgu; etiket okun ucunda: fark ve yüzde.
//                   Renk yükselişte --m-kazanc, düşüşte --m-zarar (ölçümle aynı).
//   Tarih aralığı   iki zamanda dikey çizgi, aralarında yatay ok; etiket okun ucunda: mum sayısı ve süre.
// Sayılar ölçümün hesabından (olcumHesapla): mumlar dizi indeksiyle sayılır, gelecekteki mumlara bakılmaz.

// Renkli zeminli tek satırlık etiket; (x, y) etiketin ortası, ekranın içine sıkıştırılır. Kutunun yerini döner.
function olcumTekEtiket(ctx, metin, x, y, renk, boyut) {
  ctx.font = OLCUM_YAZI_ANA;
  const w = Math.ceil(ctx.measureText(metin).width) + 16, h = 22;
  const bx = Math.max(4, Math.min(boyut.width - w - 4, x - w / 2)), by = Math.max(4, Math.min(boyut.height - h - 4, y - h / 2));
  ctx.beginPath();
  ctx.roundRect(bx, by, w, h, 4);
  ctx.fillStyle = renk;
  ctx.fill();
  ctx.fillStyle = zemineYazi(renk);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(metin, bx + w / 2, by + h / 2 + 0.5);
  return { x: bx, y: by, w, h };
}
// İki noktanın ekrandaki kutusu; çevrilemiyorsa null.
function olcumKutusu(c) {
  const x1 = xHesapla(c.n[0].t), x2 = xHesapla(c.n[1].t), y1 = yHesapla(c.n[0].p), y2 = yHesapla(c.n[1].p);
  if ([x1, x2, y1, y2].includes(null)) return null;
  return { x1, x2, y1, y2, sol: Math.min(x1, x2), sag: Math.max(x1, x2), ust: Math.min(y1, y2), alt: Math.max(y1, y2) };
}
function olcumKutuIsabet(c, x, y) {
  const k = olcumKutusu(c);
  if (!k) return null;
  if (x >= k.sol - YAKINLIK && x <= k.sag + YAKINLIK && y >= k.ust - YAKINLIK && y <= k.alt + YAKINLIK) return "govde";
  const e = olcumEtiketYeri.get(c.id);
  return e && x >= e.x && x <= e.x + e.w && y >= e.y && y <= e.y + e.h ? "govde" : null;
}
const OLCUM_ARALIK_ORTAK = {
  kategori: "olcum", bolum: "Ölçüm", grup: "cizim", nokta: 2,
  tutamaklar: (c) => [tut(c, 0, 0), tut(c, 1, 1)],
  isabet: olcumKutuIsabet,
  silinince(c) { olcumEtiketYeri.delete(c.id); },
};

cizim.turEkle("fiyat-araligi", {
  ...OLCUM_ARALIK_ORTAK,
  ad: "Fiyat aralığı",
  ikon: '<path d="M3 3.5h14M3 16.5h14" stroke="currentColor" stroke-width="1.4"/><path d="M10 6v8M7.6 8.4L10 6l2.4 2.4M7.6 11.6L10 14l2.4-2.4" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/>',
  sira: 81,
  ipucuEk: "İki fiyat arası fark ve yüzde",
  varsayilanStil: OLCUM_VARSAYILAN_STIL,
  ciz(ctx, c, boyut, secili, stil) {
    const k = olcumKutusu(c);
    if (!k) { olcumEtiketYeri.delete(c.id); return; }
    const o = olcumHesapla(c.n[0], c.n[1], ZD[durum.zd]);
    const renk = o.yukselis ? stil.kazanc : stil.zarar, kal = secili ? 1.5 : 1;
    const opaklik = Number.isFinite(Number(stil.dolguSaydamlik)) ? Number(stil.dolguSaydamlik) : OLCUM_VARSAYILAN_STIL.dolguSaydamlik;
    ctx.fillStyle = cizimRgba(renk, opaklik);
    ctx.fillRect(k.sol, k.ust, k.sag - k.sol, k.alt - k.ust);
    ctx.strokeStyle = cizimRgba(renk, secili ? 0.95 : 0.75);
    ctx.lineWidth = kal;
    ctx.setLineDash([]);
    const ya = cizimKeskinY(k.y1, kal), yb = cizimKeskinY(k.y2, kal);
    ctx.beginPath(); ctx.moveTo(k.sol, ya); ctx.lineTo(k.sag, ya); ctx.moveTo(k.sol, yb); ctx.lineTo(k.sag, yb); ctx.stroke();
    const ortaX = (k.sol + k.sag) / 2;
    olcumOkCiz(ctx, ortaX, k.y1, ortaX, k.y2, cizimRgba(renk, 0.9));
    // Etiket okun ucunun ötesinde: yükselişte üstte, düşüşte altta
    const y = o.yukselis ? k.y2 - 16 : k.y2 + 16;
    olcumEtiketYeri.set(c.id, olcumTekEtiket(ctx, o.satir1, ortaX, y, renk, boyut));
  },
});

cizim.turEkle("tarih-araligi", {
  ...OLCUM_ARALIK_ORTAK,
  ad: "Tarih aralığı",
  ikon: '<path d="M3.5 3v14M16.5 3v14" stroke="currentColor" stroke-width="1.4"/><path d="M6 10h8M8.4 7.6L6 10l2.4 2.4M11.6 7.6L14 10l-2.4 2.4" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/>',
  sira: 82,
  ipucuEk: "İki zaman arası mum sayısı ve süre",
  varsayilanStil: { renk: "var(--m-gosterge-1)", dolguSaydamlik: 0.1 },
  ciz(ctx, c, boyut, secili, stil) {
    const k = olcumKutusu(c);
    if (!k) { olcumEtiketYeri.delete(c.id); return; }
    const o = olcumHesapla(c.n[0], c.n[1], ZD[durum.zd]);
    const renk = stil.renk, kal = secili ? 1.5 : 1;
    const opaklik = Number.isFinite(Number(stil.dolguSaydamlik)) ? Number(stil.dolguSaydamlik) : 0.1;
    ctx.fillStyle = cizimRgba(renk, opaklik);
    ctx.fillRect(k.sol, k.ust, k.sag - k.sol, k.alt - k.ust);
    ctx.strokeStyle = cizimRgba(renk, secili ? 0.95 : 0.75);
    ctx.lineWidth = kal;
    ctx.setLineDash([]);
    const xa = cizimKeskinX(k.x1, kal), xb = cizimKeskinX(k.x2, kal);
    ctx.beginPath(); ctx.moveTo(xa, k.ust); ctx.lineTo(xa, k.alt); ctx.moveTo(xb, k.ust); ctx.lineTo(xb, k.alt); ctx.stroke();
    const ortaY = (k.ust + k.alt) / 2;
    olcumOkCiz(ctx, k.x1, ortaY, k.x2, ortaY, cizimRgba(renk, 0.9));
    // Etiket kutunun altında, ortada (aşağıda yer yoksa ekranın içine itilir)
    olcumEtiketYeri.set(c.id, olcumTekEtiket(ctx, o.satir2, (k.sol + k.sag) / 2, k.alt + 16, renk, boyut));
  },
});

modulHazir("olcum");
