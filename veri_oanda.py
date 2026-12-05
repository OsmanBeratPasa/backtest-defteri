"""
XAUUSD (altın), GBPUSD ve NAS100 mum verisini OANDA'nın v20 API'sinden indirir ve veri/<PARITE>_<ZD>.js dosyalarına
yazar (Tur 40). Dukascopy (veri_forex.py) hızlı isteği bekletip bu üçünü günlerce indirtiyordu; OANDA 5000 mumu tek
istekte veriyor, üç paritenin 10 yılı (1h ve 15m) birkaç dakika sürüyor. Pariteler aynı anda (paralel) iner.

Anahtar: OANDA demo (practice) hesabında oluşturulan kişisel API anahtarı (token). Betik onu sırayla
OANDA_ANAHTAR ortam değişkeninden ya da proje klasöründeki .oanda-anahtar dosyasından okur (dosya git'e girmez).
Anahtar gerçek (live) hesabınsa OANDA_ORTAM=live.

Kullanım (PowerShell, proje klasöründeyken):
    python veri_oanda.py                       # XAUUSD, GBPUSD, NAS100 aynı anda, son 10 yıl
    python veri_oanda.py XAUUSD                # yalnız biri
    python veri_oanda.py NAS100 2018-01-01     # başlangıç tarihi elle

Kurallar (veri_forex.py ile aynı biçim, böylece uygulama farkı görmez):
  - Fiyat BID (Dukascopy gibi). Yalnız tamamlanmış mumlar; OANDA işlem olmayan dakikaya mum vermez, hafta sonu boşluk olur.
  - Zaman "seans saati"nde: New York + 7 (ortak.js SEANS_KAYMASI). 1h ve 15m OANDA'dan; 4h ve 1D 1h'ten birleştirilir,
    90m/30m/2h… uygulamada 15m'den. Gün NY 17:00'de kapanır, 4h mumları NY 17-21-01-05-09-13'te açılır.
  - Hacim OANDA'nın "tick volume"udur (mumdaki fiyat değişikliği sayısı), işlem miktarı değil; göreli okunmalı.
    Alıcı taraflı hacim yok: dosyalar sürüm 1 (CVD bu paritelerde çizilmez).
Yalnız Python'un kendi kütüphaneleri.
"""

from __future__ import annotations

import json
import os
import sys
import threading
import time
import urllib.error
import urllib.parse
import urllib.request
from datetime import date, datetime, timezone
from decimal import Decimal
from pathlib import Path

from veri_forex import birlestir, seans_saati, utc, yaz
from veri_hazirla import KLASOR

KOK = Path(__file__).parent
SUNUCU = {"practice": "https://api-fxpractice.oanda.com", "live": "https://api-fxtrade.oanda.com"}
# parite → OANDA enstrüman adı
OANDA = {"XAUUSD": "XAU_USD", "GBPUSD": "GBP_USD", "NAS100": "NAS100_USD"}
YIL = 10
ADET = 5000            # OANDA'nın istek başına en çok mumu
EN_FAZLA_DENEME = 6
_kilit = threading.Lock()


def soyle(metin: str) -> None:
    with _kilit:
        print(metin, flush=True)


def anahtar_bul() -> str:
    a = os.environ.get("OANDA_ANAHTAR", "").strip()
    dosya = KOK / ".oanda-anahtar"
    if not a and dosya.exists():
        a = dosya.read_text(encoding="utf-8-sig").strip()
    if not a:
        sys.exit("OANDA anahtarı yok. OANDA demo hesabında API anahtarı oluştur, proje klasöründe .oanda-anahtar "
                 "dosyasına yaz (ya da OANDA_ANAHTAR ortam değişkenine). Ayrıntı: KILAVUZ.md, 'OANDA'.")
    return a


def istek(url: str, anahtar: str) -> dict:
    hata = None
    for deneme in range(EN_FAZLA_DENEME):
        try:
            r = urllib.request.Request(url, headers={"Authorization": f"Bearer {anahtar}",
                                                     "Accept-Datetime-Format": "UNIX",
                                                     "User-Agent": "backtest-defteri/1.0"})
            with urllib.request.urlopen(r, timeout=60) as y:
                return json.loads(y.read())
        except urllib.error.HTTPError as e:
            govde = e.read().decode("utf-8", "replace")[:300]
            if e.code in (400, 401, 403, 404):
                # Anahtar ya da istek hatası: tekrar denemek düzeltmez. Anahtarın kendisi yazılmaz.
                sys.exit(f"OANDA {e.code}: {govde}"
                         + ("\nAnahtar geçersiz ya da başka ortamın (demo/gerçek) anahtarı. Gerçek hesapsa OANDA_ORTAM=live."
                            if e.code in (401, 403) else ""))
            hata = f"HTTP {e.code}"
        except (urllib.error.URLError, TimeoutError, ConnectionError, OSError) as e:
            hata = str(e)
        time.sleep(2 ** deneme)
    raise RuntimeError(f"OANDA isteği {EN_FAZLA_DENEME} denemede olmadı: {hata}")


