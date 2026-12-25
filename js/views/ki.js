// Gespräch mit der echten KI. Nichts davon wird auf dem Gerät gespeichert.

import { h, leereSeite } from "../dom.js";
import { HOECHSTENS_NACHRICHTEN, HOECHSTENS_ZEICHEN, IST_TEST, frageKi, kiVorhanden } from "../ki.js";
import { findeThema, themaWeg } from "./helfer.js";

export const titel = "KI fragen";
export const leiste = "heute";

function einwilligung({ speicher, neuZeichnen }) {
  const code = h("input", { class: "eingabe", id: "code", type: "text", autocomplete: "off", autocapitalize: "off", maxlength: "60", "aria-describedby": "fehler-ki" });
  const erlaubt = h("input", { type: "checkbox", id: "erlaubt" });
  const fehler = h("p", { class: "fehler", id: "fehler-ki", role: "alert" });
  return [h("form", {
    class: "helferteil", novalidate: true,
    onsubmit: (ereignis) => {
      ereignis.preventDefault();
      if (code.value.trim() === "" || !erlaubt.checked) {
        fehler.textContent = code.value.trim() === "" ? "Trag den Klassencode ein." : "Dafür brauchst du die Erlaubnis.";
        return;
      }
      try {
        speicher.aendern((neu) => { Object.assign(neu.einstellungen, { ki: true, kiCode: code.value.trim() }); });
        neuZeichnen();
      } catch {
        fehler.textContent = "Das konnte nicht gespeichert werden. Vielleicht ist der Speicher voll.";
      }
    },
  },
  h("h2", {}, "Bevor du die KI benutzt"),
  h("ul", { class: "punkte" },
    h("li", {}, "Du sprichst mit einer KI und nicht mit einem Menschen."),
    h("li", {}, "Deine Fragen, das Fach, das Thema und deine Klassenstufe verlassen dein Gerät. Sie gehen über den Server dieser App an die Firma Anthropic in den USA."),
    h("li", {}, "Schreib keine Namen, Adressen oder privaten Dinge."),
    h("li", {}, "Die KI macht Fehler. Vergleiche mit Heft oder Buch.")),
  IST_TEST && h("p", { class: "klein" }, "Testbetrieb: Hier antwortet eine Attrappe auf deinem Mac. Es wird nichts verschickt. Der Code ist „test“."),
  h("label", { class: "beschriftung", for: "code" }, "Klassencode"), code,
  h("label", { class: "haekchen" }, erlaubt, h("span", {}, "Ich darf die KI benutzen. Wenn ich noch nicht 18 bin, haben meine Eltern zugestimmt.")),
  fehler,
  h("button", { class: "knopf", type: "submit" }, "KI einschalten"))];
}

export function zeichne(umgebung) {
  const { speicher, pfad } = umgebung;
  if (!kiVorhanden()) return [leereSeite("Die KI ist nicht eingeschaltet", "Der Lernhelfer funktioniert auch ohne sie.",
    h("a", { class: "knopf", href: "#/heute" }, "Zu Heute"))];
  const daten = speicher.lesen();
  const gefunden = findeThema(daten, pfad);
  if (!gefunden) return themaWeg();
  if (!daten.einstellungen.ki) return einwilligung(umgebung);

  const { klausur, thema } = gefunden;
  const verlauf = [];
  const gespraech = h("div", { class: "gespraech", role: "log" });
  const fehler = h("p", { class: "fehler", role: "alert" });
  const feld = h("textarea", { class: "eingabe", rows: "2", maxlength: String(HOECHSTENS_ZEICHEN), "aria-label": "Deine Frage", placeholder: "Was verstehst du nicht?" });
  const senden = h("button", { class: "knopf", type: "submit" }, "Senden");
  const blase = (rolle, text) => h("p", { class: `blase ${rolle}` }, text);

  async function abschicken(ereignis) {
    ereignis.preventDefault();
    const text = feld.value.trim();
    if (text === "" || senden.disabled) return;
    fehler.textContent = "";
    senden.disabled = true;
    const meine = blase("schueler", text);
    const wartet = blase("ki", "Die KI denkt nach …");
    gespraech.append(meine, wartet);
    feld.value = "";
    verlauf.push({ rolle: "schueler", text });
    try {
      const antwort = await frageKi({
        code: daten.einstellungen.kiCode, fach: klausur.fach, thema: thema.name, klasse: daten.einstellungen.klasse, verlauf,
      });
      verlauf.push({ rolle: "ki", text: antwort });
      wartet.textContent = antwort;
    } catch (problem) {
      // Frage zurück ins Feld, damit man sie nicht neu tippen muss
      verlauf.pop();
      meine.remove();
      wartet.remove();
      feld.value = text;
      fehler.textContent = problem.message;
    }
    if (verlauf.length >= HOECHSTENS_NACHRICHTEN - 1) {
      feld.disabled = true;
      fehler.textContent = "Dieses Gespräch ist voll. Öffne die Seite neu, um ein frisches zu beginnen.";
    } else {
      senden.disabled = false;
      if (gespraech.isConnected) feld.focus();
    }
  }

  return [
    h("p", { class: "datum" }, `${klausur.fach}: ${thema.name}`),
    h("p", { class: "hinweis" }, IST_TEST ? "Testbetrieb: Hier antwortet nur eine Attrappe." : "Du sprichst mit einer KI. Sie macht Fehler. Schreib nichts Privates."),
    gespraech,
    h("form", { class: "ki-eingabe", onsubmit: abschicken }, feld, fehler, senden),
  ];
}
