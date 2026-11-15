"use strict";

// Günlük sayfasının durumu ve düzeni: araç çubuğu (görünüm sekmeleri, süzgeç), ana alan (seçili görünüm,
// yedek hatırlatması, boş durum, büyük resim), yan panel. En son yüklenir; gnBaslat() sayfa sonundaki betikten
// çağrılır. Görünümler (akis, takvim, ozet) ve panel kipleri (gun, detay, form, ayar, ice) gnKayit'tadır; her
// biri ayrı korunur. Hiçbir şey içeriğin üstüne binmez: panel sağda sabit durur, büyük resim ana alanda açılır.

const GN_YEDEK_GUN = 7;   // son yedekten bu kadar gün geçince hatırlatma satırı çıkar

const gn = {
  gorunum: "akis",
  filtre: { hesap: "", strateji: "", parite: "", yon: "", bas: "", bit: "" },
  donem: { tur: "hafta", bas: gnHaftaBasi(gnBugun()), ay: gnAy(gnBugun()) },
  takvimAy: gnAy(gnBugun()),
  panel: { kip: "gun", gun: gnBugun() },
  resim: null,              // büyük görünüm: { liste: [{ id, an }], k, baslik, url }
  uyariKapali: false,
};

const gnSuzulmus = () => gnSuz(gnDepo.veri.islemler, gn.filtre);
const gnSuzgecAcik = () => Object.values(gn.filtre).some(Boolean);

// ─── Çizim ───────────────────────────────────────────────────────────────────
function gnCiz() { gnAracCiz(); gnAnaCiz(); gnPanelCiz(); }

function gnAracCiz() {
  document.querySelectorAll('[data-is="gorunum"]').forEach((b) => {
    const etkin = b.dataset.gorunum === gn.gorunum && !gn.resim;
    b.setAttribute("aria-selected", etkin ? "true" : "false");
  });
  const islemler = gnDepo.veri.islemler;
  const secenek = (deger, ad) => `<option value="${gnK(deger)}">${gnK(ad)}</option>`;
  const doldur = (ad, html) => {
    const s = document.querySelector(`[data-suzgec="${ad}"]`);
    if (!s) return;
    s.innerHTML = html;
    s.value = gn.filtre[ad];
    if (s.value !== gn.filtre[ad]) { gn.filtre[ad] = ""; s.value = ""; }   // seçenek artık yok (ör. strateji silindi)
    s.classList.toggle("gn-suzgec-etkin", !!gn.filtre[ad]);
  };
  doldur("hesap", secenek("", "Bütün hesaplar") + GN_HESAPLAR.map((h) => secenek(h, GN_HESAP_ADI[h])).join(""));
  const st = gnStratejiSecenekleri(islemler);
  doldur("strateji", secenek("", "Bütün stratejiler") + st.map((s) => secenek(s.anahtar, s.ad)).join("") +
    (islemler.some((i) => gnStratejiAnahtari(i) === "yok") ? secenek("yok", "Stratejisiz") : ""));
  const pariteler = [...new Set(islemler.map((i) => i.parite))].sort((a, b) => a.localeCompare(b, "tr"));
  doldur("parite", secenek("", "Bütün pariteler") + pariteler.map((p) => secenek(p, p)).join(""));
  doldur("yon", secenek("", "İki yön") + secenek("long", "Long") + secenek("short", "Short"));
  for (const ad of ["bas", "bit"]) {
    const s = document.querySelector(`[data-suzgec="${ad}"]`);
    if (s && s.value !== gn.filtre[ad]) s.value = gn.filtre[ad];
    s?.classList.toggle("gn-suzgec-etkin", !!gn.filtre[ad]);
  }
  const t = document.querySelector('[data-is="suzgec-temizle"]');
  if (t) t.hidden = !gnSuzgecAcik();
}