def mumlar_coz(cevap: dict) -> list[list]:
    """OANDA cevabı → [seans_saati, a, y, d, k, hacim]; tamamlanmamış ve hacimsiz mumlar atlanır."""
    cikti = []
    for m in cevap.get("candles", []):
        if not m.get("complete") or not m.get("volume"):
            continue
        b = m["bid"]
        t = int(Decimal(m["time"]))
        cikti.append([seans_saati(t), Decimal(b["o"]), Decimal(b["h"]), Decimal(b["l"]), Decimal(b["c"]),
                      Decimal(m["volume"])])
    return cikti


def indir(parite: str, granul: str, sure: int, bas: int, anahtar: str, sunucu: str) -> list[list]:
    """bas (gerçek UTC sn) → şimdi arası bütün tamamlanmış mumlar, sayfa sayfa."""
    mumlar: list[list] = []
    simdi = time.time()
    t = bas
    sayfa = 0
    while t < simdi - sure:
        q = urllib.parse.urlencode({"granularity": granul, "price": "B", "from": str(t), "count": ADET,
                                    "includeFirst": "true"})
        cevap = istek(f"{sunucu}/v3/instruments/{OANDA[parite]}/candles?{q}", anahtar)
        ham = cevap.get("candles", [])
        if not ham:
            break
        mumlar += mumlar_coz(cevap)
        son = int(Decimal(ham[-1]["time"]))
        if son + sure <= t:
            break
        t = son + sure
        sayfa += 1
        if len(ham) < ADET and not ham[-1].get("complete"):
            break  # son sayfa: son mum henüz bitmemiş
    # Sayfa sınırında aynı mum iki kez gelmesin.
    tekil: dict = {}
    for m in mumlar:
        tekil[m[0]] = m
    return [tekil[k] for k in sorted(tekil)]


def parite_indir(parite: str, bas: date, anahtar: str, sunucu: str, sonuc: dict) -> None:
    try:
        b = utc(bas)
        soyle(f"{parite}: 1h indiriliyor…")
        saatlik = indir(parite, "H1", 3600, b, anahtar, sunucu)
        if not saatlik:
            raise RuntimeError(f"{bas} sonrası veri yok")
        soyle(f"{parite}: 15m indiriliyor…")
        on_bes = indir(parite, "M15", 900, b, anahtar, sunucu)
        with _kilit:
            for ad, sure in (("1h", 3600), ("4h", 14400), ("1D", 86400)):
                yaz(parite, ad, sure, birlestir(saatlik, sure) if sure > 3600 else saatlik)
            yaz(parite, "15m", 900, on_bes)
        sonuc[parite] = "bitti"
    except SystemExit as e:
        sonuc[parite] = str(e)
    except Exception as e:  # bir paritenin hatası ötekileri durdurmasın
        sonuc[parite] = f"hata: {e}"


def main() -> None:
    sys.stdout.reconfigure(errors="replace")
    arg = sys.argv[1:]
    pariteler = [a.upper() for a in arg if not a[:1].isdigit()] or list(OANDA)
    tarihler = [a for a in arg if a[:1].isdigit()]
    bilinmeyen = [p for p in pariteler if p not in OANDA]
    if bilinmeyen:
        sys.exit(f"Bilinmeyen parite: {', '.join(bilinmeyen)}. Desteklenen: {', '.join(OANDA)}")
    bugun = datetime.now(timezone.utc).date()
    bas = date.fromisoformat(tarihler[0]) if tarihler else date(bugun.year - YIL, bugun.month, 1)
    ortam = os.environ.get("OANDA_ORTAM", "practice").lower()
    if ortam not in SUNUCU:
        sys.exit("OANDA_ORTAM practice ya da live olmalı")
    anahtar = anahtar_bul()
    KLASOR.mkdir(exist_ok=True)
    soyle(f"OANDA ({ortam}): {', '.join(pariteler)}, {bas} sonrası, aynı anda")
    sonuc: dict = {}
    isler = [threading.Thread(target=parite_indir, args=(p, bas, anahtar, SUNUCU[ortam], sonuc)) for p in pariteler]
    for t in isler:
        t.start()
    for t in isler:
        t.join()
    for p in pariteler:
        soyle(f"{p}: {sonuc.get(p)}")
    sys.exit(0 if all(sonuc.get(p) == "bitti" for p in pariteler) else 1)


if __name__ == "__main__":
    main()
