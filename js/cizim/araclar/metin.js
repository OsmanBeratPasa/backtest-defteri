"use strict";

// Metin aracı: tek tıkla konur, noktanın sağ-üstünde çok satırlı metin ve isteğe bağlı arka plan kutusu çizer.
// Tıklayınca yazı düzenleme açılır (Enter / odak kaybı kaydeder, Shift+Enter yeni satır, Esc veya boş metin atar);
// mevcut metne çift tık yeniden düzenler. Metin c.metin alanında saklanır; boş metinli çizim kaydedilmez.

const METIN_MODUL = "metin";
const METIN_BOYUTLARI = [12, 14, 16, 20];
const METIN_VARSAYILAN_BOYUT = 2; // 14 px (stil.js kalinlik kontrolündeki 1–4 kademesi: 12/14/16/20)
const METIN_SATIR_ORANI = 1.35;
const METIN_DOLGU_X = 6;
const METIN_DOLGU_Y = 4;
const METIN_KAYMA_X = 4;
const METIN_KAYMA_Y = 4;
const METIN_KOSE_YARICAP = 4;
const METIN_ISABET_PAYI = 2;

let metinOlcuCtx = null;
function metinOlcuBaglami() {
  if (metinOlcuCtx) return metinOlcuCtx;
  if (typeof document !== "undefined") {
    const tuval = document.createElement("canvas");
    metinOlcuCtx = tuval.getContext("2d");
  }
  return metinOlcuCtx;
}

// 1–4 kademesini 12/14/16/20 px'e çevirir; doğrudan piksel (8–72) verilmişse onu kullanır.
function metinYaziBoyutu(stil) {
  const d = Number(stil?.boyut);
  if (Number.isFinite(d)) {
    if (d >= 1 && d <= METIN_BOYUTLARI.length) return METIN_BOYUTLARI[Math.round(d) - 1];
    if (d >= 8 && d <= 72) return Math.round(d);
  }
  return METIN_BOYUTLARI[METIN_VARSAYILAN_BOYUT - 1];
}

function metinSatirlari(c) {
  if (typeof c?.metin !== "string" || !c.metin.trim()) return [];
  return c.metin.replace(/\r\n?/g, "\n").split("\n");
}

// Verilen noktanın sağ-üstünde duran metin kutusunun piksel ölçüleri; nokta ekranda değilse ya da metin boşsa null.
function metinKutusu(c, stil, ctx) {
  const nokta = c?.n?.[0];
  if (!nokta) return null;
  const x = xHesapla(nokta.t), y = yHesapla(nokta.p);
  if (x == null || y == null) return null;
  const satirlar = metinSatirlari(c);
  if (!satirlar.length) return null;

  const boyut = stil.metinBoyut ?? metinYaziBoyutu(stil);
  const satirH = Math.round(boyut * METIN_SATIR_ORANI);
  const mCtx = ctx || metinOlcuBaglami();
  let enGenis = 16;
  if (mCtx) {
    mCtx.font = cizimMetinFontu(stil, boyut);
    for (const s of satirlar) enGenis = Math.max(enGenis, Math.ceil(mCtx.measureText(s).width));
  } else {
    for (const s of satirlar) enGenis = Math.max(enGenis, Math.ceil(s.length * boyut * 0.6));
  }
  const genislik = enGenis + METIN_DOLGU_X * 2;
  const yukseklik = satirlar.length * satirH + METIN_DOLGU_Y * 2;
  const sol = stil.metinHiza === "orta" ? x - genislik / 2 :
    stil.metinHiza === "sag" ? x - genislik - METIN_KAYMA_X : x + METIN_KAYMA_X;
  const alt = stil.metinDikey === "orta" ? y + yukseklik / 2 :
    stil.metinDikey === "alt" ? y + yukseklik + METIN_KAYMA_Y : y - METIN_KAYMA_Y;
  return {
    x, y,
    sol, ust: alt - yukseklik, sag: sol + genislik, alt,
    genislik, yukseklik, boyut, satirH, satirlar,
  };
}

function metinDortgenYolu(ctx, x, y, w, h, r) {
  ctx.beginPath();
  if (typeof ctx.roundRect === "function") ctx.roundRect(x, y, w, h, r);
  else ctx.rect(x, y, w, h);
}

function metinDuzenleKonumu(c) {
  const g = document.querySelector("#grafik");
  const r = g.getBoundingClientRect();
  const k = metinKutusu(c, cizimStili(c));
  if (k) return { x: r.left + k.sol, y: r.top + k.alt };
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
}

