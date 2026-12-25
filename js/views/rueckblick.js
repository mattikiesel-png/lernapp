// Nach der Klausur: Note und schwache Themen eintragen

import { h, leereSeite } from "../dom.js";
import { heutigerTag, schoenesDatum } from "../datum.js";
import { BLOCK_MINUTEN, EXTRA_BLOECKE } from "../planner.js";
import { NOTEN, PUNKTE, notenText, speichereRueckblick } from "../review.js";

export const titel = "Rückblick";
export const leiste = "klausuren";

export function zeichne({ speicher, pfad }) {
  const heute = heutigerTag();
  const klausur = speicher.lesen().klausuren.find(({ id }) => id === pfad[0]);
  if (!klausur || klausur.datum >= heute) {
    return [leereSeite("Noch kein Rückblick", "Die Klausur ist noch nicht vorbei oder wurde gelöscht.",
      h("a", { class: "knopf", href: "#/klausuren" }, "Zu den Klausuren"))];
  }

  const bisher = klausur.rueckblick?.note ?? "";
  const wahl = (wert, text) => h("option", { value: wert, selected: wert === bisher }, text);
  const note = h("select", { class: "eingabe", id: "note" },
    wahl("", "Noch keine Note"),
    h("optgroup", { label: "Noten" }, NOTEN.map((wert) => wahl(wert, wert))),
    h("optgroup", { label: "Punkte in der Oberstufe" }, PUNKTE.map((wert) => wahl(wert, notenText(wert)))));
  const felder = klausur.themen.map((thema) => ({
    thema, feld: h("input", { type: "checkbox", checked: Boolean(thema.schwach) }),
  }));
  const fehler = h("p", { class: "fehler", role: "alert" });
  const ergebnis = h("div", { role: "status" });

  function speichern(ereignis) {
    ereignis.preventDefault();
    const schwache = felder.filter(({ feld }) => feld.checked).map(({ thema }) => thema);
    try {
      speicher.aendern((neu) => {
        speichereRueckblick(neu, klausur.id, { note: note.value, schwacheIds: schwache.map(({ id }) => id) }, heute);
      });
    } catch {
      fehler.textContent = "Das konnte nicht gespeichert werden. Vielleicht ist der Speicher voll.";
      return;
    }
    fehler.textContent = "";
    ergebnis.replaceChildren(h("section", { class: "geschafft" },
      h("h2", {}, "Gespeichert"),
      h("p", {}, schwache.length === 0
        ? "Du kannst Note und Themen hier später noch ändern."
        : `Kommt eines dieser Themen in ${klausur.fach} wieder dran, plant die App dafür ${EXTRA_BLOECKE * BLOCK_MINUTEN} Minuten mehr ein.`)));
    ergebnis.scrollIntoView({ block: "center" });
  }

  return [
    h("p", { class: "datum" }, `${klausur.fach}, ${schoenesDatum(klausur.datum)}`),
    h("form", { onsubmit: speichern, oninput: () => ergebnis.replaceChildren() },
      h("div", { class: "gruppe" },
        h("label", { class: "beschriftung", for: "note" }, "Welche Note hast du?"), note,
        h("p", { class: "klein" }, "Freiwillig. Die Note bleibt auf deinem Gerät.")),
      h("fieldset", { class: "gruppe" },
        h("legend", {}, "Was lief nicht so gut?"),
        h("p", {}, "Tippe diese Themen an. Beim nächsten Mal bekommen sie mehr Zeit."),
        h("ul", { class: "aufgaben" }, felder.map(({ thema, feld }) => h("li", {},
          h("label", { class: "aufgabe wahl", "data-farbe": klausur.farbe }, feld,
            h("span", { class: "haken", "aria-hidden": "true" }),
            h("span", { class: "aufgabe-text" }, h("strong", {}, thema.name))))))),
      fehler, ergebnis,
      h("div", { class: "knoepfe" },
        h("button", { class: "knopf", type: "submit" }, "Speichern"),
        h("a", { class: "knopf leise", href: "#/klausuren" }, "Zu den Klausuren"))),
    h("p", { class: "rechtliches" }, h("a", { href: `#/klausuren/${klausur.id}` }, "Klausur ändern oder löschen")),
  ];
}
