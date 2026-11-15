"use strict";

// Özet: seçili dönemin (hafta / ay / tümü) sayıları, R cinsinden sermaye eğrisi (tuval), hataların ve duygu
// durumlarının R'ye etkisi, stratejiye göre döküm ve haftalık değerlendirme. Süzgeç uygulanır; dönem süzgecin
// tarih aralığıyla kesişir. Yalnızca kapalı işlemler sayılır (plana uyum hariç: plan girişte bellidir).

function gnDonemEtiketi(d) {
  if (d.tur === "hafta") return gnFmtHafta(d.bas);
  if (d.tur === "ay") return gnFmtAy(d.ay);
  return "Bütün kayıtlar";
}

function gnOzetKarosu(ad, deger, alt = "", sinif = "") {
  return `<div class="gn-karo"><span class="gn-karo-ad">${ad}</span><span class="gn-karo-deger m-sayi ${sinif}">${deger}</span><span class="gn-karo-alt m-sayi">${alt}</span></div>`;
}

function gnHataTablosu(ist, islemler) {
  if (!ist.hatalar.length) return `<p class="gn-soluk">Bu dönemde hata etiketli kapalı işlem yok.</p>`;
  const kapali = islemler.filter((i) => i.cikis != null);
  const temiz = kapali.filter((i) => !i.hatalar.length);
  const temizR = temiz.reduce((t, i) => t + gnIslemHesapla(i).netR, 0);
  const enBuyuk = Math.max(...ist.hatalar.map((h) => Math.abs(h.toplamR)), Math.abs(temizR), 0.01);
  const satir = (ad, n, r, ek = "") => `<li class="gn-cubuk-satir${ek}">
      <span class="gn-cubuk-ad">${gnK(ad)}</span><span class="gn-cubuk-n m-sayi">${n}</span>
      <span class="gn-cubuk-iz"><i class="${r < -0.004 ? "gn-eks-zemin" : r > 0.004 ? "gn-art-zemin" : "gn-notr-zemin"}" style="width:${(Math.abs(r) / enBuyuk) * 100}%"></i></span>
      <span class="gn-cubuk-r m-sayi ${gnRenk(r)}">${fmtR(r)}</span></li>`;
  return `<ol class="gn-cubuklar">${ist.hatalar.map((h) => satir(h.etiket, h.n, h.toplamR)).join("")}
    ${temiz.length ? satir("Hatasız işlemler", temiz.length, temizR, " gn-cubuk-karsi") : ""}</ol>`;
}

function gnDuyguTablosu(ist) {
  const m = new Map(ist.duygular.map((d) => [d.duygu, d]));
  if (!m.size) return `<p class="gn-soluk">Bu dönemde duygu durumu yazılmış kapalı işlem yok.</p>`;
  const enBuyuk = Math.max(...ist.duygular.map((d) => Math.abs(d.ortR)), 0.01);
  return `<ol class="gn-cubuklar gn-cubuklar-iki">${GN_DUYGULAR.map((k) => {
    const d = m.get(k);
    const r = d?.ortR;
    const yan = r == null ? "" : `<i class="${r < -0.004 ? "gn-eks-zemin gn-sola" : r > 0.004 ? "gn-art-zemin" : "gn-notr-zemin"}" style="width:${(Math.abs(r) / enBuyuk) * 50}%"></i>`;
    return `<li class="gn-cubuk-satir${d ? "" : " gn-cubuk-bos"}"><span class="gn-cubuk-ad">${GN_DUYGU_ADI[k]}</span>
      <span class="gn-cubuk-n m-sayi">${d ? d.n : "—"}</span><span class="gn-cubuk-iz gn-cubuk-iz-orta">${yan}</span>
      <span class="gn-cubuk-r m-sayi ${gnRenk(r)}">${r == null ? "" : fmtR(r)}</span></li>`;
  }).join("")}</ol>`;
}

function gnStratejiTablosu(islemler) {
  const d = gnDokum(islemler, gnStratejiAnahtari);
  if (!d.length) return `<p class="gn-soluk">Kapanmış işlem yok.</p>`;
  return `<table class="gn-tablo"><thead><tr><th>Strateji</th><th>İşlem</th><th>Kazanma</th><th>Beklenti</th><th>Toplam</th></tr></thead>
    <tbody>${d.map(({ ornek, ist }) => `<tr><td>${gnK(gnStratejiAdi(ornek) || "Stratejisiz")}</td>
      <td class="m-sayi">${ist.n}</td><td class="m-sayi">${gnFmtOran(ist.kazanma)}</td>
      <td class="m-sayi ${gnRenk(ist.beklenti)}">${fmtR(ist.beklenti)}</td><td class="m-sayi ${gnRenk(ist.toplamR)}">${fmtR(ist.toplamR)}</td></tr>`).join("")}</tbody></table>`;
}