function gnAnaCiz() {
  const ana = document.getElementById("gn-ana");
  const kaydirma = ana.scrollTop;
  const ust = gnUstSatirlar();
  let govde;
  if (gn.resim) govde = gnResimGorunumu();
  else if (gnDepo.bosMu() && gn.gorunum !== "takvim") govde = null;
  else govde = undefined;
  ana.innerHTML = `${ust}<div id="gn-gorunum" class="gn-gorunum gn-gorunum-${gn.resim ? "resim" : gn.gorunum}"></div>`;
  const kap = document.getElementById("gn-gorunum");
  if (govde) { kap.innerHTML = govde; }
  else if (govde === null) { kap.innerHTML = gnBosDurum(); }
  else {
    const g = gnKayit.gorunum[gn.gorunum];
    if (!g) kap.innerHTML = gnHataKutusu("Bu görünüm (dosyası yüklenemedi)");
    else if (guvenli("gunluk-" + gn.gorunum, () => { g.ciz(kap); return true; }, false)() !== true) kap.innerHTML = gnHataKutusu(g.ad || "Görünüm");
  }
  ana.scrollTop = kaydirma;
}

function gnPanelCiz() {
  const p = document.getElementById("gn-panel");
  const k = gnKayit.panel[gn.panel.kip] || gnKayit.panel.gun;
  if (!k) { p.innerHTML = gnHataKutusu("Panel"); return; }
  if (guvenli("gunluk-panel-" + gn.panel.kip, () => { k.ciz(p, gn.panel); return true; }, false)() !== true) {
    p.innerHTML = gnHataKutusu("Panel") + `<div class="gn-panel-ic"><button type="button" class="gn-dugme" data-is="panel-gun">Güne dön</button></div>`;
  }
  document.querySelector('.gn-nav [data-is="panel-ayar"]')?.setAttribute("aria-pressed", String(gn.panel.kip === "ayar" || gn.panel.kip === "ice"));
}

// Paneli bir kipte açar. Açık formu kapatmak (kaydetmeden) formun iznini ister: yeni eklenen resimler silinir.
function gnPanelAc(kip, ek = {}) {
  if (gn.panel.kip === "form") {
    const f = gnKayit.panel.form;
    if (f?.ayrilabilir && !f.ayrilabilir({ kip, ek })) return;
    f?.birak?.();
  }
  gnErteleBitir();
  gn.panel = { kip, ...ek };
  gnPanelCiz();
  gnAnaCiz();   // seçili satır / gün vurgusu
}

// Süzgeç, yedek hatırlatması ve depo uyarısı: ana alanın en üstünde, içeriği itecek biçimde (üstüne binmeden).
function gnUstSatirlar() {
  let html = "";
  if (gnDepo.uyari && !gn.uyariKapali) {
    html += `<div class="gn-ust-satir gn-ust-uyari" role="status"><span>${gnK(gnDepo.uyari)}</span>
      <button type="button" class="gn-dugme gn-dugme-sade" data-is="uyari-kapat">Tamam</button></div>`;
  }
  const kayitVar = !gnDepo.bosMu();
  const son = gnDepo.ayar.sonYedek;
  const gun = son ? Math.floor((Date.now() - son) / 86400000) : null;
  if (kayitVar && (son == null || gun > GN_YEDEK_GUN)) {
    const metin = son == null ? "Henüz yedek almadın. Kayıtlar yalnızca bu tarayıcıda duruyor." : `Son yedek ${gun} gün önce alındı.`;
    html += `<div class="gn-ust-satir gn-ust-yedek"><span>${metin}</span>
      <button type="button" class="gn-dugme gn-dugme-sade" data-is="yedek-al">Yedek al</button></div>`;
  }
  return html;
}

function gnBosDurum() {
  const bakiyeVar = GN_HESAPLAR.some((h) => gnDepo.ayar.bakiye[h]);
  return `<div class="gn-bos">
    <h1>Günlüğün ilk kaydı</h1>
    <p>Burası gerçek zamanda aldığın kararların kaydı: demo, funded ya da gerçek hesapta açtığın her işlem, neden
      girdiğin, nerede yanıldığını kabul edeceğin ve sonunda ne öğrendiğin. Backtest defterinden ayrı tutulur.</p>
    <ol class="gn-bos-adimlar">
      <li class="${bakiyeVar ? "gn-bos-tamam" : ""}"><div><b>Hesap bakiyeni gir.</b> Risk yüzdesi bununla hesaplanır; demo, funded ve gerçek hesap ayrı.</div>
        <button type="button" class="gn-dugme" data-is="panel-ayar">${bakiyeVar ? "Bakiyeyi düzenle" : "Bakiyeyi gir"}</button></li>
      <li><div><b>İşlemi açtığın anda kaydet.</b> Giriş, stop, hedef ve planın. Çıkınca aynı kaydı kapatırsın.</div>
        <button type="button" class="gn-dugme gn-dugme-ana" data-is="yeni-islem">İlk işlemi kaydet</button></li>
      <li><div><b>İşlem almadığın günü de yaz.</b> Neden almadığın da bir karar.</div>
        <button type="button" class="gn-dugme" data-is="gun-ac" data-gun="${gnBugun()}" data-odak="not">Bugün için not yaz</button></li>
    </ol>
    <p class="gn-bos-alt">Yedeğin varsa <button type="button" class="gn-bag" data-is="ice-aktar">yedekten geri yükle</button>.</p>
  </div>`;
}

