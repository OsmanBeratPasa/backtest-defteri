"use strict";

// Defter: sağ ayrıntı paneli. Sabit sütundur (açılınca orta sütun daralır; hiçbir şeyin üstüne binmez).
// Kipler (df.panel.tur):
//   islem     bir işlemin bütün alanları, not düzenleme, strateji değiştirme, düzenle, sil (sayfa içi onay)
//   form      yeni işlem ya da düzenleme (eski defterin formu: aynı alanlar ve doğrulama + isteğe bağlı neden/saat)
//   toplu     işaretli işlemlere strateji atama, silme
//   strateji  strateji ekle/düzenle (ad, kart, açıklama, kurallar), arşivle, sil
//   aktar     içe aktarma özeti ve onayı
//   bozuk     okunamayan kayıtların listesi
// Hiçbir yerde confirm() yok: geri alınamaz işlem panelin içinde ikinci bir düğmeyle onaylanır.

function dfPanelAc(p) {
  df.panel = p;
  const el = $("#panel");
  el.hidden = false;
  $("#govde").classList.add("df-panel-acik");
  if (p.tur === "islem") { df.imlec = p.id; dfTabloDurumYaz(); }
  dfPanelCiz({ odak: true });
}

function dfPanelKapat() {
  const tur = df.panel?.tur;
  df.panel = null;
  $("#panel").hidden = true;
  $("#panel").innerHTML = "";
  $("#govde").classList.remove("df-panel-acik");
  if (tur === "islem" && df.sekme === "islemler") $("#bolum-islemler [data-tablo]")?.focus({ preventScroll: true });
}

// Veri ya da süzgeç değişti: panel güncel kalsın. Formda yazılanı silmemek için form yeniden çizilmez.
function dfPanelYenile() {
  const p = df.panel;
  if (!p || p.tur === "form" || df.panelSabit) return;
  if (p.tur === "islem" && !dfIslem(p.id)) { dfPanelKapat(); return; }
  if (p.tur === "toplu" && !df.secim.size) { dfPanelKapat(); return; }
  if (p.tur === "strateji" && p.id && !dfStrateji(p.id)) { dfPanelKapat(); return; }
  if (p.tur === "bozuk" && !df.bozuk.length) { dfPanelKapat(); return; }
  dfPanelCiz({ odak: false });
}

function dfPanelCiz({ odak }) {
  const el = $("#panel"), p = df.panel;
  // Odaktaki yazı kutusunun içeriği ve imleci korunur (replay arada işlem yazarsa yazılan kaybolmasın).
  const aktif = document.activeElement, koru = aktif && el.contains(aktif) && aktif.dataset.koru ? { ad: aktif.dataset.koru, deger: aktif.value, bas: aktif.selectionStart, son: aktif.selectionEnd } : null;
  const icerik = dfGuvenli("panel", () => {
    switch (p.tur) {
      case "islem": return dfPanelIslem(p);
      case "form": return dfPanelForm(p);
      case "toplu": return dfPanelToplu(p);
      case "strateji": return dfPanelStrateji(p);
      case "aktar": return dfPanelAktar(p);
      case "bozuk": return dfPanelBozuk();
      default: return "";
    }
  }, `<p class="df-p-hata">Panel çizilemedi.</p>`);
  el.innerHTML = icerik;
  el.dataset.tur = p.tur;
  if (p.tur === "form") dfFormHazirla(p);
  if (koru) {
    const k = el.querySelector(`[data-koru="${koru.ad}"]`);
    if (k) { k.value = koru.deger; k.focus(); try { k.setSelectionRange(koru.bas, koru.son); } catch { /* seçilemeyen kutu */ } }
  } else if (odak) {
    const hedef = p.tur === "form" ? el.querySelector("[data-ilk]") : p.tur === "islem" ? null : el.querySelector("h2");
    hedef?.focus({ preventScroll: true });
  }
  if (!el.dataset.dinliyor) dfPanelDinle(el);
}

const dfPanelBas = (baslik, ek = "") =>
  `<div class="df-p-bas"><h2 tabindex="-1">${baslik}</h2>${ek}<button type="button" class="df-kapat" data-kapat aria-label="Paneli kapat" title="Kapat (Esc)">×</button></div>`;

function dfStratejiSecenekleri(secili, { bosAd = "Stratejisiz" } = {}) {
  const s = String(secili ?? "");
  const aktif = df.stratejiler.filter((x) => !x.arsiv || String(x.id) === s).sort((a, b) => a.ad.localeCompare(b.ad, "tr"));
  let h = `<option value="">${bosAd}</option>` + aktif.map((x) => `<option value="${kacis(x.id)}" ${String(x.id) === s ? "selected" : ""}>${kacis(x.ad)}${x.kart ? " · " + kacis(x.kart) : ""}${x.arsiv ? " (arşivde)" : ""}</option>`).join("");
  if (s && !dfStrateji(s)) h += `<option value="${kacis(s)}" selected>silinmiş strateji</option>`;
  return h;
}