function gnHaftaDegerlendirme(bas, ist, islemler) {
  const h = gnDepo.veri.haftalar[bas] || { enIyi: "", enPahali: "", degisiklik: "" };
  const buHafta = bas === gnHaftaBasi(gnBugun());
  const notSayisi = Object.keys(gnDepo.veri.gunNotlari).filter((g) => g >= bas && g <= gnGunEkle(bas, 6)).length;
  const pahali = ist.hatalar.find((x) => x.toplamR < -0.004);
  const alan = (ad, soru, ipucu) => `<label class="gn-alan"><span class="gn-etiket">${soru}</span>
    <textarea class="gn-girdi" rows="2" data-girdi="hafta" data-degisim="hafta" data-alan="${ad}" placeholder="${ipucu}">${gnK(h[ad])}</textarea></label>`;
  return `<section class="gn-bolum gn-hafta" id="gn-hafta">
    <div class="gn-bolum-bas"><h2>${buHafta ? "Bu haftayı değerlendir" : "Haftayı değerlendir"}</h2><span class="gn-soluk" id="gn-hafta-durum"></span></div>
    <p class="gn-hafta-sayilar m-sayi">
      <span>${islemler.length} işlem</span><span>${ist.n} kapalı</span>
      ${ist.n ? `<b class="${gnRenk(ist.toplamR)}">${fmtR(ist.toplamR)}</b><span>kazanma ${gnFmtOran(ist.kazanma)}</span>` : ""}
      ${ist.uyum.cevapli ? `<span>plana uyum ${gnFmtOran(ist.uyum.oran)}</span>` : ""}
      <span>${notSayisi} gün notu</span>
      ${pahali ? `<span>en çok götüren: ${gnK(pahali.etiket)} <b class="gn-eks">${fmtR(pahali.toplamR)}</b></span>` : ""}
    </p>
    <div class="gn-hafta-sorular">
      ${alan("enIyi", "Bu haftanın en iyi kararı", "Kuralına uyduğun, sabrettiğin, girmediğin bir an…")}
      ${alan("enPahali", "En pahalı hata", pahali ? `Sayılara göre: ${gnK(pahali.etiket)}. Neden oldu?` : "Ne oldu, neden oldu?")}
      ${alan("degisiklik", "Gelecek hafta tek değişiklik", "Tek, ölçülebilir bir şey")}
    </div>
  </section>`;
}

// Sermaye eğrisi: x işlem sırası (çıkış sırasıyla), y birikimli net R. Renkler CSS değişkenlerinden (tema).
function gnEgriCiz(tuval, egri) {
  const kap = tuval.parentElement;
  const g = kap.clientWidth, y = kap.clientHeight;
  if (!g || !y) return;
  const o = window.devicePixelRatio || 1;
  tuval.width = Math.round(g * o); tuval.height = Math.round(y * o);
  tuval.style.width = g + "px"; tuval.style.height = y + "px";
  const ctx = tuval.getContext("2d");
  ctx.setTransform(o, 0, 0, o, 0, 0);
  ctx.clearRect(0, 0, g, y);
  const css = getComputedStyle(document.documentElement);
  const v = (ad) => css.getPropertyValue(ad).trim();
  const noktalar = [0, ...egri.map((e) => e.toplam)];
  const enAz = Math.min(0, ...noktalar), enCok = Math.max(0, ...noktalar);
  const pay = (enCok - enAz) * 0.08 || 1;
  const ust = enCok + pay, alt = enAz - pay;
  const sol = 56, sag = 12, ustP = 10, altP = 22;
  const X = (k) => sol + (noktalar.length < 2 ? 0 : (k * (g - sol - sag)) / (noktalar.length - 1));
  const Y = (r) => ustP + ((ust - r) * (y - ustP - altP)) / (ust - alt);
  ctx.font = `11px ${v("--m-yazi-tipi")}`;
  ctx.fillStyle = v("--m-yazi2");
  ctx.textBaseline = "middle";
  ctx.textAlign = "right";
  // Yatay kılavuzlar: üst, sıfır, alt.
  for (const r of [...new Set([enCok, 0, enAz])]) {
    ctx.strokeStyle = v("--m-cizgi");
    ctx.lineWidth = 1;
    ctx.setLineDash(r === 0 ? [4, 4] : []);
    ctx.beginPath(); ctx.moveTo(sol, Math.round(Y(r)) + 0.5); ctx.lineTo(g - sag, Math.round(Y(r)) + 0.5); ctx.stroke();
    ctx.fillText(fmtR(r).replace("R", " R"), sol - 8, Y(r));
  }
  ctx.setLineDash([]);
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  ctx.fillText("işlem 0", sol, y - 6);
  ctx.textAlign = "right";
  ctx.fillText(String(egri.length), g - sag, y - 6);
  // Alan ve çizgi (tek vurgu rengi).
  const vurgu = v("--m-vurgu");
  ctx.beginPath();
  noktalar.forEach((r, k) => (k ? ctx.lineTo(X(k), Y(r)) : ctx.moveTo(X(k), Y(r))));
  ctx.lineTo(X(noktalar.length - 1), Y(0)); ctx.lineTo(X(0), Y(0)); ctx.closePath();
  ctx.globalAlpha = 0.12; ctx.fillStyle = vurgu; ctx.fill(); ctx.globalAlpha = 1;
  ctx.beginPath();
  noktalar.forEach((r, k) => (k ? ctx.lineTo(X(k), Y(r)) : ctx.moveTo(X(k), Y(r))));
  ctx.strokeStyle = vurgu; ctx.lineWidth = 2; ctx.lineJoin = "round"; ctx.stroke();
  // Her işlem bir nokta: kâr/zarar rengi (renk yalnızca bunun için).
  if (egri.length <= 120) {
    egri.forEach((e, k) => {
      ctx.beginPath(); ctx.arc(X(k + 1), Y(e.toplam), 2.5, 0, Math.PI * 2);
      ctx.fillStyle = e.r > 0.004 ? v("--m-kazanc") : e.r < -0.004 ? v("--m-zarar") : v("--m-yazi2");
      ctx.fill();
    });
  }
}

