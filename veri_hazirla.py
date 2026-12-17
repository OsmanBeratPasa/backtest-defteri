"""
Replay ekranının mum verisini Binance'ten indirir ve veri/<PARITE>_<ZD>.js dosyalarına yazar.

Kullanım (PowerShell, proje klasöründeyken):
    python veri_hazirla.py                  # hepsini güncelle (dosya varsa yalnızca yeni mumlar iner)
    python veri_hazirla.py BTCUSDT          # yalnızca bir parite
    python veri_hazirla.py BTCUSDT 15m      # yalnızca bir parite, bir zaman dilimi
    python veri_hazirla.py --sifirdan       # dosyaları yok say, bütün geçmişi baştan indir

İlk çalıştırma her paritenin Binance'teki ilk mumundan bugüne kadar hepsini indirir (BTC ve ETH
2017-08, SOL 2020-08; yaklaşık 1100 istek, dört dosya aynı anda iner, 15 dakika kadar sürer).
Sonraki çalıştırmalar yalnızca dosyadaki son mumdan sonrasını indirir; dosya yine baştan yazıldığı
için 20 saniye kadar sürer. Bağlantı geçici olarak koparsa ya da Binance "yavaşla" derse (429)
betik bekleyip aynı isteği yeniden dener. Ctrl+C ile durdurulabilir: biten dosyalar kalır, yarım
kalanlar eski hâlinde durur. Yalnızca Python'un kendi kütüphanelerini kullanır, ek kurulum gerekmez.

Neden JS dosyası: replay.html çift tıklanarak (file://) açıldığında tarayıcı, sayfanın diskteki
bir JSON dosyasını okumasına izin vermez; ama <script> ile JS dosyası yükleyebilir. Veri bu yüzden
JS dosyasının içine gömülüyor.

Neden sıkıştırılmış: düz sayı listesi olarak 15m'nin bütün geçmişi parite başına ~18 MB tutardı
ve tarayıcı o metni sayı sayı okumak zorunda kalırdı. Dosya artık sayıları küçük tam sayı
farkları olarak taşıyor (biçim veri.js'in başında anlatılıyor); tarayıcı açarken veri.js'teki
veriCoz() onları eski listenin birebir aynısına çeviriyor.
"""

from __future__ import annotations

import base64
import gzip
import http.client
import json
import os
import re
import sys
import threading
import time
import urllib.error
import urllib.request
from concurrent.futures import FIRST_COMPLETED, ThreadPoolExecutor, wait
from datetime import datetime, timezone
from decimal import Decimal
from pathlib import Path

# Binance'in yalnızca piyasa verisi veren herkese açık adresi; anahtar gerekmez.
ADRES = "https://data-api.binance.vision/api/v3/klines"

PARITELER = ["BTCUSDT", "ETHUSDT", "SOLUSDT"]

# zaman dilimi adı → (Binance aralık kodu, mum süresi saniye). Hepsi paritenin ilk mumundan
# başlar: bir dilim daha kısa olsaydı, o dilime eski bir tarihten geçildiğinde replay verinin
# başına düşerdi.
ZAMAN_DILIMLERI = {
    "3m": ("3m", 3 * 60),
    "5m": ("5m", 5 * 60),
    "15m": ("15m", 15 * 60),
    "1h": ("1h", 60 * 60),
    "4h": ("4h", 4 * 60 * 60),
    "1D": ("1d", 24 * 60 * 60),
}

# Kısa dilimler (Tur 47) paritenin ilk mumundan değil, yalnız son KISA_GUN günden: bütün geçmiş BTC 3m'de ~1,6 milyon
# mum, ~34 MB olurdu (Cloudflare'in dosya başına 25 MiB sınırını da aşar). Pencere her güncellemede kayar, dosya büyümez.
# Replay daha eski bir tarihteyken 3m/5m'ye geçilirse verinin başına düşülür (forex 15m'de de böyle).
KISA_DILIMLER = {"3m", "5m"}
KISA_GUN = 730

KLASOR = Path(__file__).parent / "veri"

BICIM_SURUMU = 2  # veri.js'teki veriCoz() ile aynı olmalı

# Bu hatalar geçicidir: biraz beklenip aynı istek yeniden denenir. 429 = "çok hızlı istiyorsun",
# 418 = 429'lara rağmen devam edildiği için verilen geçici engel, 5xx = sunucu tarafında arıza.
GECICI_HTTP_KODLARI = {418, 429, 500, 502, 503, 504}
EN_FAZLA_DENEME = 7

