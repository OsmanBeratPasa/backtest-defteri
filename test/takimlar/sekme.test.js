"use strict";

// Çizim sekmeleri (Tur 17, js/sekme.js): aynı grafik birden çok sekmede, her sekmenin kendi çizimleri.
// Eski depo Ana'da kalır; yeni sekme boş başlar; sekmede "hepsini sil" Ana'ya dokunmaz; sekmeler ve etkin sekme
// yenilemede kalır; açık işlem varken sekme değişmez; sekme kapatılınca çizimleri silinir; yeniden adlandırma.
const { DEPO, replayKonumu, ac, yenile, depoOku, cizimListesi } = require("./_yardimci");

module.exports = async (t) => {
  const s0 = await ac(t, { [DEPO.konum]: replayKonumu() });
  const sahne = await s0.calistir(() => {
    const m = durum.mumlar, i = durum.i, k = m[i - 20][4];
    return { kutu: { id: "k1", tur: "kutu", n: [{ t: m[i - 40][0], p: k * 1.004 }, { t: m[i - 25][0], p: k * 0.996 }] }, t: m[i - 10][0], p: k };
  });
  const s = await ac(t, { [DEPO.konum]: replayKonumu(), [DEPO.cizim]: { BTCUSDT: [sahne.kutu] } });

  const durumu = () => s.calistir(() => ({
    sekmeler: [...document.querySelectorAll("#sekmeler [data-sekme]")].map((b) => [b.querySelector(".sekme-ad").textContent, b.getAttribute("aria-selected")]),
    anahtar: cizimAnahtari(), ids: cizimler().map((c) => c.id),
  }));

  // ─── Açılış: eski depo Ana'da, ayarda sekme alanı yok ──────────────────────
  let d = await durumu();
  t.esit(d, { sekmeler: [["Ana", "true"]], anahtar: "BTCUSDT", ids: ["k1"] }, "açılış: yalnız Ana, eski çizim Ana'da");
  t.esit((await depoOku(s, DEPO.ayar))?.sekmeler, undefined, "sekme açılmadan ayara alan yazılmaz");
  t.dogru(await s.calistir(() => { const r = document.querySelector("#sekmeler").getBoundingClientRect(); return r.width > 0 && r.height > 0; }), "sekme şeridi görünür");

  // ─── Yeni sekme: boş, Ana'nın çizimi yerinde ───────────────────────────────
  await s.ogeyeTikla("#sekmeler [data-sekme-ekle]");
  await s.kare(2);
  d = await durumu();
  t.esit(d.sekmeler, [["Ana", "false"], ["Backtest 1", "true"]], "+ yeni sekme açar ve ona geçer");
  t.dogru(/^BTCUSDT~/.test(d.anahtar), `yeni sekmenin anahtarı paritenin altında (${d.anahtar})`);
  t.esit(d.ids, [], "yeni sekme boş");
  await s.calistir((p) => { cizimler().push({ id: "y1", tur: "yatay", n: [{ t: p.t, p: p.p }] }); cizimKaydet(); yenidenCiz(); }, sahne);
  t.esit((await cizimListesi(s)).map((c) => c.id), ["k1"], "sekmedeki çizim Ana'nın listesine girmez");

  // Sekmede "hepsini sil": yalnız bu sekme.
  await s.ogeyeTikla("#hepsini-sil");
  await s.kare(2);
  t.esit((await durumu()).ids, [], "hepsini sil sekmeyi boşaltır");
  t.esit((await cizimListesi(s)).map((c) => c.id), ["k1"], "hepsini sil Ana'ya dokunmaz");

  // Yeniden çiz ve yenile: sekme ve etkin sekme kalır.
  await s.calistir((p) => { cizimler().push({ id: "y2", tur: "yatay", n: [{ t: p.t, p: p.p }] }); cizimKaydet(); }, sahne);
  await yenile(s);
  d = await durumu();
  t.esit([d.sekmeler, d.ids], [[["Ana", "false"], ["Backtest 1", "true"]], ["y2"]], "yenilemede sekmeler, etkin sekme ve çizimleri kalır");

  // ─── Ana'ya dönüş ──────────────────────────────────────────────────────────
  await s.ogeyeTikla('#sekmeler [data-sekme="ana"]');
  await s.kare(2);
  d = await durumu();
  t.esit([d.anahtar, d.ids], ["BTCUSDT", ["k1"]], "Ana'ya geçince güncel çizimler geri gelir");

  // ─── Açık işlem varken sekme değişmez ──────────────────────────────────────
  const id1 = await s.calistir(() => sekmeKaydi().liste[0].id);
  await s.calistir((p) => { cizimler().push({ id: "l1", tur: "long", durum: "acik", n: [{ t: p.t, p: p.p }, { t: p.t + 3600, p: p.p * 1.01 }, { t: p.t + 3600, p: p.p * 0.99 }] }); }, sahne);
  t.esit(await s.calistir((id) => [sekmeGec(id), cizimAnahtari()], id1), [false, "BTCUSDT"], "açık işlem varken sekme değişmez");
  t.esit(await s.calistir(() => sekmeEkle()), null, "açık işlem varken yeni sekme açılmaz");
  await s.calistir(() => { cizimListesiYaz(cizimler().filter((c) => c.id !== "l1")); cizimKaydet(); });
  t.esit(await s.calistir((id) => sekmeGec(id), id1), true, "işlem kalkınca sekme değişir");

  // ─── Yeniden adlandırma ────────────────────────────────────────────────────
  await s.calistir(() => { window.prompt = () => "  Mayıs 2021 kırılım  "; });
  t.esit(await s.calistir((id) => [sekmeYenidenAdlandir(id), sekmeAdi()], id1), [true, "Mayıs 2021 kırılım"], "yeniden adlandırma (kırpılır)");

  // ─── Kapatma: çizimleri silinir, Ana'ya düşülür ────────────────────────────
  const anahtar1 = await s.calistir(() => cizimAnahtari());
  await s.ogeyeTikla(`#sekmeler [data-kapat="${id1}"]`);
  await s.kare(2);
  d = await durumu();
  t.esit([d.sekmeler, d.anahtar, d.ids], [[["Ana", "true"]], "BTCUSDT", ["k1"]], "sekme kapanınca Ana'ya dönülür");
  t.esit((await depoOku(s, DEPO.cizim))[anahtar1], undefined, "kapanan sekmenin çizimleri depodan silinir");
  t.esit((await depoOku(s, DEPO.ayar))?.sekmeler, undefined, "son sekme kapanınca ayardaki alan kalkar");
  t.esit(await s.calistir(() => sekmeKapat("ana")), false, "Ana kapatılamaz");

  // ─── Parite başına ─────────────────────────────────────────────────────────
  await s.calistir(() => sekmeEkle());
  t.esit(await s.calistir(() => [sekmeKaydi("BTCUSDT").liste.length, sekmeKaydi("SOLUSDT").liste.length]), [1, 0], "sekmeler parite başına");

  // ─── Yalıtım: sekme modülü patlarsa çizimler Ana'dan okunur ────────────────
  const eski = await s.calistir(() => { window.__ca = cizimAnahtari; return true; });
  t.dogru(eski, "hazırlık");
  t.esit(await s.calistir(() => {
    const o = window.hataBildir; window.hataBildir = () => {};
    window.cizimAnahtari = () => { throw new Error("deneme"); };
    try { return cizimler().map((c) => c.id); } finally { window.cizimAnahtari = window.__ca; window.hataBildir = o; }
  }), ["k1"], "sekme modülü hata verirse Ana'nın çizimleri");
};