// Çizim için çok satırlı yazı düzenleme açılır kutusu.
// Enter ya da odak kaybı kaydeder (Shift+Enter yeni satır); Esc ya da boş metin iptal eder / siler.
function metinDuzenleAc(c, { yeni = false, capa } = {}) {
  if (!c) return false;
  const onceki = typeof c.metin === "string" ? c.metin : "";
  const baslangicParite = durum.parite;
  const girdi = blOge("textarea", "bl-girdi metin-duzenle-girdi", {
    rows: "3",
    placeholder: "Metin yaz (Enter kaydet, Shift+Enter yeni satır)",
    autocomplete: "off",
    spellcheck: "false",
    "aria-label": "Metin",
    style: "height:auto;min-height:60px;width:240px;max-width:calc(100vw - 48px);padding:6px 8px;resize:both;line-height:1.4;display:block",
  });
  girdi.value = onceki;

  let iptal = false;
  let kapandi = false;
  // acilirKutu.ac kendi Escape dinleyicisinde stopImmediatePropagation() çağırır; bu yüzden önce bağlanır.
  const escBirak = dinle(window, "keydown", (e) => {
    if (e.key === "Escape" && !e.isComposing) iptal = true;
  }, METIN_MODUL, true);

  dinle(girdi, "keydown", (e) => {
    if (e.key === "Enter" && !e.shiftKey && !e.isComposing) {
      e.preventDefault();
      acilirKutu.kapat();
    }
  }, METIN_MODUL);

  dinle(girdi, "blur", (e) => {
    if (kapandi || !acilirKutu.acik) return;
    const odakHedef = e.relatedTarget;
    if (odakHedef && girdi.closest(".bl-acilir")?.contains(odakHedef)) return;
    acilirKutu.kapat({ odak: false });
  }, METIN_MODUL);

  const hedefCapa = capa || metinDuzenleKonumu(c);
  const icerik = blOge("div", "stil-metin", null, [girdi]);
  const acildi = acilirKutu.ac(hedefCapa, icerik, {
    etiket: "Metin",
    hiza: "sol",
    odak: girdi,
    kapaninca() {
      if (kapandi) return;
      kapandi = true;
      escBirak();
      if (iptal || durum.parite !== baslangicParite) return;
      const metin = girdi.value.replace(/\r\n?/g, "\n").trim();
      if (yeni) {
        if (!metin) return;
        c.metin = metin;
        cizimler().push(c);
        cizim.secili = c.id;
        cizimKaydet();
        yenidenCiz();
        return;
      }
      if (!cizimler().includes(c)) return;
      if (!metin) {
        cizimSil(c);
        return;
      }
      if (metin !== onceki) {
        c.metin = metin;
        cizimKaydet();
        yenidenCiz();
      }
    },
  });

  if (!acildi) {
    escBirak();
    return false;
  }
  if (!yeni) girdi.select();
  return true;
}

cizim.turEkle("metin", {
  ad: "Metin",
  ikon: '<path d="M5 6.5V5h10v1.5M10 5v10M8 15h4" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>',
  tus: "X",
  kategori: "notlar", sira: 90,
  nokta: 1,
  ipucuEk: "Grafiğe tıkla ve yaz · Çift tık: düzenle",
  varsayilanStil: {
    renk: "var(--m-cizim)",
    boyut: METIN_VARSAYILAN_BOYUT,
    dolgu: "var(--m-kutu)",
    dolguSaydamlik: 0,
  },
  stilAlanlari: [
    { alan: "renk", tip: "renk", ad: "Yazı" },
    { alan: "dolgu", tip: "dolgu", ad: "Arka plan", saydamlik: "dolguSaydamlik" },
    { alan: "boyut", tip: "kalinlik", ad: "Yazı boyutu" },
  ],
  ayarCubukta: false,
  metinVarsayilanlari: (stil) => ({ boyut: metinYaziBoyutu(stil), hiza: "sol", dikey: "ust" }),
  ayarlar(c) {
    if (!c || cizimKilitliMi(c)) return;   // çizimin kendi kilidi ya da genel kilit: metin düzenlenmez
    metinDuzenleAc(c, { yeni: false });
  },
  baslat(n, x, y) {
    const c = { id: yeniId(), tur: "metin", n: [n], metin: "" };
    const r = document.querySelector("#grafik").getBoundingClientRect();
    const capa = { x: r.left + x, y: r.top + y };
    aracSec("imlec");
    // pointerdown sonrası varsayılan odak sıfırlaması açılır kutunun odağını çalmasın diye sonraki turda açılır.
    setTimeout(guvenli(METIN_MODUL, () => metinDuzenleAc(c, { yeni: true, capa })), 0);
  },
  tutamaklar: (c) => [{ ti: 0, pi: 0, t: c.n[0].t, p: c.n[0].p }],
  tutamakImleci: "move",
  dogrula: (c) => c.n.length >= 1 && typeof c.metin === "string" && c.metin.trim().length > 0,
  ciz(ctx, c, boyut, secili, stil) {
    const k = metinKutusu(c, stil, ctx);
    if (!k) return;
    const sol = cizimKeskinX(k.sol, 1);
    const ust = cizimKeskinY(k.ust, 1);
    if (Number(stil.dolguSaydamlik) > 0) {
      ctx.fillStyle = cizimRgba(stil.dolgu, Number(stil.dolguSaydamlik));
      metinDortgenYolu(ctx, sol, ust, k.genislik, k.yukseklik, METIN_KOSE_YARICAP);
      ctx.fill();
    }
    if (secili) {
      ctx.strokeStyle = masaRengi("vurgu");
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 3]);
      metinDortgenYolu(ctx, sol, ust, k.genislik, k.yukseklik, METIN_KOSE_YARICAP);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.font = cizimMetinFontu(stil, k.boyut);
    ctx.textBaseline = "top";
    ctx.textAlign = stil.metinHiza === "orta" ? "center" : stil.metinHiza === "sag" ? "right" : "left";
    const mx = ctx.textAlign === "center" ? sol + k.genislik / 2 :
      ctx.textAlign === "right" ? sol + k.genislik - METIN_DOLGU_X : sol + METIN_DOLGU_X;
    ctx.fillStyle = stil.metinRenk || stil.renk;
    for (let idx = 0; idx < k.satirlar.length; idx++) {
      ctx.fillText(k.satirlar[idx], mx, ust + METIN_DOLGU_Y + idx * k.satirH);
    }
  },
  isabet(c, x, y) {
    const k = metinKutusu(c, cizimStili(c));
    if (!k) return null;
    if (
      x >= k.sol - METIN_ISABET_PAYI &&
      x <= k.sag + METIN_ISABET_PAYI &&
      y >= k.ust - METIN_ISABET_PAYI &&
      y <= k.alt + METIN_ISABET_PAYI
    ) {
      return "govde";
    }
    return null;
  },
});

modulHazir("metin");
