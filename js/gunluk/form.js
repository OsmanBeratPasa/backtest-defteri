"use strict";

// İşlem formu (yan panelin "form" kipi): yeni işlem, düzenleme ve "kapat" akışı. Kapatırken sonuç bölümü
// (çıkış fiyatı, plana uyum, hatalar, ders) en üste gelir ve işlem/plan bölümleri katlanır.
//
// Risk kutuları bağlı: miktar, risk tutarı, risk yüzdesi. En son yazılan kaynaktır; giriş, stop ya da hesap
// türü değişince öbür ikisi kaynaktan yeniden hesaplanır (gnRiskBagla). Kaydedilen: miktar + işlem anındaki bakiye.
//
// Ekran görüntüsü: Ctrl+V (form açıkken sayfanın herhangi bir yerinde) ya da dosya seçerek; seçili yuvaya
// (giriş anı / çıkış anı) eklenir. Resim eklendiği anda IndexedDB'ye yazılır; form kaydedilmeden bırakılırsa
// yeni eklenenler silinir, kaydedilince formdan çıkarılanlar silinir.

const gnForm = {
  islemId: null, kapat: false, kirli: false, onay: null,
  resimler: [], yeniler: new Set(), silinecek: new Set(),
  riskKaynak: null, aktifAn: "giris", denendi: false,
};

const gnSecimGrubu = (ad, secenekler, secili, { sinif = "", bosaltilabilir = false, etiket } = {}) =>
  `<div class="gn-secim ${sinif}" role="radiogroup" aria-label="${gnK(etiket)}"${bosaltilabilir ? " data-bosaltilabilir" : ""}>${secenekler.map(([d, a, ek = ""]) =>
    `<label class="gn-secim-oge ${ek}"><input type="radio" name="${ad}" value="${gnK(d)}"${d === secili ? " checked" : ""}><span>${a}</span></label>`).join("")}</div>`;

function gnEtiketCipleri(secili) {
  return gnDepo.etiketler().map((e) => `<label class="gn-cip gn-cip-secim"><input type="checkbox" name="hatalar" value="${gnK(e)}"${secili.includes(e) ? " checked" : ""}><span>${gnK(e)}</span></label>`).join("");
}