let gnEgriGozcu = null;

gnKayit.gorunum.ozet = {
  ad: "Özet",
  ciz(kap) {
    const d = gn.donem;
    const islemler = gnSuz(gnSuzulmus(), gnDonemAraligi(d));
    const ist = gnIstatistik(islemler);
    const sekme = (tur, ad) => `<button type="button" role="tab" data-is="donem-tur" data-tur="${tur}" aria-selected="${d.tur === tur}">${ad}</button>`;
    const okVar = d.tur !== "tumu";
    const simdiki = d.tur === "hafta" ? gnHaftaBasi(gnBugun()) === d.bas : d.tur === "ay" ? gnAy(gnBugun()) === d.ay : true;
    const kucuk = ist.n > 0 && ist.n < ORNEKLEM_ESIGI;
    const pnl = ist.n - ist.pnlEksik > 0 ? gnFmtTutar(ist.pnl) + (ist.pnlEksik ? `, ${ist.pnlEksik} işlemde miktar yok` : "") : "";
    kap.innerHTML = `<div class="gn-ozet">
      <div class="gn-bolum-bas gn-donem">
        <div class="gn-sekmeler gn-sekmeler-kucuk" role="tablist" aria-label="Dönem">${sekme("hafta", "Hafta")}${sekme("ay", "Ay")}${sekme("tumu", "Tümü")}</div>
        <div class="gn-ay-secici">
          ${okVar ? `<button type="button" class="gn-dugme gn-dugme-ikon" data-is="donem-kaydir" data-n="-1" aria-label="Önceki dönem">‹</button>` : ""}
          <h2>${gnDonemEtiketi(d)}</h2>
          ${okVar ? `<button type="button" class="gn-dugme gn-dugme-ikon" data-is="donem-kaydir" data-n="1" aria-label="Sonraki dönem">›</button>` : ""}
          ${!simdiki ? `<button type="button" class="gn-dugme gn-dugme-sade" data-is="donem-kaydir" data-n="0">${d.tur === "hafta" ? "Bu hafta" : "Bu ay"}</button>` : ""}
        </div>
        ${gnSuzgecAcik() ? `<span class="gn-soluk">süzgeç uygulanıyor</span>` : ""}
      </div>
      ${kucuk ? `<p class="gn-not-satiri">${ist.n} kapalı işlem: ${ORNEKLEM_ESIGI} işlemin altında sonuç şanstan ayırt edilemez, sayıları eğilim olarak oku.</p>` : ""}
      <div class="gn-karolar">
        ${gnOzetKarosu("Net R", ist.n ? fmtR(ist.toplamR) : "—", ist.n ? `${ist.n} kapalı${ist.acik ? `, ${ist.acik} açık sayılmadı` : ""}` : ist.acik ? `${ist.acik} açık işlem` : "kapanmış işlem yok", gnRenk(ist.toplamR))}
        ${gnOzetKarosu("Kazanma oranı", gnFmtOran(ist.kazanma), ist.n ? `${ist.kazanan} kazanç, ${ist.kaybeden} kayıp` : "")}
        ${gnOzetKarosu("Beklenti", fmtR(ist.beklenti), "işlem başına net R", gnRenk(ist.beklenti))}
        ${gnOzetKarosu("Ort. kazanç / kayıp", `<span class="gn-art">${fmtR(ist.ortKazanc)}</span> <span class="gn-soluk">/</span> <span class="gn-eks">${fmtR(ist.ortKayip)}</span>`, "kazanan ve kaybeden işlem başına")}
        ${gnOzetKarosu("En uzun kayıp serisi", ist.n ? String(ist.enUzunKayip) : "—", "art arda kaybeden")}
        ${gnOzetKarosu("Plana uyum", gnFmtOran(ist.uyum.oran), ist.uyum.cevapli ? `${ist.uyum.cevapli} cevaptan ${ist.uyum.evet} evet, ${ist.uyum.kismen} kısmen` : "cevap yok")}
      </div>
      <section class="gn-bolum">
        <div class="gn-bolum-bas"><h2>Sermaye eğrisi</h2><span class="gn-soluk m-sayi">${ist.n ? `en büyük düşüş <b class="gn-eks">${fmtR(-ist.enBuyukDusus)}</b>${pnl ? `<span class="gn-ayrac"></span>${pnl}` : ""}` : ""}</span></div>
        ${ist.n ? `<div class="gn-egri"><canvas id="gn-egri" aria-label="Birikimli net R, ${ist.n} işlem, son değer ${fmtR(ist.toplamR)}" role="img"></canvas></div>`
          : `<p class="gn-soluk">Bu dönemde kapanmış işlem yok; eğri ilk kapanan işlemle başlar.</p>`}
      </section>
      <div class="gn-iki-sutun">
        <section class="gn-bolum"><div class="gn-bolum-bas"><h2>Hatalar ne kadar götürdü</h2><span class="gn-soluk">toplam net R</span></div>${gnHataTablosu(ist, islemler)}</section>
        <section class="gn-bolum"><div class="gn-bolum-bas"><h2>Duyguya göre</h2><span class="gn-soluk">ortalama net R</span></div>${gnDuyguTablosu(ist)}</section>
      </div>
      <section class="gn-bolum"><div class="gn-bolum-bas"><h2>Stratejiye göre</h2></div>${gnStratejiTablosu(islemler)}</section>
      ${d.tur === "hafta" ? gnHaftaDegerlendirme(d.bas, ist, islemler)
        : `<section class="gn-bolum gn-hafta-cagri"><p>Haftalık değerlendirme hafta görünümünde.</p>
           <button type="button" class="gn-dugme" data-is="donem-tur" data-tur="hafta" data-bugun="1">Bu haftayı değerlendir</button></section>`}
    </div>`;
    const tuval = document.getElementById("gn-egri");
    gnEgriGozcu?.disconnect();
    if (tuval) {
      const ciz = guvenli("gunluk-ozet", () => { if (tuval.isConnected) gnEgriCiz(tuval, ist.egri); });
      ciz();
      gnEgriGozcu = new ResizeObserver(() => requestAnimationFrame(ciz));
      gnEgriGozcu.observe(tuval.parentElement);
    }
  },
};

