"use strict";

// Long/Short emrinin mum mum değerlendirilmesi (saf). DOM'a, grafiğe, durum'a, ayar'a, çizim nesnesine
// dokunmaz; yalnızca verilen düz nesnelerle çalışır ve girdisini değiştirmez (hep kopya döner). Pozisyon
// aracı (çizen ve deftere yazan taraf) buradaki işlevleri çağırır; hesabın kendisi tarayıcısız sınanır
// (test/takimlar/emir-hesap.test.js).
//
// Mum: [zaman_sn, açılış, yüksek, düşük, kapanış, hacim].
//
// Elimizde mumun içindeki fiyat sırası yok: bir mum hem girişe hem stopa hem hedefe değdiyse hangisine önce
// gidildiği bilinemez. Bütün belirsiz durumlarda KÖTÜ senaryo varsayılır; backtest sonucu olduğundan iyi
// göstermektense kötü göstermek güvenlidir. Kuralların hepsi buradan çıkar.
//
// ─── Emir nesnesi ────────────────────────────────────────────────────────────
//   yon          "long" | "short"
//   durum        "bekliyor"  giriş fiyatı taşınmış, emir henüz dolmamış
//                "acik"      işlemdeyiz
//                "kapali"    stop, hedef ya da elle kapandı
//                "iptal"     dolmadan vazgeçildi (deftere yazılmaz)
//   tur          "piyasa" (giriş = emrin verildiği mumun kapanışı; hemen açık) | "limit" | "kirilim"
//   giris        emir beklerken emrin fiyatı; dolduktan sonra DOLUM fiyatı (R bundan hesaplanır)
//   stop, hedef  güncel seviyeler (işlem açıkken de taşınabilir)
//   kilit        true: işlem açıldıktan sonra en az bir mum görüldü ya da emir doldu; giriş artık taşınmaz,
//                ilkStop sabittir. Piyasa emri ilk mumuna kadar kilitsizdir (bugünkü kural: stop ve hedef
//                sonraki mum açılana kadar serbestçe düzeltilir, 1R o andaki stoptan ölçülür).
//   ilkStop      işlemin açıldığı (kilitlendiği) andaki stop: 1R = |giris − ilkStop|. Stop sonradan taşınsa
//                da değişmez; R geriye dönük değişmesin diye deftere bu yazılır.
//   dolumFiyati  = giris (dolduktan sonra); emirFiyati: emrin dolmadan önceki fiyatı (boşlukta ikisi ayrışır)
//   dolumZamani  dolum mumunun açılış zamanı (deftere yazılacak tarih bu mumun tarihidir). Bekleyen emirde
//                dolunca yazılır; piyasa emrinde çağıran verir (emri verdiği mum), modül yalnızca korur.
//   cikis, neden ("stop" | "hedef" | "elle"), cikisZamani (kapanış mumunun açılış zamanı), ayniMumda,
//   stopTasindi, stopKarda    kapalı emirde
//
// ─── Arayüz ──────────────────────────────────────────────────────────────────
// emirTuru(yon, giris, sonKapanis)  → "piyasa" | "limit" | "kirilim"
//     Giriş son kapanışa tam eşitse piyasa. Fiyatın "berisinde" ise (long'da altı, short'ta üstü) limit;
//     "ötesinde" ise (long'da üstü, short'ta altı) kırılım (stop-giriş) emri.
// emirOlustur(yon, giris, stop, hedef, sonKapanis)  → emir
//     Seviyeleri sınırlar, türü ve durumu belirler (piyasa → "acik", kilitsiz; öbürleri → "bekliyor").
// emirSinirla(emir, sonKapanis)  → emir (kopya)
//     Seviyeleri en yakın geçerli değere çeker. Sürüklemeden ve elle yazılan her değerden sonra çağrılır.
//     Kilitsiz emirde (bekliyor ya da ilk mumunu görmemiş piyasa emri): stop ve hedef girişin doğru
//       tarafında ve ondan en az %0,05 (giriş × EMIR_MIN_ORAN) uzakta; tur ve durum girişe göre yeniden
//       belirlenir (giriş son kapanışa geri çekildiyse emir yine piyasa emridir, ayrıldıysa bekler).
//     Kilitli açık işlemde: giriş ve ilkStop'a dokunulmaz. Stop son kapanışın kayıp tarafında (long'da
//       altında) ve ondan en az %0,05 (son kapanış × EMIR_MIN_ORAN) uzakta kalır, yoksa sonraki mumda anında
//       tetiklenirdi; girişin kâr tarafına geçebilir (başa baş, iz süren stop). Hedef son kapanışın kâr
//       tarafında, aynı payla.
//     Sayı olmayan (NaN, tanımsız) stop/hedef sınır değerine çekilir. Kapalı/iptal emir aynen döner.
// emirDegerlendir(emir, mum)  → { emir, olay, olaylar }
//     Tek mumu işler. emir: yeni hâl (kopya). olaylar: bu mumda olanlar, sırasıyla; olay: sonuncusu ya da null.
//       { tip: "dolum", fiyat, tur, bosluk, zaman }
//           bosluk: kırılım emri açılıştan (emir fiyatından kötü) doldu
//       { tip: "kapanis", neden: "stop" | "hedef", fiyat, ayniMumda, bosluk, stopTasindi, stopKarda, zaman }
//           ayniMumda: dolduğu mumda kapandı · bosluk: çıkış stoptan değil açılıştan
//           stopTasindi: stop ilkStop'tan farklı · stopKarda: stop girişte ya da girişin kâr tarafında
//           (iz süren / başa baş stop: "neden" yine "stop"tur ama sonuç zarar değildir)
//     Aynı mumda dolum + kapanış iki olaydır. Kapalı ve iptal emir değişmez (olay yok).
// emirYurut(emir, mumlar, bas = 0, bit = mumlar.length − 1)  → { emir, olaylar: [{ …olay, i }], son }
//     Mum dizisini sırayla yürütür, emir kapanınca durur. i: olayın olduğu mumun dizini; son: işlenen son dizin.
// emirElleKapat(emir, kapanisFiyati, zaman)  → { emir, olay, olaylar }
//     "Şimdi kapat": açık işlemi verilen fiyattan (son kapanış) kapatır, neden "elle". Bekleyen emirde
//     iptaldir (işlem yok, deftere yazılmaz): olay { tip: "iptal" }.
// emirIptal(emir)  → emir (kopya; yalnızca bekleyen emir "iptal" olur)
// emirKaydi(emir, cikis = emir.cikis)  → { yon, giris, stop, hedef, cikis } | null
//     ortak.js'teki hesapla()'ya ve deftere uygun kayıt: giris = dolum fiyatı, stop = ilkStop, hedef = o anki
//     hedef. Açık işlemde cikis verilerek anlık R de bununla hesaplanır. Dolmamış emirde null.
//
// ─── Kurallar ────────────────────────────────────────────────────────────────
// 1. Dolum. Limit emir (long): mumun düşüğü ≤ giriş ise dolar; mum boşlukla girişin altında açılsa bile dolum
//    fiyatı emrin kendi fiyatıdır (iyimser fiyat verilmez). Kırılım emri (long): yükseği ≥ giriş ise dolar;
//    mum girişin üstünde açıldıysa dolum AÇILIŞTAN (daha kötü fiyat), değilse emrin fiyatından. Short'ta tersi.
//    Tam sınırda eşitlik değmek sayılır (bugünkü stop/hedef kuralıyla aynı: ≤ ve ≥).
// 2. Dolduğu mumda. O mum stopa da değdiyse işlem aynı mumda stopla kapanır. Hedefe değmesi sayılmaz
//    (önce hedefe gidip sonra girişe gelmiş olabilir); hedef kontrolü bir sonraki mumdan başlar.
//    Çıkış fiyatı 3. kuraldaki gibidir: mum stopun ötesinde açıldıysa açılış. (Boşlukla hem girişi hem stopu
//    geçen mumda limit emir kendi fiyatından dolup açılıştan çıkar: en kötü senaryo, 1R'den büyük zarar.)
// 3. Açık işlemde her mum (bugünkü kural, aynen). Stopa değdiyse stop; mum stopun ötesinde açıldıysa çıkış
//    stoptan değil açılıştan. Stopa değmediyse ve hedefe değdiyse hedef fiyatından (mum hedefin ötesinde
//    açılsa bile hedeften: iyimser fiyat verilmez). İkisine de değdiyse stop.
// 4. 1R = ilkStop mesafesi. Kırılım emri boşlukla daha kötü fiyattan dolduysa ilkStop aynı fiyat SEVİYESİNDE
//    kalır: giriş uzaklaştığı için risk (1R'nin fiyat karşılığı) büyür. Stop kaydırılmaz; kullanıcının
//    koyduğu seviye neyse odur.
// 5. Kırılım emri boşlukla HEDEFİN de ötesinden dolduysa (hedef artık girişin kayıp tarafında) işlem aynı
//    mumda dolum fiyatından kapanır (neden "hedef", brüt 0R, net −maliyet): hedefteki kâr al emri piyasanın
//    berisinde kaldığı için hemen gerçekleşirdi. O mum stopa da değdiyse yine stop.

