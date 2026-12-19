"""
Forex paritelerinin, altının ve endekslerin (EURUSD, GBPUSD, XAUUSD, DXY, NAS100) mum verisini Dukascopy'den indirir ve veri/<PARITE>_<ZD>.js
dosyalarına yazar. Binance'te forex yok; Dukascopy (İsviçre bankası) geçmiş forex verisini ücretsiz ve
anahtarsız veriyor. Biçim veri_hazirla.py ile aynı (kodla, dosya_icerigi oradan gelir).

Kullanım (PowerShell, proje klasöründeyken):
    python veri_forex.py                       # EURUSD, son 10 yıl
    python veri_forex.py DXY                   # ABD dolar endeksi (Dukascopy DOLLARIDXUSD), son 10 yıl
    python veri_forex.py XAUUSD                # altın (ons/USD); GBPUSD; NAS100 (Dukascopy USATECHIDXUSD)
    python veri_paralel.py                     # XAUUSD, GBPUSD, NAS100 aynı anda (her biri ayrı süreç, bekletmede yeniden dener)
    python veri_forex.py EURUSD 2016-12-01     # başlangıç tarihi elle
    python veri_forex.py EURUSD --kisa         # yalnız 3m ve 5m (son KISA_GUN gün, dakikalık günlerden; Tur 47)

Kaynak (datafeed.dukascopy.com/datafeed/<PARITE>/…, ay 0'dan sayılır, dosyalar LZMA, kayıt 24 bayt büyük sonlu:
saniye, açılış, kapanış, düşük, yüksek (tam sayı, EURUSD'de × 10^5), hacim (float32); fiyat BID):
  - <yıl>/<ay>/BID_candles_hour_1.bi5         bir ayın saatlik mumları (saniye ay başından). 1h, 4h, 1D buradan:
                                               10 yıl ~120 istek.
  - <yıl>/<ay>/<gün>/BID_candles_min_1.bi5    bir günün dakikalık mumları (saniye gün başından). 15m buradan
                                               (son 2 yıl ~620 istek) ve saatlik dosyası henüz çıkmamış son ay buradan.
Dukascopy hızlı isteğe 503 verip IP'yi bir süre bekletiyor (Tur 29'da 8 akışla engellendi): tek akış, istek arası
mola, uzun bekleme. Dakikalık günler yeniden eskiye iner; bir gün inmezse dakika indirmesi orada durur ve 15m
dosyası elde olan kesintisiz son günlerden yazılır. Betik yeniden çalıştırılınca kaldığı yerden devam eder.

Kurallar:
  - Hacmi 0 olan mum piyasa kapalıyken yazılmış yer tutucudur (önceki fiyatın kopyası); atlanır. Hafta sonu ve
    tatiller böylece boşluk olur (veri.js "bosluklar").
  - Zaman "seans saati"nde: New York saati + 7 (Tur 30; ortak.js SEANS_KAYMASI). NY 17:00 kapanışı 00:00 olur;
    15m, 1h, 4h, 1D bu saate hizalı. Sonuç TradingView'in forex mumlarıyla aynı: gün NY 17:00'de kapanır, Pazar
    mumu yok, 4h mumları NY 17-21-01-05-09-13'te açılır. Uygulamanın UTC kova hesabı değişmeden çalışır; grafikte
    saatler "NY+7" yazar. Yaz saati kuralı ortak.js'teki nyYazAraligi ile aynı olmalı.
  - Alıcı taraflı hacim yok: dosyalar sürüm 1 (CVD bu paritede çizilmez). Hacim Dukascopy'nin hacmidir
    (likidite sağlayıcısındaki işlem miktarı, milyon birim), piyasanın tamamı değil; göreli okunmalı.

Ham dosyalar .onbellek/dukascopy/<PARITE>/ altında (git'e girmez; günler gun/, aylar ay/). Bitmemiş gün ve ay
önbelleğe yazılmaz. Cumartesi günleri işlem olmadığı için atlanır. Yalnız Python'un kendi kütüphaneleri.
"""

from __future__ import annotations

import lzma
import random
import struct
import sys
import time
import urllib.error
import urllib.request
from datetime import date, datetime, timedelta, timezone
from decimal import Decimal
from pathlib import Path

from veri_hazirla import KLASOR, atomik_yaz, dosya_icerigi, kodla, tarih

KOK = Path(__file__).parent
ONBELLEK = KOK / ".onbellek" / "dukascopy"
KAYNAK = "https://datafeed.dukascopy.com/datafeed/{p}/"

