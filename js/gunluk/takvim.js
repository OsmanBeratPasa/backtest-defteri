"use strict";

// Takvim: aylık ızgara. Her günde o gün açılan kapalı işlemlerin net R'si ve işlem sayısı; renk yalnızca
// kâr/zarar. Sağdaki sütun haftanın toplamıdır (tıklamak Özet'te o haftayı açar). Güne tıklamak yan panelde
// o günü açar. Süzgecin tamamı (tarih aralığı dahil) uygulanır.

function gnTakvimHucresi(c) {
  const bugun = c.gun === gnBugun();
  const secili = gn.panel.kip === "gun" && gn.panel.gun === c.gun;
  const ton = c.n ? (c.netR > 0.004 ? " gn-hucre-art" : c.netR < -0.004 ? " gn-hucre-eks" : " gn-hucre-notr") : "";
  const sayi = c.n + c.acik;
  const ad = `${gnFmtGun(c.gun)}${sayi ? `, ${sayi} işlem` : ""}${c.n ? ", " + fmtR(c.netR) : ""}${c.not ? ", gün notu var" : ""}`;
  return `<button type="button" class="gn-hucre${c.buAy ? "" : " gn-hucre-disari"}${ton}${bugun ? " gn-hucre-bugun" : ""}${secili ? " gn-secili" : ""}"
      data-is="gun-ac" data-gun="${c.gun}" aria-label="${gnK(ad)}">
    <span class="gn-hucre-ust"><span class="gn-hucre-gun m-sayi">${Number(c.gun.slice(8))}</span>${c.not ? `<span class="gn-hucre-not" title="Gün notu var">not</span>` : ""}</span>
    ${c.n ? `<span class="gn-hucre-r m-sayi ${gnRenk(c.netR)}">${fmtR(c.netR)}</span>` : ""}
    ${sayi ? `<span class="gn-hucre-n">${gnIslemSayisi(sayi, c.acik)}</span>` : ""}
  </button>`;
}

gnKayit.gorunum.takvim = {
  ad: "Takvim",
  ciz(kap) {
    const ay = gn.takvimAy;
    const islemler = gnSuzulmus();
    const haftalar = gnTakvim(ay, islemler, gnDepo.veri.gunNotlari);
    const ayIst = gnIstatistik(gnSuz(islemler, gnDonemAraligi({ tur: "ay", ay })));
    const haftaHucresi = (h) => {
      const ist = gnIstatistik(gnSuz(islemler, gnDonemAraligi({ tur: "hafta", bas: h[0].gun })));
      return `<button type="button" class="gn-hucre gn-hucre-hafta" data-is="takvim-hafta" data-bas="${h[0].gun}" aria-label="${gnK(gnFmtHafta(h[0].gun))} haftasının özeti">
        ${ist.n ? `<span class="gn-hucre-r m-sayi ${gnRenk(ist.toplamR)}">${fmtR(ist.toplamR)}</span><span class="gn-hucre-n">${ist.n} kapalı</span>` : `<span class="gn-hucre-n">—</span>`}
      </button>`;
    };
    kap.innerHTML = `<div class="gn-takvim">
      <div class="gn-bolum-bas">
        <div class="gn-ay-secici">
          <button type="button" class="gn-dugme gn-dugme-ikon" data-is="takvim-ay" data-n="-1" aria-label="Önceki ay">‹</button>
          <h2>${gnFmtAy(ay)}</h2>
          <button type="button" class="gn-dugme gn-dugme-ikon" data-is="takvim-ay" data-n="1" aria-label="Sonraki ay">›</button>
          ${ay !== gnAy(gnBugun()) ? `<button type="button" class="gn-dugme gn-dugme-sade" data-is="takvim-ay" data-n="0">Bu ay</button>` : ""}
        </div>
        <div class="gn-ay-ozet m-sayi">${ayIst.n
          ? `<span>${ayIst.n} kapalı işlem</span><span>kazanma ${gnFmtOran(ayIst.kazanma)}</span><b class="${gnRenk(ayIst.toplamR)}">${fmtR(ayIst.toplamR)}</b>`
          : `<span class="gn-soluk">Bu ay kapanmış işlem yok</span>`}</div>
      </div>
      <div class="gn-izgara" role="grid">
        ${GN_GUN_KISA.map((g) => `<span class="gn-izgara-bas">${g}</span>`).join("")}<span class="gn-izgara-bas">Hafta</span>
        ${haftalar.map((h) => h.map(gnTakvimHucresi).join("") + haftaHucresi(h)).join("")}
      </div>
    </div>`;
  },
};

Object.assign(gnIsler, {
  "takvim-ay"(el) {
    const n = Number(el.dataset.n);
    gn.takvimAy = n ? gnAyEkle(gn.takvimAy, n) : gnAy(gnBugun());
    gnAnaCiz();
  },
  "takvim-hafta"(el) {
    gn.donem = { ...gn.donem, tur: "hafta", bas: el.dataset.bas };
    gnIsler.gorunum({ dataset: { gorunum: "ozet" } });
  },
});

modulHazir("gunluk-takvim");