// Stop ve hedefin girişten (açık işlemde son kapanıştan) en az uzaklığı, fiyatın oranı olarak: %0,05.
// Daha yakın stop 1R'yi sıfıra yaklaştırır ve R sonsuza gider.
const EMIR_MIN_ORAN = 0.0005;

const emirKatsayi = (yon) => (yon === "long" ? 1 : -1);
const emirBitti = (emir) => emir.durum === "kapali" || emir.durum === "iptal";

function emirTuru(yon, giris, sonKapanis) {
  if (giris === sonKapanis) return "piyasa";
  return (giris - sonKapanis) * emirKatsayi(yon) < 0 ? "limit" : "kirilim";
}

function emirOlustur(yon, giris, stop, hedef, sonKapanis) {
  return emirSinirla({ yon, durum: "bekliyor", tur: null, giris, stop, hedef, kilit: false }, sonKapanis);
}

// Karşılaştırmalar "değilse" biçiminde: NaN ve tanımsız değer de koşulu sağlamaz, sınıra çekilir.
function emirSinirla(emir, sonKapanis) {
  const e = { ...emir };
  if (emirBitti(e)) return e;
  const k = emirKatsayi(e.yon);

  if (e.durum === "acik" && e.kilit) {
    // Açık işlem: ölçü son kapanış. Stop onun kayıp, hedef kâr tarafında; girişe göre yer serbest.
    const pay = sonKapanis * EMIR_MIN_ORAN;
    if (!((sonKapanis - e.stop) * k >= pay)) e.stop = sonKapanis - k * pay;
    if (!((e.hedef - sonKapanis) * k >= pay)) e.hedef = sonKapanis + k * pay;
    return e;
  }

  // Bekleyen ya da henüz kilitlenmemiş emir: ölçü giriş. Giriş taşınmış olabilir; tür ona göre yeniden.
  const pay = e.giris * EMIR_MIN_ORAN;
  if (!((e.hedef - e.giris) * k >= pay)) e.hedef = e.giris + k * pay;
  if (!((e.giris - e.stop) * k >= pay)) e.stop = e.giris - k * pay;
  e.tur = emirTuru(e.yon, e.giris, sonKapanis);
  e.durum = e.tur === "piyasa" ? "acik" : "bekliyor";
  e.kilit = false;
  return e;
}