// ─── Büyük resim (ana alanda) ────────────────────────────────────────────────
function gnResimGorunumu() {
  const r = gn.resim, oge = r.liste[r.k];
  const an = oge.an === "cikis" ? "Çıkış anı" : "Giriş anı";
  return `<div class="gn-resim-gorunum">
    <div class="gn-resim-bas">
      <button type="button" class="gn-dugme" data-is="resim-kapat">Geri</button>
      <span class="gn-resim-baslik">${gnK(r.baslik)} <span>${an} · ${r.k + 1}/${r.liste.length}</span></span>
      <span class="gn-resim-oklar">
        <button type="button" class="gn-dugme" data-is="resim-onceki" ${r.liste.length < 2 ? "disabled" : ""} aria-label="Önceki resim">‹</button>
        <button type="button" class="gn-dugme" data-is="resim-sonraki" ${r.liste.length < 2 ? "disabled" : ""} aria-label="Sonraki resim">›</button>
      </span>
    </div>
    <div class="gn-resim-alan">${r.url ? `<img src="${r.url}" alt="${gnK(r.baslik + ", " + an)}">` : `<p class="gn-soluk">Resim yükleniyor…</p>`}</div>
  </div>`;
}
async function gnResimAc(liste, k, baslik) {
  gnResimBirak();
  gn.resim = { liste, k, baslik, url: null };
  gnAracCiz(); gnAnaCiz();
  const kayit = await gnResim.al(liste[k].id).catch(() => null);
  if (!gn.resim || gn.resim.liste !== liste || gn.resim.k !== k) return;
  gn.resim.url = kayit?.blob ? URL.createObjectURL(kayit.blob) : null;
  if (!kayit) { bildir("Resim bulunamadı (silinmiş olabilir).", "warning"); }
  gnAnaCiz();
}
function gnResimBirak() { if (gn.resim?.url) URL.revokeObjectURL(gn.resim.url); }
function gnResimKapat() { gnResimBirak(); gn.resim = null; gnAracCiz(); gnAnaCiz(); }
function gnResimKaydir(n) {
  const r = gn.resim;
  if (!r || r.liste.length < 2) return;
  gnResimAc(r.liste, (r.k + n + r.liste.length) % r.liste.length, r.baslik);
}

// ─── İşler ───────────────────────────────────────────────────────────────────
Object.assign(gnIsler, {
  gorunum(el) {
    if (gn.resim) { gnResimBirak(); gn.resim = null; }
    gn.gorunum = el.dataset.gorunum;
    gnDepo.ayarYaz({ gorunum: gn.gorunum });
    gnAracCiz(); gnAnaCiz();
    document.getElementById("gn-ana").scrollTop = 0;
  },
  "suzgec-temizle"() {
    for (const k of Object.keys(gn.filtre)) gn.filtre[k] = "";
    gnAracCiz(); gnAnaCiz();
  },
  "yeni-islem"(el) { gnPanelAc("form", { islemId: null, gun: el.dataset.gun || null }); },
  "gun-ac"(el) {
    gnPanelAc("gun", { gun: el.dataset.gun, odak: el.dataset.odak || null });
  },
  "islem-ac"(el) {
    const i = gnDepo.islemBul(el.dataset.id);
    if (i) gnPanelAc("detay", { islemId: i.id, gun: gnGun(i.girisZamani) });
  },
  "panel-gun"() { gnPanelAc("gun", { gun: gn.panel.gun || gnBugun() }); },
  "panel-ayar"() { gnPanelAc("ayar"); },
  "uyari-kapat"() { gn.uyariKapali = true; gnAnaCiz(); },
  "yedek-al"() { return gnYedekIndir().then(() => gnAnaCiz()); },
  "ice-aktar"() { document.getElementById("gn-ice-dosya").click(); },
  "resim-ac"(el) {
    const i = gnDepo.islemBul(el.dataset.id);
    const liste = i ? i.resimler : gnKayit.panel.form?.resimListesi?.() || [];
    const k = Math.max(0, liste.findIndex((r) => r.id === el.dataset.resim));
    if (liste.length) gnResimAc(liste, k, i ? `${i.parite} ${i.yon === "long" ? "Long" : "Short"}, ${gnFmtZaman(i.girisZamani)}` : "Yeni işlem");
  },
  "resim-kapat"() { gnResimKapat(); },
  "resim-onceki"() { gnResimKaydir(-1); },
  "resim-sonraki"() { gnResimKaydir(1); },
});

