"use strict";

// Test koşucusu. Sayfayı gerçek bir tarayıcıda (penceresiz Edge) açar; fareyi ve klavyeyi tarayıcının
// hata ayıklama kapısından (CDP) yönetir, yani tıklamalar gerçek kullanıcı tıklaması gibi işlenir.
// Kurulum gerektirmez: yalnızca Node (22 ve üstü, yerleşik WebSocket için) ve Edge ya da Chrome.
//
//   node test/kos.js                 bütün takımlar (test/takimlar/*.test.js)
//   node test/kos.js cizim replay    yalnızca adı geçen takımlar
//   node test/kos.js test/olcum/hiz.js   yoluyla verilen takım dosyası (içinde / ya da \ olan argüman yoldur;
//                                    "bütün takımlar"a girmeyen ölçüm ve tek seferlik betikler için)
//
// Takım dosyası:  module.exports = async (t) => { … };   (isteğe bağlı: module.exports.zamanAsimi = ms)
//
// t.sayfa("replay.html")   sayfayı açar, yönetme nesnesi döner (aşağıda "Sayfa")
// t.betik("a.js", …)       dosyaları tarayıcısız, Node içinde çalıştırır (saf hesap testleri için)
// t.dogru / t.esit / t.yakin   kontroller
// t.cikti("ad.png")        test çıktıları için dosya yolu (test/cikti/, git dışında)
//
// Sayfa nesnesinde ayrıca: s.diyaloglar (sayfanın açtığı confirm/alert kutuları: { tur, mesaj }) ve
// s.diyalogCevabi(kabul): sonraki kutulara verilecek cevap (varsayılan: kabul). Kutular kendiliğinden
// cevaplanır; yoksa sayfa kutu kapanana kadar donar.
//
// Her takım kendi tarayıcı bağlamında çalışır: tarayıcı deposu (localStorage) boş başlar ve takımlar
// birbirinin verisini görmez. Aynı takımın açtığı sayfalar depoyu paylaşır (yenileme, defter ↔ replay).
// Kapı numarası tarayıcıya bırakılır (0), profil klasörü her koşuda yenidir: birkaç koşu aynı anda çalışabilir.
//
// Ağ yok (Tur 9): her sayfaya, betiklerinden önce AG_KAPALI eklenir: canlı mod kapalı (window.canliTest = { kapali: true })
// ve dış adreslere fetch/WebSocket açılamaz. Takımlar çevrimdışı ve belirlenimci koşar. Canlı modu sınayan takım
// (canli.test.js) sayfayı about:blank'te açıp kendi betiğini s.cdp("Page.addScriptToEvaluateOnNewDocument") ile ekler.

const { spawn } = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const vm = require("node:vm");
const { pathToFileURL } = require("node:url");

const KOK = path.resolve(__dirname, "..");
const TAKIM_KLASORU = path.join(__dirname, "takimlar");
const CIKTI_KLASORU = path.join(__dirname, "cikti");
const VARSAYILAN_ZAMAN_ASIMI = 180000;
const TARAYICILAR = [
  process.env.TARAYICI,
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
  "C:/Program Files/Microsoft/Edge/Application/msedge.exe",
  "C:/Program Files/Google/Chrome/Application/chrome.exe",
].filter(Boolean);

const bekle = (ms) => new Promise((coz) => setTimeout(coz, ms));

