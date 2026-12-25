// Eine Klausur mit der Klasse teilen. Hier gibt es keine Oberfläche.
// In der Datei stehen nur Fach, Farbe, Datum, Themen und auf Wunsch die Karten.
// Der eigene Lernstand, Noten, Markierungen und Einstellungen kommen nie hinein.

import { istObjekt, tag, text, verlange } from "./backup.js";
import { neueKarte } from "./cards.js";
import { FARBEN, STUFEN, farbVorschlag, gleichesFach, neueId } from "./exams.js";
import { verteileMehrZeit } from "./review.js";

const HOECHSTENS_THEMEN = 100;
const HOECHSTENS_KARTEN = 2000;

// Als Textdatei, weil Android andere Dateien nicht direkt teilt
export const teilName = ({ fach, datum }) => `lernapp-${fach.replace(/[^\p{L}\p{N}]+/gu, "-")}-${datum}.txt`;

export function alsTeilDatei({ fach, farbe, datum, themen }, karten) {
  return JSON.stringify({
    app: "lernapp", art: "klausur", version: 1,
    klausur: { fach, farbe, datum, themen: themen.map(({ name, stufe }) => ({ name, stufe })) },
    karten: karten.map(({ vorne, hinten }) => ({ vorne, hinten })),
  }, null, 1);
}

const kommtVor = (liste, wert) => liste.some(([name]) => name === wert);

function liste(wert, hoechstens, pruefe) {
  verlange(Array.isArray(wert) && wert.length <= hoechstens);
  return wert.map((eintrag) => { verlange(istObjekt(eintrag)); return pruefe(eintrag); });
}

// Gibt { klausur, karten } zurück oder wirft einen Fehler mit verständlichem Text.
export function leseTeilDatei(inhalt, heute) {
  let datei = null;
  try { datei = JSON.parse(inhalt); } catch { /* wird gleich gemeldet */ }
  if (istObjekt(datei) && datei.app === "lernapp" && datei.art === "sicherung") {
    throw new Error("Das ist eine Sicherung und keine geteilte Klausur. Du kannst sie in den Einstellungen laden.");
  }
  if (!istObjekt(datei) || datei.app !== "lernapp" || datei.art !== "klausur") {
    throw new Error("Das ist keine geteilte Klausur aus der Lernapp.");
  }
  if (datei.version > 1) throw new Error("Die Datei stammt aus einer neueren Lernapp. Aktualisiere zuerst die App.");
  const { klausur } = datei;
  verlange(istObjekt(klausur) && kommtVor(FARBEN, klausur.farbe));
  const themen = liste(klausur.themen, HOECHSTENS_THEMEN, ({ name, stufe }) => {
    verlange(kommtVor(STUFEN, stufe));
    return { name: text(name, 80).trim(), stufe };
  });
  verlange(themen.length > 0);
  const ergebnis = {
    klausur: { fach: text(klausur.fach, 40).trim(), farbe: klausur.farbe, datum: tag(klausur.datum), themen },
    karten: liste(datei.karten, HOECHSTENS_KARTEN, ({ vorne, hinten }) => ({ vorne: text(vorne, 5000), hinten: text(hinten, 5000) })),
  };
  if (ergebnis.klausur.datum < heute) throw new Error("Diese Klausur ist schon vorbei.");
  return ergebnis;
}

// Trägt eine geteilte Klausur ein. Gibt es sie schon (gleiches Fach, gleicher Tag),
// kommt nur dazu, was noch fehlt. Eigene Themen, Karten und der Lernstand bleiben.
// Ergebnis: { neu, themen, karten }, also was dazugekommen ist
export function uebernimm(daten, { klausur, karten }, heute) {
  const vorhanden = daten.klausuren.find(({ fach, datum }) => gleichesFach(fach, klausur.fach) && datum === klausur.datum);
  const fachBekannt = daten.klausuren.some(({ fach }) => gleichesFach(fach, klausur.fach));
  const ziel = vorhanden ?? {
    id: neueId(), fach: klausur.fach,
    farbe: fachBekannt ? farbVorschlag(daten.klausuren, klausur.fach) : klausur.farbe,
    datum: klausur.datum, themen: [],
  };

  let neueThemen = 0;
  for (const { name, stufe } of klausur.themen) {
    if (ziel.themen.some((thema) => gleichesFach(thema.name, name))) continue;
    ziel.themen.push({ id: neueId(), name, stufe });
    neueThemen += 1;
  }
  if (!vorhanden) daten.klausuren.push(ziel);
  verteileMehrZeit(daten, heute);

  const schluessel = ({ vorne, hinten }) => JSON.stringify([vorne.trim(), hinten.trim()]);
  const bekannt = new Set(daten.karten.filter(({ fach }) => gleichesFach(fach, ziel.fach)).map(schluessel));
  let neueKarten = 0;
  for (const karte of karten) {
    if (bekannt.has(schluessel(karte))) continue;
    bekannt.add(schluessel(karte));
    daten.karten.push(neueKarte({ fach: ziel.fach, ...karte }, heute));
    neueKarten += 1;
  }
  return { neu: !vorhanden, themen: neueThemen, karten: neueKarten };
}
