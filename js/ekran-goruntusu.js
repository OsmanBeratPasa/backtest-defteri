"use strict";

// Ekran görüntüsü (Tur 8): üst araçlardaki kamera düğmesi grafiği PNG olarak indirir.
// Çizimler grafik kütüphanesinin "primitive" katmanında, zOrder "top" ile çizilir (js/cizim/katman.js). "top"
// katmanı kütüphanenin ayrı üst tuvalidir ve takeScreenshot() onu ancak ilk argüman true olunca ekler
// (takeScreenshot(addTopLayer = false, includeCrosshair = false)). Tur 8'de argümansız çağrıldığı için
// görüntüde çizimler yoktu (Tur 28 düzeltmesi). Artık üst katman ekleniyor; artı imleci yine dışarıda kalıyor.
// Çekim anında seçili / üzerinde durulan çizimin tutamakları görünmesin diye seçim geçici bırakılır.
// Gizli çizimler görüntüde de gizlidir.
// Dosya adı: replay-<parite>-<zd>-<yyyy-aa-gg-ss-dd>.png (şu anki yerel saat, grafikteki son mum değil).

const EKRAN_IKON = '<path d="M3.5 7h2.3l1.2-2h6l1.2 2h2.3a1 1 0 011 1v7a1 1 0 01-1 1h-13a1 1 0 01-1-1V8a1 1 0 011-1z" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/><circle cx="10" cy="11.2" r="2.7" fill="none" stroke="currentColor" stroke-width="1.4"/>';

function ekranDosyaAdi(simdi = new Date()) {
  const iki = (n) => String(n).padStart(2, "0");
  const zaman = `${simdi.getFullYear()}-${iki(simdi.getMonth() + 1)}-${iki(simdi.getDate())}-${iki(simdi.getHours())}-${iki(simdi.getMinutes())}`;
  return `replay-${durum.parite}-${durum.zd}-${zaman}.png`;
}

function ekranGoruntusuAl() {
  if (!durum.mumlar) { bildir("Grafik henüz hazır değil.", "warning"); return; }
  // Tutamaksız çekim: seçimi geçici bırak, katmanı yeniden çizdir; takeScreenshot bekleyen çizimi hemen işler.
  const secili = cizim.secili, uzerinde = cizim.uzerinde;
  cizim.secili = null; cizim.uzerinde = null;
  let tuval;
  try {
    cizimKatmani.guncelle();
    tuval = grafik.takeScreenshot(true);
  } finally {
    cizim.secili = secili; cizim.uzerinde = uzerinde;
    cizimKatmani.guncelle();
  }
  const ad = ekranDosyaAdi();
  tuval.toBlob(guvenli("ekran-goruntusu", (blob) => {
    if (!blob) { bildir("Ekran görüntüsü alınamadı.", "error"); return; }
    const adres = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = adres;
    a.download = ad;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(guvenli("ekran-goruntusu", () => URL.revokeObjectURL(adres)), 10000);
    bildir(`Ekran görüntüsü indirildi: ${ad}`, "success");
  }), "image/png");
}

$("#ust-araclar")?.insertAdjacentHTML("beforeend",
  `<button type="button" id="ekran-goruntusu" class="d kare" data-ipucu="Ekran görüntüsü" aria-label="Ekran görüntüsü">` +
  `<svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true">${EKRAN_IKON}</svg></button>`);

dinle("#ekran-goruntusu", "click", guvenli("ekran-goruntusu", ekranGoruntusuAl), "ekran-goruntusu");

modulHazir("ekran-goruntusu");