# Aynı anda kaç dosya indirilir. Binance'in her isteği buradan ~1,5–2 sn sürüyor ve bu sürenin
# çoğu bant genişliği değil bekleme; dosyalar tek tek inseydi ilk indirme ~40 dk sürerdi, dört
# dosya birlikte inince ~10 dk. Dört akış Binance'in dakikalık istek sınırının çok altında kalır.
PARALEL = 4

# Ctrl+C'ye basılınca iş parçacıklarına "dur" demek için.
DUR = threading.Event()


class Durduruldu(Exception):
    pass


# ─── İndirme ─────────────────────────────────────────────────────────────────

def istek(url: str) -> list:
    """Tek bir isteği yapar; geçici hatalarda bekleyip yeniden dener (2, 4, 8 … en fazla 60 sn).
    Yanıtı gzip'li ister: 1000 mumluk sayfa 175 KB yerine ~55 KB gelir."""
    for deneme in range(1, EN_FAZLA_DENEME + 1):
        try:
            iste = urllib.request.Request(url, headers={"Accept-Encoding": "gzip"})
            with urllib.request.urlopen(iste, timeout=30) as yanit:
                govde = yanit.read()
                if yanit.headers.get("Content-Encoding") == "gzip":
                    govde = gzip.decompress(govde)
                return json.loads(govde)
        except urllib.error.HTTPError as e:
            if e.code not in GECICI_HTTP_KODLARI:
                raise  # ör. 400 = yanlış parite adı; beklemek düzeltmez
            neden = f"HTTP {e.code}"
            # Binance ne kadar bekleneceğini Retry-After başlığında söyleyebilir.
            bekleme = int(e.headers.get("Retry-After") or 0) or min(60, 2 ** deneme)
        except (http.client.HTTPException, OSError, EOFError) as e:
            # OSError: bağlantı kopması, zaman aşımı, DNS; EOFError: yarım gelmiş gzip.
            neden = type(e).__name__
            bekleme = min(60, 2 ** deneme)
        if deneme == EN_FAZLA_DENEME:
            raise RuntimeError(f"{EN_FAZLA_DENEME} denemede de olmadı ({neden}): {url}")
        print(f"    geçici hata ({neden}), {bekleme} sn sonra yeniden deneniyor…", flush=True)
        if DUR.wait(bekleme):
            raise Durduruldu()
    raise AssertionError("buraya gelinmez")


def indir(parite: str, aralik: str, baslangic_ms: int) -> list[list]:
    """baslangic_ms'den itibaren bütün kapanmış mumlar. Binance tek istekte en fazla 1000 mum
    verir; bitene kadar sayfa sayfa ilerler. Fiyat ve hacim Binance'in metninden float'a değil
    Decimal'e çevrilir: hiçbir basamak kaybolmaz ve dosyaya tam sayı olarak yazılabilir."""
    mumlar: list[list] = []
    simdi_ms = int(time.time() * 1000)
    while True:
        if DUR.is_set():
            raise Durduruldu()
        url = f"{ADRES}?symbol={parite}&interval={aralik}&startTime={baslangic_ms}&limit=1000"
        parca = istek(url)
        if not parca:
            break
        for m in parca:
            # m[6] = mumun kapanış zamanı. Henüz kapanmamış (oluşmakta olan) mum alınmaz.
            if m[6] >= simdi_ms:
                continue
            mumlar.append([
                m[0] // 1000,                    # açılış zamanı, saniye (grafik kütüphanesi saniye ister)
                Decimal(m[1]), Decimal(m[2]),    # açılış, yüksek
                Decimal(m[3]), Decimal(m[4]),    # düşük, kapanış
                Decimal(m[5]),                   # hacim (paritenin ilk birimi, ör. BTC)
                Decimal(m[9]),                   # alıcı taraflı (taker buy base) hacim
            ])
        if len(parca) < 1000:
            break
        baslangic_ms = parca[-1][0] + 1
        time.sleep(0.15)  # Binance'e nazik olmak için kısa bekleme
    return mumlar


# ─── Sıkıştırma ──────────────────────────────────────────────────────────────
# Biçimin tamamı veri.js'in başında anlatılıyor; buradaki kodla() ile oradaki veriCoz() aynadır.

def ondalik_sayisi(d: Decimal) -> int:
    """'18993.33000000' → 2, '18000.00000000' → 0. Sondaki sıfırlar bilgi taşımaz."""
    return max(0, -d.normalize().as_tuple().exponent)


