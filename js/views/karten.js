// Übersicht aller Fächer mit Karten und die Liste der Karten eines Fachs

import { h, leereSeite } from "../dom.js";
import { heutigerTag } from "../datum.js";
import { farbVorschlag, gleichesFach } from "../exams.js";
import { faelligAm, faelligeKarten, stapel } from "../cards.js";

const anzahlText = (anzahl) => (anzahl === 1 ? "1 Karte" : `${anzahl} Karten`);

const fachAus = (pfad) => (pfad[0] === "fach" ? pfad[1] : null);

export const titel = ({ pfad }) => fachAus(pfad) ?? "Karten";

function uebersicht(daten, heute) {
  const neu = h("a", { class: "knopf", href: "#/karten/neu" }, "Karte anlegen");
  if (daten.karten.length === 0) {
    return [leereSeite("Noch keine Karteikarten",
      "Schreib vorne eine Frage und hinten die Antwort. Schwierige Karten kommen öfter dran.", neu)];
  }
  const dran = faelligeKarten(daten, heute).length;
  return [
    h("ul", { class: "liste" }, stapel(daten.karten).map(({ fach, karten }) => {
      const faellig = faelligeKarten(daten, heute, fach).length;
      const pause = karten.every((karte) => faelligAm(karte, daten, heute) === null);
      return h("li", {},
        h("a", { class: "klausur", href: `#/karten/fach/${encodeURIComponent(fach)}` },
          h("span", { class: "kachel", "data-farbe": farbVorschlag(daten.klausuren, fach) },
            pause ? "Pause" : [h("strong", {}, String(faellig)), "dran"]),
          h("span", { class: "klausur-text" }, h("strong", {}, fach), h("span", {}, anzahlText(karten.length)))));
    })),
    h("div", { class: "knoepfe" },
      dran > 0 && h("a", { class: "knopf", href: "#/lernen" }, "Jetzt lernen"),
      h("a", { class: dran > 0 ? "knopf leise" : "knopf", href: "#/karten/neu" }, "Karte anlegen")),
  ];
}

function einFach(daten, heute, fach) {
  const karten = daten.karten.filter((karte) => gleichesFach(karte.fach, fach));
  const ziel = encodeURIComponent(fach);
  const neu = h("a", { class: "knopf leise", href: `#/karten/neu/${ziel}` }, "Karte anlegen");
  if (karten.length === 0) return [leereSeite("Keine Karten in diesem Fach", "Leg die erste Karte an.", neu)];

  const dran = faelligeKarten(daten, heute, fach).length;
  const pause = karten.every((karte) => faelligAm(karte, daten, heute) === null);
  return [
    h("p", { class: "datum" }, pause
      ? "Diese Karten haben Pause, weil keine Klausur mehr ansteht. Üben kannst du sie trotzdem."
      : `${anzahlText(karten.length)}, davon ${dran} heute dran`),
    h("div", { class: "knoepfe" },
      dran > 0
        ? h("a", { class: "knopf", href: `#/lernen/${ziel}` }, "Jetzt lernen")
        : h("a", { class: "knopf", href: `#/ueben/${ziel}` }, "Alle üben"),
      h("a", { class: "knopf leise", href: `#/quiz/${ziel}` }, "Quiz"),
      neu),
    h("ul", { class: "liste kartenliste" }, karten.map((karte) =>
      h("li", {}, h("a", { href: `#/karten/karte/${karte.id}` },
        h("strong", {}, karte.vorne),
        h("span", {}, karte.hinten),
        h("span", { class: "kasten", role: "img", "aria-label": `Kasten ${karte.kasten} von 5` },
          [1, 2, 3, 4, 5].map((nummer) => h("i", { class: nummer <= karte.kasten ? "voll" : "" }))))))),
    h("p", { class: "datum klein" }, "Die Punkte zeigen, wie gut eine Karte sitzt. Je mehr Punkte, desto seltener kommt sie dran."),
  ];
}

export function zeichne({ speicher, pfad }) {
  const fach = fachAus(pfad);
  return fach === null ? uebersicht(speicher.lesen(), heutigerTag()) : einFach(speicher.lesen(), heutigerTag(), fach);
}