// ─── İşlem ───────────────────────────────────────────────────────────────────
function dfPanelIslem(p) {
  const i = dfIslem(p.id);
  const h = i.h;
  const nedenKaynak = { kayit: "", not: "replay notundan", fiyat: "çıkış fiyatından", varsayim: "çıkış stop ya da hedef değil" }[i.nedenKaynak];
  const alan = (ad, deger) => `<dt>${ad}</dt><dd>${deger}</dd>`;
  const sessiz = (x) => `<span class="df-sessiz">${x}</span>`;
  const silinecek = p.onay === "sil";
  return dfPanelBas(`${kacis(i.parite)} <span class="df-p-zd">${kacis(i.zd || "")}</span>`, `<span class="df-yon ${i.yon}">${i.yon === "long" ? "Long" : "Short"}</span>`) + `
    <div class="df-p-govde">
      <div class="df-p-sonuc">
        <div class="df-p-net ${dfRSinif(h.net)}">${fmtR(h.net)}</div>
        <div class="df-p-net-alt">net · brüt ${fmtR(h.brut)}, maliyet ${fmtR(-h.maliyet)}</div>
      </div>
      <dl class="df-p-alanlar">
        ${alan("Tarih", `${dfTarihYaz(i.tarih)} ${sessiz(DF_GUNLER[i.gun])}`)}
        ${i.girisT != null ? alan("Giriş zamanı", `${dfZamanYaz(i.girisT)} ${sessiz("UTC")}`) : ""}
        ${i.cikisT != null ? alan("Çıkış zamanı", `${dfZamanYaz(i.cikisT)} ${sessiz("UTC")}`) : ""}
        ${alan("Süre", i.sure != null ? dfSureYaz(i.sure) : sessiz("bilinmiyor"))}
        ${alan("Kaynak", i.kaynak === "replay" ? "Replay" : "Elle girildi")}
        ${alan("Kapanış nedeni", `${DF_NEDEN_AD[i.neden]}${nedenKaynak ? " " + sessiz(nedenKaynak) : ""}`)}
        ${alan("Giriş", dfFiyat(i.giris))}
        ${alan("Stop", `${dfFiyat(i.stop)} ${sessiz(`1R = ${dfFiyat(h.risk)}`)}`)}
        ${alan("Hedef", i.hedef != null ? `${dfFiyat(i.hedef)} ${sessiz(`plan ${fmtR(h.planRR)}`)}` : sessiz("yok"))}
        ${alan("Çıkış", dfFiyat(i.cikis))}
        ${i.notParca.etiketler.length ? alan("Emir", i.notParca.etiketler.map((e) => `<span class="df-etiket">${kacis(e)}</span>`).join(" ")) : ""}
        ${guvenliLink(i.link) ? alan("Grafik", `<a href="${kacis(i.link)}" target="_blank" rel="noopener">TradingView'de aç</a>`) : ""}
        ${alan("Kimlik", `<span class="df-kimlik">${kacis(i.id)}</span>`)}
      </dl>
      <label class="df-p-alan"><span>Strateji</span>
        <select data-p-strateji ${dfSaltOkunur() ? "disabled" : ""}>${dfStratejiSecenekleri(i.stratejiId)}</select></label>
      <label class="df-p-alan"><span>Not <span class="df-sessiz">${i.notParca.kaynak ? "replay etiketleri korunur" : ""}</span></span>
        <textarea data-p-not data-koru="not" rows="4" placeholder="Bu işlemde ne gördün, ne öğrendin?" ${dfSaltOkunur() ? "disabled" : ""}>${kacis(i.notParca.kullanici)}</textarea></label>
      <div class="df-p-durum" data-not-durum>${p.durum || ""}</div>
      ${silinecek ? `
        <div class="df-onay" role="alertdialog" aria-label="Silme onayı">
          <p>Bu işlem defterden silinsin mi? Geri alınamaz.</p>
          <div class="df-p-eylemler"><button type="button" class="dg dg-tehlike" data-sil-onay>Sil</button><button type="button" class="dg" data-vazgec>Vazgeç</button></div>
        </div>` : `
        <div class="df-p-eylemler">
          <button type="button" class="dg" data-duzenle ${dfSaltOkunur() ? "disabled" : ""}>Düzenle</button>
          <button type="button" class="dg dg-sade dg-tehlike-yazi" data-sil ${dfSaltOkunur() ? "disabled" : ""}>Sil</button>
        </div>`}
      <p class="df-p-ipucu">Tablo odaktayken <kbd>↑</kbd> <kbd>↓</kbd> önceki ve sonraki işlemi gösterir.</p>
    </div>`;
}

function dfNotKaydet(id, metin) {
  const i = dfIslem(id);
  if (!i || metin.trim() === i.notParca.kullanici.trim()) return;
  // Panel yeniden çizilmez: kutudan çıkarken tıklanan düğme (Sil, Düzenle) yerinde kalsın.
  df.panelSabit = true;
  let ok;
  try {
    ok = dfDegistir((ham) => {
      const k = dfHamSira(ham, id);
      if (k < 0) return false;
      ham.islemler[k].not = dfNotBirlestir(ham.islemler[k].not, metin);
    });
  } finally { df.panelSabit = false; }
  if (ok && df.panel?.tur === "islem" && df.panel.id === id) {
    df.panel.durum = "Not kaydedildi.";
    const d = $("#panel [data-not-durum]");
    if (d) d.textContent = df.panel.durum;
  }
}

// ─── Form (yeni / düzenle) ───────────────────────────────────────────────────
const DF_FORM_ZD = ["3m", "5m", "15m", "30m", "1h", "90m", "2h", "4h", "6h", "12h", "1D", "1W"];
let dfFormSon = { stratejiId: "", parite: "", zd: "4h", yon: "long", tarih: "" }; // art arda girişte korunanlar

function dfPanelForm(p) {
  const k = p.id ? dfIslem(p.id) : null;
  const v = k
    ? { stratejiId: k.stratejiId, parite: k.parite, zd: k.zd || "4h", yon: k.yon, tarih: k.tarih, giris: k.ham.giris, stop: k.ham.stop, hedef: k.ham.hedef ?? "", cikis: k.ham.cikis,
        link: k.link, not: k.notParca.kullanici, neden: DF_NEDENLER.includes(k.ham.neden) ? k.ham.neden : "",
        saat: dfZamanGecerli(k.ham.girisT) ? new Date(k.ham.girisT * 1000).toISOString().slice(11, 16) : "",
        cikisZ: dfZamanGecerli(k.ham.cikisT) ? new Date(k.ham.cikisT * 1000).toISOString().slice(0, 16) : "" }
    : { ...dfFormSon, stratejiId: dfFormSon.stratejiId || (df.suzgec.strateji.size === 1 ? [...df.suzgec.strateji][0].replace(/^yok$/, "") : ""),
        giris: "", stop: "", hedef: "", cikis: "", link: "", not: "", neden: "", saat: "", cikisZ: "" };
  const zdler = [...new Set([...DF_FORM_ZD, v.zd])];
  const tureyen = k && k.ham.girisT == null && k.girisT != null ? `replay'den: ${dfZamanYaz(k.girisT).slice(11)}` : "";
  return dfPanelBas(k ? "İşlemi düzenle" : "Yeni işlem") + `
    <form class="df-p-govde df-form" data-form novalidate autocomplete="off">
      <label class="df-p-alan"><span>Strateji</span><select name="strateji" data-ilk>${dfStratejiSecenekleri(v.stratejiId, { bosAd: "Stratejisiz" })}</select></label>
      <div class="df-ikili">
        <label class="df-p-alan"><span>Parite</span><input name="parite" list="df-pariteler" placeholder="BTCUSDT" value="${kacis(v.parite)}" class="df-buyuk"></label>
        <label class="df-p-alan"><span>İşlem tarihi</span><input name="tarih" type="date" value="${kacis(v.tarih)}"></label>
      </div>
      <datalist id="df-pariteler">${[...new Set([...VARSAYILAN_PARITELER, ...df.islemler.map((i) => i.parite)])].map((x) => `<option value="${kacis(x)}">`).join("")}</datalist>
      <fieldset class="df-p-alan"><legend>Zaman dilimi</legend>
        <div class="df-bolumlu">${zdler.map((z) => `<label><input type="radio" name="zd" value="${kacis(z)}" ${z === v.zd ? "checked" : ""}><span>${kacis(z)}</span></label>`).join("")}</div></fieldset>
      <fieldset class="df-p-alan"><legend>Yön</legend>
        <div class="df-bolumlu df-yonler">
          <label class="long"><input type="radio" name="yon" value="long" ${v.yon === "long" ? "checked" : ""}><span>Long</span></label>
          <label class="short"><input type="radio" name="yon" value="short" ${v.yon === "short" ? "checked" : ""}><span>Short</span></label></div></fieldset>
      <div class="df-ikili">
        <label class="df-p-alan"><span>Giriş</span><input name="giris" inputmode="decimal" placeholder="67250" value="${kacis(v.giris)}" class="df-sayi-kutu"></label>
        <label class="df-p-alan"><span>Stop</span><input name="stop" inputmode="decimal" placeholder="66100" value="${kacis(v.stop)}" class="df-sayi-kutu"></label>
        <label class="df-p-alan"><span>Hedef <span class="df-sessiz">isteğe bağlı</span></span><input name="hedef" inputmode="decimal" placeholder="69550" value="${kacis(v.hedef)}" class="df-sayi-kutu"></label>
        <label class="df-p-alan"><span>Çıkış</span><input name="cikis" inputmode="decimal" placeholder="69550" value="${kacis(v.cikis)}" class="df-sayi-kutu"></label>
      </div>
      <div class="df-onizleme" data-onizleme></div>
      <div class="df-ikili">
        <label class="df-p-alan"><span>Kapanış nedeni</span><select name="neden">
          <option value="">Fiyattan anla</option>${DF_NEDENLER.map((n) => `<option value="${n}" ${v.neden === n ? "selected" : ""}>${DF_NEDEN_AD[n]}</option>`).join("")}</select></label>
        <label class="df-p-alan"><span>Giriş saati <span class="df-sessiz">UTC, isteğe bağlı</span></span><input name="saat" type="time" value="${kacis(v.saat)}" ${tureyen ? `title="${kacis(tureyen)}"` : ""}></label>
      </div>
      <label class="df-p-alan"><span>Çıkış zamanı <span class="df-sessiz">UTC, isteğe bağlı; süre için</span></span><input name="cikisZ" type="datetime-local" value="${kacis(v.cikisZ)}"></label>
      <label class="df-p-alan"><span>TradingView linki</span><input name="link" type="url" placeholder="https://www.tradingview.com/x/…" value="${kacis(v.link)}"></label>
      <label class="df-p-alan"><span>Not</span><textarea name="not" rows="3" placeholder="Faz B kısaydı, hacim zayıf…">${kacis(v.not)}</textarea></label>
      <p class="df-form-hata" data-form-hata role="alert" hidden></p>
      <div class="df-p-eylemler">
        <button type="submit" class="dg dg-birincil">${k ? "Güncelle" : "Kaydet"}</button>
        <button type="button" class="dg dg-sade" data-vazgec-form>Vazgeç</button>
      </div>
    </form>`;
}

