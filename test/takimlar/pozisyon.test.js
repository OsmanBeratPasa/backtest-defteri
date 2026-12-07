"use strict";

// Long/Short pozisyon kutusu = işlem. Kurallar ILERLEME.md "Kararlar"da (giriş de taşınır = bekleyen emir):
// açma, giriş/stop/hedef sürükleme (tutamak, çizgi, bölgenin içi, gövde), mıknatıs, işlem kartı ve sayı kutuları,
// bekleyen emir (limit, kırılım; long, short), dolum mumu ve fiyatı (boşluk dahil), dolduğu mumda stop, dolduğu
// mumda hedef sayılmaz, iptal, açık işlemde stop/hedef taşıma (1R ilk stoptan), stop/hedefte kapanma ve çıkış
// fiyatı, Şimdi kapat, deftere yazılan kayıt ve R, oturum özeti, engeller, yenileme.
// Beklenen sayılar burada, sayfadaki hesaptan (js/hesap/emir.js) bağımsız hesaplanır.
// Emir bölümü (sağ sütun, Masa) eski işlem kartının yerinde: aynı alanlar (data-deger, data-seviye, data-kart="kapat").
const EMIR_GORUNUR = "#emir .dolu-icerik";
const NEDEN_YERI = { stop: "stopta", hedef: "hedefte", elle: "elle" };
const { DEPO, replayKonumu, ac, yenile, depoOku, nokta, fiyat, zamanIndeksi, sec, bildirimler, gorunur, metin, cizimListesi, rYaz, rHesapla } = require("./_yardimci");

// Motorun bağımsız eşi. emir: { yon, tur: "piyasa" | "limit" | "kirilim", giris, stop, hedef }; mumlar: emirden
// SONRAKİ mumlar. Limit: fiyat girişe geri gelince kendi fiyatından dolar. Kırılım: fiyat girişi geçince dolar,
// mum girişin ötesinde açıldıysa açılıştan. Dolduğu mumda stopa değdiyse stop, hedefe değmesi sayılmaz. Açık
// işlemde ikisine de değen mum → stop; mum stopun ötesinde açıldıysa çıkış açılıştan.
function kabaYurut({ yon, tur, giris, stop, hedef }, mumlar) {
  const long = yon === "long";
  let dolum = tur === "piyasa" ? { j: -1, fiyat: giris } : null;
  for (let j = 0; j < mumlar.length; j++) {
    const [zaman, acilis, yuksek, dusuk] = mumlar[j];
    let dolumMumu = false;
    if (!dolum) {
      let f = null;
      if (tur === "limit") { if (long ? dusuk <= giris : yuksek >= giris) f = giris; }
      else if (long ? yuksek >= giris : dusuk <= giris) f = long ? Math.max(giris, acilis) : Math.min(giris, acilis);
      if (f == null) continue;
      dolum = { j, fiyat: f, zaman };
      dolumMumu = true;
    }
    if (long ? dusuk <= stop : yuksek >= stop) return { dolum, kapanis: { j, zaman, neden: "stop", fiyat: long ? Math.min(stop, acilis) : Math.max(stop, acilis), ayniMumda: dolumMumu } };
    if (!dolumMumu && (long ? yuksek >= hedef : dusuk <= hedef)) return { dolum, kapanis: { j, zaman, neden: "hedef", fiyat: hedef, ayniMumda: false } };
  }
  return { dolum, kapanis: null };
}

