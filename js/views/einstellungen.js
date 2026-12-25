import { alsSicherung, dateiName, leseSicherung } from "../backup.js";
import { heutigerTag, schoenesDatum } from "../datum.js";
import { h, loeschNachfrage } from "../dom.js";
import { dateiWahl, gibDatei } from "../files.js";
import { anleitung, istInstalliert } from "../install.js";
import { trageNach } from "../progress.js";
import { kiVorhanden } from "../ki.js";
import { MINUTEN_AUSWAHL } from "../planner.js";

export const titel = "Einstellungen";

const DESIGNS = [
  ["auto", "Wie Gerät"],
  ["hell", "Hell"],
  ["dunkel", "Dunkel"],
];

// Nummern wie in JavaScript: 0 ist Sonntag
const WOCHENTAGE = [
  [1, "Mo", "Montag"], [2, "Di", "Dienstag"], [3, "Mi", "Mittwoch"], [4, "Do", "Donnerstag"],
  [5, "Fr", "Freitag"], [6, "Sa", "Samstag"], [0, "So", "Sonntag"],
];

const anzahl = (zahl, eins, viele) => `${zahl} ${zahl === 1 ? eins : viele}`;

function sicherung({ speicher, designAnwenden, neuZeichnen }) {
  const { gesichert } = speicher.lesen().einstellungen;
  const fehler = h("p", { class: "fehler", role: "alert" });
  const status = h("p", { class: "klein", role: "status" },
    gesichert === "" ? "Noch nie gesichert." : `Zuletzt gesichert: ${schoenesDatum(gesichert)}`);

  async function speichern() {
    const heute = heutigerTag();
    fehler.textContent = "";
    if (await gibDatei(alsSicherung(speicher.lesen(), heute), dateiName(heute)) === "abgebrochen") return;
    status.textContent = "Datei erstellt. Bewahr sie gut auf, zum Beispiel in deiner Cloud.";
    try { speicher.aendern((neu) => { neu.einstellungen.gesichert = heute; }); } catch { /* nur das Datum fehlt dann */ }
  }

  function uebernimm({ daten, erstellt }) {
    try {
      speicher.aendern((neu) => {
        const { ki, kiCode } = neu.einstellungen;
        Object.assign(neu, daten);
        Object.assign(neu.einstellungen, { ki, kiCode, begruesst: true, gesichert: erstellt });
        trageNach(neu, heutigerTag());
      });
    } catch {
      fehler.textContent = "Das konnte nicht gespeichert werden. Vielleicht ist der Speicher voll. Deine Daten wurden nicht verändert.";
      return;
    }
    designAnwenden(daten.einstellungen.design);
    neuZeichnen();
    document.querySelector("#sicherung-status").textContent = "Sicherung geladen.";
  }

  const auswahl = dateiWahl(".json,application/json", (text) => {
    fehler.textContent = "";
    const gelesen = leseSicherung(text);
    const inhalt = ({ klausuren, karten }) => `${anzahl(klausuren.length, "Klausur", "Klausuren")} und ${anzahl(karten.length, "Karte", "Karten")}`;
    const frage = loeschNachfrage("Sicherung laden?",
      `In der Datei vom ${schoenesDatum(gelesen.erstellt)} sind ${inhalt(gelesen.daten)}. Sie ersetzt alles, was jetzt in der App ist: ${inhalt(speicher.lesen())}.`,
      () => uebernimm(gelesen), { nein: "Abbrechen", ja: "Ersetzen" });
    frage.addEventListener("close", () => frage.remove());
    document.body.append(frage);
    frage.showModal();
  }, (meldung) => { fehler.textContent = meldung; });
  status.id = "sicherung-status";

  return h("section", { class: "gruppe" },
    h("h2", {}, "Sicherung"),
    h("p", {}, "Speichere alles in einer Datei. So kannst du auf ein neues Handy umziehen, und nichts geht verloren."),
    h("div", { class: "knoepfe" },
      h("button", { class: "knopf", type: "button", onclick: speichern }, "Datei speichern"),
      h("button", { class: "knopf leise", type: "button", onclick: () => auswahl.click() }, "Datei laden")),
    auswahl, status, fehler);
}

