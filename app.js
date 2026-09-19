"use strict";

// ─── Sabitler ────────────────────────────────────────────────────────────────
// Her işlemden düşülen gidiş-dönüş maliyet, fiyatın oranı olarak. Osman'ın kararı: sabit %1.
const MALIYET = 0.01;
// Bu sayının altındaki örneklemde sonuç şanstan ayırt edilemez; uyarı gösterilir.
const ORNEKLEM_ESIGI = 30;
const DEPO_ANAHTARI = "backtest-defteri-v1";
const VARSAYILAN_PARITELER = ["BTCUSDT", "ETHUSDT", "SOLUSDT"];
const ZAMAN_DILIMLERI = ["15m", "1h", "4h", "1D", "1W"];

const $ = (s) => document.querySelector(s);

// ─── Veri ────────────────────────────────────────────────────────────────────
let veri = yukle();
const filtre = { strateji: "tumu", parite: "tumu" };
let duzenlenenIslem = null;
let duzenlenenStrateji = null;

function yukle() {
  try {
    const ham = localStorage.getItem(DEPO_ANAHTARI);
    if (ham) {
      const v = JSON.parse(ham);
      if (Array.isArray(v.stratejiler) && Array.isArray(v.islemler)) return v;
    }
  } catch (e) {
    console.warn("Depo okunamadı:", e);
  }
  return { stratejiler: [], islemler: [] };
}

function kaydet() {
  try {
    localStorage.setItem(DEPO_ANAHTARI, JSON.stringify(veri));
  } catch (e) {
    bildir("Kaydedilemedi: tarayıcı deposu dolu ya da kapalı. Dışa aktararak yedek al.", "error");
  }
}

const yeniId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

// ─── Hesap ───────────────────────────────────────────────────────────────────
// 1R = giriş ile stop arasındaki mesafe. Brüt R = (çıkış − giriş) ÷ 1R, short'ta işaret ters.
// Maliyet R = %1 × giriş ÷ 1R: yüzde maliyetin, bu işlemin risk birimi cinsinden karşılığı.
function hesapla(i) {
  const risk = Math.abs(i.giris - i.stop);
  const yon = i.yon === "long" ? 1 : -1;
  const brut = (yon * (i.cikis - i.giris)) / risk;
  const maliyet = (MALIYET * i.giris) / risk;
  const planRR = i.hedef != null ? (yon * (i.hedef - i.giris)) / risk : null;
  return { risk, brut, maliyet, net: brut - maliyet, planRR };
}

// Replay tarihine göre sırala; aynı gündekileri giriliş sırasına göre.
const kronolojik = (a, b) => a.tarih.localeCompare(b.tarih) || a.olusturma - b.olusturma;

function istatistik(islemler) {
  const sirali = [...islemler].sort(kronolojik);
  const hesaplar = sirali.map(hesapla);
  const n = hesaplar.length;
  const kazanan = hesaplar.filter((h) => h.net > 0).length;
  const toplamNet = hesaplar.reduce((t, h) => t + h.net, 0);
  const toplamBrut = hesaplar.reduce((t, h) => t + h.brut, 0);
  let seri = 0;
  let enUzun = 0;
  for (const h of hesaplar) {
    if (h.net <= 0) { seri++; enUzun = Math.max(enUzun, seri); } else seri = 0;
  }
  return {
    n, kazanan,
    kazanma: n ? kazanan / n : null,
    ortNet: n ? toplamNet / n : null,
    toplamNet, toplamBrut, enUzun,
    netler: hesaplar.map((h) => h.net),
  };
}

// ─── Filtre ──────────────────────────────────────────────────────────────────
const stratejiyeUyan = () =>
  veri.islemler.filter((i) => filtre.strateji === "tumu" || i.stratejiId === filtre.strateji);
const secili = () =>
  stratejiyeUyan().filter((i) => filtre.parite === "tumu" || i.parite === filtre.parite);

