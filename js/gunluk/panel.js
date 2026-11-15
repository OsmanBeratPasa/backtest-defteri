"use strict";

// Yan panelin kipleri (form hariç, o js/gunluk/form.js'te):
//   gun    seçili günün notu, o günün işlemleri, açık işlemler (varsayılan kip; panel hiç boş kalmaz)
//   detay  tek işlem: sayılar, R cetveli, plan, karar, hatalar, ders, ekran görüntüleri; Kapat / Düzenle / Sil
//   ayar   hesap bakiyeleri, para birimi, yedek (JSON, CSV, içe aktarma), kendi hata etiketlerin
//   ice    içe aktarılacak yedeğin özeti; birleştir ya da değiştir (onaylı)
// Onaylar sayfa içindedir (tarayıcının confirm() kutusu kullanılmaz).

const gnPanelBas = (sol, baslik, alt = "", sag = "") =>
  `<div class="gn-panel-bas">${sol}<div class="gn-panel-baslik"><h2>${baslik}</h2>${alt ? `<span>${alt}</span>` : ""}</div>${sag}</div>`;
const gnGeriDugmesi = (is, ek = "") => `<button type="button" class="gn-dugme gn-dugme-ikon" data-is="${is}" ${ek} aria-label="Geri">‹</button>`;

function gnMiniSatir(i, { kapat = false } = {}) {
  const h = gnIslemHesapla(i);
  return `<li class="gn-mini">
    <button type="button" class="gn-mini-dugme" data-is="islem-ac" data-id="${gnK(i.id)}">
      <span class="m-sayi gn-soluk">${gnFmtSaat(i.girisZamani)}</span><b>${gnK(i.parite)}</b>${gnYonEtiketi(i.yon)}
      <span class="gn-mini-r m-sayi ${h.acik ? "gn-acik-yazi" : gnRenk(h.netR)}">${h.acik ? "açık" : fmtR(h.netR)}</span>
    </button>
    ${kapat ? `<button type="button" class="gn-dugme gn-dugme-kucuk" data-is="islem-kapat" data-id="${gnK(i.id)}">Kapat</button>` : ""}
  </li>`;
}

// ─── Gün ─────────────────────────────────────────────────────────────────────
gnKayit.panel.gun = {
  ciz(p, { gun, odak }) {
    const g = gun || gnBugun();
    gn.panel.gun = g;
    const hepsi = gnDepo.veri.islemler;
    const bugunku = hepsi.filter((i) => gnGun(i.girisZamani) === g).sort(gnGirisSirasi);
    const acik = hepsi.filter((i) => i.cikis == null && gnGun(i.girisZamani) !== g).sort(gnGirisSirasi);
    const kapali = bugunku.map(gnIslemHesapla).filter((h) => !h.acik);
    const net = kapali.reduce((t, h) => t + h.netR, 0);
    const not = gnDepo.veri.gunNotlari[g]?.metin || "";
    p.innerHTML = gnPanelBas(
      `<button type="button" class="gn-dugme gn-dugme-ikon" data-is="gun-kaydir" data-n="-1" aria-label="Önceki gün">‹</button>`,
      g === gnBugun() ? "Bugün" : gnGunAdi(g), gnFmtGun(g),
      `<button type="button" class="gn-dugme gn-dugme-ikon" data-is="gun-kaydir" data-n="1" aria-label="Sonraki gün">›</button>`) +
    `<div class="gn-panel-ic">
      <section class="gn-panel-bolum">
        <div class="gn-bolum-bas"><h3><label for="gn-gun-notu">Gün notu</label></h3><span class="gn-soluk" id="gn-not-durum"></span></div>
        <textarea id="gn-gun-notu" class="gn-girdi" rows="5" data-girdi="gun-notu" data-degisim="gun-notu" data-gun="${g}"
          placeholder="Piyasa görüşün, bugün neden işlem almadın, ruh hâlin…">${gnK(not)}</textarea>
        <p class="gn-ipucu">Yazdıkça kaydedilir. İşlem almadığın gün de bir kayıttır.</p>
      </section>
      <section class="gn-panel-bolum">
        <div class="gn-bolum-bas"><h3>${g === gnBugun() ? "Bugünün işlemleri" : "Bu günün işlemleri"}</h3>
          ${kapali.length ? `<b class="m-sayi ${gnRenk(net)}">${fmtR(net)}</b>` : ""}</div>
        ${bugunku.length ? `<ol class="gn-minler">${bugunku.map((i) => gnMiniSatir(i, { kapat: i.cikis == null })).join("")}</ol>` : `<p class="gn-soluk">Bu gün işlem yok.</p>`}
        <button type="button" class="gn-dugme" data-is="yeni-islem" data-gun="${g}">${g === gnBugun() ? "Yeni işlem" : "Bu güne işlem ekle"}</button>
      </section>
      ${acik.length ? `<section class="gn-panel-bolum"><div class="gn-bolum-bas"><h3>Açık işlemler</h3><span class="gn-soluk">${acik.length}</span></div>
        <ol class="gn-minler">${acik.map((i) => gnMiniSatir(i, { kapat: true })).join("")}</ol></section>` : ""}
    </div>`;
    if (odak === "not") {
      const t = document.getElementById("gn-gun-notu");
      t.focus(); t.setSelectionRange(t.value.length, t.value.length);
      gn.panel.odak = null;
    }
  },
};

