// Sicherung als Datei. Hier gibt es keine Oberfläche.
// Beim Laden wird jedes Feld geprüft. Nur Bekanntes kommt in die App.

import { istGueltigerTag } from "./datum.js";
import { FARBEN, STUFEN } from "./exams.js";
import { MINUTEN_AUSWAHL } from "./planner.js";
import { NOTEN, PUNKTE } from "./review.js";
import { leereDaten } from "./store.js";

export const dateiName = (heute) => `lernapp-sicherung-${heute}.json`;

export function alsSicherung(daten, heute) {
  const { gesichert, begruesst, ...einstellungen } = daten.einstellungen;
  return JSON.stringify({ app: "lernapp", art: "sicherung", erstellt: heute, daten: { ...daten, einstellungen } }, null, 1);
}

export const istObjekt = (wert) => wert !== null && typeof wert === "object" && !Array.isArray(wert);
const kommtVor = (liste, wert) => liste.some(([name]) => name === wert);

export function verlange(bedingung) {
  if (!bedingung) throw new Error("Die Datei ist beschädigt. Deine Daten wurden nicht verändert.");
}

export function text(wert, laenge) {
  verlange(typeof wert === "string" && wert.trim() !== "" && wert.length <= laenge);
  return wert;
}

function kennung(wert) {
  verlange(typeof wert === "string" && /^[\w-]{1,64}$/.test(wert));
  return wert;
}

export function tag(wert) {
  verlange(typeof wert === "string" && istGueltigerTag(wert));
  return wert;
}

function liste(wert, pruefe) {
  verlange(Array.isArray(wert));
  const ergebnis = wert.map((eintrag) => { verlange(istObjekt(eintrag)); return pruefe(eintrag); });
  verlange(new Set(ergebnis.map(({ id }) => id)).size === ergebnis.length); // jede Kennung nur einmal
  return ergebnis;
}

// Zum Beispiel { "2027-01-15": 1 }
function nachTagen(wert, istRichtig) {
  verlange(istObjekt(wert));
  return Object.fromEntries(Object.entries(wert).map(([name, inhalt]) => {
    verlange(istRichtig(inhalt));
    return [tag(name), inhalt];
  }));
}

function lesThema(thema) {
  verlange(kommtVor(STUFEN, thema.stufe));
  const ergebnis = { id: kennung(thema.id), name: text(thema.name, 80), stufe: thema.stufe };
  for (const feld of ["sicher", "schwach", "mehr"]) if (thema[feld] === true) ergebnis[feld] = true;
  if (thema.gelernt !== undefined) {
    ergebnis.gelernt = nachTagen(thema.gelernt, (bloecke) => Number.isInteger(bloecke) && bloecke >= 1 && bloecke <= 8);
  }
  return ergebnis;
}

function lesKlausur(klausur) {
  verlange(kommtVor(FARBEN, klausur.farbe));
  const themen = liste(klausur.themen, lesThema);
  verlange(themen.length > 0);
  const ergebnis = { id: kennung(klausur.id), fach: text(klausur.fach, 40), farbe: klausur.farbe, datum: tag(klausur.datum), themen };
  if (klausur.rueckblick !== undefined) {
    verlange(istObjekt(klausur.rueckblick) && ["", ...NOTEN, ...PUNKTE].includes(klausur.rueckblick.note));
    ergebnis.rueckblick = { note: klausur.rueckblick.note };
  }
  return ergebnis;
}

function lesKarte(karte) {
  verlange(Number.isInteger(karte.kasten) && karte.kasten >= 1 && karte.kasten <= 5);
  return {
    id: kennung(karte.id), fach: text(karte.fach, 40), vorne: text(karte.vorne, 5000), hinten: text(karte.hinten, 5000),
    kasten: karte.kasten, faellig: tag(karte.faellig), gelernt: karte.gelernt === null ? null : tag(karte.gelernt),
  };
}

// Unbekannte Einstellungen sind nicht schlimm, dann gilt der Standard.
function lesEinstellungen(wert) {
  const standard = leereDaten().einstellungen;
  const { design, minuten, freieTage, klasse } = istObjekt(wert) ? wert : {};
  const frei = Array.isArray(freieTage) ? [0, 1, 2, 3, 4, 5, 6].filter((nummer) => freieTage.includes(nummer)) : [];
  return {
    ...standard,
    design: ["auto", "hell", "dunkel"].includes(design) ? design : standard.design,
    minuten: MINUTEN_AUSWAHL.includes(minuten) ? minuten : standard.minuten,
    freieTage: frei.length < 7 ? frei : [],
    klasse: typeof klasse === "string" && /^([5-9]|1[0-3])$/.test(klasse) ? klasse : "",
  };
}

// Gibt { erstellt, daten } zurück oder wirft einen Fehler mit verständlichem Text.
export function leseSicherung(inhalt) {
  let datei;
  try {
    datei = JSON.parse(inhalt);
  } catch {
    throw new Error("Das ist keine Sicherung der Lernapp. Deine Daten wurden nicht verändert.");
  }
  if (istObjekt(datei) && datei.app === "lernapp" && datei.art === "klausur") {
    throw new Error("Das ist eine geteilte Klausur und keine Sicherung. Du kannst sie unter Klausuren, Teilen laden.");
  }
  if (!istObjekt(datei) || datei.app !== "lernapp" || datei.art !== "sicherung") {
    throw new Error("Das ist keine Sicherung der Lernapp. Deine Daten wurden nicht verändert.");
  }
  const { daten } = datei;
  verlange(istObjekt(daten));
  if (daten.version > 1) throw new Error("Die Sicherung stammt aus einer neueren Lernapp. Aktualisiere zuerst die App.");
  return {
    erstellt: tag(datei.erstellt),
    daten: {
      version: 1,
      einstellungen: lesEinstellungen(daten.einstellungen),
      klausuren: liste(daten.klausuren, lesKlausur),
      karten: liste(daten.karten, lesKarte),
      tagebuch: nachTagen(daten.tagebuch, (wert) => ["gelernt", "frei", "verpasst"].includes(wert)),
    },
  };
}
