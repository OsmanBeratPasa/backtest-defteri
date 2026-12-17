"use strict";

// Defter: sol süzgeç sütunu. Her alanda çoklu seçim (hiçbiri seçili değilse hepsi). Değerin yanındaki sayı:
// öbür süzgeçler uygulanmışken o değeri seçersen kaç işlem kalır. Yapı yalnızca veri değişince kurulur;
// süzgeç değişince yalnızca sayılar ve basılı durumlar güncellenir (odak yerinde kalır).

const DF_ETIKET = {
  yon: { long: "Long", short: "Short" },
  sonuc: { kazanc: "Kazanç", kayip: "Kayıp", basabas: "Başa baş" },
  neden: { stop: "Stop", hedef: "Hedef", elle: "Elle" },
};
const DF_ALAN_ADI = { strateji: "Strateji", parite: "Parite", zd: "Zaman dilimi", yon: "Yön", sonuc: "Sonuç", neden: "Kapanış nedeni" };
const DF_IPUCU = {
  basabas: `Net R kazanç değil ve brüt R ±${String(DF_BASABAS).replace(".", ",")} içinde (stop girişe çekilmiş)`,
  elle: "Elle kapatılan ya da nedeni bilinmeyen (çıkış stop ya da hedef fiyatı değil)",
};
let dfSuzgecArsivAcik = false;

function dfSuzgecDegerleri() {
  const say = (f) => { const m = new Map(); for (const i of df.islemler) { const d = f(i); m.set(d, (m.get(d) || 0) + 1); } return m; };
  const sAnahtar = say((i) => dfStratejiAnahtari(i, df.varOlan));
  const adSirala = (a, b) => a.ad.localeCompare(b.ad, "tr");
  const aktif = df.stratejiler.filter((s) => !s.arsiv).map((s) => ({ d: String(s.id), ad: s.ad, kart: s.kart })).sort(adSirala);
  const arsiv = df.stratejiler.filter((s) => s.arsiv).map((s) => ({ d: String(s.id), ad: s.ad, kart: s.kart, arsiv: true })).sort(adSirala);
  if (sAnahtar.has("yok")) aktif.push({ d: "yok", ad: "Stratejisiz", sessiz: true });
  const pSay = say((i) => i.parite);
  const zSay = say((i) => i.zd || "—");
  const zSira = (z) => { const k = ZAMAN_DILIMLERI_DF.indexOf(z); return k < 0 ? 99 : k; };
  return {
    strateji: aktif, strateArsiv: arsiv,
    parite: [...pSay.keys()].sort((a, b) => pSay.get(b) - pSay.get(a) || a.localeCompare(b)).map((p) => ({ d: p, ad: p })),
    zd: [...zSay.keys()].sort((a, b) => zSira(a) - zSira(b) || a.localeCompare(b)).map((z) => ({ d: z, ad: z })),
    yon: ["long", "short"].map((d) => ({ d, ad: DF_ETIKET.yon[d], sinif: d })),
    sonuc: ["kazanc", "kayip", "basabas"].map((d) => ({ d, ad: DF_ETIKET.sonuc[d], ipucu: DF_IPUCU[d] })),
    neden: ["stop", "hedef", "elle"].map((d) => ({ d, ad: DF_ETIKET.neden[d], ipucu: DF_IPUCU[d] })),
  };
}
const ZAMAN_DILIMLERI_DF = ["3m", "5m", "15m", "30m", "1h", "90m", "2h", "4h", "6h", "12h", "1D", "1W"];

function dfSuzgecCiz(yapi) {
  const kap = $("#suzgec");
  if (yapi || !kap.dataset.kuruldu) dfSuzgecKur(kap);
  dfSuzgecGuncelle(kap);
}

