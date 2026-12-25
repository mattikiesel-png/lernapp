import { h, leereSeite } from "../dom.js";
import { heutigerTag, plusTage, schoenesDatum } from "../datum.js";
import { aufteilen } from "../exams.js";
import { kartenMinuten, kartenProTag } from "../cards.js";
import { istNotfall, plane, ungeloest } from "../planner.js";

export const titel = "Lernplan";
export const leiste = "heute"; // Dieser Punkt ist unten in der Leiste markiert.

const ZUERST_SICHTBAR = 7;

function tagesName(tag, heute) {
  if (tag === heute) return "Heute";
  if (tag === plusTage(heute, 1)) return "Morgen";
  return schoenesDatum(tag);
}

// Führt zum Markieren. Bei nur einem Thema gibt es nichts auszuwählen.
const notfallKnoepfe = (klausuren) => klausuren.filter(({ themen }) => themen.length > 1).map((klausur, _, alle) =>
  h("a", { class: "knopf", href: `#/notfall/${klausur.id}` }, alle.length === 1 ? "Notfallmodus" : `Notfallmodus ${klausur.fach}`));

function warnung(plan, kommend, finde) {
  const offen = ungeloest(kommend, plan);
  const imNotfall = kommend.filter((klausur) => istNotfall(klausur) && !offen.some(({ klausurId }) => klausurId === klausur.id));
  const hinweis = imNotfall.length > 0 && h("p", { class: "notfallhinweis" }, "Notfallmodus an: ",
    imNotfall.map((klausur, i) => [i > 0 && ", ", h("a", { href: `#/notfall/${klausur.id}` }, klausur.fach)]).flat(),
    ". Was sicher drankommt, steht zuerst.");
  if (offen.length === 0) return hinweis;
  const zeilen = offen.map(({ klausurId, minuten }) =>
    h("li", {}, `${finde(klausurId).fach}: ${minuten} Minuten passen nicht mehr in den Plan.`));
  const rat = plan.empfohleneMinuten
    ? `Mit ${plan.empfohleneMinuten} Minuten pro Tag schaffst du alles.`
    : "Mehr Minuten allein reichen nicht. Lerne auch an einem freien Tag.";
  const knoepfe = notfallKnoepfe(offen.map(({ klausurId }) => finde(klausurId)));
  return [hinweis, h("section", { class: "warnung" },
    h("h2", {}, "Die Zeit wird knapp"), h("ul", {}, zeilen), h("p", {}, rat),
    knoepfe.length > 0 && h("p", {}, "Oder markiere im Notfallmodus, was sicher drankommt. Das wird dann zuerst geplant."),
    h("div", { class: "knoepfe" }, knoepfe,
      h("a", { class: knoepfe.length > 0 ? "knopf leise" : "knopf", href: "#/einstellungen" }, "Lernzeit ändern")))];
}

export function zeichne({ speicher }) {
  const heute = heutigerTag();
  const daten = speicher.lesen();
  const { klausuren, einstellungen } = daten;
  const { kommend } = aufteilen(klausuren, heute);
  if (kommend.length === 0) {
    return [leereSeite("Noch kein Lernplan", "Trag eine Klausur ein, dann entsteht dein Plan von selbst.",
      h("a", { class: "knopf", href: "#/klausuren/neu" }, "Klausur eintragen"))];
  }

  const karten = kartenProTag(daten, heute);
  const plan = plane(klausuren, einstellungen, heute, karten);
  const finde = (id) => klausuren.find((klausur) => klausur.id === id);

  // Lerntage und Klausurtage gemeinsam nach Datum
  const aufgabenAm = new Map(plan.tage.map(({ tag, aufgaben }) => [tag, aufgaben]));
  const alleTage = [...new Set([...aufgabenAm.keys(), ...karten.keys(), ...kommend.map((klausur) => klausur.datum)])].sort();

  const zeichneTag = (tag) => {
    const aufgaben = aufgabenAm.get(tag) ?? [];
    const anzahlKarten = karten.get(tag) ?? 0;
    const summe = (anzahlKarten > 0 ? kartenMinuten(anzahlKarten) : 0) + aufgaben.reduce((minuten, aufgabe) => minuten + aufgabe.minuten, 0);
    return h("li", { class: "plantag" },
      h("div", { class: "plantag-kopf" }, h("h2", {}, tagesName(tag, heute)), summe > 0 && h("span", {}, `${summe} Min.`)),
      h("ul", {},
        kommend.filter((klausur) => klausur.datum === tag).map((klausur) =>
          h("li", { class: "planklausur", "data-farbe": klausur.farbe }, `Klausur: ${klausur.fach}`)),
        aufgaben.map((aufgabe) => {
          const klausur = finde(aufgabe.klausurId);
          const thema = klausur.themen.find(({ id }) => id === aufgabe.themaId);
          return h("li", { class: aufgabe.fertig ? "planaufgabe fertig" : "planaufgabe", "data-farbe": klausur.farbe },
            h("strong", {}, thema.name),
            h("span", {}, `${klausur.fach}, ${aufgabe.art === "lernen" ? "Lernen" : "Wiederholen"}, ${aufgabe.minuten} Min.${thema.sicher ? ", sicher dran" : ""}${thema.mehr ? ", extra Übung" : ""}${aufgabe.fertig ? ", geschafft" : ""}`));
        }),
        anzahlKarten > 0 && h("li", { class: "planaufgabe karten" }, h("strong", {}, "Karteikarten"),
          h("span", {}, `${anzahlKarten === 1 ? "1 Karte" : `${anzahlKarten} Karten`}, etwa ${kartenMinuten(anzahlKarten)} Min.`))));
  };

  const liste = h("ol", { class: "plan" }, alleTage.slice(0, ZUERST_SICHTBAR).map(zeichneTag));
  const rest = alleTage.slice(ZUERST_SICHTBAR);
  const mehr = rest.length > 0 && h("button", {
    class: "knopf leise", type: "button",
    onclick: () => {
      liste.append(...rest.map(zeichneTag));
      const ersterNeue = liste.children[ZUERST_SICHTBAR].querySelector("h2");
      ersterNeue.tabIndex = -1;
      mehr.remove();
      ersterNeue.focus({ preventScroll: true });
    },
  }, "Ganzen Plan anzeigen");

  return [
    h("p", { class: "datum" }, `Höchstens ${einstellungen.minuten} Minuten pro Tag. `,
      h("a", { href: "#/einstellungen" }, "Ändern")),
    warnung(plan, kommend, finde), liste, mehr,
  ].flat().filter(Boolean);
}