# parite → (Dukascopy'deki adı, fiyatın tam sayı ölçeği "point"): EURUSD 1,08540 → 108540; DXY 101,051 → 101051.
# DXY (Tur 35): ABD dolar endeksi CFD'si DOLLARIDXUSD; ICE gibi gün NY 17:00'de kapanır, her gün 1 saat ara verir.
# Tur 39: XAUUSD (altın, ons/USD; 2650,125 → 2650125), GBPUSD, NAS100 (Nasdaq 100 CFD'si USATECHIDXUSD; 21000,125 → 21000125).
FOREX = {"EURUSD": ("EURUSD", 5), "DXY": ("DOLLARIDXUSD", 3), "GBPUSD": ("GBPUSD", 5), "XAUUSD": ("XAUUSD", 3),
         "NAS100": ("USATECHIDXUSD", 3)}
YIL = 10
KISA_GUN = 730       # 3m/5m penceresi (veri_hazirla.py ile aynı); inmeyen günde durulur, elde olan son günler yazılır
DAKIKA_YIL = 2       # 15m yalnız son 2 yıl: Dukascopy bekletmesiyle 10 yıl parite başına 4-5 gün sürüyordu (Osman, 2026-12-04)
MOLA = 0.4            # istekler arası (sn)
EN_FAZLA_DENEME = 8   # bekleme 1, 2, 4 … 60 sn
SEANS_KAYMASI = 7 * 3600


class Inmedi(Exception):
    pass


# ─── Saat ────────────────────────────────────────────────────────────────────
def ny_yaz_araligi(yil: int) -> tuple[int, int]:
    """ABD yaz saati (2007'den beri): Mart'ın 2. Pazarı 07:00 UTC → Kasım'ın 1. Pazarı 06:00 UTC."""
    def pazar(ay: int, kacinci: int) -> int:
        ilk = date(yil, ay, 1).weekday()  # Pazartesi 0 … Pazar 6
        return 1 + (6 - ilk) % 7 + 7 * (kacinci - 1)
    bas = datetime(yil, 3, pazar(3, 2), 7, tzinfo=timezone.utc)
    son = datetime(yil, 11, pazar(11, 1), 6, tzinfo=timezone.utc)
    return int(bas.timestamp()), int(son.timestamp())


def ny_farki(t: int) -> int:
    """New York'un UTC'den farkı (sn): yazın −4 saat, kışın −5 saat."""
    bas, son = ny_yaz_araligi(datetime.fromtimestamp(t, tz=timezone.utc).year)
    return -4 * 3600 if bas <= t < son else -5 * 3600


def seans_saati(t: int) -> int:
    """Gerçek UTC anı → seans saati (NY + 7)."""
    return t + ny_farki(t) + SEANS_KAYMASI


def utc(g: date) -> int:
    return int(datetime(g.year, g.month, g.day, tzinfo=timezone.utc).timestamp())


# ─── İndirme ─────────────────────────────────────────────────────────────────
def indir(yol: Path, url: str, onbellege: bool) -> bytes:
    """Ham dosyayı önbellekten ya da Dukascopy'den getirir. Dosya yok (404) → b"". İnmezse Inmedi."""
    if yol.exists():
        return yol.read_bytes()
    veri = None
    for deneme in range(EN_FAZLA_DENEME):
        try:
            time.sleep(MOLA)
            istek = urllib.request.Request(url, headers={"User-Agent": "backtest-defteri/1.0"})
            with urllib.request.urlopen(istek, timeout=40) as r:
                veri = r.read()
            break
        except urllib.error.HTTPError as e:
            if e.code == 404:
                veri = b""
                break
        except (urllib.error.URLError, TimeoutError, ConnectionError, OSError):
            pass
        time.sleep(min(60, 2 ** deneme) + random.random())
    if veri is None:
        raise Inmedi(url)
    if onbellege:
        yol.parent.mkdir(parents=True, exist_ok=True)
        gecici = yol.with_suffix(".gecici")
        gecici.write_bytes(veri)
        gecici.replace(yol)
    return veri