Object.assign(gnIsler, {
  "donem-tur"(el) {
    gnErteleBitir();
    const bugun = gnBugun();
    gn.donem = { ...gn.donem, tur: el.dataset.tur };
    if (el.dataset.bugun) gn.donem.bas = gnHaftaBasi(bugun);
    gnAnaCiz();
    if (el.dataset.bugun) document.getElementById("gn-hafta")?.scrollIntoView({ block: "start" });
  },
  "donem-kaydir"(el) {
    gnErteleBitir();
    const n = Number(el.dataset.n), d = gn.donem, bugun = gnBugun();
    if (d.tur === "hafta") d.bas = n ? gnGunEkle(d.bas, 7 * n) : gnHaftaBasi(bugun);
    else if (d.tur === "ay") d.ay = n ? gnAyEkle(d.ay, n) : gnAy(bugun);
    gnAnaCiz();
  },
});

// Haftalık değerlendirme yazarken kaydedilir (yarım saniye sonra); kutudan çıkınca hemen.
gnGirdiIsleri.hafta = (el, e) => {
  const bas = gn.donem.bas, alan = el.dataset.alan;
  const yaz = () => {
    gnDepo.haftaYaz(bas, { [alan]: el.value }, { sessiz: true });
    const d = document.getElementById("gn-hafta-durum");
    if (d) d.textContent = "Kaydedildi " + gnSimdi().slice(11);
  };
  if (e.type === "change") { gnErteleBitir(); yaz(); } else gnErtele("hafta:" + bas + ":" + alan, yaz);
};

modulHazir("gunluk-ozet");
