// Eine Lernrunde mit Karteikarten.
// "#/lernen" fragt ab, was heute dran ist. "#/ueben/Fach" geht alle Karten durch, ohne etwas zu speichern.

import { h, leereSeite } from "../dom.js";
import { heutigerTag } from "../datum.js";
import { farbVorschlag, gleichesFach } from "../exams.js";
import { tipp } from "../helper.js";
import { merkeLerntag } from "../progress.js";
import { KARTEN_PRO_RUNDE, bewerte, faelligeKarten } from "../cards.js";

export const leiste = "karten";
export const titel = ({ name }) => (name === "ueben" ? "Üben" : "Lernen");

const NOCHMAL_NACH = 3; // So viele andere Karten kommen vor der Wiederholung.

export function zeichne({ speicher, name, pfad }) {
  const fach = pfad[0] ?? null;
  const nurUeben = name === "ueben";
  const daten = speicher.lesen();
  const runde = nurUeben
    ? daten.karten.filter((karte) => fach !== null && gleichesFach(karte.fach, fach)).sort((a, b) => a.kasten - b.kasten)
    : faelligeKarten(daten, heutigerTag(), fach).slice(0, KARTEN_PRO_RUNDE);

  if (runde.length === 0) {
    return [leereSeite("Heute sind keine Karten dran", "Schau morgen wieder vorbei oder leg neue Karten an.",
      h("a", { class: "knopf", href: "#/karten" }, "Zu den Karten"))];
  }

  const anzahl = runde.length;
  const offen = [...runde];
  const buehne = h("div", { class: "runde" });

  function zeigeEnde() {
    const mehr = !nurUeben && faelligeKarten(speicher.lesen(), heutigerTag(), fach).length > 0;
    const ueberschrift = h("h2", { tabindex: "-1" }, "Runde geschafft!");
    buehne.replaceChildren(h("section", { class: "geschafft" }, ueberschrift,
      h("p", {}, anzahl === 1 ? "Du hast 1 Karte gelernt." : `Du hast ${anzahl} Karten gelernt.`),
      h("div", { class: "knoepfe" },
        h("a", { class: "knopf", href: nurUeben ? "#/karten" : "#/heute" }, nurUeben ? "Zu den Karten" : "Zu Heute"),
        mehr && h("button", { class: "knopf leise", type: "button", onclick: () => neueRunde() }, "Weiterlernen"))));
    ueberschrift.focus();
  }

  function neueRunde() {
    buehne.replaceWith(...zeichne({ speicher, name, pfad }));
  }

  function urteile(urteil, meldung) {
    const [karte] = offen;
    if (!nurUeben) {
      try {
        speicher.aendern((neu) => {
          const gespeichert = neu.karten.find(({ id }) => id === karte.id);
          if (!gespeichert) return;
          bewerte(gespeichert, urteil, heutigerTag());
          merkeLerntag(neu, heutigerTag());
        });
      } catch {
        meldung.textContent = "Das konnte nicht gespeichert werden. Vielleicht ist der Speicher voll.";
        return;
      }
    }
    offen.shift();
    if (urteil === "nochmal") offen.splice(NOCHMAL_NACH, 0, karte);
    if (offen.length === 0) zeigeEnde();
    else zeigeKarte(true);
  }

  function zeigeKarte(fokusSetzen) {
    const [karte] = offen;
    const geschafft = anzahl - offen.length;
    const meldung = h("p", { class: "fehler", role: "alert" });
    const antwort = h("div", { class: "antwort", tabindex: "-1", hidden: true }, karte.hinten);
    let stufe = 0;
    const hinweis = h("p", { class: "tipp", role: "status" });
    const tippKnopf = h("button", {
      class: "knopf leise breit", type: "button",
      onclick: () => { stufe += 1; hinweis.textContent = tipp(karte.hinten, stufe); },
    }, "Tipp");
    const zeigen = h("button", { class: "knopf breit", type: "button", onclick: aufdecken }, "Antwort zeigen");
    const urteilKnopf = (urteil, text, hinweis) =>
      h("button", { class: `urteil ${urteil}`, type: "button", onclick: () => urteile(urteil, meldung) },
        h("strong", {}, text), h("span", {}, hinweis));
    const urteilKnoepfe = h("div", { class: "urteile", hidden: true },
      urteilKnopf("nochmal", "Nochmal", "Nicht gewusst"),
      !nurUeben && urteilKnopf("schwer", "Schwer", "Mit Mühe"),
      urteilKnopf("gewusst", "Gewusst", "Saß gut"));

    function aufdecken() {
      antwort.hidden = false;
      urteilKnoepfe.hidden = false;
      zeigen.hidden = true;
      tippKnopf.hidden = true;
      hinweis.hidden = true;
      antwort.focus();
    }

    buehne.replaceChildren(
      h("p", { class: "datum" }, `${geschafft} von ${anzahl} geschafft`),
      h("div", { class: "balken", "aria-hidden": "true" }, h("i", { style: `width:${(geschafft / anzahl) * 100}%` })),
      h("article", { class: "karteikarte", "data-farbe": farbVorschlag(daten.klausuren, karte.fach) },
        h("p", { class: "karte-fach" }, karte.fach),
        h("div", { class: "frage" }, karte.vorne), hinweis, antwort),
      zeigen, tippKnopf, urteilKnoepfe, meldung);
    if (fokusSetzen) zeigen.focus();
  }

  zeigeKarte(false);
  return [buehne];
}
