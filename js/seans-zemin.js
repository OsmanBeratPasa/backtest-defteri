"use strict";

const seansZemin = (() => {
  const GUN = 86400;
  const varsayilan = {
    asya: { ad: "Asya", bolge: "Asia/Tokyo", standart: 9 * 3600, bas: "00:00", bit: "09:00", renk: "#8b71d4" },
    londra: { ad: "Londra", bolge: "Europe/London", standart: 0, bas: "08:00", bit: "17:00", renk: "#398db7" },
    newYork: { ad: "New York", bolge: "America/New_York", standart: -5 * 3600, bas: "13:00", bit: "22:00", renk: "#c77642" },
  };
  const saatler = Object.fromEntries(Object.values(varsayilan).map(({ bolge }) =>
    [bolge, new Intl.DateTimeFormat("en", { timeZone: bolge, timeZoneName: "longOffset" })]));
  const istanbul = new Intl.DateTimeFormat("tr-TR", {
    timeZone: "Europe/Istanbul", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  });

  function ayarlar(kayit) {
    return Object.fromEntries(Object.entries(varsayilan).map(([ad, seans]) =>
      [ad, { ...seans, acik: false, opaklik: 14, ...kayit?.[ad] }]));
  }

  function ofset(bolge, an) {
    const metin = saatler[bolge].formatToParts(an * 1000).find(({ type }) => type === "timeZoneName").value;
    const es = /^GMT([+\-\u2212])(\d\d):(\d\d)(?::(\d\d))?$/.exec(metin);
    return es ? (es[1] !== "+" ? -1 : 1) * (+es[2] * 3600 + +es[3] * 60 + +(es[4] || 0)) : 0;
  }

  // Standart UTC saatini yerel duvar saatine, ardından o günün gerçek UTC anına çevir.
  function utcAni(gun, saat, seans) {
    const [h, m] = saat.split(":").map(Number);
    const yerel = gun + h * 3600 + m * 60 + seans.standart;
    const aday = yerel - seans.standart;
    const erken = yerel - ofset(seans.bolge, aday + GUN);
    const gec = yerel - ofset(seans.bolge, aday - GUN);
    // Geri alınan saatte ilk geçişi, atlanan saatte sonraki geçerli saati kullan.
    if (erken === gec) return erken;
    const ilk = Math.min(erken, gec);
    return ilk + ofset(seans.bolge, ilk) === yerel ? ilk : Math.max(erken, gec);
  }

  function istanbulSaati(ad, saat, simdi = Date.now() / 1000) {
    return istanbul.format(utcAni(Math.floor(simdi / GUN) * GUN, saat, varsayilan[ad]) * 1000);
  }

  function araliklar(bas, bit, etkin, parite = typeof durum !== "undefined" ? durum.parite : "BTCUSDT") {
    const cevir = typeof pariteSaatFarki === "function" ? (t) => t + pariteSaatFarki(parite, t) : (t) => t;
    const sonuc = [];
    for (let gun = Math.floor(bas / GUN) * GUN - GUN; gun < bit + GUN; gun += GUN) {
      for (const s of etkin) {
        if (s.bas === s.bit) continue;
        const sol = cevir(utcAni(gun, s.bas, s));
        const sag = cevir(utcAni(gun + (s.bit < s.bas ? GUN : 0), s.bit, s));
        if (sol < bit && sag > bas && sag > sol) sonuc.push({ sol, sag, renk: s.renk, opaklik: s.opaklik });
      }
    }
    return sonuc;
  }

  // Mumun açılışı çubuğun sol sınırıdır. Veri boşlukları zaman ölçeğinde sıkıştırılır.
  function xKonumu(an, ilk, son, sure) {
    let a = ilk, b = son;
    while (a < b) {
      const orta = Math.ceil((a + b) / 2);
      if (durum.mumlar[orta][0] <= an) a = orta;
      else b = orta - 1;
    }
    const oran = Math.min(1, Math.max(0, (an - durum.mumlar[a][0]) / sure));
    return diziX(a - 0.5 + oran);
  }

  let etkin = [], bicim, imza, bellek = null, tazele = null;
  const cizici = { draw: guvenli("seans-zemin", (hedef) => {
    if (typeof korAcik === "function" && korAcik()) return;
    const sure = ZD[durum.zd], r = gorunenDizi();
    if (!etkin.length || !sure || sure >= GUN || !r || !durum.mumlar?.length) return;
    const ilk = Math.max(durum.ofset, Math.ceil(r.from - 0.5));
    const son = Math.min(durum.i, durum.bitis, Math.floor(r.to + 0.5));
    if (ilk > son) return;
    const bas = durum.mumlar[ilk][0], bit = durum.mumlar[son][0] + sure;
    const gunBas = Math.floor(bas / GUN) * GUN, gunBit = Math.ceil(bit / GUN) * GUN;
    const forex = typeof forexMi === "function" && forexMi(durum.parite);
    if (bellek?.gunBas !== gunBas || bellek?.gunBit !== gunBit || bellek?.forex !== forex) {
      bellek = { gunBas, gunBit, forex, araliklar: araliklar(gunBas, gunBit, etkin, durum.parite) };
    }
    hedef.useMediaCoordinateSpace(({ context: ctx, mediaSize }) => {
      ctx.save();
      try {
        for (const s of bellek.araliklar) {
          const a = Math.max(bas, s.sol), b = Math.min(bit, s.sag);
          if (a >= b) continue;
          const x = xKonumu(a, ilk, son, sure), sag = xKonumu(b, ilk, son, sure);
          if (x == null || sag == null || sag <= x) continue;
          ctx.fillStyle = s.renk;
          ctx.globalAlpha = s.opaklik / 100;
          ctx.fillRect(x, 0, sag - x, bicim === "serit" ? 5 : mediaSize.height);
        }
      } finally {
        ctx.restore();
      }
    });
  }) };
  const gorunum = { zOrder: () => "bottom", renderer: () => cizici };
  const katman = {
    attached({ requestUpdate }) { tazele = requestUpdate; },
    detached() { tazele = null; },
    paneViews: () => [gorunum],
  };
  olay.dinle("gorunumUygulandi", (o) => {
    const yeni = JSON.stringify([o.seanslar, o.seansBicim]);
    if (imza === yeni) return;
    imza = yeni;
    bicim = o.seansBicim;
    etkin = Object.values(ayarlar(o.seanslar)).filter((s) => s.acik && s.opaklik > 0 && s.bas !== s.bit);
    bellek = null;
    if (etkin.length && !tazele) mumSerisi.attachPrimitive(katman);
    else if (!etkin.length && tazele) mumSerisi.detachPrimitive(katman);
    tazele?.();
  }, "seans-zemin");
  olay.dinle("kor", () => tazele?.(), "seans-zemin");

  return { ayarlar, istanbulSaati, araliklar };
})();

modulHazir("seans-zemin");