function gnStratejiAlani(i) {
  const liste = gnStratejiler();
  const serbestAdlar = [...new Set(gnDepo.veri.islemler.filter((x) => !x.stratejiId && x.stratejiAd).map((x) => x.stratejiAd))];
  const datalist = `<datalist id="gn-strateji-adlari">${serbestAdlar.map((a) => `<option value="${gnK(a)}">`).join("")}</datalist>`;
  if (!liste.length && !(i?.stratejiId)) {
    return `<input class="gn-girdi" name="stratejiSerbest" list="gn-strateji-adlari" value="${gnK(i?.stratejiAd || "")}" placeholder="Defter'de strateji yok; adını yaz" autocomplete="off">${datalist}`;
  }
  let secili = "";
  const silinmis = i?.stratejiId && !liste.some((s) => s.id === i.stratejiId);
  if (i?.stratejiId) secili = "id:" + i.stratejiId;
  else if (i?.stratejiAd) secili = "serbest";
  return `<select class="gn-girdi" name="strateji" data-girdi="form-strateji">
      <option value="">Stratejisiz</option>
      ${liste.map((s) => `<option value="id:${gnK(s.id)}"${secili === "id:" + s.id ? " selected" : ""}>${gnK(s.ad)}${s.kart ? " (" + gnK(s.kart) + ")" : ""}</option>`).join("")}
      ${silinmis ? `<option value="id:${gnK(i.stratejiId)}" selected>${gnK(i.stratejiAd || "Strateji")} (Defter'de yok)</option>` : ""}
      <option value="serbest"${secili === "serbest" ? " selected" : ""}>Başka (yaz)</option>
    </select>
    <input class="gn-girdi" name="stratejiSerbest" list="gn-strateji-adlari" value="${gnK(secili === "serbest" ? i.stratejiAd : "")}" placeholder="Strateji adı" autocomplete="off"${secili === "serbest" ? "" : " hidden"}>${datalist}`;
}

gnKayit.panel.form = {
  ciz(p, d) {
    const i = d.islemId ? gnDepo.islemBul(d.islemId) : null;
    const son = [...gnDepo.veri.islemler].sort((a, b) => b.olusturma - a.olusturma)[0];
    Object.assign(gnForm, {
      islemId: i?.id || null, kapat: !!(d.kapat && i && i.cikis == null), kirli: false, onay: null,
      resimler: i ? i.resimler.map((r) => ({ ...r })) : [], yeniler: new Set(), silinecek: new Set(),
      riskKaynak: i?.miktar != null ? "miktar" : null, denendi: false,
    });
    gnForm.aktifAn = gnForm.kapat || i?.cikis != null ? "cikis" : "giris";
    const k = gnForm.kapat;
    const simdi = gnSimdi();
    const girisZamani = i?.girisZamani || (d.gun && d.gun !== gnBugun() ? d.gun + "T" + simdi.slice(11) : simdi);
    const hesap = i?.hesap || gnDepo.ayar.sonHesap;
    const zd = i ? i.zd : son?.zd || "";
    const zdler = [...GN_ZAMAN_DILIMLERI, ...(zd && !GN_ZAMAN_DILIMLERI.includes(zd) ? [zd] : [])];
    const sonPariteler = gnSonPariteler(gnDepo.veri.islemler);
    const sayiKutusu = (ad, etiket, deger, ipucu = "", ek = "") => `<label class="gn-alan"><span class="gn-etiket">${etiket}</span>
      <input class="gn-girdi m-sayi" name="${ad}" inputmode="decimal" autocomplete="off" value="${gnGirdiSayi(deger)}" placeholder="${ipucu}" ${ek}></label>`;
    const yazi = (ad, etiket, deger, ipucu, satir = 2) => `<label class="gn-alan"><span class="gn-etiket">${etiket}</span>
      <textarea class="gn-girdi" name="${ad}" rows="${satir}" placeholder="${ipucu}">${gnK(deger || "")}</textarea></label>`;
    const h = i ? gnIslemHesapla(i) : null;
    const baslik = k ? "İşlemi kapat" : i ? "İşlemi düzenle" : "Yeni işlem";
    const alt = i ? `${gnK(i.parite)} ${i.yon === "long" ? "Long" : "Short"}, ${gnFmtZaman(i.girisZamani)}` : "";
    const ozetSatiri = i ? `<span class="gn-bolum-ozet">${gnK(i.parite)} ${i.yon === "long" ? "Long" : "Short"}, giriş ${fmtFiyat(i.giris)}, stop ${fmtFiyat(i.stop)}</span>` : "";

    p.innerHTML = gnPanelBas(gnGeriDugmesi("form-vazgec"), baslik, alt) + `
    <form id="gn-form" class="gn-form${k ? " gn-form-kapat" : ""}" novalidate autocomplete="off">
      <div class="gn-panel-ic gn-form-ic">
        <details class="gn-form-bolum gn-bolum-islem"${k ? "" : " open"}>
          <summary><h3>İşlem</h3>${k ? ozetSatiri : ""}</summary>
          <div class="gn-izgara-2">
            <label class="gn-alan"><span class="gn-etiket">Giriş zamanı</span>
              <input class="gn-girdi m-sayi" type="datetime-local" name="girisZamani" value="${girisZamani}" required></label>
            <div class="gn-alan"><span class="gn-etiket">Hesap</span>
              ${gnSecimGrubu("hesap", GN_HESAPLAR.map((x) => [x, GN_HESAP_ADI[x]]), hesap, { etiket: "Hesap türü" })}</div>
          </div>
          <div class="gn-izgara-2">
            <label class="gn-alan"><span class="gn-etiket">Parite</span>
              <input class="gn-girdi gn-buyuk-harf" name="parite" value="${gnK(i?.parite || "")}" placeholder="BTCUSDT" maxlength="32" autocomplete="off" spellcheck="false"></label>
            <div class="gn-alan"><span class="gn-etiket">Yön</span>
              ${gnSecimGrubu("yon", [["long", "Long", "gn-secim-long"], ["short", "Short", "gn-secim-short"]], i?.yon || "long", { etiket: "Yön" })}</div>
          </div>
          ${sonPariteler.length ? `<div class="gn-son-pariteler" aria-label="Son kullanılan pariteler">${sonPariteler.map((x) =>
            `<button type="button" class="gn-cip gn-cip-dugme" data-is="form-parite" data-parite="${gnK(x)}">${gnK(x)}</button>`).join("")}</div>` : ""}
          <div class="gn-izgara-3">
            ${sayiKutusu("giris", "Giriş", i?.giris, "67250")}
            ${sayiKutusu("stop", "İlk stop", i?.stop, "66100")}
            ${sayiKutusu("hedef", "Hedef", i?.hedef, "69550")}
          </div>
          <div class="gn-izgara-3 gn-risk">
            ${sayiKutusu("miktar", "Miktar", i?.miktar, "0,05", 'data-risk="miktar"')}
            ${sayiKutusu("riskTutar", `Risk (${gnK(gnDepo.ayar.paraBirimi)})`, h?.riskTutar != null ? Number(h.riskTutar.toFixed(2)) : null, "50", 'data-risk="tutar"')}
            ${sayiKutusu("riskYuzde", "Risk %", h?.riskYuzde != null ? Number(h.riskYuzde.toFixed(3)) : null, "0,5", 'data-risk="yuzde"')}
          </div>
          <p class="gn-ipucu" id="gn-bakiye-ipucu"></p>
          <div class="gn-izgara-2">
            <div class="gn-alan"><span class="gn-etiket">Strateji</span>${gnStratejiAlani(i)}</div>
            <label class="gn-alan"><span class="gn-etiket">Zaman dilimi</span>
              <select class="gn-girdi" name="zd"><option value="">—</option>${zdler.map((z) => `<option${z === zd ? " selected" : ""}>${gnK(z)}</option>`).join("")}</select></label>
          </div>
        </details>

        <details class="gn-form-bolum gn-bolum-plan"${k ? "" : " open"}>
          <summary><h3>Plan</h3>${k && i?.planNeden ? `<span class="gn-bolum-ozet">${gnK(i.planNeden.slice(0, 60))}</span>` : ""}</summary>
          ${yazi("planNeden", "Neden giriyorum", i?.planNeden, "Setup, bağlam, tetik…")}
          ${yazi("planGecersizlik", "Geçersizlik nerede", i?.planGecersizlik, "Hangi fiyat ya da olay bu fikri bozar?")}
          <div class="gn-alan"><span class="gn-etiket">Giriş kalitesi</span>
            ${gnSecimGrubu("girisKalite", [1, 2, 3, 4, 5].map((x) => [String(x), String(x)]), i?.girisKalite ? String(i.girisKalite) : "", { sinif: "gn-secim-puan", bosaltilabilir: true, etiket: "Giriş kalitesi, 1 ile 5 arası" })}</div>
          <div class="gn-alan"><span class="gn-etiket">Duygu durumu</span>
            ${gnSecimGrubu("duygu", GN_DUYGULAR.map((x) => [x, GN_DUYGU_ADI[x]]), i?.duygu || "", { sinif: "gn-secim-cip", bosaltilabilir: true, etiket: "Duygu durumu" })}</div>
        </details>

        <details class="gn-form-bolum gn-bolum-sonuc" open>
          <summary><h3>Sonuç</h3>${!k && !i?.cikis ? `<span class="gn-bolum-ozet">boş bırakırsan işlem açık kalır</span>` : ""}</summary>
          <div class="gn-izgara-2">
            ${sayiKutusu("cikis", "Çıkış fiyatı", i?.cikis, k ? "" : "boş: açık")}
            <label class="gn-alan"><span class="gn-etiket">Çıkış zamanı</span>
              <input class="gn-girdi m-sayi" type="datetime-local" name="cikisZamani" value="${i?.cikisZamani || (k ? simdi : "")}"></label>
          </div>
          <div class="gn-izgara-2">
            ${sayiKutusu("maliyet", `Maliyet (${gnK(gnDepo.ayar.paraBirimi)})`, i?.maliyet, "komisyon, swap")}
            <div class="gn-alan"><span class="gn-etiket">Plana uydum mu</span>
              ${gnSecimGrubu("planaUyum", GN_UYUMLAR.map((x) => [x, GN_UYUM_ADI[x]]), i?.planaUyum || "", { bosaltilabilir: true, etiket: "Plana uydum mu" })}</div>
          </div>
          <div class="gn-alan"><span class="gn-etiket">Hatalar</span>
            <div class="gn-cipler" id="gn-form-etiketler">${gnEtiketCipleri(i?.hatalar || [])}</div>
            <div class="gn-etiket-ekle"><input class="gn-girdi" id="gn-yeni-etiket" placeholder="Kendi etiketin" maxlength="40" aria-label="Yeni hata etiketi">
              <button type="button" class="gn-dugme" data-is="form-etiket-ekle">Etiket ekle</button></div>
          </div>
          ${yazi("ders", "İşlem sonrası ders", i?.ders, "Bir dahaki sefere neyi aynı, neyi farklı yaparsın?", 3)}
        </details>

        <details class="gn-form-bolum gn-bolum-resim" open>
          <summary><h3>Ekran görüntüleri</h3></summary>
          <div id="gn-form-resimler"></div>
        </details>
      </div>
      <div class="gn-panel-alt gn-form-alt">
        <div class="gn-onizleme m-sayi" id="gn-onizleme" aria-live="polite"></div>
        <p class="gn-hata-metni" id="gn-form-hata" hidden></p>
        <div class="gn-dugmeler" id="gn-form-dugmeler"></div>
      </div>
    </form>`;
    gnFormResimCiz();
    gnFormDugmeCiz();
    gnFormOnizle();
    const f = document.getElementById("gn-form");
    dinle(f, "submit", (e) => { e.preventDefault(); gnFormKaydet(); }, "gunluk-form");
    dinle(f, "input", (e) => gnFormGirdi(e), "gunluk-form");
    dinle(f, "change", (e) => { if (e.target.name === "hesap" || e.target.name === "strateji") gnFormGirdi(e); }, "gunluk-form");
    dinle(f, "keydown", (e) => {
      if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) { e.preventDefault(); gnFormKaydet(); }
      else if (e.key === "Enter" && e.target.id === "gn-yeni-etiket") { e.preventDefault(); gnIsler["form-etiket-ekle"](); }
    }, "gunluk-form");
    // Seçili seçeneğe yeniden tıklamak seçimi kaldırır (giriş kalitesi, duygu, plana uyum isteğe bağlı).
    dinle(f, "pointerdown", (e) => {
      const lbl = e.target.closest("[data-bosaltilabilir] label");
      if (lbl) lbl.dataset.onceSecili = lbl.querySelector("input").checked ? "1" : "";
    }, "gunluk-form");
    dinle(f, "click", (e) => {
      const lbl = e.target.closest("[data-bosaltilabilir] label");
      if (!lbl || e.target.tagName !== "INPUT") return;
      if (lbl.dataset.onceSecili === "1") { e.target.checked = false; gnFormGirdi({ target: e.target }); }
      lbl.dataset.onceSecili = "";
    }, "gunluk-form");
    const odak = k ? f.elements.cikis : i ? null : f.elements.parite;
    odak?.focus();
  },
  // Başka bir kipe geçmeden önce sorulur. Kaydedilmemiş değişiklik varsa sayfa içi onay gösterilir.
  ayrilabilir(hedef) {
    if (!gnForm.kirli) return true;
    gnForm.onay = hedef;
    gnFormDugmeCiz();
    document.querySelector('[data-is="form-birak"]')?.focus();
    return false;
  },
  birak() {
    if (gnForm.yeniler.size) gnResim.sil([...gnForm.yeniler]).catch(() => {});
    gnForm.yeniler = new Set();
    gnForm.kirli = false;
  },
  resimListesi: () => gnForm.resimler,
  yapistir(e) {
    const dosyalar = [...(e.clipboardData?.items || [])].filter((x) => x.kind === "file" && /^image\//.test(x.type)).map((x) => x.getAsFile()).filter(Boolean);
    if (!dosyalar.length) return;
    e.preventDefault();
    return gnFormResimEkle(dosyalar, gnForm.aktifAn);
  },
};

function gnFormDugmeCiz() {
  const k = document.getElementById("gn-form-dugmeler");
  if (!k) return;
  if (gnForm.onay) {
    k.innerHTML = `<p class="gn-onay-metni">Kaydedilmemiş değişiklikler var${gnForm.yeniler.size ? `; eklenen ${gnForm.yeniler.size} resim de silinecek` : ""}.</p>
      <button type="button" class="gn-dugme gn-dugme-tehlike" data-is="form-birak">Kaydetmeden çık</button>
      <button type="button" class="gn-dugme" data-is="form-don">Forma dön</button>`;
    return;
  }
  k.innerHTML = `<button type="submit" class="gn-dugme gn-dugme-ana">${gnForm.kapat ? "İşlemi kapat" : "Kaydet"}</button>
    <button type="button" class="gn-dugme" data-is="form-vazgec">Vazgeç</button>
    <span class="gn-ipucu gn-sag">Ctrl+Enter</span>`;
}

// ─── Okuma ve önizleme ───────────────────────────────────────────────────────
function gnFormBakiye(f, hesap) {
  const i = gnForm.islemId ? gnDepo.islemBul(gnForm.islemId) : null;
  return i?.bakiye && i.hesap === hesap ? i.bakiye : gnDepo.ayar.bakiye[hesap];
}

// Formdaki değerler → { islem, hata }. Sayı olmayan kutu hata verir; boş kutu null'dur.
function gnFormOku() {
  const f = document.getElementById("gn-form");
  const el = f.elements;
  const sayilar = {};
  const adlar = { giris: "Giriş", stop: "Stop", hedef: "Hedef", cikis: "Çıkış", maliyet: "Maliyet", miktar: "Miktar", riskTutar: "Risk", riskYuzde: "Risk %" };
  let hata = null;
  for (const [ad, etiket] of Object.entries(adlar)) {
    const x = gnOkuSayi(el[ad].value);
    if (Number.isNaN(x)) { hata ||= `${etiket} bir sayı olmalı.`; sayilar[ad] = null; } else sayilar[ad] = x;
  }
  const hesap = el.hesap.value || null;
  const sv = el.strateji ? el.strateji.value : "serbest";
  const serbest = (el.stratejiSerbest?.value || "").trim();
  let stratejiId = "", stratejiAd = "";
  if (sv.startsWith("id:")) {
    stratejiId = sv.slice(3);
    stratejiAd = gnStratejiler().find((s) => s.id === stratejiId)?.ad || (gnDepo.islemBul(gnForm.islemId)?.stratejiAd ?? "");
  } else if (sv === "serbest") stratejiAd = serbest;
  const bakiye = gnFormBakiye(f, hesap);
  const risk = gnRiskBagla({ giris: sayilar.giris, stop: sayilar.stop, miktar: sayilar.miktar, riskTutar: sayilar.riskTutar, riskYuzde: sayilar.riskYuzde, bakiye },
    gnForm.riskKaynak || (sayilar.miktar != null ? "miktar" : sayilar.riskTutar != null ? "tutar" : sayilar.riskYuzde != null ? "yuzde" : null));
  const once = gnForm.islemId ? gnDepo.islemBul(gnForm.islemId) : null;
  const islem = {
    id: gnForm.islemId || gnYeniId(),
    olusturma: once?.olusturma || Date.now(),
    girisZamani: el.girisZamani.value,
    parite: el.parite.value.trim().toLocaleUpperCase("tr"),
    yon: el.yon.value,
    giris: sayilar.giris, stop: sayilar.stop, hedef: sayilar.hedef,
    miktar: risk.miktar, bakiye: risk.miktar != null ? bakiye ?? null : null,
    maliyet: sayilar.maliyet,
    cikis: sayilar.cikis, cikisZamani: el.cikisZamani.value || null,
    stratejiId, stratejiAd, zd: el.zd.value, hesap,
    planNeden: el.planNeden.value, planGecersizlik: el.planGecersizlik.value, ders: el.ders.value,
    planaUyum: el.planaUyum.value || null,
    girisKalite: el.girisKalite.value ? Number(el.girisKalite.value) : null,
    duygu: el.duygu.value || null,
    hatalar: [...f.querySelectorAll('input[name="hatalar"]:checked')].map((x) => x.value),
    resimler: gnForm.resimler.map((r) => ({ id: r.id, an: r.an })),
  };
  return { islem, hata: hata || gnIslemHatasi(islem), risk, bakiye };
}

function gnFormGirdi(e) {
  const t = e.target;
  if (!t || t.id === "gn-yeni-etiket") return;
  gnForm.kirli = true;
  if (t.dataset?.risk) {
    gnForm.riskKaynak = t.value.trim() ? t.dataset.risk : null;
    // Kaynak kutu boşaltıldıysa ondan hesaplanmış öbür ikisi de boşalır.
    if (!gnForm.riskKaynak) document.querySelectorAll("#gn-form [data-risk]").forEach((k) => { if (k !== t) k.value = ""; });
  }
  if (t.name === "strateji") {
    const s = document.querySelector('#gn-form [name="stratejiSerbest"]');
    if (s) { s.hidden = t.value !== "serbest"; if (!s.hidden) s.focus(); }
  }
  gnFormOnizle(t);
}

// Risk kutularını kaynaktan doldurur ve alttaki özeti yazar. kaynakKutu: kullanıcının şu an yazdığı kutu (ona dokunulmaz).
function gnFormOnizle(kaynakKutu = null) {
  const f = document.getElementById("gn-form");
  if (!f) return;
  const { islem, hata, risk, bakiye } = gnFormOku();
  const el = f.elements;
  if (gnForm.riskKaynak) {
    const yaz = (ad, x, ondalik) => { if (el[ad] !== kaynakKutu && el[ad].dataset.risk !== gnForm.riskKaynak) el[ad].value = gnGirdiSayi(x, ondalik); };
    yaz("miktar", risk.miktar, 8); yaz("riskTutar", risk.riskTutar, 2); yaz("riskYuzde", risk.riskYuzde, 3);
  }
  const ipucu = document.getElementById("gn-bakiye-ipucu");
  if (ipucu) {
    const hesapAdi = GN_HESAP_ADI[islem.hesap] || "";
    ipucu.innerHTML = bakiye
      ? `${hesapAdi} bakiyesi <span class="m-sayi">${gnFmtTutar(bakiye, false)}</span>. Üç kutudan birini yaz, öbürleri hesaplanır.`
      : `${hesapAdi} bakiyesi girilmemiş; risk yüzdesi hesaplanmaz. <button type="button" class="gn-bag" data-is="panel-ayar">Bakiyeyi gir</button>`;
  }
  const h = islem.giris > 0 && islem.stop > 0 && Math.abs(islem.giris - islem.stop) > 0 ? gnIslemHesapla({ ...islem, cikis: islem.cikis > 0 ? islem.cikis : null }) : null;
  const ters = h && (islem.yon === "long" ? islem.stop >= islem.giris : islem.stop <= islem.giris);
  const oge = (ad, deger, sinif = "") => `<span class="gn-onizleme-oge"><span class="gn-etiket">${ad}</span><b class="${sinif}">${deger}</b></span>`;
  document.getElementById("gn-onizleme").innerHTML = !h || ters
    ? `<span class="gn-soluk">${ters ? (islem.yon === "long" ? "Long'da stop girişin altında olmalı." : "Short'ta stop girişin üstünde olmalı.") : "Giriş ve stopu yazınca R burada hesaplanır."}</span>`
    : oge("R:R", gnFmtRR(h.planRR)) +
      oge("Risk", h.riskTutar != null ? `${gnFmtTutar(h.riskTutar, false)}${h.riskYuzde != null ? ` (${gnFmtYuzde(h.riskYuzde)})` : ""}` : "—") +
      oge("Sonuç", h.acik ? "açık" : `${fmtR(h.netR)}${h.pnl != null ? `, ${gnFmtTutar(h.pnl)}` : ""}`, h.acik ? "gn-acik-yazi" : gnRenk(h.netR)) +
      oge("Süre", gnFmtSure(h.sure));
  const hk = document.getElementById("gn-form-hata");
  if (gnForm.denendi && hata) { hk.textContent = hata; hk.hidden = false; } else hk.hidden = true;
}

function gnFormKaydet() {
  gnErteleBitir();
  gnForm.denendi = true;
  const { islem, hata } = gnFormOku();
  if (hata) { gnFormOnizle(); document.getElementById("gn-form-hata")?.scrollIntoView({ block: "nearest" }); return; }
  const yeniMi = !gnForm.islemId;
  const kapaniyor = gnForm.kapat;
  const kayit = gnDepo.islemKaydet(islem);
  if (!kayit) return;
  if (gnForm.silinecek.size) gnResim.sil([...gnForm.silinecek]).catch(() => {});
  gnForm.yeniler = new Set(); gnForm.silinecek = new Set(); gnForm.kirli = false;
  if (kayit.hesap) gnDepo.ayarYaz({ sonHesap: kayit.hesap });
  bildir(kapaniyor ? `İşlem kapatıldı: ${fmtR(gnIslemHesapla(kayit).netR)}.` : yeniMi ? "İşlem kaydedildi." : "Değişiklikler kaydedildi.");
  gnPanelAc("detay", { islemId: kayit.id, gun: gnGun(kayit.girisZamani) });
}

// ─── Resimler ────────────────────────────────────────────────────────────────
function gnFormResimCiz() {
  const kap = document.getElementById("gn-form-resimler");
  if (!kap) return;
  const yuva = (an, ad) => {
    const l = gnForm.resimler.filter((r) => r.an === an);
    const aktif = gnForm.aktifAn === an;
    return `<div class="gn-yuva${aktif ? " gn-yuva-aktif" : ""}" data-yuva="${an}">
      <div class="gn-yuva-bas"><button type="button" class="gn-yuva-sec" data-is="form-yuva" data-an="${an}" aria-pressed="${aktif}">${ad}</button>
        <span class="gn-ipucu">${aktif ? "Ctrl+V buraya yapıştırır" : "yapıştırmak için seç"}</span></div>
      <div class="gn-kucukler">${l.map((r) => `<span class="gn-kucuk-kap">
          <button type="button" class="gn-kucuk" data-is="resim-ac" data-resim="${gnK(r.id)}" aria-label="${ad} ekran görüntüsünü büyüt"><img alt="" data-kucuk-id="${gnK(r.id)}"></button>
          <button type="button" class="gn-kucuk-sil" data-is="form-resim-sil" data-resim="${gnK(r.id)}" aria-label="Resmi kaldır">×</button></span>`).join("")}
        <label class="gn-kucuk gn-kucuk-ekle"><input type="file" accept="image/*" multiple data-degisim="form-dosya" data-an="${an}" hidden><span>Dosya seç</span></label>
      </div>
    </div>`;
  };
  kap.innerHTML = yuva("giris", "Giriş anı") + yuva("cikis", "Çıkış anı");
  gnKucukleriYukle(kap);
  kap.querySelectorAll(".gn-yuva").forEach((y) => {
    dinle(y, "dragover", (e) => { e.preventDefault(); y.classList.add("gn-yuva-surukle"); }, "gunluk-form");
    dinle(y, "dragleave", () => y.classList.remove("gn-yuva-surukle"), "gunluk-form");
    dinle(y, "drop", (e) => {
      e.preventDefault();
      y.classList.remove("gn-yuva-surukle");
      const l = [...(e.dataTransfer?.files || [])].filter((x) => /^image\//.test(x.type));
      if (l.length) return gnFormResimEkle(l, y.dataset.yuva);
    }, "gunluk-form");
  });
}

async function gnFormResimEkle(dosyalar, an) {
  let eklenen = 0;
  for (const d of dosyalar) {
    try {
      const r = await gnResim.ekle(d);
      gnForm.resimler.push({ id: r.id, an });
      gnForm.yeniler.add(r.id);
      eklenen++;
    } catch (e) { bildir(e.message, "error"); }
  }
  if (eklenen) {
    gnForm.kirli = true;
    gnForm.aktifAn = an;
    gnFormResimCiz();
    bildir(`${eklenen} ekran görüntüsü eklendi (${an === "cikis" ? "çıkış" : "giriş"} anı).`);
  }
}

Object.assign(gnIsler, {
  "form-vazgec"() {
    const geri = gnForm.islemId ? { kip: "detay", ek: { islemId: gnForm.islemId, gun: gn.panel.gun } } : { kip: "gun", ek: { gun: gn.panel.gun || gnBugun() } };
    gnPanelAc(geri.kip, geri.ek);
  },
  "form-birak"() {
    const h = gnForm.onay;
    gnKayit.panel.form.birak();
    gnForm.onay = null;
    gnPanelAc(h.kip, h.ek);
  },
  "form-don"() { gnForm.onay = null; gnFormDugmeCiz(); },
  "form-parite"(el) {
    const p = document.querySelector('#gn-form [name="parite"]');
    p.value = el.dataset.parite;
    gnFormGirdi({ target: p });
    document.querySelector('#gn-form [name="giris"]')?.focus();
  },
  "form-yuva"(el) { gnForm.aktifAn = el.dataset.an; gnFormResimCiz(); },
  "form-resim-sil"(el) {
    const id = el.dataset.resim;
    gnForm.resimler = gnForm.resimler.filter((r) => r.id !== id);
    if (gnForm.yeniler.has(id)) { gnForm.yeniler.delete(id); gnResim.sil(id).catch(() => {}); } else gnForm.silinecek.add(id);
    gnForm.kirli = true;
    gnFormResimCiz();
  },
  "form-etiket-ekle"() {
    const kutu = document.getElementById("gn-yeni-etiket");
    const ad = gnDepo.etiketEkle(kutu.value);
    if (!ad) { kutu.focus(); return; }
    const secili = [...document.querySelectorAll('#gn-form input[name="hatalar"]:checked')].map((x) => x.value);
    document.getElementById("gn-form-etiketler").innerHTML = gnEtiketCipleri([...secili, ad]);
    kutu.value = "";
    gnForm.kirli = true;
  },
});
gnGirdiIsleri["form-dosya"] = (el) => {
  const l = [...el.files];
  el.value = "";
  if (l.length) return gnFormResimEkle(l, el.dataset.an);
};

// Panoya kopyalanan resim: form açıkken sayfanın herhangi bir yerinde Ctrl+V.
dinle(document, "paste", (e) => { if (gn.panel.kip === "form") return gnKayit.panel.form.yapistir(e); }, "gunluk-form");

modulHazir("gunluk-form");
