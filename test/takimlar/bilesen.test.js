"use strict";

// Bileşenler (js/bilesen/): renk seçici, küçük kontroller, pencere, şablon menüsü. Deneme sayfasında
// (test/sayfalar/bilesen.html) gerçek fare ve klavyeyle sınanır; bütün akışlar açık ve koyu temada koşar.
// Ekran görüntüleri test/cikti/bilesen-*.png (görünüşe gözle bakmak için).
module.exports = async (t) => {
  const s = await t.sayfa("test/sayfalar/bilesen.html");

  // ─── Yardımcılar ───────────────────────────────────────────────────────────
  const say = (secici) => s.calistir((q) => document.querySelectorAll(q).length, secici);
  const son = (ad) => s.calistir((a) => deneme.son[a] ?? null, ad);
  const cagriSayisi = (ad) => s.calistir((a) => deneme.gunluk.filter((g) => g[0] === a).length, ad);
  const odakla = (secici) => s.calistir((q) => document.querySelector(q).focus(), secici);
  const odak = () => s.calistir(() => { const e = document.activeElement; return e.id || e.className || e.tagName; });
  const ozellik = (secici, ad) => s.calistir((q, a) => { const e = document.querySelector(q); return e ? e[a] ?? e.getAttribute(a) : null; }, secici, ad);
  const sinifVar = (secici, sinif) => s.calistir((q, c) => !!document.querySelector(q)?.classList.contains(c), secici, sinif);
  const sizan = () => s.calistir(() => deneme.sizan.slice());
  const sizanSifirla = () => s.calistir(() => { deneme.sizan.length = 0; });
  const ekran = () => s.calistir(() => ({ w: document.documentElement.clientWidth, h: document.documentElement.clientHeight }));
  const otur = () => s.bekle(160);                  // açılış geçişi (≤ 120 ms) bitsin: ölçülen yer son yeri olsun
  const goruntu = async (dosya) => { await otur(); await s.ekranGoruntusu(dosya); };
  // Odaktaki kutunun yazısını siler (End + n kez Backspace: gerçek tuşlar).
  const sil = async (n) => { await s.tus("End"); for (let k = 0; k < n; k++) await s.tus("Backspace"); };
  // Yazısı `yazi` ile başlayan öğeye tıklar.
  const yaziyaTikla = async (secici, yazi) => {
    const k = await s.calistir((q, y) => {
      const el = [...document.querySelectorAll(q)].find((e) => e.textContent.trim().startsWith(y));
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    }, secici, yazi);
    if (!k) throw new Error(`Öğe yok: ${secici} "${yazi}"`);
    await s.tikla(k.x, k.y);
  };
  const icinde = (k, e) => k.x >= -0.5 && k.y >= -0.5 && k.x + k.w <= e.w + 0.5 && k.y + k.h <= e.h + 0.5;
  // Açık pencerenin ve açılır kutunun dışında kalan bir nokta (perdenin üstü).
  const disNokta = async () => {
    const p = await s.kutu(".bl-pencere"), e = await ekran();
    return p.x > 30 ? { x: 10, y: e.h / 2 } : { x: e.w - 10, y: e.h / 2 };
  };

  async function hazirla() {
    await s.bekleKosul(() => typeof deneme !== "undefined" && typeof renkSecici !== "undefined", { ad: "deneme sayfası hazır" });
    // Tarayıcının kendi renk seçicisi penceresiz tarayıcıda açılamaz; açılma isteği sayılır.
    await s.calistir(() => {
      window.yerliAcildi = 0;
      HTMLInputElement.prototype.showPicker = function () { if (this.type === "color") window.yerliAcildi++; };
    });
  }

  // ─── Renk seçici ───────────────────────────────────────────────────────────
  async function renkAkisi(tema) {
    const e = await ekran();
    const oncekiSon = await s.calistir(() => renkSecici.sonRenkler());

    await s.ogeyeTikla("#renk-ac-saydam");
    await otur();
    t.esit(await say(".bl-acilir .bl-renk"), 1, `${tema}: renk seçici açılır`);
    t.esit(await say(".bl-renk-palet .bl-renk-kare"), 80, `${tema}: palette 80 renk`);
    t.esit(await s.calistir(() => new Set([...document.querySelectorAll(".bl-renk-palet .bl-renk-kare")].map((k) => k.dataset.renk)).size), 80, `${tema}: paletteki renkler birbirinden farklı`);
    t.dogru(await s.calistir(() => !!document.querySelector(".bl-acilir[data-kisayol-kapali]")), `${tema}: açılır kutu kısayol işaretini taşır`);
    t.dogru(await sinifVar('.bl-renk-palet [data-renk="#2962ff"]', "bl-secili"), `${tema}: açılışta geçerli renk seçili görünür`);
    t.dogru(icinde(await s.kutu(".bl-acilir"), e), `${tema}: renk seçici ekranın içinde`);

    // Paletten tıkla
    await s.ogeyeTikla('.bl-renk-palet [data-renk="#ff9800"]');
    t.esit(await son("renk"), ["#ff9800", 0.12], `${tema}: paletten tıklanan renk hex olarak gelir, saydamlık aynı kalır`);
    t.dogru(await sinifVar('.bl-renk-palet [data-renk="#ff9800"]', "bl-secili"), `${tema}: tıklanan kare seçili görünür`);
    t.esit(await ozellik(".bl-renk-hex", "value"), "#ff9800", `${tema}: hex kutusu seçilen rengi gösterir`);
    t.esit(await say(".bl-acilir"), 1, `${tema}: renk seçilince kutu açık kalır`);

    // Hex kutusu: ilk tıkta bütün yazı seçilir, yazılan onun yerine geçer
    await s.ogeyeTikla(".bl-renk-hex");
    await s.yaz("#089981");
    t.esit(await son("renk"), ["#089981", 0.12], `${tema}: hex kutusuna yazılan renk uygulanır`);
    let once = await cagriSayisi("renk");
    await sil(7);
    await s.yaz("zzz");
    t.dogru(await sinifVar(".bl-renk-hex", "bl-hatali"), `${tema}: geçersiz hex kırmızı kenar`);
    t.esit(await cagriSayisi("renk"), once, `${tema}: geçersiz hex geri çağırmaz`);
    await s.tus("Enter");
    t.esit([await ozellik(".bl-renk-hex", "value"), await sinifVar(".bl-renk-hex", "bl-hatali")], ["#089981", false], `${tema}: Enter'da geçersiz yazı son renge döner`);
    await sil(7);
    await s.yaz("abc");
    t.esit(await cagriSayisi("renk"), once, `${tema}: üç haneli kısa yazım yazılırken uygulanmaz`);
    await s.tus("Enter");
    t.esit(await son("renk"), ["#aabbcc", 0.12], `${tema}: kısa yazım Enter'da kabul edilir`);
    await sil(7);
    await s.yaz("089981");
    t.esit(await son("renk"), ["#089981", 0.12], `${tema}: # olmadan altı hane de olur`);

    // Tarayıcının renk seçicisi (+)
    await s.ogeyeTikla(".bl-renk-arti .bl-ikon-dugme");
    t.esit(await s.calistir(() => window.yerliAcildi), 1, `${tema}: + tarayıcının renk seçicisini açar`);
    await s.calistir(() => {
      const y = document.querySelector(".bl-renk-yerli");
      y.value = "#123456";
      y.dispatchEvent(new Event("input", { bubbles: true }));
    });
    t.esit(await son("renk"), ["#123456", 0.12], `${tema}: tarayıcının seçicisindeki renk anında gelir`);
    await s.ogeyeTikla(".bl-renk-hex");
    await s.yaz("#089981");

    // Saydamlık kaydırıcısı: sürükle
    const kay = await s.kutu(".bl-renk-saydam-kaydirici");
    const kx = (oran) => kay.x + 8 + (kay.w - 16) * oran;        // tutamağın ortası (tutamak 16 px)
    once = await cagriSayisi("renk");
    await s.surukle(kx(0.12), kay.oy, kx(0.8), kay.oy);
    let saydam = (await son("renk"))[1];
    t.yakin(saydam, 0.8, 0.03, `${tema}: saydamlık kaydırıcısı sürüklenir`);
    t.dogru((await cagriSayisi("renk")) - once >= 3, `${tema}: sürüklerken de geri bildirilir`);
    t.esit(await ozellik(".bl-renk-saydam .bl-sayi-girdi", "value"), String(Math.round(saydam * 100)), `${tema}: yüzde kutusu kaydırıcıyı izler`);
    // Klavyeyle
    await odakla(".bl-renk-saydam-kaydirici");
    await s.tus("ArrowRight");
    t.yakin((await son("renk"))[1], saydam + 0.01, 1e-9, `${tema}: kaydırıcı → ile bir adım artar`);
    // Yüzde kutusu ve Türkçe % biçimi (% kutunun solunda)
    t.dogru(await s.calistir(() => {
      const y = document.querySelector(".bl-renk-yuzde");
      const k = document.querySelector(".bl-renk-saydam .bl-sayi");
      return !!y && !!k && y.textContent === "%" && !!(y.compareDocumentPosition(k) & Node.DOCUMENT_POSITION_FOLLOWING);
    }), `${tema}: opaklık % işareti sayı kutusunun solunda (Türkçe biçim)`);
    await s.ogeyeTikla(".bl-renk-saydam .bl-sayi-girdi");
    await sil(3);
    await s.yaz("40");
    t.esit(await son("renk"), ["#089981", 0.4], `${tema}: yüzde kutusuna yazılan saydamlık uygulanır`);
    t.esit([await ozellik(".bl-renk-saydam-kaydirici", "value"), await ozellik(".bl-renk-saydam-kaydirici", "aria-valuetext")], ["40", "%40"],
      `${tema}: kaydırıcı yüzde kutusunu izler ve aria-valuetext %40`);

    // RGB kutuları: HEX -> RGB ve RGB -> HEX senkronizasyonu, aralık dışı doğrulama
    t.esit(await s.calistir(() => ["r", "g", "b"].map((k) => document.querySelector(`.bl-renk-rgb-girdi[data-rgb="${k}"]`).value)),
      ["8", "153", "129"], `${tema}: RGB kutuları geçerli HEX'in kanallarını gösterir`);
    await s.ogeyeTikla('.bl-renk-rgb-girdi[data-rgb="r"]');
    await sil(3);
    await s.yaz("255");
    t.esit([await ozellik(".bl-renk-hex", "value"), await son("renk")], ["#ff9981", ["#ff9981", 0.4]], `${tema}: RGB değişince HEX ve renk güncellenir`);
    once = await cagriSayisi("renk");
    await s.tus("a", { ctrl: true });
    await s.yaz("999");
    t.dogru(await sinifVar('.bl-renk-rgb-girdi[data-rgb="r"]', "bl-hatali"), `${tema}: aralık dışı RGB kırmızı kenar`);
    t.esit(await cagriSayisi("renk"), once, `${tema}: geçersiz RGB geri çağırmaz`);
    await s.tus("Enter");
    t.esit([await ozellik('.bl-renk-rgb-girdi[data-rgb="r"]', "value"), await sinifVar('.bl-renk-rgb-girdi[data-rgb="r"]', "bl-hatali")], ["255", false],
      `${tema}: Enter'da geçersiz RGB son geçerli değere döner`);
    await s.ogeyeTikla(".bl-renk-hex");
    await s.yaz("#089981");

    // Damlalık (EyeDropper): destek yoksa gizli, varsa açılır ve AbortError sessiz geçer
    await s.calistir(() => { window.__asilEyeDropper = window.EyeDropper; delete window.EyeDropper; });
    await s.ogeyeTikla("#renk-ac-saydam");
    await s.ogeyeTikla("#renk-ac-saydam");
    await otur();
    t.dogru(await sinifVar(".bl-renk-damla", "bl-gizli"), `${tema}: EyeDropper yokken damlalık gizli`);
    await s.calistir(() => {
      window.EyeDropper = class {
        async open() { return window.__damlaIptal ? Promise.reject(Object.assign(new Error("iptal"), { name: "AbortError" })) : { sRGBHex: "#12ab34" }; }
      };
      window.__damlaIptal = false;
    });
    await s.ogeyeTikla("#renk-ac-saydam");
    await s.ogeyeTikla("#renk-ac-saydam");
    await otur();
    t.esit(await sinifVar(".bl-renk-damla", "bl-gizli"), false, `${tema}: EyeDropper varken damlalık görünür`);
    await s.ogeyeTikla(".bl-renk-damla");
    await s.bekle(30);
    t.esit([await ozellik(".bl-renk-hex", "value"), await son("renk")], ["#12ab34", ["#12ab34", 0.4]], `${tema}: damlalık seçilen rengi uygular`);
    await s.calistir(() => { window.__damlaIptal = true; });
    await s.ogeyeTikla(".bl-renk-damla");
    await s.bekle(30);
    t.esit(await ozellik(".bl-renk-hex", "value"), "#12ab34", `${tema}: damlalık AbortError hata üretmez, rengi değiştirmez`);
    await s.calistir(() => {
      if (window.__asilEyeDropper) window.EyeDropper = window.__asilEyeDropper;
      else delete window.EyeDropper;
      delete window.__asilEyeDropper;
      delete window.__damlaIptal;
    });
    await s.ogeyeTikla(".bl-renk-hex");
    await s.yaz("#089981");

    // Kendi paletim (en çok 12 renk, ayar.paletim)
    await s.ogeyeTikla(".bl-renk-paletim-ekle");
    t.esit(await s.calistir(() => [ayar.paletim, document.querySelector(".bl-renk-paletim-ekle").disabled]), [["#089981"], true],
      `${tema}: renk paletime kaydedilir ve tekrar eklenemesin diye düğme pasifleşir`);
    await s.calistir(() => {
      ayar.paletim = ["#111111", "#222222", "#333333", "#444444", "#555555", "#666666", "#777777", "#888888", "#999999", "#aaaaaa", "#bbbbbb", "#cccccc"];
      ayarKaydet();
    });
    await s.yenile();
    await hazirla();
    await s.ogeyeTikla("#renk-ac-saydam");
    await otur();
    t.esit(await s.calistir(() => [document.querySelectorAll(".bl-renk-paletim-satir .bl-renk-kare").length, document.querySelector(".bl-renk-paletim-ekle").disabled]),
      [12, true], `${tema}: paletim yenilemede korunur ve 12 renkte ekleme kapanır`);
    await odakla('.bl-renk-paletim-satir .bl-renk-kare[data-renk="#cccccc"]');
    await s.tus("Delete");
    t.esit(await s.calistir(() => [ayar.paletim.length, document.querySelector(".bl-renk-paletim-ekle").disabled]), [11, false],
      `${tema}: paletimden renk silinince ekleme yeniden açılır`);
    await s.calistir(() => { delete ayar.paletim; ayarKaydet(); });
    await s.ogeyeTikla("#renk-ac-saydam");
    await s.ogeyeTikla("#renk-ac-saydam");
    await otur();
    await s.ogeyeTikla(".bl-renk-hex");
    await s.yaz("#089981");
    await goruntu(t.cikti(`bilesen-${tema}-renk.png`));

    // Esc: yalnızca kutuyu kapatır, sayfaya gitmez, odak düğmeye döner
    const kapanis = (await son("renkKapandi")) || 0;
    await sizanSifirla();
    await s.tus("Escape");
    t.esit(await say(".bl-acilir"), 0, `${tema}: Esc renk seçiciyi kapatır`);
    t.esit(await sizan(), [], `${tema}: Esc ve kutunun içindeki tuşlar sayfaya sızmaz`);
    t.esit(await odak(), "renk-ac-saydam", `${tema}: kapanınca odak düğmeye döner`);
    t.esit(await son("renkKapandi"), kapanis + 1, `${tema}: kapaninca bir kez çağrılır`);
    t.esit(await s.calistir(() => !!document.querySelector("[data-kisayol-kapali]")), false, `${tema}: kapalıyken kısayol işareti kalmaz`);

    // Son kullanılanlar: kutu kapanınca son renk başa girer (ara renkler girmez), depoya yazılır
    const beklenenSon = ["#089981", ...oncekiSon.filter((r) => r !== "#089981")].slice(0, 10);
    t.esit(await s.calistir(() => ayar.sonRenkler), beklenenSon, `${tema}: son kullanılanlara yalnızca kapanıştaki renk girer`);
    t.esit(await s.calistir(() => JSON.parse(localStorage.getItem("backtest-replay-ayar")).sonRenkler), beklenenSon, `${tema}: son kullanılanlar depoda`);

    // Yenilemede duruyor
    await s.yenile();
    await hazirla();
    await s.ogeyeTikla("#renk-ac-saydam");
    await otur();
    t.esit(await s.calistir(() => [...document.querySelectorAll(".bl-renk-son-satir .bl-renk-kare")].map((k) => k.dataset.renk)), beklenenSon,
      `${tema}: son kullanılanlar yenilemeden sonra da satırda`);
    await s.ogeyeTikla('.bl-renk-son-satir [data-renk="#089981"]');
    t.esit(await son("renk"), ["#089981", 0.12], `${tema}: son kullanılanlardan tıklanan renk uygulanır`);

    // Düğmeye ikinci tık kapatır; dış tık kapatır
    await s.ogeyeTikla("#renk-ac-saydam");
    t.esit(await say(".bl-acilir"), 0, `${tema}: düğmeye ikinci tık kapatır`);
    await s.ogeyeTikla("#renk-ac-saydam");
    await s.tikla(e.w - 60, 300);
    t.esit(await say(".bl-acilir"), 0, `${tema}: dışarı tık kapatır`);

    // Sağ alt köşedeki düğme: kutu taşmaz, yukarı açılır
    await s.ogeyeTikla("#kose-dugme");
    await otur();
    let kutu = await s.kutu(".bl-acilir"), kose = await s.kutu("#kose-dugme");
    t.dogru(icinde(kutu, e), `${tema}: sağ alt köşeden açılınca ekrandan taşmaz (${JSON.stringify(kutu)})`);
    t.dogru(kutu.y + kutu.h <= kose.y, `${tema}: altta yer yokken düğmenin üstüne açılır`);
    await s.tus("Escape");
    // Küçük ekran: kutu ekrandan büyükse içi kayar, yine taşmaz
    await s.boyut(340, 360);
    await s.ogeyeTikla("#kose-dugme");
    await otur();
    kutu = await s.kutu(".bl-acilir");
    t.dogru(icinde(kutu, { w: 340, h: 360 }), `${tema}: küçük ekranda da taşmaz (${JSON.stringify(kutu)})`);
    await s.tus("Escape");
    await s.boyut(e.w, e.h);

    // Klavye: Enter açar, Tab palete girer (seçili karede durur), oklar gezer, Enter seçer
    await odakla("#renk-ac");
    await s.tus("Enter");
    t.esit(await say(".bl-acilir .bl-renk"), 1, `${tema}: Enter düğmeden açar`);
    t.esit(await say(".bl-renk-saydam.bl-gizli"), 1, `${tema}: saydamlık verilmezse kaydırıcı çıkmaz`);
    await sizanSifirla();
    await s.tus("Tab");
    t.esit(await s.calistir(() => document.activeElement.dataset.renk), "#f23645", `${tema}: Tab palette seçili karede durur`);
    await s.tus("ArrowRight");
    await s.tus("ArrowDown");
    t.esit(await s.calistir(() => document.activeElement.dataset.renk), "#ffe0b2", `${tema}: ok tuşları palette gezer`);
    await s.tus("Enter");
    t.esit(await son("renkDuz"), ["#ffe0b2", "yok"], `${tema}: Enter kareyi seçer; saydamlık verilmediyse ikinci argüman gelmez`);
    // Tab kutunun içinde döner
    let disari = 0;
    for (let k = 0; k < 12; k++) {
      await s.tus("Tab");
      if (!(await s.calistir(() => !!document.activeElement.closest(".bl-acilir")))) disari++;
    }
    t.esit(disari, 0, `${tema}: Tab renk seçicinin içinde döner`);
    t.dogru(await s.calistir(() => getComputedStyle(document.activeElement).outlineStyle !== "none" || getComputedStyle(document.activeElement).boxShadow !== "none"),
      `${tema}: klavyeyle gelinen öğede odak halkası görünür`);
    t.esit(await sizan(), [], `${tema}: renk seçicideki tuşlar sayfaya sızmaz`);

    // Aynı anda tek açılır kutu
    await s.ogeyeTikla("#k-kalinlik .bl-secim");
    t.esit([await say(".bl-acilir"), await say(".bl-acilir .bl-liste")], [1, 1], `${tema}: yeni açılır kutu öncekini kapatır`);
    await s.tus("Escape");
    t.esit(await say(".bl-acilir"), 0, `${tema}: Esc listeyi kapatır`);
  }

  // ─── Kontroller ────────────────────────────────────────────────────────────
  async function kontrolAkisi(tema) {
    // Renk düğmesi: fare
    await s.ogeyeTikla("#k-renk .bl-renk-dugme");
    await s.ogeyeTikla('.bl-renk-palet [data-renk="#e91e63"]');
    t.esit(await son("k-renk"), ["#e91e63", "yok"], `${tema}: renk düğmesi fareyle renk değiştirir`);
    t.esit(await ozellik("#k-renk .bl-renk-dugme", "data-renk"), "#e91e63", `${tema}: renk düğmesinin karesi yeni rengi gösterir`);
    t.esit(await ozellik("#onizleme-kutu", "stroke"), "#e91e63", `${tema}: değişiklik önizlemeye anında yansır`);
    await s.tus("Escape");
    // Renk düğmesi: klavye (Boşluk açar, Tab + ok + Enter seçer); saydamlıklı
    await odakla("#k-dolgu .bl-renk-dugme");
    await sizanSifirla();
    await s.tus(" ");
    t.esit(await say(".bl-acilir .bl-renk"), 1, `${tema}: renk düğmesi Boşluk ile açılır`);
    t.esit(await say(".bl-renk-saydam:not(.bl-gizli)"), 1, `${tema}: saydamlıklı renk düğmesinde kaydırıcı var`);
    await s.tus("Tab");
    await s.tus("ArrowLeft");
    await s.tus("Enter");
    t.esit(await son("k-dolgu"), ["#00bcd4", 0.12], `${tema}: renk düğmesi klavyeyle renk değiştirir`);
    await s.tus("Escape");
    t.esit((await sizan()).filter((x) => x !== "tus:Tab"), [], `${tema}: düğmedeki Boşluk/Enter sayfanın kısayoluna gitmez`);
    t.dogru(await sinifVar("#k-dolgu .bl-renk-dugme", "bl-saydamli"), `${tema}: saydamlıklı renk düğmesi damalı zeminde`);

    // Kalınlık: fare
    await s.ogeyeTikla("#k-kalinlik .bl-secim");
    t.esit(await say(".bl-liste-satir"), 4, `${tema}: kalınlık listesinde 4 seçenek`);
    t.esit(await say(".bl-liste-satir svg line"), 4, `${tema}: seçenekler çizgi örnekleriyle`);
    await s.ogeyeTikla('.bl-liste-satir[data-deger="3"]');
    t.esit([await son("k-kalinlik"), await say(".bl-acilir"), await ozellik("#k-kalinlik .bl-secim", "data-deger")], [3, 0, "3"], `${tema}: kalınlık fareyle seçilir, liste kapanır`);
    // Kalınlık: klavye (Enter açar, ↓ gezer, Enter seçer; kapalıyken ↑ değeri değiştirir)
    await sizanSifirla();
    await s.tus("Enter");
    t.esit(await s.calistir(() => document.activeElement.dataset.deger), "3", `${tema}: liste açılınca odak seçili satırda`);
    await s.tus("ArrowDown");
    await s.tus("Enter");
    t.esit([await son("k-kalinlik"), await say(".bl-acilir")], [4, 0], `${tema}: kalınlık klavyeyle seçilir`);
    t.dogru(await s.calistir(() => document.activeElement === document.querySelector("#k-kalinlik .bl-secim")), `${tema}: seçimden sonra odak düğmede`);
    await s.tus("ArrowUp");
    t.esit(await son("k-kalinlik"), 3, `${tema}: kapalı listede ↑ değeri değiştirir`);
    t.esit(await sizan(), [], `${tema}: listedeki tuşlar sayfaya sızmaz`);

    // Çizgi tipi
    await s.ogeyeTikla("#k-cizgi .bl-secim");
    await s.ogeyeTikla('.bl-liste-satir[data-deger="kesik"]');
    t.esit(await son("k-cizgi"), "kesik", `${tema}: çizgi tipi fareyle seçilir`);
    t.dogru(await s.calistir(() => !!document.querySelector("#k-cizgi .bl-secim svg line[stroke-dasharray]")), `${tema}: düğme seçili çizgi tipinin örneğini gösterir`);
    await s.tus("ArrowDown");
    t.esit(await son("k-cizgi"), "nokta", `${tema}: çizgi tipi klavyeyle değişir`);
    await s.tus("ArrowDown");
    t.esit(await son("k-cizgi"), "nokta", `${tema}: son seçenekte ↓ durur`);

    // Genel seçim listesi
    await s.ogeyeTikla("#k-liste .bl-secim");
    await yaziyaTikla(".bl-liste-satir", "Sağa uzat");
    t.esit(await son("k-liste"), "sag", `${tema}: seçim listesi fareyle seçilir`);

    // Onay kutusu
    await s.ogeyeTikla("#k-onay .bl-onay-girdi");
    t.esit(await son("k-onay"), false, `${tema}: onay kutusu fareyle kapanır`);
    await s.ogeyeTikla("#k-onay .bl-onay-yazi");
    t.esit(await son("k-onay"), true, `${tema}: yazısına tıklamak da değiştirir`);
    await odakla("#k-onay .bl-onay-girdi");
    await s.tus(" ");
    t.esit(await son("k-onay"), false, `${tema}: onay kutusu Boşluk ile değişir`);

    // Sayı kutusu: virgül ve nokta, geçersizde kırmızı ve eski değer, oklar
    await s.ogeyeTikla("#k-sayi .bl-sayi-girdi");
    await sil(8);
    await s.yaz("0,5");
    t.esit(await son("k-sayi"), 0.5, `${tema}: sayı kutusu virgülü kabul eder`);
    await sil(8);
    await s.yaz("1.25");
    t.esit(await son("k-sayi"), 1.25, `${tema}: sayı kutusu noktayı kabul eder`);
    // Kutudan çıkıp yeniden girilir: "eski değer" düzenleme başlarkenki değerdir (1.25)
    await s.tus("Tab");
    await s.ogeyeTikla("#k-sayi .bl-sayi-girdi");
    await sil(8);
    t.esit([await sinifVar("#k-sayi .bl-sayi", "bl-hatali"), await son("k-sayi")], [true, 1.25], `${tema}: boş kutu geçersiz; silerken geçilen ara değerler kalmaz, eski değere dönülür`);
    await s.yaz("abc");
    t.esit([await sinifVar("#k-sayi .bl-sayi", "bl-hatali"), await son("k-sayi")], [true, 1.25], `${tema}: geçersiz sayıda kırmızı kenar, eski değer korunur`);
    let once = await cagriSayisi("k-sayi");
    await sil(8);
    await s.yaz("99");
    t.esit([await sinifVar("#k-sayi .bl-sayi", "bl-hatali"), await son("k-sayi"), await cagriSayisi("k-sayi")], [true, 1.25, once], `${tema}: aralık dışı sayı geçersiz, geri çağrılmaz`);
    await s.tus("Tab");
    t.esit([await ozellik("#k-sayi .bl-sayi-girdi", "value"), await sinifVar("#k-sayi .bl-sayi", "bl-hatali")], ["1.25", false], `${tema}: kutudan çıkınca yazı son geçerli değere döner`);
    await odakla("#k-sayi .bl-sayi-girdi");
    await s.tus("ArrowUp");
    t.esit(await son("k-sayi"), 1.35, `${tema}: sayı kutusu ↑ ile adım kadar artar (kayan nokta artığı yok)`);
    await s.tus("ArrowDown");
    await s.tus("ArrowDown");
    t.esit(await son("k-sayi"), 1.15, `${tema}: sayı kutusu ↓ ile azalır`);
    await s.ogeyeTikla('#k-sayi .bl-sayi-ok[aria-label="Artır"]');
    t.esit(await son("k-sayi"), 1.25, `${tema}: kenardaki ok fareyle artırır`);
    await s.ogeyeTikla('#k-sayi .bl-sayi-ok[aria-label="Azalt"]');
    t.esit([await son("k-sayi"), await odak()], [1.15, "bl-girdi bl-sayi-girdi"], `${tema}: kenardaki ok azaltır, odak kutuda kalır`);
    await sil(8);
    await s.yaz("4.95");
    await s.tus("ArrowUp");
    t.esit(await son("k-sayi"), 5, `${tema}: oklar üst sınırı aşmaz`);

    // Kaydırıcı
    const kay = await s.kutu("#k-kaydirici .bl-kaydirici");
    const kx = (v) => kay.x + 7 + (kay.w - 14) * (v / 100);
    once = await cagriSayisi("k-kaydirici");
    await s.surukle(kx(40), kay.oy, kx(75), kay.oy);
    const deger = await son("k-kaydirici");
    t.yakin(deger, 75, 3, `${tema}: kaydırıcı fareyle sürüklenir`);
    t.dogru((await cagriSayisi("k-kaydirici")) - once >= 3, `${tema}: kaydırıcı sürüklerken de geri çağırır`);
    await s.tus("ArrowLeft");
    t.esit(await son("k-kaydirici"), deger - 1, `${tema}: kaydırıcı klavyeyle değişir`);

    // İkon düğme
    once = (await son("k-ikon")) || 0;
    await s.ogeyeTikla("#k-ikon .bl-ikon-dugme");
    await sizanSifirla();
    await s.tus("Enter");
    await s.tus(" ");
    t.esit(await son("k-ikon"), once + 3, `${tema}: ikon düğme fare, Enter ve Boşluk ile çalışır`);
    t.esit(await sizan(), [], `${tema}: ikon düğmedeki Enter/Boşluk sayfaya gitmez`);
    await goruntu(t.cikti(`bilesen-${tema}-kontroller.png`));
  }

  // ─── Pencere ───────────────────────────────────────────────────────────────
  async function pencereAkisi(tema) {
    const e = await ekran();
    const kapanis = async () => (await son("pencereKapandi")) || 0;
    let n = await kapanis();

    await s.ogeyeTikla("#pencere-ac");
    await otur();
    t.esit(await say(".bl-perde .bl-pencere"), 1, `${tema}: pencere açılır`);
    t.esit(await s.calistir(() => document.querySelector(".bl-pencere-ad").textContent), "Fibonacci", `${tema}: başlık yazılır`);
    let p = await s.kutu(".bl-pencere");
    t.yakin(p.w, 420, 1, `${tema}: pencere istenen genişlikte`);
    t.yakin(p.x + p.w / 2, e.w / 2, 1, `${tema}: pencere yatayda ortada açılır`);
    t.dogru(icinde(p, e), `${tema}: pencere ekranın içinde`);
    t.dogru(await s.calistir(() => !!document.activeElement.closest(".bl-pencere")), `${tema}: odak pencerenin içinde`);
    t.dogru(await s.calistir(() => !!document.querySelector(".bl-perde[data-kisayol-kapali]")), `${tema}: pencere kısayol işaretini taşır`);
    // Arkası yalnızca hafifçe kararır: arkadaki sayfa görünür kalır
    const alfa = await s.calistir(() => {
      const m = /rgba?\(([^)]+)\)/.exec(getComputedStyle(document.querySelector(".bl-perde")).backgroundColor)[1].split(",");
      return m.length > 3 ? Number(m[3]) : 1;
    });
    t.dogru(alfa > 0 && alfa <= 0.35, `${tema}: perde hafif (alfa ${alfa}), arkası görünür`);

    // Sekmeler: fare, klavye, kod
    t.esit(await s.calistir(() => deneme.p.sekme), "Seviyeler", `${tema}: ilk sekme açık`);
    await yaziyaTikla(".bl-sekme", "Stil");
    t.esit(await s.calistir(() => [deneme.p.sekme, [...document.querySelectorAll(".bl-sekme-icerik")].map((x) => x.classList.contains("bl-gizli"))]),
      ["Stil", [true, false]], `${tema}: sekme fareyle değişir, öbür içerik gizlenir`);
    await goruntu(t.cikti(`bilesen-${tema}-stil.png`));
    await s.tus("ArrowLeft");
    t.esit(await s.calistir(() => deneme.p.sekme), "Seviyeler", `${tema}: sekme ← ile değişir`);
    t.esit(await s.calistir(() => [deneme.p.sekmeSec("Stil"), deneme.p.sekme, deneme.p.sekmeSec("yok"), deneme.p.sekme]), [true, "Stil", false, "Stil"], `${tema}: sekmeSec(ad)`);
    await s.calistir(() => deneme.p.sekmeSec("Seviyeler"));
    t.dogru(await s.calistir(() => deneme.p.govde === document.querySelector(".bl-pencere-govde") && deneme.p.govde.contains(document.querySelector(".bl-sekme-icerik"))), `${tema}: p.govde gövde öğesidir`);

    // Tab pencerenin içinde döner; pencere açıkken tuşlar sayfaya gitmez
    await sizanSifirla();
    let disari = 0;
    for (let k = 0; k < 45; k++) {
      await s.tus("Tab", { shift: k >= 40 });
      if (!(await s.calistir(() => !!document.activeElement.closest(".bl-pencere")))) disari++;
    }
    t.esit(disari, 0, `${tema}: Tab ve Shift+Tab pencerenin içinde döner`);
    await s.calistir(() => document.querySelector(".bl-pencere").focus());
    await s.tus("f");
    await s.tus(" ");
    await s.tus("ArrowRight");
    t.esit(await sizan(), [], `${tema}: pencere açıkken tuşlar sayfanın kısayollarına gitmez`);

    // Başlıktan sürükle: ekran dışına çıkmaz
    let b = await s.kutu(".bl-pencere-baslik");
    await s.surukle(b.x + 60, b.oy, e.w - 3, e.h - 3);
    let p2 = await s.kutu(".bl-pencere");
    t.dogru(p2.x > p.x && p2.y > p.y, `${tema}: pencere başlığından sürüklenir`);
    t.dogru(icinde(p2, e), `${tema}: sağ alta sürüklenince ekranın içinde kalır (${JSON.stringify(p2)})`);
    t.yakin(p2.x + p2.w, e.w, 1, `${tema}: sağ kenara dayanır`);
    b = await s.kutu(".bl-pencere-baslik");
    await s.surukle(b.x + 60, b.oy, 2, 2);
    p2 = await s.kutu(".bl-pencere");
    t.esit([p2.x, p2.y], [0, 0], `${tema}: sol üste sürüklenince köşede durur`);
    b = await s.kutu(".bl-pencere-baslik");
    const bas = { x: Math.round(b.x + 60), y: Math.round(b.oy) };
    await s.surukle(bas.x, bas.y, 760, 200);
    const birakilan = await s.kutu(".bl-pencere");
    t.esit([birakilan.x, birakilan.y], [p2.x + 760 - bas.x, p2.y + 200 - bas.y], `${tema}: pencere fareyle birlikte taşınır, bırakıldığı yerde durur`);

    // Penceredeki renk düğmesi: seçici pencerenin üstünde açılır; Esc önce onu, sonra pencereyi kapatır
    await s.ogeyeTikla(".bl-pencere .bl-renk-dugme");
    await otur();
    t.esit(await say(".bl-acilir .bl-renk"), 1, `${tema}: penceredeki renk düğmesi seçiciyi açar`);
    const ustte = await s.calistir(() => {
      const r = document.querySelector(".bl-acilir").getBoundingClientRect();
      return !!document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2).closest(".bl-acilir");
    });
    t.dogru(ustte, `${tema}: açılır kutu pencerenin üstünde`);
    await s.ogeyeTikla('.bl-renk-palet [data-renk="#9c27b0"]');
    t.esit(await son("pencere"), ["renk0", "#9c27b0"], `${tema}: penceredeki kontrol geri çağırır`);
    await goruntu(t.cikti(`bilesen-${tema}.png`));
    await sizanSifirla();
    await s.tus("Escape");
    t.esit([await say(".bl-acilir"), await say(".bl-pencere")], [0, 1], `${tema}: Esc önce açılır kutuyu kapatır, pencere kalır`);
    await s.tus("Escape");
    t.esit([await say(".bl-perde"), await kapanis()], [0, n + 1], `${tema}: ikinci Esc pencereyi kapatır, kapaninca bir kez`);
    t.esit(await sizan(), [], `${tema}: Esc'ler sayfaya sızmaz`);
    t.esit(await odak(), "pencere-ac", `${tema}: pencere kapanınca odak açan düğmeye döner`);
    n++;

    // Yeniden açılınca son bırakıldığı yerde; dışarı tık: önce açılır kutu, sonra pencere
    await s.ogeyeTikla("#pencere-ac");
    await otur();
    p2 = await s.kutu(".bl-pencere");
    t.esit([p2.x, p2.y], [birakilan.x, birakilan.y], `${tema}: pencere son bırakıldığı yerde açılır`);
    await s.ogeyeTikla(".bl-pencere .bl-renk-dugme");
    let dis = await disNokta();
    await s.tikla(dis.x, dis.y);
    t.esit([await say(".bl-acilir"), await say(".bl-pencere")], [0, 1], `${tema}: dışarı tık önce açılır kutuyu kapatır`);
    await s.tikla(dis.x, dis.y);
    t.esit([await say(".bl-perde"), await kapanis()], [0, ++n], `${tema}: dışarı tık pencereyi kapatır`);

    // İçeride başlayıp dışarıda biten sürükleme kapatmaz; Tamam kapatır
    await s.ogeyeTikla("#pencere-ac");
    const g = await s.kutu(".bl-pencere-govde");
    dis = await disNokta();
    await s.surukle(g.x + g.w - 30, g.y + g.h - 10, dis.x, dis.y);
    t.esit(await say(".bl-pencere"), 1, `${tema}: içeride başlayan sürükleme dışarıda bitince pencere kapanmaz`);
    await s.ogeyeTikla("#pencere-tamam");
    t.esit([await say(".bl-perde"), await kapanis()], [0, ++n], `${tema}: alt çubuktaki Tamam kapatır (p.kapat)`);

    // Alt çubuktaki şablon düğmesi: menü pencerenin üstünde, ekranın içinde; pencere kapanınca o da kapanır
    await s.ogeyeTikla("#pencere-ac");
    await s.ogeyeTikla("#pencere-sablon");
    await otur();
    t.esit(await say(".bl-acilir .bl-menu"), 1, `${tema}: penceredeki Şablon düğmesi menüyü açar`);
    t.dogru(icinde(await s.kutu(".bl-acilir"), e), `${tema}: şablon menüsü ekranın içinde`);
    await s.calistir(() => deneme.p.kapat());
    t.esit([await say(".bl-acilir"), await say(".bl-perde"), await kapanis()], [0, 0, ++n], `${tema}: pencere kapanınca içindeki açılır kutu da kapanır`);

    // Aynı anda tek pencere; sekmesiz pencere
    t.esit(await s.calistir(() => {
      const a = pencere.ac({ baslik: "A", icerik: document.createElement("div") });
      const b = pencere.ac({ baslik: "B" });
      const sonuc = [document.querySelectorAll(".bl-perde").length, a.acik, b.acik, pencere.acik];
      pencere.kapat();
      return [...sonuc, b.acik, pencere.acik];
    }), [1, false, true, true, false, false], `${tema}: yeni pencere öncekini kapatır; pencere.kapat()`);
    await s.ogeyeTikla("#pencere-ac-yalin");
    t.esit([await say(".bl-pencere.bl-sekmesiz"), await say(".bl-sekmeler"), await say(".bl-pencere-alt")], [1, 0, 0], `${tema}: sekmesiz, alt çubuksuz pencere`);
    await s.tus("Escape");
    n = await kapanis();

    // Dar ekran (≤ 480 px): tam genişliğe yakın
    await s.boyut(400, 700);
    await s.calistir(() => document.querySelector("#pencere-ac").scrollIntoView({ block: "center" }));     // dar ekranda sayfa kayar
    await s.ogeyeTikla("#pencere-ac");
    await otur();
    p = await s.kutu(".bl-pencere");
    t.dogru(p.w >= 400 - 16 - 0.5 && icinde(p, { w: 400, h: 700 }), `${tema}: dar ekranda pencere tam genişliğe yakın ve içeride (${JSON.stringify(p)})`);
    await goruntu(t.cikti(`bilesen-${tema}-dar.png`));
    await s.tus("Escape");
    await s.boyut(e.w, e.h);
    await s.calistir(() => window.scrollTo(0, 0));
    // Ekran küçülünce açık pencere içeride kalır
    await s.ogeyeTikla("#pencere-ac");
    await s.boyut(800, 500);
    await s.kare(3);
    t.dogru(icinde(await s.kutu(".bl-pencere"), { w: 800, h: 500 }), `${tema}: ekran küçülünce pencere içeride kalır`);
    await s.tus("Escape");
    await s.boyut(e.w, e.h);
    t.esit(await say("[data-kisayol-kapali]"), 0, `${tema}: her şey kapalıyken kısayol işareti kalmaz`);
  }

  // ─── Şablon menüsü ─────────────────────────────────────────────────────────
  async function sablonAkisi(tema) {
    const adlar = () => s.calistir(() => deneme.sablonlar.map((x) => x.ad));
    const satirlar = () => s.calistir(() => [...document.querySelectorAll(".bl-menu-sablon")].map((x) => x.dataset.ad));

    await s.ogeyeTikla("#sablon-ac");
    await otur();
    t.esit([await say(".bl-acilir .bl-menu"), await say(".bl-menu-bos")], [1, 1], `${tema}: şablon menüsü açılır, boşken bunu söyler`);

    // Kaydet → listede
    await yaziyaTikla(".bl-menu-oge", "Şablon olarak kaydet");
    t.esit(await odak(), "bl-girdi bl-menu-ad", `${tema}: ad kutusu satır içinde açılır ve odaklanır`);
    await sizanSifirla();
    await s.yaz("Altın oran");
    await s.tus("Enter");
    t.esit([await adlar(), await son("sablon"), await satirlar()], [["Altın oran"], ["kaydet", "Altın oran"], ["Altın oran"]], `${tema}: şablon kaydedilir ve listede görünür`);
    t.esit([await say(".bl-acilir"), await say(".bl-menu-ad")], [1, 0], `${tema}: kaydedince menü açık kalır, ad kutusu kapanır`);
    t.dogru(await s.calistir(() => !!document.activeElement.closest(".bl-menu-sablon")), `${tema}: odak yeni satırda`);
    t.esit(await sizan(), [], `${tema}: ad kutusundaki tuşlar sayfaya sızmaz`);

    // Uygula
    await s.ogeyeTikla(".bl-menu-sablon .bl-menu-oge");
    t.esit([await son("sablon"), await say(".bl-acilir")], [["uygula", "Altın oran"], 0], `${tema}: şablona tıklamak uygular ve menüyü kapatır`);

    // Aynı adla kaydetme: sorar; Vazgeç geri döner; Üstüne yaz var olan adla kaydeder
    await s.ogeyeTikla("#sablon-ac");
    await yaziyaTikla(".bl-menu-oge", "Şablon olarak kaydet");
    await s.yaz("altın ORAN");
    let once = await cagriSayisi("sablon");
    await s.tus("Enter");
    t.esit([await say(".bl-menu-soru"), await cagriSayisi("sablon")], [1, once], `${tema}: aynı ad varsa (harf büyüklüğüne bakmadan) üstüne yazmayı sorar`);
    await goruntu(t.cikti(`bilesen-${tema}-sablon-soru.png`));
    await s.ogeyeTikla(".bl-menu-soru .bl-vazgec");
    t.esit([await ozellik(".bl-menu-ad", "value"), await cagriSayisi("sablon"), await odak()], ["altın ORAN", once, "bl-girdi bl-menu-ad"], `${tema}: Vazgeç ad kutusuna döner, yazılan durur`);
    await s.tus("Enter");
    await s.tus("Enter");            // odak "Üstüne yaz" düğmesinde
    t.esit([await adlar(), await son("sablon")], [["Altın oran"], ["kaydet", "Altın oran"]], `${tema}: Üstüne yaz var olan şablonun adıyla kaydeder, liste çoğalmaz`);
    t.esit(await cagriSayisi("sablon"), once + 1, `${tema}: üstüne yazma bir kez kaydeder`);

    // Boş ad kaydedilmez; düğmeyle kaydet
    await yaziyaTikla(".bl-menu-oge", "Şablon olarak kaydet");
    await s.yaz("   ");
    await s.ogeyeTikla(".bl-menu-kaydet");
    t.esit([await sinifVar(".bl-menu-ad", "bl-hatali"), await cagriSayisi("sablon")], [true, once + 1], `${tema}: boş ad kaydedilmez, kutu kızarır`);
    await sil(3);
    await s.yaz("Kısa vade");
    await s.ogeyeTikla(".bl-menu-kaydet");
    t.esit([await adlar(), await satirlar()], [["Altın oran", "Kısa vade"], ["Altın oran", "Kısa vade"]], `${tema}: Kaydet düğmesi de kaydeder`);
    await goruntu(t.cikti(`bilesen-${tema}-sablon.png`));

    // Sil: satır içinde sorar
    once = await cagriSayisi("sablon");
    await s.ogeyeTikla('.bl-menu-sablon[data-ad="Altın oran"] .bl-menu-sil');
    t.esit([await say(".bl-menu-soru"), await cagriSayisi("sablon")], [1, once], `${tema}: sil önce sorar`);
    await s.ogeyeTikla(".bl-menu-soru .bl-vazgec");
    t.esit(await satirlar(), ["Altın oran", "Kısa vade"], `${tema}: Vazgeç silmez`);
    await s.ogeyeTikla('.bl-menu-sablon[data-ad="Altın oran"] .bl-menu-sil');
    await s.ogeyeTikla(".bl-menu-soru .bl-evet");
    t.esit([await adlar(), await son("sablon"), await satirlar(), await say(".bl-acilir")], [["Kısa vade"], ["sil", "Altın oran"], ["Kısa vade"], 1], `${tema}: şablon silinir, liste yenilenir, menü açık kalır`);
    t.dogru(await s.calistir(() => !!document.activeElement.closest(".bl-acilir")), `${tema}: silmeden sonra odak menüde kalır`);

    // Varsayılan yap / varsayılana dön
    await yaziyaTikla(".bl-menu-oge", "Varsayılan yap");
    t.esit([await son("sablon"), await say(".bl-acilir")], ["varsayilanYap", 0], `${tema}: Varsayılan yap çağrılır, menü kapanır`);
    await s.ogeyeTikla("#sablon-ac");
    await yaziyaTikla(".bl-menu-oge", "Varsayılana dön");
    t.esit([await son("sablon"), await say(".bl-acilir")], ["varsayilanaDon", 0], `${tema}: Varsayılana dön çağrılır, menü kapanır`);

    // Klavye: Enter açar, Tab ilk satıra, ↓ sonraki öğeye, Enter ad kutusunu açar, Esc menüyü kapatır
    await odakla("#sablon-ac");
    await s.tus("Enter");
    await sizanSifirla();
    await s.tus("Tab");
    t.esit(await s.calistir(() => document.activeElement.textContent), "Kısa vade", `${tema}: Tab ilk şablona gelir`);
    await s.tus("ArrowDown");
    t.dogru(await s.calistir(() => document.activeElement.textContent.startsWith("Şablon olarak kaydet")), `${tema}: ↓ menüde gezer`);
    await s.tus("Enter");
    t.esit(await odak(), "bl-girdi bl-menu-ad", `${tema}: Enter ad kutusunu açar`);
    await s.tus("r");                 // sayfada R = Replay kısayolu; harf kutuya yazılmalı, sayfaya gitmemeli
    t.esit(await ozellik(".bl-menu-ad", "value"), "r", `${tema}: harf ad kutusuna yazılır`);
    await s.tus("Escape");
    t.esit([await say(".bl-acilir"), await sizan(), await odak()], [0, [], "sablon-ac"], `${tema}: Esc menüyü kapatır, tuşlar sızmaz, odak düğmeye döner`);
    // Dış tık
    await s.ogeyeTikla("#sablon-ac");
    await s.tikla((await ekran()).w - 60, 300);
    t.esit(await say(".bl-acilir"), 0, `${tema}: dışarı tık menüyü kapatır`);
    // Temizlik: sonraki akış boş listeyle başlasın
    await s.calistir(() => { deneme.sablonlar = []; });
  }

  // ─── Koşu: açık tema, sonra koyu ───────────────────────────────────────────
  for (const koyu of [false, true]) {
    const tema = koyu ? "koyu" : "acik";
    await s.tema(koyu);
    await s.yenile();
    await hazirla();
    t.esit(await s.calistir(() => document.documentElement.dataset.theme), koyu ? "dark" : "light", `${tema}: sayfa temayı izler`);
    t.esit(await s.calistir(() => deneme.eksik), [], `${tema}: bütün bileşen dosyaları yüklendi`);
    // Kutunun zemini sayfanın panel rengidir: bileşenler temayı sayfanın değişkenlerinden alır
    await s.ogeyeTikla("#renk-ac");
    t.esit(await s.calistir(() => getComputedStyle(document.querySelector(".bl-acilir")).backgroundColor),
      koyu ? "rgb(30, 34, 45)" : "rgb(255, 255, 255)", `${tema}: açılır kutu temanın panel renginde`);
    await s.tus("Escape");

    await renkAkisi(tema);
    await kontrolAkisi(tema);
    await pencereAkisi(tema);
    await sablonAkisi(tema);

    t.esit(await s.calistir(() => deneme.sizan.filter((x) => x === "fare").length), 0, `${tema}: bileşenlerin içindeki fare basışları sayfaya sızmaz`);
    t.esit(await s.calistir(() => hatalar.map((h) => `${h.modul}: ${h.mesaj}`)), [], `${tema}: hiçbir parça hata bildirmedi`);
  }

  t.esit(s.hatalar, [], "sayfada hata yok");
};

module.exports.zamanAsimi = 300000;
