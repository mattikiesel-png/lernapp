// Dateien ausgeben und einlesen

import { h } from "./dom.js";

const HOECHSTENS_BYTES = 5_000_000;

// Auf dem Handy öffnet sich das Teilen-Menü, sonst landet die Datei bei den Downloads.
// Ergebnis: "geteilt", "geladen" oder "abgebrochen"
export async function gibDatei(inhalt, name, art = "application/json") {
  const datei = new File([inhalt], name, { type: art });
  if (window.matchMedia("(pointer: coarse)").matches && navigator.canShare?.({ files: [datei] })) {
    try {
      await navigator.share({ files: [datei] });
      return "geteilt";
    } catch (problem) {
      if (problem.name === "AbortError") return "abgebrochen";
      // Teilen geht hier nicht, also herunterladen
    }
  }
  const adresse = URL.createObjectURL(datei);
  const link = h("a", { href: adresse, download: name });
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(adresse), 60000);
  return "geladen";
}

// Unsichtbares Feld zum Auswählen einer Datei. Öffnen mit .click()
export function dateiWahl(accept, beiInhalt, beiFehler) {
  const auswahl = h("input", {
    type: "file", accept, hidden: true,
    onchange: async () => {
      const [datei] = auswahl.files;
      auswahl.value = ""; // damit man dieselbe Datei noch einmal wählen kann
      if (!datei) return;
      try {
        if (datei.size > HOECHSTENS_BYTES) throw new Error("Die Datei ist zu groß für die Lernapp.");
        beiInhalt(await datei.text());
      } catch (problem) {
        beiFehler(problem.message);
      }
    },
  });
  return auswahl;
}
