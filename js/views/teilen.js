// Klausuren verschicken und geteilte Klausuren übernehmen

import { h } from "../dom.js";
import { heutigerTag, schoenesDatum } from "../datum.js";
import { aufteilen, gleichesFach } from "../exams.js";
import { dateiWahl, gibDatei } from "../files.js";
import { alsTeilDatei, leseTeilDatei, teilName, uebernimm } from "../share.js";

export const titel = "Teilen";
export const leiste = "klausuren";

const anzahl = (zahl, eins, viele) => `${zahl} ${zahl === 1 ? eins : viele}`;
const themenText = (zahl) => anzahl(zahl, "Thema", "Themen");
const kartenText = (zahl) => anzahl(zahl, "Karte", "Karten");

function verschicken(daten, heute) {
  const { kommend } = aufteilen(daten.klausuren, heute);
  if (kommend.length === 0) return null;
  const status = h("p", { class: "klein", role: "status" });
  const kartenVon = (klausur) => daten.karten.filter(({ fach }) => gleichesFach(fach, klausur.fach));
  let gewaehlt = kommend[0];

  const mitKarten = h("input", { type: "checkbox", checked: true });
  const kartenName = h("span", {});
  const kartenZeile = h("label", { class: "haekchen" }, mitKarten, kartenName);
  const zeige = () => {
    const zahl = kartenVon(gewaehlt).length;
    kartenZeile.hidden = zahl === 0;
    kartenName.textContent = `${zahl === 1 ? "Meine Karte" : `Meine ${zahl} Karten`} aus ${gewaehlt.fach} mitschicken`;
    status.textContent = "";
  };
  zeige();

  return h("section", { class: "helferteil" },
    h("h2", {}, "Klausur verschicken"),
    h("p", {}, "Deine Klasse bekommt Datum, Themen und Karten. Dein Lernstand bleibt bei dir."),
    h("ul", { class: "teilwahl" }, kommend.map((klausur) => h("li", {},
      h("label", { class: "haekchen" },
        h("input", { type: "radio", name: "klausur", checked: klausur === gewaehlt, onchange: () => { gewaehlt = klausur; zeige(); } }),
        h("span", {}, h("strong", {}, klausur.fach), h("br"), `${schoenesDatum(klausur.datum)}, ${themenText(klausur.themen.length)}`))))),
    kartenZeile,
    h("p", { class: "klein" }, "Schau vorher nach, ob in Themen oder Karten etwas Privates steht."),
    h("button", {
      class: "knopf", type: "button",
      onclick: async () => {
        const karten = mitKarten.checked ? kartenVon(gewaehlt) : [];
        const ergebnis = await gibDatei(alsTeilDatei(gewaehlt, karten), teilName(gewaehlt), "text/plain");
        status.textContent = {
          geteilt: "Verschickt. Die anderen laden die Datei in ihrer Lernapp unter Klausuren, Teilen.",
          geladen: "Die Datei liegt in deinen Downloads. Verschick sie zum Beispiel im Klassenchat.",
          abgebrochen: "",
        }[ergebnis];
      },
    }, "Datei verschicken"),
    status);
}

function uebernehmen(speicher, heute, nachher) {
  const fehler = h("p", { class: "fehler", role: "alert" });
  const vorschau = h("div", { "aria-live": "polite" });
  const knopf = h("button", { class: "knopf", type: "button", onclick: () => wahl.click() }, "Datei laden");

  function zeigeVorschau(inhalt) {
    fehler.textContent = "";
    vorschau.replaceChildren();
    const geteilt = leseTeilDatei(inhalt, heute);
    // speicher.lesen() gibt eine Kopie. So sieht man vorher, was dazukäme.
    const dazu = uebernimm(speicher.lesen(), geteilt, heute);
    const { fach, datum, themen } = geteilt.klausur;
    const nichtsNeues = !dazu.neu && dazu.themen === 0 && dazu.karten === 0;
    vorschau.replaceChildren(h("div", { class: "vorschau" },
      h("h3", {}, `${fach}, ${schoenesDatum(datum)}`),
      h("ul", { class: "punkte" }, themen.map(({ name }) => h("li", {}, name))),
      h("p", {}, nichtsNeues ? "Das hast du alles schon."
        : dazu.neu ? `Neu für dich: ${themenText(dazu.themen)} und ${kartenText(dazu.karten)}.`
          : `Diese Klausur hast du schon. Neu dazu: ${themenText(dazu.themen)} und ${kartenText(dazu.karten)}. Dein Lernstand bleibt.`),
      h("div", { class: "knoepfe" },
        !nichtsNeues && h("button", { class: "knopf", type: "button", onclick: () => eintragen(geteilt) }, "Übernehmen"),
        h("button", { class: "knopf leise", type: "button", onclick: () => { vorschau.replaceChildren(); knopf.focus(); } },
          nichtsNeues ? "Schließen" : "Abbrechen"))));
  }

  function eintragen(geteilt) {
    try {
      speicher.aendern((neu) => { uebernimm(neu, geteilt, heute); });
    } catch {
      fehler.textContent = "Das konnte nicht gespeichert werden. Vielleicht ist der Speicher voll.";
      return;
    }
    nachher();
    vorschau.replaceChildren(h("div", { class: "vorschau" },
      h("h3", {}, "Übernommen!"),
      h("p", {}, "Stell bei jedem Thema ein, wie schwer es dir fällt. Dann passt der Plan zu dir."),
      h("a", { class: "knopf", href: "#/klausuren" }, "Zu den Klausuren")));
  }

  const wahl = dateiWahl(".txt,.json,text/plain,application/json", zeigeVorschau, (meldung) => {
    vorschau.replaceChildren();
    fehler.textContent = meldung;
  });
  return h("section", { class: "helferteil" },
    h("h2", {}, "Klausur bekommen?"),
    h("p", {}, "Speichere die Datei aus dem Chat auf deinem Handy und lade sie hier."),
    knopf, wahl, fehler, vorschau);
}

export function zeichne({ speicher }) {
  const heute = heutigerTag();
  const oben = h("div", {});
  const zeigeOben = () => oben.replaceChildren(...[verschicken(speicher.lesen(), heute)].filter(Boolean));
  zeigeOben();
  return [oben, uebernehmen(speicher, heute, zeigeOben)];
}
