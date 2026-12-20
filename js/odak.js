"use strict";

(function odakKur() {
  const masa = $("#masa"), serit = $("#serit"), tamEkran = $("#odak-tam-ekran");
  if (!masa || !serit || !$("#ust-araclar")) return;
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
  function degistir() {
    document.activeElement?.blur();
    acik = !acik;
    masa.classList.toggle("odak", acik);
    masa.classList.remove("odak-serit-acik");
    dugme.setAttribute("aria-pressed", String(acik));
    if (!acik) dugme.focus({ preventScroll: true });
  }
  function seritGoster(e) {
    if (!acik) return;
    masa.classList.toggle("odak-serit-acik", innerHeight - e.clientY <= 62);
  }
  dinle(dugme, "click", degistir, "odak");
  dinle(window, "pointermove", seritGoster, "odak", { passive: true });
  dinle(window, "pointerdown", seritGoster, "odak", { capture: true, passive: true });
  dinle(window, "blur", () => masa.classList.remove("odak-serit-acik"), "odak");
  dinle(serit, "keydown", (e) => {
    if (acik && e.key === " " && e.target.matches("button")) e.stopPropagation();
  }, "odak");
  dinle(window, "keydown", (e) => {
    const odakTusu = e.shiftKey && e.key.toLowerCase() === "f";
    if (!(odakTusu || (acik && e.key === "Escape")) || e.isComposing) return;
    if (kisayolaKapali(e) && !(acik && e.target === $("#hiz") && !e.ctrlKey && !e.altKey && !e.metaKey && !bilesenAcik())) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    if (!e.repeat) degistir();
  }, "odak", true);

  if (tamEkran && document.fullscreenEnabled) {
    tamEkran.hidden = false;
    dinle(tamEkran, "click", async () => {
      try {
        if (document.fullscreenElement) await document.exitFullscreen();
        else await document.documentElement.requestFullscreen();
        tamEkran.closest("[popover]")?.hidePopover();
      } catch {
        bildir("Tam ekran açılamadı.", "warning");
      }
    }, "odak");
    dinle(document, "fullscreenchange", () => {
      tamEkran.textContent = document.fullscreenElement ? "Tam ekrandan çık" : "Tam ekran";
    }, "odak");
  }
})();

modulHazir("odak");
