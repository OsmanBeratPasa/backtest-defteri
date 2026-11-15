"use strict";

// Defter: Stratejiler sekmesi. Yan yana karşılaştırma: süzgeç uygulanır, strateji seçimi hariç (seçili
// stratejiler vurgulu). Satıra tık stratejiyi sağ panelde açar (ad, kart, açıklama, kurallar, arşiv, silme).
// Strateji kaydı: { id, ad, kart, aciklama } + isteğe bağlı { kural, arsiv } (eski kayıtlarda yoktur).

let dfArsivGoster = false;

function dfStratejiSatirlari() {
  const liste = dfSuz(df.islemler, df.suzgec, df.varOlan, "strateji");
  const gruplar = new Map();
  for (const i of liste) {
    const a = dfStratejiAnahtari(i, df.varOlan);
    if (!gruplar.has(a)) gruplar.set(a, []);
    gruplar.get(a).push(i);
  }
  const satir = (anahtar, s) => ({ anahtar, s, ozet: dfOzet(gruplar.get(anahtar) || [], { sirali: true }) });
  const siraF = (a, b) => b.ozet.n - a.ozet.n || a.s.ad.localeCompare(b.s.ad, "tr");
  const aktif = df.stratejiler.filter((s) => !s.arsiv).map((s) => satir(String(s.id), s)).sort(siraF);
  const arsiv = df.stratejiler.filter((s) => s.arsiv).map((s) => satir(String(s.id), s)).sort(siraF);
  const yok = gruplar.has("yok") ? satir("yok", { ad: "Stratejisiz" }) : null;
  return { aktif, arsiv, yok, toplam: liste.length };
}

function dfStratejilerCiz() {
  const kap = $("#bolum-stratejiler");
  const { aktif, arsiv, yok, toplam } = dfStratejiSatirlari();
  const secili = df.suzgec.strateji;
  const satirHtml = ({ anahtar, s, ozet: o }, ek = "") => `
    <tr class="df-s-satir${secili.has(anahtar) ? " df-vurgulu" : ""}${ek}" data-strateji="${kacis(anahtar)}" tabindex="0">
      <th scope="row">
        <span class="df-s-ad">${kacis(s.ad)}${s.kart ? ` <span class="df-kart">${kacis(s.kart)}</span>` : ""}${s.arsiv ? ' <span class="df-etiket">arşivde</span>' : ""}</span>
        ${s.kural || s.aciklama ? `<span class="df-s-kural">${kacis(((s.kural || s.aciklama) + "").split("\n")[0])}</span>` : ""}
      </th>
      <td class="s">${o.n}${o.azOrnek ? ' <span class="df-az">az örnek</span>' : ""}</td>
      <td class="s">${fmtYuzde(o.kazanma)}</td>
      <td class="s ${dfRSinif(o.beklenti)}">${o.n ? fmtR(o.beklenti) : "—"}</td>
      <td class="s ${dfRSinif(o.netToplam)}">${o.n ? fmtR(o.netToplam) : "—"}</td>
      <td class="s">${dfPfYaz(o.pf)}</td>
      <td class="s ${o.dusus > 0.004 ? "zarar" : ""}">${o.n ? fmtR(-o.dusus) : "—"}</td>
      <td class="df-s-egri">${o.n > 1 ? `<canvas data-egri="${kacis(anahtar)}"></canvas>` : ""}</td>
    </tr>`;
  const bas = `<tr><th scope="col">Strateji</th><th scope="col" class="s">İşlem</th><th scope="col" class="s">Kazanma</th><th scope="col" class="s">Beklenti</th>
    <th scope="col" class="s">Net R</th><th scope="col" class="s">Profit factor</th><th scope="col" class="s">En büyük düşüş</th><th scope="col">Sermaye eğrisi</th></tr>`;
  const bos = !aktif.length && !arsiv.length;
  kap.innerHTML = `
    <div class="df-t-ust">
      <div class="df-t-bilgi"><span>Süzgeç uygulanır, strateji seçimi hariç: ${toplam} işlem.</span></div>
      <div class="df-t-sag">
        ${arsiv.length ? `<button type="button" class="dg dg-kucuk dg-sade" data-arsiv aria-pressed="${dfArsivGoster}">Arşivdekileri göster (${arsiv.length})</button>` : ""}
        <button type="button" class="dg dg-kucuk" data-yeni-strateji>Yeni strateji</button>
      </div>
    </div>
    ${bos && !yok ? `<div class="df-t-bos"><p>Henüz strateji yok. Strateji, işlemleri karşılaştırmanın birimidir: her kurulum ya da hipotez için bir tane aç.</p>
       <button type="button" class="dg dg-birincil" data-yeni-strateji>Yeni strateji</button></div>` : `
    <div class="df-s-kap">
      <table class="df-s-tablo">
        <thead>${bas}</thead>
        <tbody>
          ${aktif.map((x) => satirHtml(x)).join("")}
          ${yok ? satirHtml(yok, " df-s-yok") : ""}
          ${dfArsivGoster ? arsiv.map((x) => satirHtml(x, " df-s-arsiv")).join("") : ""}
        </tbody>
      </table>
      ${bos ? `<p class="df-s-not">Bütün işlemler stratejisiz. Yeni strateji açıp İşlemler sekmesinde işaretleyerek toplu atayabilirsin.</p>` : ""}
    </div>`}`;
  for (const c of kap.querySelectorAll("canvas[data-egri]")) {
    const a = c.dataset.egri;
    const satir = [...aktif, ...arsiv, yok].find((x) => x && x.anahtar === a);
    if (satir) dfMiniEgri(c, satir.ozet.egri);
  }
  if (!kap.dataset.dinliyor) {
    kap.dataset.dinliyor = "1";
    const ac = (tr) => {
      const a = tr.dataset.strateji;
      if (a === "yok") return dfSuzgecKur1({ strateji: "yok" });
      dfPanelAc({ tur: "strateji", id: a });
    };
    kap.addEventListener("click", (e) => {
      if (e.target.closest("[data-yeni-strateji]")) return dfPanelAc({ tur: "strateji", id: null });
      if (e.target.closest("[data-arsiv]")) { dfArsivGoster = !dfArsivGoster; return dfStratejilerCiz(); }
      const tr = e.target.closest("[data-strateji]");
      if (tr) ac(tr);
    });
    kap.addEventListener("keydown", (e) => {
      const tr = e.target.closest("[data-strateji]");
      if (tr && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); ac(tr); }
    });
  }
}