// ─── Tarayıcı ────────────────────────────────────────────────────────────────
async function tarayiciAc() {
  const exe = TARAYICILAR.find((p) => fs.existsSync(p));
  if (!exe) throw new Error("Edge ya da Chrome bulunamadı. Yolunu TARAYICI ortam değişkeniyle ver.");
  const profil = fs.mkdtempSync(path.join(os.tmpdir(), "bd-test-"));
  const surec = spawn(exe, [
    "--headless=new", "--remote-debugging-port=0", `--user-data-dir=${profil}`,
    "--no-first-run", "--no-default-browser-check", "--disable-extensions", "--mute-audio",
    "--hide-scrollbars", "--allow-file-access-from-files", "--window-size=1400,900", "about:blank",
  ], { stdio: "ignore" });

  // Tarayıcı seçtiği kapıyı profil klasöründeki bu dosyaya yazar: 1. satır kapı, 2. satır bağlantı yolu.
  const kapiDosyasi = path.join(profil, "DevToolsActivePort");
  let satirlar = [];
  for (let k = 0; k < 200 && satirlar.length < 2; k++) {
    await bekle(100);
    try { satirlar = fs.readFileSync(kapiDosyasi, "utf8").trim().split(/\r?\n/); } catch { /* henüz yazılmadı */ }
  }
  if (satirlar.length < 2) { surec.kill(); throw new Error("Tarayıcı açılmadı (hata ayıklama kapısı gelmedi)."); }

  const ws = new WebSocket(`ws://127.0.0.1:${satirlar[0]}${satirlar[1]}`);
  await new Promise((coz, reddet) => {
    ws.onopen = coz;
    ws.onerror = () => reddet(new Error("Tarayıcıya bağlanılamadı."));
  });

  let sira = 0;
  const bekleyen = new Map(), dinleyiciler = new Set();
  ws.onmessage = (ev) => {
    const m = JSON.parse(ev.data);
    if (!m.id) { for (const d of dinleyiciler) d(m); return; }
    const b = bekleyen.get(m.id);
    if (!b) return;
    bekleyen.delete(m.id);
    if (m.error) b.reddet(new Error(`${b.method}: ${m.error.message}`)); else b.coz(m.result);
  };
  const gonder = (method, params = {}, sessionId) => new Promise((coz, reddet) => {
    const id = ++sira;
    bekleyen.set(id, { coz, reddet, method });
    ws.send(JSON.stringify({ id, method, params, ...(sessionId ? { sessionId } : {}) }));
  });

  async function kapat() {
    try { await Promise.race([gonder("Browser.close"), bekle(2000)]); } catch { /* zaten kapanmış */ }
    try { ws.close(); } catch { /* önemsiz */ }
    surec.kill();
    // Tarayıcı dosyalarını bırakana kadar klasör silinemeyebilir; birkaç kez denenir.
    for (let k = 0; k < 10; k++) {
      try { fs.rmSync(profil, { recursive: true, force: true }); break; } catch { await bekle(300); }
    }
  }
  return { gonder, dinleyiciler, kapat };
}

// ─── Sayfa ───────────────────────────────────────────────────────────────────
// Her sayfaya yüklenmeden önce eklenen betik (bkz. sayfaAc). Yerel adresler (file:, data:, blob:, about:) serbest;
// gerisine fetch hemen reddedilir, WebSocket hemen error + close verir. Böylece bütün takımlar çevrimdışı ve
// belirlenimci koşar; bir modül yanlışlıkla ağa çıkmaya kalkarsa bile gerçek istek gitmez.
const AG_KAPALI = `(() => {
  window.canliTest = { kapali: true };
  const yerel = (u) => { try { return /^(file|data|blob|about):/i.test(new URL(String(u), location.href).protocol); } catch { return true; } };
  const asilFetch = window.fetch;
  window.fetch = function (girdi, secenek) {
    const u = typeof girdi === "string" ? girdi : girdi && girdi.url;
    if (!yerel(u)) return Promise.reject(new TypeError("Test: ağ kapalı (" + u + ")"));
    return asilFetch.call(this, girdi, secenek);
  };
  class KapaliSoket extends EventTarget {
    constructor(url) {
      super();
      this.url = String(url); this.readyState = 0; this.onopen = this.onmessage = this.onerror = this.onclose = null;
      setTimeout(() => {
        this.readyState = 3;
        const h = new Event("error"); this.onerror?.(h); this.dispatchEvent(h);
        const k = new CloseEvent("close", { code: 1006, reason: "Test: ağ kapalı" }); this.onclose?.(k); this.dispatchEvent(k);
      }, 0);
    }
    send() {}
    close() { this.readyState = 3; }
  }
  Object.assign(KapaliSoket, { CONNECTING: 0, OPEN: 1, CLOSING: 2, CLOSED: 3 });
  window.WebSocket = KapaliSoket;
})();`;

const TUS_KODU = { Enter: 13, Escape: 27, Delete: 46, Backspace: 8, Tab: 9, " ": 32,
  ArrowLeft: 37, ArrowUp: 38, ArrowRight: 39, ArrowDown: 40, Home: 36, End: 35 };

