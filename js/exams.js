// Regeln für Klausuren. Hier gibt es keine Oberfläche, nur Berechnungen.
// Eine Klausur: { id, fach, farbe, datum, themen: [{ id, name, stufe, sicher }] }
// "sicher" gibt es nur, wenn das Thema im Notfallmodus markiert ist.
// Nach der Klausur kommen "rueckblick" und bei Themen "schwach" dazu, siehe review.js.

import { istGueltigerTag, plusTage, tageZwischen } from "./datum.js";

export const FARBEN = [
  ["blau", "Blau"], ["orange", "Orange"], ["lila", "Lila"], ["gruen", "Grün"],
  ["pink", "Pink"], ["tuerkis", "Türkis"], ["rot", "Rot"], ["ocker", "Ocker"],
];

export const STUFEN = [["leicht", "Leicht"], ["mittel", "Mittel"], ["schwer", "Schwer"]];

// Eindeutige Kennung. randomUUID gibt es nur auf sicheren Seiten (https), im WLAN-Test also nicht.
export const neueId = () => crypto.randomUUID?.()
  ?? Array.from(crypto.getRandomValues(new Uint8Array(16)), (zahl) => zahl.toString(16).padStart(2, "0")).join("");

// "mathe " und "Mathe" sind dasselbe Fach.
export const gleichesFach = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase();

// Entfernt Leerzeichen am Rand und leere Themen.
export function bereinige(klausur) {
  return {
    ...klausur,
    fach: klausur.fach.trim(),
    themen: klausur.themen
      .map((thema) => ({ ...thema, name: thema.name.trim() }))
      .filter((thema) => thema.name !== ""),
  };
}

// Gibt für jedes falsche Feld einen Hinweis zurück. Leer heißt: alles in Ordnung.
// Eine alte Klausur darf ihr vergangenes Datum behalten.
export function pruefe(klausur, heute, bisherigesDatum = null) {
  const fehler = {};
  if (klausur.fach === "") fehler.fach = "Trag ein Fach ein.";
  if (!istGueltigerTag(klausur.datum)) fehler.datum = "Wähle ein Datum.";
  else if (klausur.datum < heute && klausur.datum !== bisherigesDatum) {
    fehler.datum = "Dieses Datum ist schon vorbei. Wähle heute oder einen späteren Tag.";
  } else if (klausur.datum > plusTage(heute, 730)) {
    fehler.datum = "Das ist mehr als 2 Jahre entfernt. Stimmt das Jahr?";
  }
  if (klausur.themen.length === 0) fehler.themen = "Trag mindestens ein Thema ein.";
  return fehler;
}

export function speichere(klausuren, klausur) {
  const stelle = klausuren.findIndex((andere) => andere.id === klausur.id);
  if (stelle === -1) klausuren.push(klausur);
  else klausuren[stelle] = klausur;
}

// Kommende zuerst nach Datum, vergangene getrennt mit der neuesten zuerst.
export function aufteilen(klausuren, heute) {
  const sortiert = [...klausuren].sort((a, b) => a.datum.localeCompare(b.datum));
  return {
    kommend: sortiert.filter((klausur) => klausur.datum >= heute),
    vorbei: sortiert.filter((klausur) => klausur.datum < heute).reverse(),
  };
}

// Gleiches Fach, gleiche Farbe. Sonst die Farbe, die am seltensten benutzt wird.
export function farbVorschlag(klausuren, fach = "") {
  const bekannt = klausuren.find((klausur) => gleichesFach(klausur.fach, fach));
  if (bekannt) return bekannt.farbe;
  const anzahl = (farbe) => klausuren.filter((klausur) => klausur.farbe === farbe).length;
  return FARBEN.map(([farbe]) => farbe).reduce((beste, farbe) => (anzahl(farbe) < anzahl(beste) ? farbe : beste));
}

export function wannText(datum, heute) {
  const tage = tageZwischen(heute, datum);
  if (tage === 0) return "heute";
  if (tage === 1) return "morgen";
  if (tage < 0) return "vorbei";
  return `in ${tage} Tagen`;
}
