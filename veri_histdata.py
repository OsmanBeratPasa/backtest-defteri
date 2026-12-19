"""
Forex 15m verisini HistData.com'un ücretsiz dakikalık (M1) dosyalarından tamamlar. Dukascopy 15m'yi bekletme yüzünden
yalnız son birkaç ay verebildi (2026-12-06'da 429); HistData yılda tek dosya verir, 10 yıl ~16 istek.

Kullanım (PowerShell, proje klasöründeyken):
    python veri_histdata.py                    # EURUSD, 2016-12-01'den
    python veri_histdata.py GBPUSD 2018-01-01  # parite ve başlangıç elle
    python veri_histdata.py NAS100 2019-01-01  # NASDAQ yalnız 2019'dan (aşağıda)
    python veri_histdata.py EURUSD --kisa      # yalnız 3m ve 5m, son KISA_GUN gün (Tur 48); 15m'ye dokunmaz

Yapılanlar (2026-12-07): EURUSD, GBPUSD, XAUUSD 2016-12-01'den; NAS100 2019-01-01'den. NAS100'de HistData NSXUSD ile
Dukascopy USATECHIDXUSD 2016-2018'de saat doğru olduğu hâlde 20 puana varan fiyat farkı veriyor (farklı enstrüman/baz);
15m ile 1h grafikleri çelişmesin diye NAS100 2019'dan başlatıldı (2019'dan beri %100 tutuyor). XAUUSD 2017-2018'de
saatlik açılışların %97-99'u 0,5 $ içinde.

Kaynak: sayfa https://www.histdata.com/download-free-forex-historical-data/?/ascii/1-minute-bar-quotes/<parite>/<yıl>
(bu yıl için /<yıl>/<ay>), içindeki gizli form (tk anahtarı sayfa başına) /get.php'ye POST edilir, ZIP gelir.
Satır: "20240101 170000;açılış;yüksek;düşük;kapanış;0" (fiyat BID).

Kurallar:
  - **Hacim yok** (HistData hep 0 yazar). Bu mumlarda hacim 0; VWAP o dönemde tipik fiyata düşer, hacim
    göstergeleri boş kalır. Osman: "hacim olmasa bile indir" (2026-12-07).
  - Saat: HistData "EST" yazar ama sabit EST değil. Dukascopy'nin saatlik mumlarıyla karşılaştırınca: 2019'dan beri
    UTC−5, yaz saati **Avrupa** takvimiyle (Mart'ın son Pazarı – Ekim'in son Pazarı UTC−4); 2017-2018'de New York
    yerel saati (ABD yaz saati). Yanlış kural her yıl Mart'ın 2-3 haftasında ve Ekim sonu/Kasım başında 1 saat
    kaydırıyordu (ABD ile Avrupa'nın yaz saati tarihleri farklı). Bu kuralla 2019-2026 açılış/yüksek/düşük %100
    tuttu. Gerçek UTC'ye çevrilip seans saatine (NY + 7, veri_forex.py) geçilir.
    Seans saatinde Cumartesi/Pazar düşen dakikalar atılır.
  - Birleştirme: mevcut <PARITE>_15m.js'teki hacimli mumlar (Dukascopy) aynen kalır; HistData yalnız onların ilk
    mumundan önceki dönemi doldurur. Dosyada hacim 0'lı mum (önceki HistData çalıştırması) varsa atılıp yeniden
    kurulur; betik tekrar çalıştırılabilir. veri_forex.py 15m'yi yeniden yazarsa bu betik tekrar çalıştırılmalı.

  - --kisa (Tur 48): Dukascopy önbelleğindeki kesintisiz son günler (hacimli) aynen alınır, öncesi ve sonrası
    HistData'dan (hacimsiz) dolar. Yeni Dukascopy günü inmişse yeniden çalıştırmak yeter. DXY (UDXUSD) yalnız burada.

ZIP'ler .onbellek/histdata/<PARITE>/ altında (git'e girmez). Bitmemiş ay önbelleğe yazılmaz. Yalnız Python'un kendi
kütüphaneleri.
"""

from __future__ import annotations

import io
import re
import sys
import time
import urllib.parse
import urllib.request
import zipfile
from datetime import date, datetime, timedelta, timezone
from decimal import Decimal
from pathlib import Path

import veri_forex
from veri_forex import FOREX, KISA_GUN, birlestir, ny_farki, seans_saati, utc, yaz
from veri_hazirla import KLASOR, dosya_oku