gnGirdiIsleri["gun-notu"] = (el, e) => {
  const gun = el.dataset.gun;
  const yaz = () => {
    if (gnDepo.notYaz(gun, el.value)) {
      const d = document.getElementById("gn-not-durum");
      if (d && el.isConnected) d.textContent = "Kaydedildi " + gnSimdi().slice(11);
    }
  };
  if (e.type === "change") { gnErteleBitir(); yaz(); } else gnErtele("not:" + gun, yaz, 600);
};

// ─── Detay ───────────────────────────────────────────────────────────────────
function gnResimSeridi(i, an) {
  const l = i.resimler.filter((r) => r.an === an);
  if (!l.length) return "";
  return `<div class="gn-resimler"><span class="gn-etiket">${an === "giris" ? "Giriş anı" : "Çıkış anı"}</span>
    <div class="gn-kucukler">${l.map((r) => `<button type="button" class="gn-kucuk" data-is="resim-ac" data-id="${gnK(i.id)}" data-resim="${gnK(r.id)}" aria-label="${an === "giris" ? "Giriş" : "Çıkış"} anı ekran görüntüsünü büyüt">
      <img alt="" data-kucuk-id="${gnK(r.id)}"></button>`).join("")}</div></div>`;
}
// Küçük resimleri depodan yükler (panel çizildikten sonra).
function gnKucukleriYukle(kap) {
  kap.querySelectorAll("img[data-kucuk-id]").forEach((img) => {
    gnResim.kucukAdres(img.dataset.kucukId).then((adres) => {
      if (adres) img.src = adres; else img.closest(".gn-kucuk")?.classList.add("gn-kucuk-yok");
    }).catch(() => img.closest(".gn-kucuk")?.classList.add("gn-kucuk-yok"));
  });
}

