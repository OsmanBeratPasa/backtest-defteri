"use strict";

// Olaylar ve kısa mesajlar: replay sayfasında bildirimler grafiğin üstünde çıkmaz (Masa kuralı). js/arayuz.js'ten
// sonra yüklenir. Üç hedef var:
//   1. Olaylar listesi (sağ sütun, #olay-liste): olay niteliğindekiler (emir hazır, emir doldu, işlem kapandı, emir
//      iptal) ve uyarılar/hatalar. Kalıcıdır (bu sayfa açık kaldıkça); en yenisi üstte.
//   2. Şerit mesajı (alt şerit, #serit-mesaj): kısa, sakin tek satır; birkaç saniye konum çubuğunun yerinde durur.
//      Uyarı ve hatalar listeye girer ve burada da kısaca görünür; bilgi mesajları yalnızca burada.
//   3. Emir bölümünün durum metni (yönlendirme ipuçları: "Long: grafikte stopu tıkla…"): pozisyon aracı yazar
//      (js/cizim/araclar/pozisyon.js emirIpucu).
// ortak.js'teki bildir(mesaj, tur) bu sayfada bildirimHedefi'ne gelir (Defter ve Günlük'te #toast'a yazmaya devam
// eder): "warning"/"error" → liste + şerit; "info"/"success" → şerit.
//
// Listedeki ve şeritteki her mesaj data-bildirim özniteliğinde tam metniyle durur (testler ve ekran okuyucu için).
// Ortak kapsama bıraktığı adlar: olayEkle, seritMesaji, seritMesajiKaldir, bildirimHedefi, OLAY_… .

const OLAY_SINIRI = 100;      // bellekte ve listede tutulan en çok olay
const OLAY_MESAJ_SURE = { info: 4000, success: 4000, warning: 6000, error: 7000 };

const olaylar = { liste: [], sayac: 0 };
const olayIki = (n) => String(n).padStart(2, "0");

// Olayın zamanı: replay açıkken açılmış son mumun açılış anı (UTC, "10.01 04:00"); canlıda şimdiki an (Tur 23:
// canlı işlemlerin olayları); veri yokken boş.
function olayZamani() {
  if (!durum.mumlar || durum.i < 0) return null;
  return durum.replay ? durum.mumlar[durum.i][0] : Math.floor(Date.now() / 1000);
}
function olayZamanYaz(t) {
  if (t == null) return "";
  const d = new Date(t * 1000);
  return `${olayIki(d.getUTCDate())}.${olayIki(d.getUTCMonth() + 1)} ${olayIki(d.getUTCHours())}:${olayIki(d.getUTCMinutes())}`;
}

// o: { baslik, ayrinti?, tur?: "olay" | "uyari" | "hata", isaret?: "arti" | "eksi" (ayrıntının rengi),
//      uzun?: true (ayrıntı satıra sığmazsa alt satıra geçer), dugme?: { yazi, tikla } }
function olayEkle(o) {
  const olay = { id: ++olaylar.sayac, t: olayZamani(), tur: "olay", ayrinti: "", ...o };
  olaylar.liste.unshift(olay);
  if (olaylar.liste.length > OLAY_SINIRI) olaylar.liste.length = OLAY_SINIRI;
  olayListesiYaz();
  return olay;
}

function olayListesiYaz() {
  const ul = $("#olay-liste");
  if (!ul) return;
  if (!olaylar.liste.length) {
    ul.innerHTML = `<li class="bos">Emir doldu, işlem kapandı gibi olaylar ve uyarılar burada birikir.</li>`;
    return;
  }
  ul.textContent = "";
  olaylar.liste.forEach((o, k) => {
    const li = document.createElement("li");
    li.className = `olay${k === 0 ? " yeni" : ""}${o.uzun || o.tur !== "olay" ? " uzun" : ""}`;
    li.dataset.tur = o.tur;
    li.dataset.bildirim = o.ayrinti ? `${o.baslik}: ${o.ayrinti}` : o.baslik;
    li.innerHTML = `<span class="baslik">${kacis(o.baslik)}</span><span class="zaman sayi">${olayZamanYaz(o.t)}</span>` +
      (o.ayrinti ? `<span class="ayrinti${o.isaret ? " " + o.isaret : ""}">${kacis(o.ayrinti)}</span>` : "");
    if (o.dugme) {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "olay-dugme";
      b.textContent = o.dugme.yazi;
      dinle(b, "click", o.dugme.tikla, "olaylar");
      li.append(b);
    }
    ul.append(li);
  });
}

// ─── Şerit mesajı ────────────────────────────────────────────────────────────
// sure: ms (0: kaldırılana kadar). anahtar verilirse seritMesajiKaldir(anahtar) yalnızca bu mesajı kaldırır
// (ör. başlangıç seçimi bitince onun yönergesi).
const seritDurumu = { zamanlayici: 0, anahtar: null };
function seritMesaji(metin, tur = "info", sure = OLAY_MESAJ_SURE[tur] ?? 4000, anahtar = null) {
  const el = $("#serit-mesaj");
  if (!el) return;
  clearTimeout(seritDurumu.zamanlayici);
  seritDurumu.anahtar = anahtar;
  el.textContent = metin;
  el.title = metin;
  el.dataset.tur = tur;
  el.dataset.bildirim = metin;
  el.hidden = false;
  if (sure > 0) seritDurumu.zamanlayici = setTimeout(guvenli("olaylar", () => seritMesajiKaldir()), sure);
}
function seritMesajiKaldir(anahtar) {
  if (anahtar != null && seritDurumu.anahtar !== anahtar) return;
  clearTimeout(seritDurumu.zamanlayici);
  seritDurumu.anahtar = null;
  const el = $("#serit-mesaj");
  if (!el) return;
  el.hidden = true;
  el.textContent = "";
  delete el.dataset.bildirim;
}

// ─── bildir() bu sayfada ─────────────────────────────────────────────────────
function bildirimHedefi(mesaj, tur = "success") {
  if (tur === "warning" || tur === "error") {
    olayEkle({ baslik: tur === "error" ? "Hata" : "Uyarı", ayrinti: String(mesaj), tur: tur === "error" ? "hata" : "uyari", uzun: true });
  }
  seritMesaji(String(mesaj), tur);
}

olayListesiYaz();

modulHazir("olaylar");