// Açık işlemin bir mumdaki stop/hedef kontrolü (kural 3). hedefSayilir yanlışsa (dolum mumu) yalnızca stop.
function emirCikisAra(e, mum, hedefSayilir) {
  const k = emirKatsayi(e.yon), [, acilis, yuksek, dusuk] = mum;
  const stopaDegdi = k === 1 ? dusuk <= e.stop : yuksek >= e.stop;
  if (stopaDegdi) {
    // Mum stopun ötesinde açıldıysa (fiyat boşluğu) çıkış stoptan değil açılıştan: daha kötü fiyat.
    const fiyat = k === 1 ? Math.min(e.stop, acilis) : Math.max(e.stop, acilis);
    return { neden: "stop", fiyat, bosluk: fiyat !== e.stop };
  }
  if (!hedefSayilir) return null;
  const hedefeDegdi = k === 1 ? yuksek >= e.hedef : dusuk <= e.hedef;
  return hedefeDegdi ? { neden: "hedef", fiyat: e.hedef, bosluk: false } : null;
}

// Emri kapatır (e yerinde değişir: çağıranın kendi kopyasıdır) ve kapanış olayını döndürür.
function emirKapanisYaz(e, neden, fiyat, zaman, ayniMumda, bosluk) {
  const k = emirKatsayi(e.yon);
  const stopTasindi = e.stop !== e.ilkStop, stopKarda = (e.stop - e.giris) * k >= 0;
  Object.assign(e, { durum: "kapali", cikis: fiyat, neden, cikisZamani: zaman, ayniMumda, stopTasindi, stopKarda });
  return { tip: "kapanis", neden, fiyat, ayniMumda, bosluk, stopTasindi, stopKarda, zaman };
}

// İşlemin açıldığı an: giriş ve ilkStop bundan sonra sabittir.
function emirKilitle(e, fiyat, zaman) {
  if (e.emirFiyati == null) e.emirFiyati = e.giris;
  e.giris = e.dolumFiyati = fiyat;
  e.ilkStop = e.stop;
  e.dolumZamani = zaman ?? e.dolumZamani ?? null;
  e.durum = "acik";
  e.kilit = true;
}

