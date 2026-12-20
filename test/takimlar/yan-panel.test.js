"use strict";

const { DEPO, PENCERE, depoOku, depoYaz, gorunur, hazirBekle, replayKonumu, nokta } = require("./_yardimci");

module.exports = async (t) => {
  const s = await t.sayfa("replay.html", PENCERE);
  await depoYaz(s, { [DEPO.konum]: replayKonumu() });
  await s.yenile();
  await hazirBekle(s);
  const acik = () => gorunur(s, "#sag");
  const genislik = async () => (await s.kutu("#sag")).w;
  const secili = () => s.calistir(() => document.querySelector('#sag-sekmeler [aria-selected="true"]').dataset.bolum);
  const noktalar = () => s.calistir(() => ["#sag-dugme", "#sag-sekme-olaylar"].map((sc) => !document.querySelector(sc + " .sag-nokta").hidden));
  const ctrlB = () => s.tus("b", { ctrl: true });
  t.esit(await acik(), false, "yeni kullanıcıda panel kapalı");
  t.esit(await s.calistir(() => !!document.querySelector("#simge-serit")), false, "sağ kenarda ayrı şerit yok");

  // Panel kapalıyken gerçek araç ve grafik tıklamalarıyla bir emir aç.
  const long = await s.kutu('#araclar [data-arac="long"]');
  if (long?.w) await s.ogeyeTikla('#araclar [data-arac="long"]');
  else await s.tus("l");
  t.esit(await acik(), false, "Long aracı paneli açmaz");
  const [i, kapanis] = await s.calistir(() => [durum.i, durum.mumlar[durum.i][4]]);
  const g = await s.kutu("#grafik");
  const p = await nokta(s, i, kapanis * 0.98);
  await s.tikla(g.ox, Math.min(g.y + g.h - 56, p.y));
  await s.kare(2);
  t.esit([await acik(), await gorunur(s, "#ozet-cip"), await noktalar()], [false, true, [true, true]],
    "bekleyen emir paneli açmaz, özet ve olay noktası görünür");

  await s.ogeyeTikla("#sag-dugme");
  t.esit([await secili(), await noktalar()], ["emir", [false, true]], "panel açıkken olay noktası sekmede kalır");
  await s.ogeyeTikla("#sag-sekme-emir");
  await s.tus("ArrowRight");
  t.esit([await secili(), await s.calistir(() => durum.i)], ["risk", i], "ok tuşu sekmeyi değiştirir ve replay'i ilerletmez");
  await s.ogeyeTikla('[data-rk="stop"]');
  await ctrlB();
  t.esit(await acik(), true, "yazı alanındayken Ctrl+B paneli kapatmaz");
  await s.ogeyeTikla("#sag-sekme-olaylar");
  t.esit([await noktalar(), await gorunur(s, "#emir"), await gorunur(s, "#risk"), await gorunur(s, "#olaylar")],
    [[false, false], false, false, true], "Olaylar okunur ve tek bölüm görünür");
  await s.calistir(() => olayEkle({ baslik: "Yeni olay" }));
  t.esit(await noktalar(), [false, false], "Olaylar açıkken gelen olay okunmuş sayılır");
  await s.ogeyeTikla("#sag-sekme-oturum");
  await s.ogeyeTikla("#sag-kapat");
  await s.tus("ArrowRight");
  await s.kare(2);
  t.esit([await acik(), await gorunur(s, "#ozet-cip")], [false, true], "işlem açılınca panel kapalı kalır");
  await ctrlB();
  for (const sekme of ["oturum", "risk", "olaylar", "emir"]) {
    await s.ogeyeTikla("#sag-sekme-" + sekme);
    t.esit([await gorunur(s, "#emir"), await gorunur(s, "#ozet-cip")],
      [sekme === "emir", sekme !== "emir"], "işlem özeti " + sekme + " sekmesinde Emir bölümünün görünürlüğünü izler");
  }
  await s.ogeyeTikla("#sag-sekme-oturum");

  let tutamac = await s.kutu("#sag-boyut");
  await s.surukle(tutamac.ox, tutamac.oy, tutamac.ox - 400, tutamac.oy);
  t.esit(await genislik(), 480, "sürükleme genişliği 480 pikselde sınırlar");
  tutamac = await s.kutu("#sag-boyut");
  await s.ogeyeTikla("#sag-boyut");
  await s.tus("ArrowRight");
  t.esit([await genislik(), (await depoOku(s, DEPO.ayar)).sagGenislik], [464, 464], "klavye genişliği değiştirir ve kaydeder");
  await s.yenile();
  await hazirBekle(s);
  t.esit([await secili(), await genislik()], ["oturum", 464], "sekme ve genişlik yenilemede korunur");
  tutamac = await s.kutu("#sag-boyut");
  await s.surukle(tutamac.ox, tutamac.oy, tutamac.ox + 236, tutamac.oy);
  t.esit(await genislik(), 240, "sürükleme genişliği 240 pikselde sınırlar");
  t.dogru(await s.calistir(() => { const sag = document.querySelector("#sag"); return sag.scrollWidth <= sag.clientWidth; }), "240 px genişlikte sağ panel taşmaz");
  tutamac = await s.kutu("#sag-boyut");
  await s.ciftTikla(tutamac.ox, tutamac.oy);
  t.esit(await genislik(), 280, "çift tık varsayılan genişliğe döner");

  await s.ogeyeTikla("#sag-kapat");
  t.esit(await acik(), false, "panelin kapat düğmesi çalışır");
  const fib = await s.kutu('#araclar [data-arac="fib"]');
  await s.ciftTikla(fib.ox, fib.oy);
  t.esit([await acik(), await gorunur(s, "#sag-panel .bl-pencere"), (await depoOku(s, DEPO.ayar)).sagSutun],
    [true, true, false], "Fibonacci ayarı paneli geçici açar");
  await s.tus("Escape");
  t.esit(await acik(), false, "ayar penceresi kapanınca panel eski durumuna döner");
  await s.ogeyeTikla("#gostergeler");
  const profil = '#gosterge-menu [data-gosterge="hacim-profili"]';
  await s.ogeyeTikla(profil + " .gp-ad");
  await s.ogeyeTikla(profil + " .gp-ayar");
  t.esit([await acik(), await gorunur(s, '#sag-panel [data-gosterge-ayar="hacim-profili"]')], [true, true],
    "Hacim profili ayarı aynı yuvada açılır");
  await s.tus("Escape");
  t.esit(await acik(), false, "hacim profili kapanınca panel kapanır");
  await ctrlB();
  t.esit([await acik(), await secili()], [true, "oturum"], "Ctrl+B paneli son sekmeyle açar");

  // Görünüm modülü bu testte henüz yüklü değilse üst çubukta aynı genişlikte bir düğme kullan.
  await s.calistir(() => {
    if (document.querySelector("#gorunum-dugme")) return;
    const dugme = document.createElement("button");
    dugme.id = "gorunum-dugme";
    dugme.className = "d kare";
    dugme.setAttribute("aria-label", "Görünüm");
    document.querySelector("#ust-araclar").append(dugme);
  });
  for (const [w, h] of [[1366, 768], [960, 768]]) {
    await s.boyut(w, h);
    for (const koyu of [true, false]) {
      await s.tema(koyu);
      t.esit(await s.calistir(() => {
        const sag = document.querySelector("#sag");
        const ustte = ["#ust-araclar", "#gorunum-dugme", ".yardim-dugme", "#sag-dugme"].every((secici) => {
          const r = document.querySelector(secici).getBoundingClientRect();
          return r.width > 0 && r.left >= 0 && r.right <= innerWidth;
        });
        return [document.documentElement.scrollWidth <= innerWidth, sag.scrollWidth <= sag.clientWidth, ustte];
      }), [true, true, true], `${w}×${h} ${koyu ? "koyu" : "açık"}: yerleşim taşmaz`);
    }
  }

  // Yerleşim değişirken boşalan yan seriye ana grafikten imleç gelirse LWC'ye konum gönderilmemeli.
  await s.boyut(1366, 768);
  await s.ogeyeTikla("#yerlesim-dugme");
  await s.ogeyeTikla('#yerlesim-menu [data-yg-duzen="ikili"]');
  await s.bekleKosul(() => ygDurum.bolmeler[0]?.mumSerisi.data().length > 0, { ad: "yan grafik verisi" });
  await s.calistir(() => {
    const bolme = ygDurum.bolmeler[0];
    ygSeriBosalt(bolme);
    ygImlecKoy(bolme.grafik, bolme.mumSerisi, ZD[bolme.zd], durum.mumlar[durum.i][0], durum.mumlar[durum.i][4]);
    ygBolmeSetData(bolme);
  });

  await depoYaz(s, { [DEPO.ayar]: { sagSutun: "true", sagSekme: "yok", sagGenislik: 1200, panelYan: "yukari" } });
  await s.yenile();
  await hazirBekle(s);
  t.esit([await acik(), await secili(), await s.calistir(() => $("#masa").classList.contains("panel-sol"))],
    [false, "emir", false], "bozuk tercihler yok sayılır");
  await ctrlB();
  t.esit(await genislik(), 280, "bozuk genişlik varsayılana döner");
  const sekmeSirasi = () => s.calistir(() => [...document.querySelectorAll("#sag-sekmeler [role=tab]")].map((b) => b.id));
  const sira = await sekmeSirasi();
  await s.ogeyeTikla("#panel-yan");
  t.dogru((await s.kutu("#sag")).x < (await s.kutu("#grafik")).x, "panel ana grafiğin soluna taşınır");
  t.esit(await sekmeSirasi(), sira, "panel tarafı sekme sırasını değiştirmez");
  await s.ogeyeTikla("#sag-boyut");
  await s.tus("ArrowRight");
  t.esit(await genislik(), 296, "sol panel sağa doğru genişler");
  await s.yenile();
  await hazirBekle(s);
  t.esit(await s.calistir(() => [ayar.panelYan, $("#sag").getAttribute("aria-label")]), ["sol", "Sol panel"],
    "panel tarafı ve etiketi yenilemede korunur");
  await s.ogeyeTikla("#panel-yan");
  t.dogru((await s.kutu("#sag")).x > (await s.kutu("#grafik")).x, "panel tekrar ana grafiğin sağına taşınır");
  t.esit(await s.calistir(() => [ayar.panelYan, $("#sag").getAttribute("aria-label")]), ["sag", "Sağ panel"],
    "sağa dönünce ayar ve etiket güncellenir");
  t.esit(s.hatalar, [], "sayfada hata yok");
};
