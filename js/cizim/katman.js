"use strict";

// Çizim katmanı: çizimleri grafiğe çizer, tutamakları, fiyat ve zaman eksenindeki etiketleri ve otomatik ölçeğe
// katılan fiyatları verir. js/cizim/cekirdek.js'ten sonra yüklenir.
//
// Grafik kütüphanesinin hazır çizim aracı yok; çizimler kütüphanenin "primitive" katmanına
// kendi elimizle canvas'a çiziliyor.
//
// Yalıtım: her çizim ayrı korunur (cekirdek.js turCagir). Çizilirken hata veren çizim o karede atlanır,
// öbürleri çizilir; art arda hata verirse o oturumda kapatılır ve bir kez bildirilir.

const CIZIM_TUTAMAK_YARICAP = 4.5; // çizilen daire; tutulabildiği yarıçap daha büyük (TUTAMAK_YAKINLIK)

// ─── Keskin çizgi ────────────────────────────────────────────────────────────
// Yatay ve dikey çizgiler ekran piksellerine tam oturmazsa iki piksele yayılır ve bulanık görünür (1 px çizgi
// gri ve kalın çıkar). Araçlar düz kenarlarının koordinatını buradan geçirir: değer, çizginin kalınlığına göre
// piksel sınırına ya da piksel ortasına yuvarlanır. Oran (ekran pikseli / CSS pikseli; Windows'ta %125–150
// ölçekte 1'den büyük) her karede çizim bağlamından okunur.
// Ok işaretinin yerleşik etiketi eski kayıtları çizer. Özel biçim varsa etiketi ortak
// metin alanlarıyla yerleştir, ok gövdesini kendi aracına bırak.
function katmanOkMetni(ctx, c, stil) {
  const x = xHesapla(c.n[0].t), y = yHesapla(c.n[0].p);
  if (x == null || y == null) return;
  const dikey = stil.metinDikey ?? (c.tur === "ok-yukari" ? "alt" : "ust");
  const hiza = stil.metinHiza ?? "orta";
  const boy = OK_ISARETI.boy + 4;
  ctx.globalAlpha = 1;
  ctx.font = cizimMetinFontu(stil);
  ctx.fillStyle = stil.metinRenk || stil.renk;
  ctx.textAlign = hiza === "sol" ? "left" : hiza === "sag" ? "right" : "center";
  ctx.textBaseline = dikey === "ust" ? "bottom" : dikey === "alt" ? "top" : "middle";
  const yukari = c.tur === "ok-yukari";
  const my = dikey === "orta" ? y + (yukari ? boy : -boy) / 2 :
    dikey === "ust" ? y - (yukari ? 4 : boy) : y + (yukari ? boy : 4);
  ctx.fillText(stil.metin.trim(), x, my);
}

// Bu araçlar dolguyu ve çizgiyi ayrı boyar; çizgi opaklığını cizgiUygula uygular.
const KATMAN_AYRI_DOLGU = new Set(["kutu", "polyline", "kanal", "elips", "ucgen"]);
const cizimPikselOrani = { x: 1, y: 1 };
function cizimKeskin(v, kalinlik, oran) {
  const k = Math.max(1, Math.round((Number(kalinlik) || 1) * oran));
  return (Math.round(v * oran) + (k % 2 ? 0.5 : 0)) / oran;
}
const cizimKeskinX = (x, kalinlik = 1) => cizimKeskin(x, kalinlik, cizimPikselOrani.x);
const cizimKeskinY = (y, kalinlik = 1) => cizimKeskin(y, kalinlik, cizimPikselOrani.y);

// Zemin rengi açıksa koyu, koyuysa beyaz yazı (fiyat eksenindeki etiketler: sarı çizginin etiketi okunmalı).
const cizimYaziRengi = (zemin) => zemineYazi(zemin); // js/grafik.js

