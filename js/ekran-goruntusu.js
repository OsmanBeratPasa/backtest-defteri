"use strict";

// Ekran görüntüsü (Tur 8, 28, 51): üst araçlardaki kamera düğmesi küçük bir menü açar.
// Eylemler: Panoya kopyala, PNG indir. Seçenekler: üst bilgi (parite, dilim, tarih [kör seansta gizli],
// strateji, not satırı), filigran ve 1× / 2× çözünürlük. Pano izni yoksa otomatik indirir ve bildirir.
// Çizimler grafik kütüphanesinin üst katmanıyla (takeScreenshot(true)) alınır; çekim anında seçim geçici bırakılır.
// Dosya adı biçimi değişmedi: replay-<parite>-<zd>-<yyyy-aa-gg-ss-dd>.png.

const EG_MODUL = "ekran-goruntusu";
const EG_NOT_SINIRI = 120;
const EKRAN_IKON = '<path d="M3.5 7h2.3l1.2-2h6l1.2 2h2.3a1 1 0 011 1v7a1 1 0 01-1 1h-13a1 1 0 01-1-1V8a1 1 0 011-1z" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/><circle cx="10" cy="11.2" r="2.7" fill="none" stroke="currentColor" stroke-width="1.4"/>';

const egDurum = {
  not: "",
  dugme: null,
  yedekMenu: null,
};

function egAyarOku() {
  const ham = ayar && typeof ayar.ekranGoruntusu === "object" && ayar.ekranGoruntusu && !Array.isArray(ayar.ekranGoruntusu)
    ? ayar.ekranGoruntusu : {};
  return {
    ustBilgi: ham.ustBilgi === true,
    filigran: ham.filigran === true,
    olcek: ham.olcek === 2 ? 2 : 1,
  };
}

function egAyarYaz(degisiklik) {
  const guncel = { ...egAyarOku(), ...degisiklik };
  ayar.ekranGoruntusu = {
    ustBilgi: !!guncel.ustBilgi,
    filigran: !!guncel.filigran,
    olcek: guncel.olcek === 2 ? 2 : 1,
  };
  ayarKaydet();
}

function ekranDosyaAdi(simdi = new Date()) {
  const iki = (n) => String(n).padStart(2, "0");
  const zaman = `${simdi.getFullYear()}-${iki(simdi.getMonth() + 1)}-${iki(simdi.getDate())}-${iki(simdi.getHours())}-${iki(simdi.getMinutes())}`;
  return `replay-${durum.parite}-${durum.zd}-${zaman}.png`;
}

function egStratejiAdi() {
  const poz = typeof acikPozisyon === "function" ? guvenli(EG_MODUL, acikPozisyon, null)() : null;
  const sid = poz?.stratejiId || ayar.stratejiId || "";
  if (sid && typeof dfDepoOku === "function") {
    const liste = guvenli(EG_MODUL, () => dfDepoOku()?.ham?.stratejiler || [], [])();
    const s = liste.find((x) => x && String(x.id) === String(sid));
    if (s?.ad) return String(s.ad);
  }
  const sec = $("#strateji");
  if (sec && sec.value) {
    const metin = sec.selectedOptions?.[0]?.textContent || "";
    return metin.replace(/^Strateji:\s*/i, "").trim();
  }
  return "";
}

// Kör seansta tarih kesinlikle boş bırakılır (hiçbir yıl/ay/gün/saat bilgisi sızmaz).
function egUstBilgi(not) {
  const kor = typeof korAcik === "function" && !!guvenli(EG_MODUL, korAcik, false)();
  let tarih = "";
  if (!kor && durum.mumlar && durum.i >= 0 && durum.mumlar[durum.i]) {
    const t = durum.mumlar[durum.i][0];
    const saatAdi = typeof pariteSaatAdi === "function" ? pariteSaatAdi(durum.parite) : "UTC";
    const tarihYazi = typeof zamanYaz === "function" ? zamanYaz(t) : new Date(t * 1000).toISOString().slice(0, 16).replace("T", " ");
    tarih = `${tarihYazi} ${saatAdi}`.trim();
  }
  return {
    parite: durum.parite || "",
    zd: durum.zd || "",
    kor,
    tarih,
    strateji: egStratejiAdi(),
    not: String(not ?? "").trim().slice(0, EG_NOT_SINIRI),
  };
}

