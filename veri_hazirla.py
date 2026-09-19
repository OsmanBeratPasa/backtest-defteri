"""
Replay ekranının mum verisini Binance'ten indirir ve veri/<PARITE>_<ZD>.js dosyalarına yazar.

Neden JS dosyası: index.html / replay.html çift tıklanarak (file://) açıldığında tarayıcı,
sayfanın diskteki bir JSON dosyasını okumasına izin vermez; ama <script> ile JS dosyası
yükleyebilir. Veri bu yüzden JS dosyasının içine gömülüyor.

Kullanım (PowerShell, proje klasöründeyken):
    python veri_hazirla.py            # hepsini indir
    python veri_hazirla.py BTCUSDT    # yalnızca bir parite

Yalnızca Python'un kendi kütüphanelerini kullanır, ek kurulum gerekmez.
"""

from __future__ import annotations

import json
import sys
import time
import urllib.request
from datetime import datetime, timezone
from pathlib import Path

# Binance'in yalnızca piyasa verisi veren herkese açık adresi; anahtar gerekmez.
ADRES = "https://data-api.binance.vision/api/v3/klines"

PARITELER = ["BTCUSDT", "ETHUSDT", "SOLUSDT"]

# zaman dilimi adı → (Binance aralık kodu, mum süresi saniye, kaç günlük geçmiş; None = tümü)
# Gün içi dilimlerin hepsi aynı süreyi kapsar (4 yıl, Osman'ın isteği 2026-09-19): biri daha
# kısa olursa, o dilime eski bir tarihten geçildiğinde replay verinin başına düşer.
# 15m 4 yıl ≈ 140 000 mum ≈ 8 MB / parite; sayfa açılışı bir iki saniye uzar.
GUN_ICI_GUN = 4 * 365
ZAMAN_DILIMLERI = {
    "15m": ("15m", 15 * 60, GUN_ICI_GUN),
    "1h": ("1h", 60 * 60, GUN_ICI_GUN),
    "4h": ("4h", 4 * 60 * 60, GUN_ICI_GUN),
    "1D": ("1d", 24 * 60 * 60, None),
}

KLASOR = Path(__file__).parent / "veri"


def indir(parite: str, aralik: str, baslangic_ms: int) -> list[list]:
    """Binance tek istekte en fazla 1000 mum verir; bitene kadar sayfa sayfa ilerler."""
    mumlar: list[list] = []
    simdi_ms = int(time.time() * 1000)
    while True:
        url = f"{ADRES}?symbol={parite}&interval={aralik}&startTime={baslangic_ms}&limit=1000"
        with urllib.request.urlopen(url, timeout=30) as yanit:
            parca = json.loads(yanit.read())
        if not parca:
            break
        for m in parca:
            # m[6] = mumun kapanış zamanı. Henüz kapanmamış (oluşmakta olan) mum alınmaz.
            if m[6] >= simdi_ms:
                continue
            mumlar.append([
                m[0] // 1000,              # açılış zamanı, saniye (grafik kütüphanesi saniye ister)
                float(m[1]), float(m[2]),  # açılış, yüksek
                float(m[3]), float(m[4]),  # düşük, kapanış
                round(float(m[5]), 3),     # hacim
            ])
        if len(parca) < 1000:
            break
        baslangic_ms = parca[-1][0] + 1
        time.sleep(0.15)  # Binance'e nazik olmak için kısa bekleme
    return mumlar


def bosluk_say(mumlar: list[list], sure: int) -> int:
    """Art arda iki mum arasındaki fark mum süresinden büyükse arada eksik mum var demektir."""
    return sum(1 for a, b in zip(mumlar, mumlar[1:]) if b[0] - a[0] != sure)


def tarih(saniye: int) -> str:
    return datetime.fromtimestamp(saniye, tz=timezone.utc).strftime("%Y-%m-%d %H:%M")


def main() -> None:
    secilen = [a.upper() for a in sys.argv[1:]] or PARITELER
    KLASOR.mkdir(exist_ok=True)
    simdi = int(time.time())

    for parite in secilen:
        for ad, (aralik, sure, gun) in ZAMAN_DILIMLERI.items():
            baslangic = 0 if gun is None else (simdi - gun * 86400) * 1000
            mumlar = indir(parite, aralik, baslangic)
            if not mumlar:
                print(f"{parite} {ad}: VERİ GELMEDİ")
                continue
            anahtar = f"{parite}_{ad}"
            icerik = (
                "window.VERI = window.VERI || {};\n"
                f"window.VERI[{json.dumps(anahtar)}] = "
                + json.dumps(mumlar, separators=(",", ":"))
                + ";\n"
            )
            dosya = KLASOR / f"{anahtar}.js"
            dosya.write_text(icerik, encoding="utf-8")
            print(
                f"{parite:8} {ad:>3}: {len(mumlar):6} mum  "
                f"{tarih(mumlar[0][0])} → {tarih(mumlar[-1][0])}  "
                f"boşluk: {bosluk_say(mumlar, sure)}  "
                f"{dosya.stat().st_size / 1e6:.1f} MB"
            )


if __name__ == "__main__":
    main()