// ─── Grafik katmanı ──────────────────────────────────────────────────────────
// Lightweight Charts "primitive": grafik her yeniden çizildiğinde bizim çizimlerimizi de çizer.
const cizimKatmani = {
  guncelle: () => {},
  attached({ requestUpdate }) { this.guncelle = requestUpdate; },
  detached() {},
  updateAllViews() {},
  paneViews() {
    return [{
      zOrder: () => "top",
      renderer: () => ({
        draw: guvenli("katman", (hedef) => hedef.useMediaCoordinateSpace(({ context: ctx, mediaSize }) => {
          if (!durum.mumlar) return;
          const d = typeof ctx.getTransform === "function" ? ctx.getTransform() : null;
          if (d && d.a > 0 && d.d > 0) { cizimPikselOrani.x = d.a; cizimPikselOrani.y = d.d; }
          const hepsi = [...cizimler(), ...(cizim.yapim ? [cizim.yapim.c] : [])];
          for (const c of hepsi) {
            const tur = cizim.turler[c.tur];
            if (!tur || cizimKapali.has(c.id)) continue;
            if (c !== cizim.yapim?.c && cizimGizliMi(c)) continue; // gizli: yalnız "cizim" grubu; yarım çizim görünür
            const secili = c.id === cizim.secili;
            // Her çizim ayrı korunur: hata veren bu karede atlanır, art arda hata verirse kapatılır.
            ctx.save();
            try {
              const stil = cizimStili(c);
              if (stil.saydamlik != null && cizimGrubuMu(c) && !KATMAN_AYRI_DOLGU.has(c.tur)) ctx.globalAlpha = stil.saydamlik;
              const okMetni = (c.tur === "ok-yukari" || c.tur === "ok-asagi") &&
                typeof stil.metin === "string" && stil.metin.trim() &&
                (stil.metinRenk || stil.metinBoyut || stil.metinKalin || stil.metinItalik || stil.metinHiza || stil.metinDikey);
              tur.ciz(ctx, c, mediaSize, secili, okMetni ? { ...stil, metin: "" } : stil);
              if (okMetni) katmanOkMetni(ctx, c, stil);
              if (cizimHataSayisi.size) cizimHataSayisi.delete(`${c.id}|ciz`);
            } catch (e) {
              cizimHatasi(c, "ciz", e);
            }
            ctx.restore();
            if (!cizimKilitliMi(c) && (secili || c.id === cizim.uzerinde)) tutamaklariCiz(ctx, c, secili);
          }
        })),
      }),
    }];
  },
  // Otomatik fiyat ölçeği yalnızca mumlara bakar; bir tür "olcek(c)" ile fiyat verirse (açık işlemin
  // stop ve hedefi) ölçek onları da içine alır, böylece kutu ekrandan taşmaz.
  autoscaleInfo: guvenli("katman", () => {
    if (!durum.mumlar) return null;
    // Sürüklenen çizimin sürükleme başındaki hâli kullanılır: yoksa ölçek tutamağın peşine düşer,
    // tutamak ekranın kenarına çekildikçe ölçek büyür ve çizgi fareden kaçar.
    const s = cizim.surukle;
    const fiyatlar = cizimler().filter((c) => !cizimGizliMi(c)).flatMap((c) =>
      turCagir(s?.c === c ? { ...c, n: s.kopya } : c, "olcek", null) || []).filter(Number.isFinite);
    if (!fiyatlar.length) return null;
    return { priceRange: { minValue: Math.min(...fiyatlar), maxValue: Math.max(...fiyatlar) } };
  }, null),
  // Fiyat eksenindeki etiketler (yatay çizgi ve pozisyon kutusu seviyeleri).
  priceAxisViews: guvenli("katman", () => {
    if (!durum.mumlar) return [];
    const etiketler = [];
    for (const c of cizimler()) {
      if (cizimGizliMi(c)) continue;
      const e = turCagir(c, "eksen", null);
      if (!e) continue;
      for (const { p, renk } of [].concat(e)) {
        if (!Number.isFinite(p)) continue;
        etiketler.push({
          coordinate: () => yHesapla(p) ?? -100,
          text: () => fiyatYaz(p),
          textColor: () => cizimYaziRengi(renk),
          backColor: () => renk,
          visible: () => true,
          tickVisible: () => true,
        });
      }
    }
    return etiketler;
  }, []),
  // Tur 45: zaman eksenindeki etiketler (dikey çizgi, artı çizgi): türün zamanEkseni(c) → { t, renk } | [ … ]. Yazı artı
  // imlecinin tarih etiketiyle aynı biçimdedir ve kör seansta onun gibi tarihi gizler (js/kor.js korImlec).
  timeAxisViews: guvenli("katman", () => {
    if (!durum.mumlar) return [];
    const etiketler = [];
    for (const c of cizimler()) {
      if (cizimGizliMi(c)) continue;
      const e = turCagir(c, "zamanEkseni", null);
      if (!e) continue;
      for (const { t, renk } of [].concat(e)) {
        if (!Number.isFinite(t)) continue;
        etiketler.push({
          coordinate: () => xHesapla(t) ?? -100,
          text: () => (typeof korImlec === "function" ? korImlec(t) : zamanYaz(t)),
          textColor: () => cizimYaziRengi(renk),
          backColor: () => renk,
          visible: () => true,
          tickVisible: () => true,
        });
      }
    }
    return etiketler;
  }, []),
};
mumSerisi.attachPrimitive(cizimKatmani);

// Çizimleri yeniden çizdirir ve "cizim" olayını yayar: çizimlerde ya da seçimde bir şey değişti
// (seçili çizim çubuğu bunu dinler). Sürüklerken her fare hareketinde çağrılır; dinleyenler ucuz olmalı.
const yenidenCiz = () => { cizimKatmani.guncelle(); olay.yay("cizim"); };

function tutamakKonumlari(c) {
  return (turCagir(c, "tutamaklar", []) || []).map((h) => ({ ...h, x: xHesapla(h.t), y: yHesapla(h.p) }));
}

// Tutamak: küçük, içi grafiğin zemin renginde, ince vurgu renginde (--m-vurgu) kenarlı daire.
// Seçili çizimde tam, yalnızca üstünde durulan çizimde soluk.
function tutamaklariCiz(ctx, c, secili) {
  const zemin = renkler().zemin;
  ctx.save();
  ctx.setLineDash([]);
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = masaRengi("vurgu");
  ctx.fillStyle = zemin;
  ctx.globalAlpha = secili ? 1 : 0.6;
  for (const { x, y } of tutamakKonumlari(c)) {
    if (x == null || y == null) continue;
    ctx.beginPath(); ctx.arc(x, y, CIZIM_TUTAMAK_YARICAP, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();
  }
  ctx.restore();
}

// Yeni bir tür kaydedilince (araç dosyası yüklendi) o türün çizimleri çizilebilir olur.
olay.dinle("turler", () => { if (durum.mumlar) cizimKatmani.guncelle(); }, "katman");

modulHazir("katman");
