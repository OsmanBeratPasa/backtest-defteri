"use strict";

// Akış: gün gün gruplanmış işlemler ve gün notları, en yeni gün üstte. Her satırda R cetveli (plan ve sonuç
// aynı ölçekte), satıra tıklamak işlemi yan panelde açar; gün başlığına tıklamak o günü (notuyla) açar.

function gnAkisSatiri(i) {
  const h = gnIslemHesapla(i);
  const secili = (gn.panel.kip === "detay" || gn.panel.kip === "form") && gn.panel.islemId === i.id;
  const alt = [gnStratejiAdi(i), i.zd, GN_HESAP_ADI[i.hesap]].filter(Boolean).map((x) => `<span>${gnK(x)}</span>`).join("");
  const etiket = i.hatalar.slice(0, 2).map((e) => `<span class="gn-cip gn-cip-kucuk">${gnK(e)}</span>`).join("") +
    (i.hatalar.length > 2 ? `<span class="gn-soluk">+${i.hatalar.length - 2}</span>` : "");
  const sonuc = h.acik
    ? `<span class="gn-satir-r gn-acik-yazi">açık</span>`
    : `<span class="gn-satir-r m-sayi ${gnRenk(h.netR)}">${fmtR(h.netR)}</span>`;
  return `<li><button type="button" class="gn-satir${secili ? " gn-secili" : ""}" data-is="islem-ac" data-id="${gnK(i.id)}"${secili ? ' aria-current="true"' : ""}>
    <span class="gn-satir-saat m-sayi">${gnFmtSaat(i.girisZamani)}</span>
    <span class="gn-satir-ana"><span class="gn-satir-ust"><b>${gnK(i.parite)}</b>${gnYonEtiketi(i.yon)}</span><span class="gn-satir-alt">${alt}</span></span>
    <span class="gn-satir-etiket">${etiket}${i.resimler.length ? `<span class="gn-soluk" title="${i.resimler.length} ekran görüntüsü">${i.resimler.length} resim</span>` : ""}</span>
    ${gnRCetveli(h)}
    ${sonuc}
  </button></li>`;
}

function gnAkisGunu({ gun, islemler, not }) {
  const kapali = islemler.map(gnIslemHesapla).filter((h) => !h.acik);
  const net = kapali.reduce((t, h) => t + h.netR, 0);
  const acik = islemler.length - kapali.length;
  const secili = gn.panel.kip === "gun" && gn.panel.gun === gun;
  const ozet = islemler.length
    ? `<span>${gnIslemSayisi(islemler.length, acik)}</span>${kapali.length ? `<b class="m-sayi ${gnRenk(net)}">${fmtR(net)}</b>` : ""}`
    : `<span>İşlem yok</span>`;
  return `<section class="gn-gun${secili ? " gn-secili" : ""}" data-gun="${gun}">
    <header class="gn-gun-bas">
      <button type="button" class="gn-gun-ad" data-is="gun-ac" data-gun="${gun}">${gnFmtGun(gun, { yil: gun.slice(0, 4) !== gnBugun().slice(0, 4) })} <span>${gun === gnBugun() ? "Bugün" : gnGunAdi(gun)}</span></button>
      <span class="gn-gun-ozet">${ozet}</span>
    </header>
    ${not ? `<button type="button" class="gn-gun-notu" data-is="gun-ac" data-gun="${gun}" data-odak="not">${gnK(not.metin)}</button>` : ""}
    ${islemler.length ? `<ol class="gn-satirlar">${islemler.map(gnAkisSatiri).join("")}</ol>` : ""}
  </section>`;
}

gnKayit.gorunum.akis = {
  ad: "Akış",
  ciz(kap) {
    const gruplar = gnAkis(gnSuzulmus(), gnSuzgecAcik() && (gn.filtre.hesap || gn.filtre.strateji || gn.filtre.parite || gn.filtre.yon) ? {} : gnDepo.veri.gunNotlari, gn.filtre);
    if (!gruplar.length) {
      kap.innerHTML = `<div class="gn-bos-kucuk"><p>Bu süzgeçle eşleşen kayıt yok.</p>
        <button type="button" class="gn-dugme" data-is="suzgec-temizle">Süzgeci temizle</button></div>`;
      return;
    }
    kap.innerHTML = `<div class="gn-akis">${gruplar.map(gnAkisGunu).join("")}</div>`;
  },
};

modulHazir("gunluk-akis");
