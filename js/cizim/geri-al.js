"use strict";

// Çizimlerde geri al / ileri al (Tur 22). Ctrl+Z son çizim değişikliğini geri alır (taşıma, boyutlandırma, silme,
// ekleme, stil); Ctrl+Y ya da Ctrl+Shift+Z ileri alır. js/cizim/cekirdek.js'teki cizimKaydet her kayıttan sonra
// cizimGecmisi.degisti()'yi çağırır; burada başka bir dosyaya dokunulmaz.
//
// Nasıl: etkin listenin (parite ya da "parite~sekme", cizimAnahtariBul) son kaydedilmiş hâli JSON olarak tutulur.
// Bir kayıttan sonra (aynı görevdeki bütün kayıtlar tek adım sayılsın diye bir sonraki görevde) liste o hâlden farklıysa
// eski hâl geri alma yığınına girer. Geri alınca eski hâl listeye yazılır, o anki hâl ileri alma yığınına.
//
// Long/Short (grup "islem") geçmişe girmez ve geri almadan etkilenmez: işlem defterle, stop/hedef denetimiyle bağlı;
// geri alma onları açıp kapatmamalı. Anlık görüntü yalnız "cizim" grubundaki çizimlerden oluşur; geri alınınca
// listedeki işlemler olduğu gibi kalır. Köşe köşe çizim sürerken Ctrl+Z son köşeyi siler (fare.js), burası karışmaz.
// Ortak kapsama bıraktığı adlar gg / GG_ ile başlar (ve cizimGecmisi).

const GG_EN_COK = 100; // anahtar başına adım

const ggCizimGrubu = (c) => cizim.turler[c?.tur]?.grup !== "islem";
const ggGoruntu = (liste) => JSON.stringify((liste || []).filter(ggCizimGrubu));

const cizimGecmisi = {
  son: new Map(),      // anahtar → son kaydedilmiş görüntü (JSON)
  geri: new Map(),     // anahtar → [görüntü, …]
  ileri: new Map(),
  bekliyor: false,

  _yigin(harita, k) { if (!harita.has(k)) harita.set(k, []); return harita.get(k); },

  // Var olan bütün listelerin şimdiki hâli başlangıç sayılır (yığınlar silinmez).
  tanit() {
    for (const [k, liste] of Object.entries(cizim.depo || {})) {
      if (Array.isArray(liste) && !cizimGecmisi.son.has(k)) cizimGecmisi.son.set(k, ggGoruntu(liste));
    }
  },

  degisti() {
    if (cizimGecmisi.bekliyor) return;
    cizimGecmisi.bekliyor = true;
    setTimeout(guvenli("geri-al", () => { cizimGecmisi.bekliyor = false; cizimGecmisi.kontrol(); }), 0);
  },

  // Etkin listenin şimdiki hâli son kaydedilenden farklıysa eski hâl geri alma yığınına girer.
  kontrol() {
    const k = cizimAnahtariBul(), simdi = ggGoruntu(cizimler());
    const once = cizimGecmisi.son.has(k) ? cizimGecmisi.son.get(k) : "[]"; // yeni sekme boş başlar
    if (simdi === once) return;
    const g = cizimGecmisi._yigin(cizimGecmisi.geri, k);
    g.push(once);
    if (g.length > GG_EN_COK) g.shift();
    cizimGecmisi.ileri.set(k, []);
    cizimGecmisi.son.set(k, simdi);
  },

  // yon: "geri" | "ileri". Dönen: yapıldı mı.
  uygula(yon) {
    if (cizimGecmisi.bekliyor) { cizimGecmisi.bekliyor = false; cizimGecmisi.kontrol(); } // yarım kalan kaydı işle
    if (typeof cizimlerKilitli === "function" && cizimlerKilitli()) { bildir("Çizimler kilitli: önce kilidi aç.", "warning"); return false; }
    const k = cizimAnahtariBul();
    const kaynak = cizimGecmisi._yigin(yon === "geri" ? cizimGecmisi.geri : cizimGecmisi.ileri, k);
    const hedef = cizimGecmisi._yigin(yon === "geri" ? cizimGecmisi.ileri : cizimGecmisi.geri, k);
    if (!kaynak.length) return false;
    const goruntu = kaynak.pop(), simdi = ggGoruntu(cizimler());
    hedef.push(simdi);
    const islemler = cizimler().filter((c) => !ggCizimGrubu(c));
    cizimListesiYaz([...JSON.parse(goruntu), ...islemler]);
    cizimGecmisi.son.set(k, goruntu);
    if (cizim.secili && !cizimler().some((c) => c.id === cizim.secili)) cizim.secili = null;
    kayit.yaz(CIZIM_ANAHTARI, cizim.depo); // cizimKaydet değil: geçmişe yeni adım yazılmasın
    yenidenCiz();
    return true;
  },
};

cizimGecmisi.tanit();
olay.dinle("kurulum", () => cizimGecmisi.tanit(), "geri-al");

dinle(document, "keydown", (e) => {
  if (!(e.ctrlKey || e.metaKey) || e.altKey) return;
  const tus = e.key?.toLowerCase();
  const geri = tus === "z" && !e.shiftKey, ileri = tus === "y" || (tus === "z" && e.shiftKey);
  if (!geri && !ileri) return;
  if (e.target.closest?.("input, select, textarea, [contenteditable]") || (typeof bilesenAcik === "function" && bilesenAcik())) return;
  if (typeof kisayolOzel !== "undefined" && Object.hasOwn(kisayolOzel, geri ? "geri" : "ileri")) return; // özel tuş varken eski tuş ölü
  if (cizim.yapim || cizim.surukle) return; // çizim sürerken (köşe geri alma fare.js'te)
  e.preventDefault();
  cizimGecmisi.uygula(geri ? "geri" : "ileri");
}, "geri-al");

modulHazir("geri-al");
