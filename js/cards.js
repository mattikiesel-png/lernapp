// Regeln für Karteikarten. Hier gibt es keine Oberfläche, nur Berechnungen.
// Eine Karte: { id, fach, vorne, hinten, kasten, faellig, gelernt }
//   kasten:  1 bis 5. Karten in Kasten 1 kommen am häufigsten.
//   faellig: ab diesem Tag ist die Karte wieder dran.
//   gelernt: Tag der letzten Abfrage, am Anfang null.

import { plusTage, wochentag } from "./datum.js";
import { gleichesFach, neueId } from "./exams.js";

export const KARTEN_PRO_RUNDE = 20;
const HOECHSTER_KASTEN = 5;
const ABSTAND = { 1: 1, 2: 2, 3: 4, 4: 7, 5: 14 }; // Tage bis zur nächsten Abfrage

export function neueKarte({ fach, vorne, hinten }, heute) {
  return { id: neueId(), fach, vorne, hinten, kasten: 1, faellig: heute, gelernt: null };
}

// urteil: "nochmal", "schwer" oder "gewusst"
export function bewerte(karte, urteil, heute) {
  const heuteSchonDran = karte.gelernt === heute;
  if (urteil === "nochmal") karte.kasten = 1;
  // Wer eine Karte erst im zweiten Anlauf weiß, sieht sie morgen wieder.
  else if (urteil === "gewusst" && !heuteSchonDran) karte.kasten = Math.min(HOECHSTER_KASTEN, karte.kasten + 1);
  karte.gelernt = heute;
  karte.faellig = plusTage(heute, ABSTAND[karte.kasten]);
}

function letzterLerntagVor(datum, freieTage) {
  let tag = plusTage(datum, -1);
  for (let i = 0; i < 7 && freieTage.includes(wochentag(tag)); i += 1) tag = plusTage(tag, -1);
  return tag;
}

// Wann ist die Karte dran? Gibt null zurück, wenn sie Pause hat,
// weil alle Klausuren in diesem Fach vorbei sind.
export function faelligAm(karte, { klausuren, einstellungen }, heute) {
  const imFach = klausuren.filter((klausur) => gleichesFach(klausur.fach, karte.fach));
  if (imFach.length === 0) return karte.faellig;
  const naechste = imFach.map((klausur) => klausur.datum).filter((datum) => datum > heute).sort()[0];
  if (!naechste) return null;
  // Vor der Klausur kommt jede Karte noch einmal dran.
  const letzter = letzterLerntagVor(naechste, einstellungen.freieTage);
  if ((karte.gelernt ?? "") >= letzter || karte.faellig < letzter) return karte.faellig;
  return letzter;
}

// Alle Karten, die heute noch dran sind. Schwierige zuerst.
export function faelligeKarten(daten, heute, fach = null) {
  return daten.karten
    .filter((karte) => {
      if (karte.gelernt === heute || (fach !== null && !gleichesFach(karte.fach, fach))) return false;
      const tag = faelligAm(karte, daten, heute);
      return tag !== null && tag <= heute;
    })
    .sort((a, b) => a.kasten - b.kasten || a.faellig.localeCompare(b.faellig));
}

const heuteGelernt = (daten, heute) =>
  daten.karten.filter((karte) => karte.gelernt === heute && faelligAm(karte, daten, heute) !== null).length;

// Wie viele Karten sind an welchem Tag dran? Ergebnis: Map von Tag zu Anzahl.
// Karten von heute zählen nur heute, egal ob schon gelernt oder nicht.
// So ändert das Lernen den restlichen Plan für heute nicht.
export function kartenProTag(daten, heute) {
  const { freieTage } = daten.einstellungen;
  const anzahl = new Map();
  const eintragen = (tag, menge) => {
    let ziel = tag;
    let rest = menge;
    while (rest > 0) {
      if (!freieTage.includes(wochentag(ziel))) {
        const platz = KARTEN_PRO_RUNDE - (anzahl.get(ziel) ?? 0);
        const passt = Math.min(platz, rest);
        if (passt > 0) anzahl.set(ziel, (anzahl.get(ziel) ?? 0) + passt);
        rest -= passt;
      }
      ziel = plusTage(ziel, 1);
    }
  };

  eintragen(heute, faelligeKarten(daten, heute).length + heuteGelernt(daten, heute));
  const spaeter = daten.karten
    .filter((karte) => karte.gelernt !== heute)
    .map((karte) => faelligAm(karte, daten, heute))
    .filter((tag) => tag !== null && tag > heute)
    .sort();
  for (const tag of spaeter) eintragen(tag, 1);
  return anzahl;
}

// Die Karten-Aufgabe für heute oder null, wenn keine Karten dran sind
export function kartenAufgabe(daten, heute) {
  const ziel = kartenProTag(daten, heute).get(heute) ?? 0;
  if (ziel === 0) return null;
  const geschafft = Math.min(ziel, heuteGelernt(daten, heute));
  return { ziel, geschafft, fertig: geschafft === ziel };
}

export const kartenMinuten = (anzahl) => Math.max(1, Math.ceil(anzahl / 3)); // etwa 20 Sekunden pro Karte

// Alle Fächer mit Karten: [{ fach, karten }]
export function stapel(karten) {
  const alle = [];
  for (const karte of karten) {
    const vorhanden = alle.find(({ fach }) => gleichesFach(fach, karte.fach));
    if (vorhanden) vorhanden.karten.push(karte);
    else alle.push({ fach: karte.fach, karten: [karte] });
  }
  return alle.sort((a, b) => a.fach.localeCompare(b.fach, "de"));
}

// Wird das Fach einer Klausur umbenannt, ziehen die Karten mit um,
// außer eine andere Klausur benutzt noch den alten Namen.
export function kartenUmbenennen(daten, alt, neu) {
  if (daten.klausuren.some((klausur) => gleichesFach(klausur.fach, alt))) return;
  for (const karte of daten.karten) if (gleichesFach(karte.fach, alt)) karte.fach = neu;
}
