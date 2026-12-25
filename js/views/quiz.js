// Quiz aus den eigenen Karteikarten. Es verändert den Karteikasten nicht.

import { h, leereSeite } from "../dom.js";
import { farbVorschlag, gleichesFach } from "../exams.js";
import { istRichtig, quizFragen, tipp } from "../helper.js";

export const titel = "Quiz";
export const leiste = "karten";

export function zeichne({ speicher, pfad, neuZeichnen }) {
  const [fach = ""] = pfad;
  const daten = speicher.lesen();
  const fragen = quizFragen(daten.karten.filter((karte) => gleichesFach(karte.fach, fach)));
  if (fragen.length === 0) {
    return [leereSeite("Noch keine Karten für ein Quiz", "Leg zuerst ein paar Karteikarten in diesem Fach an.",
      h("a", { class: "knopf", href: `#/karten/neu/${encodeURIComponent(fach)}` }, "Karte anlegen"))];
  }

  const buehne = h("div", { class: "runde" });
  const falsche = [];
  let nummer = 0;

  function zeigeEnde() {
    const richtig = fragen.length - falsche.length;
    const ueberschrift = h("h2", { tabindex: "-1" }, `${richtig} von ${fragen.length} richtig`);
    buehne.replaceChildren(
      h("section", { class: "geschafft" }, ueberschrift,
        h("p", {}, falsche.length === 0 ? "Alles gewusst. Stark!" : "Diese Karten solltest du dir noch einmal ansehen:"),
        falsche.length > 0 && h("ul", { class: "falsche" }, falsche.map(({ vorne, hinten }) => h("li", {}, h("strong", {}, vorne), h("span", {}, hinten)))),
        h("div", { class: "knoepfe" },
          h("button", { class: "knopf", type: "button", onclick: neuZeichnen }, "Neues Quiz"),
          h("a", { class: "knopf leise", href: `#/karten/fach/${encodeURIComponent(fach)}` }, "Zu den Karten"))));
    ueberschrift.focus();
  }

  function zeigeFrage() {
    const { karte, art, optionen } = fragen[nummer];
    const ergebnis = h("div", { class: "quiz-ergebnis", role: "status" });
    const bereich = h("div", { class: "quiz-antwort" });
    const weiter = h("button", {
      class: "knopf breit", type: "button", hidden: true,
      onclick: () => { nummer += 1; if (nummer < fragen.length) zeigeFrage(); else zeigeEnde(); },
    }, nummer + 1 < fragen.length ? "Nächste Frage" : "Ergebnis ansehen");

    function werte(richtig) {
      if (!richtig) falsche.push(karte);
      ergebnis.className = `quiz-ergebnis ${richtig ? "richtig" : "falsch"}`;
      ergebnis.replaceChildren(h("strong", {}, richtig ? "Richtig!" : "Noch nicht."), ` Antwort: ${karte.hinten}`);
      weiter.hidden = false;
      weiter.focus();
    }

    if (art === "auswahl") {
      bereich.append(...optionen.map((text) => h("button", {
        class: "option", type: "button",
        onclick: (ereignis) => {
          for (const knopf of bereich.children) {
            knopf.disabled = true;
            if (knopf.textContent === karte.hinten) knopf.classList.add("richtig");
          }
          const richtig = text === karte.hinten;
          if (!richtig) ereignis.currentTarget.classList.add("falsch");
          werte(richtig);
        },
      }, text)));
    } else if (art === "tippen") {
      let stufe = 0;
      const hinweis = h("p", { class: "tipp", role: "status" });
      const feld = h("input", { class: "eingabe", type: "text", autocomplete: "off", autocapitalize: "off", spellcheck: "false", "aria-label": "Deine Antwort", placeholder: "Deine Antwort" });
      const pruefen = h("button", { class: "knopf", type: "submit" }, "Prüfen");
      const helfen = h("button", {
        class: "knopf leise", type: "button",
        onclick: () => { stufe += 1; hinweis.textContent = tipp(karte.hinten, stufe); feld.focus(); },
      }, "Tipp");
      const aufgeben = h("button", { class: "knopf leise", type: "button", onclick: () => abschliessen(false) }, "Weiß ich nicht");
      const abschliessen = (richtig) => {
        for (const teil of [feld, pruefen, helfen, aufgeben]) teil.disabled = true;
        werte(richtig);
      };
      bereich.append(h("form", {
        onsubmit: (ereignis) => {
          ereignis.preventDefault();
          if (feld.value.trim() !== "") abschliessen(istRichtig(feld.value, karte.hinten));
        },
      }, feld, hinweis, h("div", { class: "knoepfe" }, pruefen, helfen, aufgeben)));
    } else {
      const zeigen = h("button", {
        class: "knopf breit", type: "button",
        onclick: () => {
          const urteil = (text, richtig, klasse) => h("button", { class: `knopf ${klasse}`, type: "button", onclick: () => { bereich.replaceChildren(); werte(richtig); } }, text);
          bereich.replaceChildren(h("p", { class: "loesung" }, karte.hinten),
            h("div", { class: "knoepfe" }, urteil("Wusste ich", true, ""), urteil("Wusste ich nicht", false, "leise")));
        },
      }, "Überleg kurz, dann aufdecken");
      bereich.append(zeigen);
    }

    buehne.replaceChildren(
      h("p", { class: "datum" }, `Frage ${nummer + 1} von ${fragen.length}`),
      h("div", { class: "balken", "aria-hidden": "true" }, h("i", { style: `width:${(nummer / fragen.length) * 100}%` })),
      h("article", { class: "karteikarte klein", "data-farbe": farbVorschlag(daten.klausuren, karte.fach) },
        h("p", { class: "karte-fach" }, karte.fach), h("div", { class: "frage", tabindex: "-1" }, karte.vorne)),
      bereich, ergebnis, weiter);
    if (nummer > 0) buehne.querySelector(".frage").focus();
  }

  zeigeFrage();
  return [buehne];
}
