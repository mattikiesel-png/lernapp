// Hilfen für Kalendertage. Ein Tag ist immer ein Text wie "2027-01-15".
// So gibt es keine Fehler durch Uhrzeit oder Zeitumstellung.

export function alsTag(datum) {
  const monat = String(datum.getMonth() + 1).padStart(2, "0");
  const tag = String(datum.getDate()).padStart(2, "0");
  return `${datum.getFullYear()}-${monat}-${tag}`;
}

export const heutigerTag = () => alsTag(new Date());

function alsUtc(tag) {
  const [jahr, monat, tagImMonat] = tag.split("-").map(Number);
  return new Date(Date.UTC(jahr, monat - 1, tagImMonat));
}

export function istGueltigerTag(tag) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(tag)) return false;
  const datum = alsUtc(tag);
  return !Number.isNaN(datum.getTime()) && datum.toISOString().slice(0, 10) === tag;
}

export function plusTage(tag, anzahl) {
  const datum = alsUtc(tag);
  datum.setUTCDate(datum.getUTCDate() + anzahl);
  return datum.toISOString().slice(0, 10);
}

// 0 ist Sonntag, 1 ist Montag und so weiter
export const wochentag = (tag) => alsUtc(tag).getUTCDay();

export function tageZwischen(von, bis) {
  return Math.round((alsUtc(bis) - alsUtc(von)) / 86400000);
}

export function schoenesDatum(tag) {
  return alsUtc(tag).toLocaleDateString("de-DE", {
    weekday: "short", day: "numeric", month: "long", year: "numeric", timeZone: "UTC",
  });
}
