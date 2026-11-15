"use strict";

// css/tw-replay.css'i üretir. Takım değildir; replay.html'e ya da onun JS'ine yeni bir Tailwind sınıfı eklenince
// elle çalıştırılır (unutulursa tw-statik takımı "güncel değil" diye düşer):
//
//   node test/kos.js test/araclar/tw-uret.js
//
// Neden: replay.html eskiden vendor/tailwind.js'i (Tailwind'in tarayıcıda çalışan derleyicisi) yüklüyordu. O betik
// her açılışta ~60 ms ayrıştırılıp çalışıyor, sonra sayfadaki sınıflardan stil üretiyor ve her sınıf/DOM
// değişiminde (replay'de her mumda) yeniden derliyordu. Aynı stil artık hazır bir dosyada.
// Nasıl: test/sayfalar/tw-uret.html'de aynı derleyiciye (aynı sürüm, aynı varsayılan ayar) replay.html'in ve
// yüklediği bütün betiklerin sözcükleri (test/araclar/tw-aday.js) aday sınıf olarak verilir; ürettiği metin
// olduğu gibi yazılır. Dosya replay.html'de derleyicinin kendi <style>'ını eklediği yerde (daisyui.css'in hemen
// arkasında) yüklenir: katman sırası ve kuralların sırası aynı kalır.
const fs = require("node:fs");
const path = require("node:path");
const { adaylar } = require("./tw-aday");

const DOSYA = "css/tw-replay.css";
const BASLIK = "/* Bu dosya üretilir, elle düzenlenmez: node test/kos.js test/araclar/tw-uret.js\n" +
  "   Tailwind 4 (vendor/tailwind.js) çıktısı; adaylar: replay.html ve yüklediği betikler (test/araclar/tw-aday.js). */\n";

async function uret(t) {
  const s = await t.sayfa("test/sayfalar/tw-uret.html");
  await s.bekleKosul(() => typeof window.derle === "function", { ad: "derleyici" });
  const css = await s.calistir((a) => window.derle(a), adaylar(t.kok));
  if (!css || css.length < 1000) throw new Error("Tailwind stil üretmedi");
  return { s, metin: BASLIK + css + "\n" };
}

module.exports = async (t) => {
  const { s, metin } = await uret(t);
  fs.writeFileSync(path.join(t.kok, DOSYA), metin);
  t.bilgi(`${DOSYA}: ${metin.length} bayt`);
  t.esit(s.hatalar, [], "derleyici sayfasında hata yok");
};
module.exports.uret = uret;
module.exports.DOSYA = DOSYA;