def varint_ekle(cikti: bytearray, x: int) -> None:
    """Negatif olmayan tam sayıyı 7'şer bitlik parçalar hâlinde yazar; her baytın en üst biti
    'devamı var' demektir. 0–127 tek bayt, 128–16383 iki bayt tutar, sayı büyüdükçe bayt artar."""
    while x >= 0x80:
        cikti.append((x & 0x7F) | 0x80)
        x >>= 7
    cikti.append(x)


def zigzag(x: int) -> int:
    """İşaretli sayıyı işaretsize katlar: 0, -1, 1, -2, 2 … → 0, 1, 2, 3, 4 … Böylece küçük
    negatif farklar da küçük sayı olur ve varint'te az yer tutar."""
    return 2 * x if x >= 0 else -2 * x - 1


def kodla(mumlar: list[list], sure: int, surum: int = BICIM_SURUMU) -> dict:
    """Mum listesini veri dosyasına yazılacak nesneye çevirir. Sürüm 2: her mumda alıcı hacmi (7. alan)
    var (Binance). Sürüm 1: alıcı hacmi yok (forex, veri_forex.py); CVD o veride çizilmez."""
    if surum not in (1, 2):
        raise ValueError(f"bilinmeyen biçim sürümü: {surum}")
    if surum == 2 and any(len(m) < 7 for m in mumlar):
        raise ValueError("sürüm 2 için her mumda alıcı hacmi (7. alan) olmalı")
    alan = 7 if surum == 2 else 6
    fiyat_ondalik = max(ondalik_sayisi(x) for m in mumlar for x in m[1:5])
    hacim_ondalik = max(ondalik_sayisi(x) for m in mumlar for x in m[5:alan])
    if max(fiyat_ondalik, hacim_ondalik) > 12:  # veri.js'teki 10'un kuvvetleri tablosu 10^12'ye kadar
        raise ValueError(f"çok fazla ondalık basamak: {fiyat_ondalik}, {hacim_ondalik}")

    # Zaman: ilk mum + sabit adım. Adımın tutmadığı yerler (Binance'in bakım/durdurma boşlukları)
    # [indeks, gerçek zaman] olarak ayrıca yazılır; çözücü o indekste saati düzeltip devam eder.
    bosluklar = [
        [i, mumlar[i][0]]
        for i in range(1, len(mumlar))
        if mumlar[i][0] != mumlar[i - 1][0] + sure
    ]

    bayt = bytearray()
    onceki_k = 0
    for m in mumlar:
        a, y, d, k = (int(x.scaleb(fiyat_ondalik)) for x in m[1:5])
        h = int(m[5].scaleb(hacim_ondalik))
        alici = int(m[6].scaleb(hacim_ondalik)) if surum == 2 else 0
        if h < 0 or alici < 0:
            raise ValueError(f"negatif hacim yazılamaz: {m}")
        # JS sayıları 2^53'e kadar tam sayıyı kayıpsız tutar; bu paritelerde en büyüğü ~10^12.
        if max(y, h, alici) >= 2 ** 53:
            raise ValueError(f"sayı JS için fazla büyük: {m}")
        # Her fiyat, çözücünün o anda zaten bildiği en yakın sayıdan farkı olarak yazılır:
        varint_ekle(bayt, zigzag(k - onceki_k))    # kapanış: önceki kapanıştan fark
        varint_ekle(bayt, zigzag(a - onceki_k))    # açılış: önceki kapanıştan fark (çoğu zaman 0)
        varint_ekle(bayt, zigzag(y - max(a, k)))   # yüksek: gövdenin üstünden fitil boyu
        varint_ekle(bayt, zigzag(min(a, k) - d))   # düşük: gövdenin altından fitil boyu
        varint_ekle(bayt, h)                       # hacim: olduğu gibi
        if surum == 2:
            varint_ekle(bayt, alici)               # alıcı taraflı hacim: hacimOndalik ile aynı ölçek
        onceki_k = k

    return {
        "surum": surum,
        "adet": len(mumlar),
        "ilk": mumlar[0][0],
        "adim": sure,
        "bosluklar": bosluklar,
        "fiyatOndalik": fiyat_ondalik,
        "hacimOndalik": hacim_ondalik,
        "veri": base64.b64encode(bytes(bayt)).decode("ascii"),
    }