function egMetinKes(ctx, metin, maxGen) {
  if (ctx.measureText(metin).width <= maxGen) return metin;
  let m = metin;
  while (m.length > 1 && ctx.measureText(m + "…").width > maxGen) m = m.slice(0, -1);
  return m + "…";
}

function egTuvalOlustur(secenek = {}) {
  const o = { ...egAyarOku(), not: egDurum.not, ...secenek };
  const olcek = o.olcek === 2 ? 2 : 1;
  const ustBilgi = !!o.ustBilgi;
  const filigran = !!o.filigran;

  // Tutamaksız çekim: seçimi geçici bırak, katmanı yeniden çizdir; takeScreenshot bekleyen çizimi hemen işler.
  const secili = cizim.secili, uzerinde = cizim.uzerinde;
  cizim.secili = null; cizim.uzerinde = null;
  let kaynak;
  try {
    cizimKatmani.guncelle();
    kaynak = grafik.takeScreenshot(true);
  } finally {
    cizim.secili = secili; cizim.uzerinde = uzerinde;
    cizimKatmani.guncelle();
  }

  if (!ustBilgi && !filigran && olcek === 1) return kaynak;

  const bilgi = ustBilgi ? egUstBilgi(o.not) : null;
  const baslikH = ustBilgi ? (bilgi.not ? 54 : 34) * olcek : 0;
  const w = kaynak.width * olcek;
  const h = kaynak.height * olcek;
  const tuval = document.createElement("canvas");
  tuval.width = w;
  tuval.height = h + baslikH;
  const ctx = tuval.getContext("2d");
  const r = renkler();
  const yaziTipi = typeof YAZI_TIPI === "string" ? YAZI_TIPI : '"Segoe UI", system-ui, sans-serif';

  if (ustBilgi) {
    ctx.fillStyle = r.panel || r.zemin;
    ctx.fillRect(0, 0, w, baslikH);
    ctx.fillStyle = r.cizgi;
    ctx.fillRect(0, baslikH - Math.max(1, olcek), w, Math.max(1, olcek));

    const padX = 14 * olcek;
    const solY = 17 * olcek;
    let x = padX;
    ctx.textBaseline = "middle";
    ctx.textAlign = "start";

    const ana = `${bilgi.parite} · ${bilgi.zd}`;
    ctx.font = `600 ${13 * olcek}px ${yaziTipi}`;
    ctx.fillStyle = r.anaYazi;
    ctx.fillText(ana, x, solY);
    x += ctx.measureText(ana).width;

    const parcalar = [bilgi.kor ? "Kör seans" : bilgi.tarih];
    if (bilgi.strateji) parcalar.push(bilgi.strateji);
    const ek = parcalar.filter(Boolean).join("  ·  ");
    if (ek) {
      ctx.font = `400 ${12 * olcek}px ${yaziTipi}`;
      ctx.fillStyle = r.yazi;
      const ayirac = "  ·  ";
      const kalan = Math.max(0, w - x - padX);
      if (kalan > 24 * olcek) ctx.fillText(egMetinKes(ctx, ayirac + ek, kalan), x, solY);
    }

    if (bilgi.not) {
      ctx.font = `400 ${12 * olcek}px ${yaziTipi}`;
      ctx.fillStyle = r.anaYazi;
      ctx.fillText(egMetinKes(ctx, bilgi.not, Math.max(0, w - padX * 2)), padX, 39 * olcek);
    }
  }

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(kaynak, 0, baslikH, w, h);

  if (filigran) {
    // Tarih içermez: kör seansta da güvenlidir.
    const metin = `${durum.parite} · ${durum.zd}`;
    const boyut = Math.max(20, Math.min(72, Math.round(Math.min(w, h) / 9)));
    ctx.save();
    ctx.globalAlpha = 0.14;
    ctx.fillStyle = r.anaYazi;
    ctx.font = `700 ${boyut}px ${yaziTipi}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(metin, w / 2, baslikH + h / 2);
    ctx.restore();
  }

  return tuval;
}

const egBlobAl = (tuval) => new Promise((coz) => {
  tuval.toBlob((blob) => coz(blob || null), "image/png");
});

function egBlobIndir(blob, ad) {
  const adres = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = adres;
  a.download = ad;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(guvenli(EG_MODUL, () => URL.revokeObjectURL(adres)), 10000);
}

async function egIndir(secenek) {
  if (!durum.mumlar) { bildir("Grafik henüz hazır değil.", "warning"); return false; }
  const ad = ekranDosyaAdi();
  const tuval = egTuvalOlustur(secenek);
  const blob = await egBlobAl(tuval);
  if (!blob) { bildir("Ekran görüntüsü alınamadı.", "error"); return false; }
  egBlobIndir(blob, ad);
  bildir(`Ekran görüntüsü indirildi: ${ad}`, "success");
  return true;
}

async function egKopyala(secenek) {
  if (!durum.mumlar) { bildir("Grafik henüz hazır değil.", "warning"); return false; }
  const ad = ekranDosyaAdi();
  const tuval = egTuvalOlustur(secenek);
  const blob = await egBlobAl(tuval);
  if (!blob) { bildir("Ekran görüntüsü alınamadı.", "error"); return false; }

  const panoVar = typeof navigator !== "undefined" && !!navigator.clipboard?.write && typeof ClipboardItem === "function";
  if (panoVar) {
    try {
      await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
      bildir("Ekran görüntüsü panoya kopyalandı.", "success");
      return true;
    } catch {
      // İzin yok veya pano erişimi reddedildi: indirerek devam et.
    }
  }
  egBlobIndir(blob, ad);
  bildir(`Pano izni yok; PNG olarak indirildi: ${ad}`, "warning");
  return false;
}

function ekranGoruntusuAl(secenek) {
  return egIndir(secenek);
}

// ─── Küçük açılır menü ───────────────────────────────────────────────────────
function egStilEkle() {
  if ($("#eg-stil")) return;
  const s = document.createElement("style");
  s.id = "eg-stil";
  s.textContent =
    ".eg-acilir{padding:0}" +
    ".eg-menu{width:256px;padding:10px;display:flex;flex-direction:column;gap:8px;background:var(--m-panel);color:var(--m-yazi);border-radius:var(--m-kose-kutu)}" +
    ".eg-eylemler{display:grid;grid-template-columns:1fr 1fr;gap:6px}" +
    ".eg-eylemler .dugme{height:30px;padding:0 8px;font-size:12px}" +
    ".eg-ayrac{height:1px;background:var(--m-cizgi)}" +
    ".eg-satir{display:flex;align-items:center;justify-content:space-between;gap:8px;font-size:12px}" +
    ".eg-onay{display:inline-flex;align-items:center;gap:7px;cursor:pointer;user-select:none;font-size:12px;color:var(--m-yazi)}" +
    ".eg-onay input{width:14px;height:14px;margin:0;accent-color:var(--m-vurgu);cursor:pointer}" +
    ".eg-not{width:100%;font-size:12px}" +
    ".eg-olcek{display:inline-flex;border:1px solid var(--m-cizgi);border-radius:var(--m-kose);overflow:hidden}" +
    ".eg-olcek-d{height:24px;padding:0 9px;border-left:1px solid var(--m-cizgi);color:var(--m-yazi2);font-size:11.5px;font-weight:600}" +
    ".eg-olcek-d:first-child{border-left:0}" +
    ".eg-olcek-d:hover{background:var(--m-hover);color:var(--m-yazi)}" +
    ".eg-olcek-d.secili{background:color-mix(in srgb,var(--m-vurgu) 16%,transparent);color:var(--m-vurgu)}";
  (document.head || document.documentElement).appendChild(s);
}

function egMenuKapat() {
  if (typeof acilirKutu !== "undefined" && acilirKutu.capa === egDurum.dugme) {
    acilirKutu.kapat();
  } else if (egDurum.yedekMenu) {
    egDurum.yedekMenu.remove();
    egDurum.yedekMenu = null;
    egDurum.dugme?.setAttribute("aria-expanded", "false");
  }
}

function egMenuKur() {
  egStilEkle();
  const o = egAyarOku();
  const kok = document.createElement("div");
  kok.id = "eg-menu";
  kok.className = "eg-menu";
  kok.innerHTML = `<div class="eg-eylemler">
      <button id="eg-kopyala" type="button" class="dugme birincil">Panoya kopyala</button>
      <button id="eg-indir" type="button" class="dugme">PNG indir</button>
    </div>
    <div class="eg-ayrac"></div>
    <label class="eg-onay"><input id="eg-ust-bilgi" type="checkbox"${o.ustBilgi ? " checked" : ""}><span>Üst bilgi</span></label>
    <input id="eg-not" type="text" class="girdi eg-not" maxlength="${EG_NOT_SINIRI}" value="${kacis(egDurum.not)}" placeholder="Not satırı (isteğe bağlı)" aria-label="Not satırı" autocomplete="off" spellcheck="false">
    <label class="eg-onay"><input id="eg-filigran" type="checkbox"${o.filigran ? " checked" : ""}><span>Filigran</span></label>
    <div class="eg-satir">
      <span class="ikincil">Çözünürlük</span>
      <div class="eg-olcek" role="radiogroup" aria-label="Çözünürlük">
        <button type="button" class="eg-olcek-d${o.olcek === 1 ? " secili" : ""}" data-eg-olcek="1" role="radio" aria-checked="${o.olcek === 1}">1×</button>
        <button type="button" class="eg-olcek-d${o.olcek === 2 ? " secili" : ""}" data-eg-olcek="2" role="radio" aria-checked="${o.olcek === 2}">2×</button>
      </div>
    </div>`;

  const ustKutu = kok.querySelector("#eg-ust-bilgi");
  const notKutu = kok.querySelector("#eg-not");
  const filigranKutu = kok.querySelector("#eg-filigran");
  const secenekOku = () => ({ ...egAyarOku(), not: egDurum.not });

  dinle(kok.querySelector("#eg-kopyala"), "click", () => {
    const s = secenekOku();
    egMenuKapat();
    return egKopyala(s);
  }, EG_MODUL);

  dinle(kok.querySelector("#eg-indir"), "click", () => {
    const s = secenekOku();
    egMenuKapat();
    return egIndir(s);
  }, EG_MODUL);

  dinle(ustKutu, "change", () => egAyarYaz({ ustBilgi: ustKutu.checked }), EG_MODUL);
  dinle(filigranKutu, "change", () => egAyarYaz({ filigran: filigranKutu.checked }), EG_MODUL);
  dinle(notKutu, "input", () => {
    egDurum.not = notKutu.value;
    if (egDurum.not.trim() && !ustKutu.checked) {
      ustKutu.checked = true;
      egAyarYaz({ ustBilgi: true });
    }
  }, EG_MODUL);

  dinle(kok.querySelector(".eg-olcek"), "click", (e) => {
    const b = e.target.closest("[data-eg-olcek]");
    if (!b) return;
    const olcek = b.dataset.egOlcek === "2" ? 2 : 1;
    egAyarYaz({ olcek });
    for (const d of kok.querySelectorAll("[data-eg-olcek]")) {
      const etkin = Number(d.dataset.egOlcek) === olcek;
      d.classList.toggle("secili", etkin);
      d.setAttribute("aria-checked", String(etkin));
    }
  }, EG_MODUL);

  return kok;
}

function egDugmeTikla() {
  const b = egDurum.dugme;
  if (!b) return;
  if (typeof acilirKutu !== "undefined") {
    const acildi = acilirKutu.ac(b, egMenuKur(), {
      hiza: "sag",
      yon: "alt",
      sinif: "eg-acilir",
      etiket: "Ekran görüntüsü",
      kapaninca: () => b.setAttribute("aria-expanded", "false"),
    });
    b.setAttribute("aria-expanded", String(!!acildi));
    return;
  }
  if (egDurum.yedekMenu) { egMenuKapat(); return; }
  const m = egMenuKur();
  const r = b.getBoundingClientRect();
  m.style.cssText = `position:fixed;top:${r.bottom + 4}px;right:${Math.max(4, innerWidth - r.right)}px;z-index:45;`;
  document.body.appendChild(m);
  egDurum.yedekMenu = m;
  b.setAttribute("aria-expanded", "true");
}

$("#ust-araclar")?.insertAdjacentHTML("beforeend",
  `<button type="button" id="ekran-goruntusu" class="d kare" aria-haspopup="dialog" aria-expanded="false" data-ipucu="Ekran görüntüsü" aria-label="Ekran görüntüsü">` +
  `<svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true">${EKRAN_IKON}</svg></button>`);

egDurum.dugme = $("#ekran-goruntusu");
if (egDurum.dugme) dinle(egDurum.dugme, "click", egDugmeTikla, EG_MODUL);

modulHazir("ekran-goruntusu");