function dfFormOku(form) {
  const d = new FormData(form);
  const hedefHam = String(d.get("hedef") || "").trim();
  return {
    stratejiId: String(d.get("strateji") || ""),
    parite: String(d.get("parite") || "").toUpperCase().replace(/[^A-Z0-9]/g, ""),
    zd: String(d.get("zd") || "4h"),
    tarih: String(d.get("tarih") || ""),
    yon: d.get("yon") === "short" ? "short" : "long",
    giris: sayiOku(d.get("giris")),
    stop: sayiOku(d.get("stop")),
    hedef: hedefHam ? sayiOku(hedefHam) : null,
    cikis: sayiOku(d.get("cikis")),
    link: String(d.get("link") || "").trim(),
    not: String(d.get("not") || "").trim(),
    neden: String(d.get("neden") || ""),
    saat: String(d.get("saat") || ""),
    cikisZ: String(d.get("cikisZ") || ""),
  };
}
const dfGirisT = (f) => (f.saat && dfTarihGecerli(f.tarih) ? Date.parse(`${f.tarih}T${f.saat}:00Z`) / 1000 : null);
const dfCikisT = (f) => (f.cikisZ ? Date.parse(`${f.cikisZ}:00Z`) / 1000 : null);

// Eski defterin doğrulaması (aynı mesajlar) + iki isteğe bağlı zaman alanı.
function dfFormDogrula(i) {
  if (!i.parite) return "Parite gir, örneğin BTCUSDT.";
  if (!i.tarih) return "Replay'deki işlem tarihini gir.";
  for (const [ad, v] of [["Giriş", i.giris], ["Stop", i.stop], ["Çıkış", i.cikis]]) {
    if (!(v > 0)) return `${ad} fiyatı geçerli bir sayı olmalı.`;
  }
  if (i.hedef !== null && !(i.hedef > 0)) return "Hedef geçerli bir sayı olmalı ya da boş kalmalı.";
  if (i.giris === i.stop) return "Giriş ve stop aynı olamaz: 1R sıfır olur.";
  if (i.yon === "long" && i.stop > i.giris) return "Long işlemde stop girişin altında olmalı.";
  if (i.yon === "short" && i.stop < i.giris) return "Short işlemde stop girişin üstünde olmalı.";
  if (i.link && !guvenliLink(i.link)) return "Link http:// ya da https:// ile başlamalı.";
  const gT = dfGirisT(i), cT = dfCikisT(i);
  if (i.cikisZ && !(cT > 0)) return "Çıkış zamanı geçersiz.";
  if (gT != null && cT != null && cT < gT) return "Çıkış zamanı girişten önce olamaz.";
  return null;
}

