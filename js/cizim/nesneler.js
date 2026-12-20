"use strict";

const NESNE_MODUL = "nesneler";
let nesnePaneli = null;

function nesneCizimeGit(c) {
  if (cizimGizliMi(c) || !durum.mumlar?.length) return;
  const r = gorunenDizi();
  if (r) {
    const j = zamandanDizi(c.n[0].t), yari = (r.to - r.from) / 2;
    diziyiGoster(j - yari, j + yari);
  }
  cizim.secili = c.id;
  acilirKutu.kapat();
  yenidenCiz();
}

function nesneSatiri(c) {
  const satir = blOge("li", "nesne-satir");
  const ad = cizimAdi(c), gorunur = !cizimGizliMi(c);
  const goster = blOge("button", "nesne-sec", { type: "button", title: ad,
    "aria-label": ad + " çizimine git", "aria-pressed": String(cizim.secili === c.id && gorunur) });
  goster.innerHTML = ikonSvg(cizim.turler[c.tur]?.ikon || CUBUK_IKON.nesne);
  goster.append(blOge("span", "", { yazi: ad }));
  goster.disabled = !gorunur;
  dinle(goster, "click", () => nesneCizimeGit(c), NESNE_MODUL);
  const adGirdi = blOge("input", "bl-girdi nesne-ad", { type: "text", maxlength: "60", "aria-label": ad + " adı" });
  adGirdi.value = ad;
  adGirdi.hidden = true;
  const adBitir = (kaydet) => {
    if (adGirdi.hidden) return;
    adGirdi.hidden = true;
    goster.hidden = false;
    const deger = adGirdi.value.trim();
    if (!kaydet || deger === ad || !cizimler().includes(c)) return;
    if (deger) c.ad = deger; else delete c.ad;
    cizimDegisti();
  };
  dinle(adGirdi, "blur", () => adBitir(true), NESNE_MODUL);
  dinle(adGirdi, "keydown", (e) => {
    if (e.key === "Enter") { e.preventDefault(); adBitir(true); }
  }, NESNE_MODUL);
  const adDugme = ikonDugme({
    ikon: CUBUK_IKON.kal, baslik: ad + " çizimini yeniden adlandır",
    tikla: () => { goster.hidden = true; adGirdi.hidden = false; adGirdi.focus(); adGirdi.select(); },
  });
  const gorunurluk = ikonDugme({
    ikon: CUBUK_IKON.gizle, baslik: ad + (c.gizli === true ? " çizimini göster" : " çizimini gizle"), aktif: c.gizli === true,
    tikla: () => {
      if (c.gizli === true) delete c.gizli;
      else { c.gizli = true; if (cizim.secili === c.id) cizim.secili = null; }
      cizimDegisti();
    },
  });
  gorunurluk.setAttribute("aria-pressed", String(c.gizli === true));
  const kilit = ikonDugme({ ikon: CUBUK_IKON.kilit, baslik: ad + (c.kilitli ? " çiziminin kilidini aç" : " çizimini kilitle"),
    aktif: !!c.kilitli, tikla: () => cizimKilidiDegistir(c) });
  kilit.setAttribute("aria-pressed", String(!!c.kilitli));
  const sil = ikonDugme({ ikon: CUBUK_IKON.sil, baslik: ad + " çizimini sil", tikla: () => cizimSil(c) });
  sil.disabled = cizimKilitliMi(c);
  satir.append(goster, adGirdi, adDugme, gorunurluk, kilit, sil);
  return satir;
}

function nesnePaneliniGuncelle() {
  if (!nesnePaneli) return;
  const cizimlerSirali = cizimler().filter((c) => cizimGrubuMu(c) && !(typeof korGizli === "function" && korGizli(c))).reverse();
  const onceki = nesnePaneli.satirlar, sonraki = new Map();
  for (const c of cizimlerSirali) {
    const k = onceki.get(c.id);
    const imza = JSON.stringify([cizimAdi(c), c.gizli === true, !!c.kilitli, cizimKilitliMi(c), cizimGizliMi(c), cizim.secili === c.id]);
    const yeni = k?.c === c && k.imza === imza ? k : { c, imza, el: nesneSatiri(c) };
    sonraki.set(c.id, yeni);
    if (k && k !== yeni) {
      const odak = [...k.el.children].indexOf(document.activeElement);
      k.el.replaceWith(yeni.el);
      if (odak >= 0) (yeni.el.children[odak].hidden ? yeni.el.children[2] : yeni.el.children[odak]).focus();
    }
  }
  for (const [id, k] of onceki) if (!sonraki.has(id)) k.el.remove();
  const liste = nesnePaneli.liste;
  let sira = liste.firstElementChild;
  for (const { el } of sonraki.values()) {
    if (el === sira) sira = sira.nextElementSibling;
    else liste.insertBefore(el, sira);
  }
  const bos = !sonraki.size;
  if (nesnePaneli.bos.hidden === bos) nesnePaneli.bos.hidden = !bos;
  nesnePaneli.satirlar = sonraki;
}

dinle("#araclar", "click", (e) => {
  const capa = e.target.closest("#nesne-dugme");
  if (!capa) return;
  const liste = blOge("ul", "nesne-liste", { "aria-label": "Çizimler" });
  const bos = blOge("p", "bl-not nesne-bos", { yazi: "Bu grafikte çizim yok." });
  const baslik = blOge("h2", "nesne-baslik", { yazi: "Nesne listesi" });
  const kap = blOge("div", "nesne-panel", { tabindex: "-1" }, [baslik, bos, liste]);
  if (acilirKutu.ac(capa, kap, {
    etiket: "Nesne listesi", hiza: "sol", yon: "ust", odak: kap,
    kapaninca: () => { nesnePaneli = null; capa.setAttribute("aria-expanded", "false"); },
  })) {
    nesnePaneli = { liste, bos, satirlar: new Map() };
    nesnePaneliniGuncelle();
    acilirKutu.konumla();
    capa.setAttribute("aria-expanded", "true");
  }
}, NESNE_MODUL);

olay.dinle("cizim", nesnePaneliniGuncelle, NESNE_MODUL);
olay.dinle("kor", nesnePaneliniGuncelle, NESNE_MODUL);

modulHazir("nesneler");
