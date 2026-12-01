"use strict";

// Defter sayfası (index.html), tarayıcıda, fare ve klavyeyle: boş durum, eski depoyla açılış (depo değişmez),
// elle işlem ekleme ve düzenleme (eski formun doğrulaması), özet şeridi (bağımsız hesapla), süzgeç, sıralama,
// klavyeyle gezinme, ayrıntı paneli (not, strateji, sayfa içi silme onayı), çoklu seçim ve toplu işlem,
// stratejiler (ekle, yeniden adlandır, arşivle, sil), içe/dışa aktarma, CSV, okunamayan kayıtlar, salt okunur
// depo, replay'den gelen yazım (storage olayı), ısı tablosu süzgeci, 1366×768'de taşmama, tema.
const { DEPO, depoYaz, depoOku, bildirimler, gorunur, metin, rHesapla, rYaz } = require("./_yardimci");
const { ornekDefter } = require("./defter-ornek");

module.exports = async (t) => {
  const AYAR = "backtest-defter-ayar";
  const ac = async (depo, boyut) => {
    const s = await t.sayfa("index.html", boyut);
    await s.tema(true);
    if (depo) { await depoYaz(s, depo); await s.yenile(); }
    await s.kare(2);
    return s;
  };
  const ham = (s) => s.calistir((a) => localStorage.getItem(a), DEPO.defter);
  const satirlar = (s) => s.calistir(() => [...document.querySelectorAll(".df-t-satir")].map((r) => r.dataset.id));
  const ozet = (s, k) => metin(s, `[data-oz="${k}"] .df-oz-deger`);
  const panelTur = (s) => s.calistir(() => (document.querySelector("#panel").hidden ? null : document.querySelector("#panel").dataset.tur));
  const sonBildirim = async (s) => (await bildirimler(s)).at(-1) || "";
  // Panel kendi içinde kayar: tıklamadan önce öğe görünür yere getirilir (kullanıcı da kaydırır).
  const pTikla = async (s, sc) => { await s.calistir((x) => document.querySelector(x).scrollIntoView({ block: "center" }), sc); await s.kare(1); await s.ogeyeTikla(sc); };

  // ─── Sayfa yapısı ──────────────────────────────────────────────────────────
  let s = await ac();
  t.esit(await s.calistir(() => [!!document.querySelector('script[src*="tailwind"]'), !!document.querySelector('link[href*="daisyui"]'), !!document.querySelector('link[href="css/masa.css"]'), !!document.querySelector('link[href="css/defter.css"]')]),
    [false, false, true, true], "Tailwind ve DaisyUI yok; masa.css ve defter.css yüklü");
  t.esit(await s.calistir(() => [...document.querySelectorAll(".m-gezinme a")].map((a) => [a.textContent, a.getAttribute("href"), a.getAttribute("aria-current")])),
    [["Defter", "index.html", "page"], ["Replay", "replay.html", null], ["Günlük", "gunluk.html", null]], "gezinme çubuğu: Defter etkin, Replay, Günlük");
  t.esit(await s.calistir(() => document.documentElement.dataset.theme), "dark", "tema: sistem koyu → koyu");

  // ─── Boş durum ─────────────────────────────────────────────────────────────
  t.esit([await gorunur(s, "#bos-durum"), await gorunur(s, "#suzgec"), await gorunur(s, ".df-orta")], [true, false, false], "boş defter: açıklayıcı ekran, süzgeç ve tablo yok");
  t.esit(await s.calistir(() => document.querySelector('#bos-durum a[href="replay.html"]')?.textContent), "Replay'i aç", "boş durum Replay'e yönlendiriyor");
  t.esit(await s.calistir(() => Object.keys(localStorage)), [], "boş defter açılınca depoya hiçbir şey yazılmadı");
  // Boş durumdan strateji ve elle işlem.
  await s.ogeyeTikla('#bos-durum [data-eylem="yeni-strateji"]');
  t.esit(await panelTur(s), "strateji", "boş durumdan yeni strateji paneli");
  await s.ogeyeTikla('#panel input[name="ad"]');
  await s.yaz("Kırılım");
  await pTikla(s, '#panel [type="submit"]');
  t.esit(JSON.parse(await ham(s)).stratejiler.map((x) => [x.ad, x.kart, x.aciklama]), [["Kırılım", "", ""]], "strateji eklendi (eski biçim: id, ad, kart, aciklama)");
  await s.ogeyeTikla('#bos-durum [data-eylem="yeni-islem"]');
  t.esit(await panelTur(s), "form", "boş durumdan elle işlem formu");

  // ─── Elle işlem ekleme (eski formun alanları ve doğrulaması) ───────────────
  const alan = async (ad, deger) => { await s.calistir((a) => { const el = document.querySelector(`#panel [name="${a}"]`); el.focus(); el.select?.(); }, ad); await s.yaz(deger); };
  const sId = JSON.parse(await ham(s)).stratejiler[0].id;
  await s.calistir((v) => { const el = document.querySelector('#panel [name="strateji"]'); el.value = v; el.dispatchEvent(new Event("change", { bubbles: true })); }, sId);
  await alan("parite", "btcusdt");
  await s.calistir(() => { const el = document.querySelector('#panel [name="tarih"]'); el.value = "2024-01-05"; el.dispatchEvent(new Event("input", { bubbles: true })); });
  await s.ogeyeTikla('#panel .df-yonler .short span');
  await alan("giris", "67.250,5");
  await alan("stop", "66100");
  await alan("cikis", "69550");
  await pTikla(s, '#panel [type="submit"]');
  t.esit(await metin(s, "#panel [data-form-hata]"), "Short işlemde stop girişin üstünde olmalı.", "doğrulama: eski formun mesajı");
  t.esit(JSON.parse(await ham(s)).islemler.length, 0, "geçersiz form kaydedilmedi");
  await s.ogeyeTikla('#panel .df-yonler .long span');
  t.dogru((await metin(s, "#panel [data-onizleme]")).startsWith("1R1.150,5"), "önizleme: 1R");
  await alan("hedef", "69550");
  await alan("not", "Faz B kısaydı");
  await pTikla(s, '#panel [type="submit"]');
  let d = JSON.parse(await ham(s));
  const elle = d.islemler[0];
  t.esit({ ...elle, id: "-", olusturma: "-" }, { id: "-", olusturma: "-", stratejiId: sId, parite: "BTCUSDT", zd: "4h", tarih: "2024-01-05", yon: "long", giris: 67250.5, stop: 66100, hedef: 69550, cikis: 69550, link: "", not: "Faz B kısaydı" },
    "elle işlem eski biçimde yazıldı (isteğe bağlı alan yok)");
  t.dogru(typeof elle.id === "string" && elle.olusturma > 0, "kimlik ve oluşturma zamanı");
  t.esit(await sonBildirim(s), `İşlem kaydedildi · net ${rYaz(rHesapla(elle).net)}`, "kayıt bildirimi (eski metin)");
  t.esit(await s.calistir(() => ["strateji", "parite", "tarih", "giris", "stop", "cikis", "not"].map((a) => document.querySelector(`#panel [name="${a}"]`).value)),
    [sId, "BTCUSDT", "2024-01-05", "", "", "", ""], "art arda giriş: strateji, parite, tarih kalır; fiyatlar ve not temizlenir");
  t.esit([await gorunur(s, ".df-orta"), await satirlar(s)], [true, [elle.id]], "ilk işlemle boş durum kalkar, tabloda görünür");
  // İsteğe bağlı alanlar: neden, giriş saati, çıkış zamanı.
  await alan("giris", "100"); await alan("stop", "90"); await alan("cikis", "104");
  await s.calistir(() => {
    const y = (a, v) => { const el = document.querySelector(`#panel [name="${a}"]`); el.value = v; el.dispatchEvent(new Event("change", { bubbles: true })); };
    y("neden", "elle"); y("saat", "13:30"); y("cikisZ", "2024-01-06T09:15");
  });
  await pTikla(s, '#panel [type="submit"]');
  d = JSON.parse(await ham(s));
  t.esit([d.islemler[1].neden, d.islemler[1].girisT, d.islemler[1].cikisT], ["elle", Date.UTC(2024, 0, 5, 13, 30) / 1000, Date.UTC(2024, 0, 6, 9, 15) / 1000], "isteğe bağlı alanlar: neden, girisT, cikisT");
  await pTikla(s, "#panel [data-kapat]");
  t.esit(await panelTur(s), null, "panel kapanır");
  t.esit(await s.calistir(() => document.querySelector(`.df-t-satir .k-sure`)?.textContent), "19,8 sa", "süre sütunu (13:30 → ertesi gün 09:15)");
  await s.kapat();

  // ─── Eski depo: açılışta hiçbir şey değişmez ───────────────────────────────
  const ESKI = {
    stratejiler: [{ id: "s1", ad: "Kırılım", kart: "H3" }, { id: "s2", ad: "Geri çekilme" }],
    islemler: [
      { id: "eski1", olusturma: 1704000000000, stratejiId: "s1", parite: "BTCUSDT", zd: "4h", tarih: "2024-01-05", yon: "long", giris: 43800, stop: 43200, hedef: 45000, cikis: 45000, link: "", not: "Replay · hedef" },
      { id: "e0", parite: "ETHUSDT", tarih: "2023-05-04", yon: "short", giris: 3000, stop: 3060, cikis: 2880, not: "replay'den önceki sürüm" },
    ],
  };
  const eskiMetin = JSON.stringify(ESKI);
  s = await ac({ [DEPO.defter]: eskiMetin });
  t.esit(await ham(s), eskiMetin, "eski depo: açılışta defter kaydı bayt bayt aynı");
  t.esit(await s.calistir(() => Object.keys(localStorage).sort()), [DEPO.defter], "eski depo: başka anahtar yazılmadı");
  t.esit(await satirlar(s), ["eski1", "e0"], "iki eski kayıt, yeniden eskiye");
  t.esit(await s.calistir(() => [...document.querySelectorAll('.df-t-satir[data-id="e0"] > div')].map((c) => c.textContent)),
    ["", "04.05.2023", "ETHUSDT", "—", "Short", "—", "3.000", "3.060", "2.880", "Elle", "+2,00R", rYaz(rHesapla(ESKI.islemler[1]).net), "—", ""],
    "replay öncesi kayıt: zaman dilimi ve strateji yok, neden çıkıştan, R");
  t.esit(await ozet(s, "net"), rYaz(rHesapla(ESKI.islemler[0]).net + rHesapla(ESKI.islemler[1]).net), "özet: net R");
  t.dogru((await metin(s, '[data-oz="kazanma"]')).includes("az örnek"), "30 işlemin altında az örnek notu");
  // Notu değiştir: yalnızca o alan değişir, replay etiketi kalır.
  await s.ogeyeTikla('.df-t-satir[data-id="eski1"] .k-parite');
  t.esit([await panelTur(s), await metin(s, "#panel .df-p-net"), await s.calistir(() => document.querySelector("#panel [data-p-not]").value)], ["islem", rYaz(rHesapla(ESKI.islemler[0]).net), ""], "ayrıntı: net R, kullanıcı notu boş (replay etiketi ayrı)");
  t.dogru((await metin(s, "#panel .df-p-alanlar")).includes("Kapanış nedeniHedef replay notundan"), "ayrıntı: kapanış nedeni nottan");
  await s.ogeyeTikla("#panel [data-p-not]");
  await s.yaz("Hacim zayıftı");
  await s.ogeyeTikla("#panel .df-p-net");
  d = JSON.parse(await ham(s));
  t.esit(d, { ...ESKI, islemler: [{ ...ESKI.islemler[0], not: "Replay · hedef · Hacim zayıftı" }, ESKI.islemler[1]] }, "not düzenleme: yalnızca not alanı değişti, etiket korundu");
  t.esit(await metin(s, "#panel [data-not-durum]"), "Not kaydedildi.", "not kaydedildi yazısı");
  // Strateji değiştir.
  await s.calistir(() => { const el = document.querySelector("#panel [data-p-strateji]"); el.value = "s2"; el.dispatchEvent(new Event("change", { bubbles: true })); });
  t.esit(JSON.parse(await ham(s)).islemler[0].stratejiId, "s2", "ayrıntıdan strateji değişti");
  // Düzenle: eski formla aynı alanlar; replay etiketi korunur.
  await pTikla(s, "#panel [data-duzenle]");
  t.esit(await s.calistir(() => ["parite", "tarih", "giris", "stop", "hedef", "cikis", "not"].map((a) => document.querySelector(`#panel [name="${a}"]`).value)),
    ["BTCUSDT", "2024-01-05", "43800", "43200", "45000", "45000", "Hacim zayıftı"], "düzenleme formu kayıttan dolu");
  await alan("cikis", "44100");
  await pTikla(s, '#panel [type="submit"]');
  d = JSON.parse(await ham(s));
  t.esit(d.islemler[0], { ...ESKI.islemler[0], stratejiId: "s2", cikis: 44100, not: "Replay · hedef · Hacim zayıftı" }, "güncellenen kayıt: yalnızca değişen alanlar");
  t.esit([await panelTur(s), await sonBildirim(s)], ["islem", "İşlem güncellendi."], "güncelleyince ayrıntıya döner");
  t.esit(s.diyaloglar, [], "hiç confirm()/alert() yok");
  await s.kapat();

  // ─── Örnek defterle: özet, süzgeç, sıralama, klavye ────────────────────────
  const { defter, cizimler } = ornekDefter(120, 21);
  s = await ac({ [DEPO.defter]: defter, [DEPO.cizim]: cizimler }, { genislik: 1366, yukseklik: 768 });
  const hepsi = defter.islemler;
  const toplam = (l) => l.reduce((a, i) => a + rHesapla(i).net, 0);
  t.esit([await ozet(s, "islem"), await ozet(s, "net")], ["120", rYaz(toplam(hepsi))], "özet: bütün defter");
  t.esit((await satirlar(s)).length, 120, "120 satır");
  // Süzgeç: strateji + yön (çoklu seçim, sayılar).
  await s.ogeyeTikla('.df-sec[data-alan="strateji"][data-deger="s-spring"]');
  await s.ogeyeTikla('.df-sec[data-alan="yon"][data-deger="short"]');
  let beklenen = hepsi.filter((i) => i.stratejiId === "s-spring" && i.yon === "short");
  t.esit([await ozet(s, "islem"), await ozet(s, "net"), (await satirlar(s)).length], [String(beklenen.length), rYaz(toplam(beklenen)), beklenen.length], "süzgeç: strateji + Short");
  t.esit(await metin(s, "[data-etkin]"), "2 etkin", "etkin süzgeç sayısı");
  t.esit(await metin(s, '.df-sec[data-alan="yon"][data-deger="long"] .df-sec-sayi'), String(hepsi.filter((i) => i.stratejiId === "s-spring" && i.yon === "long").length), "yüzlü sayı: Long'u seçersem kalacak işlem");
  await s.ogeyeTikla('.df-sec[data-alan="strateji"][data-deger="yok"]');
  beklenen = hepsi.filter((i) => (i.stratejiId === "s-spring" || !i.stratejiId) && i.yon === "short");
  t.esit(await ozet(s, "islem"), String(beklenen.length), "süzgeç: strateji çoklu seçim (Spring + Stratejisiz)");
  await s.calistir(() => { const el = document.querySelector('[data-tarih="basla"]'); el.value = "2024-01-01"; el.dispatchEvent(new Event("change", { bubbles: true })); });
  beklenen = beklenen.filter((i) => i.tarih >= "2024-01-01");
  t.esit([await ozet(s, "islem"), await metin(s, "[data-etkin]")], [String(beklenen.length), "3 etkin"], "süzgeç: tarih aralığı");
  await s.ogeyeTikla("[data-temizle]");
  t.esit([await ozet(s, "islem"), await metin(s, "[data-etkin]")], ["120", ""], "Temizle bütün süzgeçleri kaldırır");
  // Sonuç ve neden süzgeci.
  await s.ogeyeTikla('.df-sec[data-alan="neden"][data-deger="hedef"]');
  // Neden: replay notundan, yoksa fiyattan (bağımsız eş).
  const nedenBul = (i) => { const m = /^Replay · (hedef|stop|elle)/.exec(i.not); return m ? m[1] : i.cikis === i.stop ? "stop" : i.hedef != null && i.cikis === i.hedef ? "hedef" : "elle"; };
  const hedefte = hepsi.filter((i) => nedenBul(i) === "hedef");
  t.esit([await ozet(s, "islem"), await ozet(s, "kazanma")], [String(hedefte.length), "%" + Math.round((hedefte.filter((i) => rHesapla(i).net > 0).length / hedefte.length) * 100)], "kapanış nedeni süzgeci: hedefte kapananlar");
  await s.ogeyeTikla("[data-temizle]");
  // Sıralama: Net R büyükten küçüğe, sonra tersi.
  await s.ogeyeTikla('[data-sirala="net"]');
  const netler = hepsi.map((i) => [i.id, rHesapla(i).net]);
  const enBuyuk = netler.reduce((a, x) => (x[1] > a[1] ? x : a)), enKucuk = netler.reduce((a, x) => (x[1] < a[1] ? x : a));
  const netOf = new Map(netler);
  t.esit(netOf.get((await satirlar(s))[0]), enBuyuk[1], "Net R'ye göre: en büyük üstte");
  await s.ogeyeTikla('[data-sirala="net"]');
  t.esit(netOf.get((await satirlar(s))[0]), enKucuk[1], "ikinci tık: en küçük üstte (eşitlerde herhangi biri)");
  t.esit(await s.calistir(() => document.querySelector('[data-sirala="net"]').parentElement.getAttribute("aria-sort")), "ascending", "aria-sort");
  await s.ogeyeTikla('[data-sirala="tarih"]');
  // Klavye: tabloya odak, ↓ ↓ ↓, Enter → ayrıntı; ↓ → panel izler; Boşluk işaretler; Esc kapatır.
  const sira = await satirlar(s);
  await s.calistir(() => document.querySelector("[data-tablo]").focus());
  for (let k = 0; k < 3; k++) await s.tus("ArrowDown");
  t.esit(await s.calistir(() => document.querySelector(".df-t-satir.imlec")?.dataset.id), sira[2], "↓ üç kez: üçüncü satır");
  await s.tus("Enter");
  t.esit([await panelTur(s), await s.calistir(() => df.panel.id)], ["islem", sira[2]], "Enter ayrıntıyı açar");
  await s.tus("ArrowDown");
  t.esit(await s.calistir(() => df.panel.id), sira[3], "panel açıkken ↓ paneli de taşır");
  await s.tus("End");
  t.esit(await s.calistir(() => df.panel.id), sira.at(-1), "End: son satır");
  await s.tus("Escape");
  t.esit(await panelTur(s), null, "Esc paneli kapatır");
  await s.tus("Home");
  await s.tus(" ");
  t.esit([await s.calistir(() => [...df.secim]), await panelTur(s)], [[sira[0]], "toplu"], "Boşluk işaretler, toplu panel açılır");
  await s.tus("Escape");

  // ─── Çoklu seçim, toplu strateji atama ve silme ────────────────────────────
  await s.ogeyeTikla("[data-birak]");
  await s.ogeyeTikla(`.df-t-satir[data-id="${sira[4]}"] .k-sec input`);
  const son = await s.kutu(`.df-t-satir[data-id="${sira[8]}"] .k-sec input`);
  await s.fare("mouseMoved", son.ox, son.oy);
  await s.fare("mousePressed", son.ox, son.oy, { button: "left", buttons: 1, clickCount: 1, modifiers: 8 });
  await s.fare("mouseReleased", son.ox, son.oy, { button: "left", buttons: 0, clickCount: 1, modifiers: 8 });
  const isaretli = sira.slice(4, 9);
  t.esit(await s.calistir(() => [...df.secim].sort()), [...isaretli].sort(), "Shift ile aralık: 5 işlem işaretli");
  t.esit(await metin(s, "#panel h2"), "5 işlem işaretli", "toplu panel");
  t.esit(await metin(s, "#panel .df-p-kisa dd"), rYaz(toplam(hepsi.filter((i) => isaretli.includes(i.id)))), "toplu panel: işaretlilerin net R'si");
  await s.calistir(() => { const el = document.querySelector("#panel [data-toplu-strateji]"); el.value = "s-vwap"; });
  await pTikla(s, "#panel [data-toplu-ata]");
  d = JSON.parse(await ham(s));
  t.esit(d.islemler.filter((i) => isaretli.includes(i.id)).map((i) => i.stratejiId), Array(5).fill("s-vwap"), "toplu strateji atama");
  t.esit(d.islemler.filter((i) => !isaretli.includes(i.id)), hepsi.filter((i) => !isaretli.includes(i.id)), "öbür işlemler değişmedi");
  await pTikla(s, "#panel [data-toplu-sil]");
  t.dogru((await metin(s, "#panel .df-onay")).includes("5 işlem defterden silinsin mi?"), "toplu silme sayfa içinde onay ister");
  t.esit(JSON.parse(await ham(s)).islemler.length, 120, "onaydan önce silinmedi");
  await pTikla(s, "#panel [data-toplu-sil-onay]");
  t.esit([JSON.parse(await ham(s)).islemler.length, await panelTur(s), (await satirlar(s)).length], [115, null, 115], "toplu silme: 5 işlem gitti, panel kapandı");
  // Tek işlem silme: sayfa içi onay, sonraki işlem gösterilir.
  const sira2 = await satirlar(s);
  await s.ogeyeTikla(`.df-t-satir[data-id="${sira2[0]}"] .k-parite`);
  await pTikla(s, "#panel [data-sil]");
  t.esit(await gorunur(s, "#panel .df-onay"), true, "silme onayı panelde");
  await pTikla(s, "#panel [data-vazgec]");
  t.esit([await gorunur(s, "#panel .df-onay"), JSON.parse(await ham(s)).islemler.length], [false, 115], "Vazgeç: silinmedi");
  await pTikla(s, "#panel [data-sil]");
  await pTikla(s, "#panel [data-sil-onay]");
  t.esit([JSON.parse(await ham(s)).islemler.some((i) => i.id === sira2[0]), await s.calistir(() => df.panel?.id), await sonBildirim(s)], [false, sira2[1], "İşlem silindi."], "silinince sonraki işlem gösterilir");
  t.esit(s.diyaloglar, [], "hiç confirm() yok");
  await s.tus("Escape");

  // ─── Stratejiler ───────────────────────────────────────────────────────────
  await s.ogeyeTikla('[data-sekme="stratejiler"]');
  const sSatir = () => s.calistir(() => [...document.querySelectorAll("[data-strateji]")].map((r) => [r.dataset.strateji, r.querySelector("td").textContent.trim()]));
  const kalan = JSON.parse(await ham(s)).islemler;
  t.esit((await sSatir()).find((x) => x[0] === "s-spring")[1].split(" ")[0], String(kalan.filter((i) => i.stratejiId === "s-spring").length), "karşılaştırma: Spring işlem sayısı");
  t.dogru(!(await sSatir()).some((x) => x[0] === "s-eski"), "arşivdeki strateji gizli");
  await s.ogeyeTikla("[data-arsiv]");
  t.dogru((await sSatir()).some((x) => x[0] === "s-eski"), "Arşivdekileri göster");
  await s.ogeyeTikla('[data-strateji="s-kirilim"]');
  t.esit(await panelTur(s), "strateji", "satıra tık strateji panelini açar");
  await s.calistir(() => { const el = document.querySelector('#panel [name="ad"]'); el.focus(); el.select(); });
  await s.yaz("vwap DÖNÜŞÜ");
  await pTikla(s, '#panel [type="submit"]');
  t.esit(await metin(s, "#panel [data-form-hata]"), "Bu adda bir strateji zaten var.", "ad büyük/küçük harf ayrımsız tek");
  await s.calistir(() => { const el = document.querySelector('#panel [name="ad"]'); el.focus(); el.select(); });
  await s.yaz("Kırılım + geri test");
  await pTikla(s, '#panel [name="kural"]');
  await s.yaz("Giriş: geri testte.");
  await pTikla(s, '#panel [type="submit"]');
  let st = JSON.parse(await ham(s)).stratejiler.find((x) => x.id === "s-kirilim");
  t.esit([st.ad, st.kart, st.kural], ["Kırılım + geri test", "H-007", "Giriş: geri testte."], "yeniden adlandırma ve kurallar alanı");
  await pTikla(s, "#panel [data-strateji-arsiv]");
  st = JSON.parse(await ham(s)).stratejiler.find((x) => x.id === "s-kirilim");
  t.esit(st.arsiv, true, "arşivlendi (arsiv: true)");
  t.esit(await s.calistir(() => !!document.querySelector('#suzgec [data-arsiv-liste] [data-deger="s-kirilim"]')), true, "süzgeçte arşiv bölümüne geçti");
  await pTikla(s, "#panel [data-strateji-arsiv]");
  t.esit("arsiv" in JSON.parse(await ham(s)).stratejiler.find((x) => x.id === "s-kirilim"), false, "arşivden çıkınca alan kalkar");
  await pTikla(s, "#panel [data-strateji-sil]");
  t.dogru((await metin(s, "#panel .df-onay")).includes("bağlı"), "bağlı işlemi olan strateji silinmez (eski kural)");
  t.dogru(JSON.parse(await ham(s)).stratejiler.some((x) => x.id === "s-kirilim"), "strateji yerinde");
  await pTikla(s, "#panel [data-kapat]");
  await s.ogeyeTikla("[data-yeni-strateji]");
  await s.ogeyeTikla('#panel [name="ad"]');
  await s.yaz("Silinecek");
  await pTikla(s, '#panel [type="submit"]');
  await pTikla(s, "#panel [data-strateji-sil]");
  await pTikla(s, "#panel [data-strateji-sil-onay]");
  t.esit([JSON.parse(await ham(s)).stratejiler.some((x) => x.ad === "Silinecek"), await panelTur(s)], [false, null], "boş strateji sayfa içi onayla silinir");

  // ─── Çözümleme: ısı tablosu süzgeç kurar, ikinci tık kaldırır ──────────────
  await s.ogeyeTikla('[data-sekme="cozumleme"]');
  t.esit(await s.calistir(() => ["egri", "histogram", "yon", "gun", "saat", "sure"].map((a) => { const c = document.querySelector(`[data-c="${a}"]`); return !!c && c.width > 0; })), [true, true, true, true, true, true], "altı tuval çizildi");
  await pTikla(s, '[data-isi-p="BTCUSDT"][data-isi-z="4h"]');
  const btc4 = kalan.filter((i) => i.parite === "BTCUSDT" && i.zd === "4h");
  t.esit([await ozet(s, "islem"), await ozet(s, "net")], [String(btc4.length), rYaz(toplam(btc4))], "ısı tablosu hücresi: parite + zaman dilimi süzgeci");
  await pTikla(s, '[data-isi-p="BTCUSDT"][data-isi-z="4h"]');
  t.esit(await ozet(s, "islem"), String(kalan.length), "aynı hücreye ikinci tık süzgeci kaldırır");
  // Eğriye tık o işlemi açar.
  await s.calistir(() => { document.querySelector("#bolum-cozumleme").scrollTop = 0; });
  const e = await s.kutu('[data-c="egri"]');
  await s.tikla(e.x + e.w - 14, e.oy);
  t.esit(await panelTur(s), "islem", "sermaye eğrisine tık işlemi açar");

  // ─── 1366×768: taşma yok (panel açık, üç sekme) ────────────────────────────
  for (const sekme of ["islemler", "stratejiler", "cozumleme"]) {
    await s.ogeyeTikla(`[data-sekme="${sekme}"]`);
    await s.kare(2);
    const o = await s.calistir(() => ({ sayfa: document.documentElement.scrollWidth <= innerWidth && document.documentElement.scrollHeight <= innerHeight,
      tablo: [...document.querySelectorAll(".df-tablo, .df-s-kap, .df-cozumleme")].filter((x) => x.offsetParent).every((x) => x.scrollWidth <= x.clientWidth + 1),
      panel: document.querySelector("#panel").scrollWidth <= document.querySelector("#panel").clientWidth + 1 }));
    t.esit(o, { sayfa: true, tablo: true, panel: true }, `1366×768, panel açık, ${sekme}: yatay taşma yok`);
  }

  // ─── Dışa aktarma (JSON + CSV) ve yedek hatırlatması ───────────────────────
  t.dogru((await metin(s, '[data-uyari="yedek"]'))?.includes("henüz yedek alınmadı"), "yedek hatırlatması (hiç yedek yok)");
  await s.calistir(() => { window.__indirilen = []; HTMLAnchorElement.prototype.click = function () { window.__indirilen.push({ ad: this.download, href: this.href }); }; });
  await s.ogeyeTikla("#disa-aktar");
  const indir = await s.calistir(async () => { const x = window.__indirilen.at(-1); return { ad: x.ad, metin: await (await fetch(x.href)).text() }; });
  const yedek = JSON.parse(indir.metin), depoSimdi = JSON.parse(await ham(s));
  t.dogru(/^backtest-defteri-\d{4}-\d{2}-\d{2}\.json$/.test(indir.ad), "yedek dosya adı (eski biçim)");
  t.esit([yedek.surum, yedek.stratejiler, yedek.islemler], [1, depoSimdi.stratejiler, depoSimdi.islemler], "yedek depodakinin aynısı");
  t.esit([await gorunur(s, '[data-uyari="yedek"]'), typeof (await depoOku(s, AYAR)).sonYedek], [false, "number"], "yedekten sonra hatırlatma kalkar, zaman yazılır");
  await s.calistir(() => localStorage.setItem("backtest-defter-ayar", JSON.stringify({ sonYedek: Date.now() - 8 * 86400000 })));
  await s.yenile(); await s.kare(2);
  await s.calistir(() => { window.__indirilen = []; HTMLAnchorElement.prototype.click = function () { window.__indirilen.push({ ad: this.download, href: this.href }); }; });
  t.dogru((await metin(s, '[data-uyari="yedek"]'))?.includes("Son yedek 8 gün önce"), "8 gün sonra sakin hatırlatma");
  await s.ogeyeTikla('.df-sec[data-alan="parite"][data-deger="SOLUSDT"]');
  await s.ogeyeTikla('[data-sekme="islemler"]');
  await s.ogeyeTikla("[data-csv]");
  const csv = await s.calistir(async () => { const x = window.__indirilen.at(-1); return { ad: x.ad, metin: await (await fetch(x.href)).text() }; });
  const solSay = depoSimdi.islemler.filter((i) => i.parite === "SOLUSDT").length;
  t.esit([/\.csv$/.test(csv.ad), csv.metin.trim().split("\r\n").length - 1], [true, solSay], "CSV: yalnızca süzülmüş işlemler");
  await s.ogeyeTikla("[data-temizle]");

  // ─── İçe aktarma: önce özet, birleştir / değiştir ──────────────────────────
  const dosyaVer = (icerik, ad = "yedek.json") => s.calistir((m, a) => {
    const g = document.querySelector("#ice-aktar"), dt = new DataTransfer();
    dt.items.add(new File([m], a, { type: "application/json" }));
    g.files = dt.files;
    g.dispatchEvent(new Event("change", { bubbles: true }));
  }, icerik, ad);
  const yeni = ornekDefter(10, 99).defter;
  const dosya = { surum: 1, stratejiler: [...depoSimdi.stratejiler, { id: "yeni-s", ad: "Yeni kurulum" }], islemler: [...depoSimdi.islemler.slice(0, 20), ...yeni.islemler, { id: "bozuk", tarih: "x" }] };
  await dosyaVer(JSON.stringify(dosya));
  await s.bekleKosul(() => df.panel?.tur === "aktar", { ad: "içe aktarma paneli" });
  let ozetMetin = await metin(s, "#panel .df-aktar-ozet");
  t.dogru(ozetMetin.includes("10 yeni işlem eklenir") && ozetMetin.includes("20 işlem atlanır") && ozetMetin.includes("1 yeni strateji"), `birleştir özeti (${ozetMetin})`);
  t.dogru((await metin(s, "#panel .df-uyari-ic")).startsWith("1 kayıt geçersiz"), "geçersiz kayıt bildirilir");
  t.esit(JSON.parse(await ham(s)).islemler.length, depoSimdi.islemler.length, "onaydan önce hiçbir şey yazılmadı");
  await pTikla(s, "#panel [data-aktar-onay]");
  d = JSON.parse(await ham(s));
  t.esit([d.islemler.length, d.islemler.slice(0, depoSimdi.islemler.length), d.stratejiler.length], [depoSimdi.islemler.length + 10, depoSimdi.islemler, depoSimdi.stratejiler.length + 1], "birleştir: 10 işlem ve 1 strateji eklendi, mevcutlar aynen");
  await dosyaVer(JSON.stringify(dosya));
  await s.bekleKosul(() => df.panel?.tur === "aktar", { ad: "içe aktarma paneli" });
  await pTikla(s, '#panel [name="kip"][value="degistir"] + span');
  ozetMetin = await metin(s, "#panel .df-aktar-ozet");
  t.dogru(ozetMetin.includes(`Şu anki ${d.islemler.length} işlem`) && ozetMetin.includes("30 işlem"), `değiştir özeti (${ozetMetin})`);
  await pTikla(s, "#panel [data-aktar-onay]");
  d = JSON.parse(await ham(s));
  t.esit([d.islemler.map((i) => i.id), d.stratejiler.length], [[...depoSimdi.islemler.slice(0, 20), ...yeni.islemler].map((i) => i.id), dosya.stratejiler.length], "değiştir: defter dosyadakiyle değişti (geçersiz kayıt alınmadı)");
  await dosyaVer("<html>yedek değil</html>", "x.json");
  await s.kare(2);
  t.dogru((await sonBildirim(s)).startsWith("Dosya okunamadı"), "yedek olmayan dosya reddedilir");
  t.esit(s.diyaloglar, [], "içe aktarmada confirm() yok");

  // ─── Replay yazınca (storage olayı) tablo yenilenir ────────────────────────
  const s2 = await t.sayfa("index.html");
  const once = (await satirlar(s)).length;
  await s2.calistir((a) => {
    const v = JSON.parse(localStorage.getItem(a));
    v.islemler.push({ id: "replaydan", olusturma: Date.now(), stratejiId: "", parite: "BTCUSDT", zd: "1h", tarih: "2030-01-01", yon: "long", giris: 100, stop: 95, hedef: 110, cikis: 110, link: "", not: "Replay · hedef" });
    localStorage.setItem(a, JSON.stringify(v));
  }, DEPO.defter);
  await s.bekleKosul((n) => document.querySelectorAll(".df-t-satir").length === n + 1, { ad: "storage olayı" }, once);
  t.esit((await satirlar(s))[0], "replaydan", "başka sekmenin yazdığı işlem tabloda en üstte");
  await s2.kapat();

  // Tema: açık.
  await s.tema(false);
  await s.kare(2);
  t.esit(await s.calistir(() => [document.documentElement.dataset.theme, getComputedStyle(document.body).backgroundColor]), ["light", await s.calistir(() => { const e = document.createElement("i"); e.style.color = "var(--m-zemin)"; document.body.append(e); const r = getComputedStyle(e).color; e.remove(); return r; })], "açık tema: masa.css açık zemin");
  t.esit(s.hatalar, [], "sayfada hata yok");
  await s.kapat();

  // ─── Okunamayan kayıtlar: sayılır, bildirilir, depoda kalır ────────────────
  const KARISIK = { stratejiler: [], islemler: [{ id: "k1", parite: "BTCUSDT", tarih: "2024-02-01", yon: "long", giris: 100, stop: 90, cikis: 120, not: "" }, null, { id: "k2", tarih: "bozuk" }, { id: "k3", parite: "BTCUSDT", tarih: "2024-02-02", yon: "short", giris: 100, stop: 110, cikis: 95, not: "" }] };
  s = await ac({ [DEPO.defter]: KARISIK });
  t.esit(await satirlar(s), ["k3", "k1"], "geçerli iki kayıt gösterilir");
  t.dogru((await metin(s, "#uyarilar")).includes("2 kayıt okunamadı (kayıt nesne değil, tarih geçersiz)"), "okunamayan kayıt sayısı ve sebebi bildirilir");
  await s.ogeyeTikla('[data-eylem="bozuk-goster"]');
  t.esit(await s.calistir(() => document.querySelectorAll(".df-bozuk-liste li").length), 2, "ayrıntı panelinde liste");
  await s.ogeyeTikla('.df-t-satir[data-id="k1"] .k-parite');
  await pTikla(s, "#panel [data-sil]");
  await pTikla(s, "#panel [data-sil-onay]");
  t.esit(JSON.parse(await ham(s)).islemler, [null, KARISIK.islemler[2], KARISIK.islemler[3]], "silme yalnızca o kaydı aldı; okunamayan kayıtlar yerinde");
  t.esit(s.hatalar, [], "bozuk kayıtlar hata üretmedi");
  await s.kapat();

  // ─── Okunamayan depo: salt okunur, hiçbir şey yazılmaz ─────────────────────
  s = await ac({ [DEPO.defter]: "<html>" });
  t.dogru((await metin(s, "#uyarilar")).includes("Sayfa salt okunur"), "bozuk JSON: salt okunur uyarısı");
  t.esit([await gorunur(s, "#bos-durum"), await gorunur(s, ".df-orta")], [false, true], "salt okunur kipte boş durum gösterilmez");
  await s.ogeyeTikla("#islem-ekle");
  await alanS(s, "parite", "BTCUSDT");
  await s.calistir(() => { const el = document.querySelector('#panel [name="tarih"]'); el.value = "2024-01-05"; });
  await alanS(s, "giris", "100"); await alanS(s, "stop", "90"); await alanS(s, "cikis", "110");
  await pTikla(s, '#panel [type="submit"]');
  t.esit([await ham(s), (await sonBildirim(s)).includes("salt okunur")], ["<html>", true], "salt okunur: kayıt yazılmadı, depo aynen");
  t.esit(s.hatalar, [], "bozuk depo hata üretmedi");
  await s.kapat();
};

async function alanS(s, ad, deger) {
  await s.calistir((a) => { const el = document.querySelector(`#panel [name="${a}"]`); el.focus(); el.select?.(); }, ad);
  await s.yaz(deger);
}
module.exports.zamanAsimi = 240000;