function dfOnizleme(form) {
  const i = dfFormOku(form), kutu = form.querySelector("[data-onizleme]");
  const hazir = i.giris > 0 && i.stop > 0 && i.giris !== i.stop && ((i.yon === "long" && i.stop < i.giris) || (i.yon === "short" && i.stop > i.giris));
  if (!hazir) { kutu.innerHTML = `<span class="df-sessiz">Giriş, stop ve çıkışı girince R burada hesaplanır.</span>`; return; }
  const h = hesapla({ ...i, cikis: i.cikis > 0 ? i.cikis : i.giris });
  const satir = (ad, deger, sinif = "") => `<div class="df-on-satir${sinif}"><span>${ad}</span><span>${deger}</span></div>`;
  let s = satir("1R", dfFiyat(h.risk));
  if (h.planRR != null && isFinite(h.planRR)) s += satir("Planlanan", fmtR(h.planRR));
  s += satir(`Maliyet (${MALIYET_ETIKETI})`, `<span class="zarar">${fmtR(-h.maliyet)}</span>`);
  if (i.cikis > 0) s += satir("Brüt", fmtR(h.brut)) + satir("Net", `<span class="${dfRSinif(h.net)}">${fmtR(h.net)}</span>`, " df-on-toplam");
  if (h.maliyet > 0.5) s += `<div class="df-on-uyari">Maliyet 1R'nin yarısını aşıyor: stop fiyata göre çok dar.</div>`;
  kutu.innerHTML = s;
}