async function sayfaAc(tarayici, baglam, url, { genislik = 1400, yukseklik = 900 } = {}) {
  const { targetId } = await tarayici.gonder("Target.createTarget", { url: "about:blank", browserContextId: baglam });
  const { sessionId } = await tarayici.gonder("Target.attachToTarget", { targetId, flatten: true });
  const g = (method, params) => tarayici.gonder(method, params, sessionId);

  // Sayfada yakalanmamış hata ve console.error çıktıları. Takımlar "hiç hata yok" diye kontrol edebilir.
  const hatalar = [], diyaloglar = [];
  let yuklendi = null, diyalogKabul = true;
  const olay = (m) => {
    if (m.sessionId !== sessionId) return;
    if (m.method === "Page.javascriptDialogOpening") {
      // confirm/alert: sayfa cevap gelene kadar durur; hemen cevaplanır ve kaydedilir.
      diyaloglar.push({ tur: m.params.type, mesaj: m.params.message });
      g("Page.handleJavaScriptDialog", { accept: diyalogKabul }).catch(() => {});
    } else if (m.method === "Runtime.exceptionThrown") {
      const d = m.params.exceptionDetails;
      hatalar.push(d.exception?.description || d.text);
    } else if (m.method === "Runtime.consoleAPICalled" && m.params.type === "error") {
      hatalar.push(m.params.args.map((a) => a.value ?? a.description ?? "").join(" "));
    } else if (m.method === "Page.loadEventFired") yuklendi?.();
  };
  tarayici.dinleyiciler.add(olay);
  await g("Page.enable");
  await g("Runtime.enable");
  await g("Emulation.setDeviceMetricsOverride", { width: genislik, height: yukseklik, deviceScaleFactor: 1, mobile: false });
  // Testler gerçek ağa çıkmaz (Tur 9). Her belgede, sayfanın betiklerinden önce: canlı mod kapalı (canliTest.kapali)
  // ve dışarıya fetch/WebSocket açılamaz. Canlı modu sınayan takım kendi betiğini sonradan ekler (s.cdp ile
  // Page.addScriptToEvaluateOnNewDocument; sırayla çalışır) ve window.canliTest'i sahte kaynakla değiştirir.
  await g("Page.addScriptToEvaluateOnNewDocument", { source: AG_KAPALI });

  async function git(adres) {
    const y = new Promise((coz) => { yuklendi = coz; });
    await g("Page.navigate", { url: adres });
    await Promise.race([y, bekle(20000)]);
  }

  // Sayfada kod çalıştırır. İşlev verilirse sayfaya metin olarak gider: dışarıdaki değişkenleri göremez,
  // gereken değerler argüman olarak verilir (JSON'a çevrilebilir olmalı). Sonuç da JSON olarak döner.
  // Sayfanın üst düzey const/let değişkenleri (durum, cizim, …) burada görünür.
  async function calistir(kaynak, ...args) {
    const ifade = typeof kaynak === "function" ? `(${kaynak})(...${JSON.stringify(args)})` : String(kaynak);
    const s = await g("Runtime.evaluate", { expression: ifade, awaitPromise: true, returnByValue: true, userGesture: true });
    if (s.exceptionDetails) {
      throw new Error("Sayfada hata: " + (s.exceptionDetails.exception?.description || s.exceptionDetails.text));
    }
    return s.result.value;
  }

  // Koşul doğru olana kadar bekler (ör. veri yüklenene kadar). Olmazsa hata verir.
  async function bekleKosul(kosul, { sure = 10000, aralik = 50, ad = "koşul" } = {}, ...args) {
    const son = Date.now() + sure;
    for (;;) {
      if (await calistir(kosul, ...args)) return;
      if (Date.now() > son) throw new Error(`Zaman aşımı: ${ad}`);
      await bekle(aralik);
    }
  }
  // Tarayıcının bir sonraki karesi çizilene kadar bekler (grafik ve çizimler karede yenilenir).
  const kare = (adet = 2) => calistir((n) => new Promise((coz) => {
    const adim = () => (n-- > 0 ? requestAnimationFrame(adim) : coz(true));
    adim();
  }), adet);

  // Fare. Koordinatlar sayfanın sol üst köşesine göre piksel (getBoundingClientRect ile aynı).
  const fare = (type, x, y, ek = {}) => g("Input.dispatchMouseEvent", { type, x, y, button: "none", buttons: 0, ...ek });
  const BASILI = { left: 1, right: 2, middle: 4 };
  const basili = (dugme) => ({ button: dugme, buttons: BASILI[dugme] });
  async function tikla(x, y, { dugme = "left", sayi = 1 } = {}) {
    await fare("mouseMoved", x, y);
    await fare("mousePressed", x, y, { ...basili(dugme), clickCount: sayi });
    await fare("mouseReleased", x, y, { button: dugme, buttons: 0, clickCount: sayi });
  }
  async function ciftTikla(x, y) {
    await tikla(x, y, { sayi: 1 });
    await tikla(x, y, { sayi: 2 });
  }
  const sagTikla = (x, y) => tikla(x, y, { dugme: "right" });
  async function surukle(x1, y1, x2, y2, { adim = 10, dugme = "left" } = {}) {
    await fare("mouseMoved", x1, y1);
    await fare("mousePressed", x1, y1, { ...basili(dugme), clickCount: 1 });
    for (let k = 1; k <= adim; k++) {
      await fare("mouseMoved", x1 + ((x2 - x1) * k) / adim, y1 + ((y2 - y1) * k) / adim, basili(dugme));
    }
    await fare("mouseReleased", x2, y2, { button: dugme, buttons: 0, clickCount: 1 });
  }
  const tekerlek = (x, y, deltaY, deltaX = 0) => fare("mouseWheel", x, y, { deltaX, deltaY });

  // Klavye. key: "a", "Enter", "Escape", "Delete", "ArrowRight", " " …
  async function tus(key, { ctrl = false, shift = false, alt = false } = {}) {
    const kod = TUS_KODU[key] ?? key.toUpperCase().charCodeAt(0);
    const code = key === " " ? "Space" : key.length > 1 ? key : /[a-z]/i.test(key) ? "Key" + key.toUpperCase() : /\d/.test(key) ? "Digit" + key : "";
    const ortak = { key, code, windowsVirtualKeyCode: kod, nativeVirtualKeyCode: kod, modifiers: (alt ? 1 : 0) | (ctrl ? 2 : 0) | (shift ? 8 : 0) };
    const metin = key.length === 1 && !ctrl && !alt ? key : key === "Enter" ? "\r" : null;
    await g("Input.dispatchKeyEvent", { type: metin ? "keyDown" : "rawKeyDown", ...ortak, ...(metin ? { text: metin } : {}) });
    await g("Input.dispatchKeyEvent", { type: "keyUp", ...ortak });
  }
  // Odaktaki kutuya metin yazar (tuş tuş değil, yapıştırır gibi).
  const yaz = (metin) => g("Input.insertText", { text: metin });

  // CSS seçicisiyle bulunan öğenin ekrandaki yeri: { x, y, w, h, ox, oy } (ox, oy: ortası); yoksa null.
  const kutu = (secici) => calistir((s) => {
    const el = document.querySelector(s);
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return { x: r.left, y: r.top, w: r.width, h: r.height, ox: r.left + r.width / 2, oy: r.top + r.height / 2 };
  }, secici);
  async function ogeyeTikla(secici, secenek) {
    // Göstergeler (js/gosterge/cekirdek.js): öğe Göstergeler penceresindeyse ve pencere kapalıysa önce o açılır; bir
    // göstergenin ayar bölümündeyse ve bölüm saklıysa önce o göstergenin ayar paneli açılır (kullanıcı da böyle yapar).
    const acildi = await calistir((sec) => {
      const el = document.querySelector(sec);
      if (!el || typeof gosterge === "undefined") return false;
      const menu = el.closest("#gosterge-menu");
      if (menu && !menu.matches(":popover-open")) { menu.showPopover(); el.scrollIntoView({ block: "nearest" }); return true; }
      if (menu) { el.scrollIntoView({ block: "nearest" }); return false; }
      const bolum = el.closest("[data-gosterge-ayar]");
      if (bolum && bolum.hidden) { gosterge.ayarAc(bolum.dataset.gostergeAyar); return true; }
      return false;
    }, secici).catch(() => false);
    if (acildi) await kare(2);
    // Çizim araçları (Tur 45, js/cizim/cubuk.js): öğe kapalı bir araç menüsündeyse önce menünün okuna gerçek
    // tıklamayla basılır (kullanıcı da önce oku açar). Grubun düğmesinde duran araç menüyü açmadan tıklanır.
    const menuAcan = await calistir((sec) => {
      const menu = document.querySelector(sec)?.closest(".arac-menu");
      return menu && !menu.matches(":popover-open") ? `[popovertarget="${menu.id}"]` : null;
    }, secici).catch(() => null);
    if (menuAcan) {
      const m = await kutu(menuAcan);
      if (!m) throw new Error(`Menü oku yok: ${menuAcan}`);
      await tikla(m.ox, m.oy);
      await kare(2);
    }
    const k = await kutu(secici);
    if (!k) throw new Error(`Öğe yok: ${secici}`);
    await tikla(k.ox, k.oy, secenek);
  }

  async function ekranGoruntusu(dosya) {
    const { data } = await g("Page.captureScreenshot", { format: "png" });
    fs.mkdirSync(path.dirname(dosya), { recursive: true });
    fs.writeFileSync(dosya, Buffer.from(data, "base64"));
    return dosya;
  }

  await git(url);

  return {
    hatalar, diyaloglar, diyalogCevabi: (kabul) => { diyalogKabul = !!kabul; },
    calistir, bekle, bekleKosul, kare, git,
    // Tarayıcının hata ayıklama kapısına doğrudan komut (ölçüm betikleri için: ör. Page.addScriptToEvaluateOnNewDocument).
    cdp: g,
    // Proje köküne göre yolun adresi (s.git ile başka bir sayfaya geçmek için).
    adres: (yol) => pathToFileURL(path.join(KOK, yol)).href,
    fare, tikla, ciftTikla, sagTikla, surukle, tekerlek, tus, yaz, kutu, ogeyeTikla, ekranGoruntusu,
    yenile: () => git(url),
    boyut: (w, h) => g("Emulation.setDeviceMetricsOverride", { width: w, height: h, deviceScaleFactor: 1, mobile: false }),
    tema: (koyu) => g("Emulation.setEmulatedMedia", { features: [{ name: "prefers-color-scheme", value: koyu ? "dark" : "light" }] }),
    async kapat() {
      tarayici.dinleyiciler.delete(olay);
      await tarayici.gonder("Target.closeTarget", { targetId }).catch(() => {});
    },
  };
}

