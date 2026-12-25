// Alles rund um das Installieren auf dem Handy und den Betrieb ohne Internet

import { h } from "./dom.js";

let angebot = null; // Android und Chrome bieten das Installieren selbst an.
window.addEventListener("beforeinstallprompt", (ereignis) => {
  ereignis.preventDefault();
  angebot = ereignis;
  window.dispatchEvent(new Event("installierbar"));
});
window.addEventListener("appinstalled", () => { angebot = null; });

export const istInstalliert = () => window.matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;

function geraet() {
  const { userAgent, maxTouchPoints } = navigator;
  // Ein iPad gibt sich als Mac aus, hat aber einen Touchscreen.
  if (/iPhone|iPad|iPod/.test(userAgent) || (/Macintosh/.test(userAgent) && maxTouchPoints > 1)) return "apple";
  return /Android/.test(userAgent) ? "android" : "computer";
}

const SCHRITTE = {
  apple: [
    "Öffne diese Seite in Safari.",
    "Tippe auf „Teilen“ (Quadrat mit Pfeil nach oben). Du siehst es nicht? Dann tippe zuerst auf die drei Punkte.",
    "Wähle „Zum Home-Bildschirm“ und dann „Hinzufügen“.",
    "Öffne die App ab jetzt über das neue Symbol.",
  ],
  android: [
    "Öffne diese Seite in Chrome.",
    "Tippe oben auf die drei Punkte.",
    "Wähle „App installieren“ oder „Zum Startbildschirm hinzufügen“.",
    "Öffne die App ab jetzt über das neue Symbol.",
  ],
  computer: [
    "Öffne die Adresse dieser Seite auf deinem Handy.",
    "Dort zeigt dir die App, wie du sie installierst.",
  ],
};

export function anleitung() {
  const kasten = h("div", {});
  const zeichne = () => {
    const knopf = angebot && h("button", {
      class: "knopf", type: "button",
      onclick: async () => {
        const jetzt = angebot;
        angebot = null; // Das Angebot gilt nur einmal.
        await jetzt.prompt();
        zeichne();
      },
    }, "App installieren");
    kasten.replaceChildren(...[knopf || h("ol", { class: "punkte" }, SCHRITTE[geraet()].map((schritt) => h("li", {}, schritt)))]);
  };
  window.addEventListener("installierbar", () => { if (kasten.isConnected) zeichne(); });
  zeichne();
  return kasten;
}

export function starteOfflineBetrieb() {
  navigator.serviceWorker?.register("sw.js").catch(() => {
    // Dann läuft die App eben nur mit Internet.
  });
  // Bittet den Browser, die Daten nicht von selbst zu löschen.
  if (istInstalliert()) navigator.storage?.persist?.().catch(() => {});
}