module.exports = async (t) => {
  const s = await ac(t, {
    [DEPO.konum]: replayKonumu(),
    [DEPO.defter]: { stratejiler: [{ id: "s1", ad: "Deneme", kart: "H1" }], islemler: [] },
  });
  const g = await s.kutu("#grafik");
  const SURE = 14400;
  const i0 = await s.calistir(() => durum.i);

  const yakin = (a, b) => typeof a === "number" && Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(b));
  const pozisyonlar = async () => (await cizimListesi(s)).filter((c) => c.tur === "long" || c.tur === "short");
  const acik = async () => (await pozisyonlar()).find((c) => c.durum === "acik") || null;
  const bul = async (id) => (await cizimListesi(s)).find((c) => c.id === id);
  const mum = (j) => s.calistir((j) => durum.mumlar[j], j);
  const simdi = () => s.calistir(() => durum.i);
  const sonKapanis = async () => (await mum(await simdi()))[4];
  const defter = () => depoOku(s, DEPO.defter);
  const fiyatYaz = (p) => s.calistir((p) => mumSerisi.priceFormatter().format(p), p);
  const kart = (ad) => metin(s, `#emir [data-deger="${ad}"]`);
  const kutuDegeri = (alan) => s.calistir((a) => document.querySelector(`#emir [data-seviye="${a}"]`)?.value ?? null, alan);
  const kutuKapali = (alan) => s.calistir((a) => document.querySelector(`#emir [data-seviye="${a}"]`)?.disabled ?? null, alan);
  const kartDurumu = () => s.calistir(() => document.querySelector("#emir").dataset.durum || null);
  const satirGizli = (ad) => s.calistir((a) => document.querySelector(`#emir [data-satir="${a}"]`)?.hidden ?? null, ad);
  const oturumYazisi = () => s.calistir(() => ["sayi", "oran", "net"].map((a) => document.querySelector(`[data-oturum="${a}"]`).textContent));
  const cubuk = () => s.calistir(() => {
    const el = document.querySelector("#cizim-ayar");
    return !document.querySelector("#satir").classList.contains("secili") ? null : [el.querySelector("span").textContent.trim(), [...el.querySelectorAll('button:not([data-cubuk="birak"])')].map((b) => b.textContent.trim())];
  });
  const sonBildirim = async (parca) => (await bildirimler(s)).some((b) => b.includes(parca));
  // İşlem kartındaki kutuya yazar: tıkla, hepsini seç, yaz, Enter.
  const kutuyaYaz = async (alan, deger) => {
    await s.ogeyeTikla(`#emir [data-seviye="${alan}"]`);
    await s.calistir(() => document.activeElement.select());
    await s.yaz(String(deger));
    await s.tus("Enter");
    await s.kare(2);
  };
  // Kutunun içinde bir yer (sayfa pikseli): x = sol kenardan sağ kenara `oran`, y = p fiyatı.
  const kutuNoktasi = async (c, oran, p) => {
    await s.kare(3);
    return s.calistir((t0, t1, oran, p) => {
      const r = document.querySelector("#grafik").getBoundingClientRect(), x0 = xHesapla(t0), x1 = xHesapla(t1);
      return { x: Math.round(r.left + x0 + (x1 - x0) * oran), y: Math.round(r.top + mumSerisi.priceToCoordinate(p)) };
    }, c.n[0].t, c.n[1].t, oran, p);
  };
  // Gövde tutamağı: giriş çizgisinin ortasındaki durum etiketi (ortası, sayfa pikseli).
  const govdeYeri = async (c) => {
    await s.kare(3);
    return s.calistir((id) => {
      const r = document.querySelector("#grafik").getBoundingClientRect(), k = pozGovdeYeri.get(id);
      return k ? { x: Math.round(r.left + k.x + k.w / 2), y: Math.round(r.top + k.y + k.h / 2) } : null;
    }, c.id);
  };
  // (x, y)'den (x + dx, y + dy)'ye sürükler; farenin kat ettiği FİYAT farkını döndürür. Seviye fareye zıplamaz,
  // farenin kat ettiği fark kadar taşınır (çizgi tam piksele denk gelmez; bölgenin ortasından da tutulabilir).
  const surukle = async (x, y, dy, dx = 0) => {
    // Bildirimler (sağ altta, birkaç saniye) grafiğin üstünde durur ve altındaki tıklamayı yutar: geçmesini bekle.
    await s.bekleKosul((x, y) => !document.elementFromPoint(x, y)?.closest("#toast"), { ad: "bildirim kutunun üstünden kalktı", sure: 9000 }, x, y);
    const dp = (await fiyat(s, y + dy)) - (await fiyat(s, y));
    await s.surukle(x, y, x + dx, y + dy);
    await s.kare(3);
    return dp;
  };
  // Aracı kısayolla seçer ve girişe göre dy piksel uzağa tıklar (long'da aşağısı, short'ta yukarısı stop tarafı).
  const pozisyonAc = async (tur, dy) => {
    const i = await simdi(), giris = (await mum(i))[4];
    await s.tus(tur === "long" ? "l" : "s");
    const y = (await nokta(s, i, giris)).y + dy;
    const tiklanan = await fiyat(s, y);
    await s.tikla(Math.round(g.x + g.w * 0.5), y);
    await s.kare(4);
    return { i, giris, tiklanan };
  };
  // Seviyeleri karttan yazarak emir kurar (kesin değerler için). Oranlar son kapanışın (K) katı; girisOrani 1
  // ise girişe dokunulmaz (piyasa emri). Beklenen emir türü burada bağımsız bulunur.
  const emirKur = async (yon, girisOrani, stopOrani, hedefOrani) => {
    const a = await pozisyonAc(yon, yon === "long" ? 50 : -50), K = a.giris;
    const giris = girisOrani === 1 ? K : K * girisOrani, stop = K * stopOrani, hedef = K * hedefOrani;
    if (girisOrani !== 1) await kutuyaYaz("giris", giris);
    await kutuyaYaz("stop", stop);
    await kutuyaYaz("hedef", hedef);
    const tur = giris === K ? "piyasa" : (giris < K) === (yon === "long") ? "limit" : "kirilim";
    const c = await acik();
    t.esit([c?.tur, c?.n[0].p, c?.n[2].p, c?.n[1].p, c?.emir, c?.bekliyor ?? false, c?.kilit, c?.durum], [yon, giris, stop, hedef, tur, tur !== "piyasa", false, "acik"],
      `${yon} ${tur}: seviyeler karttan yazıldı, emir türü doğru`);
    return { i: a.i, K, yon, tur, giris, stop, hedef, id: c?.id, c };
  };
  // Sonraki mumu elle kurar (belirli senaryolar için): [açılış, yüksek, düşük, kapanış].
  const sonrakiMumuKur = (a, y, d, k) => s.calistir((a, y, d, k) => {
    const m = durum.mumlar[durum.i + 1];
    durum.mumlar[durum.i + 1] = [m[0], a, y, d, k, m[5]];
  }, a, y, d, k);
  // Mumu kurar ve o muma ilerler; kurulan mumun açılış zamanını döndürür.
  const mumIlerle = async (a, y, d, k) => {
    await sonrakiMumuKur(a, y, d, k);
    await s.tus("ArrowRight");
    await s.kare(2);
    return (await mum(await simdi()))[0];
  };
  const gercekMumlar = (adet) => s.calistir((n) => durum.mumlar.slice(durum.i + 1, durum.i + 1 + n), adet);
  // Kapanan pozisyonun ve deftere yazılan kaydın kontrolü; kaydı döndürür.
  // b: { yon, neden, cikis, cikisT, giris (dolum fiyatı), stop (İLK stop), hedef, girisMumu (deftere yazılan tarihin mumu), sonStop? }
  const kapanisKontrol = async (ad, id, b) => {
    const c = await bul(id), d = await defter(), kayit = d.islemler.find((x) => x.id === c.islemId);
    t.esit([c.durum, c.kilit, c.kilitli, c.bekliyor ?? null, c.neden, c.cikis, c.cikisT], ["kapali", true, true, null, b.neden, b.cikis, b.cikisT], `${ad}: kapandı, çıkış fiyatı ve anı doğru`);
    t.esit([c.n[0].p, c.ilkStop, c.n[2].p, c.n[1].p, c.girisMumu], [b.giris, b.stop, b.sonStop ?? b.stop, b.hedef, b.girisMumu], `${ad}: kutuda giriş (dolum fiyatı), ilk stop, son stop, hedef, giriş mumu`);
    t.dogru(!!kayit, `${ad}: deftere yazıldı`);
    if (!kayit) return null;
    t.esit([kayit.yon, kayit.giris, kayit.stop, kayit.hedef, kayit.cikis, kayit.parite, kayit.zd, kayit.stratejiId, kayit.link],
      [b.yon, b.giris, b.stop, b.hedef, b.cikis, "BTCUSDT", "4h", "s1", ""], `${ad}: defter kaydı (giriş = dolum fiyatı, stop = ilk stop)`);
    t.esit(kayit.tarih, new Date(b.girisMumu * 1000).toISOString().slice(0, 10), `${ad}: kayıt tarihi giriş (dolum) mumunun günü`);
    const r = rHesapla({ yon: b.yon, giris: b.giris, stop: b.stop, cikis: b.cikis }), sayfa = await s.calistir((k) => hesapla(k), kayit);
    t.yakin(sayfa.brut, r.brut, 1e-9, `${ad}: brüt R (1R ilk stoptan)`);
    t.yakin(sayfa.net, r.net, 1e-9, `${ad}: net R = brüt (maliyet yok)`);
    t.dogru(await sonBildirim(`İşlem kapandı: ${b.yon === "long" ? "Long" : "Short"}, ${NEDEN_YERI[b.neden]}; net ${rYaz(r.net)} (brüt ${rYaz(r.brut)}); deftere yazıldı`), `${ad}: sonuç Olaylar'da`);
    t.esit([kayit.neden, kayit.girisT, kayit.cikisT], [b.neden, b.girisMumu, b.cikisT], `${ad}: kayıtta neden, giriş ve çıkış zamanı`);
    t.esit([await acik(), await gorunur(s, EMIR_GORUNUR), await s.calistir(() => document.querySelector("#strateji").disabled)], [null, false, false], `${ad}: açık işlem kalmadı, Emir bölümü boş, strateji seçici açıldı`);
    netler.push(r.net);
    t.esit([(await defter()).islemler.length, await oturumYazisi()], [netler.length, ozet()], `${ad}: defterde ${netler.length} işlem, oturum özeti güncel`);
    return kayit;
  };
  // İşlem kartına yapılan DOM yazımları: izlemeyi başlatır; okununca yazılan yerlerin adları döner ("kok" =
  // kartın iskeleti baştan yazıldı; öbürleri değeri değişen alanın data-deger adı).
  const kartIzle = () => s.calistir(() => {
    const kart = document.querySelector("#emir");
    window.__kartYazim = [];
    window.__kartGozcu?.disconnect();
    window.__kartGozcu = new MutationObserver((l) => {
      for (const r of l) window.__kartYazim.push(r.target === kart ? "kok" : r.target.closest?.("[data-deger]")?.dataset.deger || r.target.parentElement?.closest("[data-deger]")?.dataset.deger || r.target.nodeName);
    });
    window.__kartGozcu.observe(kart, { childList: true, subtree: true, attributes: true, characterData: true });
  });
  const kartYazimlari = async () => { await s.kare(2); return s.calistir(() => { window.__kartGozcu.disconnect(); return [...new Set(window.__kartYazim)].sort(); }); };
  const netler = [];
  const ozet = () => [`${netler.length}`, "%" + Math.round((netler.filter((x) => x > 0).length / netler.length) * 100), rYaz(netler.reduce((x, y) => x + y, 0))];

  // ─── Strateji seçici ───────────────────────────────────────────────────────
  t.esit(await s.calistir(() => [...document.querySelectorAll("#strateji option")].map((o) => [o.value, o.textContent])), [["", "Stratejisiz"], ["s1", "Strateji: Deneme (H1)"]], "strateji listesi defterden gelir");
  await sec(s, "#strateji", "s1");
  t.esit(await oturumYazisi(), ["0", "—", "0,00R"], "oturum boş başlar");

  // ─── Long açma: giriş son kapanış (piyasa emri), tıklanan fiyata stop, hedef 2R ─
  await s.tus("l");
  t.esit(await s.calistir(() => cizim.arac), "long", "L: Long aracı");
  t.dogru(await sonBildirim("Long: stopu koymak istediğin fiyata tıkla"), "Long aracı seçilince ipucu bildirimi");
  await s.tus("Escape");
  const genislik = await s.calistir(() => Math.max(10, Math.round((gorunenDizi().to - gorunenDizi().from) * 0.2)));
  let a = await pozisyonAc("long", 60);
  const K0 = a.giris;
  let c = await acik();
  t.esit([c?.tur, c?.durum, c?.kilit, c?.emir, c?.bekliyor ?? null, c?.ilkStop ?? null], ["long", "acik", false, "piyasa", null, null], "Long hazır: piyasa emri, kilitsiz, beklemiyor");
  t.esit([c.n[0].t, c.n[0].p, c.girisMumu, c.zd, c.stratejiId], [(await mum(i0))[0] + SURE, K0, (await mum(i0))[0], "4h", "s1"], "giriş son mumun kapanışında (anı ve fiyatı), zaman dilimi ve strateji kayıtlı");
  t.dogru(yakin(c.n[2].p, a.tiklanan), `stop tıklanan fiyatta (${c.n[2].p} ≈ ${a.tiklanan})`);
  t.dogru(yakin(c.n[1].p, K0 + 2 * (K0 - a.tiklanan)), `hedef 2R'de (${c.n[1].p})`);
  t.esit([c.n[1].t, c.n[2].t], [c.n[0].t + genislik * SURE, c.n[0].t + genislik * SURE], "kutunun genişliği görünen mumların beşte biri");
  t.esit(await s.calistir(() => [cizim.arac, cizim.secili]), ["imlec", c.id], "açınca imlece dönülür, kutu seçili");
  t.dogru(await sonBildirim(`Long hazır: giriş ${await fiyatYaz(K0)} (son kapanış)`), "açılış bildirimi");
  t.esit([await gorunur(s, EMIR_GORUNUR), await s.calistir(() => document.querySelector("#strateji").disabled)], [true, true], "Emir bölümünde emir görünür, strateji seçici kilitli");
  t.esit(await cubuk(), ["Long · piyasa emri", ["İptal et"]], "seçili çizim çubuğu: piyasa emri");
  t.dogru(await s.calistir((sag) => gorunenDizi().to >= sag, (await zamanIndeksi(s, c.n[1].t)) + 2), "kutunun sağ kenarı ekrana sığacak kadar kaydırıldı");
  t.esit([await kutuDegeri("giris"), await kutuDegeri("stop"), await kutuDegeri("hedef"), await kutuDegeri("rr"), await kart("plan")],
    [await fiyatYaz(K0), await fiyatYaz(c.n[2].p), await fiyatYaz(c.n[1].p), "2,00", "+2,00R"], "kart: giriş, stop, hedef, R:R kutuları ve planlanan R");
  t.esit([await kart("durum"), await kartDurumu(), await kutuKapali("giris")], ["Hazır", "hazir", false], "kart: durum rozeti Hazır, giriş kutusu açık");
  t.dogru((await kart("aciklama")).includes("girişi taşırsan emir bekler"), "Emir: piyasa emri yönlendirmesi (girişi taşırsan emir bekler)");
  const id1 = c.id;

  // ─── Sürükleme (kilitsiz): hedef tutamağı, stop çizgisi, bölgelerin içi, sınır, genişlik ─
  // Sol kenardaki hedef tutamağı (çaprazlama sürüklenir: zaman değişmemeli).
  let h = await kutuNoktasi(c, 0, c.n[1].p);
  let dp = await surukle(h.x, h.y, -40, 30);
  let c2 = await acik();
  t.dogru(dp > 0 && yakin(c2.n[1].p, c.n[1].p + dp) && c2.n[2].p === c.n[2].p && c2.n[0].p === K0 && c2.n[1].t === c.n[1].t && c2.n[0].t === c.n[0].t,
    `hedef tutamağı yalnızca hedef fiyatını, farenin kat ettiği kadar taşır (${c2.n[1].p} ≈ ${c.n[1].p + dp})`);
  t.esit(await kutuDegeri("hedef"), await fiyatYaz(c2.n[1].p), "kart sürüklerken güncellenir");
  // Stop çizgisinin ortasından (tutamak değil).
  let st = await kutuNoktasi(c2, 0.5, c2.n[2].p);
  dp = await surukle(st.x, st.y, 25);
  c = await acik();
  t.dogru(dp < 0 && yakin(c.n[2].p, c2.n[2].p + dp) && c.n[1].p === c2.n[1].p && c.n[0].p === K0, `stop çizgisinin her yerinden tutulur (${c.n[2].p} ≈ ${c2.n[2].p + dp})`);
  // Hedef bölgesinin (yeşil alan) içinden.
  let ic = await kutuNoktasi(c, 0.2, (K0 + c.n[1].p) / 2);
  dp = await surukle(ic.x, ic.y, -20, -10);
  c2 = await acik();
  t.dogru(dp > 0 && yakin(c2.n[1].p, c.n[1].p + dp) && c2.n[2].p === c.n[2].p && c2.n[0].p === K0 && c2.n[0].t === c.n[0].t && c2.n[1].t === c.n[1].t,
    `hedef, yeşil bölgenin içinden sürüklenir (${c2.n[1].p} ≈ ${c.n[1].p + dp})`);
  // Stop bölgesinin (kırmızı alan) içinden.
  ic = await kutuNoktasi(c2, 0.2, (K0 + c2.n[2].p) / 2);
  dp = await surukle(ic.x, ic.y, 15, 20);
  c = await acik();
  t.dogru(dp < 0 && yakin(c.n[2].p, c2.n[2].p + dp) && c.n[1].p === c2.n[1].p && c.n[0].p === K0, `stop, kırmızı bölgenin içinden sürüklenir (${c.n[2].p} ≈ ${c2.n[2].p + dp})`);
  // Bölgeye tıklamak ve el titremesi (2 piksel) hiçbir şeyi taşımaz; yalnızca seçer.
  await s.tus("Escape");
  ic = await kutuNoktasi(c, 0.2, (K0 + c.n[1].p) / 2);
  await s.tikla(ic.x, ic.y);
  await s.surukle(ic.x, ic.y, ic.x, ic.y - 2);
  await s.kare(3);
  t.esit([(await acik()).n, await s.calistir(() => [cizim.secili, !!cizim.surukle])], [c.n, [id1, false]], "bölgeye tıklamak ve 2 piksellik titreme seviyeyi taşımaz, kutuyu seçer");
  // Stop girişin öbür tarafına çekilemez: girişten en az %0,05 uzakta kalır.
  st = await kutuNoktasi(c, 0.5, c.n[2].p);
  const girisY = (await kutuNoktasi(c, 0.5, K0)).y;
  await surukle(st.x, st.y, girisY - 30 - st.y);
  c2 = await acik();
  t.dogru(yakin(c2.n[2].p, K0 - K0 * 0.0005) && c2.n[0].p === K0 && c2.n[1].p === c.n[1].p, `stop girişin öbür tarafına geçemez (${c2.n[2].p})`);
  // Sağ kenar: genişlik (stop ve hedef aynı kenarı paylaşır).
  const sagJ = await zamanIndeksi(s, c2.n[1].t);
  let kenar = await nokta(s, sagJ, K0);
  const hedefX = (await nokta(s, sagJ - 10, K0)).x;
  await s.surukle(kenar.x, kenar.y, hedefX, kenar.y + 20);
  await s.kare(3);
  c = await acik();
  const yeniT = (await mum(sagJ - 10))[0];
  t.esit([c.n[1].t, c.n[2].t, c.n[1].p, c.n[2].p, c.n[0]], [yeniT, yeniT, c2.n[1].p, c2.n[2].p, c2.n[0]], "sağ kenar yalnızca genişliği değiştirir");

  // ─── Girişi sürükleme: bekleyen emir (limit, kırılım), mıknatıs, gövde ─────
  const S1 = K0 * 0.97, H1 = K0 * 1.04;
  await kutuyaYaz("stop", S1);
  await kutuyaYaz("hedef", H1);
  c = await acik();
  t.esit([c.n[0].p, c.n[2].p, c.n[1].p, c.emir], [K0, S1, H1, "piyasa"], "karta yazılan stop ve hedef uygulanır; emir hâlâ piyasa emri");
  // Sol kenardaki giriş tutamağından aşağı: fiyatın berisinde (long'da altı) = limit emir.
  let gt = await kutuNoktasi(c, 0, K0);
  dp = await surukle(gt.x, gt.y, 30);
  c2 = await acik();
  const limitGiris = K0 + dp;
  t.dogru(dp < 0 && yakin(c2.n[0].p, limitGiris) && c2.n[2].p === S1 && c2.n[1].p === H1, `giriş aşağı sürüklenir; stop ve hedef yerinde (${c2.n[0].p} ≈ ${limitGiris})`);
  t.esit([c2.bekliyor, c2.emir, c2.kilit, c2.durum, c2.girisMumu, c2.n[0].t, c2.ilkStop ?? null], [true, "limit", false, "acik", c.girisMumu, c.n[0].t, null], "giriş son kapanışın altında: bekleyen limit emir");
  const bekleyenR = rHesapla({ yon: "long", giris: c2.n[0].p, stop: S1, cikis: c2.n[0].p });
  t.esit([await kart("durum"), await kartDurumu(), await kart("net-ad"), await kart("net"), await kart("kapat"), await kutuDegeri("giris")],
    ["Bekliyor", "bekliyor", "Hedefte net", rYaz((H1 - c2.n[0].p) / (c2.n[0].p - S1) - bekleyenR.maliyet), "Emri iptal et", await fiyatYaz(c2.n[0].p)], "Emir: Bekliyor rozeti, anlık yerine hedefte net, Emri iptal et, giriş kutusu");
  t.esit(await kart("aciklama"), `Limit emir: fiyat ${await fiyatYaz(c2.n[0].p)} seviyesine gelince açılır.`, "kart: limit emir açıklaması");
  t.esit(await cubuk(), ["Long · bekleyen limit emir", ["Emri iptal et"]], "seçili çizim çubuğu: bekleyen limit emir");
  let r = rHesapla({ yon: "long", giris: c2.n[0].p, stop: S1, cikis: c2.n[0].p });
  t.esit([await kart("risk"), await kart("plan"), await kart("maliyet")], [await fiyatYaz(c2.n[0].p - S1), rYaz((H1 - c2.n[0].p) / (c2.n[0].p - S1)), rYaz(-r.maliyet)], "kart: 1R, planlanan ve maliyet bekleyen emrin girişine göre");
  // Yukarı, son kapanışın ötesine: kırılım emri.
  gt = await kutuNoktasi(c2, 0, c2.n[0].p);
  const kapanisY = (await kutuNoktasi(c2, 0, K0)).y;
  dp = await surukle(gt.x, gt.y, kapanisY - 25 - gt.y);
  c = await acik();
  t.dogru(c.n[0].p > K0 && yakin(c.n[0].p, c2.n[0].p + dp) && c.n[2].p === S1 && c.n[1].p === H1, `giriş son kapanışın üstüne sürüklenir (${c.n[0].p} ≈ ${c2.n[0].p + dp})`);
  t.esit([c.bekliyor, c.emir, c.kilit], [true, "kirilim", false], "giriş son kapanışın üstünde: bekleyen kırılım emri");
  t.esit([await kart("aciklama"), await cubuk()], [`Kırılım emri: fiyat ${await fiyatYaz(c.n[0].p)} seviyesini geçince açılır.`, ["Long · bekleyen kırılım emir", ["Emri iptal et"]]], "kart ve çubuk: kırılım emri");
  // Mıknatıs: son kapanışa 4 piksel yakın bırakılan giriş kapanışa oturur = yine piyasa emri.
  gt = await kutuNoktasi(c, 0, c.n[0].p);
  await surukle(gt.x, gt.y, (await kutuNoktasi(c, 0, K0)).y + 4 - gt.y);
  c = await acik();
  t.esit([c.n[0].p, c.bekliyor ?? null, c.emir, c.kilit, c.n[2].p, c.n[1].p], [K0, null, "piyasa", false, S1, H1], "mıknatıs: kapanışa yakın bırakılan giriş tam kapanışa oturur, emir yine piyasa emri");
  t.esit([await kart("durum"), await cubuk(), await kart("kapat")], ["Hazır", ["Long · piyasa emri", ["İptal et"]], `Şimdi kapat (${await fiyatYaz(K0)})`], "mıknatıstan sonra kart ve çubuk piyasa emrine döner");
  // Gövde (giriş çizgisinin ortasındaki durum etiketi): giriş, stop ve hedef birlikte kayar.
  let gv = await govdeYeri(c);
  t.dogru(!!gv, "gövde tutamağı (durum etiketi) çizildi");
  dp = await surukle(gv.x, gv.y, 35, 15);
  c2 = await acik();
  t.dogru(dp < 0 && yakin(c2.n[0].p, K0 + dp) && yakin(c2.n[2].p, S1 + dp) && yakin(c2.n[1].p, H1 + dp), `gövdeden sürükleyince üç seviye birlikte kayar (${JSON.stringify(c2.n.map((x) => x.p))})`);
  t.esit([c2.bekliyor, c2.emir, c2.n[0].t, c2.n[1].t], [true, "limit", c.n[0].t, c.n[1].t], "gövdeden kaydırılan emir bekleyen limit emir olur; zamanlar değişmez");
  // Gövdeyle kapanışa geri (mıknatıs): seviyeler eski yerlerine döner.
  gv = await govdeYeri(c2);
  await surukle(gv.x, gv.y, (await kutuNoktasi(c2, 0, K0)).y - 3 - gv.y);
  c = await acik();
  t.dogru(c.n[0].p === K0 && yakin(c.n[2].p, S1) && yakin(c.n[1].p, H1) && c.emir === "piyasa" && !c.bekliyor, `gövde kapanışa yakın bırakılınca giriş kapanışa oturur, aralıklar korunur (${JSON.stringify(c.n.map((x) => x.p))})`);

  // ─── İşlem kartı: Giriş / Stop / Hedef / R:R kutuları ──────────────────────
  await kutuyaYaz("stop", S1);
  await kutuyaYaz("hedef", H1);
  r = rHesapla({ yon: "long", giris: K0, stop: S1, cikis: K0 });
  t.esit([await kart("risk"), await kart("plan"), await kart("maliyet"), await kart("net-ad"), await kart("net")],
    [await fiyatYaz(K0 - S1), rYaz((H1 - K0) / (K0 - S1)), rYaz(-r.maliyet), "Hedefte net", rYaz((H1 - K0) / (K0 - S1) - r.maliyet)], "Emir: 1R, planlanan, maliyet, hedefte net (emir dolmadan)");
  t.esit(await kart("kapat"), `Şimdi kapat (${await fiyatYaz(K0)})`, "kart: Şimdi kapat düğmesi son kapanışı gösterir");
  await kutuyaYaz("rr", "3");
  c = await acik();
  t.dogru(yakin(c.n[1].p, K0 + 3 * (K0 - S1)) && c.n[2].p === S1, `R:R yazılınca hedef ona göre taşınır (${c.n[1].p})`);
  t.esit(await kart("plan"), "+3,00R", "kart: planlanan 3R");
  await kutuyaYaz("rr", "2,5");
  t.dogru(yakin((await acik()).n[1].p, K0 + 2.5 * (K0 - S1)), "virgüllü yazım da olur (2,5)");
  const once = (await acik()).n;
  await kutuyaYaz("stop", "abc");
  await kutuyaYaz("hedef", "-5");
  t.esit((await acik()).n, once, "geçersiz değer uygulanmaz");
  t.esit(await kutuDegeri("stop"), await fiyatYaz(S1), "geçersiz değerden sonra kutu eski değere döner");
  // Giriş kutusu: başka fiyat = bekleyen emir; stop/hedef yerinde.
  const G2 = K0 * 0.99;
  await kutuyaYaz("hedef", H1);
  await kutuyaYaz("giris", G2);
  c = await acik();
  t.esit([c.n[0].p, c.n[2].p, c.n[1].p, c.bekliyor, c.emir, c.kilit], [G2, S1, H1, true, "limit", false], "karta yazılan giriş: bekleyen limit emir; stop ve hedef yerinde");
  // R:R bekleyen emirde girişe göre.
  await kutuyaYaz("rr", "2");
  t.dogru(yakin((await acik()).n[1].p, G2 + 2 * (G2 - S1)), "bekleyen emirde R:R emrin girişinden hesaplanır");
  // Stop girişin üstüne yazılamaz: sınıra çekilir.
  await kutuyaYaz("stop", K0);
  t.dogru(yakin((await acik()).n[2].p, G2 - G2 * 0.0005), "karta girişin öbür tarafında yazılan stop sınıra çekilir");
  await kutuyaYaz("stop", S1);
  await kutuyaYaz("hedef", H1);

  // ─── Sağ sütun kapalı (özet şeritte), yenileme (bekleyen emir aynen sürer), not ─
  await s.ogeyeTikla("#sag-dugme");
  t.esit(await s.calistir(() => [document.querySelector("#masa").classList.contains("sag-kapali"), getComputedStyle(document.querySelector("#ozet-cip")).display !== "none",
    document.querySelector("#ozet-cip").textContent.replace(/\s+/g, " ").trim()]), [true, true, `Long bekliyor ${await fiyatYaz((await acik()).n[0].p)}`], "sütun kapalıyken bekleyen emir şeritte özet olarak görünür");
  c = await acik();
  await yenile(s);
  t.esit(await s.calistir(() => document.querySelector("#masa").classList.contains("sag-kapali")), true, "sütunun kapalı tercihi yenilemede korunur");
  t.esit(await acik(), c, "yenilemede bekleyen emir aynen sürüyor (giriş, stop, hedef, tür)");
  t.esit([await kartDurumu(), await kart("durum"), await s.calistir(() => document.querySelector("#strateji").disabled), await s.calistir(() => document.querySelector("#strateji").value)], ["bekliyor", "Bekliyor", true, "s1"], "yenilemede Emir: Bekliyor, strateji yerinde ve kilitli");
  await s.ogeyeTikla("#sag-dugme");
  t.esit(await s.calistir(() => [...document.querySelectorAll("#emir [data-seviye]")].map((el) => el.dataset.seviye)), ["giris", "stop", "hedef", "rr"], "sütun açılınca Emir: dört sayı kutusu");
  await s.ogeyeTikla("#islem-not");
  await s.yaz("deneme notu");
  t.esit((await acik()).not, "deneme notu", "not işleme kaydedilir");
  await s.calistir(() => document.activeElement.blur());

  // ─── Emir/işlem varken engeller ────────────────────────────────────────────
  await s.ogeyeTikla('#zd-secici input[value="1h"]');
  await s.calistir(() => document.activeElement.blur());
  await s.kare(2);
  t.esit(await s.calistir(() => [durum.zd, document.querySelector('#zd-secici input[value="4h"]').checked]), ["4h", true], "bekleyen emir varken zaman dilimi değişmez");
  t.dogru(await sonBildirim("Bekleyen emir varken parite, zaman dilimi ya da replay başlangıcı değiştirilemez. Önce emri iptal et."), "bekleyen emirde engel uyarısı");
  await sec(s, "#parite", "ETHUSDT");
  await s.kare(2);
  t.esit(await s.calistir(() => [durum.parite, document.querySelector("#parite").value]), ["BTCUSDT", "BTCUSDT"], "bekleyen emir varken parite değişmez");
  await s.tus("s");
  t.dogru(await sonBildirim("Zaten bekleyen bir emir var"), "bekleyen emir varken ikinci araç seçilince uyarı");
  await s.tikla(Math.round(g.x + g.w * 0.3), Math.round(g.y + g.h * 0.3));
  t.esit((await pozisyonlar()).length, 1, "bekleyen emir varken ikinci işlem açılmaz");
  await s.tus("Escape");
  // Karta son kapanışın ekrandaki yazısı yazılırsa giriş kapanışın kendisidir: yine piyasa emri.
  await kutuyaYaz("giris", await fiyatYaz(K0));
  c = await acik();
  t.esit([c.n[0].p, c.bekliyor ?? null, c.emir], [K0, null, "piyasa"], "karta son kapanış yazılınca emir yine piyasa emri");
  await s.ogeyeTikla('#zd-secici input[value="1h"]');
  await s.calistir(() => document.activeElement.blur());
  await s.kare(2);
  t.esit(await s.calistir(() => durum.zd), "4h", "piyasa emri varken zaman dilimi değişmez");
  t.dogru(await sonBildirim("Açık işlem varken parite, zaman dilimi ya da replay başlangıcı değiştirilemez"), "engel uyarısı");
  await s.tus("r");
  t.esit(await s.calistir(() => durum.secim), false, "açık işlem varken yeni başlangıç seçilemez");
  await s.ogeyeTikla("#replay-bitir");
  await s.kare(2);
  t.esit(await s.calistir(() => durum.replay), true, "açık işlem varken replay bitirilemez");
  await s.tus("s");
  t.dogru(await sonBildirim("Zaten açık bir işlem var"), "açık işlem varken ikinci araç seçilince uyarı");
  await s.tus("Escape");

  // ─── Piyasa emri: sonraki mumda işlem açılır, giriş kilitlenir ─────────────
  // Stop ve hedef uzağa: bu mumda kapanmasın.
  const S2 = K0 * 0.7, H2 = K0 * 1.5;
  await kutuyaYaz("stop", S2);
  await kutuyaYaz("hedef", H2);
  await s.tus("ArrowRight");
  await s.kare(2);
  c = await acik();
  const K1 = (await mum(i0 + 1))[4];
  t.esit([await simdi(), c?.kilit, c?.durum, c?.bekliyor ?? null, c?.ilkStop, c?.n[0].p, c?.girisMumu, c?.emir], [i0 + 1, true, "acik", null, S2, K0, (await mum(i0))[0], "piyasa"],
    "sonraki mum açılınca işlem açılır: giriş kilitli, ilk stop o andaki stop, giriş mumu emrin verildiği mum");
  t.esit([await kart("durum"), await kartDurumu(), await kutuKapali("giris"), await kutuKapali("stop"), await kutuKapali("hedef"), await kutuDegeri("giris")], ["Açık", "acik", true, false, false, await fiyatYaz(K0)],
    "kart: Açık rozeti; giriş kutusu kapalı, stop ve hedef kutuları açık");
  t.esit(await kart("net-ad"), "Anlık net", "Emir: açık işlemde anlık net");
  t.esit(await s.calistir(() => { cizim.secili = acikPozisyon().id; yenidenCiz(); return null; }), null, "kutu seçildi");
  await s.kare(2);
  t.esit(await cubuk(), ["Long · açık işlem", ["İptal et"]], "seçili çizim çubuğu: açık işlem");
  // Açılmış işlemde giriş çizgisi ve gövde sürüklenmez.
  const kilitli = (await acik()).n;
  gt = await kutuNoktasi(c, 0, K0);
  await s.surukle(gt.x, gt.y, gt.x, gt.y - 60);
  await s.kare(3);
  gt = await govdeYeri(c);
  await s.surukle(gt.x, gt.y + 7, gt.x + 20, gt.y + 50);
  await s.kare(3);
  t.esit([(await acik()).n, await s.calistir(() => !!cizim.surukle)], [kilitli, false], "açılmış işlemde giriş (çizgi, tutamak, durum etiketi) sürüklenmez; stop ve hedef de yerinde kalır");
  // Kapalı giriş kutusuna tıklamak odağı almaz: karttan da değiştirilemez.
  await s.ogeyeTikla('#emir [data-seviye="giris"]');
  t.esit(await s.calistir(() => document.activeElement?.dataset?.seviye ?? null), null, "açılmış işlemde giriş kutusuna yazılamaz");
  r = rHesapla({ yon: "long", giris: K0, stop: S2, cikis: K1 });
  t.esit([await kart("net"), await kart("kapat"), await kart("risk"), await satirGizli("stopta")], [rYaz(r.net), `Şimdi kapat (${await fiyatYaz(K1)})`, await fiyatYaz(K0 - S2), true], "kart: anlık net yeni kapanışa göre; 1R ilk stoptan; stop taşınmadı");

  // ─── Açık işlemde stop ve hedef taşınır; 1R ilk stoptan ────────────────────
  // Hedef bölgesinin içinden (fareyle).
  ic = await kutuNoktasi(c, 0.2, (K1 + H2) / 2);
  dp = await surukle(ic.x, ic.y, 30);
  c2 = await acik();
  t.dogru(dp < 0 && yakin(c2.n[1].p, H2 + dp) && c2.n[2].p === S2 && c2.n[0].p === K0 && c2.ilkStop === S2, `açık işlemde hedef bölgenin içinden sürüklenir (${c2.n[1].p} ≈ ${H2 + dp})`);
  // Stop bölgesinin içinden yukarı (fareyle): stop taşınır, ilk stop yerinde.
  ic = await kutuNoktasi(c2, 0.2, (K0 + S2) / 2);
  dp = await surukle(ic.x, ic.y, -25);
  c = await acik();
  const S3 = S2 + dp;
  t.dogru(dp > 0 && yakin(c.n[2].p, S3) && c.ilkStop === S2 && c.n[0].p === K0 && c.n[1].p === c2.n[1].p, `açık işlemde stop bölgenin içinden sürüklenir; ilk stop değişmez (${c.n[2].p} ≈ ${S3})`);
  r = rHesapla({ yon: "long", giris: K0, stop: S2, cikis: c.n[2].p });
  t.esit([await kart("risk"), await satirGizli("stopta"), await kart("stopta"), await kutuDegeri("stop")], [await fiyatYaz(K0 - S2), false, rYaz(r.net), await fiyatYaz(c.n[2].p)], "kart: 1R hâlâ ilk stoptan; \"Stopta çıkış\" satırı taşınan stoptaki net R'yi gösterir");
  r = rHesapla({ yon: "long", giris: K0, stop: S2, cikis: K1 });
  t.esit(await kart("net"), rYaz(r.net), "stop taşınınca anlık net R değişmez (1R ilk stoptan)");
  // R:R kutusu ilk stoptan.
  await kutuyaYaz("rr", "2");
  c = await acik();
  t.dogru(yakin(c.n[1].p, K0 + 2 * (K0 - S2)) && c.ilkStop === S2, `açık işlemde R:R ilk stoptan hesaplanır (${c.n[1].p})`);
  // Sınırlar: stop son kapanışın kayıp tarafında, hedef kâr tarafında kalır (yoksa hemen tetiklenirdi).
  await kutuyaYaz("stop", K1 * 1.01);
  await kutuyaYaz("hedef", K1 * 0.99);
  c = await acik();
  t.dogru(yakin(c.n[2].p, K1 - K1 * 0.0005) && yakin(c.n[1].p, K1 + K1 * 0.0005) && c.ilkStop === S2, `açık işlemde stop son kapanışın altında, hedef üstünde kalır (${c.n[2].p}, ${c.n[1].p})`);
  // Stop ilk yerine dönünce "taşındı" sayılmaz.
  await kutuyaYaz("stop", S2);
  await kutuyaYaz("hedef", H2);
  c = await acik();
  t.esit([c.n[2].p, c.n[1].p, c.ilkStop, await satirGizli("stopta")], [S2, H2, S2, true], "stop ilk yerine yazılınca \"Stopta çıkış\" satırı kalkar");

  // ─── Şimdi kapat (elle) ────────────────────────────────────────────────────
  await s.ogeyeTikla('#emir [data-kart="kapat"]');
  let kayit = await kapanisKontrol("elle", id1, { yon: "long", neden: "elle", cikis: K1, cikisT: (await mum(i0 + 1))[0] + SURE, giris: K0, stop: S2, hedef: H2, girisMumu: (await mum(i0))[0] });
  t.esit(kayit?.not, "Replay · elle kapatıldı · deneme notu", "kayıt notu: nasıl kapandığı + işlem notu");
  // Kapanmış kutu kilitli: seçilir, sürüklenmez, silinince defter kaydı kalır.
  c = await bul(id1);
  ic = await kutuNoktasi(c, 0.3, K0 * 0.9);
  await s.tikla(ic.x, ic.y);
  t.esit([await s.calistir(() => cizim.secili), await cubuk()], [id1, ["Long · kapandı", ["Sil"]]], "kapanmış kutu seçilir");
  await s.surukle(ic.x, ic.y, ic.x + 30, ic.y - 40);
  await s.kare(2);
  t.esit(await bul(id1), c, "kapanmış kutu sürüklenmez");
  await s.tus("Delete");
  t.esit([(await pozisyonlar()).length, (await defter()).islemler.length, s.diyaloglar.length], [0, 1, 0], "kapanmış kutu sormadan silinir; defterdeki kayıt kalır");

  // ─── Piyasa emri, gerçek veri: hedefte kapanma (kaba kuvvetle aynı mum) ────
  let p = await emirKur("long", 1, 0.85, 1.003);
  let kaba = kabaYurut(p, await gercekMumlar(80));
  t.dogru(kaba.kapanis?.neden === "hedef" && kaba.kapanis.j < 60, `senaryo: hedefe değen ilk mum ${kaba.kapanis?.j + 1} mum sonra`);
  for (let j = 0; j < kaba.kapanis.j; j++) await s.tus("ArrowRight");
  t.esit([(await acik())?.id, await simdi()], [p.id, p.i + kaba.kapanis.j], "hedefe değen mumdan önce işlem açık");
  await s.tus("ArrowRight");
  kayit = await kapanisKontrol("hedef", p.id, { ...p, neden: "hedef", cikis: p.hedef, cikisT: kaba.kapanis.zaman + SURE, girisMumu: (await mum(p.i))[0] });
  t.esit(kayit?.not, "Replay · hedef", "hedefte kayıt notu");

  // ─── Piyasa emri, gerçek veri: stopta kapanma (short) ──────────────────────
  a = await pozisyonAc("short", -50);
  c = await acik();
  t.dogru(c?.tur === "short" && yakin(c.n[2].p, a.tiklanan) && c.n[2].p > a.giris && yakin(c.n[1].p, a.giris - 2 * (a.tiklanan - a.giris)), `Short: stop tıklanan fiyatta (girişin üstünde), hedef 2R aşağıda (${JSON.stringify(c?.n)})`);
  await s.tus("Delete");
  p = await emirKur("short", 1, 1.001, 0.8);
  kaba = kabaYurut(p, await gercekMumlar(80));
  t.dogru(kaba.kapanis?.neden === "stop" && kaba.kapanis.j < 60, `senaryo: stopa değen ilk mum ${kaba.kapanis?.j + 1} mum sonra`);
  for (let j = 0; j <= kaba.kapanis.j; j++) await s.tus("ArrowRight");
  kayit = await kapanisKontrol("stop (short)", p.id, { ...p, neden: "stop", cikis: kaba.kapanis.fiyat, cikisT: kaba.kapanis.zaman + SURE, girisMumu: (await mum(p.i))[0] });
  t.dogru(rHesapla(kayit).brut <= -1, "stopta brüt R en fazla −1");

  // ─── Bekleyen emir, gerçek veri: dolum ve kapanış mumu kaba kuvvetle aynı ──
  // Seviyeler, emrin en az bir mum beklediği ve dolduğu mumda kapanmadığı ilk orandan seçilir.
  const gercekSenaryo = async (ad, yon, adaylar) => {
    const mumlar = await gercekMumlar(120), K = await sonKapanis();
    const sec = adaylar.map(([go, so, ho]) => ({ go, so, ho, k: kabaYurut({ yon, tur: (go < 1) === (yon === "long") ? "limit" : "kirilim", giris: K * go, stop: K * so, hedef: K * ho }, mumlar) }))
      .find((x) => x.k.dolum && x.k.dolum.j >= 1 && x.k.kapanis && x.k.kapanis.j > x.k.dolum.j && x.k.kapanis.j < 70);
    t.dogru(!!sec, `${ad}: gerçek veride uygun senaryo bulundu`);
    if (!sec) return;
    const p = await emirKur(yon, sec.go, sec.so, sec.ho), k = sec.k;
    t.bilgi(`${ad}: ${p.tur}, dolum ${k.dolum.j + 1}. mumda ${k.dolum.fiyat}, kapanış ${k.kapanis.j + 1}. mumda (${k.kapanis.neden})`);
    for (let j = 0; j < k.dolum.j; j++) await s.tus("ArrowRight");
    let c = await acik();
    t.esit([c?.bekliyor, c?.kilit, c?.n[0].p, c?.girisMumu, (await defter()).islemler.length], [true, false, p.giris, (await mum(p.i))[0], netler.length], `${ad}: dolum mumundan önce emir bekliyor, deftere bir şey yazılmadı`);
    await s.tus("ArrowRight");
    c = await acik();
    t.esit([c?.bekliyor ?? null, c?.kilit, c?.n[0].p, c?.ilkStop, c?.girisMumu, c?.dolumT, await simdi()], [null, true, k.dolum.fiyat, p.stop, k.dolum.zaman, k.dolum.zaman, p.i + 1 + k.dolum.j], `${ad}: emir kaba kuvvetle aynı mumda ve fiyattan doldu`);
    for (let j = k.dolum.j + 1; j < k.kapanis.j; j++) await s.tus("ArrowRight");
    t.esit((await acik())?.id, p.id, `${ad}: kapanış mumundan önce işlem açık`);
    await s.tus("ArrowRight");
    await kapanisKontrol(ad, p.id, { ...p, giris: k.dolum.fiyat, neden: k.kapanis.neden, cikis: k.kapanis.fiyat, cikisT: k.kapanis.zaman + SURE, girisMumu: k.dolum.zaman });
  };
  const GIRIS_ORANLARI = [0.998, 0.995, 0.99, 0.985, 0.98, 0.97, 0.96];
  await gercekSenaryo("gerçek veri, long limit", "long", GIRIS_ORANLARI.map((o) => [o, o - 0.025, o + 0.025]));
  await gercekSenaryo("gerçek veri, short kırılım", "short", GIRIS_ORANLARI.map((o) => [o, o + 0.025, o - 0.025]));

  // ─── Piyasa emri, kurulan mumlar: aynı mumda stop ve hedef → stop; boşluk ──
  p = await emirKur("long", 1, 0.995, 1.005);
  let zaman = await mumIlerle(p.K, p.K * 1.01, p.K * 0.99, p.K * 1.005);
  await kapanisKontrol("aynı mumda ikisi", p.id, { ...p, neden: "stop", cikis: p.stop, cikisT: zaman + SURE, girisMumu: (await mum(p.i))[0] });
  p = await emirKur("long", 1, 0.99, 1.05);
  zaman = await mumIlerle(p.K * 0.97, p.K * 0.975, p.K * 0.96, p.K * 0.965);
  kayit = await kapanisKontrol("boşluk (long)", p.id, { ...p, neden: "stop", cikis: p.K * 0.97, cikisT: zaman + SURE, girisMumu: (await mum(p.i))[0] });
  t.yakin(rHesapla(kayit).brut, -3, 1e-9, "boşlukta brüt R stoptan kötü (−3R)");
  p = await emirKur("short", 1, 1.01, 0.95);
  zaman = await mumIlerle(p.K * 1.03, p.K * 1.04, p.K * 1.025, p.K * 1.035);
  await kapanisKontrol("boşluk (short)", p.id, { ...p, neden: "stop", cikis: p.K * 1.03, cikisT: zaman + SURE, girisMumu: (await mum(p.i))[0] });
  p = await emirKur("short", 1, 1.02, 0.98);
  zaman = await mumIlerle(p.K, p.K * 1.01, p.K * 0.97, p.K * 0.975);
  kayit = await kapanisKontrol("hedef (short)", p.id, { ...p, neden: "hedef", cikis: p.hedef, cikisT: zaman + SURE, girisMumu: (await mum(p.i))[0] });
  t.yakin(rHesapla(kayit).brut, 1, 1e-9, "short hedefte brüt +1R");

  // ─── Long limit: beklerken hedefe değmek hiçbir şey yapmaz; dolduğu mumda hedef sayılmaz ─
  p = await emirKur("long", 0.99, 0.98, 1.01);
  t.esit(p.tur, "limit", "long'da girişin altındaki emir limit");
  await kartIzle();
  await mumIlerle(p.K, p.K * 1.02, p.K * 0.995, p.K * 0.998);
  t.esit(await kartYazimlari(), [], "emir beklerken yeni mumda karta hiçbir şey yazılmaz (yalnızca değişen alan yazılır)");
  c = await acik();
  t.esit([c?.id, c?.bekliyor, c?.kilit, c?.n[0].p, c?.girisMumu, c?.dolumT ?? null, (await defter()).islemler.length], [p.id, true, false, p.giris, (await mum(p.i))[0], null, netler.length], "girişe değmeyen mumda emir bekler (hedefe değse de)");
  t.esit([await kart("durum"), await kart("net-ad")], ["Bekliyor", "Hedefte net"], "Emir: hâlâ Bekliyor");
  // Dolum mumu: girişe iner (stopa inmez), hedefin de üstüne çıkar → dolar, açık kalır.
  let dolumZ = await mumIlerle(p.K * 0.996, p.K * 1.02, p.K * 0.985, p.K * 0.992);
  c = await acik();
  t.esit([c?.id, c?.bekliyor ?? null, c?.kilit, c?.durum, c?.n[0].p, c?.ilkStop, c?.n[2].p, c?.n[1].p, c?.girisMumu, c?.dolumT, c?.emirFiyati ?? null], [p.id, null, true, "acik", p.giris, p.stop, p.stop, p.hedef, dolumZ, dolumZ, null],
    "limit emir kendi fiyatından doldu; dolduğu mumda hedefe değmesi sayılmadı; giriş mumu = dolum mumu");
  t.dogru(await sonBildirim(`Emir doldu: Long, giriş ${await fiyatYaz(p.giris)}`), "dolum bildirimi");
  r = rHesapla({ yon: "long", giris: p.giris, stop: p.stop, cikis: p.K * 0.992 });
  t.esit([await kart("durum"), await kutuKapali("giris"), await kart("net"), await kart("kapat")], ["Açık", true, rYaz(r.net), `Şimdi kapat (${await fiyatYaz(p.K * 0.992)})`], "kart: dolunca Açık, giriş kutusu kapalı, anlık net");
  zaman = await mumIlerle(p.K * 0.992, p.K * 1.012, p.K * 0.991, p.K * 1.011);
  kayit = await kapanisKontrol("long limit → hedef", p.id, { ...p, neden: "hedef", cikis: p.hedef, cikisT: zaman + SURE, girisMumu: dolumZ });
  t.esit(kayit?.not, "Replay · hedef · limit emir", "kayıt notu: limit emir");
  t.yakin(rHesapla(kayit).brut, 2, 1e-9, "limit emirde R dolum fiyatından: +2R");

  // ─── Long limit: dolduğu mumda stop (boşlukla açılsa da dolum emrin fiyatından) ─
  p = await emirKur("long", 0.99, 0.98, 1.01);
  dolumZ = await mumIlerle(p.K * 0.985, p.K * 0.987, p.K * 0.975, p.K * 0.976);
  kayit = await kapanisKontrol("long limit, dolduğu mumda stop", p.id, { ...p, neden: "stop", cikis: p.stop, cikisT: dolumZ + SURE, girisMumu: dolumZ });
  t.esit([kayit?.not, (await bul(p.id)).ayniMumda], ["Replay · stop · limit emir · dolduğu mumda", true], "kayıt notu: dolduğu mumda");
  t.yakin(rHesapla(kayit).brut, -1, 1e-9, "dolduğu mumda stop: −1R (dolum iyimser fiyattan değil, emrin fiyatından)");
  t.dogru(await sonBildirim("Emir doldu: Long, giriş"), "aynı mumda dolum bildirimi de çıkar");
  // Mum hem girişin hem stopun ötesinde açılırsa: dolum emrin fiyatından, çıkış açılıştan (1R'den büyük zarar).
  p = await emirKur("long", 0.99, 0.98, 1.01);
  dolumZ = await mumIlerle(p.K * 0.97, p.K * 0.972, p.K * 0.96, p.K * 0.965);
  kayit = await kapanisKontrol("long limit, boşluk stopun da ötesinde", p.id, { ...p, neden: "stop", cikis: p.K * 0.97, cikisT: dolumZ + SURE, girisMumu: dolumZ });
  t.yakin(rHesapla(kayit).brut, -2, 1e-9, "boşluk stopun da ötesindeyse çıkış açılıştan: −2R");

  // ─── Long kırılım, boşluklu dolum (açılıştan); stop başa başa; yenileme; kapanış ─
  p = await emirKur("long", 1.01, 1.002, 1.03);
  t.esit(p.tur, "kirilim", "long'da girişin üstündeki emir kırılım");
  dolumZ = await mumIlerle(p.K * 1.015, p.K * 1.02, p.K * 1.012, p.K * 1.018);
  const dolumF = p.K * 1.015;
  c = await acik();
  t.esit([c?.bekliyor ?? null, c?.kilit, c?.n[0].p, c?.emirFiyati, c?.ilkStop, c?.n[1].p, c?.girisMumu, c?.dolumT], [null, true, dolumF, p.giris, p.stop, p.hedef, dolumZ, dolumZ],
    "kırılım emri boşlukla açılıştan (daha kötü fiyattan) doldu; stop aynı seviyede, emrin fiyatı ayrıca saklı");
  t.dogru(await sonBildirim(`Emir doldu: Long, giriş ${await fiyatYaz(dolumF)} (boşlukla, açılıştan)`), "boşluklu dolum bildirimi");
  t.esit([await kutuDegeri("giris"), await kart("risk")], [await fiyatYaz(dolumF), await fiyatYaz(dolumF - p.stop)], "kart: giriş dolum fiyatı, 1R dolum fiyatından ilk stopa");
  // Stopu başa başa (dolum fiyatına) taşı.
  await kutuyaYaz("stop", dolumF);
  c = await acik();
  // Başa baş stop giriş çizgisinin üstündedir; yine çizgisinden tutulup taşınır (sonra geri yazılır).
  st = await kutuNoktasi(c, 0.5, dolumF);
  dp = await surukle(st.x, st.y, 10);
  t.dogru(dp < 0 && yakin((await acik()).n[2].p, dolumF + dp) && (await acik()).n[0].p === dolumF, "başa başa çekilmiş stop, giriş çizgisinin üstündeyken de tutulur");
  await kutuyaYaz("stop", dolumF);
  c = await acik();
  r = rHesapla({ yon: "long", giris: dolumF, stop: p.stop, cikis: dolumF });
  t.esit([c.n[2].p, c.ilkStop, c.n[0].p, await satirGizli("stopta"), await kart("stopta"), await kart("risk")], [dolumF, p.stop, dolumF, false, rYaz(r.net), await fiyatYaz(dolumF - p.stop)], "stop başa başa taşındı: ilk stop ve 1R değişmedi; stopta çıkış = −maliyet");
  // Yenileme: açık işlem (taşınmış stopla) aynen sürer.
  await yenile(s);
  t.esit(await acik(), c, "yenilemede açık işlem aynen sürüyor (dolum fiyatı, ilk stop, taşınmış stop)");
  t.esit([await kartDurumu(), await kutuKapali("giris"), await kutuDegeri("stop"), await satirGizli("stopta")], ["acik", true, await fiyatYaz(dolumF), false], "yenilemede kart: Açık, giriş kapalı, taşınmış stop");
  t.esit(await oturumYazisi(), ozet(), "yenilemede oturum özeti yerinde");
  zaman = await mumIlerle(p.K * 1.016, p.K * 1.017, p.K * 1.014, p.K * 1.0145);
  kayit = await kapanisKontrol("long kırılım, başa baş stop", p.id, { ...p, giris: dolumF, sonStop: dolumF, neden: "stop", cikis: dolumF, cikisT: zaman + SURE, girisMumu: dolumZ });
  t.esit(kayit?.not, "Replay · stop · kırılım emri · stop taşındı", "kayıt notu: kırılım emri, stop taşındı");
  r = rHesapla(kayit);
  t.esit([r.brut, kayit.stop], [0, p.stop], "başa baş stop: brüt 0R; deftere ilk stop yazıldı (R geriye dönük değişmedi)");
  t.yakin(r.net, 0, 1e-9, "başa baş stopta net = 0 (maliyet yok)");

  // ─── Long kırılım, boşluksuz: emrin fiyatından dolar; dolduğu mumda hedef sayılmaz; sonra stop ─
  p = await emirKur("long", 1.005, 0.995, 1.01);
  dolumZ = await mumIlerle(p.K, p.K * 1.02, p.K * 0.999, p.K * 1.004);
  c = await acik();
  t.esit([c?.kilit, c?.n[0].p, c?.emirFiyati ?? null, c?.ilkStop, c?.girisMumu], [true, p.giris, null, p.stop, dolumZ], "kırılım emri (boşluksuz) kendi fiyatından doldu; hedefe değmesi sayılmadı");
  zaman = await mumIlerle(p.K * 1.004, p.K * 1.006, p.K * 0.99, p.K * 0.992);
  kayit = await kapanisKontrol("long kırılım → stop", p.id, { ...p, neden: "stop", cikis: p.stop, cikisT: zaman + SURE, girisMumu: dolumZ });
  t.esit(kayit?.not, "Replay · stop · kırılım emri", "kayıt notu: kırılım emri");

  // ─── Short limit: dolum; stop fareyle kâra, hedef bölgeden taşınır; taşınan stopta kapanış ─
  p = await emirKur("short", 1.01, 1.02, 0.98);
  t.esit(p.tur, "limit", "short'ta girişin üstündeki emir limit");
  dolumZ = await mumIlerle(p.K, p.K * 1.012, p.K * 0.999, p.K);
  await kartIzle();
  await mumIlerle(p.K, p.K * 1.001, p.K * 0.994, p.K * 0.995);
  t.esit(await kartYazimlari(), ["kapat", "net"], "açık işlemde yeni mumda kartta yalnızca anlık net ve Şimdi kapat yazısı yazılır; iskelet baştan kurulmaz");
  c = await acik();
  t.esit([c?.kilit, c?.n[0].p, c?.ilkStop, c?.n[2].p, c?.girisMumu, c?.dolumT], [true, p.giris, p.stop, p.stop, dolumZ, dolumZ], "short limit doldu, bir mum daha açık kaldı");
  // Stop çizgisinden aşağı, girişin altına (kâr tarafı).
  st = await kutuNoktasi(c, 0.25, p.stop);
  dp = await surukle(st.x, st.y, (await kutuNoktasi(c, 0.25, p.K * 1.004)).y - st.y);
  c = await acik();
  const karStop = p.stop + dp;
  t.dogru(yakin(c.n[2].p, karStop) && karStop < p.giris && karStop > p.K * 0.995 * 1.0005 && c.ilkStop === p.stop && c.n[0].p === p.giris && c.n[1].p === p.hedef,
    `açık short'ta stop fareyle girişin kâr tarafına taşınır; ilk stop yerinde (${c.n[2].p} ≈ ${karStop})`);
  const sonStop = c.n[2].p;
  r = rHesapla({ yon: "short", giris: p.giris, stop: p.stop, cikis: sonStop });
  t.esit([await kart("stopta"), await kart("risk")], [rYaz(r.net), await fiyatYaz(p.stop - p.giris)], "kart: stopta çıkış kârda; 1R ilk stoptan");
  // Hedef bölgesinden (kâra taşınmış stopun dışında kalan yeşil alan) aşağı.
  ic = await kutuNoktasi(c, 0.25, p.K * 0.985);
  dp = await surukle(ic.x, ic.y, 12);
  c = await acik();
  const sonHedef = c.n[1].p;
  t.dogru(dp < 0 && yakin(sonHedef, p.hedef + dp) && c.n[2].p === sonStop && c.ilkStop === p.stop, `açık short'ta hedef bölgeden sürüklenir (${sonHedef} ≈ ${p.hedef + dp})`);
  zaman = await mumIlerle(p.K * 0.995, sonStop * 1.001, p.K * 0.99, p.K * 0.999);
  kayit = await kapanisKontrol("short limit, kâra taşınan stop", p.id, { ...p, hedef: sonHedef, sonStop, neden: "stop", cikis: sonStop, cikisT: zaman + SURE, girisMumu: dolumZ });
  t.esit(kayit?.not, "Replay · stop · limit emir · stop taşındı", "kayıt notu: limit emir, stop taşındı");
  r = rHesapla(kayit);
  t.dogru(r.brut > 0 && Math.abs(r.brut - (p.giris - sonStop) / (p.stop - p.giris)) <= 1e-9, `kâra taşınan stopta brüt R artı ve ilk stoptan ölçülür (${r.brut})`);

  // ─── Short kırılım, boşluklu dolum; Şimdi kapat ────────────────────────────
  p = await emirKur("short", 0.99, 1, 0.97);
  t.esit(p.tur, "kirilim", "short'ta girişin altındaki emir kırılım");
  dolumZ = await mumIlerle(p.K * 0.987, p.K * 0.9885, p.K * 0.984, p.K * 0.986);
  c = await acik();
  t.esit([c?.kilit, c?.n[0].p, c?.emirFiyati, c?.ilkStop, c?.girisMumu], [true, p.K * 0.987, p.giris, p.stop, dolumZ], "short kırılım boşlukla açılıştan (daha kötü fiyattan) doldu");
  await s.ogeyeTikla('#emir [data-kart="kapat"]');
  kayit = await kapanisKontrol("short kırılım, elle", p.id, { ...p, giris: p.K * 0.987, neden: "elle", cikis: p.K * 0.986, cikisT: dolumZ + SURE, girisMumu: dolumZ });
  t.esit(kayit?.not, "Replay · elle kapatıldı · kırılım emri", "kayıt notu: elle, kırılım emri");
  t.yakin(rHesapla(kayit).brut, (p.K * 0.987 - p.K * 0.986) / (p.K - p.K * 0.987), 1e-9, "boşluklu dolumda 1R dolum fiyatından ilk stopa (risk büyür)");

  // ─── Bekleyen emir sonradan son kapanışa çekilirse o andan piyasa emridir ──
  p = await emirKur("long", 0.99, 0.98, 1.02);
  await mumIlerle(p.K, p.K * 1.004, p.K * 0.996, p.K * 1.002);
  const araMum = await mum(await simdi());
  await kutuyaYaz("giris", await fiyatYaz(araMum[4]));
  c = await acik();
  t.esit([c?.n[0].p, c?.bekliyor ?? null, c?.emir, c?.kilit, c?.n[2].p, c?.n[1].p], [araMum[4], null, "piyasa", false, p.stop, p.hedef], "bekleyen emrin girişi yeni son kapanışa yazılınca piyasa emri olur");
  zaman = await mumIlerle(araMum[4], p.K * 1.003, p.K * 1.001, p.K * 1.0025);
  c = await acik();
  t.esit([c?.kilit, c?.n[0].p, c?.n[0].t, c?.girisMumu, c?.ilkStop, c?.dolumT ?? null], [true, araMum[4], araMum[0] + SURE, araMum[0], p.stop, null], "sonraki mumda o kapanıştan açılır: giriş mumu, girişin çekildiği mum");
  await s.ogeyeTikla('#emir [data-kart="kapat"]');
  await kapanisKontrol("geri çekilen emir, elle", p.id, { ...p, giris: araMum[4], neden: "elle", cikis: p.K * 1.0025, cikisT: zaman + SURE, girisMumu: araMum[0] });

  // ─── Dolmadan iptal: deftere yazılmaz ──────────────────────────────────────
  p = await emirKur("short", 1.01, 1.02, 0.98);
  await mumIlerle(p.K, p.K * 1.005, p.K * 0.975, p.K * 0.99);
  c = await acik();
  t.esit([c?.id, c?.bekliyor, c?.kilit], [p.id, true, false], "girişe değmeyen mumda short limit bekler (hedefin ötesine inse de)");
  await s.ogeyeTikla('#emir [data-kart="kapat"]');
  await s.kare(2);
  t.esit([await acik(), (await pozisyonlar()).some((x) => x.id === p.id), (await defter()).islemler.length, s.diyaloglar.length, await gorunur(s, EMIR_GORUNUR)], [null, false, netler.length, 0, false],
    "karttaki \"Emri iptal et\": emir sormadan silinir, deftere yazılmaz, kart gizlenir");
  t.dogru(await sonBildirim("Emir iptal edildi: Short; deftere yazılmadı"), "emir iptal bildirimi");
  t.esit([await oturumYazisi(), await s.calistir(() => document.querySelector("#strateji").disabled)], [ozet(), false], "iptal edilen emir oturuma katılmaz; strateji seçici açılır");
  // Delete tuşuyla ve çubuktaki düğmeyle.
  p = await emirKur("long", 0.99, 0.98, 1.01);
  await s.tus("Delete");
  t.esit([await acik(), (await defter()).islemler.length, s.diyaloglar.length], [null, netler.length, 0], "bekleyen emir Delete ile sormadan iptal edilir");
  p = await emirKur("long", 1.01, 1, 1.03);
  t.esit(await cubuk(), ["Long · bekleyen kırılım emir", ["Emri iptal et"]], "çubuk: bekleyen kırılım emir");
  await s.ogeyeTikla('#cizim-ayar [data-cubuk="sil"]');
  t.esit([await acik(), (await defter()).islemler.length, s.diyaloglar.length], [null, netler.length, 0], "bekleyen emir çubuktaki düğmeyle sormadan iptal edilir");

  // ─── Oturum özeti ve defter ────────────────────────────────────────────────
  t.esit(await oturumYazisi(), ozet(), `oturum özeti: ${netler.length} işlem, kazanma oranı, toplam net R`);
  const d = await defter();
  t.esit([d.islemler.length, d.stratejiler.length], [netler.length, 1], `defterde ${netler.length} işlem; stratejiler yerinde`);
  t.esit((await depoOku(s, DEPO.oturum)).islemler.map((x) => x.id), d.islemler.map((x) => x.id), "oturum, defterdeki işlemlerle aynı");
  for (const [k, x] of d.islemler.entries()) t.yakin(rHesapla(x).net, netler[k], 1e-9, `defterdeki ${k + 1}. kaydın net R'si beklenenle aynı`);

  // ─── İptal: piyasa emrini ve açık işlemi silmek deftere yazmaz ─────────────
  await pozisyonAc("long", 50);
  await s.tus("Delete");
  t.esit([await acik(), (await defter()).islemler.length, s.diyaloglar.length], [null, netler.length, 0], "açılmamış piyasa emri sormadan iptal edilir, deftere yazılmaz");
  t.dogru(await sonBildirim("İşlem iptal edildi: Long; deftere yazılmadı"), "iptal bildirimi");
  t.esit(await gorunur(s, EMIR_GORUNUR), false, "iptalden sonra Emir bölümü boş");
  // Açılmış işlemde önce sorulur.
  p = await emirKur("long", 1, 0.7, 1.5);
  await mumIlerle(p.K, p.K * 1.001, p.K * 0.999, p.K);
  t.esit((await acik())?.kilit, true, "işlem açıldı");
  s.diyalogCevabi(false);
  await s.tus("Delete");
  t.esit([s.diyaloglar.at(-1), (await acik())?.id], [{ tur: "confirm", mesaj: "Açık işlem iptal edilsin mi? Deftere yazılmaz." }, p.id], "açık işlemi silerken sorulur; vazgeçilirse işlem kalır");
  s.diyalogCevabi(true);
  await s.ogeyeTikla('#cizim-ayar [data-cubuk="sil"]');
  t.esit([await acik(), (await defter()).islemler.length], [null, netler.length], "onaylanınca iptal edilir, deftere yazılmaz");
  t.esit(await oturumYazisi(), ozet(), "iptal edilen işlem oturuma katılmaz");

  // ─── Varsayılan boyut: tıklanan yer stop tarafında değilse ekrana göre ─────
  // İptal edilen kutu fiyat ölçeğini birkaç kare daha genişletebilir (otomatik ölçek bir sonraki çizimde daralır):
  // ekran ölçülmeden önce grafiğin oturması beklenir.
  await s.kare(6);
  const ekran = await s.calistir(() => Math.abs(mumSerisi.coordinateToPrice(0) - mumSerisi.coordinateToPrice(document.querySelector("#grafik").clientHeight * 0.78)));
  a = await pozisyonAc("long", -40);
  c = await acik();
  t.dogru(yakin(c.n[2].p, a.giris - ekran * 0.08) && yakin(c.n[1].p, a.giris + 2 * ekran * 0.08), `tıklanan yer girişin üstündeyse stop ekran yüksekliğinin %8'i (${JSON.stringify(c.n)})`);
  await s.tus("Delete");

  // ─── Canlı (replay kapalı): işlem açılır, kapanan mumlarla izlenir, deftere yazılmaz (Tur 23) ─────
  await s.ogeyeTikla("#replay-bitir");
  await s.bekleKosul(() => !durum.replay, { ad: "Bitir" });
  await s.kare(3);
  t.esit(await oturumYazisi(), ["0", "—", "0,00R"], "Bitir oturumu sıfırlar");
  const defterOnce = (await defter()).islemler.length;
  t.esit([await kartDurumu(), await s.calistir(() => [...document.querySelectorAll("#emir [data-yon]")].map((b) => b.disabled))], ["bos", [false, false]], "canlıda Emir bölümü açık, Long/Short düğmeleri basılabilir");
  const son = await s.calistir(() => [durum.i, durum.mumlar.length - 1, durum.mumlar[durum.i][4], durum.mumlar[durum.i][0]]);
  t.esit(son[0], son[1], "canlıda son mum verinin sonu");
  await s.tus("l");
  await s.tikla(Math.round(g.x + g.w * 0.5), Math.round(g.y + g.h * 0.4));
  await s.kare(2);
  c = await acik();
  t.esit([c?.tur, c?.canli, c?.n[0].p, c?.n[0].t, c?.kilit], ["long", true, son[2], son[3] + SURE, false], "canlıda Long açıldı: şimdiki fiyattan, canlı işaretli, emrin verildiği mumun kapanışında başlar");
  // Canlı mum akışı: emrin verildiği mum kapanır (yeni mum başlar) — o mumun kalanına bakılmaz.
  const mumEkle = (m) => s.calistir((m) => { durum.mumlar.push(m); mumAc(); }, m);
  const risk = c.n[0].p - c.n[2].p;
  await mumEkle([son[3] + SURE, son[2], son[2] + risk * 0.1, son[2] - risk * 0.1, son[2], 1]);
  await s.kare(2);
  c = await acik();
  t.esit([c?.durum, c?.kilit], ["acik", false], "emrin verildiği mum kapanınca henüz dolmadı (o mum değerlendirilmez)");
  // İkinci mum başlar: birinci eklenen mum kapandı ve değerlendirildi → piyasa emri doldu (stop/hedef değmedi).
  await mumEkle([son[3] + 2 * SURE, son[2], son[2] + risk * 0.2, son[2] - risk * 1.5, son[2] - risk, 1]);
  await s.kare(2);
  c = await acik();
  t.esit([c?.durum, c?.kilit, c?.ilkStop], ["acik", true, c?.n[2].p], "kapanan mumla piyasa emri doldu; oluşmakta olan mum (stopun altına inse de) henüz sayılmaz");
  // Üçüncü mum başlar: stopun altına inen mum kapandı → stop.
  await mumEkle([son[3] + 3 * SURE, son[2] - risk, son[2] - risk, son[2] - risk * 2, son[2] - risk * 2, 1]);
  await s.kare(2);
  const kapanan = (await pozisyonlar()).find((x) => x.id === c.id);
  t.esit([kapanan.durum, kapanan.neden, kapanan.islemId ?? null], ["kapali", "stop", null], "canlı işlem stopta kapandı, deftere bağlanmadı");
  t.esit((await defter()).islemler.length, defterOnce, "canlı işlem deftere yazılmadı");
  t.esit(await oturumYazisi(), ["0", "—", "0,00R"], "canlı işlem replay oturumuna katılmaz");
  t.dogru(await s.calistir(() => olaylar.liste.some((o) => o.baslik === "Canlı işlem kapandı" && o.ayrinti.includes("deftere yazılmadı"))), "Olaylar'da canlı kapanış");
  await s.tus("Escape");

  t.esit(s.hatalar, [], "sayfada hata yok");
};
module.exports.zamanAsimi = 420000;
