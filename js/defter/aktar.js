"use strict";

// Defter: içe/dışa aktarma (saf kısım). Dosya indirme ve seçme sayfa tarafında (js/defter/sayfa.js).
//
// JSON yedeği eski defterin biçimidir (değişmedi): { surum: 1, disaAktarim, stratejiler, islemler }.
// İçine depodaki HAM diziler yazılır; okunamayan kayıtlar da dahil, yedekte hiçbir şey kaybolmasın.

function dfJsonYedek(ham, simdi = new Date()) {
  const { stratejiler, islemler, ...kalan } = ham;
  return JSON.stringify({ surum: 1, disaAktarim: simdi.toISOString(), ...kalan, stratejiler, islemler }, null, 2);
}
const dfDosyaTarihi = (simdi = new Date()) => simdi.toISOString().slice(0, 10);

// Yedek dosyasını çözer. Döner: { hata } ya da { stratejiler, islemler (geçerli ham kayıtlar), gecersiz: [{ sira, hata }],
// tekrar: dosyanın içinde ikinci kez geçen kimlik sayısı (alınmaz) }.
function dfYedekCoz(metin) {
  let v;
  try { v = JSON.parse(metin); } catch { return { hata: "Dosya JSON değil." }; }
  if (!v || typeof v !== "object" || !Array.isArray(v.islemler) || !Array.isArray(v.stratejiler)) {
    return { hata: "Bu dosya defterin dışa aktardığı bir yedek değil (stratejiler ve islemler yok)." };
  }
  const c = dfDefterCoz(v, null);
  const tekrar = c.bozuk.filter((b) => b.hata === DF_TEKRAR_HATA).length;
  return { stratejiler: c.stratejiler, islemler: c.islemler.map((i) => i.ham), tekrar,
    gecersiz: c.bozuk.filter((b) => b.hata !== DF_TEKRAR_HATA).map(({ sira, hata }) => ({ sira, hata })) };
}

// İçe aktarma planı. kip: "birlestir" | "degistir". Hiçbir şeyi değiştirmez; sonuc yazılacak defterdir.
//   birleştir: mevcut her şey kalır. Dosyadaki işlemlerden kimliği defterde olmayanlar eklenir (tekrarlar ayıklanır).
//     Stratejiler kimlikle eşlenir; kimliği farklı ama adı aynı (büyük/küçük harf ayrımsız) strateji yeniden
//     eklenmez, o stratejinin işlemleri mevcut olana bağlanır.
//   değiştir: defter dosyadakiyle değişir (geçersiz kayıtlar alınmaz).
function dfIcePlan(mevcut, dosya, kip) {
  const mS = Array.isArray(mevcut?.stratejiler) ? mevcut.stratejiler : [];
  const mI = Array.isArray(mevcut?.islemler) ? mevcut.islemler : [];
  if (kip === "degistir") {
    return {
      kip, yeniIslem: dosya.islemler.length, tekrarIslem: dosya.tekrar || 0, yeniStrateji: dosya.stratejiler.length, eslesenStrateji: 0,
      silinecekIslem: mI.length, silinecekStrateji: mS.length, gecersiz: dosya.gecersiz.length,
      sonuc: { ...mevcut, stratejiler: dosya.stratejiler.map((s) => ({ ...s })), islemler: dosya.islemler.map((i) => ({ ...i })) },
    };
  }
  const adAnahtari = (ad) => String(ad).trim().toLocaleLowerCase("tr");
  const kimlikle = new Map(mS.map((s) => [String(s.id), s]));
  const adla = new Map(mS.map((s) => [adAnahtari(s.ad), s]));
  const esle = new Map(); // dosyadaki strateji kimliği → defterdeki kimlik
  const yeniS = [];
  let eslesen = 0;
  for (const s of dosya.stratejiler) {
    const k = String(s.id);
    if (kimlikle.has(k)) { esle.set(k, kimlikle.get(k).id); continue; }
    const ayni = adla.get(adAnahtari(s.ad));
    if (ayni) { esle.set(k, ayni.id); eslesen++; continue; }
    const kopya = { ...s };
    yeniS.push(kopya);
    kimlikle.set(k, kopya);
    adla.set(adAnahtari(s.ad), kopya);
    esle.set(k, s.id);
  }
  const var_ = new Set(mI.map((i) => String(i?.id)));
  const yeniI = [];
  let tekrar = dosya.tekrar || 0;
  for (const i of dosya.islemler) {
    const k = String(i.id);
    if (var_.has(k)) { tekrar++; continue; }
    var_.add(k);
    const kopya = { ...i };
    if (kopya.stratejiId != null && esle.has(String(kopya.stratejiId))) kopya.stratejiId = esle.get(String(kopya.stratejiId));
    yeniI.push(kopya);
  }
  return {
    kip, yeniIslem: yeniI.length, tekrarIslem: tekrar, yeniStrateji: yeniS.length, eslesenStrateji: eslesen,
    silinecekIslem: 0, silinecekStrateji: 0, gecersiz: dosya.gecersiz.length,
    sonuc: { ...mevcut, stratejiler: [...mS, ...yeniS], islemler: [...mI, ...yeniI] },
  };
}

// ─── CSV ─────────────────────────────────────────────────────────────────────
// Türkçe Excel'in doğrudan açtığı biçim: UTF-8 (BOM ile), ayraç noktalı virgül, ondalık virgül.
const DF_CSV_SUTUNLAR = ["tarih", "giris_utc", "cikis_utc", "parite", "zaman_dilimi", "yon", "strateji", "giris", "stop", "hedef", "cikis",
  "kapanis_nedeni", "brut_r", "maliyet_r", "net_r", "sure_saat", "not", "link", "kimlik"];
function dfCsvHucre(v) {
  if (v == null) return "";
  let s = typeof v === "number" ? (isFinite(v) ? String(v).replace(".", ",") : "") : String(v);
  if (/[";\r\n]/.test(s) || /^\s|\s$/.test(s)) s = '"' + s.replace(/"/g, '""') + '"';
  return s;
}
function dfCsv(liste, stratejiAdi) {
  const iso = (t) => (t == null ? "" : new Date(t * 1000).toISOString().slice(0, 16).replace("T", " "));
  const yuvarla = (x, b = 6) => (x == null || !isFinite(x) ? null : Math.round(x * 10 ** b) / 10 ** b);
  const satirlar = [DF_CSV_SUTUNLAR.join(";")];
  for (const i of liste) {
    satirlar.push([
      i.tarih, iso(i.girisT), iso(i.cikisT), i.parite, i.zd, i.yon === "long" ? "Long" : "Short", stratejiAdi(i),
      i.giris, i.stop, i.hedef, i.cikis, i.neden,
      yuvarla(i.h.brut, 4), yuvarla(i.h.maliyet, 4), yuvarla(i.h.net, 4), i.sure == null ? null : yuvarla(i.sure / 3600, 2),
      i.not, i.link, i.id,
    ].map(dfCsvHucre).join(";"));
  }
  return "﻿" + satirlar.join("\r\n") + "\r\n";
}