def coz(ham: bytes, taban: int, olcek: int) -> list[list]:
    """Ham dosya → [seans_saati, a, y, d, k, hacim]; hacmi 0 olanlar atlanır. taban: dosyanın UTC başlangıcı."""
    if not ham:
        return []
    d = lzma.decompress(ham, format=lzma.FORMAT_ALONE)
    if len(d) % 24:
        raise ValueError(f"bozuk dosya ({len(d)} bayt)")
    cikti = []
    for i in range(0, len(d), 24):
        sn, a, k, dus, y, h = struct.unpack(">5if", d[i:i + 24])
        if h <= 0:
            continue
        # İşlem olan mumun hacmi 0'a yuvarlanmasın: uygulama hacmi 0 mumu yer tutucu sayıp atlar (Tur 48, altın ve NAS100).
        fiyat = [Decimal(x).scaleb(-olcek) for x in (a, y, dus, k)]
        cikti.append([seans_saati(taban + sn), *fiyat, Decimal(repr(max(0.01, round(h, 2))))])
    return cikti


def gun(parite: str, g: date, bugun: date) -> list[list]:
    url = KAYNAK.format(p=FOREX[parite][0]) + f"{g.year}/{g.month - 1:02d}/{g.day:02d}/BID_candles_min_1.bi5"
    ham = indir(ONBELLEK / parite / "gun" / f"{g.isoformat()}.bi5", url, onbellege=g < bugun)
    return coz(ham, utc(g), FOREX[parite][1])


def ay(parite: str, yil: int, a: int, bugun: date) -> list[list]:
    bitti = date(yil + (a == 12), a % 12 + 1, 1) <= bugun
    url = KAYNAK.format(p=FOREX[parite][0]) + f"{yil}/{a - 1:02d}/BID_candles_hour_1.bi5"
    ham = indir(ONBELLEK / parite / "ay" / f"{yil}-{a:02d}.bi5", url, onbellege=bitti)
    return coz(ham, utc(date(yil, a, 1)), FOREX[parite][1])


def birlestir(mumlar: list[list], sure: int) -> list[list]:
    """Mumları (seans saatinde) sure'lik mumlara toplar (kova açılışı = mum zamanı)."""
    cikti: list[list] = []
    for m in mumlar:
        b = m[0] - m[0] % sure
        if cikti and cikti[-1][0] == b:
            s = cikti[-1]
            s[2] = max(s[2], m[2])
            s[3] = min(s[3], m[3])
            s[4] = m[4]
            s[5] += m[5]
        else:
            cikti.append([b, m[1], m[2], m[3], m[4], m[5]])
    return cikti


def yaz(parite: str, ad: str, sure: int, mumlar: list[list]) -> None:
    if any(b[0] <= a[0] for a, b in zip(mumlar, mumlar[1:])):
        raise RuntimeError(f"{parite} {ad}: zamanlar artan sırada değil, yazılmadı")
    anahtar = f"{parite}_{ad}"
    dosya = KLASOR / f"{anahtar}.js"
    nesne = kodla(mumlar, sure, surum=1)
    atomik_yaz(dosya, dosya_icerigi(anahtar, nesne))
    print(f"{parite} {ad:>3}: {len(mumlar):7} mum  {tarih(mumlar[0][0])} – {tarih(mumlar[-1][0])} (NY+7)  "
          f"boşluk: {len(nesne['bosluklar'])}  {dosya.stat().st_size / 1e6:.2f} MB", flush=True)


