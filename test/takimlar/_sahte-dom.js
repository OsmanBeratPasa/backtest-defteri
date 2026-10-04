"use strict";

// Tarayıcısız (t.betik) testlerde sayfa dosyalarının yükleme anında dokunduğu tarayıcı nesnelerinin
// en küçük sahtesi. Yalnızca saf hesap işlevlerini sınamak için: gerçek DOM davranışı tarayıcıda sınanır.
var document = { querySelector: () => null, querySelectorAll: () => [], addEventListener() {}, documentElement: { dataset: {} } };
var localStorage = {
  _v: {},
  getItem(a) { return a in this._v ? this._v[a] : null; },
  setItem(a, d) { this._v[a] = String(d); },
  removeItem(a) { delete this._v[a]; },
};
var addEventListener = () => {};          // window.addEventListener (window = globalThis)
var requestAnimationFrame = (f) => { f(); return 0; };
