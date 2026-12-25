// Aus Klausuren lernen. Hier gibt es keine Oberfläche, nur Berechnungen.
//
// Nach der Klausur merkt sie sich rueckblick: { note }. Die Note darf leer sein.
// Themen, die nicht gut liefen, bekommen schwach: true.
// Kommt so ein Thema im selben Fach wieder dran, bekommt es mehr: true und damit
// zusätzliche Zeit (siehe planner.js). Es zählt immer der neueste Rückblick.

import { plusTage } from "./datum.js";
import { aufteilen, gleichesFach } from "./exams.js";

const NACHFRAGEN_TAGE = 30;

export const NOTEN = ["1+", "1", "1-", "2+", "2", "2-", "3+", "3", "3-", "4+", "4", "4-", "5+", "5", "5-", "6"];
export const PUNKTE = Array.from({ length: 16 }, (_, i) => `${15 - i} P`);

export function notenText(note) {
  if (!note.endsWith(" P")) return `Note ${note}`;
  return note === "1 P" ? "1 Punkt" : `${note.slice(0, -2)} Punkte`;
}

// Themen, die in diesem Fach zuletzt nicht gut liefen: [{ name, stufe }]
export function schwacheThemen(klausuren, fach, heute) {
  const stand = new Map();
  // Die älteste zuerst. So gilt am Ende der neueste Rückblick.
  for (const klausur of aufteilen(klausuren, heute).vorbei.reverse()) {
    if (!klausur.rueckblick || !gleichesFach(klausur.fach, fach)) continue;
    for (const thema of klausur.themen) stand.set(thema.name.trim().toLowerCase(), thema);
  }
  return [...stand.values()].filter(({ schwach }) => schwach).map(({ name, stufe }) => ({ name, stufe }));
}

// Gibt schwachen Themen in kommenden Klausuren mehr Zeit.
// Aufrufen, wenn sich eine Klausur oder ein Rückblick geändert hat.
export function verteileMehrZeit(daten, heute) {
  for (const klausur of aufteilen(daten.klausuren, heute).kommend) {
    const schwache = schwacheThemen(daten.klausuren, klausur.fach, heute);
    for (const thema of klausur.themen) {
      if (schwache.some(({ name }) => gleichesFach(name, thema.name))) thema.mehr = true;
      else delete thema.mehr;
    }
  }
}

export function speichereRueckblick(daten, klausurId, { note, schwacheIds }, heute) {
  const klausur = daten.klausuren.find(({ id }) => id === klausurId);
  if (!klausur) return;
  klausur.rueckblick = { note };
  for (const thema of klausur.themen) {
    if (schwacheIds.includes(thema.id)) thema.schwach = true;
    else delete thema.schwach;
  }
  verteileMehrZeit(daten, heute);
}

// Die neueste vergangene Klausur ohne Rückblick. Nach einem Monat fragt die App nicht mehr.
export const offenerRueckblick = (klausuren, heute) =>
  aufteilen(klausuren, heute).vorbei
    .find(({ rueckblick, datum }) => !rueckblick && datum >= plusTage(heute, -NACHFRAGEN_TAGE)) ?? null;