KOK = Path(__file__).parent
ONBELLEK = KOK / ".onbellek" / "histdata"
SAYFA = "https://www.histdata.com/download-free-forex-historical-data/?/ascii/1-minute-bar-quotes/{p}/{yol}"
INDIR = "https://www.histdata.com/get.php"
AJAN = {"User-Agent": "Mozilla/5.0 (backtest-defteri)"}
HISTDATA = {"EURUSD": "eurusd", "GBPUSD": "gbpusd", "XAUUSD": "xauusd", "NAS100": "nsxusd", "DXY": "udxusd"}
MOLA = 2.0  # istekler arası (sn), siteyi yormamak için


def istek(url: str, veri: bytes | None = None, referer: str | None = None) -> bytes:
    basliklar = dict(AJAN)
    if referer:
        basliklar["Referer"] = referer
    for deneme in range(5):
        try:
            time.sleep(MOLA)
            with urllib.request.urlopen(urllib.request.Request(url, data=veri, headers=basliklar), timeout=120) as r:
                return r.read()
        except OSError as e:
            print(f"    {url}: {e}, yeniden ({deneme + 1}/5)", flush=True)
            time.sleep(10 * (deneme + 1))
    raise RuntimeError(f"inmedi: {url}")


def zip_indir(parite: str, yol: str, onbellege: bool) -> bytes:
    """yol: '2024' (bütün yıl) ya da '2026/3' (bu yılın bir ayı)."""
    dosya = ONBELLEK / parite / (yol.replace("/", "-") + ".zip")
    if dosya.exists():
        return dosya.read_bytes()
    sayfa_url = SAYFA.format(p=HISTDATA[parite], yol=yol)
    html = istek(sayfa_url).decode("utf-8", "replace")
    form = re.search(r'<form id="file_down".*?</form>', html, re.S)
    if not form:
        raise RuntimeError(f"{sayfa_url}: indirme formu yok")
    alanlar = dict(re.findall(r'<input type="hidden" name="(\w+)" id="\w+" value="([^"]*)"', form.group(0)))
    if not alanlar.get("tk"):
        raise RuntimeError(f"{sayfa_url}: dosya yok (tk boş)")
    ham = istek(INDIR, urllib.parse.urlencode(alanlar).encode(), referer=sayfa_url)
    if not ham.startswith(b"PK"):
        raise RuntimeError(f"{sayfa_url}: ZIP gelmedi ({len(ham)} bayt)")
    if onbellege:
        dosya.parent.mkdir(parents=True, exist_ok=True)
        gecici = dosya.with_suffix(".gecici")
        gecici.write_bytes(ham)
        gecici.replace(dosya)
    return ham


def ab_yaz_araligi(yil: int) -> tuple[int, int]:
    """Avrupa yaz saati: Mart'ın son Pazarı 01:00 UTC → Ekim'in son Pazarı 01:00 UTC."""
    def son_pazar(ay: int) -> int:
        g = date(yil, ay, 31)
        return 31 - (g.weekday() + 1) % 7
    bas = datetime(yil, 3, son_pazar(3), 1, tzinfo=timezone.utc)
    son = datetime(yil, 10, son_pazar(10), 1, tzinfo=timezone.utc)
    return int(bas.timestamp()), int(son.timestamp())


def gercek_utc(yerel: int) -> int:
    """HistData saati → gerçek UTC. 2019'dan önce New York yerel saati (ABD yaz saati); 2019'dan beri UTC−5,
    yaz saati Avrupa takvimiyle (UTC−4)."""
    t = yerel + 5 * 3600
    yil = datetime.fromtimestamp(t, tz=timezone.utc).year
    if yil < 2019:
        return t - 3600 if ny_farki(t - 3600) == -4 * 3600 else t
    bas, son = ab_yaz_araligi(yil)
    return t - 3600 if bas <= t - 3600 < son else t


def coz(ham: bytes) -> list[list]:
    """ZIP → [seans_saati, a, y, d, k, 0] dakikalık mumlar."""
    z = zipfile.ZipFile(io.BytesIO(ham))
    ad = next(n for n in z.namelist() if n.lower().endswith(".csv"))
    cikti = []
    for satir in io.TextIOWrapper(z.open(ad), encoding="ascii"):
        p = satir.strip().split(";")
        if len(p) < 5:
            continue
        yerel = int(datetime.strptime(p[0], "%Y%m%d %H%M%S").replace(tzinfo=timezone.utc).timestamp())
        t = seans_saati(gercek_utc(yerel))
        if datetime.fromtimestamp(t, tz=timezone.utc).weekday() >= 5:  # seans Cumartesi/Pazar: piyasa kapalı
            continue
        a, y, d, k = (Decimal(x) for x in p[1:5])
        cikti.append([t, a, y, d, k, Decimal(0)])
    return cikti