def coz(nesne: dict) -> list[list]:
    """kodla()'nın tersi; artımlı güncellemede mevcut dosyayı okumak için. veri.js'teki veriCoz()
    ile aynı adımları izler, ama sayıları float yerine Decimal'e çevirir (kayıpsız).
    Sürüm 1 (6 alan) ve sürüm 2 (7 alan) dosyalarını okur."""
    surum = nesne.get("surum")
    if surum not in (1, 2):
        raise ValueError(f"bilinmeyen biçim sürümü: {surum}")
    bayt = base64.b64decode(nesne["veri"])
    fo, ho = nesne["fiyatOndalik"], nesne["hacimOndalik"]
    j = 0

    def oku() -> int:
        nonlocal j
        x, kaydir = 0, 0
        while True:
            b = bayt[j]
            j += 1
            x |= (b & 0x7F) << kaydir
            if b < 0x80:
                return x
            kaydir += 7

    def zz() -> int:
        x = oku()
        return -(x + 1) // 2 if x & 1 else x // 2

    bosluklar = {i: t for i, t in nesne["bosluklar"]}
    mumlar: list[list] = []
    zaman, onceki_k = nesne["ilk"], 0
    for i in range(nesne["adet"]):
        zaman = bosluklar.get(i, zaman)
        k = onceki_k + zz()
        a = onceki_k + zz()
        y = max(a, k) + zz()
        d = min(a, k) - zz()
        h = oku()
        mum = [zaman] + [Decimal(x).scaleb(-fo) for x in (a, y, d, k)] + [Decimal(h).scaleb(-ho)]
        if surum == 2:
            alici = oku()
            mum.append(Decimal(alici).scaleb(-ho))
        mumlar.append(mum)
        zaman += nesne["adim"]
        onceki_k = k
    if j != len(bayt):
        raise ValueError("veri dosyası bozuk: bayt sayısı tutmuyor")
    return mumlar


# ─── Dosya ───────────────────────────────────────────────────────────────────

DOSYA_KALIBI = re.compile(r"veriCoz\((\{.*\})\);", re.S)


def dosya_oku(dosya: Path) -> list[list] | None:
    """Mevcut veri dosyasındaki mumlar (sürüm 1 ve sürüm 2). Eski (düz liste) biçimdeyse ya da
    okunamıyorsa None; o zaman dosya baştan indirilir."""
    try:
        eslesme = DOSYA_KALIBI.search(dosya.read_text(encoding="utf-8"))
        return coz(json.loads(eslesme.group(1))) if eslesme else None
    except (OSError, ValueError, KeyError, IndexError) as e:
        print(f"    {dosya.name} okunamadı ({e}), baştan indirilecek")
        return None


def atomik_yaz(dosya: Path, icerik: str) -> None:
    """Önce yanına geçici dosya yazılır, sonra tek hamlede yerine konur (os.replace). Böylece
    indirme yarıda kesilse ya da o sırada sayfa dosyayı okusa bile yarım yazılmış dosya görülmez."""
    gecici = dosya.with_name(dosya.name + ".tmp")
    with open(gecici, "w", encoding="utf-8", newline="\n") as f:
        f.write(icerik)
        f.flush()
        os.fsync(f.fileno())
    for _ in range(20):
        try:
            os.replace(gecici, dosya)
            return
        except PermissionError:
            # Windows'ta dosya o an başka bir programda (tarayıcı, OneDrive eşitlemesi) açıksa
            # yerine konamaz; yarım saniye sonra genellikle olur.
            time.sleep(0.5)
    os.replace(gecici, dosya)


def dosya_icerigi(anahtar: str, nesne: dict) -> str:
    return (
        "// veri_hazirla.py üretti, elle değiştirme. Biçim: veri.js'in başındaki açıklama.\n"
        "window.VERI = window.VERI || {};\n"
        f"window.VERI[{json.dumps(anahtar)}] = veriCoz("
        + json.dumps(nesne, separators=(",", ":"))
        + ");\n"
    )


def tarih(saniye: int) -> str:
    return datetime.fromtimestamp(saniye, tz=timezone.utc).strftime("%Y-%m-%d %H:%M")


