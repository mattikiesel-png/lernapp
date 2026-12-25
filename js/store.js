// Speicher der App. Nur diese Datei greift auf localStorage zu.
// So können wir den Speicher später leicht austauschen.

const SCHLUESSEL = "lernapp.daten";
const SCHLUESSEL_KAPUTT = "lernapp.kaputt";

export function leereDaten() {
  return {
    version: 1,
    einstellungen: {
      design: "auto", // "auto", "hell" oder "dunkel"
      minuten: 30, // Lernzeit pro Tag
      freieTage: [], // Wochentage ohne Lernen, 0 ist Sonntag
      klasse: "", // Klassenstufe für den Lernhelfer, freiwillig
      begruesst: false, // Einführung schon gesehen?
      gesichert: "", // Tag der letzten Sicherung
    },
    klausuren: [],
    karten: [],
    tagebuch: {}, // siehe progress.js
  };
}

export function erstelleSpeicher(ablage) {
  let daten = laden();

  function laden() {
    const text = ablage.getItem(SCHLUESSEL);
    if (text === null) return leereDaten();
    try {
      const gelesen = JSON.parse(text);
      if (gelesen === null || typeof gelesen !== "object" || Array.isArray(gelesen)) {
        throw new Error("Unerwartetes Format");
      }
      for (const liste of ["klausuren", "karten"]) {
        if (liste in gelesen && !Array.isArray(gelesen[liste])) throw new Error(`${liste} ist keine Liste`);
      }
      const { tagebuch = {} } = gelesen;
      if (tagebuch === null || typeof tagebuch !== "object" || Array.isArray(tagebuch)) {
        throw new Error("Das Tagebuch ist unlesbar");
      }
      const leer = leereDaten();
      return {
        ...leer,
        ...gelesen,
        einstellungen: { ...leer.einstellungen, ...gelesen.einstellungen },
      };
    } catch {
      // Unlesbare Daten nicht wegwerfen, sondern beiseitelegen.
      ablage.setItem(SCHLUESSEL_KAPUTT, text);
      return leereDaten();
    }
  }

  return {
    lesen: () => structuredClone(daten),

    // Holt den neuesten Stand, falls die App noch in einem zweiten Tab offen ist.
    auffrischen() { daten = laden(); },

    // Löscht alles von diesem Gerät.
    leeren() {
      ablage.removeItem(SCHLUESSEL);
      ablage.removeItem(SCHLUESSEL_KAPUTT);
      daten = leereDaten();
    },

    // Bekommt eine Kopie der Daten, ändert sie und speichert.
    // Schlägt das Speichern fehl, bleibt der alte Stand erhalten.
    // Vorher wird neu gelesen, damit ein zweiter Tab nichts überschreibt.
    aendern(funktion) {
      const kopie = laden();
      funktion(kopie);
      ablage.setItem(SCHLUESSEL, JSON.stringify(kopie));
      daten = kopie;
    },
  };
}
