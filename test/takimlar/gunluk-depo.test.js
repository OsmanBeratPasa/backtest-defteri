"use strict";

// Günlüğün deposu (localStorage, gunluk.* anahtarları), resim deposu (IndexedDB) ve yedek: bozuk kayıt sayfayı
// çökertmez ve silinmez, daha yeni sürüm salt okunur açılır, Defter'in anahtarına dokunulmaz, JSON yedeği resimleriyle
// gidiş-dönüş aynı veriyi verir (değiştir ve birleştir), bozuk yedek dosyası anlaşılır bir hata verir.
const { GUNLUK, STRATEJILER, ornekVeri, ornekAyar, ornekResim, depoKur, hazir } = require("./gunluk-ornek");

module.exports = async (t) => {
  const s = await t.sayfa("gunluk.html", { genislik: 1366, yukseklik: 768 });
  await hazir(s);
  const oku = (a) => s.calistir((a) => localStorage.getItem(a), a);
  const metin = (sec) => s.calistir((sec) => document.querySelector(sec)?.textContent || "", sec);

  // ─── İlk açılış ────────────────────────────────────────────────────────────
  t.dogru((await metin("#gn-ana")).includes("Günlüğün ilk kaydı"), "boş depoda boş durum ekranı");
  t.esit(await oku(GUNLUK.veri), null, "açılış depoya bir şey yazmaz");
  t.dogru(await s.calistir(() => GN_ANAHTAR.veri.startsWith("gunluk.") && GN_ANAHTAR.ayar.startsWith("gunluk.") && GN_ANAHTAR.bozuk.startsWith("gunluk.")), "anahtarlar gunluk. ön ekli");

  // ─── Bozuk JSON ────────────────────────────────────────────────────────────
  const DEFTER = JSON.stringify({ stratejiler: STRATEJILER, islemler: [{ id: "d1", parite: "BTCUSDT" }] });
  await depoKur(s, { [GUNLUK.veri]: "{bozuk json", [GUNLUK.ayar]: "x{", [GUNLUK.defter]: DEFTER });
  t.dogru((await metin("#gn-ana")).includes("okunamadı"), "bozuk depo: uyarı satırı görünür");
  t.dogru((await metin("#gn-ana")).includes("Günlüğün ilk kaydı"), "bozuk depo: sayfa açılır (boş durum)");
  const bozuk1 = JSON.parse(await oku(GUNLUK.bozuk));
  t.esit([bozuk1.length, bozuk1[0].tur, bozuk1[0].kayit], [1, "ham", "{bozuk json"], "bozuk depo ham hâliyle gunluk.bozuk'a taşınır");
  t.esit(JSON.parse(await oku(GUNLUK.veri)).surum, 1, "yerine şema sürümlü boş depo yazılır");
  t.esit(await s.calistir(() => gnDepo.ayar.paraBirimi), "USD", "bozuk ayar varsayılana döner");

  // ─── Tek tek bozuk kayıtlar ────────────────────────────────────────────────
  const iyi = (id) => ({ id, olusturma: 1, guncelleme: 1, girisZamani: "2026-11-10T09:00", parite: "BTCUSDT", yon: "long", giris: 100, stop: 95, cikis: 105, cikisZamani: "2026-11-10T12:00", hatalar: [], resimler: [] });
  await depoKur(s, { [GUNLUK.veri]: { surum: 1, islemler: [iyi("a"), { id: "b", yon: "yukari" }, iyi("c")], gunNotlari: { "2026-11-10": { metin: "not" }, "çöp": 5 }, haftalar: {}, etiketler: [] } });
  t.esit(await s.calistir(() => gnDepo.veri.islemler.map((i) => i.id)), ["a", "c"], "geçerli kayıtlar açılır");
  t.dogru((await metin("#gn-ana")).includes("2 bozuk kayıt ayıklandı"), "ayıklanan kayıt sayısı söylenir");
  const bozuk2 = JSON.parse(await oku(GUNLUK.bozuk));
  t.esit(bozuk2.map((b) => b.tur), ["ham", "islem", "not"], "ayıklananlar öncekilerin arkasına eklenir (hiçbiri silinmez)");
  t.esit(bozuk2[1].kayit, { id: "b", yon: "yukari" }, "bozuk işlem olduğu gibi saklanır");
  t.esit(JSON.parse(await oku(GUNLUK.veri)).islemler.length, 2, "temizlenmiş depo yazılır");
  t.esit(await oku(GUNLUK.defter), DEFTER, "Defter'in anahtarına dokunulmaz");

  // ─── Daha yeni sürüm: salt okunur ──────────────────────────────────────────
  const YENI = JSON.stringify({ surum: 2, islemler: [iyi("y1")], gunNotlari: {}, haftalar: {}, etiketler: [], yeniAlan: { x: 1 } });
  await depoKur(s, { [GUNLUK.veri]: YENI });
  t.esit(await s.calistir(() => [gnDepo.salt, gnDepo.veri.islemler.length]), [true, 1], "yeni sürüm salt okunur açılır, kayıtlar görünür");
  t.esit(await s.calistir(() => gnDepo.notYaz("2026-11-10", "deneme")), false, "salt okunurda yazılmaz");
  t.esit(await oku(GUNLUK.veri), YENI, "yeni sürümün kaydı aynen kalır");

  // ─── Resim deposu (IndexedDB) ──────────────────────────────────────────────
  await depoKur(s, { [GUNLUK.veri]: null, [GUNLUK.bozuk]: null });
  const rid = await ornekResim(s, 2, 640, 360);
  const r = await s.calistir(async (id) => {
    const k = await gnResim.al(id);
    return { tur: k.tur, boyut: k.blob.size, en: k.en, boy: k.boy, kucuk: k.kucuk.slice(0, 15), sayi: await gnResim.sayi() };
  }, rid);
  t.esit([r.tur, r.en, r.boy, r.kucuk, r.sayi], ["image/png", 640, 360, "data:image/jpeg", 1], "resim blob olarak, küçük resmiyle saklanır");
  t.dogru(r.boyut > 1000, "resim içeriği yazıldı");
  t.esit(await s.calistir(() => localStorage.getItem("gunluk.veri")), null, "resim tarayıcı deposuna (localStorage) yazılmaz");
  t.dogru(await s.calistir(async () => { try { await gnResim.ekle(new Blob(["x"], { type: "text/plain" })); return false; } catch (e) { return /resim değil/.test(e.message); } }), "resim olmayan dosya reddedilir");
  t.dogru(await s.calistir(async () => { try { await gnResim.ekle(new Blob(["bozuk"], { type: "image/png" })); return false; } catch (e) { return /açılamadı/.test(e.message); } }), "açılamayan resim reddedilir");
  await s.calistir((id) => gnResim.sil(id), rid);
  t.esit(await s.calistir(() => gnResim.sayi()), 0, "resim silinir");

  // ─── Yedek gidiş-dönüş ─────────────────────────────────────────────────────
  await depoKur(s, { [GUNLUK.veri]: ornekVeri(), [GUNLUK.ayar]: ornekAyar(), [GUNLUK.defter]: DEFTER });
  const r1 = await ornekResim(s, 4), r2 = await ornekResim(s, 9, 500, 500);
  await s.calistir((r1, r2) => {
    const l = gnDepo.veri.islemler;
    gnDepo.islemKaydet({ ...l[0], resimler: [{ id: r1, an: "giris" }, { id: r2, an: "cikis" }] });
  }, r1, r2);
  const once = await s.calistir(async () => ({
    veri: JSON.stringify(gnDepo.veri),
    resimler: Object.fromEntries(await Promise.all((await gnResim.hepsi()).map(async (r) => [r.id, await gnBlobDataUrl(r.blob)]))),
  }));
  const yedek = await s.calistir(async () => JSON.stringify(await gnYedekHazirla()));
  const y = JSON.parse(yedek);
  t.esit([y.uygulama, y.surum, y.resimler.length, y.ayar.bakiye.funded], ["gunluk", 1, 2, 100000], "yedek: uygulama, sürüm, resimler (base64), bakiye");
  t.dogru(y.resimler.every((r) => r.veri.startsWith("data:image/png;base64,")), "resimler data: adresi olarak yedekte");

  // Her şeyi sil, yedekten "değiştir" ile geri yükle.
  await s.calistir(() => gnResim.temizle());
  await depoKur(s, { [GUNLUK.veri]: null, [GUNLUK.ayar]: null });
  t.esit(await s.calistir(() => [gnDepo.veri.islemler.length, gnDepo.ayar.bakiye.funded]), [0, null], "depo temizlendi");
  const ozet = await s.calistir(async (m) => (await gnYedekOku(new File([m], "y.json"))).ozet, yedek);
  t.esit([ozet.islem, ozet.not, ozet.hafta, ozet.resim, ozet.mevcutIslem], [24, 4, 1, 2, 0], "içe aktarma özeti (uygulamadan önce)");
  t.esit(await s.calistir(() => gnDepo.veri.islemler.length), 0, "özet çıkarmak depoyu değiştirmez");
  await s.calistir(async (m) => { const { cozum } = await gnYedekOku(new File([m], "y.json")); await gnYedekUygula(cozum, "degistir"); }, yedek);
  const sonra = await s.calistir(async () => ({
    veri: JSON.stringify(gnDepo.veri),
    resimler: Object.fromEntries(await Promise.all((await gnResim.hepsi()).map(async (r) => [r.id, await gnBlobDataUrl(r.blob)]))),
    bakiye: gnDepo.ayar.bakiye.funded,
  }));
  t.esit(sonra.veri, once.veri, "gidiş-dönüş: kayıtlar aynı");
  t.esit(sonra.resimler, once.resimler, "gidiş-dönüş: resimler bayt bayt aynı");
  t.esit(sonra.bakiye, 100000, "gidiş-dönüş: bakiye geri gelir");
  await s.yenile(); await hazir(s);
  t.esit(await s.calistir(() => JSON.stringify(gnDepo.veri)), once.veri, "yenilemeden sonra da aynı");

  // Birleştir: yerelde bir işlemi sonradan düzenle, bir işlem ve bir resim ekle; yedeği birleştir.
  const yerel = await s.calistir(async () => {
    const l = gnDepo.veri.islemler;
    const r = await gnResim.ekle(await new Promise((coz) => { const c = document.createElement("canvas"); c.width = c.height = 20; c.toBlob(coz, "image/png"); }));
    gnDepo.islemKaydet({ ...l[1], ders: "yerelde sonradan yazıldı" });
    gnDepo.islemKaydet({ ...l[2], id: "yeni-yerel", resimler: [{ id: r.id, an: "giris" }] });
    return { id1: l[1].id, rid: r.id };
  });
  await s.calistir(async (m) => { const { cozum } = await gnYedekOku(new File([m], "y.json")); await gnYedekUygula(cozum, "birlestir"); }, yedek);
  const bir = await s.calistir((id1) => ({ n: gnDepo.veri.islemler.length, ders: gnDepo.islemBul(id1).ders, yeni: !!gnDepo.islemBul("yeni-yerel") }), yerel.id1);
  t.esit(bir, { n: 25, ders: "yerelde sonradan yazıldı", yeni: true }, "birleştir: yerelde daha yeni olan kalır, yerelde eklenen kalır");
  t.esit(await s.calistir(() => gnResim.sayi()), 3, "birleştir: yerel resim kalır, yedektekiler tekrar yazılmaz");

  // Değiştir: yerelde eklenenler gider, resim deposu yedektekine eşitlenir.
  await s.calistir(async (m) => { const { cozum } = await gnYedekOku(new File([m], "y.json")); await gnYedekUygula(cozum, "degistir"); }, yedek);
  t.esit(await s.calistir(() => JSON.stringify(gnDepo.veri)), once.veri, "değiştir: yedekteki hâle döner");
  t.esit(await s.calistir(() => gnResim.sayi()), 2, "değiştir: yalnızca yedeğin resimleri kalır");
  t.esit(await oku(GUNLUK.defter), DEFTER, "yedek işlemleri Defter'in anahtarına dokunmaz");

  // Bozuk yedek dosyası: panelde anlaşılır hata, depo değişmez.
  for (const [ad, icerik, beklenen] of [["json değil", "merhaba", "JSON değil"], ["defter yedeği", DEFTER, "Defter'in yedeği"], ["başka dosya", '{"a":1}', "günlük yedeği değil"]]) {
    await s.calistir((icerik) => gnPanelAc("ice", { dosya: new File([icerik], "x.json") }), icerik);
    await s.bekleKosul(() => !!document.querySelector(".gn-panel .gn-hata-metni"), { ad: "yedek hatası" });
    t.dogru((await metin(".gn-panel .gn-hata-metni")).includes(beklenen), `bozuk yedek (${ad}) panelde açıklanır`);
  }
  t.esit(await s.calistir(() => JSON.stringify(gnDepo.veri)), once.veri, "bozuk yedek depoyu değiştirmez");

  // CSV: Defter'deki strateji adıyla.
  const csv = await s.calistir(() => gnCsv(gnDepo.veri.islemler, gnStratejiAdi));
  t.esit(csv.trim().split("\r\n").length, 25, "CSV: başlık + 24 işlem");
  t.dogru(csv.includes(";Wyckoff Spring;"), "CSV: strateji adı Defter'in listesinden");

  // Yedek alınca hatırlatma kalkar.
  t.dogru((await metin("#gn-ana")).includes("Henüz yedek almadın"), "hiç yedek alınmadıysa hatırlatma satırı");
  await s.calistir(() => { gnDepo.ayarYaz({ sonYedek: Date.now() - 9 * 86400000 }); gnAnaCiz(); });
  t.dogru((await metin("#gn-ana")).includes("Son yedek 9 gün önce"), "9 gün önceki yedek için hatırlatma satırı");
  await s.calistir(() => gnDepo.ayarYaz({ sonYedek: Date.now() }));
  await s.calistir(() => gnAnaCiz());
  t.esit(/yedek/i.test(await metin("#gn-ana .gn-ust-satir")), false, "yeni yedekten sonra hatırlatma yok");

  t.esit(s.diyaloglar, [], "tarayıcı onay kutusu açılmadı");
  t.esit(s.hatalar, [], "sayfada hata yok");
};
