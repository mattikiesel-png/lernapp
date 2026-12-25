import { h, leereSeite } from "../dom.js";
import { heutigerTag, schoenesDatum, tageZwischen } from "../datum.js";
import { aufteilen } from "../exams.js";
import { notenText } from "../review.js";

export const titel = "Klausuren";

function zeile(klausur, heute) {
  const tage = tageZwischen(heute, klausur.datum);
  const anzahl = klausur.themen.length;
  const { rueckblick } = klausur;
  const text = tage >= 0 ? (anzahl === 1 ? "1 Thema" : `${anzahl} Themen`)
    : !rueckblick ? "Rückblick eintragen" : rueckblick.note === "" ? "Noch keine Note" : notenText(rueckblick.note);
  return h("li", {},
    h("a", { class: "klausur", href: tage < 0 ? `#/rueckblick/${klausur.id}` : `#/klausuren/${klausur.id}` },
      h("span", { class: "kachel", "data-farbe": klausur.farbe },
        tage < 0 ? "Vorbei" : tage === 0 ? "Heute" : [h("strong", {}, String(tage)), tage === 1 ? "Tag" : "Tage"]),
      h("span", { class: "klausur-text" },
        h("strong", {}, klausur.fach),
        h("span", {}, schoenesDatum(klausur.datum)),
        h("span", {}, text))));
}

export function zeichne({ speicher }) {
  const heute = heutigerTag();
  const { kommend, vorbei } = aufteilen(speicher.lesen().klausuren, heute);
  const teilen = h("a", { class: "knopf leise", href: "#/teilen" }, "Teilen");
  const neu = h("a", { class: "knopf", href: "#/klausuren/neu" }, "Klausur eintragen");

  if (kommend.length + vorbei.length === 0) {
    return [leereSeite("Noch keine Klausuren", "Trag Fach, Datum und Themen ein. Das dauert nur eine Minute.",
      h("div", { class: "knoepfe mitte" }, neu, h("a", { class: "knopf leise", href: "#/teilen" }, "Geteilte Klausur laden")))];
  }
  return [
    kommend.length > 0
      ? h("ul", { class: "liste" }, kommend.map((klausur) => zeile(klausur, heute)))
      : h("p", { class: "datum" }, "Gerade steht keine Klausur an."),
    h("div", { class: "knoepfe" }, neu,
      kommend.length > 0 && h("a", { class: "knopf leise", href: "#/plan" }, "Lernplan ansehen"), teilen),
    vorbei.length > 0 && h("section", { class: "gruppe" },
      h("h2", {}, "Vorbei"),
      h("ul", { class: "liste" }, vorbei.map((klausur) => zeile(klausur, heute)))),
  ].filter(Boolean);
}
