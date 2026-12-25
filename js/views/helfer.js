// Der Lernhelfer zu einem Thema: geführte Lernzeit, Quiz, KI-Brücke und, falls eingeschaltet, die KI

import { h, leereSeite } from "../dom.js";
import { heutigerTag } from "../datum.js";
import { aufteilen, gleichesFach } from "../exams.js";
import { kartenProTag } from "../cards.js";
import { BRUECKEN, abschnitte, fertigeFrage, uhrzeit } from "../helper.js";
import { kiVorhanden } from "../ki.js";
import { hakeAb, plane } from "../planner.js";
import { merkeLerntag } from "../progress.js";

export const titel = "Lernhelfer";
export const leiste = "heute";

export const KLASSEN = ["5", "6", "7", "8", "9", "10", "11", "12", "13"];

export function findeThema(daten, [klausurId, themaId]) {
  const klausur = daten.klausuren.find(({ id }) => id === klausurId);
  const thema = klausur?.themen.find(({ id }) => id === themaId);
  return thema ? { klausur, thema } : null;
}

export const themaWeg = () => [leereSeite("Thema nicht gefunden", "Vielleicht wurde es gelöscht.",
  h("a", { class: "knopf", href: "#/heute" }, "Zu Heute"))];

function lernzeit({ speicher, thema, aufgabe }) {
  const minuten = aufgabe?.minuten ?? 15;
  const teile = abschnitte(aufgabe?.art ?? "wiederholen", thema.name, minuten);
  const kasten = h("section", { class: "helferteil" });
  let teil = 0;
  let endet = 0; // Zeitpunkt in Millisekunden. So stimmt die Uhr auch, wenn das Handy kurz aus war.
  let rest = 0;
  let uhr = null;

  const halte = () => { clearInterval(uhr); uhr = null; };

  function zeigeStart() {
    kasten.replaceChildren(
      h("h2", {}, `${minuten} Minuten geführt lernen`),
      h("p", {}, "Ich sage dir Schritt für Schritt, was du tun kannst, und stoppe die Zeit."),
      h("button", { class: "knopf", type: "button", onclick: () => starteTeil(0) }, "Los geht’s"));
  }

  function starteTeil(nummer) {
    halte();
    teil = nummer;
    if (teil === teile.length) {
      zeigeEnde();
      return;
    }
    rest = teile[teil].sekunden;
    zeigeTeil();
    laufen();
  }

  const anzeige = h("p", { class: "uhr", role: "timer" });
  const ueberschrift = h("h2", { tabindex: "-1" });
  const pause = h("button", { class: "knopf leise", type: "button", onclick: () => (uhr ? anhalten() : laufen()) });

  function tick() {
    if (!kasten.isConnected) {
      halte();
      return;
    }
    rest = (endet - Date.now()) / 1000;
    anzeige.textContent = uhrzeit(rest);
    if (rest <= 0) starteTeil(teil + 1);
  }

  function laufen() {
    endet = Date.now() + rest * 1000;
    uhr = setInterval(tick, 250);
    pause.textContent = "Pause";
  }

  function anhalten() {
    halte();
    pause.textContent = "Weiter";
  }

  function zeigeTeil() {
    ueberschrift.textContent = teile[teil].titel;
    anzeige.textContent = uhrzeit(rest);
    kasten.replaceChildren(
      h("p", { class: "klein" }, `Schritt ${teil + 1} von ${teile.length}`),
      ueberschrift, h("p", {}, teile[teil].text), anzeige,
      h("div", { class: "knoepfe" }, pause,
        h("button", { class: "knopf leise", type: "button", onclick: () => starteTeil(teil + 1) },
          teil + 1 === teile.length ? "Fertig" : "Nächster Schritt")));
    ueberschrift.focus({ preventScroll: true });
  }

  function zeigeEnde() {
    const meldung = h("p", { class: "fehler", role: "alert" });
    const offen = aufgabe && !aufgabe.fertig;
    ueberschrift.textContent = "Gut gemacht!";
    kasten.replaceChildren(ueberschrift,
      h("p", {}, offen ? "Du kannst die Aufgabe jetzt abhaken." : "Mach eine kurze Pause, bevor du weiterlernst."),
      offen
        ? h("button", {
          class: "knopf", type: "button",
          onclick: () => {
            const heute = heutigerTag();
            try {
              speicher.aendern((neu) => { hakeAb(neu.klausuren, aufgabe, heute, true); merkeLerntag(neu, heute); });
              location.hash = "#/heute";
            } catch {
              meldung.textContent = "Das konnte nicht gespeichert werden. Vielleicht ist der Speicher voll.";
            }
          },
        }, "Aufgabe abhaken")
        : h("a", { class: "knopf", href: "#/heute" }, "Zu Heute"),
      meldung);
    ueberschrift.focus({ preventScroll: true });
  }

  zeigeStart();
  return kasten;
}