export function zeichne({ speicher, designAnwenden, neuZeichnen }) {
  const { design, minuten, freieTage, ki } = speicher.lesen().einstellungen;

  // Speichert eine Einstellung. Gibt false zurück, wenn es nicht geklappt hat.
  function merke(name, wert, meldung) {
    try {
      speicher.aendern((daten) => { daten.einstellungen[name] = wert; });
      meldung.textContent = "";
      return true;
    } catch {
      meldung.textContent = "Das konnte nicht gespeichert werden. Vielleicht ist der Speicher voll.";
      return false;
    }
  }

  const neueMeldung = () => h("p", { class: "fehler", role: "alert" });
  const meldungZeit = neueMeldung();
  const meldungTage = neueMeldung();
  const meldungDesign = neueMeldung();

  function wechsleFreienTag(tag, feld) {
    const bisher = speicher.lesen().einstellungen.freieTage;
    const neu = feld.checked ? [...bisher, tag] : bisher.filter((anderer) => anderer !== tag);
    if (neu.length === WOCHENTAGE.length) {
      feld.checked = false;
      meldungTage.textContent = "Mindestens ein Lerntag muss übrig bleiben.";
      return;
    }
    if (!merke("freieTage", neu, meldungTage)) feld.checked = !feld.checked;
  }

  const allesLoeschen = loeschNachfrage("Wirklich alles löschen?",
    "Alle Klausuren, Karten, Noten und dein Fortschritt werden von diesem Gerät gelöscht. Ohne Sicherung lässt sich das nicht rückgängig machen.",
    () => {
      speicher.leeren();
      designAnwenden("auto");
      location.hash = "#/heute";
    }, { ja: "Alles löschen" });

  return [
    h("fieldset", { class: "gruppe" },
      h("legend", {}, "Lernzeit pro Tag"),
      h("div", { class: "auswahl" }, MINUTEN_AUSWAHL.map((wert) =>
        h("label", {},
          h("input", {
            type: "radio", name: "minuten", value: String(wert), checked: wert === minuten,
            "aria-label": `${wert} Minuten`, onchange: () => merke("minuten", wert, meldungZeit),
          }),
          h("span", {}, String(wert))))),
      h("p", { class: "klein" }, "In Minuten. Der Plan nutzt nur so viel davon, wie du brauchst."),
      meldungZeit),
    h("fieldset", { class: "gruppe" },
      h("legend", {}, "Freie Tage"),
      h("div", { class: "auswahl" }, WOCHENTAGE.map(([tag, kurz, lang]) =>
        h("label", {},
          h("input", {
            type: "checkbox", checked: freieTage.includes(tag), "aria-label": lang,
            onchange: (ereignis) => wechsleFreienTag(tag, ereignis.target),
          }),
          h("span", {}, kurz)))),
      h("p", { class: "klein" }, "An markierten Tagen plant die App nichts ein."),
      meldungTage),
    h("fieldset", { class: "gruppe" },
      h("legend", {}, "Aussehen"),
      h("div", { class: "auswahl" }, DESIGNS.map(([wert, name]) =>
        h("label", {},
          h("input", {
            type: "radio", name: "design", value: wert, checked: wert === design,
            onchange: () => { merke("design", wert, meldungDesign); designAnwenden(wert); },
          }),
          h("span", {}, name)))),
      meldungDesign),
    h("section", { class: "gruppe" },
      h("h2", {}, "Deine Daten"),
      h("p", {}, kiVorhanden() && ki
        ? "Klausuren, Karten und Fortschritt bleiben auf diesem Gerät. Nur was du die KI fragst, wird verschickt."
        : "Alles bleibt auf diesem Gerät. Es gibt kein Konto und keine Werbung."),
      kiVorhanden() && ki && h("button", {
        class: "knopf leise", type: "button",
        onclick: () => {
          if (merke("ki", false, meldungDesign)) neuZeichnen();
        },
      }, "KI ausschalten"),
      h("button", { class: "loeschen", type: "button", onclick: () => allesLoeschen.showModal() }, "Alles löschen"),
      allesLoeschen),
    sicherung({ speicher, designAnwenden, neuZeichnen }),
    !istInstalliert() && h("section", { class: "gruppe" },
      h("h2", {}, "App installieren"),
      h("p", {}, "Hast du hier schon etwas eingetragen? Dann speichere zuerst eine Sicherung und lade sie danach in der installierten App."),
      anleitung()),
    h("section", { class: "gruppe" },
      h("h2", {}, "Rechtliches"),
      h("div", { class: "knoepfe" },
        h("a", { class: "knopf leise", href: "#/impressum" }, "Impressum"),
        h("a", { class: "knopf leise", href: "#/datenschutz" }, "Datenschutz"))),
  ].filter(Boolean);
}
