// Formular zum Anlegen, Ändern und Löschen einer Karteikarte

import { h, leereSeite, loeschNachfrage } from "../dom.js";
import { heutigerTag } from "../datum.js";
import { aufteilen, gleichesFach } from "../exams.js";
import { neueKarte, stapel } from "../cards.js";

export const leiste = "karten";
export const titel = ({ pfad }) => (pfad[0] === "neu" ? "Neue Karte" : "Karte ändern");

export function zeichne({ speicher, pfad }) {
  const [art, wert] = pfad;
  const istNeu = art === "neu";
  const daten = speicher.lesen();
  const vorhanden = istNeu ? null : daten.karten.find((karte) => karte.id === wert);
  if (!istNeu && !vorhanden) {
    return [leereSeite("Karte nicht gefunden", "Vielleicht wurde sie gelöscht.",
      h("a", { class: "knopf", href: "#/karten" }, "Zu den Karten"))];
  }

  // Bekannte Fächer: erst kommende Klausuren, dann vorhandene Karten
  const { kommend, vorbei } = aufteilen(daten.klausuren, heutigerTag());
  const faecher = [];
  for (const name of [...kommend, ...stapel(daten.karten), ...vorbei].map(({ fach }) => fach)) {
    if (!faecher.some((anderes) => gleichesFach(anderes, name))) faecher.push(name);
  }

  const feld = (id, name, eingabe) => {
    const fehler = h("p", { class: "fehler", id: `fehler-${id}` });
    eingabe.id = id;
    eingabe.setAttribute("aria-describedby", fehler.id);
    eingabe.addEventListener("input", () => { fehler.textContent = ""; eingabe.removeAttribute("aria-invalid"); });
    return { eingabe, fehler, block: h("div", { class: "gruppe" }, h("label", { class: "beschriftung", for: id }, name), eingabe, fehler) };
  };
  const fach = feld("fach", "Fach", h("input", {
    class: "eingabe", type: "text", list: "faecher", maxlength: "40", autocomplete: "off",
    value: vorhanden?.fach ?? wert ?? faecher[0] ?? "", placeholder: "Zum Beispiel Mathe",
  }));
  const textfeld = (text) => h("textarea", { class: "eingabe", rows: "3", maxlength: "1000" }, text);
  const vorne = feld("vorne", "Vorderseite", textfeld(vorhanden?.vorne ?? ""));
  const hinten = feld("hinten", "Rückseite", textfeld(vorhanden?.hinten ?? ""));
  vorne.eingabe.placeholder = "Frage oder Begriff";
  hinten.eingabe.placeholder = "Antwort";

  const meldung = h("p", { class: "fehler", role: "alert" });
  const bestaetigung = h("p", { class: "bestaetigung", role: "status" });

  const zumStapel = (name) => location.replace(name ? `#/karten/fach/${encodeURIComponent(name)}` : "#/karten");

  function sichern(aenderung) {
    try {
      speicher.aendern(aenderung);
      meldung.textContent = "";
      return true;
    } catch {
      meldung.textContent = "Das konnte nicht gespeichert werden. Vielleicht ist der Speicher voll.";
      return false;
    }
  }

  // Gibt den Namen des Fachs zurück oder null, wenn etwas fehlt.
  function speichern() {
    bestaetigung.textContent = "";
    const pflicht = [[fach, "Trag ein Fach ein."], [vorne, "Schreib etwas auf die Vorderseite."], [hinten, "Schreib etwas auf die Rückseite."]];
    const falsch = pflicht.filter(([{ eingabe }]) => eingabe.value.trim() === "");
    for (const [{ eingabe, fehler }, text] of falsch) {
      fehler.textContent = text;
      eingabe.setAttribute("aria-invalid", "true");
    }
    if (falsch.length > 0) {
      falsch[0][0].eingabe.focus();
      return null;
    }
    const eingetippt = fach.eingabe.value.trim();
    const inhalt = {
      // "mathe" landet beim vorhandenen Fach "Mathe".
      fach: faecher.find((name) => gleichesFach(name, eingetippt)) ?? eingetippt,
      vorne: vorne.eingabe.value.trim(),
      hinten: hinten.eingabe.value.trim(),
    };
    const geklappt = sichern((neu) => {
      if (istNeu) neu.karten.push(neueKarte(inhalt, heutigerTag()));
      else Object.assign(neu.karten.find((karte) => karte.id === vorhanden.id), inhalt);
    });
    return geklappt ? inhalt.fach : null;
  }

  function abschicken(ereignis) {
    ereignis.preventDefault();
    const name = speichern();
    if (name === null) return;
    if (!istNeu) {
      zumStapel(name);
      return;
    }
    // Gleich die nächste Karte schreiben
    vorne.eingabe.value = "";
    hinten.eingabe.value = "";
    bestaetigung.textContent = "Karte gespeichert. Hier kommt die nächste.";
    vorne.eingabe.focus();
  }

  function fertig() {
    const etwasGetippt = vorne.eingabe.value.trim() !== "" || hinten.eingabe.value.trim() !== "";
    if (!etwasGetippt) {
      zumStapel(stapel(speicher.lesen().karten).find((einer) => gleichesFach(einer.fach, fach.eingabe.value))?.fach);
      return;
    }
    const name = speichern();
    if (name !== null) zumStapel(name);
  }

  const nachfrage = !istNeu && loeschNachfrage("Karte löschen?", "Das lässt sich nicht rückgängig machen.", () => {
    if (sichern((neu) => { neu.karten = neu.karten.filter((karte) => karte.id !== vorhanden.id); })) zumStapel(vorhanden.fach);
  });

  return [
    h("form", { novalidate: true, onsubmit: abschicken },
      fach.block, h("datalist", { id: "faecher" }, faecher.map((name) => h("option", { value: name }))),
      vorne.block, hinten.block, meldung,
      h("div", { class: "knoepfe" },
        h("button", { class: "knopf", type: "submit" }, istNeu ? "Speichern und nächste" : "Speichern"),
        istNeu
          ? h("button", { class: "knopf leise", type: "button", onclick: fertig }, "Fertig")
          : h("a", { class: "knopf leise", href: `#/karten/fach/${encodeURIComponent(vorhanden.fach)}` }, "Abbrechen")),
      bestaetigung),
    !istNeu && h("button", { class: "loeschen", type: "button", onclick: () => nachfrage.showModal() }, "Karte löschen"),
    nachfrage,
  ].filter(Boolean);
}