// ─── Takım ───────────────────────────────────────────────────────────────────
async function takimKos(dosya, tarayiciGetir) {
  const ad = path.basename(dosya).replace(/(\.test)?\.js$/, "");
  const sonuc = { ad, gecen: 0, kalan: [] };
  const sayfalar = [];
  let baglam = null;
  console.log(`▶ ${ad}`);

  const t = {
    dogru(kosul, aciklama) {
      if (kosul) { sonuc.gecen++; return true; }
      sonuc.kalan.push(aciklama);
      console.log(`    ✗ ${aciklama}`);
      return false;
    },
    esit(gelen, beklenen, aciklama) {
      const a = JSON.stringify(gelen), b = JSON.stringify(beklenen);
      return t.dogru(a === b, `${aciklama} (beklenen ${b}, gelen ${a})`);
    },
    yakin(gelen, beklenen, pay, aciklama) {
      return t.dogru(typeof gelen === "number" && Math.abs(gelen - beklenen) <= pay, `${aciklama} (beklenen ${beklenen} ± ${pay}, gelen ${gelen})`);
    },
    bilgi: (metin) => console.log(`    · ${metin}`),
    bekle,
    kok: KOK,
    cikti(dosyaAdi) {
      fs.mkdirSync(CIKTI_KLASORU, { recursive: true });
      return path.join(CIKTI_KLASORU, dosyaAdi);
    },
    // yol: proje köküne göre ("replay.html", "index.html", "test/sayfalar/x.html"); "about:blank" boş sayfa açar
    // (ölçüm betikleri sayfa yüklenmeden önce kanca kurup sonra s.git(s.adres("replay.html")) der).
    async sayfa(yol = "replay.html", secenek) {
      const tarayici = await tarayiciGetir();
      baglam ||= (await tarayici.gonder("Target.createBrowserContext")).browserContextId;
      const url = yol.startsWith("about:") ? yol : pathToFileURL(path.join(KOK, yol)).href;
      const s = await sayfaAc(tarayici, baglam, url, secenek);
      sayfalar.push(s);
      return s;
    },
    // Dosyaları sırayla, tarayıcısız çalıştırır; ortak bir kapsamı paylaşırlar (sayfadaki <script>'ler gibi).
    // window da tanımlıdır (veri dosyaları window.VERI'ye yazar). Dönen nesne: ata(ad, deger), calistir(kaynak, …args).
    betik(...dosyalar) {
      const kapsam = vm.createContext({ console });
      vm.runInContext("var window = globalThis;", kapsam);
      for (const d of dosyalar) vm.runInContext(fs.readFileSync(path.join(KOK, d), "utf8"), kapsam, { filename: d });
      return {
        ata(ad, deger) { kapsam[ad] = deger; },
        calistir: (kaynak, ...args) =>
          vm.runInContext(typeof kaynak === "function" ? `(${kaynak})(...${JSON.stringify(args)})` : String(kaynak), kapsam),
      };
    },
  };

  const takim = require(dosya);
  let zamanlayici;
  try {
    await Promise.race([
      takim(t),
      new Promise((_, reddet) => { zamanlayici = setTimeout(() => reddet(new Error("Takım zaman aşımına uğradı")), takim.zamanAsimi || VARSAYILAN_ZAMAN_ASIMI); }),
    ]);
  } catch (e) {
    sonuc.kalan.push(`takım yarıda kesildi: ${e.message}`);
    console.log(`    ✗ takım yarıda kesildi: ${e.stack || e.message}`);
  } finally {
    clearTimeout(zamanlayici);
    for (const s of sayfalar) await s.kapat();
    if (baglam) await (await tarayiciGetir()).gonder("Target.disposeBrowserContext", { browserContextId: baglam }).catch(() => {});
  }
  const toplam = sonuc.gecen + sonuc.kalan.length;
  console.log(sonuc.kalan.length ? `  ✗ ${ad}: ${sonuc.gecen}/${toplam} geçti` : `  ✓ ${ad}: ${toplam} kontrol`);
  return sonuc;
}

