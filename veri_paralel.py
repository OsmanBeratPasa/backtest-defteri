"""
Birden çok paritenin Dukascopy verisini aynı anda indirir (Tur 39). Her parite ayrı bir `veri_forex.py` süreci; her süreç
kendi içinde tek akış ve kendi önbelleği (.onbellek/dukascopy/<PARITE>/), yani birbirinin dosyasına dokunmazlar.

Kullanım (PowerShell, proje klasöründeyken):
    python veri_paralel.py                     # XAUUSD, GBPUSD, NAS100
    python veri_paralel.py XAUUSD DXY          # istenen pariteler
    python veri_paralel.py EURUSD DXY --kisa   # yalnız 3m/5m (Tur 47); "--" ile başlayanlar veri_forex.py'ye geçer

Dukascopy hızlı isteğe 503 verip IP'yi bir süre bekletiyor (Tur 29'da 8 akışla engellendi; burada 3 akış). Süreç
inmeyen dosyada çıkarsa (ya da 15m yarım kalırsa, çıkış kodu 3) BEKLEME kadar beklenip yeniden başlatılır; önbellek
sayesinde kaldığı yerden devam eder. Her paritenin çıktısı .onbellek/log/<PARITE>.log dosyasına, özet buraya yazılır.
Yalnız Python'un kendi kütüphaneleri.
"""

from __future__ import annotations

import subprocess
import sys
import threading
import time
from datetime import datetime
from pathlib import Path

KOK = Path(__file__).parent
LOG = KOK / ".onbellek" / "log"
VARSAYILAN = ["XAUUSD", "GBPUSD", "NAS100"]
EN_FAZLA_TUR = 100    # parite başına en çok kaç kez başlatılır (15m ~520 gün, gece boyu sürer)
BEKLEME = 10 * 60     # başarısız turdan sonra (sn)
_kilit = threading.Lock()


def yaz(metin: str) -> None:
    with _kilit:
        print(f"[{datetime.now():%H:%M:%S}] {metin}", flush=True)


def calistir(parite: str, sonuclar: dict, bayraklar: list) -> None:
    LOG.mkdir(parents=True, exist_ok=True)
    for tur in range(1, EN_FAZLA_TUR + 1):
        yaz(f"{parite}: {tur}. tur başladı")
        with open(LOG / f"{parite}.log", "a", encoding="utf-8") as log:
            log.write(f"\n=== {datetime.now():%Y-%m-%d %H:%M:%S} · {tur}. tur ===\n")
            log.flush()
            kod = subprocess.run([sys.executable, "-u", str(KOK / "veri_forex.py"), parite, *bayraklar], cwd=KOK,
                                 stdout=log, stderr=subprocess.STDOUT).returncode
        if kod == 0:
            yaz(f"{parite}: bitti")
            sonuclar[parite] = "bitti"
            return
        yaz(f"{parite}: çıkış {kod} ({'15m yarım' if kod == 3 else 'inmedi/hata'}), {BEKLEME // 60} dk sonra yeniden")
        time.sleep(BEKLEME)
    sonuclar[parite] = f"{EN_FAZLA_TUR} turda bitmedi"


def main() -> None:
    sys.stdout.reconfigure(errors="replace")
    bayraklar = [a for a in sys.argv[1:] if a.startswith("--")]
    pariteler = [p.upper() for p in sys.argv[1:] if not p.startswith("--")] or VARSAYILAN
    yaz(f"Paralel indirme: {', '.join(pariteler)} (log: .onbellek/log/<PARITE>.log)")
    sonuclar: dict = {}
    isler = [threading.Thread(target=calistir, args=(p, sonuclar, bayraklar)) for p in pariteler]
    for i, t in enumerate(isler):
        t.start()
        time.sleep(5)  # süreçler aynı saniyede vurmasın
    for t in isler:
        t.join()
    for p in pariteler:
        yaz(f"{p}: {sonuclar.get(p)}")
    sys.exit(0 if all(sonuclar.get(p) == "bitti" for p in pariteler) else 1)


if __name__ == "__main__":
    main()