gnKayit.panel.detay = {
  ciz(p, { islemId, silOnay }) {
    const i = gnDepo.islemBul(islemId);
    if (!i) { gn.panel = { kip: "gun", gun: gn.panel.gun || gnBugun() }; return gnKayit.panel.gun.ciz(p, gn.panel); }
    const h = gnIslemHesapla(i);
    const satir = (ad, deger, sinif = "") => `<dt>${ad}</dt><dd class="m-sayi ${sinif}">${deger}</dd>`;
    const kalite = i.girisKalite ? `<span class="gn-puan" aria-label="${i.girisKalite} / 5">${[1, 2, 3, 4, 5].map((k) => `<i class="${k <= i.girisKalite ? "gn-dolu" : ""}"></i>`).join("")}</span> ${i.girisKalite}/5` : "—";
    const yazi = (ad, metin) => (metin.trim() ? `<div class="gn-yazi"><span class="gn-etiket">${ad}</span><p>${gnK(metin)}</p></div>` : "");
    const strateji = gnStratejiAdi(i);
    p.innerHTML = gnPanelBas(gnGeriDugmesi("gun-ac", `data-gun="${gnGun(i.girisZamani)}"`),
      `${gnK(i.parite)} ${gnYonEtiketi(i.yon)}`, `${gnFmtZaman(i.girisZamani)}${i.hesap ? `, ${GN_HESAP_ADI[i.hesap]}` : ""}`) +
    `<div class="gn-panel-ic">
      <section class="gn-panel-bolum gn-detay-sonuc">
        <div class="gn-detay-buyuk">
          ${h.acik ? `<span class="gn-acik-yazi gn-buyuk-sayi">Açık</span><span class="gn-soluk">planlanan R:R ${gnFmtRR(h.planRR)}</span>`
            : `<span class="gn-buyuk-sayi m-sayi ${gnRenk(h.netR)}">${fmtR(h.netR)}</span><span class="m-sayi ${gnRenk(h.pnl)}">${h.pnl != null ? gnFmtTutar(h.pnl) : ""}</span>`}
        </div>
        ${gnRCetveli(h, { buyuk: true })}
        <div class="gn-cetvel-olcek m-sayi" aria-hidden="true"><span style="left:${(1 / 6) * 100}%">−1R</span><span style="left:${(2 / 6) * 100}%">0</span><span style="left:${(4 / 6) * 100}%">+2R</span><span style="left:100%">+4R</span></div>
        ${h.maliyetCevrilemedi ? `<p class="gn-ipucu">Maliyet R'ye çevrilemedi: pozisyon büyüklüğü yok. Net R maliyetsiz.</p>` : ""}
      </section>
      <section class="gn-panel-bolum"><dl class="gn-sayilar">
        ${satir("Giriş", fmtFiyat(i.giris))}${satir("İlk stop", fmtFiyat(i.stop))}
        ${satir("Hedef", fmtFiyat(i.hedef))}${satir("Çıkış", fmtFiyat(i.cikis))}
        ${satir("Planlanan R:R", gnFmtRR(h.planRR))}${satir("Brüt R", fmtR(h.brutR), gnRenk(h.brutR))}
        ${satir("Miktar", i.miktar != null ? fmtFiyat(i.miktar) : "—")}${satir("Risk", h.riskTutar != null ? `${gnFmtTutar(h.riskTutar, false)}${h.riskYuzde != null ? ` <span class="gn-soluk">${gnFmtYuzde(h.riskYuzde)}</span>` : ""}` : "—")}
        ${satir("Maliyet", h.maliyet != null ? `${gnFmtTutar(h.maliyet, false)}${h.maliyetR != null ? ` <span class="gn-soluk">${GN_IKI.format(h.maliyetR)}R</span>` : ""}` : "—")}${satir("Süre", gnFmtSure(h.sure))}
        ${satir("Çıkış zamanı", gnFmtZamanKisa(i.cikisZamani))}${satir("Zaman dilimi", gnK(i.zd || "—"))}
        ${satir("Strateji", gnK(strateji || "—"))}${satir("Hesap", GN_HESAP_ADI[i.hesap] || "—")}
      </dl></section>
      <section class="gn-panel-bolum">
        <h3>Plan</h3>
        ${yazi("Neden giriyorum", i.planNeden) + yazi("Geçersizlik", i.planGecersizlik) || `<p class="gn-soluk">Plan yazılmamış.</p>`}
      </section>
      <section class="gn-panel-bolum">
        <h3>Karar</h3>
        <dl class="gn-sayilar gn-sayilar-tek">
          ${satir("Plana uydum mu", GN_UYUM_ADI[i.planaUyum] || "—")}${satir("Giriş kalitesi", kalite)}${satir("Duygu durumu", GN_DUYGU_ADI[i.duygu] || "—")}
        </dl>
        ${i.hatalar.length ? `<div class="gn-cipler">${i.hatalar.map((e) => `<span class="gn-cip">${gnK(e)}</span>`).join("")}</div>` : ""}
        ${yazi("Ders", i.ders)}
      </section>
      ${i.resimler.length ? `<section class="gn-panel-bolum"><h3>Ekran görüntüleri</h3>${gnResimSeridi(i, "giris")}${gnResimSeridi(i, "cikis")}</section>` : ""}
    </div>
    <div class="gn-panel-alt">${silOnay
      ? `<p class="gn-onay-metni">Bu işlem${i.resimler.length ? ` ve ${i.resimler.length} ekran görüntüsü` : ""} kalıcı olarak silinecek.</p>
         <div class="gn-dugmeler"><button type="button" class="gn-dugme gn-dugme-tehlike" data-is="islem-sil-onay">Evet, sil</button>
         <button type="button" class="gn-dugme" data-is="islem-sil-vazgec">Vazgeç</button></div>`
      : `<div class="gn-dugmeler">${h.acik ? `<button type="button" class="gn-dugme gn-dugme-ana" data-is="islem-kapat" data-id="${gnK(i.id)}">Kapat</button>` : ""}
         <button type="button" class="gn-dugme" data-is="islem-duzenle">Düzenle</button>
         <button type="button" class="gn-dugme gn-dugme-sade gn-sag" data-is="islem-sil">Sil</button></div>`}</div>`;
    gnKucukleriYukle(p);
  },
};

// ─── Ayarlar ve yedek ────────────────────────────────────────────────────────
gnKayit.panel.ayar = {
  ciz(p) {
    const a = gnDepo.ayar;
    const son = a.sonYedek ? new Date(a.sonYedek) : null;
    const kendi = gnDepo.veri.etiketler;
    p.innerHTML = gnPanelBas(gnGeriDugmesi("panel-gun"), "Yedek ve ayarlar") +
    `<div class="gn-panel-ic">
      <section class="gn-panel-bolum">
        <h3>Hesap bakiyesi</h3>
        <p class="gn-ipucu">Risk yüzdesi bununla hesaplanır. Bakiye değişince eski işlemler değişmez; her işlem kendi anındaki bakiyeyi saklar.</p>
        <div class="gn-izgara-2">
          ${GN_HESAPLAR.map((h) => `<label class="gn-alan"><span class="gn-etiket">${GN_HESAP_ADI[h]}</span>
            <input class="gn-girdi m-sayi" inputmode="decimal" data-degisim="ayar-bakiye" data-hesap="${h}" value="${gnGirdiSayi(a.bakiye[h], 2)}" placeholder="10000"></label>`).join("")}
          <label class="gn-alan"><span class="gn-etiket">Para birimi</span>
            <input class="gn-girdi" data-degisim="ayar-para" value="${gnK(a.paraBirimi)}" maxlength="8" placeholder="USD"></label>
        </div>
      </section>
      <section class="gn-panel-bolum">
        <h3>Yedek</h3>
        <p class="gn-ipucu">Kayıtlar yalnızca bu tarayıcıda duruyor; "site verilerini temizle" hepsini siler. Haftada bir yedek al, dosyayı OneDrive'a koy.</p>
        <p>${son ? `Son yedek: <span class="m-sayi">${gnFmtZaman(gnSimdi(son))}</span>` : "Henüz yedek alınmadı."}</p>
        <div class="gn-dugmeler gn-dugmeler-dikey">
          <button type="button" class="gn-dugme gn-dugme-ana" data-is="yedek-al">Yedeği indir (JSON, resimler dahil)</button>
          <button type="button" class="gn-dugme" data-is="csv-al" ${gnDepo.veri.islemler.length ? "" : "disabled"}>İşlemleri CSV olarak indir</button>
          <button type="button" class="gn-dugme" data-is="ice-aktar">Yedekten içe aktar…</button>
        </div>
        <p class="gn-ipucu" id="gn-depo-sayilar">${gnDepo.veri.islemler.length} işlem, ${Object.keys(gnDepo.veri.gunNotlari).length} gün notu, ${Object.keys(gnDepo.veri.haftalar).length} haftalık değerlendirme</p>
      </section>
      <section class="gn-panel-bolum">
        <h3>Kendi hata etiketlerin</h3>
        ${kendi.length ? `<ul class="gn-etiket-listesi">${kendi.map((e) => `<li><span class="gn-cip">${gnK(e)}</span>
          <button type="button" class="gn-dugme gn-dugme-sade gn-dugme-kucuk" data-is="etiket-sil" data-etiket="${gnK(e)}">Kaldır</button></li>`).join("")}</ul>
          <p class="gn-ipucu">Kaldırmak eski işlemlerdeki etiketi silmez, yalnızca formdaki listeden çıkarır.</p>`
          : `<p class="gn-soluk">Henüz yok. İşlem formundaki "Etiket ekle" ile eklenir.</p>`}
      </section>
    </div>`;
    gnResim.sayi().then((n) => {
      const el = document.getElementById("gn-depo-sayilar");
      if (el && n) el.textContent += `, ${n} resim`;
    }).catch(() => {});
  },
};

gnGirdiIsleri["ayar-bakiye"] = (el) => {
  const x = gnOkuSayi(el.value);
  if (Number.isNaN(x) || (x != null && x <= 0)) { el.setAttribute("aria-invalid", "true"); bildir("Bakiye sıfırdan büyük bir sayı olmalı.", "warning"); return; }
  el.removeAttribute("aria-invalid");
  gnDepo.ayarYaz({ bakiye: { ...gnDepo.ayar.bakiye, [el.dataset.hesap]: x } });
  el.value = gnGirdiSayi(x, 2);
  bildir(`${GN_HESAP_ADI[el.dataset.hesap]} bakiyesi kaydedildi.`);
  olay.yay("gn:veri");   // boş durumdaki "bakiyeyi gir" adımı tamamlandı görünsün (fare bırakılınca çizilir)
};
gnGirdiIsleri["ayar-para"] = (el) => {
  gnDepo.ayarYaz({ paraBirimi: el.value });
  el.value = gnDepo.ayar.paraBirimi;
  olay.yay("gn:veri");
};

// ─── İçe aktarma ─────────────────────────────────────────────────────────────
gnKayit.panel.ice = {
  ciz(p, d) {
    const bas = gnPanelBas(gnGeriDugmesi("panel-ayar"), "Yedekten içe aktar", d.dosya ? gnK(d.dosya.name) : "");
    if (d.hata) {
      p.innerHTML = bas + `<div class="gn-panel-ic"><p class="gn-hata-metni">${gnK(d.hata)}</p>
        <button type="button" class="gn-dugme" data-is="ice-aktar">Başka dosya seç</button></div>`;
      return;
    }
    if (!d.cozum) {
      p.innerHTML = bas + `<div class="gn-panel-ic"><p class="gn-soluk">Dosya okunuyor…</p></div>`;
      const dosya = d.dosya;
      gnYedekOku(dosya).then(({ cozum, ozet }) => {
        if (gn.panel.dosya !== dosya) return;
        Object.assign(gn.panel, { cozum, ozet });
        gnPanelCiz();
      }).catch((e) => {
        if (gn.panel.dosya !== dosya) return;
        gn.panel.hata = e.message;
        gnPanelCiz();
      });
      return;
    }
    const o = d.ozet, b = o.birlesik;
    const tarih = o.tarih ? gnFmtZaman(gnSimdi(new Date(o.tarih))) : "bilinmiyor";
    p.innerHTML = bas + `<div class="gn-panel-ic">
      <section class="gn-panel-bolum">
        <p>Yedeğin alındığı an: <span class="m-sayi">${tarih}</span></p>
        <table class="gn-tablo gn-tablo-dar"><thead><tr><th></th><th>Yedekte</th><th>Şu an</th></tr></thead><tbody>
          <tr><td>İşlem</td><td class="m-sayi">${o.islem}</td><td class="m-sayi">${o.mevcutIslem}</td></tr>
          <tr><td>Gün notu</td><td class="m-sayi">${o.not}</td><td class="m-sayi">${o.mevcutNot}</td></tr>
          <tr><td>Haftalık değerlendirme</td><td class="m-sayi">${o.hafta}</td><td class="m-sayi">${Object.keys(gnDepo.veri.haftalar).length}</td></tr>
          <tr><td>Ekran görüntüsü</td><td class="m-sayi">${o.resim}</td><td class="m-sayi" id="gn-ice-resim">…</td></tr>
        </tbody></table>
        ${o.bozuk ? `<p class="gn-ipucu">${o.bozuk} kayıt okunamadı ve alınmayacak.</p>` : ""}
      </section>
      ${d.onay ? `<section class="gn-panel-bolum gn-onay">
          <p class="gn-onay-metni">Şu anki ${o.mevcutIslem} işlem, ${o.mevcutNot} gün notu ve bütün ekran görüntüleri silinip yerine yedektekiler gelecek. Bu geri alınamaz.</p>
          <div class="gn-dugmeler"><button type="button" class="gn-dugme gn-dugme-tehlike" data-is="ice-uygula" data-kip="degistir">Evet, değiştir</button>
          <button type="button" class="gn-dugme" data-is="ice-onay-vazgec">Vazgeç</button></div></section>`
        : `<section class="gn-panel-bolum">
          <h3>Birleştir</h3>
          <p class="gn-ipucu">Yedektekiler eklenir, şu ankiler kalır. Aynı işlem iki yerde varsa en son düzenlenen alınır.
            Sonuç: ${b.yeni} yeni işlem, ${b.guncellenen} güncellenen${b.korunan ? `, ${b.korunan} aynen kalan` : ""}; ${b.notYeni + b.notGuncellenen} gün notu.</p>
          <button type="button" class="gn-dugme gn-dugme-ana" data-is="ice-uygula" data-kip="birlestir">Birleştir</button>
        </section>
        <section class="gn-panel-bolum">
          <h3>Değiştir</h3>
          <p class="gn-ipucu">Şu anki her şey silinir, yerine yedektekiler gelir. Başka bir bilgisayardan taşırken ya da temiz bir geri yüklemede.</p>
          <button type="button" class="gn-dugme" data-is="ice-degistir">Değiştir…</button>
        </section>`}
    </div>`;
    gnResim.sayi().then((n) => { const el = document.getElementById("gn-ice-resim"); if (el) el.textContent = n; })
      .catch(() => { const el = document.getElementById("gn-ice-resim"); if (el) el.textContent = "—"; });
  },
};

// ─── İşler ───────────────────────────────────────────────────────────────────
Object.assign(gnIsler, {
  "gun-kaydir"(el) {
    gnErteleBitir();
    gnPanelAc("gun", { gun: gnGunEkle(gn.panel.gun || gnBugun(), Number(el.dataset.n)) });
  },
  "islem-duzenle"() { gnPanelAc("form", { islemId: gn.panel.islemId, gun: gn.panel.gun }); },
  "islem-kapat"(el) { gnPanelAc("form", { islemId: el.dataset.id, kapat: true, gun: gn.panel.gun }); },
  "islem-sil"() { gn.panel.silOnay = true; gnPanelCiz(); document.querySelector('[data-is="islem-sil-onay"]')?.focus(); },
  "islem-sil-vazgec"() { gn.panel.silOnay = false; gnPanelCiz(); },
  async "islem-sil-onay"() {
    const i = gnDepo.islemBul(gn.panel.islemId);
    if (!i || !gnDepo.islemSil(i.id)) return;
    gnResim.sil(i.resimler.map((r) => r.id)).catch((e) => bildir("Resimler silinemedi: " + e.message, "warning"));
    bildir("İşlem silindi.");
    gnPanelAc("gun", { gun: gnGun(i.girisZamani) });
  },
  "csv-al"() { gnCsvIndir(gnDepo.veri.islemler); },
  "etiket-sil"(el) { gnDepo.etiketSil(el.dataset.etiket); gnPanelCiz(); },
  "ice-degistir"() { gn.panel.onay = true; gnPanelCiz(); },
  "ice-onay-vazgec"() { gn.panel.onay = false; gnPanelCiz(); },
  async "ice-uygula"(el) {
    const kip = el.dataset.kip;
    el.disabled = true;
    try {
      const s = await gnYedekUygula(gn.panel.cozum, kip);
      bildir(`${kip === "degistir" ? "Yedek yüklendi" : "Yedek birleştirildi"}: ${s.islem} işlem, ${s.resim} resim eklendi.`);
      gn.panel = { kip: "gun", gun: gnBugun() };
      gnCiz();
    } catch (e) {
      el.disabled = false;
      bildir(e.message, "error");
    }
  },
});

modulHazir("gunluk-panel");