function emirDegerlendir(emir, mum) {
  const e = { ...emir }, olaylar = [];
  const bitir = () => ({ emir: e, olay: olaylar.length ? olaylar[olaylar.length - 1] : null, olaylar });
  if (emirBitti(e)) return bitir();
  const k = emirKatsayi(e.yon), [zaman, acilis, yuksek, dusuk] = mum;

  if (e.durum === "acik") {
    // Piyasa emrinin ilk mumu: seviyeler şimdi kilitlenir (dolum, emrin verildiği mumun kapanışındaydı).
    // Dolum zamanını çağıran bilir (emri verdiği mum); burada yalnızca korunur.
    if (!e.kilit || e.ilkStop == null) emirKilitle(e, e.giris, null);
    const c = emirCikisAra(e, mum, true);
    if (c) olaylar.push(emirKapanisYaz(e, c.neden, c.fiyat, zaman, false, c.bosluk));
    return bitir();
  }

  // Bekleyen emir. Tür yazılmamışsa mumun açılışına göre bulunur (açılış, önceki kapanışın yerini tutar).
  let tur = e.tur === "limit" || e.tur === "kirilim" ? e.tur : emirTuru(e.yon, e.giris, acilis);
  let fiyat = null;
  if (tur === "piyasa") {
    tur = "limit"; // tam emir fiyatından açılan mum: emir kendi fiyatından dolar
    fiyat = e.giris;
  } else if (tur === "limit") {
    // Fiyat girişe geri gelmeli: long'da düşük ≤ giriş. Boşlukla daha iyi fiyattan açılsa da emir fiyatı.
    if (k === 1 ? dusuk <= e.giris : yuksek >= e.giris) fiyat = e.giris;
  } else if (k === 1 ? yuksek >= e.giris : dusuk <= e.giris) {
    // Kırılım: fiyat girişi geçmeli. Mum girişin ötesinde açıldıysa dolum açılıştan (daha kötü fiyat).
    fiyat = k === 1 ? Math.max(e.giris, acilis) : Math.min(e.giris, acilis);
  }
  if (fiyat == null) return bitir(); // dolmadı: stopa ya da hedefe değmesi hiçbir şey yapmaz
  e.tur = tur;

  const bosluk = fiyat !== e.giris;
  emirKilitle(e, fiyat, zaman);
  olaylar.push({ tip: "dolum", fiyat, tur, bosluk, zaman });

  // Dolduğu mumda: stopa değdiyse stop (kural 2); hedefe değmesi sayılmaz.
  const c = emirCikisAra(e, mum, false);
  if (c) olaylar.push(emirKapanisYaz(e, "stop", c.fiyat, zaman, true, c.bosluk));
  // Boşluk hedefi de geçtiyse hedef girişin kayıp tarafında kaldı: dolum fiyatından kapanır (kural 5).
  else if ((e.hedef - fiyat) * k <= 0) olaylar.push(emirKapanisYaz(e, "hedef", fiyat, zaman, true, true));
  return bitir();
}

function emirYurut(emir, mumlar, bas = 0, bit = mumlar.length - 1) {
  let e = { ...emir }, son = bas - 1;
  const olaylar = [];
  for (let i = Math.max(0, bas); i <= bit && i < mumlar.length && !emirBitti(e); i++) {
    const s = emirDegerlendir(e, mumlar[i]);
    e = s.emir;
    son = i;
    for (const o of s.olaylar) olaylar.push({ ...o, i });
  }
  return { emir: e, olaylar, son };
}

function emirIptal(emir) {
  const e = { ...emir };
  if (e.durum === "bekliyor") e.durum = "iptal";
  return e;
}

function emirElleKapat(emir, kapanisFiyati, zaman = null) {
  const e = { ...emir };
  if (e.durum === "bekliyor") {
    const olay = { tip: "iptal", zaman };
    return { emir: emirIptal(e), olay, olaylar: [olay] };
  }
  if (e.durum !== "acik") return { emir: e, olay: null, olaylar: [] };
  // İlk mumunu görmeden kapatılan piyasa emri: 1R o andaki stoptan.
  if (!e.kilit || e.ilkStop == null) emirKilitle(e, e.giris, null);
  const olay = emirKapanisYaz(e, "elle", kapanisFiyati, zaman, false, false);
  return { emir: e, olay, olaylar: [olay] };
}

function emirKaydi(emir, cikis = emir.cikis) {
  if (emir.durum !== "acik" && emir.durum !== "kapali") return null;
  return {
    yon: emir.yon,
    giris: emir.dolumFiyati ?? emir.giris,
    stop: emir.ilkStop ?? emir.stop,
    hedef: emir.hedef,
    cikis: cikis ?? null,
  };
}

modulHazir("emir-hesap");