function dfFormHazirla() {
  const form = $("#panel [data-form]");
  if (!form) return;
  dfOnizleme(form);
  form.addEventListener("input", () => dfOnizleme(form));
  form.addEventListener("change", () => dfOnizleme(form));
  form.addEventListener("submit", (e) => { e.preventDefault(); dfFormGonder(form); });
}

function dfFormGonder(form) {
  const f = dfFormOku(form), hata = dfFormDogrula(f), kutu = form.querySelector("[data-form-hata]");
  kutu.textContent = hata || "";
  kutu.hidden = !hata;
  if (hata) return;
  const id = df.panel.id;
  const kayit = { stratejiId: f.stratejiId, parite: f.parite, zd: f.zd, tarih: f.tarih, yon: f.yon, giris: f.giris, stop: f.stop, hedef: f.hedef, cikis: f.cikis, link: f.link };
  const istege = (k) => {
    const gT = dfGirisT(f), cT = dfCikisT(f);
    if (f.neden) k.neden = f.neden; else delete k.neden;
    if (gT != null) k.girisT = gT; else delete k.girisT;
    if (cT != null) k.cikisT = cT; else delete k.cikisT;
  };
  if (id) {
    const ok = dfDegistir((ham) => {
      const s = dfHamSira(ham, id);
      if (s < 0) return false;
      const k = ham.islemler[s];
      Object.assign(k, kayit, { not: dfNotBirlestir(k.not, f.not) });
      istege(k);
    });
    if (!ok) return;
    bildir("İşlem güncellendi.");
    dfPanelAc({ tur: "islem", id });
    return;
  }
  const yeni = { id: yeniId(), olusturma: Date.now(), ...kayit, not: f.not };
  istege(yeni);
  if (!dfDegistir((ham) => { ham.islemler.push(yeni); })) return;
  bildir(`İşlem kaydedildi · net ${fmtR(hesapla(yeni).net)}`);
  // Art arda giriş: strateji, parite, zaman dilimi, yön ve tarih kalır; fiyatlar ve not temizlenir.
  dfFormSon = { stratejiId: f.stratejiId, parite: f.parite, zd: f.zd, yon: f.yon, tarih: f.tarih };
  for (const ad of ["giris", "stop", "hedef", "cikis", "link", "not", "saat", "cikisZ"]) form.elements[ad].value = "";
  form.elements.parite.value = f.parite;
  form.elements.neden.value = "";
  dfOnizleme(form);
  df.imlec = String(yeni.id);
  dfTabloDurumYaz();
  form.elements.giris.focus();
}

// ─── Toplu işlem ─────────────────────────────────────────────────────────────
function dfPanelToplu(p) {
  const secili = df.islemler.filter((i) => df.secim.has(i.id)), o = dfOzet(secili, { sirali: true });
  const k = secili.length;
  return dfPanelBas(`${k} işlem işaretli`) + `
    <div class="df-p-govde">
      <dl class="df-p-alanlar df-p-kisa">
        <dt>Net R</dt><dd class="${dfRSinif(o.netToplam)}">${fmtR(o.netToplam)}</dd>
        <dt>Kazanma oranı</dt><dd>${fmtYuzde(o.kazanma)}</dd>
        <dt>Beklenti</dt><dd class="${dfRSinif(o.beklenti)}">${fmtR(o.beklenti)}</dd>
      </dl>
      <label class="df-p-alan"><span>Stratejiyi değiştir</span>
        <div class="df-satir-kutu"><select data-toplu-strateji>${dfStratejiSecenekleri("")}</select>
        <button type="button" class="dg dg-birincil" data-toplu-ata ${dfSaltOkunur() ? "disabled" : ""}>Ata</button></div></label>
      ${p.onay === "sil" ? `
        <div class="df-onay" role="alertdialog" aria-label="Silme onayı">
          <p>${k} işlem defterden silinsin mi? Geri alınamaz.</p>
          <div class="df-p-eylemler"><button type="button" class="dg dg-tehlike" data-toplu-sil-onay>${k} işlemi sil</button><button type="button" class="dg" data-vazgec>Vazgeç</button></div>
        </div>` : `
        <div class="df-p-eylemler">
          <button type="button" class="dg dg-sade dg-tehlike-yazi" data-toplu-sil ${dfSaltOkunur() ? "disabled" : ""}>İşaretlileri sil</button>
          <button type="button" class="dg dg-sade" data-birak-p>İşaretleri kaldır</button>
        </div>`}
      <p class="df-p-ipucu">İşaretli işlemler yalnızca süzgece uyanlardan olur; süzgeç değişince görünmeyenlerin işareti kalkar.</p>
    </div>`;
}

