"use strict";

// Stil düzenleme arayüzü (seçili çizim çubuğunda renk, kalınlık, çizgi tipi, dolgu; şablonlar): YER TUTUCU.
// Tur 5'in E2a aşaması doldurur. Veri modeli js/cizim/cekirdek.js'te hazır: cizimStili, stilYaz,
// varsayilanStilYaz / varsayilanStilSifirla, sablonlar / sablonKaydet / sablonSil / sablonUygula; türlerin
// stilAlanlari listesi hangi kontrollerin gösterileceğini söyler. Çubuk her yeniden yazıldığında
// olay "cubuk" (c, kap) yayılır: kontroller kap'ın ([data-cubuk-ek]) içine konur (js/cizim/cubuk.js).

modulHazir("stil");
