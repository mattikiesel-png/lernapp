// Kurze Einführung beim ersten Start. Erst installieren, dann etwas eintragen:
// Auf dem iPhone hat die App auf dem Home-Bildschirm einen eigenen Speicher.

import { h } from "../dom.js";
import { anleitung, istInstalliert } from "../install.js";

export const titel = "Willkommen!";
export const leiste = "heute";

export const brauchtEinfuehrung = ({ einstellungen, klausuren, karten }) =>
  !einstellungen.begruesst && klausuren.length === 0 && karten.length === 0;

export function zeichne({ speicher }) {
  const installiert = istInstalliert();
  const weiter = (ziel) => () => {
    try {
      speicher.aendern((neu) => { neu.einstellungen.begruesst = true; });
    } catch {
      // Dann kommt die Einführung beim nächsten Start noch einmal.
    }
    location.hash = ziel;
  };

  return [
    h("p", { class: "datum" }, "Hier siehst du jeden Tag, was du für die nächste Klausur lernen sollst."),
    h("section", { class: "helferteil" },
      h("h2", {}, "So geht’s"),
      h("ol", { class: "punkte" },
        h("li", {}, "Trag deine Klausur mit Datum und Themen ein."),
        h("li", {}, "Die App macht daraus einen Plan mit höchstens 3 Aufgaben am Tag."),
        h("li", {}, "Hak ab, was du geschafft hast. Verpasste Tage verteilt die App neu.")),
      h("p", { class: "klein" }, "Kein Konto, keine Werbung. Deine Daten bleiben auf deinem Gerät.")),
    !installiert && h("section", { class: "helferteil" },
      h("h2", {}, "Zuerst aufs Handy holen"),
      h("p", {}, "Dann startet die App wie jede andere und läuft auch ohne Internet. Trag erst danach etwas ein, sonst fehlen deine Eingaben in der installierten App."),
      anleitung()),
    h("div", { class: "knoepfe" },
      h("button", { class: installiert ? "knopf" : "knopf leise", type: "button", onclick: weiter("#/klausuren/neu") },
        installiert ? "Erste Klausur eintragen" : "Ohne Installieren weiter"),
      h("button", { class: "knopf leise", type: "button", onclick: weiter("#/einstellungen") }, "Sicherung laden")),
    h("p", { class: "rechtliches" }, h("a", { href: "#/impressum" }, "Impressum"), h("a", { href: "#/datenschutz" }, "Datenschutz")),
  ].filter(Boolean);
}
