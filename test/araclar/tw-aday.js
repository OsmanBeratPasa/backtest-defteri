"use strict";

// css/tw-replay.css'in aday sınıfları: replay.html'in ve onun yüklediği bütün betiklerin (ortak.js, veri.js, js/…)
// içindeki her sözcük. Tailwind'in kendi kaynak taraması da böyle çalışır: dosyayı sözcüklere böler, Tailwind
// sınıfına benzemeyenleri derleyici yok sayar. Sınıf adı JS'te dizgi birleştirerek üretiliyorsa (ör. "text-" + x)
// tarama onu göremez; test/takimlar/tw-statik.test.js sayfanın canlı DOM'undaki sınıfları ayrıca denetler.
//
// Yorumlar atılır (içlerindeki düz Türkçe ve İngilizce sözcükler, ör. "hidden", "table", "container", gereksiz kural
// üretmesin). Fazladan bir aday zararsızdır: kuralı sayfada o sınıfı taşıyan öğe yoksa hiçbir şeye uymaz.
const fs = require("node:fs");
const path = require("node:path");

function yorumsuzHtml(metin) {
  return metin.replace(/<!--[\s\S]*?-->/g, " ");
}
// Basit ama yeterli: /* … */ ve satır başında ya da boşluk/;/{/}/,/( sonrasında gelen // … . Dizgi içindeki
// "http://" gibi yerlere dokunmaz (önünde ':' var). Yanlışlıkla atılan bir parça olursa canlı DOM denetimi yakalar.
function yorumsuzJs(metin) {
  return metin.replace(/\/\*[\s\S]*?\*\//g, " ").replace(/(^|[\s;{}(,])\/\/[^\n]*/g, "$1");
}

// replay.html'in <script src> ve <link href> listesi: sayfa yeni bir dosya yükledikçe tarama kendiliğinden genişler.
function kaynaklar(kok) {
  const html = fs.readFileSync(path.join(kok, "replay.html"), "utf8");
  const betikler = [...yorumsuzHtml(html).matchAll(/<script[^>]*\ssrc="([^"]+)"/g)].map((m) => m[1])
    .filter((s) => !s.startsWith("vendor/"));
  return ["replay.html", ...betikler];
}

function adaylar(kok) {
  const sozcuk = new Set();
  for (const d of kaynaklar(kok)) {
    const ham = fs.readFileSync(path.join(kok, d), "utf8");
    const metin = d.endsWith(".html") ? yorumsuzJs(yorumsuzHtml(ham)) : yorumsuzJs(ham);
    // Boşluk, tırnak, <, >, = ve ${ … } sınırları böler. Köşeli parantez, iki nokta, yüzde, eğik çizgi ve
    // parantez sınıfın parçası olabilir (max-[700px]:w-28, max-h-[calc(100%-7.5rem)]); onlarla bölünmez.
    for (const p of metin.split(/[\s"'`<>=]+|\$\{|\}/)) {
      if (!p || p.length > 120) continue;
      sozcuk.add(p);
      // Sonundaki noktalama (virgül, noktalı virgül, kapanan parantez) sınıfa ait olmayabilir: ikisi de denenir.
      const kirpik = p.replace(/[,;)]+$/, "");
      if (kirpik && kirpik !== p) sozcuk.add(kirpik);
    }
  }
  return [...sozcuk].sort();
}

module.exports = { adaylar, kaynaklar };
