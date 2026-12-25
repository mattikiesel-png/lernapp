// Start der App: wählt die passende Seite aus und zeichnet sie.

import { heutigerTag } from "./datum.js";
import { leereSeite } from "./dom.js";
import { starteOfflineBetrieb } from "./install.js";
import { trageNach } from "./progress.js";
import { erstelleSpeicher } from "./store.js";
import * as heute from "./views/heute.js";
import * as klausuren from "./views/klausuren.js";
import * as klausurFormular from "./views/klausur-formular.js";
import * as plan from "./views/plan.js";
import * as notfall from "./views/notfall.js";
import * as rueckblick from "./views/rueckblick.js";
import * as teilen from "./views/teilen.js";
import * as karten from "./views/karten.js";
import * as kartenFormular from "./views/karten-formular.js";
import * as lernen from "./views/lernen.js";
import * as helfer from "./views/helfer.js";
import * as quiz from "./views/quiz.js";
import * as fortschritt from "./views/fortschritt.js";
import { datenschutz, impressum } from "./views/rechtliches.js";
import * as willkommen from "./views/willkommen.js";
import * as einstellungen from "./views/einstellungen.js";

const seiten = { heute, plan, notfall, rueckblick, teilen, klausuren, karten, lernen, ueben: lernen, helfer, quiz, fortschritt, willkommen, einstellungen, impressum, datenschutz };

// Manche Adressen führen zu einem Formular, zum Beispiel "#/klausuren/neu".
function waehleSeite(name, pfad) {
  if (name === "heute" && willkommen.brauchtEinfuehrung(speicher.lesen())) return willkommen;
  if (name === "klausuren" && pfad.length > 0) return klausurFormular;
  if (name === "karten" && (pfad[0] === "neu" || pfad[0] === "karte")) return kartenFormular;
  return seiten[name];
}

// "#/karten/fach/Mathe" wird zu ["karten", "fach", "Mathe"].
function leseAdresse() {
  try {
    return location.hash.replace("#/", "").split("/").map(decodeURIComponent);
  } catch {
    return ["heute"]; // unlesbare Adresse
  }
}
const speicher = erstelleSpeicher(window.localStorage);

let gezeichnetAm = "";

function designAnwenden(design) {
  if (design === "auto") delete document.documentElement.dataset.design;
  else document.documentElement.dataset.design = design;
  // Die Leiste des Handys oben bekommt dieselbe Farbe wie der Hintergrund.
  const farbe = getComputedStyle(document.documentElement).getPropertyValue("--grund").trim();
  if (farbe !== "") document.querySelector('meta[name="theme-color"]').content = farbe;
}

// Hält am neuen Tag fest, wie die Tage davor gelaufen sind.
let nachgetragenAm = "";
function neuerTag() {
  const heute = heutigerTag();
  if (nachgetragenAm === heute) return;
  try {
    speicher.aendern((daten) => trageNach(daten, heute));
    nachgetragenAm = heute;
  } catch {
    // Speicher voll: Beim nächsten Seitenwechsel wird es wieder versucht.
  }
}

function zeigeSeite(fokusSetzen) {
  neuerTag();
  gezeichnetAm = heutigerTag();
  const [name, ...pfad] = leseAdresse();
  const aktiv = Object.hasOwn(seiten, name) ? name : "heute";
  const seite = waehleSeite(aktiv, pfad);
  const umgebung = { speicher, designAnwenden, name: aktiv, pfad, neuZeichnen: () => zeigeSeite(false) };
  let titel;
  let inhalt;
  try {
    titel = typeof seite.titel === "function" ? seite.titel(umgebung) : seite.titel;
    inhalt = seite.zeichne(umgebung);
  } catch (problem) {
    console.error(problem);
    titel = "Oh nein";
    inhalt = [leereSeite("Diese Seite lässt sich gerade nicht anzeigen",
      "Deine Daten sind noch auf dem Gerät. Speichere in den Einstellungen eine Sicherung und öffne die App dann neu.")];
  }

  const ueberschrift = document.querySelector("#titel");
  ueberschrift.textContent = titel;
  document.title = `${titel} – Lernapp`;
  document.querySelector("#inhalt").replaceChildren(...inhalt);

  for (const link of document.querySelectorAll("[data-seite]")) {
    if (link.dataset.seite === (seite.leiste ?? aktiv)) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  }
  window.scrollTo(0, 0);
  if (fokusSetzen) ueberschrift.focus({ preventScroll: true });
}

designAnwenden(speicher.lesen().einstellungen.design);
window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => designAnwenden(speicher.lesen().einstellungen.design));
window.addEventListener("hashchange", () => zeigeSeite(true));
// Am nächsten Tag wieder geöffnet? Dann den neuen Tag zeigen.
// Ein offenes Formular bleibt stehen, damit keine Eingaben verloren gehen.
document.addEventListener("visibilitychange", () => {
  if (document.hidden) return;
  neuerTag();
  const formularOffen = document.querySelector("#inhalt form") !== null;
  if (!formularOffen && gezeichnetAm !== heutigerTag()) zeigeSeite(false);
});
// Ein zweiter Tab hat etwas geändert. Ein offenes Formular bleibt auch hier stehen.
window.addEventListener("storage", () => {
  speicher.auffrischen();
  if (document.querySelector("#inhalt form, #inhalt .runde, #inhalt .uhr, dialog[open]") === null) zeigeSeite(false);
});
zeigeSeite(false);
starteOfflineBetrieb();
