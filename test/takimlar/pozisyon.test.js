"use strict";

// Long/Short pozisyon kutusu = işlem: açma, stop/hedef sürükleme, işlem kartı, kilit, stop/hedefte kapanma
// ve çıkış fiyatı, aynı mumda ikisi → stop, boşlukta dolum açılıştan, Şimdi kapat, deftere yazılan kayıt ve R,
// oturum özeti, açık işlem varken engeller, iptal.
const { DEPO, replayKonumu, ac, yenile, depoOku, yer, nokta, fiyat, zamanIndeksi, sec, bildirimler, gorunur, metin, cizimListesi, rYaz, rHesapla } = require("./_yardimci");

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
  const defter = () => depoOku(s, DEPO.defter);
  const fiyatYaz = (p) => s.calistir((p) => mumSerisi.priceFormatter().format(p), p);
  const kart = (ad) => metin(s, `#islem-karti [data-deger="${ad}"]`);
  const oturumYazisi = () => s.calistir(() => ["sayi", "oran", "net"].map((a) => document.querySelector(`[data-oturum="${a}"]`).textContent));
  const cubuk = () => s.calistir(() => {
    const el = document.querySelector("#cizim-cubugu");
    return el.classList.contains("hidden") ? null : [el.querySelector("span").textContent.trim(), [...el.querySelectorAll("button")].map((b) => b.textContent.trim())];
  });
  const sonBildirim = async (parca) => (await bildirimler(s)).some((b) => b.includes(parca));
  // İşlem kartındaki kutuya yazar: tıkla, hepsini seç, yaz, Enter.
  const kutuyaYaz = async (alan, deger) => {
    await s.ogeyeTikla(`#islem-karti [data-seviye="${alan}"]`);
    await s.calistir(() => document.activeElement.select());
    await s.yaz(String(deger));
    await s.tus("Enter");
    await s.kare(2);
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
  // Stop ve hedefi karttan yazarak açar (kesin değerler için).
  const seviyeliAc = async (tur, stopOrani, hedefOrani) => {
    const a = await pozisyonAc(tur, tur === "long" ? 50 : -50);
    await kutuyaYaz("stop", a.giris * stopOrani);
    await kutuyaYaz("hedef", a.giris * hedefOrani);
    const c = await acik();
    t.dogru(!!c && c.n[2].p === a.giris * stopOrani && c.n[1].p === a.giris * hedefOrani && c.n[0].p === a.giris, `${tur}: stop ve hedef karttan yazıldı (${JSON.stringify(c?.n)})`);
    return { ...a, c, stop: a.giris * stopOrani, hedef: a.giris * hedefOrani };
  };
  // Sonraki mumu elle kurar (aynı mumda stop+hedef ve boşluk senaryoları için): [açılış, yüksek, düşük, kapanış].
  const sonrakiMumuKur = (a, y, d, k) => s.calistir((a, y, d, k) => {
    const m = durum.mumlar[durum.i + 1];
    durum.mumlar[durum.i + 1] = [m[0], a, y, d, k, m[5]];
  }, a, y, d, k);
  // Motorun bağımsız eşi: açık son mumdan sonra stop ya da hedefe ilk değen mum. Aynı mumda ikisi → stop;
  // mum stopun ötesinde açıldıysa dolum açılıştan.
  const kabaKapanis = (yon, stop, hedef) => s.calistir((yon, stop, hedef) => {
    const m = durum.mumlar, sure = ZD[durum.zd];
    for (let j = durum.i + 1; j < m.length; j++) {
      const [zaman, acilis, yuksek, dusuk] = m[j];
      const stopta = yon === "long" ? dusuk <= stop : yuksek >= stop;
      const hedefte = yon === "long" ? yuksek >= hedef : dusuk <= hedef;
      if (stopta) return { j, neden: "stop", cikis: yon === "long" ? Math.min(stop, acilis) : Math.max(stop, acilis), cikisT: zaman + sure };
      if (hedefte) return { j, neden: "hedef", cikis: hedef, cikisT: zaman + sure };
    }
    return null;
  }, yon, stop, hedef);
  // Kapanan pozisyonun ve deftere yazılan kaydın kontrolü; kaydı döndürür.
  const kapanisKontrol = async (ad, id, beklenen) => {
    const c = await bul(id), d = await defter(), kayit = d.islemler.find((x) => x.id === c.islemId);
    t.esit([c.durum, c.kilit, c.kilitli, c.neden, c.cikis, c.cikisT], ["kapali", true, true, beklenen.neden, beklenen.cikis, beklenen.cikisT], `${ad}: kapandı, çıkış fiyatı ve anı doğru`);
    t.dogru(!!kayit, `${ad}: deftere yazıldı`);
    if (!kayit) return null;
    t.esit([kayit.yon, kayit.giris, kayit.stop, kayit.hedef, kayit.cikis, kayit.parite, kayit.zd, kayit.stratejiId, kayit.link],
      [c.tur, c.n[0].p, c.n[2].p, c.n[1].p, beklenen.cikis, "BTCUSDT", "4h", "s1", ""], `${ad}: defter kaydının alanları`);
    t.esit(kayit.tarih, new Date(c.girisMumu * 1000).toISOString().slice(0, 10), `${ad}: kayıt tarihi giriş mumunun günü`);
    const r = rHesapla(kayit), sayfa = await s.calistir((k) => hesapla(k), kayit);
    t.yakin(sayfa.brut, r.brut, 1e-9, `${ad}: brüt R`);
    t.yakin(sayfa.net, r.net, 1e-9, `${ad}: net R = brüt − %1 maliyet`);
    t.dogru(await sonBildirim(`İşlem kapandı (${beklenen.neden}) · net ${rYaz(r.net)} (brüt ${rYaz(r.brut)}) · deftere yazıldı`), `${ad}: sonuç bildirimi`);
    t.esit([await acik(), await gorunur(s, "#islem-karti"), await s.calistir(() => document.querySelector("#strateji").disabled)], [null, false, false], `${ad}: açık işlem kalmadı, kart gizlendi, strateji seçici açıldı`);
    return kayit;
  };

  // ─── Strateji seçici ───────────────────────────────────────────────────────
  t.esit(await s.calistir(() => [...document.querySelectorAll("#strateji option")].map((o) => [o.value, o.textContent])), [["", "— Stratejisiz —"], ["s1", "Deneme · H1"]], "strateji listesi defterden gelir");
  await sec(s, "#strateji", "s1");
  t.esit(await oturumYazisi(), ["0 işlem", "—", "—"], "oturum boş başlar");

  // ─── Long açma: tıklanan fiyata stop, hedef 2R ─────────────────────────────
  await s.tus("l");
  t.esit(await s.calistir(() => cizim.arac), "long", "L: Long aracı");
  t.dogru(await sonBildirim("Long: grafikte stopu koymak istediğin fiyata tıkla"), "Long aracı seçilince ipucu bildirimi");
  await s.tus("Escape");
  const genislik = await s.calistir(() => Math.max(10, Math.round((gorunenDizi().to - gorunenDizi().from) * 0.2)));
  let a = await pozisyonAc("long", 60);
  let c = await acik();
  t.dogru(!!c && c.tur === "long" && c.durum === "acik" && c.kilit === false, "Long açıldı, kilitsiz");
  t.esit([c.n[0].t, c.n[0].p, c.girisMumu, c.zd, c.stratejiId], [(await mum(i0))[0] + SURE, a.giris, (await mum(i0))[0], "4h", "s1"], "giriş son mumun kapanışında (anı ve fiyatı), zaman dilimi ve strateji kayıtlı");
  t.dogru(yakin(c.n[2].p, a.tiklanan), `stop tıklanan fiyatta (${c.n[2].p} ≈ ${a.tiklanan})`);
  t.dogru(yakin(c.n[1].p, a.giris + 2 * (a.giris - a.tiklanan)), `hedef 2R'de (${c.n[1].p})`);
  t.esit([c.n[1].t, c.n[2].t], [c.n[0].t + genislik * SURE, c.n[0].t + genislik * SURE], "kutunun genişliği görünen mumların beşte biri");
  t.esit(await s.calistir(() => [cizim.arac, cizim.secili]), ["imlec", c.id], "açınca imlece dönülür, kutu seçili");
  t.dogru(await sonBildirim(`Long açıldı: giriş ${await fiyatYaz(a.giris)}`), "açılış bildirimi");
  t.esit([await gorunur(s, "#islem-karti"), await s.calistir(() => document.querySelector("#strateji").disabled)], [true, true], "işlem kartı görünür, strateji seçici kilitli");
  t.esit(await cubuk(), ["Long · açık işlem", ["İptal et"]], "seçili çizim çubuğu: açık işlem");
  t.dogru(await s.calistir((sag) => gorunenDizi().to >= sag, (await zamanIndeksi(s, c.n[1].t)) + 2), "kutunun sağ kenarı ekrana sığacak kadar kaydırıldı");
  t.esit([await kart("giris"), await kart("stop"), await kart("hedef"), await kart("plan")], [await fiyatYaz(a.giris), await fiyatYaz(c.n[2].p), await fiyatYaz(c.n[1].p), "+2,00R"], "kart: giriş, stop, hedef, planlanan R");
  t.dogru((await metin(s, "#islem-karti")).includes("Sonraki mumda kilitlenir"), "kart: kilit uyarısı");
  const id1 = c.id;

  // ─── Sürükleme: hedef tutamağı, stop çizgisi, sınır, genişlik, gövde ───────
  let h = await nokta(s, i0 + 1, c.n[1].p);
  let yeni = await fiyat(s, h.y - 40);
  await s.surukle(h.x, h.y, h.x + 30, h.y - 40);
  let c2 = await acik();
  t.dogru(yakin(c2.n[1].p, yeni) && c2.n[2].p === c.n[2].p && c2.n[0].p === c.n[0].p && c2.n[1].t === c.n[1].t, `hedef tutamağı yalnızca hedef fiyatını taşır (${c2.n[1].p} ≈ ${yeni})`);
  t.esit(await kart("hedef"), await fiyatYaz(c2.n[1].p), "kart sürüklerken güncellenir");
  await s.kare(3);
  // Stop çizgisinin ortasından (tutamak değil).
  const sagJ = await zamanIndeksi(s, c2.n[1].t);
  let st = await nokta(s, Math.round((i0 + 1 + sagJ) / 2), c2.n[2].p);
  yeni = await fiyat(s, st.y + 25);
  await s.surukle(st.x, st.y, st.x, st.y + 25);
  c = await acik();
  t.dogru(yakin(c.n[2].p, yeni) && c.n[1].p === c2.n[1].p, `stop çizgisinin her yerinden tutulur (${c.n[2].p} ≈ ${yeni})`);
  await s.kare(3);
  // Stop girişin öbür tarafına çekilemez: girişten en az %0,05 uzakta kalır.
  st = await nokta(s, Math.round((i0 + 1 + sagJ) / 2), c.n[2].p);
  const girisY = (await nokta(s, i0, a.giris)).y;
  await s.surukle(st.x, st.y, st.x, girisY - 30);
  c = await acik();
  t.dogru(yakin(c.n[2].p, a.giris - a.giris * 0.0005), `stop girişin öbür tarafına geçemez (${c.n[2].p})`);
  await s.kare(3);
  // Sağ kenar: genişlik (stop ve hedef aynı kenarı paylaşır).
  let kenar = await nokta(s, sagJ, a.giris);
  const hedefX = (await nokta(s, sagJ - 10, a.giris)).x;
  await s.surukle(kenar.x, kenar.y, hedefX, kenar.y + 20);
  c2 = await acik();
  const yeniT = (await mum(sagJ - 10))[0];
  t.esit([c2.n[1].t, c2.n[2].t, c2.n[1].p, c2.n[2].p, c2.n[0]], [yeniT, yeniT, c.n[1].p, c.n[2].p, c.n[0]], "sağ kenar yalnızca genişliği değiştirir");
  await s.kare(3);
  // Gövde sürüklenmez: giriş değişmemeli.
  const ic = await nokta(s, i0 + 5, (c2.n[0].p + c2.n[1].p) / 2);
  await s.surukle(ic.x, ic.y, ic.x - 20, ic.y - 30);
  c = await acik();
  t.esit(c.n, c2.n, "kutu gövdesinden sürüklenmez (giriş sabit)");
  t.esit(await s.calistir(() => [cizim.secili, !!cizim.surukle]), [id1, false], "gövdeye basmak yalnızca seçer");
  await s.kare(3);

  // ─── İşlem kartı: Stop / Hedef / R:R kutuları ──────────────────────────────
  const S1 = a.giris * 0.98, H1 = a.giris * 1.03;
  await kutuyaYaz("stop", S1);
  c = await acik();
  t.esit([c.n[2].p, c.n[1].p], [S1, c2.n[1].p], "karta yazılan stop uygulanır; hedef fiyatı yerinde kalır");
  await kutuyaYaz("hedef", H1);
  c = await acik();
  t.esit([c.n[2].p, c.n[1].p], [S1, H1], "karta yazılan hedef uygulanır");
  let r = rHesapla({ yon: "long", giris: a.giris, stop: S1, cikis: a.giris });
  t.esit([await kart("risk"), await kart("plan"), await kart("maliyet"), await kart("net")],
    [await fiyatYaz(a.giris - S1), rYaz((H1 - a.giris) / (a.giris - S1)), rYaz(-r.maliyet), rYaz(r.net)], "kart: 1R, planlanan, maliyet, anlık net");
  t.esit(await kart("kapat"), `Şimdi kapat (${await fiyatYaz(a.giris)})`, "kart: Şimdi kapat düğmesi son kapanışı gösterir");
  await kutuyaYaz("rr", "3");
  c = await acik();
  t.dogru(yakin(c.n[1].p, a.giris + 3 * (a.giris - S1)) && c.n[2].p === S1, `R:R yazılınca hedef ona göre taşınır (${c.n[1].p})`);
  t.esit(await kart("plan"), "+3,00R", "kart: planlanan 3R");
  await kutuyaYaz("rr", "2,5");
  t.dogru(yakin((await acik()).n[1].p, a.giris + 2.5 * (a.giris - S1)), "virgüllü yazım da olur (2,5)");
  const once = (await acik()).n;
  await kutuyaYaz("stop", "abc");
  await kutuyaYaz("hedef", "-5");
  t.esit((await acik()).n, once, "geçersiz değer uygulanmaz");
  t.esit(await s.calistir(() => document.querySelector('#islem-karti [data-seviye="stop"]').value), await fiyatYaz(S1), "geçersiz değerden sonra kutu eski değere döner");
  // Küçültme, not.
  await s.ogeyeTikla('#islem-karti [data-kart="kucult"]');
  t.esit(await s.calistir(() => [document.querySelectorAll("#islem-karti [data-seviye]").length, document.querySelector('#islem-karti [data-deger="net"]').textContent.startsWith("net ")]), [0, true], "kart tek satıra küçülür");
  await yenile(s);
  t.esit(await s.calistir(() => [!!document.querySelector('#islem-karti [data-kart="buyut"]'), document.querySelectorAll("#islem-karti [data-seviye]").length]), [true, 0], "küçültme tercihi ve açık işlem yenilemede korunur");
  t.esit([(await acik())?.id, await s.calistir(() => document.querySelector("#strateji").disabled), await s.calistir(() => document.querySelector("#strateji").value)], [id1, true, "s1"], "yenilemede açık işlem ve strateji yerinde");
  await s.ogeyeTikla('#islem-karti [data-kart="buyut"]');
  t.esit(await s.calistir(() => document.querySelectorAll("#islem-karti [data-seviye]").length), 3, "kart yeniden açılır");
  await s.ogeyeTikla("#islem-not");
  await s.yaz("deneme notu");
  t.esit((await acik()).not, "deneme notu", "not işleme kaydedilir");
  await s.calistir(() => document.activeElement.blur());

  // ─── Açık işlem varken engeller ────────────────────────────────────────────
  await s.ogeyeTikla('#zd-secici input[value="1h"]');
  await s.calistir(() => document.activeElement.blur());
  await s.kare(2);
  t.esit(await s.calistir(() => [durum.zd, document.querySelector('#zd-secici input[value="4h"]').checked]), ["4h", true], "açık işlem varken zaman dilimi değişmez");
  t.dogru(await sonBildirim("Açık işlem varken parite, zaman dilimi ya da replay başlangıcı değiştirilemez"), "engel uyarısı");
  await sec(s, "#parite", "ETHUSDT");
  await s.kare(2);
  t.esit(await s.calistir(() => [durum.parite, document.querySelector("#parite").value]), ["BTCUSDT", "BTCUSDT"], "açık işlem varken parite değişmez");
  await s.tus("r");
  t.esit(await s.calistir(() => durum.secim), false, "açık işlem varken yeni başlangıç seçilemez");
  await s.ogeyeTikla("#replay-bitir");
  await s.kare(2);
  t.esit(await s.calistir(() => durum.replay), true, "açık işlem varken replay bitirilemez");
  // İkinci işlem açılamaz.
  await s.tus("s");
  t.dogru(await sonBildirim("Zaten açık bir işlem var"), "açık işlem varken ikinci araç seçilince uyarı");
  await s.tikla(Math.round(g.x + g.w * 0.3), Math.round(g.y + g.h * 0.3));
  t.esit((await pozisyonlar()).length, 1, "açık işlem varken ikinci işlem açılmaz");
  await s.tus("Escape");

  // ─── Sonraki mumda kilit ───────────────────────────────────────────────────
  // Stop ve hedef uzağa: bu mumda kapanmasın.
  await s.tikla((await nokta(s, i0 + 5, a.giris)).x, (await nokta(s, i0 + 5, a.giris)).y + 15);
  await kutuyaYaz("stop", a.giris * 0.7);
  await kutuyaYaz("hedef", a.giris * 1.5);
  await s.tus("ArrowRight");
  c = await acik();
  t.esit([await simdi(), c?.kilit, c?.durum], [i0 + 1, true, "acik"], "sonraki mum açılınca seviyeler kilitlenir, işlem açık kalır");
  t.esit(await s.calistir(() => document.querySelectorAll("#islem-karti [data-seviye]").length), 0, "kilitlenince karttaki Stop/Hedef kutuları kalkar");
  t.dogru((await metin(s, "#islem-karti")).includes("Seviyeler kilitli"), "kart: seviyeler kilitli");
  t.esit(await s.calistir((id) => cizim.turler.long.tutamaklar(cizim.depo.BTCUSDT.find((x) => x.id === id)).map((x) => [x.ti, x.pi]), id1), [[1, null]], "kilitlenince yalnızca genişlik tutamağı kalır");
  await s.kare(3);
  // Kilitli hedef çizgisi sürüklenemez (ölçeğe sığmayan uzak seviyeler yerine giriş çizgisinin yanından denenir).
  const kilitli = (await acik()).n;
  kenar = await nokta(s, i0 + 4, a.giris);
  await s.surukle(kenar.x, kenar.y - 3, kenar.x, kenar.y - 60);
  t.esit((await acik()).n, kilitli, "kilitli işlemde seviyeler sürüklenemez");
  await s.kare(3);
  let kapanis = (await mum(i0 + 1))[4];
  r = rHesapla({ yon: "long", giris: a.giris, stop: a.giris * 0.7, cikis: kapanis });
  t.esit([await kart("net"), await kart("kapat")], [rYaz(r.net), `Şimdi kapat (${await fiyatYaz(kapanis)})`], "kart: anlık net yeni kapanışa göre");

  // ─── Şimdi kapat (elle) ────────────────────────────────────────────────────
  await s.ogeyeTikla('#islem-karti [data-kart="kapat"]');
  let kayit = await kapanisKontrol("elle", id1, { neden: "elle", cikis: kapanis, cikisT: (await mum(i0 + 1))[0] + SURE });
  t.esit(kayit?.not, "Replay · elle kapatıldı · deneme notu", "kayıt notu: nasıl kapandığı + işlem notu");
  t.esit((await defter()).islemler.length, 1, "defterde bir işlem");
  let netler = [rHesapla(kayit).net];
  const ozet = () => [`${netler.length} işlem`, "%" + Math.round((netler.filter((x) => x > 0).length / netler.length) * 100), rYaz(netler.reduce((x, y) => x + y, 0))];
  t.esit(await oturumYazisi(), ozet(), "oturum özeti: bir işlem");
  // Kapanmış kutu kilitli: seçilir, silinince defter kaydı kalır.
  await s.tikla((await nokta(s, i0 + 2, a.giris)).x, (await nokta(s, i0 + 2, a.giris)).y + 20);
  t.esit([await s.calistir(() => cizim.secili), await cubuk()], [id1, ["Long · kapandı", ["Sil"]]], "kapanmış kutu seçilir");
  await s.tus("Delete");
  t.esit([(await pozisyonlar()).length, (await defter()).islemler.length, s.diyaloglar.length], [0, 1, 0], "kapanmış kutu sormadan silinir; defterdeki kayıt kalır");

  // ─── Hedefte kapanma (gerçek veri, kaba kuvvetle aynı mum) ─────────────────
  let p = await seviyeliAc("long", 0.85, 1.003);
  let kaba = await kabaKapanis("long", p.stop, p.hedef);
  t.dogru(kaba?.neden === "hedef" && kaba.j - p.i < 60, `senaryo: hedefe değen ilk mum ${kaba?.j - p.i} mum sonra`);
  for (let j = p.i + 1; j < kaba.j; j++) await s.tus("ArrowRight");
  t.esit([(await acik())?.id, await simdi()], [p.c.id, kaba.j - 1], "hedefe değen mumdan önce işlem açık");
  await s.tus("ArrowRight");
  kayit = await kapanisKontrol("hedef", p.c.id, kaba);
  t.esit([kayit?.cikis, kayit?.not], [p.hedef, "Replay · hedef"], "hedefte çıkış fiyatı hedefin kendisi");
  netler.push(rHesapla(kayit).net);
  t.esit(await oturumYazisi(), ozet(), "oturum özeti: iki işlem");

  // ─── Stopta kapanma (short, gerçek veri) ───────────────────────────────────
  a = await pozisyonAc("short", -50);
  c = await acik();
  t.dogru(c?.tur === "short" && yakin(c.n[2].p, a.tiklanan) && c.n[2].p > a.giris && yakin(c.n[1].p, a.giris - 2 * (a.tiklanan - a.giris)), `Short: stop tıklanan fiyatta (girişin üstünde), hedef 2R aşağıda (${JSON.stringify(c?.n)})`);
  await kutuyaYaz("stop", a.giris * 1.001);
  await kutuyaYaz("hedef", a.giris * 0.8);
  c = await acik();
  kaba = await kabaKapanis("short", c.n[2].p, c.n[1].p);
  t.dogru(kaba?.neden === "stop" && kaba.j - a.i < 60, `senaryo: stopa değen ilk mum ${kaba?.j - a.i} mum sonra`);
  for (let j = a.i + 1; j <= kaba.j; j++) await s.tus("ArrowRight");
  kayit = await kapanisKontrol("stop (short)", c.id, kaba);
  t.dogru(rHesapla(kayit).brut <= -1, "stopta brüt R en fazla −1");
  netler.push(rHesapla(kayit).net);

  // ─── Aynı mumda stop ve hedef → stop ───────────────────────────────────────
  p = await seviyeliAc("long", 0.995, 1.005);
  await sonrakiMumuKur(p.giris, p.giris * 1.01, p.giris * 0.99, p.giris * 1.005);
  await s.tus("ArrowRight");
  kayit = await kapanisKontrol("aynı mumda ikisi", p.c.id, { neden: "stop", cikis: p.stop, cikisT: (await mum(p.i + 1))[0] + SURE });
  netler.push(rHesapla(kayit).net);

  // ─── Boşluk: mum stopun ötesinde açılırsa dolum açılıştan ──────────────────
  p = await seviyeliAc("long", 0.99, 1.05);
  await sonrakiMumuKur(p.giris * 0.97, p.giris * 0.975, p.giris * 0.96, p.giris * 0.965);
  await s.tus("ArrowRight");
  kayit = await kapanisKontrol("boşluk (long)", p.c.id, { neden: "stop", cikis: p.giris * 0.97, cikisT: (await mum(p.i + 1))[0] + SURE });
  t.yakin(rHesapla(kayit).brut, -3, 1e-9, "boşlukta brüt R stoptan kötü (−3R)");
  netler.push(rHesapla(kayit).net);
  p = await seviyeliAc("short", 1.01, 0.95);
  await sonrakiMumuKur(p.giris * 1.03, p.giris * 1.04, p.giris * 1.025, p.giris * 1.035);
  await s.tus("ArrowRight");
  kayit = await kapanisKontrol("boşluk (short)", p.c.id, { neden: "stop", cikis: p.giris * 1.03, cikisT: (await mum(p.i + 1))[0] + SURE });
  netler.push(rHesapla(kayit).net);
  // Hedef (short) da kurulan mumla: hedefe değer, stopa değmez.
  p = await seviyeliAc("short", 1.02, 0.98);
  await sonrakiMumuKur(p.giris, p.giris * 1.01, p.giris * 0.97, p.giris * 0.975);
  await s.tus("ArrowRight");
  kayit = await kapanisKontrol("hedef (short)", p.c.id, { neden: "hedef", cikis: p.hedef, cikisT: (await mum(p.i + 1))[0] + SURE });
  t.yakin(rHesapla(kayit).brut, 1, 1e-9, "short hedefte brüt +1R");
  netler.push(rHesapla(kayit).net);

  // ─── Oturum özeti ve defter ────────────────────────────────────────────────
  t.esit(await oturumYazisi(), ozet(), `oturum özeti: ${netler.length} işlem, kazanma oranı, toplam net R`);
  const d = await defter();
  t.esit([d.islemler.length, d.stratejiler.length], [7, 1], "defterde yedi işlem; stratejiler yerinde");
  t.esit((await depoOku(s, DEPO.oturum)).islemler.map((x) => x.id), d.islemler.map((x) => x.id), "oturum, defterdeki işlemlerle aynı");

  // ─── İptal: açık işlemi silmek deftere yazmaz ──────────────────────────────
  await pozisyonAc("long", 50);
  c = await acik();
  await s.tus("Delete");
  t.esit([await acik(), (await defter()).islemler.length, s.diyaloglar.length], [null, 7, 0], "kilitlenmemiş işlem sormadan iptal edilir, deftere yazılmaz");
  t.dogru(await sonBildirim("İşlem iptal edildi; deftere yazılmadı."), "iptal bildirimi");
  t.esit(await gorunur(s, "#islem-karti"), false, "iptalden sonra kart gizlenir");
  // Kilitlenmiş işlemde önce sorulur.
  p = await seviyeliAc("long", 0.7, 1.5);
  await s.tus("ArrowRight");
  t.esit((await acik())?.kilit, true, "işlem kilitlendi");
  s.diyalogCevabi(false);
  await s.tus("Delete");
  t.esit([s.diyaloglar.at(-1), (await acik())?.id], [{ tur: "confirm", mesaj: "Açık işlem iptal edilsin mi? Deftere yazılmaz." }, p.c.id], "kilitli işlemi silerken sorulur; vazgeçilirse işlem kalır");
  s.diyalogCevabi(true);
  // Çubuktaki düğmeyle.
  await s.ogeyeTikla('#cizim-cubugu [data-cubuk="sil"]');
  t.esit([await acik(), (await defter()).islemler.length], [null, 7], "onaylanınca iptal edilir, deftere yazılmaz");
  t.esit(await oturumYazisi(), ozet(), "iptal edilen işlem oturuma katılmaz");

  // ─── Varsayılan boyut: tıklanan yer stop tarafında değilse ekrana göre ─────
  const ekran = await s.calistir(() => Math.abs(mumSerisi.coordinateToPrice(0) - mumSerisi.coordinateToPrice(document.querySelector("#grafik").clientHeight * 0.78)));
  a = await pozisyonAc("long", -40);
  c = await acik();
  t.dogru(yakin(c.n[2].p, a.giris - ekran * 0.08) && yakin(c.n[1].p, a.giris + 2 * ekran * 0.08), `tıklanan yer girişin üstündeyse stop ekran yüksekliğinin %8'i (${JSON.stringify(c.n)})`);
  await s.tus("Delete");

  // ─── Replay kapalıyken işlem açılmaz ───────────────────────────────────────
  await s.ogeyeTikla("#replay-bitir");
  await s.bekleKosul(() => !durum.replay, { ad: "Bitir" });
  await s.kare(3);
  t.esit(await oturumYazisi(), ["0 işlem", "—", "—"], "Bitir oturumu sıfırlar");
  await s.tus("l");
  t.dogru(await sonBildirim("İşlem yalnızca replay'de açılır"), "replay kapalıyken Long seçilince uyarı");
  await s.tikla(Math.round(g.x + g.w * 0.5), Math.round(g.y + g.h * 0.4));
  t.esit(await acik(), null, "replay kapalıyken işlem açılmaz");
  await s.tus("Escape");

  t.esit(s.hatalar, [], "sayfada hata yok");
};