def main() -> None:
    sys.stdout.reconfigure(errors="replace")
    arg = [a for a in sys.argv[1:] if a != "--kisa"]
    kisa = "--kisa" in sys.argv[1:]
    parite = (arg[0] if arg else "EURUSD").upper()
    if parite not in FOREX:
        sys.exit(f"Bilinmeyen parite: {parite}. Desteklenen: {', '.join(FOREX)}")
    bugun = datetime.now(timezone.utc).date()
    bas = date.fromisoformat(arg[1]) if len(arg) > 1 else date(bugun.year - YIL, bugun.month, 1)
    KLASOR.mkdir(exist_ok=True)
    if kisa:
        sys.exit(kisa_dilimler(parite, bugun))

    # 1) Saatlik: biten aylar aylık dosyadan; dosyası olmayan ay (çıkmamış son ay) günlerin dakikalarından.
    saatlik: list[list] = []
    aylar = []
    y, a = bas.year, bas.month
    while (y, a) <= (bugun.year, bugun.month):
        aylar.append((y, a))
        y, a = (y + 1, 1) if a == 12 else (y, a + 1)
    print(f"{parite}: {len(aylar)} ay, saatlik mumlar…", flush=True)
    for i, (y, a) in enumerate(aylar):
        mumlar = ay(parite, y, a, bugun)
        # Saatlik dosyası boş ay: yalnız son iki ayda (dosyası henüz çıkmamış olabilir) günlerden kurulur; daha eskisi
        # verinin başlangıcından öncedir (DXY), gün gün sormak binlerce boş istek olurdu.
        if not mumlar and (bugun - date(y, a, 1)).days < 62:
            g = date(y, a, 1)
            while g.month == a and g <= bugun:
                if g.weekday() != 5:
                    mumlar += birlestir(gun(parite, g, bugun), 3600)
                g += timedelta(1)
        saatlik += mumlar
        if (i + 1) % 24 == 0:
            print(f"  {i + 1}/{len(aylar)} ay", flush=True)
    saatlik = [m for m in saatlik if m[0] >= seans_saati(utc(bas))]
    if not saatlik:
        sys.exit(f"{parite}: {bas} sonrası veri yok")
    # Kaynağın verisi istenen başlangıçtan sonra başlıyorsa (DXY), dakika indirmesi verinin ilk gününden geriye gitmez.
    ilk_gun = datetime.fromtimestamp(saatlik[0][0] - SEANS_KAYMASI, tz=timezone.utc).date() - timedelta(2)
    if ilk_gun > bas:
        print(f"  {parite} verisi {ilk_gun + timedelta(2)} civarında başlıyor", flush=True)
        bas = ilk_gun
    for ad, sure in (("1h", 3600), ("4h", 14400), ("1D", 86400)):
        yaz(parite, ad, sure, birlestir(saatlik, sure) if sure > 3600 else saatlik)

    # 2) 15m (son DAKIKA_YIL yıl): dakikalık günler yeniden eskiye; inmeyen günde durulur, elde olan kesintisiz son günler yazılır.
    bas = max(bas, date(bugun.year - DAKIKA_YIL, bugun.month, bugun.day if (bugun.month, bugun.day) != (2, 29) else 28))
    dakika_gunleri: list[list[list]] = []
    g = bugun
    inen = 0
    while g >= bas:
        if g.weekday() != 5:
            try:
                dakika_gunleri.append(gun(parite, g, bugun))
            except Inmedi:
                if g == bugun:  # bitmemiş gün önbelleğe yazılmaz, her turda yeniden istenir; inmezse atla, eski günlere geç
                    print(f"  {g}: bugünün dosyası inmedi, atlandı", flush=True)
                    g -= timedelta(1)
                    continue
                print(f"  {g}: inmedi, dakika indirmesi burada durdu (yeniden çalıştırınca devam eder)", flush=True)
                break
            inen += 1
            if inen % 250 == 0:
                print(f"  15m: {g} geriye kadar {inen} gün", flush=True)
        g -= timedelta(1)
    dakika = [m for gunluk in reversed(dakika_gunleri) for m in gunluk]
    if dakika:
        yaz(parite, "15m", 900, birlestir(dakika, 900))
    if g >= bas:
        sys.exit(3)  # 15m eksik: yeniden çalıştırınca kaldığı yerden devam eder


def kisa_dilimler(parite: str, bugun: date) -> int:
    """3m ve 5m (Tur 47): son KISA_GUN günün dakikalık günleri yeniden eskiye; inmeyen günde durulur ve elde olan
    kesintisiz son günler yazılır (15m'deki kural). 1h/4h/1D/15m dosyalarına dokunulmaz. Eksikse çıkış kodu 3."""
    bas = bugun - timedelta(KISA_GUN)
    gunler: list[list[list]] = []
    g = bugun
    while g >= bas:
        if g.weekday() != 5:
            try:
                gunler.append(gun(parite, g, bugun))
            except Inmedi:
                if g == bugun:
                    g -= timedelta(1)
                    continue
                print(f"  {g}: inmedi, burada durdu (yeniden çalıştırınca devam eder)", flush=True)
                break
            if len(gunler) % 100 == 0:
                print(f"  kısa: {g} geriye kadar {len(gunler)} gün", flush=True)
        g -= timedelta(1)
    dakika = [m for gunluk in reversed(gunler) for m in gunluk]
    if g >= bas and (KLASOR / f"{parite}_3m.js").exists():
        # Yarım inen günler HistData'yla dolmuş 2 yıllık dosyayı kısaltmasın (Tur 48).
        print(f"  mevcut 3m/5m korundu; yeni günleri eklemek için: python veri_histdata.py {parite} --kisa", flush=True)
        return 3
    if dakika:
        for ad, sure in (("3m", 180), ("5m", 300)):
            yaz(parite, ad, sure, birlestir(dakika, sure))
    return 3 if g >= bas else 0


if __name__ == "__main__":
    main()