function pariteler() {
  const s = new Set(VARSAYILAN_PARITELER);
  veri.islemler.forEach((i) => s.add(i.parite));
  return [...s];
}

const stratejiBul = (id) => veri.stratejiler.find((s) => s.id === id);

// ─── Biçim ───────────────────────────────────────────────────────────────────
function fmtR(r) {
  if (r == null || !isFinite(r)) return "—";
  const isaret = r > 0.004 ? "+" : r < -0.004 ? "−" : "";
  return isaret + Math.abs(r).toLocaleString("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + "R";
}
const fmtYuzde = (x) => (x == null ? "—" : "%" + Math.round(x * 100));
const fmtFiyat = (x) => (x == null ? "—" : x.toLocaleString("tr-TR", { maximumFractionDigits: 8 }));
const renk = (r) => (r > 0.004 ? "text-success" : r < -0.004 ? "text-error" : "");

function kacis(s) {
  return String(s ?? "").replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
}

// Virgül varsa Türkçe yazım sayılır (67.250,5); yoksa nokta ondalıktır (0.0325).
function sayiOku(s) {
  const t = String(s ?? "").trim().replace(/\s/g, "");
  if (!t) return NaN;
  const x = t.includes(",") ? t.replace(/\./g, "").replace(",", ".") : t;
  return Number(x);
}

const guvenliLink = (u) => typeof u === "string" && /^https?:\/\//i.test(u);

// ─── Bildirim ────────────────────────────────────────────────────────────────
function bildir(mesaj, tur = "success") {
  const el = document.createElement("div");
  el.className = `alert alert-${tur} alert-soft text-sm shadow-sm`;
  el.textContent = mesaj;
  $("#toast").appendChild(el);
  setTimeout(() => el.remove(), 3000);
}

// ─── Çizim ───────────────────────────────────────────────────────────────────
function render() {
  renderStratejiler();
  renderSekmeler();
  const liste = secili();
  const ist = istatistik(liste);
  renderIstatistik(ist);
  renderGrafik(ist);
  renderPariteTablosu();
  renderListe(liste);
}

function renderStratejiler() {
  const secenekler = veri.stratejiler
    .map((s) => `<option value="${s.id}">${kacis(s.ad)}${s.kart ? " · " + kacis(s.kart) : ""}</option>`)
    .join("");

  const f = $("#filtre-strateji");
  f.innerHTML = `<option value="tumu">Tüm stratejiler</option>` + secenekler;
  if (filtre.strateji !== "tumu" && !stratejiBul(filtre.strateji)) filtre.strateji = "tumu";
  f.value = filtre.strateji;
  $("#strateji-duzenle").classList.toggle("hidden", filtre.strateji === "tumu");

  const formSecici = $("#islem-formu [name=strateji]");
  const onceki = formSecici.value;
  formSecici.innerHTML = veri.stratejiler.length
    ? secenekler
    : `<option value="">Önce yukarıdan + Strateji ile ekle</option>`;
  if (stratejiBul(onceki)) formSecici.value = onceki;
  else if (filtre.strateji !== "tumu") formSecici.value = filtre.strateji;

  $("#parite-listesi").innerHTML = pariteler().map((p) => `<option value="${kacis(p)}">`).join("");
}

function renderSekmeler() {
  const sekme = (deger, etiket) =>
    `<button type="button" role="tab" data-parite="${kacis(deger)}"
      class="tab ${filtre.parite === deger ? "tab-active" : ""}">${kacis(etiket)}</button>`;
  $("#parite-sekmeleri").innerHTML =
    sekme("tumu", "Tümü") + pariteler().map((p) => sekme(p, p.replace(/USDT$/, ""))).join("");
}

function kart(etiket, deger, alt = "", sinif = "") {
  return `<div class="kutu p-4">
    <div class="text-xs font-medium text-base-content/60">${etiket}</div>
    <div class="mt-1 text-2xl font-semibold tabular-nums ${sinif}">${deger}</div>
    <div class="mt-1 min-h-4 text-xs text-base-content/50 tabular-nums">${alt}</div>
  </div>`;
}

function renderIstatistik(ist) {
  const kucuk = ist.n > 0 && ist.n < ORNEKLEM_ESIGI;
  const islemAlt = kucuk
    ? `<span class="badge badge-warning badge-soft badge-xs" title="${ORNEKLEM_ESIGI} işlemin altında sonuç şanstan ayırt edilemez">örneklem küçük</span>`
    : ist.n ? `${ist.kazanan} kazanç · ${ist.n - ist.kazanan} kayıp` : "";
  $("#istatistik").innerHTML =
    kart("İşlem", ist.n, islemAlt) +
    kart("Kazanma oranı", fmtYuzde(ist.kazanma), "maliyetten sonra kârda kapanan") +
    kart("Ortalama net R", fmtR(ist.ortNet), "işlem başına", renk(ist.ortNet)) +
    kart("Toplam net R", ist.n ? fmtR(ist.toplamNet) : "—", ist.n ? `brüt ${fmtR(ist.toplamBrut)}` : "", renk(ist.toplamNet)) +
    kart("En uzun kayıp serisi", ist.n ? ist.enUzun : "—", "art arda kaybeden işlem");
}

function renderGrafik(ist) {
  const kutu = $("#grafik");
  if (ist.n < 2) {
    kutu.innerHTML = `<div class="flex h-48 items-center justify-center rounded-box bg-base-200 text-sm text-base-content/50">Grafik için en az iki işlem gerekiyor.</div>`;
    $("#grafik-ozet").textContent = "";
    return;
  }
  const nokta = [0];
  ist.netler.forEach((r) => nokta.push(nokta[nokta.length - 1] + r));

  // En büyük düşüş: zirveden sonraki en derin iniş, R cinsinden.
  let zirve = 0, dusus = 0;
  for (const v of nokta) { zirve = Math.max(zirve, v); dusus = Math.max(dusus, zirve - v); }

  const G = 600, Y = 200, p = 6;
  const min = Math.min(0, ...nokta), max = Math.max(0, ...nokta), aralik = max - min || 1;
  const x = (i) => (p + (i * (G - 2 * p)) / (nokta.length - 1)).toFixed(1);
  const y = (v) => (p + ((max - v) * (Y - 2 * p)) / aralik).toFixed(1);
  const cizgi = nokta.map((v, i) => `${i ? "L" : "M"}${x(i)},${y(v)}`).join("");
  const alan = `${cizgi}L${x(nokta.length - 1)},${y(0)}L${x(0)},${y(0)}Z`;

  kutu.innerHTML = `
    <div class="relative">
      <svg viewBox="0 0 ${G} ${Y}" preserveAspectRatio="none" class="h-48 w-full">
        <defs>
          <linearGradient id="dolgu" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" style="stop-color:var(--color-primary);stop-opacity:.22"/>
            <stop offset="100%" style="stop-color:var(--color-primary);stop-opacity:0"/>
          </linearGradient>
        </defs>
        <line x1="0" x2="${G}" y1="${y(0)}" y2="${y(0)}" stroke="currentColor" stroke-opacity=".25"
          stroke-dasharray="4 4" vector-effect="non-scaling-stroke"/>
        <path d="${alan}" fill="url(#dolgu)"/>
        <path d="${cizgi}" fill="none" style="stroke:var(--color-primary)" stroke-width="2"
          stroke-linejoin="round" vector-effect="non-scaling-stroke"/>
      </svg>
      <span class="absolute left-1 top-0 text-xs text-base-content/40 tabular-nums">${fmtR(max)}</span>
      <span class="absolute bottom-0 left-1 text-xs text-base-content/40 tabular-nums">${fmtR(min)}</span>
    </div>`;
  $("#grafik-ozet").innerHTML =
    `${ist.n} işlem · en büyük düşüş <span class="text-error">${fmtR(-dusus)}</span>`;
}

function renderPariteTablosu() {
  const s = stratejiBul(filtre.strateji);
  $("#parite-baslik").textContent = s ? s.ad : "Tüm stratejiler";

  const temel = stratejiyeUyan();
  const satirlar = pariteler()
    .map((p) => [p, istatistik(temel.filter((i) => i.parite === p))])
    .filter(([, ist]) => ist.n > 0)
    .sort((a, b) => b[1].n - a[1].n);

  if (!satirlar.length) {
    $("#parite-tablosu").innerHTML = `<p class="py-6 text-center text-sm text-base-content/50">Bu seçimde henüz işlem yok.</p>`;
    return;
  }
  $("#parite-tablosu").innerHTML = `
    <table class="table table-sm">
      <thead><tr class="text-base-content/60">
        <th>Parite</th><th class="text-right">İşlem</th><th class="text-right">Kazanma</th>
        <th class="text-right">Ort. net R</th><th class="text-right">Toplam net R</th>
      </tr></thead>
      <tbody>${satirlar.map(([p, ist]) => `
        <tr data-parite="${kacis(p)}" class="cursor-pointer hover:bg-base-200 ${filtre.parite === p ? "bg-base-200" : ""}">
          <td class="font-medium">${kacis(p)}
            ${ist.n < ORNEKLEM_ESIGI ? `<span class="badge badge-warning badge-soft badge-xs ml-1">örneklem küçük</span>` : ""}</td>
          <td class="text-right tabular-nums">${ist.n}</td>
          <td class="text-right tabular-nums">${fmtYuzde(ist.kazanma)}</td>
          <td class="text-right tabular-nums ${renk(ist.ortNet)}">${fmtR(ist.ortNet)}</td>
          <td class="text-right tabular-nums font-medium ${renk(ist.toplamNet)}">${fmtR(ist.toplamNet)}</td>
        </tr>`).join("")}
      </tbody>
    </table>`;
}

const ikonLink = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" class="size-4"><path d="M12.232 4.232a2.5 2.5 0 0 1 3.536 3.536l-1.225 1.224a.75.75 0 0 0 1.061 1.06l1.224-1.224a4 4 0 0 0-5.656-5.656l-3 3a4 4 0 0 0 .225 5.865.75.75 0 0 0 .977-1.138 2.5 2.5 0 0 1-.142-3.667l3-3Z"/><path d="M11.603 7.963a.75.75 0 0 0-.977 1.138 2.5 2.5 0 0 1 .142 3.667l-3 3a2.5 2.5 0 0 1-3.536-3.536l1.225-1.224a.75.75 0 0 0-1.061-1.06l-1.224 1.224a4 4 0 1 0 5.656 5.656l3-3a4 4 0 0 0-.225-5.865Z"/></svg>`;
const ikonKalem = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" class="size-4"><path d="m5.433 13.917 1.262-3.155A4 4 0 0 1 7.58 9.42l6.92-6.918a2.121 2.121 0 0 1 3 3l-6.92 6.918c-.383.383-.84.685-1.343.886l-3.154 1.262a.5.5 0 0 1-.65-.65Z"/><path d="M3.5 5.75c0-.69.56-1.25 1.25-1.25H10A.75.75 0 0 0 10 3H4.75A2.75 2.75 0 0 0 2 5.75v9.5A2.75 2.75 0 0 0 4.75 18h9.5A2.75 2.75 0 0 0 17 15.25V10a.75.75 0 0 0-1.5 0v5.25c0 .69-.56 1.25-1.25 1.25h-9.5c-.69 0-1.25-.56-1.25-1.25v-9.5Z"/></svg>`;
const ikonCop = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" class="size-4"><path fill-rule="evenodd" d="M8.75 1A2.75 2.75 0 0 0 6 3.75v.443c-.795.077-1.584.176-2.365.298a.75.75 0 1 0 .23 1.482l.149-.022.841 10.518A2.75 2.75 0 0 0 7.596 19h4.807a2.75 2.75 0 0 0 2.742-2.53l.841-10.52.149.023a.75.75 0 0 0 .23-1.482A41.03 41.03 0 0 0 14 4.193V3.75A2.75 2.75 0 0 0 11.25 1h-2.5ZM10 4c.84 0 1.673.025 2.5.075V3.75c0-.69-.56-1.25-1.25-1.25h-2.5c-.69 0-1.25.56-1.25 1.25v.325C8.327 4.025 9.16 4 10 4ZM8.58 7.72a.75.75 0 0 0-1.5.06l.3 7.5a.75.75 0 1 0 1.5-.06l-.3-7.5Zm4.34.06a.75.75 0 1 0-1.5-.06l-.3 7.5a.75.75 0 1 0 1.5.06l.3-7.5Z" clip-rule="evenodd"/></svg>`;

function renderListe(liste) {
  $("#liste-ozet").textContent = liste.length ? `${liste.length} kayıt` : "";
  if (!liste.length) {
    $("#islem-listesi").innerHTML = veri.islemler.length
      ? `<p class="py-8 text-center text-sm text-base-content/50">Bu filtrede işlem yok.</p>`
      : `<p class="py-8 text-center text-sm text-base-content/50">Henüz işlem yok. İlk işlemini soldaki formdan gir.</p>`;
    return;
  }
  const sirali = [...liste].sort((a, b) => kronolojik(b, a));
  $("#islem-listesi").innerHTML = `
    <table class="table table-sm">
      <thead><tr class="text-base-content/60">
        <th>Tarih</th><th>Strateji</th><th>Parite</th><th>Yön</th>
        <th class="text-right">Giriş</th><th class="text-right">Stop</th><th class="text-right">Çıkış</th>
        <th class="text-right">Brüt</th><th class="text-right">Net</th><th>Not</th><th></th>
      </tr></thead>
      <tbody>${sirali.map((i) => {
        const h = hesapla(i);
        const s = stratejiBul(i.stratejiId);
        return `<tr class="hover:bg-base-200 ${duzenlenenIslem === i.id ? "bg-base-200" : ""}">
          <td class="whitespace-nowrap tabular-nums">${new Date(i.tarih + "T00:00").toLocaleDateString("tr-TR")}</td>
          <td class="whitespace-nowrap">${s ? kacis(s.ad) : "<span class='text-base-content/40'>silinmiş</span>"}</td>
          <td class="whitespace-nowrap">${kacis(i.parite)} <span class="text-base-content/40">${kacis(i.zd)}</span></td>
          <td><span class="badge badge-soft badge-sm ${i.yon === "long" ? "badge-success" : "badge-error"}">${i.yon === "long" ? "Long" : "Short"}</span></td>
          <td class="text-right tabular-nums">${fmtFiyat(i.giris)}</td>
          <td class="text-right tabular-nums">${fmtFiyat(i.stop)}</td>
          <td class="text-right tabular-nums">${fmtFiyat(i.cikis)}</td>
          <td class="text-right tabular-nums text-base-content/60">${fmtR(h.brut)}</td>
          <td class="text-right tabular-nums font-medium ${renk(h.net)}">${fmtR(h.net)}</td>
          <td class="max-w-56 truncate text-base-content/70" title="${kacis(i.not)}">${kacis(i.not)}</td>
          <td class="whitespace-nowrap text-right">
            ${guvenliLink(i.link) ? `<a href="${kacis(i.link)}" target="_blank" rel="noopener" class="btn btn-ghost btn-xs btn-square" title="Grafiği aç">${ikonLink}</a>` : ""}
            <button type="button" data-duzenle="${i.id}" class="btn btn-ghost btn-xs btn-square" title="Düzenle">${ikonKalem}</button>
            <button type="button" data-sil="${i.id}" class="btn btn-ghost btn-xs btn-square hover:text-error" title="Sil">${ikonCop}</button>
          </td>
        </tr>`;
      }).join("")}
      </tbody>
    </table>`;
}

// ─── İşlem formu ─────────────────────────────────────────────────────────────
const form = $("#islem-formu");

$("#zd-secici").innerHTML = ZAMAN_DILIMLERI.map((z) =>
  `<input class="join-item btn btn-sm flex-1" type="radio" name="zd" value="${z}" aria-label="${z}" ${z === "4h" ? "checked" : ""}>`
).join("");

function formOku() {
  const d = new FormData(form);
  const hedefHam = String(d.get("hedef") || "").trim();
  return {
    stratejiId: d.get("strateji") || "",
    parite: String(d.get("parite") || "").toUpperCase().replace(/[^A-Z0-9]/g, ""),
    zd: d.get("zd") || "4h",
    tarih: d.get("tarih") || "",
    yon: d.get("yon") || "long",
    giris: sayiOku(d.get("giris")),
    stop: sayiOku(d.get("stop")),
    hedef: hedefHam ? sayiOku(hedefHam) : null,
    cikis: sayiOku(d.get("cikis")),
    link: String(d.get("link") || "").trim(),
    not: String(d.get("not") || "").trim(),
  };
}

function dogrula(i) {
  if (!i.stratejiId) return "Önce bir strateji seç. Hiç yoksa yukarıdaki + Strateji ile ekle.";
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
  return null;
}

function onizleme() {
  const i = formOku();
  const kutu = $("#onizleme");
  const hazir = i.giris > 0 && i.stop > 0 && i.giris !== i.stop &&
    ((i.yon === "long" && i.stop < i.giris) || (i.yon === "short" && i.stop > i.giris));
  if (!hazir) {
    kutu.className = "rounded-box bg-base-200 px-3 py-2.5 text-sm tabular-nums text-base-content/60";
    kutu.textContent = "Giriş, stop ve çıkışı girince R burada hesaplanır.";
    return;
  }
  const h = hesapla({ ...i, cikis: i.cikis > 0 ? i.cikis : i.giris });
  const satirlar = [
    `<div class="flex justify-between"><span>1R</span><span>${fmtFiyat(h.risk)}</span></div>`,
    h.planRR != null && isFinite(h.planRR)
      ? `<div class="flex justify-between"><span>Planlanan</span><span>${fmtR(h.planRR)}</span></div>` : "",
    `<div class="flex justify-between"><span>Maliyet (%1)</span><span class="text-error">${fmtR(-h.maliyet)}</span></div>`,
  ];
  if (i.cikis > 0) {
    satirlar.push(
      `<div class="flex justify-between"><span>Brüt</span><span>${fmtR(h.brut)}</span></div>`,
      `<div class="mt-1 flex justify-between border-t border-base-300 pt-1 font-semibold text-base-content"><span>Net</span><span class="${renk(h.net)}">${fmtR(h.net)}</span></div>`
    );
  }
  if (h.maliyet > 0.5) {
    satirlar.push(`<div class="mt-1 text-xs text-warning">Maliyet 1R'nin yarısını aşıyor: stop fiyata göre çok dar.</div>`);
  }
  kutu.className = "rounded-box bg-base-200 px-3 py-2.5 text-sm tabular-nums text-base-content/70 space-y-0.5";
  kutu.innerHTML = satirlar.join("");
}

function hataGoster(kutu, mesaj) {
  kutu.textContent = mesaj || "";
  kutu.classList.toggle("hidden", !mesaj);
}

function formuSifirla(tamamen = false) {
  // Art arda giriş için strateji, parite, zaman dilimi, yön ve tarih korunur; fiyatlar temizlenir.
  ["giris", "stop", "hedef", "cikis", "link", "not"].forEach((ad) => (form.elements[ad].value = ""));
  if (tamamen) form.elements.tarih.value = "";
  duzenlenenIslem = null;
  $("#form-baslik").textContent = "Yeni işlem";
  $("#form-gonder").textContent = "Kaydet";
  $("#form-vazgec").classList.add("hidden");
  hataGoster($("#form-hata"), "");
  onizleme();
}

form.addEventListener("input", onizleme);
form.addEventListener("change", onizleme);

form.addEventListener("submit", (e) => {
  e.preventDefault();
  const i = formOku();
  const hata = dogrula(i);
  hataGoster($("#form-hata"), hata);
  if (hata) return;

  if (duzenlenenIslem) {
    const eski = veri.islemler.find((x) => x.id === duzenlenenIslem);
    Object.assign(eski, i);
    bildir("İşlem güncellendi.");
  } else {
    veri.islemler.push({ id: yeniId(), olusturma: Date.now(), ...i });
    bildir(`İşlem kaydedildi · net ${fmtR(hesapla(i).net)}`);
  }
  kaydet();
  formuSifirla();
  render();
  form.elements.giris.focus();
});

$("#form-vazgec").addEventListener("click", () => { formuSifirla(); render(); });

function islemiDuzenle(id) {
  const i = veri.islemler.find((x) => x.id === id);
  if (!i) return;
  duzenlenenIslem = id;
  const el = form.elements;
  el.strateji.value = i.stratejiId;
  el.parite.value = i.parite;
  el.tarih.value = i.tarih;
  form.querySelector(`[name=zd][value="${i.zd}"]`)?.click();
  form.querySelector(`[name=yon][value="${i.yon}"]`).checked = true;
  el.giris.value = i.giris;
  el.stop.value = i.stop;
  el.hedef.value = i.hedef ?? "";
  el.cikis.value = i.cikis;
  el.link.value = i.link || "";
  el.not.value = i.not || "";
  $("#form-baslik").textContent = "İşlemi düzenle";
  $("#form-gonder").textContent = "Güncelle";
  $("#form-vazgec").classList.remove("hidden");
  hataGoster($("#form-hata"), "");
  onizleme();
  render();
  form.scrollIntoView({ behavior: "smooth", block: "start" });
}

$("#islem-listesi").addEventListener("click", (e) => {
  const duzenle = e.target.closest("[data-duzenle]");
  const sil = e.target.closest("[data-sil]");
  if (duzenle) islemiDuzenle(duzenle.dataset.duzenle);
  if (sil && confirm("Bu işlem silinsin mi? Geri alınamaz.")) {
    veri.islemler = veri.islemler.filter((x) => x.id !== sil.dataset.sil);
    if (duzenlenenIslem === sil.dataset.sil) formuSifirla();
    kaydet();
    render();
    bildir("İşlem silindi.", "info");
  }
});

// ─── Filtreler ───────────────────────────────────────────────────────────────
$("#filtre-strateji").addEventListener("change", (e) => {
  filtre.strateji = e.target.value;
  if (filtre.strateji !== "tumu") form.elements.strateji.value = filtre.strateji;
  render();
});

function pariteSec(p) {
  filtre.parite = filtre.parite === p && p !== "tumu" ? "tumu" : p;
  render();
}
$("#parite-sekmeleri").addEventListener("click", (e) => {
  const b = e.target.closest("[data-parite]");
  if (b) pariteSec(b.dataset.parite);
});
$("#parite-tablosu").addEventListener("click", (e) => {
  const r = e.target.closest("[data-parite]");
  if (r) pariteSec(r.dataset.parite);
});

// ─── Strateji penceresi ──────────────────────────────────────────────────────
const modal = $("#strateji-modal");
const sForm = $("#strateji-formu");

function stratejiPenceresi(id = null) {
  duzenlenenStrateji = id;
  const s = id ? stratejiBul(id) : null;
  sForm.elements.ad.value = s?.ad || "";
  sForm.elements.kart.value = s?.kart || "";
  sForm.elements.aciklama.value = s?.aciklama || "";
  $("#strateji-modal-baslik").textContent = s ? "Stratejiyi düzenle" : "Yeni strateji";
  $("#strateji-sil").classList.toggle("hidden", !s);
  hataGoster($("#strateji-hata"), "");
  modal.showModal();
  sForm.elements.ad.focus();
}

$("#strateji-ekle").addEventListener("click", () => stratejiPenceresi());
$("#strateji-duzenle").addEventListener("click", () => stratejiPenceresi(filtre.strateji));
$("#strateji-iptal").addEventListener("click", () => modal.close());

sForm.addEventListener("submit", (e) => {
  e.preventDefault();
  const ad = sForm.elements.ad.value.trim();
  const kart = sForm.elements.kart.value.trim().toUpperCase();
  const aciklama = sForm.elements.aciklama.value.trim();
  if (!ad) return hataGoster($("#strateji-hata"), "Stratejiye bir ad ver.");
  const ayniAd = veri.stratejiler.find((s) => s.ad.toLocaleLowerCase("tr") === ad.toLocaleLowerCase("tr") && s.id !== duzenlenenStrateji);
  if (ayniAd) return hataGoster($("#strateji-hata"), "Bu adda bir strateji zaten var.");

  if (duzenlenenStrateji) {
    Object.assign(stratejiBul(duzenlenenStrateji), { ad, kart, aciklama });
    bildir("Strateji güncellendi.");
  } else {
    const yeni = { id: yeniId(), ad, kart, aciklama };
    veri.stratejiler.push(yeni);
    filtre.strateji = yeni.id;
    render();
    form.elements.strateji.value = yeni.id;
    bildir("Strateji eklendi.");
  }
  kaydet();
  modal.close();
  render();
});

$("#strateji-sil").addEventListener("click", () => {
  const bagli = veri.islemler.filter((i) => i.stratejiId === duzenlenenStrateji).length;
  if (bagli) {
    return hataGoster($("#strateji-hata"), `Bu stratejiye bağlı ${bagli} işlem var. Önce onları sil ya da başka stratejiye taşı.`);
  }
  if (!confirm("Strateji silinsin mi?")) return;
  veri.stratejiler = veri.stratejiler.filter((s) => s.id !== duzenlenenStrateji);
  filtre.strateji = "tumu";
  kaydet();
  modal.close();
  render();
  bildir("Strateji silindi.", "info");
});

// ─── Yedekleme ───────────────────────────────────────────────────────────────
$("#disa-aktar").addEventListener("click", () => {
  const icerik = JSON.stringify({ surum: 1, disaAktarim: new Date().toISOString(), ...veri }, null, 2);
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([icerik], { type: "application/json" }));
  a.download = `backtest-defteri-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  bildir(`${veri.islemler.length} işlem dışa aktarıldı.`);
});

$("#ice-aktar").addEventListener("change", async (e) => {
  const dosya = e.target.files[0];
  e.target.value = "";
  if (!dosya) return;
  try {
    const v = JSON.parse(await dosya.text());
    if (!Array.isArray(v.stratejiler) || !Array.isArray(v.islemler)) throw new Error("biçim");
    const gecerli = v.islemler.every((i) => i.id && i.tarih && i.giris > 0 && i.stop > 0 && i.cikis > 0 && i.giris !== i.stop);
    if (!gecerli) throw new Error("işlem");
    const onay = confirm(
      `Şu anki ${veri.islemler.length} işlem silinip dosyadaki ${v.islemler.length} işlem ve ` +
      `${v.stratejiler.length} strateji yüklenecek. Devam edilsin mi?`);
    if (!onay) return;
    veri = { stratejiler: v.stratejiler, islemler: v.islemler };
    filtre.strateji = "tumu";
    filtre.parite = "tumu";
    kaydet();
    formuSifirla(true);
    render();
    bildir("Yedek yüklendi.");
  } catch {
    bildir("Dosya okunamadı: bu uygulamanın dışa aktardığı bir yedek değil.", "error");
  }
});

// ─── Başlat ──────────────────────────────────────────────────────────────────
render();
onizleme();
