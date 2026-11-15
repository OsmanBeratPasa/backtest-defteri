"use strict";

// Defter: Çözümleme sekmesi ve küçük eğriler. Kütüphane yok: hepsi <canvas> (ısı tablosu HTML tablosu).
// Renkler css/masa.css değişkenlerinden okunur; tema değişince yeniden çizilir. Hepsi süzgece uyar; ısı tablosu
// parite ve zaman dilimi seçimini uygulamaz (gezinme tablosu: seçili olan vurgulu, tıklamak süzgeci kurar).

const DF_AZ_GRUP = 5; // bu sayının altındaki grup soluk çizilir

function dfRenkler() {
  const s = getComputedStyle(document.documentElement), g = (a) => s.getPropertyValue(a).trim();
  return {
    zemin: g("--m-zemin"), cizgi: g("--m-cizgi"), yazi: g("--m-yazi"), yazi2: g("--m-yazi2"), vurgu: g("--m-vurgu"),
    kar: g("--m-kazanc"), zarar: g("--m-zarar"), font: g("--m-yazi-tipi") || "system-ui, sans-serif",
  };
}
function dfSaydam(renk, a) {
  const m = /^#([0-9a-f]{6})$/i.exec(renk);
  if (!m) return renk;
  const n = parseInt(m[1], 16);
  return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`;
}
function dfTuval(c, yukseklik) {
  const dpr = window.devicePixelRatio || 1, w = Math.max(10, c.clientWidth), h = yukseklik ?? Math.max(10, c.clientHeight);
  if (c.width !== Math.round(w * dpr) || c.height !== Math.round(h * dpr)) { c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); }
  const ctx = c.getContext("2d");
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);
  return { ctx, w, h };
}
// Okunaklı eksen adımları (1, 2, 5 × 10^k).
function dfAdimlar(min, max, hedef = 4) {
  if (!(max > min)) return [min];
  const ham = (max - min) / hedef, us = 10 ** Math.floor(Math.log10(ham)), o = ham / us;
  const adim = (o < 1.5 ? 1 : o < 3.5 ? 2 : o < 7.5 ? 5 : 10) * us;
  const sonuc = [];
  for (let v = Math.ceil(min / adim) * adim; v <= max + adim * 1e-9; v += adim) sonuc.push(Math.round(v / adim) * adim);
  return sonuc;
}
const dfREksen = (v) => (Math.abs(v) < 1e-9 ? "0" : (v > 0 ? "+" : "−") + DF_ONDALIK1.format(Math.abs(v)) + "R");
function dfYazi(ctx, r, boyut = 11, agirlik = 400) { ctx.font = `${agirlik} ${boyut}px ${r.font}`; }

// ─── Küçük eğri (özet şeridi, strateji karşılaştırması) ──────────────────────
function dfMiniEgri(c, egri) {
  const r = dfRenkler(), { ctx, w, h } = dfTuval(c);
  if (egri.length < 2) return;
  let min = 0, max = 0;
  for (const v of egri) { if (v < min) min = v; if (v > max) max = v; }
  const ar = max - min || 1, x = (k) => 1 + (k * (w - 2)) / (egri.length - 1), y = (v) => 2 + ((max - v) * (h - 4)) / ar;
  ctx.strokeStyle = dfSaydam(r.yazi2, 0.5);
  ctx.setLineDash([2, 2]);
  ctx.beginPath(); ctx.moveTo(0, Math.round(y(0)) + 0.5); ctx.lineTo(w, Math.round(y(0)) + 0.5); ctx.stroke();
  ctx.setLineDash([]);
  ctx.strokeStyle = egri[egri.length - 1] >= 0 ? r.kar : r.zarar;
  ctx.lineWidth = 1.25;
  ctx.lineJoin = "round";
  ctx.beginPath();
  // Çok noktada her piksele en çok bir nokta düşsün (aynı görünüş, daha az iş).
  const adim = Math.max(1, Math.floor(egri.length / (w * 2)));
  for (let k = 0; k < egri.length; k += adim) k ? ctx.lineTo(x(k), y(egri[k])) : ctx.moveTo(x(k), y(egri[k]));
  ctx.lineTo(x(egri.length - 1), y(egri[egri.length - 1]));
  ctx.stroke();
}

// ─── Sermaye eğrisi ──────────────────────────────────────────────────────────
const DF_EGRI_PAY = { sol: 52, sag: 12, ust: 10, alt: 24 };
function dfEgriCiz(c, liste, ozet, vurgu = null) {
  const r = dfRenkler(), { ctx, w, h } = dfTuval(c), P = DF_EGRI_PAY;
  const egri = ozet.egri, n = egri.length - 1, z = dfZirveler(egri);
  let min = 0, max = 0;
  for (const v of egri) { if (v < min) min = v; if (v > max) max = v; }
  const pay = (max - min || 1) * 0.06;
  min -= pay; max += pay;
  const gw = w - P.sol - P.sag, gh = h - P.ust - P.alt;
  const x = (k) => P.sol + (n ? (k * gw) / n : gw / 2), y = (v) => P.ust + ((max - v) * gh) / (max - min);
  dfYazi(ctx, r, 11);
  // Yatay ızgara ve R etiketleri.
  ctx.textAlign = "right"; ctx.textBaseline = "middle";
  for (const v of dfAdimlar(min, max, 4)) {
    const yy = Math.round(y(v)) + 0.5;
    ctx.strokeStyle = Math.abs(v) < 1e-9 ? dfSaydam(r.yazi2, 0.6) : r.cizgi;
    ctx.setLineDash(Math.abs(v) < 1e-9 ? [4, 3] : []);
    ctx.beginPath(); ctx.moveTo(P.sol, yy); ctx.lineTo(w - P.sag, yy); ctx.stroke();
    ctx.fillStyle = r.yazi2;
    ctx.fillText(dfREksen(v), P.sol - 8, yy);
  }
  ctx.setLineDash([]);
  // Düşüş bölgeleri: o ana kadarki zirve ile eğri arası. En büyük düşüş daha koyu.
  const bolge = (bas, son, a) => {
    ctx.fillStyle = dfSaydam(r.zarar, a);
    ctx.beginPath();
    for (let k = bas; k <= son; k++) k === bas ? ctx.moveTo(x(k), y(z[k])) : ctx.lineTo(x(k), y(z[k]));
    for (let k = son; k >= bas; k--) ctx.lineTo(x(k), y(egri[k]));
    ctx.closePath(); ctx.fill();
  };
  bolge(0, n, 0.09);
  if (ozet.dusus > 0) bolge(ozet.dususBas, ozet.dususSon, 0.16);
  // Eğri.
  ctx.strokeStyle = r.vurgu; ctx.lineWidth = 1.6; ctx.lineJoin = "round";
  ctx.beginPath();
  for (let k = 0; k <= n; k++) k ? ctx.lineTo(x(k), y(egri[k])) : ctx.moveTo(x(k), y(egri[k]));
  ctx.stroke();
  // Alt eksen: işlem sırası, uçlarda tarih.
  ctx.fillStyle = r.yazi2; ctx.textBaseline = "top";
  if (n) {
    ctx.textAlign = "left"; ctx.fillText(dfTarihYaz(liste[0].tarih), P.sol, h - P.alt + 7);
    ctx.textAlign = "right"; ctx.fillText(dfTarihYaz(liste[n - 1].tarih), w - P.sag, h - P.alt + 7);
    ctx.textAlign = "center";
    for (const k of dfAdimlar(0, n, Math.max(2, Math.floor(gw / 140)))) if (k > n * 0.08 && k < n * 0.92) ctx.fillText(`${k}. işlem`, x(k), h - P.alt + 7);
  }
  // Fare: işaretli işlem.
  if (vurgu != null && vurgu >= 1 && vurgu <= n) {
    const xx = Math.round(x(vurgu)) + 0.5;
    ctx.strokeStyle = dfSaydam(r.yazi, 0.35); ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(xx, P.ust); ctx.lineTo(xx, h - P.alt); ctx.stroke();
    ctx.fillStyle = r.vurgu;
    ctx.beginPath(); ctx.arc(x(vurgu), y(egri[vurgu]), 3.5, 0, Math.PI * 2); ctx.fill();
  }
  return { indeks: (px) => Math.max(1, Math.min(n, Math.round(((px - P.sol) / gw) * n))) };
}

// ─── Çubuklar (gruba göre beklenti) ──────────────────────────────────────────
// gruplar: [{ ad, g: { n, beklenti } | undefined, adRenk? }]. Boş grup çizilmez ama yeri durur.
function dfCubukCiz(c, gruplar, { etiketAraligi = 1 } = {}) {
  const r = dfRenkler(), { ctx, w, h } = dfTuval(c);
  const P = { sol: 44, sag: 8, ust: 16, alt: 30 };
  const degerler = gruplar.filter((x) => x.g).map((x) => x.g.beklenti);
  let min = Math.min(0, ...degerler), max = Math.max(0, ...degerler);
  if (max - min < 0.5) { max = Math.max(max, 0.25); min = Math.min(min, -0.25); }
  const pay = (max - min) * 0.12;
  min -= pay; max += pay;
  const gw = w - P.sol - P.sag, gh = h - P.ust - P.alt, yer = gw / gruplar.length;
  const y = (v) => P.ust + ((max - v) * gh) / (max - min);
  dfYazi(ctx, r, 11);
  ctx.textAlign = "right"; ctx.textBaseline = "middle";
  for (const v of dfAdimlar(min, max, 3)) {
    const yy = Math.round(y(v)) + 0.5;
    ctx.strokeStyle = Math.abs(v) < 1e-9 ? dfSaydam(r.yazi2, 0.6) : r.cizgi;
    ctx.beginPath(); ctx.moveTo(P.sol, yy); ctx.lineTo(w - P.sag, yy); ctx.stroke();
    ctx.fillStyle = r.yazi2; ctx.fillText(dfREksen(v), P.sol - 6, yy);
  }
  const genis = Math.max(2, Math.min(48, yer * 0.62)), degerYazisi = yer >= 38;
  gruplar.forEach((gr, k) => {
    const cx = P.sol + yer * (k + 0.5);
    if (gr.g) {
      const b = gr.g.beklenti, y0 = y(0), y1 = y(b);
      ctx.globalAlpha = gr.g.n < DF_AZ_GRUP ? 0.38 : 1;
      ctx.fillStyle = b >= 0 ? r.kar : r.zarar;
      ctx.fillRect(Math.round(cx - genis / 2), Math.min(y0, y1), Math.round(genis), Math.max(1, Math.abs(y1 - y0)));
      ctx.globalAlpha = 1;
      if (degerYazisi) {
        ctx.fillStyle = r.yazi; ctx.textAlign = "center"; ctx.textBaseline = b >= 0 ? "bottom" : "top";
        ctx.fillText(fmtR(b), cx, b >= 0 ? y1 - 3 : y1 + 3);
      }
    }
    if (k % etiketAraligi === 0) {
      ctx.textAlign = "center"; ctx.textBaseline = "top";
      ctx.fillStyle = gr.adRenk ? r[gr.adRenk] : r.yazi2;
      ctx.fillText(gr.ad, cx, h - P.alt + 5);
      ctx.fillStyle = dfSaydam(r.yazi2, 0.8);
      dfYazi(ctx, r, 10);
      ctx.fillText(gr.g ? String(gr.g.n) : "0", cx, h - P.alt + 18);
      dfYazi(ctx, r, 11);
    }
  });
}

// ─── R dağılımı ──────────────────────────────────────────────────────────────
function dfHistogramCiz(c, netler) {
  const r = dfRenkler(), { ctx, w, h } = dfTuval(c), H = dfHistogram(netler);
  const P = { sol: 34, sag: 8, ust: 10, alt: 22 };
  const enCok = Math.max(1, ...H.sayilar), adet = H.sayilar.length;
  const gw = w - P.sol - P.sag, gh = h - P.ust - P.alt, yer = gw / adet;
  const sol = H.bas, sag = H.bas + adet * H.genislik, x = (v) => P.sol + ((v - sol) / (sag - sol)) * gw;
  const y = (n) => P.ust + gh - (n / enCok) * gh;
  dfYazi(ctx, r, 11);
  ctx.textAlign = "right"; ctx.textBaseline = "middle";
  for (const v of dfAdimlar(0, enCok, 3)) {
    if (v !== Math.round(v)) continue;
    const yy = Math.round(y(v)) + 0.5;
    ctx.strokeStyle = r.cizgi; ctx.beginPath(); ctx.moveTo(P.sol, yy); ctx.lineTo(w - P.sag, yy); ctx.stroke();
    ctx.fillStyle = r.yazi2; ctx.fillText(String(v), P.sol - 6, yy);
  }
  H.sayilar.forEach((n, k) => {
    if (!n) return;
    const bas = H.bas + k * H.genislik;
    ctx.fillStyle = bas >= 0 ? r.kar : r.zarar;
    ctx.fillRect(Math.round(P.sol + k * yer) + 1, y(n), Math.max(1, Math.round(yer) - 2), P.ust + gh - y(n));
  });
  // Sıfır çizgisi ve tam R etiketleri.
  ctx.textAlign = "center"; ctx.textBaseline = "top";
  const etiketAdim = Math.max(1, Math.ceil((sag - sol) / Math.max(1, gw / 44)));
  for (let v = Math.ceil(sol); v <= sag + 1e-9; v++) {
    if (v % etiketAdim !== 0) continue;
    ctx.fillStyle = r.yazi2; ctx.fillText(dfREksen(v), x(v), h - P.alt + 6);
  }
  if (sol < 0 && sag > 0) {
    ctx.strokeStyle = dfSaydam(r.yazi, 0.5); ctx.setLineDash([3, 3]);
    ctx.beginPath(); ctx.moveTo(Math.round(x(0)) + 0.5, P.ust); ctx.lineTo(Math.round(x(0)) + 0.5, h - P.alt); ctx.stroke();
    ctx.setLineDash([]);
  }
  return H;
}

// ─── Süreye karşı R ──────────────────────────────────────────────────────────
const DF_SURE_ADIMLARI = [[900, "15 dk"], [3600, "1 sa"], [14400, "4 sa"], [86400, "1 gün"], [604800, "1 hafta"], [2592000, "30 gün"]];
function dfSacilimCiz(c, liste) {
  const r = dfRenkler(), { ctx, w, h } = dfTuval(c);
  const P = { sol: 44, sag: 12, ust: 10, alt: 22 };
  const noktalar = liste.filter((i) => i.sure != null);
  if (!noktalar.length) return 0;
  const sureler = noktalar.map((i) => Math.max(60, i.sure)), netler = noktalar.map((i) => i.h.net);
  const lx0 = Math.log10(Math.min(...sureler)) - 0.1, lx1 = Math.log10(Math.max(...sureler)) + 0.1;
  let min = Math.min(0, ...netler), max = Math.max(0, ...netler);
  const pay = (max - min || 1) * 0.08;
  min -= pay; max += pay;
  const gw = w - P.sol - P.sag, gh = h - P.ust - P.alt;
  const x = (s) => P.sol + ((Math.log10(s) - lx0) / (lx1 - lx0 || 1)) * gw, y = (v) => P.ust + ((max - v) * gh) / (max - min);
  dfYazi(ctx, r, 11);
  ctx.textAlign = "right"; ctx.textBaseline = "middle";
  for (const v of dfAdimlar(min, max, 4)) {
    const yy = Math.round(y(v)) + 0.5;
    ctx.strokeStyle = Math.abs(v) < 1e-9 ? dfSaydam(r.yazi2, 0.6) : r.cizgi;
    ctx.setLineDash(Math.abs(v) < 1e-9 ? [4, 3] : []);
    ctx.beginPath(); ctx.moveTo(P.sol, yy); ctx.lineTo(w - P.sag, yy); ctx.stroke();
    ctx.fillStyle = r.yazi2; ctx.fillText(dfREksen(v), P.sol - 6, yy);
  }
  ctx.setLineDash([]);
  ctx.textAlign = "center"; ctx.textBaseline = "top";
  for (const [s, ad] of DF_SURE_ADIMLARI) {
    const xx = x(s);
    if (xx < P.sol + 10 || xx > w - P.sag - 10) continue;
    ctx.strokeStyle = r.cizgi; ctx.beginPath(); ctx.moveTo(Math.round(xx) + 0.5, P.ust); ctx.lineTo(Math.round(xx) + 0.5, h - P.alt); ctx.stroke();
    ctx.fillStyle = r.yazi2; ctx.fillText(ad, xx, h - P.alt + 6);
  }
  const yaricap = noktalar.length > 800 ? 1.8 : 2.6;
  for (const [renk, kosul] of [[r.zarar, (v) => v <= 0], [r.kar, (v) => v > 0]]) {
    ctx.fillStyle = dfSaydam(renk, 0.7);
    ctx.beginPath();
    noktalar.forEach((i, k) => {
      if (!kosul(netler[k])) return;
      const xx = x(sureler[k]), yy = y(netler[k]);
      ctx.moveTo(xx + yaricap, yy); ctx.arc(xx, yy, yaricap, 0, Math.PI * 2);
    });
    ctx.fill();
  }
  return noktalar.length;
}

// ─── Isı tablosu: parite × zaman dilimi ──────────────────────────────────────
function dfIsiTablosu(liste) {
  const pSay = dfGrupla(liste, (i) => i.parite), zSay = dfGrupla(liste, (i) => i.zd || "—");
  const hucre = dfGrupla(liste, (i) => `${i.parite}\u0000${i.zd || "—"}`);
  const pariteler = [...pSay.keys()].sort((a, b) => pSay.get(b).n - pSay.get(a).n || a.localeCompare(b));
  const zdler = [...zSay.keys()].sort((a, b) => dfZdSira(a) - dfZdSira(b) || a.localeCompare(b));
  const tavan = Math.max(0.5, ...[...hucre.values()].filter((g) => g.n >= DF_AZ_GRUP).map((g) => Math.abs(g.beklenti)));
  const zemin = (g) => {
    if (!g) return "";
    const oran = Math.min(1, Math.abs(g.beklenti) / tavan) * (g.n < DF_AZ_GRUP ? 0.45 : 1);
    if (oran < 0.02) return "";
    return `style="background:color-mix(in srgb, var(${g.beklenti >= 0 ? "--m-kazanc" : "--m-zarar"}) ${Math.round(6 + oran * 34)}%, transparent)"`;
  };
  const secP = df.suzgec.parite, secZ = df.suzgec.zd;
  const deger = (g) => (g ? `<span class="df-isi-r">${fmtR(g.beklenti)}</span><span class="df-isi-n">${g.n}</span>` : `<span class="df-sessiz">—</span>`);
  const bas = `<tr><th scope="col" class="df-isi-kose">Parite</th>${zdler.map((z) => `<th scope="col" class="s${secZ.has(z) ? " df-vurgulu" : ""}"><button type="button" data-isi-zd="${kacis(z)}">${kacis(z)}</button></th>`).join("")}
    <th scope="col" class="s df-isi-ayrac">İşlem</th><th scope="col" class="s">Kazanma</th><th scope="col" class="s">Beklenti</th><th scope="col" class="s">Net R</th></tr>`;
  const satirlar = pariteler.map((p) => {
    const g = pSay.get(p);
    return `<tr class="${secP.has(p) ? "df-vurgulu" : ""}"><th scope="row"><button type="button" data-isi-parite="${kacis(p)}">${kacis(p)}</button>${g.n < ORNEKLEM_ESIGI ? ' <span class="df-az">az örnek</span>' : ""}</th>
      ${zdler.map((z) => { const h = hucre.get(`${p}\u0000${z}`); return `<td class="s df-isi${h ? "" : " df-isi-bos"}${secP.has(p) && secZ.has(z) ? " df-vurgulu" : ""}" ${zemin(h)}>${h ? `<button type="button" data-isi-p="${kacis(p)}" data-isi-z="${kacis(z)}" title="${kacis(p)} ${kacis(z)}: ${h.n} işlem, beklenti ${fmtR(h.beklenti)}">${deger(h)}</button>` : deger(h)}</td>`; }).join("")}
      <td class="s df-isi-ayrac">${g.n}</td><td class="s">${fmtYuzde(g.kazanma)}</td><td class="s ${dfRSinif(g.beklenti)}">${fmtR(g.beklenti)}</td><td class="s ${dfRSinif(g.net)}">${fmtR(g.net)}</td></tr>`;
  }).join("");
  const toplam = `<tr class="df-isi-toplam"><th scope="row">Tümü</th>${zdler.map((z) => `<td class="s">${deger(zSay.get(z))}</td>`).join("")}<td class="s df-isi-ayrac">${liste.length}</td><td colspan="3"></td></tr>`;
  return `<table class="df-isi-tablo"><thead>${bas}</thead><tbody>${satirlar}${pariteler.length > 1 ? toplam : ""}</tbody></table>`;
}

// ─── Sekme ───────────────────────────────────────────────────────────────────
let dfEgriDurum = null;
function dfCozumlemeCiz() {
  const kap = $("#bolum-cozumleme"), liste = df.suzulmus, o = df.ozet;
  if (!liste.length) {
    kap.innerHTML = `<div class="df-t-bos"><p>Bu süzgeçte işlem yok.</p><button type="button" class="dg" data-temizle-c>Süzgeci temizle</button></div>`;
    dfCozumlemeDinle(kap);
    return;
  }
  const isi = dfSuz(df.islemler, df.suzgec, df.varOlan, ["parite", "zd"]);
  const saatli = liste.filter((i) => i.saat != null).length, sureli = liste.filter((i) => i.sure != null).length;
  const bilinmiyor = (adet, ne) => (adet < liste.length ? `${liste.length - adet} işlemin ${ne} bilinmiyor.` : "");
  kap.innerHTML = `
    <div class="df-c-izgara">
      <section class="df-c-kart df-c-genis">
        <div class="df-c-bas"><h3>Sermaye eğrisi</h3><span class="df-c-okuma" data-egri-okuma></span></div>
        <p class="df-c-alt">Birikimli net R, işlem sırasıyla. Kırmızı gölge zirveden düşüşü gösterir; koyu olanı en büyüğü: ${fmtR(-o.dusus)}${o.dusus > 0 ? ` (${o.dususBas + 1}. ile ${o.dususSon}. işlem arası)` : ""}.</p>
        <canvas data-c="egri" style="height:230px"></canvas>
      </section>
      <section class="df-c-kart">
        <div class="df-c-bas"><h3>R dağılımı</h3></div>
        <p class="df-c-alt" data-histogram-alt>İşlem başına net R.</p>
        <canvas data-c="histogram" style="height:170px"></canvas>
      </section>
      <section class="df-c-kart">
        <div class="df-c-bas"><h3>Yöne göre beklenti</h3></div>
        <p class="df-c-alt">İşlem başına net R; altında işlem sayısı.</p>
        <canvas data-c="yon" style="height:170px"></canvas>
      </section>
      <section class="df-c-kart df-c-genis">
        <div class="df-c-bas"><h3>Parite ve zaman dilimi</h3></div>
        <p class="df-c-alt">Hücrede beklenti ve işlem sayısı. Parite ve zaman dilimi seçimi burada uygulanmaz; tıklamak süzgeci kurar, ikinci tık kaldırır. ${DF_AZ_GRUP} işlemin altındaki hücreler soluk.</p>
        <div class="df-isi-kap">${dfIsiTablosu(isi)}</div>
      </section>
      <section class="df-c-kart">
        <div class="df-c-bas"><h3>Haftanın günü</h3></div>
        <p class="df-c-alt">Giriş gününe göre beklenti (UTC); ${DF_AZ_GRUP} işlemin altındaki günler soluk.</p>
        <canvas data-c="gun" style="height:170px"></canvas>
      </section>
      <section class="df-c-kart">
        <div class="df-c-bas"><h3>Giriş saati (UTC)</h3></div>
        <p class="df-c-alt">${saatli ? `Giriş mumunun saatine göre beklenti; ${DF_AZ_GRUP} işlemin altındaki saatler soluk. ${bilinmiyor(saatli, "saati")}` : "Bu işlemlerin giriş saati bilinmiyor. Replay'de kapanan işlemlerin saati çizimlerinden okunur; elle girilen işlemde formdaki giriş saati alanından."}</p>
        <canvas data-c="saat" style="height:170px" ${saatli ? "" : "hidden"}></canvas>
      </section>
      <section class="df-c-kart df-c-genis">
        <div class="df-c-bas"><h3>İşlem süresine karşı R</h3></div>
        <p class="df-c-alt">${sureli ? `Her nokta bir işlem: yatayda girişten çıkışa geçen süre (logaritmik), dikeyde net R. ${bilinmiyor(sureli, "süresi")}` : "Bu işlemlerin süresi bilinmiyor (giriş ve çıkış zamanı gerekir)."}</p>
        <canvas data-c="sure" style="height:200px" ${sureli ? "" : "hidden"}></canvas>
      </section>
    </div>`;
  dfCozumlemeDinle(kap);
  dfCozumlemeTuvaller();
}

function dfCozumlemeTuvaller() {
  const kap = $("#bolum-cozumleme"), liste = df.suzulmus;
  if (!liste.length || kap.hidden) return;
  const t = (ad) => kap.querySelector(`[data-c="${ad}"]`);
  dfEgriDurum = { liste, ozet: df.ozet, ...dfEgriCiz(t("egri"), liste, df.ozet) };
  const H = dfHistogramCiz(t("histogram"), liste.map((i) => i.h.net));
  kap.querySelector("[data-histogram-alt]").textContent =
    `İşlem başına net R; kutu genişliği ${DF_ONDALIK2.format(H.genislik)}R.${H.kesikAlt || H.kesikUst ? " Uçtaki aykırı değerler son kutularda." : ""}`;
  const yon = dfGrupla(liste, (i) => i.yon);
  dfCubukCiz(t("yon"), [{ ad: "Long", g: yon.get("long"), adRenk: "kar" }, { ad: "Short", g: yon.get("short"), adRenk: "zarar" }]);
  const gun = dfGrupla(liste, (i) => i.gun);
  dfCubukCiz(t("gun"), DF_GUNLER.map((ad, k) => ({ ad, g: gun.get(k) })));
  const saat = dfGrupla(liste, (i) => i.saat);
  if (!t("saat").hidden) dfCubukCiz(t("saat"), Array.from({ length: 24 }, (_, k) => ({ ad: String(k).padStart(2, "0"), g: saat.get(k) })), { etiketAraligi: 3 });
  if (!t("sure").hidden) dfSacilimCiz(t("sure"), liste);
}

function dfCozumlemeDinle(kap) {
  if (kap.dataset.dinliyor) return;
  kap.dataset.dinliyor = "1";
  kap.addEventListener("click", (e) => {
    if (e.target.closest("[data-temizle-c]")) return dfSuzgecTemizle();
    const p = e.target.closest("[data-isi-parite]"), z = e.target.closest("[data-isi-zd]"), h = e.target.closest("[data-isi-p]");
    if (h) return dfSuzgecKur1({ parite: h.dataset.isiP, zd: h.dataset.isiZ });
    if (p) return dfSuzgecKur1({ parite: p.dataset.isiParite });
    if (z) return dfSuzgecKur1({ zd: z.dataset.isiZd });
    const c = e.target.closest('[data-c="egri"]');
    if (c && dfEgriDurum) {
      const k = dfEgriDurum.indeks(e.offsetX);
      dfPanelAc({ tur: "islem", id: dfEgriDurum.liste[k - 1].id });
    }
  });
  let ustunde = false;
  const birak = () => {
    if (!ustunde || !dfEgriDurum) return;
    ustunde = false;
    const c = kap.querySelector('[data-c="egri"]');
    if (c) dfEgriCiz(c, dfEgriDurum.liste, dfEgriDurum.ozet);
    const okuma = kap.querySelector("[data-egri-okuma]");
    if (okuma) okuma.textContent = "";
  };
  kap.addEventListener("mousemove", (e) => {
    const c = e.target.closest('[data-c="egri"]');
    if (!c || !dfEgriDurum) return birak();
    ustunde = true;
    const k = dfEgriDurum.indeks(e.offsetX), i = dfEgriDurum.liste[k - 1];
    dfEgriCiz(c, dfEgriDurum.liste, dfEgriDurum.ozet, k);
    const okuma = kap.querySelector("[data-egri-okuma]");
    okuma.innerHTML = `${k}. işlem, ${dfTarihYaz(i.tarih)}, ${kacis(i.parite)}: <span class="${dfRSinif(i.h.net)}">${fmtR(i.h.net)}</span>, toplam <span class="${dfRSinif(dfEgriDurum.ozet.egri[k])}">${fmtR(dfEgriDurum.ozet.egri[k])}</span>`;
  });
  kap.addEventListener("mouseleave", birak);
  // Genişlik değişince (panel açıldı, pencere boyu) tuvaller yeniden çizilir.
  let bekleyen = false;
  new ResizeObserver(() => {
    if (bekleyen) return;
    bekleyen = true;
    requestAnimationFrame(() => { bekleyen = false; dfGuvenli("çözümleme", dfCozumlemeTuvaller); });
  }).observe(kap);
}