// ─── Başlatma ────────────────────────────────────────────────────────────────
function gnBaslat() {
  gnDepo.yukle();
  gn.gorunum = gnDepo.ayar.gorunum;

  dinle(document, "click", (e) => {
    const el = e.target.closest("[data-is]");
    if (!el || el.disabled) return;
    const is = gnIsler[el.dataset.is];
    if (!is) return;
    if (el.tagName === "A") e.preventDefault();
    return is(el, e);
  }, "gunluk");
  dinle(document, "input", (e) => {
    const el = e.target.closest("[data-girdi]");
    if (el) return gnGirdiIsleri[el.dataset.girdi]?.(el, e);
  }, "gunluk");
  dinle(document, "change", (e) => {
    const el = e.target;
    if (el.dataset?.suzgec) {
      gn.filtre[el.dataset.suzgec] = el.value;
      gnAracCiz(); gnAnaCiz();
      return;
    }
    if (el.dataset?.degisim) return gnGirdiIsleri[el.dataset.degisim]?.(el, e);
  }, "gunluk");
  dinle("#gn-ice-dosya", "change", (e) => {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (f) gnPanelAc("ice", { dosya: f });
  }, "gunluk");
  dinle(document, "keydown", (e) => {
    if (e.key === "Escape") {
      if (gn.resim) { gnResimKapat(); e.preventDefault(); return; }
      if (gn.panel.kip === "form") { gnIsler["form-vazgec"](); e.preventDefault(); return; }
      if (gn.panel.kip !== "gun") { gnPanelAc("gun", { gun: gn.panel.gun || gnBugun() }); e.preventDefault(); }
    } else if (gn.resim && (e.key === "ArrowLeft" || e.key === "ArrowRight") && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName || "")) {
      gnResimKaydir(e.key === "ArrowLeft" ? -1 : 1);
      e.preventDefault();
    }
  }, "gunluk");

  // Başka sekme (Defter ya da ikinci bir günlük sekmesi) depoya yazınca kopyamız yenilenir. Form açıksa
  // panel yeniden çizilmez (yazılanı silmesin).
  window.addEventListener("storage", guvenli("gunluk", (e) => {
    if (e.key === GN_ANAHTAR.veri) { gnDepo.yukle(); gnAracCiz(); gnAnaCiz(); if (gn.panel.kip !== "form") gnPanelCiz(); }
    else if (e.key === DEPO_ANAHTARI) { gnAracCiz(); gnAnaCiz(); }
  }));
  // Veri değişince ana alan yeniden çizilir. Fare basılıyken çizilmez: yazı kutusundan çıkarken (blur) kayıt
  // olur ve çizim tıklanan öğeyi tıklama bitmeden değiştirirse kullanıcının tıklaması kaybolurdu. Bırakınca çizilir.
  let basili = false, bekleyen = false;
  const birak = () => {
    basili = false;
    if (bekleyen) { bekleyen = false; setTimeout(guvenli("gunluk", () => { gnAracCiz(); gnAnaCiz(); }), 0); }
  };
  document.addEventListener("pointerdown", () => { basili = true; }, true);
  document.addEventListener("pointerup", birak, true);
  document.addEventListener("pointercancel", birak, true);
  window.addEventListener("blur", birak);
  olay.dinle("gn:veri", () => { if (basili) bekleyen = true; else { gnAracCiz(); gnAnaCiz(); } }, "gunluk");
  // Tema değişince renkleri tuvalden okuyan çizimler (sermaye eğrisi) yeniden çizilsin.
  matchMedia("(prefers-color-scheme: dark)").addEventListener("change", guvenli("gunluk", () => requestAnimationFrame(guvenli("gunluk", gnAnaCiz))));

  gnCiz();
}

modulHazir("gunluk");
