"use strict";

// Masa düzeni (Tur 7): hiçbir şey grafiğin üstüne binmez; sağ sütun (Emir → Oturum → Olaylar) daralır, grafik ve
// çizimler yeni genişliğe göre doğru çizilir; olaylar listesi; alt şerit (bir mum geri, hız kaydırıcısı, konum
// çubuğu); strateji seçicide arşiv; bozuk defterde yazmama; deftere yazılan yeni alanlar (neden, girisT, cikisT);
// üç sayfada aynı gezinme çubuğu.
const { DEPO, SAAT, replayKonumu, ac, yenile, depoYaz, depoOku, nokta, sec, bildirimler, cizimListesi, rHesapla } = require("./_yardimci");

const DEFTER = { stratejiler: [{ id: "s1", ad: "Kırılım", kart: "H1" }, { id: "s2", ad: "Eski deneme", arsiv: true }], islemler: [] };

module.exports = async (t) => {
  const S = 14400;
  const s = await ac(t, {
    [DEPO.konum]: replayKonumu(), [DEPO.defter]: DEFTER, [DEPO.ayar]: { stratejiId: "s1" },
    [DEPO.cizim]: { BTCUSDT: [{ id: "y1", tur: "yatay", n: [{ t: SAAT - 40 * S, p: 43000 }] }, { id: "k1", tur: "kutu", n: [{ t: SAAT - 60 * S, p: 43900 }, { t: SAAT - 30 * S, p: 42800 }] }] },
  });
  // İlk görünüm grafiğin fiyat ekseni yerleştikten sonra kurulur: yakınlık (mum aralığı) ilk açılışta da yenilemeden
  // sonra da aynıdır. (Eksen yerleşmeden kurulunca zaman ekseni ~56 px geniş sanılır, aralıklı olarak başka yakınlık.)
  const gorunum = () => s.calistir(() => ({ alan: grafik.timeScale().width(), eksen: grafik.priceScale("right").width(), aralik: grafik.timeScale().options().barSpacing, x: grafik.timeScale().logicalToCoordinate(dizidenMantiksal(durum.i - 40)) }));
  const ilkGorunum = await gorunum();
  await yenile(s);
  t.esit(await gorunum(), ilkGorunum, "ilk açılıştaki görünüm yenilemeden sonrakiyle aynı (mum aralığı, eksen, mumun x'i)");
  await s.tema(false);
  await s.kare(3);
  const kutuOf = (sc) => s.calistir((sc) => {
    const e = document.querySelector(sc);
    if (!e || getComputedStyle(e).display === "none") return null;
    const r = e.getBoundingClientRect();
    return r.width > 0 && r.height > 0 ? { x: r.left, y: r.top, r: r.right, b: r.bottom, w: r.width, h: r.height } : null;
  }, sc);
  const kesisir = (A, B) => !!A && !!B && A.x < B.r - 0.5 && B.x < A.r - 0.5 && A.y < B.b - 0.5 && B.y < A.b - 0.5;
  const olayBasliklari = () => s.calistir(() => [...document.querySelectorAll("#olay-liste .olay")].map((li) => li.querySelector(".baslik").textContent));
  const olayVar = async (parca) => (await s.calistir(() => [...document.querySelectorAll("#olay-liste .olay")].map((li) => li.dataset.bildirim))).some((x) => x.includes(parca));
  const acikPoz = () => s.calistir(() => { const c = cizimler().find((x) => (x.tur === "long" || x.tur === "short") && x.durum === "acik"); return c ? JSON.parse(JSON.stringify(c)) : null; });
  // Long: stop girişin %5 altında (birkaç mumda stopa değmesin); tıklanan yer grafiğin içinde kalır.
  const longAc = async () => {
    const g = await s.kutu("#grafik");
    const i = await s.calistir(() => durum.i), k = await s.calistir((i) => durum.mumlar[i][4], i);
    await s.calistir(() => document.activeElement?.blur());
    await s.tus("l");
    const y = Math.min(g.y + g.h - 60, (await nokta(s, i, k * 0.95)).y);
    await s.tikla(Math.round(g.x + g.w * 0.5), y);
    await s.kare(3);
  };

  // ─── 1. Hiçbir panel grafiğin üstüne binmiyor ─────────────────────────────
  // Grafiğin içindeki noktalarda en üstteki öğe grafiğin kendisidir (ya da köşedeki UTC yazısı); sabit panellerin
  // kutuları grafiğin kutusuyla kesişmez. 1366×768 ve 1920×1080, iki tema, üç durum (replay kapalı, emir hazır,
  // işlem açık), ayrıca uyarı mesajı, seçili çizim ve açık ayar paneliyle.
  const ustteYabanci = () => s.calistir(() => {
    const g = document.querySelector("#grafik").getBoundingClientRect(), yabanci = [];
    for (let a = 1; a < 12; a++) for (let b = 1; b < 12; b++) {
      const x = g.left + (g.width * a) / 12, y = g.top + (g.height * b) / 12, e = document.elementFromPoint(x, y);
      if (!e || !(e.closest("#grafik") || e.closest(".utc"))) yabanci.push(`${Math.round(x)},${Math.round(y)}: ${e?.id || e?.className || e?.nodeName}`);
    }
    return yabanci;
  });
  const PANELLER = [".ust", "#araclar", "#satir", "#sag", "#simge-serit", "#serit"];
  const binmiyor = async (ad) => {
    const g = await kutuOf("#grafik"), carpisan = [];
    for (const p of PANELLER) if (kesisir(await kutuOf(p), g)) carpisan.push(p);
    t.esit(carpisan, [], `${ad}: sabit paneller grafikle kesişmiyor`);
    t.esit(await ustteYabanci(), [], `${ad}: grafiğin üstünde başka hiçbir öğe yok`);
  };
  const durumKur = async (ad) => {
    await depoYaz(s, { [DEPO.konum]: replayKonumu({ replay: ad !== "kapali" }), [DEPO.ayar]: { stratejiId: "s1", sagSutun: true } });
    await s.calistir(() => { for (const c of cizimler().filter((x) => x.tur === "long")) cizimler().splice(cizimler().indexOf(c), 1); cizimKaydet(); });
    await yenile(s);
    if (ad === "kapali") return;
    await longAc();
    if (ad === "acik") { await s.tus("ArrowRight"); await s.kare(2); }
  };
  for (const [w, h] of [[1366, 768], [1920, 1080]]) {
    await s.boyut(w, h);
    for (const koyu of [false, true]) {
      await s.tema(koyu);
      for (const ad of ["kapali", "hazir", "acik"]) {
        await durumKur(ad);
        const etiket = `${w}×${h} ${koyu ? "koyu" : "açık"} ${ad}`;
        if (ad !== "kapali") t.esit(await s.calistir(() => document.querySelector("#emir").dataset.durum), ad, `${etiket}: Emir bölümü durumu`);
        await binmiyor(etiket);
      }
    }
  }
  await s.tema(false);
  await s.boyut(1366, 768);
  // Uyarı (engel) ve bilgi mesajı: grafiğin üstünde değil.
  await s.ogeyeTikla('#zd-secici input[value="1h"]');
  await s.calistir(() => document.activeElement.blur());
  await s.kare(2);
  t.dogru(await olayVar("Açık işlem varken parite"), "engel uyarısı Olaylar listesinde");
  t.dogru(await s.calistir(() => !document.querySelector("#serit-mesaj").hidden && /Açık işlem varken/.test(document.querySelector("#serit-mesaj").textContent)), "uyarı şeritte de kısaca görünür");
  t.esit(await s.calistir(() => !!document.querySelector("#toast")), false, "replay'de yüzen bildirim kutusu (#toast) yok");
  await binmiyor("uyarı mesajı varken");
  // Seçili çizim: ayarları ikinci satırda.
  await s.calistir(() => { cizim.secili = "k1"; yenidenCiz(); });
  await s.kare(2);
  t.dogru(!!(await kutuOf("#cizim-ayar")) && !(await kutuOf("#bilgi-satiri")), "seçili çizimin ayarları ikinci satırda, bilgi satırının yerinde");
  await binmiyor("seçili çizim");
  // Ayar paneli (Fibonacci) sağ sütunda açılır; grafik daralır, örtülmez.
  const gOnce = await kutuOf("#grafik"), vOnce = await gorunum();
  await s.calistir(() => { cizim.secili = null; fibAyarAc(null); });
  await s.kare(4);
  t.esit(await gorunum(), vOnce, "panel açılınca grafiğin zaman ekseni değişmez (alan genişliği, mum aralığı, mumun x'i)");
  const panel = await kutuOf(".bl-pencere");
  t.dogru(!!panel && (await s.calistir(() => !!document.querySelector("#sag-panel .bl-pencere") && !document.querySelector(".bl-perde"))), "ayar paneli sağ sütunun yuvasında, perdesiz");
  t.yakin((await kutuOf("#grafik")).w, gOnce.w, 0.5, "panel sütunun yerinde açılır: sütun açıkken grafik yeniden boyutlanmaz");
  t.yakin(panel.w, (await s.calistir(() => document.querySelector("#sag").clientWidth)), 0.5, "panel sağ sütun genişliğinde");
  await binmiyor("Fibonacci ayar paneli açık");
  await s.tus("Escape");
  await s.kare(4);
  t.esit([await s.calistir(() => document.querySelector("#sag-panel").children.length), Math.round((await kutuOf("#grafik")).w)], [0, Math.round(gOnce.w)], "Esc paneli kapatır, grafik eski genişliğine döner");
  t.esit(await gorunum(), vOnce, "panel kapanınca da grafiğin zaman ekseni aynı");

  // ─── 2. Sağ sütun aç/kapa ve yeniden boyutlanma ───────────────────────────
  // Çizimler zamana ve fiyata bağlı: sütun kapanınca grafik genişler, çizim katmanı da genişler; yatay çizginin
  // pikseli yeni genişlikte de çizilir, kutunun kenarı hâlâ mumunun üstünde.
  // Grafiğin tuvallerinden (kütüphanenin çizim katmanları; çizimler mumların tuvaline çizilir) o noktadaki pikseller.
  const olcum = () => s.calistir(() => {
    const el = document.querySelector("#grafik"), r = el.getBoundingClientRect();
    const c = cizimler().find((x) => x.id === "y1"), k = cizimler().find((x) => x.id === "k1");
    const y = yHesapla(c.n[0].p), alanG = grafik.timeScale().width();
    const piksel = (x, yy) => [...el.querySelectorAll("canvas")].map((cv) => {
      const b = cv.getBoundingClientRect(), px = x - (b.left - r.left), py = yy - (b.top - r.top);
      if (px < 0 || py < 0 || px >= b.width || py >= b.height) return null;
      // Çizgi piksele oturtulur (yarım piksel kayabilir): y'nin çevresindeki üç satıra bakılır.
      const d = cv.getContext("2d").getImageData(Math.floor(px * cv.width / b.width), Math.round(py * cv.height / b.height) - 1, 1, 3).data;
      return [[...d.slice(0, 4)], [...d.slice(4, 8)], [...d.slice(8, 12)]];
    }).filter(Boolean).flat();
    return { w: r.width, alanG, olcekG: grafik.priceScale("right").width(), y, kx: xHesapla(k.n[0].t), kMumX: diziX(zamandanDizi(k.n[0].t)),
             sagda: piksel(alanG - 6, y), solda: piksel(30, y), zemin: piksel(alanG - 6, Math.max(2, y - 40)), renk: cizimStili(c).renk };
  });
  const hex = (h) => [1, 3, 5].map((k) => parseInt(h.slice(k, k + 2), 16));
  // Tuvallerden birinde o renkte (opak) piksel var mı.
  const yakinRenk = (liste, b) => liste.some((a) => a[3] > 200 && a.slice(0, 3).every((v, k) => Math.abs(v - b[k]) <= 40));
  await s.calistir(() => gorunumuKur(durum.i - 120, durum.i + 20));
  await s.kare(4);
  const acikKen = await olcum();
  t.esit([await s.calistir(() => document.querySelector("#sag-dugme").getAttribute("aria-pressed")), !!(await kutuOf("#sag"))], ["true", true], "sağ sütun açık başlar (tercih: açık)");
  await s.ogeyeTikla("#sag-dugme");
  await s.kare(6);
  const kapaliKen = await olcum();
  t.esit([await s.calistir(() => [document.querySelector("#masa").classList.contains("sag-kapali"), document.querySelector("#sag-dugme").getAttribute("aria-pressed")]), await kutuOf("#sag")],
    [[true, "false"], null], "düğme sağ sütunu kapatır");
  t.dogru(kapaliKen.w > acikKen.w + 200, `grafik genişler (${acikKen.w} → ${kapaliKen.w})`);
  t.yakin(kapaliKen.alanG + kapaliKen.olcekG, kapaliKen.w, 1, "grafiğin çizim alanı + fiyat ekseni = yeni genişlik (kütüphane yeniden boyutlandı)");
  t.dogru(yakinRenk(kapaliKen.sagda, hex(kapaliKen.renk)) && !yakinRenk(kapaliKen.zemin, hex(kapaliKen.renk)),
    `yatay çizgi yeni genişlikte de çizilir: sağ uçtaki piksel çizgi renginde (${kapaliKen.sagda} ≈ ${hex(kapaliKen.renk)})`);
  t.dogru(yakinRenk(kapaliKen.solda, hex(kapaliKen.renk)), "yatay çizgi solda da yerinde");
  t.yakin(kapaliKen.kx, kapaliKen.kMumX, 0.01, "kutunun sol kenarı mumunun üstünde (çizim kaymadı)");
  t.esit((await depoOku(s, DEPO.ayar)).sagSutun, false, "tercih ayara yazılır");
  await yenile(s);
  t.esit(await s.calistir(() => document.querySelector("#masa").classList.contains("sag-kapali")), true, "tercih yenilemede hatırlanır");
  // Kapalıyken açık işlem şeritte kısa özet. (1. bölümden kalan işlem kaldırılır.)
  await s.calistir(() => { for (const c of cizimler().filter((x) => x.tur === "long")) cizimler().splice(cizimler().indexOf(c), 1); cizimKaydet(); emirPaneli(); yenidenCiz(); });
  await longAc();
  t.esit(await s.calistir(() => { const c = document.querySelector("#ozet-cip"); return [c.hidden, getComputedStyle(c).display !== "none", c.textContent.replace(/\s+/g, " ").trim(), document.querySelector("#emir").dataset.durum]; }),
    [false, true, "Long hazır", "hazir"], "sütun kapalıyken emir şeritte özet olarak görünür");
  await s.tus("ArrowRight");
  await s.kare(2);
  t.dogru(await s.calistir(() => /Long\s*açık\s*[+−]?\d+,\d\dR/.test(document.querySelector("#ozet-cip").textContent)), "açık işlem: yön, durum, anlık net R");
  // Kutu yatay çizginin sağ ucunu örtmesin diye işlem kaldırılır, sonra sütun yeniden açılır.
  await s.calistir(() => { for (const c of cizimler().filter((x) => x.tur === "long")) cizimler().splice(cizimler().indexOf(c), 1); cizimKaydet(); emirPaneli(); yenidenCiz(); });
  await s.ogeyeTikla("#sag-dugme");
  await s.kare(6);
  const tekrarAcik = await olcum();
  t.dogru(Math.abs(tekrarAcik.w - acikKen.w) <= 1, "yeniden açınca grafik eski genişliğine döner");
  t.dogru(yakinRenk(tekrarAcik.sagda, hex(tekrarAcik.renk)), `daralınca da çizgi sağ uca kadar çizilir (${JSON.stringify([tekrarAcik.sagda, tekrarAcik.renk, tekrarAcik.alanG, tekrarAcik.w, tekrarAcik.y])})`);
  t.esit(await s.calistir(() => getComputedStyle(document.querySelector("#ozet-cip")).display), "none", "sütun açıkken şeritteki özet gizli");
  // Tercih yokken dar ekranda kapalı başlar.
  await s.calistir(() => { for (const c of cizimler().filter((x) => x.tur === "long")) cizimler().splice(cizimler().indexOf(c), 1); cizimKaydet(); });
  await depoYaz(s, { [DEPO.ayar]: { stratejiId: "s1" } });
  await s.boyut(960, 700);
  await yenile(s);
  t.esit(await s.calistir(() => document.querySelector("#masa").classList.contains("sag-kapali")), true, "tercih yokken 1000 pikselden dar ekranda sağ sütun kapalı başlar");
  await s.boyut(1366, 768);
  await yenile(s);
  t.esit(await s.calistir(() => document.querySelector("#masa").classList.contains("sag-kapali")), false, "geniş ekranda açık başlar");
  // 768 piksel yükseklikte sağ sütun taşmaz: bölümler sütunun içinde.
  const sag = await kutuOf("#sag"), olaylar = await kutuOf("#olaylar");
  t.dogru(olaylar.b <= sag.b + 0.5 && (await s.calistir(() => document.querySelector("#sag").scrollHeight <= document.querySelector("#sag").clientHeight + 1)), "768 px'te sağ sütun taşmıyor");

  // ─── 2b. Simge şeridi (Tur 8): sağ kenarda hep görünür; Emir / Oturum / Olaylar ─
  const serit = () => s.calistir(() => ({
    kapali: document.querySelector("#masa").classList.contains("sag-kapali"),
    basili: [...document.querySelectorAll("#simge-serit [data-bolum]")].map((d) => [d.dataset.bolum, d.getAttribute("aria-pressed")]),
  }));
  // Risk simgesi js/risk-panel.js'ten (Emir'in altında; kendi takımı risk.test.js).
  const basili = (b) => ["emir", "risk", "oturum", "olaylar"].map((x) => [x, String(b === x)]);
  const seritKutu = await kutuOf("#simge-serit"), gAcik = await kutuOf("#grafik");
  t.dogru(!!seritKutu && Math.abs(seritKutu.w - 40) <= 1 && Math.abs(seritKutu.r - 1366) <= 0.5, `şerit sağ kenarda, ~40 px (${JSON.stringify(seritKutu)})`);
  t.dogru(sag.r <= seritKutu.x + 0.5, "sağ sütun şeridin solunda");
  t.esit(await serit(), { kapali: false, basili: basili("emir") }, "sütun açıkken Emir simgesi seçili (en üstteki bölüm)");
  const vurguRgb = await s.calistir(() => { const h = masaRengi("vurgu"); const n = parseInt(h.slice(1), 16); return `rgb(${n >> 16}, ${(n >> 8) & 255}, ${n & 255})`; });
  const renkOf = () => s.calistir(() => [...document.querySelectorAll("#simge-serit [data-bolum]")].map((d) => getComputedStyle(d).color));
  t.esit(await renkOf(), [vurguRgb, vurguRgb, vurguRgb, vurguRgb], "açık sütunun simgeleri vurgu renginde (altın)");
  await s.ogeyeTikla('#simge-serit [data-bolum="oturum"]');
  await s.kare(2);
  t.esit(await serit(), { kapali: false, basili: basili("oturum") }, "açıkken başka simge: sütun açık kalır, o bölüm seçilir");
  await s.ogeyeTikla('#simge-serit [data-bolum="oturum"]');
  await s.kare(4);
  t.esit(await serit(), { kapali: true, basili: basili(null) }, "seçili bölümün simgesi sütunu kapatır");
  t.esit([await kutuOf("#sag"), (await depoOku(s, DEPO.ayar)).sagSutun, await s.calistir(() => document.querySelector("#sag-dugme").getAttribute("aria-pressed"))],
    [null, false, "false"], "kapanınca sütun gizli, tercih yazılır, aç/kapa düğmesi de kapalı");
  t.dogru(!(await renkOf()).includes(vurguRgb), "kapalıyken simgeler altın değil");
  t.dogru(!!(await kutuOf("#simge-serit")), "sütun kapalıyken şerit görünür");
  await s.ogeyeTikla('#simge-serit [data-bolum="olaylar"]');
  await s.kare(4);
  t.esit(await serit(), { kapali: false, basili: basili("olaylar") }, "kapalıyken simge sütunu o bölüme açar");
  t.dogru(Math.abs((await kutuOf("#grafik")).w - gAcik.w) <= 1, "açılınca grafik eski genişliğine döner");
  t.esit((await depoOku(s, DEPO.ayar)).sagSutun, true, "açılış tercihe yazılır");
  t.dogru(await s.calistir(() => { const o = document.querySelector("#olaylar").getBoundingClientRect(), r = document.querySelector("#sag").getBoundingClientRect(); return o.top >= r.top - 0.5 && o.top < r.bottom; }), "Olaylar bölümü görünür alanda");
  await s.ogeyeTikla("#sag-dugme");
  await s.kare(4);
  t.esit(await serit(), { kapali: true, basili: basili(null) }, "aç/kapa düğmesi de kapatır; simgeler bırakılır");
  await s.ogeyeTikla("#sag-dugme");
  await s.kare(4);
  t.esit(await serit(), { kapali: false, basili: basili("emir") }, "aç/kapa düğmesiyle açılınca Emir seçili");
  // İpucu şeridin solunda açılır (ekranın dışına taşmaz).
  const ss = await kutuOf('#simge-serit [data-bolum="emir"]');
  await s.fare("mouseMoved", Math.round(ss.x + ss.w / 2), Math.round(ss.y + ss.h / 2));
  await s.kare(2);
  const ip = await kutuOf("#ipucu");
  t.dogru(!!ip && ip.r <= ss.x + 0.5 && ip.x >= 0, `şeridin ipucu simgenin solunda (${JSON.stringify(ip)})`);
  await s.fare("mouseMoved", 5, 300);
  // #ust-araclar: modüllerin "d kare" düğmeleri üst çubukta, yardımın solunda yatay dizi.
  const ustA = await s.calistir(() => {
    const k = document.querySelector("#ust-araclar");
    k.insertAdjacentHTML("beforeend", '<button type="button" class="d kare" data-deneme>A</button><button type="button" class="d kare" data-deneme>B</button>');
    const [a, b] = [...k.querySelectorAll("[data-deneme]")].map((x) => x.getBoundingClientRect());
    const ust = document.querySelector(".ust").getBoundingClientRect(), y = document.querySelector(".yardim-dugme").getBoundingClientRect();
    const sonuc = { ustte: k.parentElement.classList.contains("ust"), yatay: Math.abs(a.top - b.top) < 0.5 && b.left > a.right, aralik: b.left - a.right,
                    icinde: a.top >= ust.top && a.bottom <= ust.bottom, yardimSolda: b.right <= y.left, boy: [Math.round(a.width), Math.round(a.height)] };
    for (const x of k.querySelectorAll("[data-deneme]")) x.remove();
    return sonuc;
  });
  t.esit([ustA.ustte, ustA.yatay, ustA.aralik >= 1, ustA.icinde, ustA.yardimSolda, ustA.boy], [true, true, true, true, true, [26, 26]], `#ust-araclar düğmeleri üst çubukta yan yana (${JSON.stringify(ustA)})`);

  // ─── 3. Olaylar listesi ────────────────────────────────────────────────────
  await s.calistir(() => { olaylar.liste.length = 0; olayListesiYaz(); });
  await longAc();
  let c = await acikPoz();
  t.esit((await olayBasliklari())[0], "Emir hazır", "emir konunca: Emir hazır");
  await s.tus("ArrowRight");
  await s.kare(2);
  t.esit((await olayBasliklari())[0], "Emir doldu", "sonraki mumda: Emir doldu (piyasa emri)");
  t.dogru(await s.calistir(() => /^\d\d\.\d\d \d\d:\d\d$/.test(document.querySelector("#olay-liste .olay .zaman").textContent)), "olayın zamanı replay saati (gg.aa ss:dd)");
  await s.ogeyeTikla('#emir [data-kart="kapat"]');
  await s.kare(2);
  t.esit((await olayBasliklari())[0], "İşlem kapandı", "Şimdi kapat: İşlem kapandı");
  t.dogru(await olayVar("Long, elle; net "), "kapanış olayında yön, neden ve net R");
  t.dogru(await s.calistir(() => document.querySelector("#olay-liste .olay").classList.contains("yeni")), "en yeni olay işaretli, en üstte");
  // Bilgi mesajı listeye girmez, şeritte çıkar.
  const sayi = (await olayBasliklari()).length;
  await s.calistir(() => bildir("Deneme bilgisi", "info"));
  t.esit([(await olayBasliklari()).length, await s.calistir(() => document.querySelector("#serit-mesaj").textContent)], [sayi, "Deneme bilgisi"], "bilgi mesajı listeye değil şeride");
  // Çok olay: liste kendi içinde kayar, sütun taşmaz.
  await s.calistir(() => { for (let k = 0; k < 40; k++) olayEkle({ baslik: "Emir doldu", ayrinti: `Long, giriş ${k}` }); });
  await s.kare(2);
  t.dogru(await s.calistir(() => { const l = document.querySelector("#olay-liste"); return l.scrollHeight > l.clientHeight && document.querySelector("#sag").scrollHeight <= document.querySelector("#sag").clientHeight + 1; }), "çok olayda liste kendi içinde kayar, sütun taşmaz");

  // ─── 4. Strateji seçici: arşivlenmiş strateji görünmez (açık işleminki görünür) ─
  const secenekler = () => s.calistir(() => [...document.querySelectorAll("#strateji option")].map((o) => [o.value, o.textContent]));
  t.esit(await secenekler(), [["", "Stratejisiz"], ["s1", "Strateji: Kırılım (H1)"]], "arşivdeki strateji listede yok");
  await s.calistir(() => {
    const m = durum.mumlar, i = durum.i, k = m[i][4];
    cizimler().push({ id: "pz-arsiv", tur: "long", durum: "acik", kilit: false, emir: "piyasa", zd: durum.zd, stratejiId: "s2", girisMumu: m[i][0],
      n: [{ t: m[i][0] + ZD[durum.zd], p: k }, { t: m[i][0] + 20 * ZD[durum.zd], p: k * 1.04 }, { t: m[i][0] + 20 * ZD[durum.zd], p: k * 0.98 }] });
    cizimKaydet(); emirPaneli();
  });
  t.esit([await secenekler(), await s.calistir(() => [document.querySelector("#strateji").value, document.querySelector("#strateji").disabled])],
    [[["", "Stratejisiz"], ["s1", "Strateji: Kırılım (H1)"], ["s2", "Strateji: Eski deneme (arşivde)"]], ["s2", true]], "açık işlemin stratejisi arşivdeyse görünür ve seçili, seçici kilitli");
  await s.calistir(() => { const c = cizimler().find((x) => x.id === "pz-arsiv"); cizimSil(c); });
  t.esit([await secenekler(), await s.calistir(() => [document.querySelector("#strateji").value, document.querySelector("#strateji").disabled])],
    [[["", "Stratejisiz"], ["s1", "Strateji: Kırılım (H1)"]], ["s1", false]], "işlem kalkınca arşivdeki strateji yine gizli, seçim geri gelir");

  // ─── 5. Deftere yazılan yeni alanlar: neden, girisT, cikisT ───────────────
  await longAc();
  c = await acikPoz();
  await s.tus("ArrowRight");
  await s.ogeyeTikla('#emir [data-kart="kapat"]');
  await s.kare(2);
  let d = await depoOku(s, DEPO.defter);
  let kayit = d.islemler.at(-1), kapanan = (await cizimListesi(s)).find((x) => x.id === c.id);
  t.esit([kayit.neden, kayit.girisT, kayit.cikisT, kapanan.islemId], ["elle", kapanan.girisMumu, kapanan.cikisT, kayit.id], "kayıtta neden, giriş zamanı (giriş mumunun açılışı), çıkış zamanı (çıkış mumunun kapanışı)");
  t.esit(d.stratejiler.map((x) => x.id), ["s1", "s2"], "yazarken stratejiler (arşivdeki dahil) korunur");
  const sayfadaki = await s.calistir((k) => hesapla(k), kayit);
  t.yakin(sayfadaki.net, rHesapla(kayit).net, 1e-9, "kaydın net R'si değişmedi");

  // ─── 6. Bozuk defter: üstüne yazılmaz, işlem bellekte bekler ──────────────
  const BOZUK = '{"stratejiler":[{"id":"s1","ad":"Kırılım"}],"islemler":[{"id":"x"';
  await depoYaz(s, { [DEPO.defter]: BOZUK });
  const oturumOnce = await s.calistir(() => oturum.islemler.length);
  await longAc();
  c = await acikPoz();
  await s.tus("ArrowRight");
  await s.ogeyeTikla('#emir [data-kart="kapat"]');
  await s.kare(2);
  t.esit(await s.calistir((a) => localStorage.getItem(a), DEPO.defter), BOZUK, "bozuk defter deposuna yazılmadı (aynen duruyor)");
  t.dogru(await olayVar("Deftere yazılamadı: Defter deposu okunamıyor"), "Olaylar'da açık bir hata");
  t.dogru(await s.calistir(() => !!document.querySelector('#olay-liste .olay[data-tur="hata"] .olay-dugme')), "hatada Yeniden dene düğmesi");
  t.esit([await s.calistir(() => pozBekleyenler.length), (await cizimListesi(s)).find((x) => x.id === c.id).islemId], [1, null], "işlem bellekte bekliyor, çizim deftere bağlı değil");
  t.esit(await s.calistir(() => oturum.islemler.length), oturumOnce + 1, "oturum işlemi saydı");
  // Yeniden dene: depo hâlâ bozuk → yine yazılmaz.
  await s.ogeyeTikla('#olay-liste .olay[data-tur="hata"] .olay-dugme');
  t.esit(await s.calistir((a) => localStorage.getItem(a), DEPO.defter), BOZUK, "depo onarılmadan Yeniden dene yazmaz");
  // Defter başka sekmede onarılır (depo olayı): bekleyen işlem kendiliğinden yazılır, eski kayıtlar korunur.
  const onarilan = { stratejiler: [{ id: "s1", ad: "Kırılım" }], islemler: [{ id: "x", yon: "long", giris: 1, stop: 0.5, cikis: 2, tarih: "2024-01-01" }], ek: { not: "korunur" } };
  const s2 = await t.sayfa("index.html");
  await s2.calistir((a, v) => localStorage.setItem(a, JSON.stringify(v)), DEPO.defter, onarilan);
  await s.bekleKosul(() => pozBekleyenler.length === 0, { ad: "bekleyen yazıldı", sure: 5000 });
  d = await depoOku(s, DEPO.defter);
  kayit = d.islemler.at(-1);
  kapanan = (await cizimListesi(s)).find((x) => x.id === c.id);
  t.esit([d.islemler.length, d.islemler[0].id, d.ek, kayit.neden, kapanan.islemId], [2, "x", { not: "korunur" }, "elle", kayit.id], "onarılınca bekleyen işlem yazıldı; eski kayıt ve tanınmayan alan korundu; çizim kayda bağlandı");
  t.dogru(await olayVar("Deftere yazıldı: Bekleyen 1 işlem deftere eklendi"), "yazıldığı Olaylar'da söylenir");
  await s2.kapat();
  // Tek tek okunamayan kayıt (dizi değil) olan ama JSON'ı sağlam depo: defter sayfasıyla aynı kural, yazılır ve korunur.
  await depoYaz(s, { [DEPO.defter]: { islemler: [{ bozuk: true }] } });
  await longAc();
  await s.tus("ArrowRight");
  await s.ogeyeTikla('#emir [data-kart="kapat"]');
  d = await depoOku(s, DEPO.defter);
  t.esit([d.islemler.length, d.islemler[0], Array.isArray(d.stratejiler)], [2, { bozuk: true }, true], "stratejisi olmayan depo boş defterle ezilmez: kayıt eklenir, eskisi yerinde");

  // ─── 7. Alt şerit: bir mum geri, hız kaydırıcısı, konum çubuğu ─────────────
  const i0 = await s.calistir(() => durum.i);
  await s.ogeyeTikla("#geri");
  t.esit(await s.calistir(() => durum.i), i0 - 1, "Bir mum geri düğmesi son mumu geri alır");
  const hiz = () => s.calistir(() => [document.querySelector("#hiz").value, document.querySelector("#hiz-yazi").textContent, hizAraligi()]);
  t.esit(await hiz(), ["1", "1×", 400], "hız 1× başlar (400 ms/mum)");
  await s.calistir(() => document.activeElement?.blur());
  await s.tus("+");
  t.esit(await hiz(), ["2", "2×", 200], "+ bir kademe: 2×");
  for (let k = 0; k < 5; k++) await s.tus("+");
  t.esit(await hiz(), ["4", "8×", 50], "üst uçta 8×'te kalır");
  for (let k = 0; k < 6; k++) await s.tus("-");
  t.esit(await hiz(), ["0", "0,5×", 800], "alt uçta 0,5×'te kalır");
  t.esit(await s.calistir(() => HIZ_KADEMELERI), [0.5, 1, 2, 4, 8], "kademeler 0,5 / 1 / 2 / 4 / 8");
  await s.calistir(() => { const h = document.querySelector("#hiz"); h.value = "3"; h.dispatchEvent(new Event("input", { bubbles: true })); });
  t.esit(await hiz(), ["3", "4×", 100], "kaydırıcı sürüklenince hız ve yazısı değişir");
  const yol = () => s.calistir(() => [parseFloat(document.querySelector("#yol-dolu").style.width), durum.i / (durum.mumlar.length - 1) * 100, document.querySelector("#yol-oturum").style.display]);
  await s.calistir(() => replayBaslat(durum.i)); // yeni oturum: başlangıç mumu bilinir
  await s.kare(2);
  const y1 = await yol();
  t.yakin(y1[0], y1[1], 0.01, "konum çubuğu verideki yeri gösterir");
  t.dogru(y1[2] !== "none", "oturum bölgesi işaretli");
  t.dogru(/\d\d\.\d\d\.\d{4} \d\d:\d\d/.test(await s.calistir(() => document.querySelector("#anlik-zaman").textContent)), "replay saati şeritte");
  await s.ogeyeTikla("#replay-bitir");
  await s.bekleKosul(() => !durum.replay, { ad: "Bitir" });
  await s.kare(3);
  t.esit(await s.calistir(() => [document.querySelector("#serit").dataset.durum, ["#geri", "#oynat", "#sonraki", "#hiz", "#replay-bitir"].map((x) => document.querySelector(x).disabled),
    document.querySelector("#baslangic-sec").classList.contains("dolu"), getComputedStyle(document.querySelector(".saat .kapali-yazi")).display !== "none"]),
    ["kapali", [true, true, true, true, true], true, true], "replay kapalıyken: oynatma düğmeleri pasif, Başlangıç seç öne çıkar, saat yerine 'Replay kapalı'");
  t.esit(await s.calistir(() => document.querySelector("#emir").dataset.durum), "bos", "Emir bölümü: replay kapalıyken de (canlı) işlem açılabilir");
  // Yardımdaki kısayol listesi: ←, + / −.
  t.dogru(await s.calistir(() => { const k = [...document.querySelectorAll("#kisayollar .kisayol")].map((e) => e.textContent); return k.includes("←Bir mum geri") && k.includes("+ / −Oynatma hızı"); }), "yardımdaki kısayol listesinde ← ve + / −");

  // ─── 8. Gezinme çubuğu üç sayfada aynı ─────────────────────────────────────
  const gezinme = (sayfa) => sayfa.calistir(() => {
    const n = document.querySelector(".m-gezinme"), a = [...n.querySelectorAll("a")];
    const st = (e) => { const c = getComputedStyle(e); return [c.fontSize, c.fontWeight, c.paddingLeft, c.paddingRight, c.color, Math.round(e.getBoundingClientRect().height)]; };
    return { linkler: a.map((x) => [x.textContent.trim(), x.getAttribute("href")]), stil: a.map(st).map((x) => x.slice(0, 4)), cubukY: Math.round(n.parentElement.getBoundingClientRect().height),
             sol: Math.round(a[0].getBoundingClientRect().left), secili: a.find((x) => x.getAttribute("aria-current") === "page")?.textContent.trim() };
  });
  const r = await gezinme(s);
  const dfS = await t.sayfa("index.html"), gnS = await t.sayfa("gunluk.html");
  // Arkadaki sekmede kare üretilmez (requestAnimationFrame beklemez); sayfaların açılması beklenir.
  await dfS.bekleKosul(() => !!document.querySelector(".m-gezinme a"), { ad: "defter açıldı" });
  await gnS.bekleKosul(() => !!document.querySelector(".m-gezinme a"), { ad: "günlük açıldı" });
  const df = await gezinme(dfS), gn = await gezinme(gnS);
  t.esit([r.linkler, df.linkler, gn.linkler].map((l) => JSON.stringify(l)), Array(3).fill(JSON.stringify([["Defter", "index.html"], ["Replay", "replay.html"], ["Günlük", "gunluk.html"]])), "üç sayfada aynı bağlantılar");
  t.esit([r.stil, df.stil, gn.stil].map((x) => JSON.stringify(x)), Array(3).fill(JSON.stringify(r.stil)), "bağlantıların yazı boyu, kalınlığı ve boşlukları aynı");
  t.esit([r.cubukY, df.cubukY, gn.cubukY, r.sol, df.sol, gn.sol], [38, 38, 38, r.sol, r.sol, r.sol], "üst çubuk üçünde 38 px (Tur 8), gezinme aynı yerden başlar");
  t.esit([r.secili, df.secili, gn.secili], ["Replay", "Defter", "Günlük"], "bulunulan sayfa işaretli");

  t.esit(s.hatalar, [], "sayfada hata yok");
};
module.exports.zamanAsimi = 900000;