def dukascopy_gunleri(parite: str) -> list[list]:
    """Önbellekteki en yeni günden geriye kesintisiz günlerin dakikaları (ağa çıkmaz)."""
    klasor = veri_forex.ONBELLEK / parite / "gun"
    dosyalar = {date.fromisoformat(d.stem): d for d in klasor.glob("*.bi5")}
    if not dosyalar:
        return []
    gunler, g = [], max(dosyalar)
    while g in dosyalar or g.weekday() == 5:
        if g in dosyalar:
            gunler.append(veri_forex.coz(dosyalar[g].read_bytes(), utc(g), FOREX[parite][1]))
        g -= timedelta(1)
    return [m for gunluk in reversed(gunler) for m in gunluk]


def kisa(parite: str, bugun: date) -> None:
    """3m ve 5m: HistData dakikaları + önbellekteki Dukascopy günleri, son KISA_GUN gün."""
    bas = bugun - timedelta(KISA_GUN)
    dakika: dict[int, list] = {}
    yollar = [str(yil) for yil in range(bas.year, bugun.year)] + [f"{bugun.year}/{i}" for i in range(1, bugun.month + 1)]
    for yol in yollar:
        bitti = yol != f"{bugun.year}/{bugun.month}"
        try:
            mumlar = coz(zip_indir(parite, yol, onbellege=bitti))
        except RuntimeError as e:
            if bitti:
                raise
            print(f"  {yol}: yok, atlandı ({e})", flush=True)
            continue
        dakika.update((m[0], m) for m in mumlar if m[0] >= utc(bas))
    hacimli = [m for m in dukascopy_gunleri(parite) if m[0] >= utc(bas)]
    if hacimli:
        ilk, son = hacimli[0][0], hacimli[-1][0]
        dakika = {t: m for t, m in dakika.items() if t < ilk or t > son}
        dakika.update((m[0], m) for m in hacimli)
    print(f"{parite}: {len(dakika) - len(hacimli)} dakika HistData, {len(hacimli)} dakika Dukascopy", flush=True)
    sirali = [dakika[t] for t in sorted(dakika)]
    for ad, sure in (("3m", 180), ("5m", 300)):
        yaz(parite, ad, sure, birlestir(sirali, sure))


def main() -> None:
    sys.stdout.reconfigure(errors="replace")
    arg = [a for a in sys.argv[1:] if a != "--kisa"]
    parite = (arg[0] if arg else "EURUSD").upper()
    if parite not in HISTDATA:
        sys.exit(f"Bilinmeyen parite: {parite}. Desteklenen: {', '.join(HISTDATA)}")
    bas = date.fromisoformat(arg[1]) if len(arg) > 1 else date(2016, 12, 1)
    bugun = datetime.now(timezone.utc).date()
    if "--kisa" in sys.argv[1:]:
        kisa(parite, bugun)
        return
    if parite == "DXY":
        sys.exit("DXY yalnız --kisa ile (15m'si Dukascopy'den)")

    mevcut = dosya_oku(KLASOR / f"{parite}_15m.js") or []
    hacimli = [m for m in mevcut if m[5] > 0]
    sinir = hacimli[0][0] if hacimli else None
    print(f"{parite}: mevcut 15m {len(hacimli)} hacimli mum"
          + (f", ilki {datetime.fromtimestamp(sinir, tz=timezone.utc):%Y-%m-%d %H:%M} (NY+7)" if sinir else ""),
          flush=True)

    parcalar = [str(y) for y in range(bas.year, bugun.year)]
    parcalar += [f"{bugun.year}/{a}" for a in range(1, bugun.month + 1)]
    dakika: list[list] = []
    for yol in parcalar:
        y, _, a = yol.partition("/")
        bitti = not a or (int(y), int(a)) < (bugun.year, bugun.month)
        try:
            mumlar = coz(zip_indir(parite, yol, onbellege=bitti))
        except RuntimeError as e:
            if not bitti:  # bu ayın dosyası henüz çıkmamış olabilir
                print(f"  {yol}: yok, atlandı ({e})", flush=True)
                continue
            raise
        print(f"  {yol}: {len(mumlar)} dakika", flush=True)
        dakika += mumlar

    ilk = int(datetime(bas.year, bas.month, bas.day, tzinfo=timezone.utc).timestamp())
    dakika.sort(key=lambda m: m[0])
    dakika = [m for i, m in enumerate(dakika) if m[0] >= ilk and (i == 0 or m[0] != dakika[i - 1][0])]
    eski = birlestir(dakika, 900)
    if sinir is not None:
        eski = [m for m in eski if m[0] < sinir]
    if not eski and not hacimli:
        sys.exit(f"{parite}: veri yok")
    print(f"  HistData: {len(eski)} mum (hacimsiz), Dukascopy: {len(hacimli)} mum (hacimli)", flush=True)
    yaz(parite, "15m", 900, eski + hacimli)


if __name__ == "__main__":
    main()