def guncelle(parite: str, ad: str, sifirdan: bool = False) -> None:
    """Bir parite/zaman dilimi dosyasını günceller: dosya varsa yalnızca son mumdan sonrası
    indirilip eklenir; yoksa (ya da sifirdan=True ise) paritenin ilk mumundan başlanır."""
    aralik, sure = ZAMAN_DILIMLERI[ad]
    anahtar = f"{parite}_{ad}"
    dosya = KLASOR / f"{anahtar}.js"

    mevcut = (dosya_oku(dosya) if dosya.exists() and not sifirdan else None) or []
    if mevcut and any(len(m) < 7 for m in mevcut):
        print(f"{parite:8} {ad:>3}: sürüm 1 dosya (alıcı hacmi yok), baştan indiriliyor…", flush=True)
        mevcut = []
    # startTime=0 → Binance paritenin ilk mumundan başlar. Kısa dilimde yalnız son KISA_GUN gün.
    alt_sinir = int(time.time()) - KISA_GUN * 86400 if ad in KISA_DILIMLER else 0
    baslangic_ms = mevcut[-1][0] * 1000 + 1 if mevcut else alt_sinir * 1000
    yeni = indir(parite, aralik, baslangic_ms)
    if mevcut:
        yeni = [m for m in yeni if m[0] > mevcut[-1][0]]
        if not yeni:
            print(f"{parite:8} {ad:>3}: güncel, {len(mevcut)} mum (son {tarih(mevcut[-1][0])})")
            return
    mumlar = [m for m in mevcut + yeni if m[0] >= alt_sinir]
    if not mumlar:
        print(f"{parite:8} {ad:>3}: VERİ GELMEDİ")
        return
    if any(b[0] <= a[0] for a, b in zip(mumlar, mumlar[1:])):
        raise RuntimeError(f"{anahtar}: mum zamanları artan sırada değil, dosya yazılmadı")

    nesne = kodla(mumlar, sure)
    atomik_yaz(dosya, dosya_icerigi(anahtar, nesne))
    ne = f"+{len(yeni)} yeni" if mevcut else "baştan"
    print(
        f"{parite:8} {ad:>3}: {len(mumlar):7} mum ({ne})  "
        f"{tarih(mumlar[0][0])} – {tarih(mumlar[-1][0])}  "
        f"boşluk: {len(nesne['bosluklar'])}  "
        f"{dosya.stat().st_size / 1e6:.2f} MB",
        flush=True,
    )


def main() -> None:
    # Çıktı bir dosyaya ya da başka bir programa yönlendirilirse Windows Türkçe kod sayfasını
    # kullanır; orada olmayan bir karakter betiği çökertmesin, "?" olarak yazılsın.
    sys.stdout.reconfigure(errors="replace")
    argumanlar = sys.argv[1:]
    sifirdan = "--sifirdan" in argumanlar
    dilimler = [a for a in argumanlar if a in ZAMAN_DILIMLERI]
    pariteler = [a.upper() for a in argumanlar if a.upper().endswith("USDT")]
    bilinmeyen = [a for a in argumanlar if a != "--sifirdan" and a not in dilimler and a.upper() not in pariteler]
    if bilinmeyen:
        sys.exit(f"Anlaşılmadı: {' '.join(bilinmeyen)}\nÖrnek: python veri_hazirla.py BTCUSDT 15m --sifirdan")

    KLASOR.mkdir(exist_ok=True)
    # En uzun süren 15m dosyaları önce başlasın diye sıra zaman dilimine göre.
    isler = [(p, ad) for ad in dilimler or ZAMAN_DILIMLERI for p in pariteler or PARITELER]
    hatalar = []
    havuz = ThreadPoolExecutor(PARALEL)
    gelecekler = {havuz.submit(guncelle, p, ad, sifirdan): (p, ad) for p, ad in isler}
    bekleyen = set(gelecekler)
    try:
        while bekleyen:
            # Kısa aralıklarla bakılır ki Ctrl+C Windows'ta da hemen yakalansın.
            biten, bekleyen = wait(bekleyen, timeout=0.5, return_when=FIRST_COMPLETED)
            for g in biten:
                if g.exception():
                    p, ad = gelecekler[g]
                    hatalar.append(f"{p} {ad}")
                    print(f"{p:8} {ad:>3}: HATA, dosya değişmedi: {g.exception()}", flush=True)
    except KeyboardInterrupt:
        DUR.set()
        havuz.shutdown(wait=True, cancel_futures=True)
        sys.exit("Durduruldu. Biten dosyalar yazıldı; yarım kalanlar eski hâlinde, bir sonraki çalıştırma onları tamamlar.")
    havuz.shutdown()
    if hatalar:
        sys.exit(f"Tamamlanamayanlar: {', '.join(hatalar)}. Betiği yeniden çalıştırınca kaldığı yerden devam eder.")


if __name__ == "__main__":
    main()