(async () => {
  const argumanlar = process.argv.slice(2).filter((a) => !a.startsWith("--"));
  // İçinde / ya da \ olan argüman bir takım dosyasının yoludur; öbürleri takım adıdır.
  const yolMu = (a) => a.includes("/") || a.includes("\\");
  const yollar = argumanlar.filter(yolMu).map((a) => path.resolve(a));
  const istenen = argumanlar.filter((a) => !yolMu(a));
  const hepsi = fs.existsSync(TAKIM_KLASORU) ? fs.readdirSync(TAKIM_KLASORU).filter((d) => d.endsWith(".test.js")).sort() : [];
  const adlar = hepsi.map((d) => d.replace(/\.test\.js$/, ""));
  const olmayan = istenen.filter((a) => !adlar.includes(a));
  if (olmayan.length) { console.error(`Takım yok: ${olmayan.join(", ")}. Var olanlar: ${adlar.join(", ") || "—"}`); process.exit(2); }
  const yolYok = yollar.filter((y) => !fs.existsSync(y));
  if (yolYok.length) { console.error(`Dosya yok: ${yolYok.join(", ")}`); process.exit(2); }
  const dosyalar = [
    ...hepsi.filter((d, k) => (yollar.length ? istenen.includes(adlar[k]) : !istenen.length || istenen.includes(adlar[k]))).map((d) => path.join(TAKIM_KLASORU, d)),
    ...yollar,
  ];
  if (!dosyalar.length) { console.error("Çalıştırılacak takım yok (test/takimlar/*.test.js)."); process.exit(2); }

  // Tarayıcı ilk sayfa istenince açılır: yalnızca saf hesap takımları koşuluyorsa hiç açılmaz.
  let tarayici = null;
  const tarayiciGetir = async () => (tarayici ||= await tarayiciAc());

  const sonuclar = [];
  try {
    for (const d of dosyalar) sonuclar.push(await takimKos(d, tarayiciGetir));
  } finally {
    if (tarayici) await tarayici.kapat();
  }
  const kontrol = sonuclar.reduce((a, s) => a + s.gecen + s.kalan.length, 0);
  const hata = sonuclar.reduce((a, s) => a + s.kalan.length, 0);
  console.log(`\nToplam: ${sonuclar.length} takım, ${kontrol} kontrol, ${hata} hata`);
  process.exit(hata ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