function bruecke({ speicher, klausur, thema, klasse }) {
  let art = "erklaeren";
  const vorschau = h("textarea", { class: "eingabe", rows: "7", readonly: true, "aria-label": "Fertiger Text" });
  const frage = h("textarea", {
    class: "eingabe", rows: "2", maxlength: "600", placeholder: "Zum Beispiel: Warum dreht sich das Zeichen um?",
    "aria-label": "Deine Frage", oninput: () => aktualisiere(),
  });
  const status = h("p", { class: "bestaetigung", role: "status" });
  const stufe = h("select", {
    class: "eingabe", id: "klasse",
    onchange: () => {
      try { speicher.aendern((neu) => { neu.einstellungen.klasse = stufe.value; }); } catch { /* gilt dann nur für jetzt */ }
      aktualisiere();
    },
  }, h("option", { value: "" }, "Keine Angabe"), KLASSEN.map((nummer) => h("option", { value: nummer }, `Klasse ${nummer}`)));
  stufe.value = klasse;

  function aktualisiere() {
    frage.hidden = art !== "eigene";
    vorschau.value = fertigeFrage(art, { fach: klausur.fach, thema: thema.name, klasse: stufe.value, frage: frage.value });
    status.textContent = "";
  }

  async function kopiere() {
    try {
      await navigator.clipboard.writeText(vorschau.value);
      status.textContent = "Kopiert. Füge den Text jetzt in deine KI ein.";
    } catch {
      vorschau.focus();
      vorschau.select();
      status.textContent = "Der Text ist markiert. Kopiere ihn jetzt selbst.";
    }
  }

  aktualisiere();
  return h("section", { class: "helferteil" },
    h("h2", {}, "Frage für eine KI"),
    h("p", {}, "Ich schreibe dir einen guten Text. Du kopierst ihn in eine KI, die du benutzen darfst. Die App selbst verschickt nichts."),
    h("div", { class: "auswahl umbruch", role: "radiogroup", "aria-label": "Was brauchst du?" }, BRUECKEN.map(([wert, text]) =>
      h("label", {},
        h("input", { type: "radio", name: "bruecke", value: wert, checked: wert === art, onchange: () => { art = wert; aktualisiere(); } }),
        h("span", {}, text)))),
    h("label", { class: "beschriftung klein", for: "klasse" }, "Deine Klasse"), stufe,
    frage, vorschau,
    h("button", { class: "knopf", type: "button", onclick: kopiere }, "Text kopieren"), status,
    h("p", { class: "klein" }, "Viele KI-Dienste haben ein Mindestalter. Schreib keine Namen oder privaten Dinge hinein. Eine KI macht auch Fehler, vergleiche mit deinem Heft."));
}

// Ohne Thema in der Adresse: erst ein Thema aussuchen
function themenAuswahl(daten) {
  const { kommend } = aufteilen(daten.klausuren, heutigerTag());
  if (kommend.length === 0) {
    return [leereSeite("Noch kein Thema", "Trag zuerst eine Klausur mit Themen ein.",
      h("a", { class: "knopf", href: "#/klausuren/neu" }, "Klausur eintragen"))];
  }
  return [
    h("p", { class: "datum" }, "Wobei brauchst du Hilfe?"),
    ...kommend.map((klausur) => h("section", { class: "gruppe" },
      h("h2", {}, klausur.fach),
      h("ul", { class: "liste" }, klausur.themen.map((thema) =>
        h("li", {}, h("a", { class: "option themenwahl", href: `#/helfer/${klausur.id}/${thema.id}` }, thema.name)))))),
  ];
}

export function zeichne({ speicher, pfad }) {
  const daten = speicher.lesen();
  if (pfad.length === 0) return themenAuswahl(daten);
  const gefunden = findeThema(daten, pfad);
  if (!gefunden) return themaWeg();
  const { klausur, thema } = gefunden;
  const heute = heutigerTag();
  const aufgabe = plane(daten.klausuren, daten.einstellungen, heute, kartenProTag(daten, heute))
    .tage.find(({ tag }) => tag === heute)?.aufgaben.find(({ klausurId, themaId }) => klausurId === klausur.id && themaId === thema.id);
  const fach = encodeURIComponent(klausur.fach);
  const hatKarten = daten.karten.some((karte) => gleichesFach(karte.fach, klausur.fach));

  return [
    h("p", { class: "datum" }, `${klausur.fach}: ${thema.name}`),
    lernzeit({ speicher, thema, aufgabe }),
    h("section", { class: "helferteil" },
      h("h2", {}, "Quiz"),
      h("p", {}, hatKarten ? `Ich frage dich mit deinen Karten aus ${klausur.fach} ab und gebe dir Tipps.`
        : `Leg Karteikarten für ${klausur.fach} an, dann mache ich daraus ein Quiz.`),
      hatKarten ? h("a", { class: "knopf", href: `#/quiz/${fach}` }, "Quiz starten")
        : h("a", { class: "knopf", href: `#/karten/neu/${fach}` }, "Karte anlegen")),
    kiVorhanden() && h("section", { class: "helferteil" },
      h("h2", {}, "KI fragen"),
      h("p", {}, "Stell einer echten KI Fragen zu diesem Thema. Dafür brauchst du Internet."),
      h("a", { class: "knopf", href: `#/ki/${klausur.id}/${thema.id}` }, "KI öffnen")),
    bruecke({ speicher, klausur, thema, klasse: daten.einstellungen.klasse }),
  ].filter(Boolean);
}
