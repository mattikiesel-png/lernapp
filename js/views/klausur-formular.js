// Formular zum Eintragen, Ändern und Löschen einer Klausur.

import { h, leereSeite, loeschNachfrage } from "../dom.js";
import { heutigerTag } from "../datum.js";
import { FARBEN, STUFEN, bereinige, farbVorschlag, gleichesFach, neueId, pruefe, speichere } from "../exams.js";
import { kartenUmbenennen } from "../cards.js";
import { BLOCK_MINUTEN, EXTRA_BLOECKE } from "../planner.js";
import { schwacheThemen, verteileMehrZeit } from "../review.js";

const FAECHER = ["Mathe", "Deutsch", "Englisch", "Französisch", "Spanisch", "Latein", "Biologie", "Chemie",
  "Physik", "Geschichte", "Erdkunde", "Politik", "Informatik", "Religion", "Ethik", "Musik", "Kunst"];

export const titel = ({ pfad }) => (pfad[0] === "neu" ? "Neue Klausur" : "Klausur ändern");

const zurListe = () => location.replace("#/klausuren");

export function zeichne({ speicher, pfad }) {
  const [parameter] = pfad;
  const daten = speicher.lesen();
  const alle = daten.klausuren;
  const istNeu = parameter === "neu";
  const vorhanden = alle.find((klausur) => klausur.id === parameter);

  if (!istNeu && !vorhanden) {
    return [leereSeite("Klausur nicht gefunden", "Vielleicht wurde sie gelöscht.",
      h("a", { class: "knopf", href: "#/klausuren" }, "Zu den Klausuren"))];
  }

  const start = vorhanden ?? { id: neueId(), fach: "", farbe: farbVorschlag(alle), datum: "", themen: [] };
  let farbeSelbstGewaehlt = !istNeu;

  // Ein Feld mit Beschriftung und Platz für einen Hinweis
  const hinweise = {};
  function hinweis(name) {
    hinweise[name] = h("p", { class: "fehler", id: `fehler-${name}` });
    return hinweise[name];
  }

  const fach = h("input", {
    id: "fach", class: "eingabe", type: "text", list: "faecher", maxlength: "40", value: start.fach,
    placeholder: "Zum Beispiel Mathe", autocomplete: "off", "aria-describedby": "fehler-fach",
    oninput: () => {
      zeigeSchwache();
      if (farbeSelbstGewaehlt) return;
      const vorschlag = farbVorschlag(alle, fach.value);
      farben.querySelector(`[value="${vorschlag}"]`).checked = true;
    },
  });

  const datum = h("input", {
    id: "datum", class: "eingabe", type: "date", value: start.datum,
    min: istNeu ? heutigerTag() : null, "aria-describedby": "fehler-datum",
  });

  const farben = h("div", { class: "farben" }, FARBEN.map(([wert, name]) =>
    h("label", { "data-farbe": wert },
      h("input", {
        type: "radio", name: "farbe", value: wert, checked: wert === start.farbe, "aria-label": name,
        onchange: () => { farbeSelbstGewaehlt = true; },
      }),
      h("span", { "aria-hidden": "true" }))));

  const themenListe = h("ul", { class: "themen" });

  function themaHinzufuegen(thema = { id: neueId(), name: "", stufe: "mittel" }) {
    const name = h("input", {
      class: "eingabe", type: "text", maxlength: "80", value: thema.name, placeholder: "Zum Beispiel Bruchrechnung",
      "aria-label": "Name des Themas", autocomplete: "off", "aria-describedby": "fehler-themen",
      oninput: () => zeigeSchwache(),
      onkeydown: (ereignis) => {
        // Enter legt gleich das nächste Thema an, statt das Formular abzuschicken.
        if (ereignis.key !== "Enter" || ereignis.isComposing) return;
        ereignis.preventDefault();
        if (name.value.trim() !== "") themaHinzufuegen().focus();
      },
    });
    const eintrag = h("li", { "data-id": thema.id },
      h("div", { class: "thema-kopf" }, name,
        h("button", {
          class: "entfernen", type: "button", "aria-label": "Thema entfernen",
          onclick: () => {
            eintrag.remove();
            if (themenListe.children.length === 0) themaHinzufuegen();
            zeigeSchwache();
            nochEins.focus();
          },
        }, "×")),
      h("div", { class: "auswahl", role: "radiogroup", "aria-label": "Schwierigkeit" }, STUFEN.map(([wert, text]) =>
        h("label", {},
          h("input", { type: "radio", name: `stufe-${thema.id}`, value: wert, checked: wert === thema.stufe }),
          h("span", {}, text)))));
    themenListe.append(eintrag);
    return name;
  }

  // Themen, die in der letzten Klausur in diesem Fach nicht gut liefen
  const schwacheBox = h("div", { class: "schwache" });
  function zeigeSchwache() {
    const schwache = vorhanden && vorhanden.datum < heutigerTag() ? [] : schwacheThemen(alle, fach.value, heutigerTag());
    schwacheBox.hidden = schwache.length === 0;
    if (schwache.length === 0) return;
    const namen = [...themenListe.querySelectorAll(".eingabe")];
    const fehlen = schwache.filter(({ name }) => !namen.some((feld) => gleichesFach(feld.value, name)));
    schwacheBox.replaceChildren(
      h("h3", {}, "Lief letztes Mal nicht so gut"),
      h("p", {}, `${schwache.map(({ name }) => name).join(", ")}. Kommt das wieder dran? Dann plant die App dafür ${EXTRA_BLOECKE * BLOCK_MINUTEN} Minuten mehr ein.`),
      h("div", { class: "knoepfe" }, fehlen.map(({ name, stufe }) => h("button", {
        class: "knopf leise", type: "button",
        onclick: () => {
          const leer = [...themenListe.children].find((eintrag) => eintrag.querySelector(".eingabe").value.trim() === "");
          leer?.remove();
          themaHinzufuegen({ id: neueId(), name, stufe });
          hinweisEntfernen({ target: themenListe.querySelector(".eingabe") });
          zeigeSchwache();
          nochEins.focus();
        },
      }, `${name} hinzufügen`))));
  }

  const nochEins = h("button", { class: "knopf leise", type: "button", onclick: () => themaHinzufuegen().focus() }, "Thema hinzufügen");
  const meldung = h("p", { class: "fehler", role: "alert" });

  function auslesen() {
    return bereinige({
      ...start,
      fach: fach.value,
      datum: datum.value,
      farbe: farben.querySelector("input:checked").value,
      themen: [...themenListe.children].map((eintrag) => ({
        ...start.themen.find((thema) => thema.id === eintrag.dataset.id),
        id: eintrag.dataset.id,
        name: eintrag.querySelector(".eingabe").value,
        stufe: eintrag.querySelector("input:checked").value,
      })),
    });
  }

  // Sobald man ein Feld verbessert, verschwindet sein Hinweis.
  function hinweisEntfernen({ target }) {
    const name = target === fach ? "fach" : target === datum ? "datum" : themenListe.contains(target) ? "themen" : null;
    if (!name) return;
    hinweise[name].textContent = "";
    const felder = name === "themen" ? themenListe.querySelectorAll("[aria-invalid]") : [target];
    felder.forEach((feld) => feld.removeAttribute("aria-invalid"));
  }

  function abschicken(ereignis) {
    ereignis.preventDefault();
    const klausur = auslesen();
    const fehler = pruefe(klausur, heutigerTag(), vorhanden?.datum);
    const felder = { fach, datum, themen: themenListe.querySelector(".eingabe") };
    for (const [name, feld] of Object.entries(felder)) {
      hinweise[name].textContent = fehler[name] ?? "";
      if (fehler[name]) feld.setAttribute("aria-invalid", "true");
      else feld.removeAttribute("aria-invalid");
    }
    const erstesFalsche = Object.keys(felder).find((name) => fehler[name]);
    if (erstesFalsche) {
      felder[erstesFalsche].focus();
      return;
    }
    sichern((neu) => {
      speichere(neu.klausuren, klausur);
      if (vorhanden && !gleichesFach(vorhanden.fach, klausur.fach)) kartenUmbenennen(neu, vorhanden.fach, klausur.fach);
      verteileMehrZeit(neu, heutigerTag());
    });
  }

  function sichern(aenderung) {
    try {
      speicher.aendern(aenderung);
    } catch {
      meldung.textContent = "Das konnte nicht gespeichert werden. Vielleicht ist der Speicher voll.";
      return;
    }
    zurListe();
  }

  const hatKarten = daten.karten.some((karte) => gleichesFach(karte.fach, start.fach));
  const nachfrage = loeschNachfrage("Klausur löschen?",
    `${start.fach} wird mit allen Themen${start.rueckblick ? " und dem Rückblick" : ""} gelöscht. ${hatKarten ? "Deine Karteikarten bleiben. " : ""}Das lässt sich nicht rückgängig machen.`,
    () => sichern((neu) => {
      neu.klausuren = neu.klausuren.filter((klausur) => klausur.id !== start.id);
      verteileMehrZeit(neu, heutigerTag());
    }));

  if (start.themen.length === 0) themaHinzufuegen();
  else start.themen.forEach((thema) => themaHinzufuegen(thema));
  zeigeSchwache();

  return [
    h("form", { novalidate: true, onsubmit: abschicken, oninput: hinweisEntfernen },
      h("div", { class: "gruppe" }, h("label", { class: "beschriftung", for: "fach" }, "Fach"), fach,
        h("datalist", { id: "faecher" }, FAECHER.map((name) => h("option", { value: name }))), hinweis("fach")),
      h("fieldset", { class: "gruppe" }, h("legend", {}, "Farbe"), farben),
      h("div", { class: "gruppe" }, h("label", { class: "beschriftung", for: "datum" }, "Datum"), datum, hinweis("datum")),
      h("fieldset", { class: "gruppe" }, h("legend", {}, "Themen"),
        h("p", {}, "Wie schwer fällt dir das Thema? Schwere Themen bekommen später mehr Lernzeit."),
        schwacheBox, themenListe, hinweis("themen"), nochEins),
      meldung,
      h("div", { class: "knoepfe" },
        h("button", { class: "knopf", type: "submit" }, "Speichern"),
        h("a", { class: "knopf leise", href: "#/klausuren" }, "Abbrechen"))),
    !istNeu && h("button", { class: "loeschen", type: "button", onclick: () => nachfrage.showModal() }, "Klausur löschen"),
    !istNeu && nachfrage,
  ].filter(Boolean);
}
