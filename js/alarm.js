"use strict";

// Fiyat alarmı (Tur 44): yatay çizgi ve yatay ışın bir alarm taşıyabilir. Seçili çizim çubuğundaki zil düğmesi açar
// (stil alanı "alarm", kisisel: şablona ve varsayılana girmez). Replay oynarken yeni açılan mum çizginin fiyatına
// değince oynatma durur, kısa bildirim çıkar ve Olaylar'a yazılır; alarm bir kez çalar ve kapanır (TradingView'deki
// "Only once"). Canlı modda da aynı yoldan çalışır: mum kapanınca değdiyse bildirir.
//
// "Değdi": mumun aralığı [düşük, yüksek], önceki mumun kapanışıyla genişletilir. Böylece fiyat çizginin üstünden
// boşlukla (gap) atlasa da yakalanır. Yatay ışın yalnız başladığı mumdan sonrasına bakar.
// Alarm etkin sekmenin çizimlerinde aranır (cizimler()); öbür sekmelerdeki alarmlar o sekme açıkken çalar.
//
// Ortak arayüz: alarmDegdi(m, onceki, fiyat) (saf; test eder), alarmIsaretiCiz(ctx, x, y, renk) (yatay.js ve
// yatay-isin.js zili çizmek için typeof ile çağırır), ALARM_STIL_ALANI (iki aracın stilAlanlari'na eklediği kontrol).

const ALARM_TURLERI = new Set(["yatay", "yatay-isin"]);
const ALARM_IKON = '<path d="M10 3.2a4.3 4.3 0 0 0-4.3 4.3v2.9L4.2 13.2h11.6l-1.5-2.8V7.5A4.3 4.3 0 0 0 10 3.2z" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/><path d="M8.3 15.4a1.8 1.8 0 0 0 3.4 0" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/>';
const ALARM_STIL_ALANI = { alan: "alarm", tip: "anahtar", ad: "Alarm: fiyat değince oynatmayı durdur", ikon: ALARM_IKON, kisisel: true };

// m, onceki: [t, açılış, yüksek, düşük, kapanış, …]. onceki yoksa yalnız mumun kendi aralığına bakılır.
function alarmDegdi(m, onceki, fiyat) {
  if (!m || !Number.isFinite(fiyat)) return false;
  let dus = m[3], yuk = m[2];
  if (onceki && Number.isFinite(onceki[4])) { dus = Math.min(dus, onceki[4]); yuk = Math.max(yuk, onceki[4]); }
  return dus <= fiyat && fiyat <= yuk;
}

function alarmDenetle() {
  if (!durum.mumlar) return;
  const m = durum.mumlar[durum.i], onceki = durum.mumlar[durum.i - 1];
  const calan = [];
  for (const c of cizimler()) {
    if (!ALARM_TURLERI.has(c.tur) || !cizimStili(c).alarm) continue;
    if (c.tur === "yatay-isin" && m[0] < c.n[0].t) continue;
    if (alarmDegdi(m, onceki, c.n[0].p)) calan.push(c);
  }
  if (!calan.length) return;
  durdur(); // js/replay.js: oynamıyorsa bir şey yapmaz
  for (const c of calan) {
    stilYaz(c, { alarm: false }); // bir kez çalar; kaydeder ve yeniden çizer
    const fiyat = fiyatYaz(c.n[0].p);
    olayEkle({ baslik: "Alarm", tur: "uyari", ayrinti: `Fiyat ${fiyat} seviyesine değdi${durum.replay ? "; oynatma durdu" : ""}` });
    // Olaylar satırı yukarıda; şeritte de kısa süre görünsün. bildir("warning") Olaylar'a ikinci bir "Uyarı" satırı
    // eklerdi, bu yüzden şerit mesajı doğrudan (js/olaylar.js); o modül yoksa bildir.
    if (typeof seritMesaji === "function") seritMesaji(`Alarm: fiyat ${fiyat} seviyesine değdi.`, "warning");
    else bildir(`Alarm: fiyat ${fiyat} seviyesine değdi.`, "warning");
  }
  olay.yay("alarm", calan.map((c) => c.id));
}
olay.dinle("mum", alarmDenetle, "alarm");

// Çizginin sol başına (ya da ışının başına) küçük bir zil: alarmlı çizgi bakınca anlaşılsın.
function alarmIsaretiCiz(ctx, x, y, renk) {
  ctx.save();
  ctx.translate(Math.round(x), Math.round(y) - 15);
  ctx.scale(0.7, 0.7);
  ctx.fillStyle = renk;
  ctx.strokeStyle = renk;
  ctx.lineWidth = 1.6;
  const p = new Path2D("M10 3.2a4.3 4.3 0 0 0-4.3 4.3v2.9L4.2 13.2h11.6l-1.5-2.8V7.5A4.3 4.3 0 0 0 10 3.2z");
  ctx.fill(p);
  ctx.beginPath(); ctx.arc(10, 15.2, 1.7, 0, Math.PI); ctx.stroke();
  ctx.restore();
}

modulHazir("alarm");
