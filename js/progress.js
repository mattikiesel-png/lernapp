// Lernserie und Fortschritt. Hier gibt es keine Oberfläche, nur Berechnungen.
//
// Das Tagebuch merkt sich für jeden Tag, wie er gelaufen ist:
//   "gelernt"  mindestens eine Aufgabe geschafft
//   "frei"     freier Tag oder keine Aufgaben, unterbricht die Serie nicht
//   "verpasst" es gab Aufgaben, aber keine wurde geschafft

import { plusTage } from "./datum.js";
import { gleichesFach } from "./exams.js";
import { kartenAufgabe, kartenProTag } from "./cards.js";
import { BLOCK_MINUTEN, bloeckeVon, offeneBloecke, plane } from "./planner.js";

const HOECHSTENS_NACHTRAGEN = 400; // Tage
export const KARTE_SITZT_AB = 4; // Kasten

export function hatAufgaben(daten, tag) {
  const plan = plane(daten.klausuren, daten.einstellungen, tag, kartenProTag(daten, tag));
  return plan.tage.some((einer) => einer.tag === tag) || kartenAufgabe(daten, tag) !== null;
}

const themaGelernt = (daten, tag) =>
  daten.klausuren.some((klausur) => klausur.themen.some((thema) => (thema.gelernt?.[tag] ?? 0) > 0));

const kartenGelernt = (daten, tag) =>
  daten.karten.some((karte) => karte.gelernt === tag) && (kartenAufgabe(daten, tag)?.fertig ?? true);

// Nach jeder geschafften Aufgabe aufrufen
export function merkeLerntag(daten, heute) {
  if (themaGelernt(daten, heute) || kartenGelernt(daten, heute)) daten.tagebuch[heute] = "gelernt";
}

// Aufrufen, wenn ein Haken weggenommen wurde
export function pruefeLerntag(daten, heute) {
  if (!themaGelernt(daten, heute) && !kartenGelernt(daten, heute)) delete daten.tagebuch[heute];
}

// Trägt die Tage seit dem letzten Eintrag nach, bis einschließlich gestern.
// Muss an einem neuen Tag laufen, bevor sich etwas anderes ändert.
export function trageNach(daten, heute) {
  const letzter = Object.keys(daten.tagebuch).sort().at(-1);
  if (!letzter) return;
  const fruehester = plusTage(heute, -HOECHSTENS_NACHTRAGEN);
  let tag = plusTage(letzter, 1);
  if (tag < fruehester) tag = fruehester;
  for (; tag < heute; tag = plusTage(tag, 1)) {
    daten.tagebuch[tag] = hatAufgaben(daten, tag) ? "verpasst" : "frei";
  }
}

export function serie(tagebuch, heute) {
  let aktuell = 0;
  // Heute zählt schon mit, unterbricht die Serie aber noch nicht.
  if (tagebuch[heute] === "gelernt") aktuell += 1;
  for (let tag = plusTage(heute, -1); tagebuch[tag] === "gelernt" || tagebuch[tag] === "frei"; tag = plusTage(tag, -1)) {
    if (tagebuch[tag] === "gelernt") aktuell += 1;
  }

  let beste = 0;
  let laufend = 0;
  let vorheriger = null;
  for (const tag of Object.keys(tagebuch).sort()) {
    const luecke = vorheriger !== null && plusTage(vorheriger, 1) !== tag;
    if (luecke || tagebuch[tag] === "verpasst") laufend = 0;
    if (tagebuch[tag] === "gelernt") laufend += 1;
    beste = Math.max(beste, laufend);
    vorheriger = tag;
  }
  return { aktuell, beste: Math.max(beste, aktuell) };
}

// Wie viel vom geplanten Stoff ist geschafft?
export function klausurFortschritt(klausur, karten) {
  const themen = klausur.themen.map((thema) => {
    const gesamt = bloeckeVon(thema);
    return { name: thema.name, gesamt, geschafft: gesamt - offeneBloecke(thema, "9999") };
  });
  const summe = (feld) => themen.reduce((zahl, thema) => zahl + thema[feld], 0);
  const imFach = karten.filter((karte) => gleichesFach(karte.fach, klausur.fach));
  return {
    themen,
    prozent: Math.floor((summe("geschafft") / summe("gesamt")) * 100),
    minuten: summe("geschafft") * BLOCK_MINUTEN,
    minutenGesamt: summe("gesamt") * BLOCK_MINUTEN,
    karten: imFach.length,
    kartenSitzen: imFach.filter((karte) => karte.kasten >= KARTE_SITZT_AB).length,
  };
}
