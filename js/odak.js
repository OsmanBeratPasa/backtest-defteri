"use strict";

(function odakKur() {
  const masa = $("#masa"), serit = $("#serit"), tamEkran = $("#odak-tam-ekran");
  if (!masa || !serit || !$("#ust-araclar")) return;
  const tamEkranDugmeleri = [tamEkran, $("#odak-ekran")].filter(Boolean);
  const dugme = document.createElement("button");
  dugme.id = "odak-dugme";
  dugme.type = "button";
  dugme.className = "d kare";
  dugme.dataset.ipucu = "Odak kipi";
  dugme.dataset.tus = "Shift+F";
  dugme.setAttribute("aria-label", "Odak kipi");
  dugme.setAttribute("aria-keyshortcuts", "Shift+F");
  dugme.setAttribute("aria-pressed", "false");
  dugme.innerHTML = '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M8 4H4v4m8-4h4v4M4 12v4h4m8-4v4h-4" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>';
  $("#ust-araclar").append(dugme);

  let acik = false;
  let seritAcik = false;
  function seritDurumYaz(goster) {
    if (seritAcik === goster) return;
    seritAcik = goster;
    masa.classList.toggle("odak-serit-acik", goster);
  }
  function degistir() {
    document.activeElement?.blur();
    acik = !acik;
    if (acik) {
      document.querySelectorAll("[popover]:popover-open").forEach((el) => el.hidePopover());
      if (typeof acilirKutu !== "undefined" && acilirKutu.acik) acilirKutu.kapat({ odak: false });
    }
    masa.classList.toggle("odak", acik);
    seritDurumYaz(false);
    dugme.setAttribute("aria-pressed", String(acik));
    if (!acik) dugme.focus({ preventScroll: true });
  }
  function seritGoster(e) {
    if (!acik) return;
    seritDurumYaz(innerHeight - e.clientY <= 62 || !!e.target?.closest?.("#serit"));
  }
  dinle(dugme, "click", degistir, "odak");
  dinle(window, "pointermove", seritGoster, "odak", { passive: true });
  dinle(window, "pointerdown", seritGoster, "odak", { capture: true, passive: true });
  dinle(document, "pointerleave", () => seritDurumYaz(false), "odak");
  dinle(window, "blur", () => seritDurumYaz(false), "odak");
  dinle(window, "keydown", (e) => {
    const odakTusu = e.shiftKey && !e.ctrlKey && !e.altKey && !e.metaKey && e.key.toLowerCase() === "f";
    if (!(odakTusu || (acik && e.key === "Escape")) || e.isComposing) return;
    // Esc önce yarım çizimi, seçimi, aracı ve replay başlangıç seçimini bırakır; odaktan sonra çıkılır.
    if (!odakTusu && (durum.secim || (typeof cizim !== "undefined" && (cizim.yapim || cizim.surukle || cizim.secili || cizim.arac !== "imlec")))) return;
    if (kisayolaKapali(e) && !(acik && e.target === $("#hiz") && !e.ctrlKey && !e.altKey && !e.metaKey && !bilesenAcik())) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    if (!e.repeat) degistir();
  }, "odak", true);

  async function tamEkranDegistir(el) {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
      el.closest("[popover]")?.hidePopover();
    } catch {
      bildir("Tam ekran açılamadı.", "warning");
    }
  }
  function tamEkranYaz() {
    const aktif = !!document.fullscreenElement;
    const metin = aktif ? "Tam ekrandan çık" : "Tam ekran";
    for (const el of tamEkranDugmeleri) {
      if (el === tamEkran) {
        el.textContent = metin;
      } else {
        el.setAttribute("aria-label", metin);
        el.dataset.ipucu = metin;
        el.setAttribute("aria-pressed", String(aktif));
      }
    }
  }
  if (tamEkranDugmeleri.length && document.fullscreenEnabled) {
    for (const el of tamEkranDugmeleri) {
      el.hidden = false;
      dinle(el, "click", () => tamEkranDegistir(el), "odak");
    }
    tamEkranYaz();
    dinle(document, "fullscreenchange", tamEkranYaz, "odak");
  }
})();

modulHazir("odak");