function dfSuzgecKur(kap) {
  const v = dfSuzgecDegerleri();
  const secenek = (alan, o, liste) =>
    `<button type="button" class="df-sec${liste ? " df-sec-satir" : ""}${o.sessiz ? " df-sessiz" : ""}" data-alan="${alan}" data-deger="${kacis(o.d)}" aria-pressed="false"
       ${o.ipucu ? `title="${kacis(o.ipucu)}"` : ""}><span class="df-sec-ad${o.sinif ? " " + o.sinif : ""}">${kacis(o.ad)}${o.kart ? ` <span class="df-kart">${kacis(o.kart)}</span>` : ""}</span><span class="df-sec-sayi"></span></button>`;
  const grup = (alan, liste, ek = "") => `
    <fieldset class="df-alan" data-alan-kap="${alan}">
      <legend>${DF_ALAN_ADI[alan]}</legend>
      <div class="${liste ? "df-liste" : "df-cipler"}">${v[alan].map((o) => secenek(alan, o, liste)).join("")}</div>${ek}
    </fieldset>`;
  const arsiv = v.strateArsiv.length ? `
      <button type="button" class="df-arsiv-ac" data-arsiv-ac aria-expanded="${dfSuzgecArsivAcik}">Arşivdeki stratejiler (${v.strateArsiv.length})</button>
      <div class="df-liste" data-arsiv-liste ${dfSuzgecArsivAcik ? "" : "hidden"}>${v.strateArsiv.map((o) => secenek("strateji", o, true)).join("")}</div>` : "";
  const ilk = df.islemler[0]?.tarih || "", son = df.islemler[df.islemler.length - 1]?.tarih || "";
  kap.innerHTML = `
    <div class="df-s-bas">
      <h2>Süzgeç</h2>
      <span class="df-etkin" data-etkin></span>
      <button type="button" class="dg dg-kucuk dg-sade" data-temizle>Temizle</button>
    </div>
    <div class="df-s-govde">
      ${grup("strateji", true, arsiv)}
      ${grup("parite", true)}
      ${grup("zd", false)}
      ${grup("yon", false)}
      ${grup("sonuc", false)}
      ${grup("neden", false)}
      <fieldset class="df-alan" data-alan-kap="tarih">
        <legend>Tarih aralığı</legend>
        <div class="df-tarihler">
          <label><span>Başlangıç</span><input type="date" data-tarih="basla" min="${ilk}" max="${son}"></label>
          <label><span>Bitiş</span><input type="date" data-tarih="bitis" min="${ilk}" max="${son}"></label>
        </div>
      </fieldset>
    </div>`;
  kap.dataset.kuruldu = "1";
  if (kap.dataset.dinliyor) return;
  kap.dataset.dinliyor = "1";
  kap.addEventListener("click", (e) => {
    const b = e.target.closest(".df-sec");
    if (b) {
      const k = df.suzgec[b.dataset.alan], d = b.dataset.deger;
      if (k.has(d)) k.delete(d); else k.add(d);
      return dfYenile(false);
    }
    if (e.target.closest("[data-temizle]")) return dfSuzgecTemizle();
    const a = e.target.closest("[data-arsiv-ac]");
    if (a) {
      dfSuzgecArsivAcik = !dfSuzgecArsivAcik;
      a.setAttribute("aria-expanded", String(dfSuzgecArsivAcik));
      kap.querySelector("[data-arsiv-liste]").hidden = !dfSuzgecArsivAcik;
    }
  });
  kap.addEventListener("change", (e) => {
    const t = e.target.closest("[data-tarih]");
    if (!t) return;
    df.suzgec[t.dataset.tarih] = dfTarihGecerli(t.value) ? t.value : "";
    dfYenile(false);
  });
}

function dfSuzgecGuncelle(kap) {
  const sayilar = dfSuzgecSayilari(df.islemler, df.suzgec, df.varOlan);
  for (const b of kap.querySelectorAll(".df-sec")) {
    const a = b.dataset.alan, d = b.dataset.deger, n = sayilar[a].get(d) || 0, basili = df.suzgec[a].has(d);
    b.setAttribute("aria-pressed", String(basili));
    b.classList.toggle("df-sifir", !n && !basili);
    const s = b.querySelector(".df-sec-sayi");
    if (s.textContent !== String(n)) s.textContent = String(n);
  }
  // Seçili arşiv stratejisi görünür kalsın.
  const arsivListe = kap.querySelector("[data-arsiv-liste]");
  if (arsivListe && arsivListe.querySelector('[aria-pressed="true"]')) arsivListe.hidden = false;
  for (const t of kap.querySelectorAll("[data-tarih]")) if (t.value !== df.suzgec[t.dataset.tarih]) t.value = df.suzgec[t.dataset.tarih];
  const etkin = dfEtkinSayisi(df.suzgec);
  const e = kap.querySelector("[data-etkin]");
  e.textContent = etkin ? `${etkin} etkin` : "";
  kap.querySelector("[data-temizle]").disabled = !etkin;
  for (const f of kap.querySelectorAll("[data-alan-kap]")) {
    const a = f.dataset.alanKap;
    f.classList.toggle("df-alan-etkin", a === "tarih" ? !!(df.suzgec.basla || df.suzgec.bitis) : df.suzgec[a].size > 0);
  }
}

function dfSuzgecTemizle() {
  df.suzgec = dfBosSuzgec();
  dfYenile(false);
}

// Başka yerden süzgeç kurmak (ısı tablosu, strateji paneli): alanlar → değerler. ayniysaKaldir: aynı seçim
// zaten tek başına seçiliyse kaldırır (eski defterdeki "aynı sekmeye ikinci tıklama süzgeci kaldırır").
function dfSuzgecKur1(alanlar, { ayniysaKaldir = true } = {}) {
  const ayni = Object.entries(alanlar).every(([a, d]) => df.suzgec[a].size === 1 && df.suzgec[a].has(d));
  for (const [a, d] of Object.entries(alanlar)) df.suzgec[a] = ayni && ayniysaKaldir ? new Set() : new Set([d]);
  dfYenile(false);
}
