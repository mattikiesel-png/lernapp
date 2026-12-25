// Notfallmodus: markieren, was sicher drankommt. Der Plan nimmt das zuerst.

import { h, leereSeite } from "../dom.js";
import { heutigerTag } from "../datum.js";
import { wannText } from "../exams.js";
import { kartenProTag } from "../cards.js";
import { istNotfall, plane, themenStand } from "../planner.js";

export const titel = "Notfallmodus";
export const leiste = "heute";

function ergebnis(daten, klausur, heute) {
  const plan = plane(daten.klausuren, daten.einstellungen, heute, kartenProTag(daten, heute));
  const stand = themenStand(klausur, plan).filter(({ geplant, fehlt }) => geplant + fehlt > 0);
  const fehlt = stand.some((eintrag) => eintrag.fehlt > 0);
  const gruppe = (name, text, eintraege, zeile) => eintraege.length > 0 && h("section", { class: "gruppe" },
    h("h2", {}, name), h("p", {}, text),
    h("ul", { class: "notfallliste" }, eintraege.map((eintrag) =>
      h("li", {}, h("strong", {}, eintrag.thema.name), h("span", {}, zeile(eintrag))))));

  if (!istNotfall(klausur)) {
    const alle = klausur.themen.every(({ sicher }) => sicher);
    return [h("p", { class: "notfallhinweis" }, alle
      ? "Alles ist markiert, also ist nichts wichtiger als der Rest. Lass weg, was nicht sicher drankommt."
      : fehlt ? "Noch ist nichts markiert. Tippe oben an, was sicher drankommt. Du weißt es nicht? Frag deine Lehrkraft."
        : "Gerade passt alles in deinen Plan. Du brauchst den Notfallmodus nicht.")];
  }

  const wichtig = stand.filter(({ thema }) => thema.sicher);
  const rest = stand.filter(({ thema }) => !thema.sicher);
  const zeit = (eintrag) => (eintrag.fehlt === 0 ? `${eintrag.geplant} Min.` : `${eintrag.geplant} von ${eintrag.geplant + eintrag.fehlt} Min.`);
  const wichtigFehlt = wichtig.some((eintrag) => eintrag.fehlt > 0);
  return [
    wichtigFehlt && h("section", { class: "warnung" },
      h("h2", {}, "Auch das Wichtige passt nicht ganz"),
      h("p", {}, "Markiere weniger oder nimm dir mehr Zeit pro Tag."),
      h("a", { class: "knopf", href: "#/einstellungen" }, "Lernzeit ändern")),
    gruppe("Zuerst", "Das kommt sicher dran.", wichtig, zeit),
    gruppe("Danach", "Dafür bleibt noch Zeit.", rest.filter(({ geplant }) => geplant > 0), zeit),
    gruppe("Kannst du weglassen", "Dafür reicht die Zeit nicht. Lies es höchstens kurz durch, falls doch Zeit bleibt.",
      rest.filter(({ geplant }) => geplant === 0), (eintrag) => `spart ${eintrag.fehlt} Min.`),
  ].filter(Boolean);
}

export function zeichne({ speicher, pfad }) {
  const heute = heutigerTag();
  const finde = (daten) => daten.klausuren.find(({ id }) => id === pfad[0]);
  const klausur = finde(speicher.lesen());
  if (!klausur || klausur.datum <= heute) {
    return [leereSeite("Hier gibt es nichts zu planen", "Die Klausur ist heute, vorbei oder gelöscht.",
      h("a", { class: "knopf", href: "#/heute" }, "Zu Heute"))];
  }

  const meldung = h("p", { class: "fehler", role: "alert" });
  const bereich = h("div", { "aria-live": "polite" });
  const zeigeErgebnis = () => {
    const daten = speicher.lesen();
    bereich.replaceChildren(...ergebnis(daten, finde(daten), heute));
  };

  function markiere(themaId, feld) {
    try {
      speicher.aendern((neu) => {
        const thema = finde(neu).themen.find(({ id }) => id === themaId);
        if (feld.checked) thema.sicher = true;
        else delete thema.sicher;
      });
      meldung.textContent = "";
    } catch {
      feld.checked = !feld.checked;
      meldung.textContent = "Das konnte nicht gespeichert werden. Vielleicht ist der Speicher voll.";
    }
    zeigeErgebnis();
  }

  zeigeErgebnis();
  return [
    h("p", { class: "datum" }, `${klausur.fach}, ${wannText(klausur.datum, heute)}`),
    h("fieldset", { class: "gruppe" },
      h("legend", {}, "Was kommt sicher dran?"),
      h("ul", { class: "aufgaben" }, klausur.themen.map((thema) => h("li", {},
        h("label", { class: "aufgabe wahl", "data-farbe": klausur.farbe },
          h("input", { type: "checkbox", checked: Boolean(thema.sicher), onchange: (ereignis) => markiere(thema.id, ereignis.target) }),
          h("span", { class: "haken", "aria-hidden": "true" }),
          h("span", { class: "aufgabe-text" }, h("strong", {}, thema.name))))))),
    meldung, bereich,
    h("div", { class: "knoepfe" }, h("a", { class: "knopf", href: "#/heute" }, "Zu meinen Aufgaben"),
      h("a", { class: "knopf leise", href: "#/plan" }, "Lernplan ansehen")),
  ];
}