// ─── Strateji ────────────────────────────────────────────────────────────────
function dfPanelStrateji(p) {
  const s = p.id ? dfStrateji(p.id) : null;
  const bagli = s ? df.islemler.filter((i) => i.stratejiId === String(s.id)) : [];
  const o = dfOzet(bagli, { sirali: true });
  const ro = dfSaltOkunur() ? "disabled" : "";
  return dfPanelBas(s ? kacis(s.ad) : "Yeni strateji", s?.arsiv ? '<span class="df-etiket">arşivde</span>' : "") + `
    <form class="df-p-govde df-form" data-strateji-form novalidate autocomplete="off">
      <label class="df-p-alan"><span>Ad</span><input name="ad" data-ilk placeholder="Wyckoff Spring" value="${kacis(s?.ad || "")}" ${ro}></label>
      <div class="df-ikili">
        <label class="df-p-alan"><span>Hipotez kartı <span class="df-sessiz">isteğe bağlı</span></span><input name="kart" placeholder="H-004" value="${kacis(s?.kart || "")}" class="df-buyuk" ${ro}></label>
      </div>
      <label class="df-p-alan"><span>Kısa açıklama <span class="df-sessiz">isteğe bağlı</span></span><input name="aciklama" placeholder="Düşüş sonrası range dibinin altına iğne + içeri kapanış" value="${kacis(s?.aciklama || "")}" ${ro}></label>
      <label class="df-p-alan"><span>Kurallar ve notlar</span><textarea name="kural" rows="7" placeholder="Giriş koşulu, stop yeri, hedef, geçersiz sayılan durumlar…" ${ro}>${kacis(s?.kural || "")}</textarea></label>
      <p class="df-form-hata" data-form-hata role="alert" hidden></p>
      <div class="df-p-eylemler"><button type="submit" class="dg dg-birincil" ${ro}>${s ? "Kaydet" : "Strateji ekle"}</button>
        <button type="button" class="dg dg-sade" data-kapat>Vazgeç</button></div>
      ${s ? `
        <dl class="df-p-alanlar df-p-kisa">
          <dt>Bağlı işlem</dt><dd>${bagli.length}</dd>
          <dt>Net R</dt><dd class="${dfRSinif(o.netToplam)}">${bagli.length ? fmtR(o.netToplam) : "—"}</dd>
          <dt>Beklenti</dt><dd class="${dfRSinif(o.beklenti)}">${fmtR(o.beklenti)}</dd>
        </dl>
        <div class="df-p-eylemler">
          <button type="button" class="dg" data-strateji-suz>Yalnız bunu göster</button>
          <button type="button" class="dg" data-strateji-arsiv ${ro}>${s.arsiv ? "Arşivden çıkar" : "Arşivle"}</button>
          <button type="button" class="dg dg-sade dg-tehlike-yazi" data-strateji-sil ${ro}>Sil</button>
        </div>
        ${p.onay === "sil" ? (bagli.length || df.depo.ham.islemler.some((k) => k && String(k.stratejiId) === String(s.id))
          ? `<div class="df-onay"><p>Bu stratejiye bağlı ${bagli.length} işlem var. Önce onları başka stratejiye taşı (İşlemler'de işaretle, Toplu işlem) ya da stratejiyi arşivle: arşivdeki strateji süzgeçte ve formda gizlenir, işlemleri yerinde kalır.</p>
             <div class="df-p-eylemler"><button type="button" class="dg" data-vazgec>Tamam</button></div></div>`
          : `<div class="df-onay" role="alertdialog" aria-label="Silme onayı"><p>“${kacis(s.ad)}” silinsin mi? Geri alınamaz.</p>
             <div class="df-p-eylemler"><button type="button" class="dg dg-tehlike" data-strateji-sil-onay>Sil</button><button type="button" class="dg" data-vazgec>Vazgeç</button></div></div>`) : ""}
        <p class="df-p-ipucu">Arşivdeki strateji süzgeçte ve işlem formunda gizlenir; karşılaştırmada "Arşivdekileri göster" ile görünür. Replay'in strateji listesi şimdilik arşivdekileri de gösterir.</p>` : ""}
    </form>`;
}

function dfStratejiKaydet(form) {
  const p = df.panel, ad = form.elements.ad.value.trim(), kart = form.elements.kart.value.trim().toUpperCase();
  const aciklama = form.elements.aciklama.value.trim(), kural = form.elements.kural.value.trim();
  const hata = (m) => { const k = form.querySelector("[data-form-hata]"); k.textContent = m; k.hidden = false; };
  if (!ad) return hata("Stratejiye bir ad ver.");
  const ayni = df.stratejiler.find((s) => s.ad.toLocaleLowerCase("tr") === ad.toLocaleLowerCase("tr") && String(s.id) !== String(p.id ?? ""));
  if (ayni) return hata("Bu adda bir strateji zaten var.");
  let yeniKimlik = null;
  const ok = dfDegistir((ham) => {
    if (p.id) {
      const s = ham.stratejiler.find((x) => x && String(x.id) === String(p.id));
      if (!s) return false;
      Object.assign(s, { ad, kart, aciklama });
      if (kural) s.kural = kural; else delete s.kural;
    } else {
      const s = { id: yeniId(), ad, kart, aciklama };
      if (kural) s.kural = kural;
      ham.stratejiler.push(s);
      yeniKimlik = s.id;
    }
  });
  if (!ok) return;
  bildir(p.id ? "Strateji güncellendi." : "Strateji eklendi.");
  if (yeniKimlik) dfPanelAc({ tur: "strateji", id: yeniKimlik });
}

// ─── İçe aktarma ─────────────────────────────────────────────────────────────
function dfPanelAktar(p) {
  const d = p.dosya, mevcut = dfDepoOku();
  const plan = dfIcePlan(mevcut.ham, d, p.kip);
  const gecersiz = d.gecersiz.length ? `<p class="df-uyari-ic">${d.gecersiz.length} kayıt geçersiz, alınmayacak (${kacis([...new Set(d.gecersiz.map((g) => g.hata))].slice(0, 3).join(", "))}).</p>` : "";
  const ozet = p.kip === "degistir"
    ? `<p>Şu anki <b>${mevcut.durum === "bozuk" ? "okunamayan kayıt" : `${plan.silinecekIslem} işlem ve ${plan.silinecekStrateji} strateji`}</b> silinir; yerine dosyadaki <b>${plan.yeniIslem} işlem ve ${plan.yeniStrateji} strateji</b> yüklenir.${plan.tekrarIslem ? ` Dosyada kimliği tekrar eden ${plan.tekrarIslem} işlem alınmaz.` : ""}</p>
       <button type="button" class="dg dg-kucuk" data-onceki-indir>${mevcut.durum === "bozuk" ? "Önce okunamayan kaydı indir" : "Önce şu anki defteri indir"}</button>`
    : `<p><b>${plan.yeniIslem}</b> yeni işlem eklenir; <b>${plan.tekrarIslem}</b> işlem atlanır: kimliği defterde zaten var ya da dosyada tekrar ediyor.</p>
       <p>${plan.yeniStrateji ? `<b>${plan.yeniStrateji}</b> yeni strateji eklenir.` : "Yeni strateji yok."}${plan.eslesenStrateji ? ` Adı aynı ${plan.eslesenStrateji} strateji yeniden eklenmez; işlemleri mevcut olana bağlanır.` : ""}</p>
       <p class="df-sessiz">Defterdeki hiçbir şey silinmez ya da değişmez.</p>`;
  return dfPanelBas("İçe aktar") + `
    <div class="df-p-govde">
      <p class="df-p-dosya">${kacis(p.ad)}</p>
      <p>Dosyada ${d.islemler.length + d.gecersiz.length} işlem ve ${d.stratejiler.length} strateji var.</p>
      ${gecersiz}
      <fieldset class="df-p-alan"><legend>Nasıl yüklensin?</legend>
        <div class="df-bolumlu">
          <label><input type="radio" name="kip" value="birlestir" ${p.kip === "birlestir" ? "checked" : ""} ${mevcut.durum === "bozuk" ? "disabled" : ""}><span>Birleştir</span></label>
          <label><input type="radio" name="kip" value="degistir" ${p.kip === "degistir" ? "checked" : ""}><span>Değiştir</span></label>
        </div></fieldset>
      <div class="df-aktar-ozet${p.kip === "degistir" ? " df-aktar-tehlike" : ""}">${ozet}</div>
      <div class="df-p-eylemler">
        <button type="button" class="dg ${p.kip === "degistir" ? "dg-tehlike" : "dg-birincil"}" data-aktar-onay>${p.kip === "degistir" ? "Defteri değiştir" : "Birleştir"}</button>
        <button type="button" class="dg dg-sade" data-kapat>Vazgeç</button>
      </div>
    </div>`;
}

// ─── Okunamayan kayıtlar ─────────────────────────────────────────────────────
function dfPanelBozuk() {
  const ham = (v) => { let s; try { s = JSON.stringify(v); } catch { s = String(v); } return s && s.length > 240 ? s.slice(0, 240) + "…" : s; };
  return dfPanelBas("Okunamayan kayıtlar") + `
    <div class="df-p-govde">
      <p>Bu kayıtlar depoda olduğu gibi duruyor ve dışa aktarılan yedeğe giriyor; hesaplara ve tabloya katılmıyor. Silinmedi.</p>
      <ol class="df-bozuk-liste">${df.bozuk.map((b) => `<li><div><b>${b.sira + 1}. kayıt</b>: ${kacis(b.hata)}</div><pre>${kacis(ham(b.ham))}</pre></li>`).join("")}</ol>
    </div>`;
}

// ─── Olaylar ─────────────────────────────────────────────────────────────────
function dfPanelDinle(el) {
  el.dataset.dinliyor = "1";
  el.addEventListener("click", (e) => {
    const t = e.target, p = df.panel;
    if (!p) return;
    const b = (s) => t.closest(s);
    if (b("[data-kapat]") || b("[data-vazgec-form]")) return dfPanelKapat();
    if (b("[data-vazgec]")) { p.onay = null; return dfPanelCiz({ odak: false }); }
    // İşlem
    if (b("[data-duzenle]")) return dfPanelAc({ tur: "form", id: p.id });
    if (b("[data-sil]")) { p.onay = "sil"; dfPanelCiz({ odak: false }); return el.querySelector("[data-sil-onay]")?.focus(); }
    if (b("[data-sil-onay]")) {
      const liste = dfTabloSirali(), k = liste.findIndex((i) => i.id === p.id), sonraki = liste[k + 1] || liste[k - 1] || null;
      const ok = dfDegistir((ham) => { const s = dfHamSira(ham, p.id); if (s < 0) return false; ham.islemler.splice(s, 1); });
      if (!ok) return;
      bildir("İşlem silindi.", "info");
      df.secim.delete(p.id);
      if (sonraki && dfIslem(sonraki.id)) { df.imlec = sonraki.id; dfPanelAc({ tur: "islem", id: sonraki.id }); } else dfPanelKapat();
      return;
    }
    // Toplu
    if (b("[data-toplu-ata]")) {
      const v = el.querySelector("[data-toplu-strateji]").value, idler = new Set(df.secim);
      const ok = dfDegistir((ham) => {
        let say = 0;
        ham.islemler.forEach((k, s) => { if (k && idler.has(String(k.id)) && s === dfHamSira(ham, String(k.id))) { k.stratejiId = v; say++; } });
        return say > 0 ? undefined : false;
      });
      if (ok) bildir(`${idler.size} işlemin stratejisi değişti: ${v ? dfStrateji(v)?.ad || "" : "Stratejisiz"}.`);
      return;
    }
    if (b("[data-toplu-sil]")) { p.onay = "sil"; dfPanelCiz({ odak: false }); return el.querySelector("[data-toplu-sil-onay]")?.focus(); }
    if (b("[data-toplu-sil-onay]")) {
      const idler = new Set(df.secim);
      const ok = dfDegistir((ham) => {
        const sil = new Set([...idler].map((id) => dfHamSira(ham, id)).filter((s) => s >= 0));
        if (!sil.size) return false;
        ham.islemler = ham.islemler.filter((_, s) => !sil.has(s));
      });
      if (ok) { bildir(`${idler.size} işlem silindi.`, "info"); df.secim.clear(); dfTabloDurumYaz(); dfPanelKapat(); }
      return;
    }
    if (b("[data-birak-p]")) { df.secim.clear(); dfTabloDurumYaz(); return dfPanelKapat(); }
    // Strateji
    if (b("[data-strateji-suz]")) return dfSuzgecKur1({ strateji: String(p.id) }, { ayniysaKaldir: false });
    if (b("[data-strateji-arsiv]")) {
      const s = dfStrateji(p.id), arsivle = !s.arsiv;
      if (dfDegistir((ham) => { const x = ham.stratejiler.find((y) => y && String(y.id) === String(p.id)); if (!x) return false; if (arsivle) x.arsiv = true; else delete x.arsiv; })) {
        bildir(arsivle ? "Strateji arşivlendi." : "Strateji arşivden çıktı.", "info");
      }
      return;
    }
    if (b("[data-strateji-sil]")) { p.onay = "sil"; return dfPanelCiz({ odak: false }); }
    if (b("[data-strateji-sil-onay]")) {
      // Eski kural: bağlı işlemi olan strateji silinmez (okunamayan kayıtlara da bakılır).
      const ok = dfDegistir((ham) => {
        if (ham.islemler.some((k) => k && String(k.stratejiId) === String(p.id))) return false;
        ham.stratejiler = ham.stratejiler.filter((x) => !(x && String(x.id) === String(p.id)));
      });
      if (ok) { bildir("Strateji silindi.", "info"); dfPanelKapat(); }
      return;
    }
    // İçe aktarma
    if (b("[data-onceki-indir]")) return dfSaltOkunur() ? dfHamIndir() : dfDisaAktar();
    if (b("[data-aktar-onay]")) { if (dfIceAktarUygula(p.dosya, p.kip)) dfPanelKapat(); return; }
  });
  el.addEventListener("change", (e) => {
    const p = df.panel;
    if (!p) return;
    if (e.target.matches("[data-p-strateji]")) {
      const v = e.target.value;
      df.panelSabit = true;
      try {
        if (dfDegistir((ham) => { const s = dfHamSira(ham, p.id); if (s < 0) return false; ham.islemler[s].stratejiId = v; })) bildir("Strateji değişti.");
      } finally { df.panelSabit = false; }
    } else if (e.target.matches("[data-p-not]")) dfNotKaydet(p.id, e.target.value);
    else if (e.target.matches('[name="kip"]')) { p.kip = e.target.value; dfPanelCiz({ odak: false }); }
  });
  el.addEventListener("keydown", (e) => {
    if (e.target.matches("[data-p-not]") && e.key === "Enter" && (e.ctrlKey || e.metaKey)) { e.preventDefault(); dfNotKaydet(df.panel.id, e.target.value); }
    if (e.target.matches("[data-p-not]") && e.key === "Escape") { e.target.blur(); }
  });
  el.addEventListener("input", (e) => {
    if (e.target.matches("[data-p-not]")) { const d = el.querySelector("[data-not-durum]"); if (d) d.textContent = "Kaydetmek için kutudan çık ya da Ctrl+Enter."; }
  });
  el.addEventListener("submit", (e) => {
    if (e.target.matches("[data-strateji-form]")) { e.preventDefault(); dfStratejiKaydet(e.target); }
  });
}
