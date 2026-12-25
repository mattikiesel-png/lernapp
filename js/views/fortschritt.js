import { h, leereSeite } from "../dom.js";
import { heutigerTag, plusTage, schoenesDatum, wochentag } from "../datum.js";
import { aufteilen } from "../exams.js";
import { hatAufgaben, klausurFortschritt, serie } from "../progress.js";

export const titel = "Fortschritt";

const KURZ = ["So", "Mo", "Di", "Mi", "Do", "Fr", "Sa"];
const STATUS_TEXT = {
  gelernt: "gelernt", frei: "nichts geplant", verpasst: "verpasst", offen: "noch offen", kommt: "kommt noch", leer: "kein Eintrag",
};

function woche(daten, heute, heuteStatus) {
  const montag = plusTage(heute, -((wochentag(heute) + 6) % 7));
  return h("ol", { class: "woche" }, [0, 1, 2, 3, 4, 5, 6].map((i) => {
    const tag = plusTage(montag, i);
    const status = tag === heute ? heuteStatus : tag > heute ? "kommt" : daten.tagebuch[tag] ?? "leer";
    return h("li", { class: `${status}${tag === heute ? " heute" : ""}` },
      h("span", { "aria-hidden": "true" }, KURZ[wochentag(tag)]),
      h("i", { role: "img", "aria-label": `${schoenesDatum(tag)}: ${STATUS_TEXT[status]}` }));
  }));
}

function serienKarte(daten, heute) {
  const { aktuell, beste } = serie(daten.tagebuch, heute);
  const heuteStatus = daten.tagebuch[heute] ?? (hatAufgaben(daten, heute) ? "offen" : "frei");
  const hinweis = heuteStatus === "gelernt" ? "Heute hast du schon gelernt. Stark!"
    : heuteStatus === "frei" ? `Heute ist nichts geplant.${aktuell > 0 ? " Deine Serie bleibt erhalten." : ""}`
    : aktuell > 0 ? "Schaff heute eine Aufgabe, dann wächst deine Serie."
    : "Schaff heute eine Aufgabe, dann startet deine Serie.";
  return h("section", { class: "serie" },
    h("h2", {}, "Lernserie"),
    h("p", { class: "serie-zahl" }, h("strong", {}, String(aktuell)), aktuell === 1 ? " Lerntag" : " Lerntage"),
    woche(daten, heute, heuteStatus),
    h("p", {}, hinweis),
    beste > aktuell && h("p", { class: "klein" }, `Deine längste Serie: ${beste === 1 ? "1 Lerntag" : `${beste} Lerntage`}`));
}

function klausurKarte(klausur, karten) {
  const stand = klausurFortschritt(klausur, karten);
  return h("li", { class: "fortschritt", "data-farbe": klausur.farbe },
    h("div", { class: "plantag-kopf" }, h("h3", {}, klausur.fach), h("strong", {}, `${stand.prozent} %`)),
    h("div", { class: "balken fach", "aria-hidden": "true" }, h("i", { style: `width:${stand.prozent}%` })),
    h("p", {}, `${stand.minuten} von ${stand.minutenGesamt} Minuten gelernt`),
    stand.karten > 0 && h("p", {}, `${stand.kartenSitzen} von ${stand.karten} Karteikarten sitzen gut`),
    h("details", {},
      h("summary", {}, "Themen ansehen"),
      h("ul", {}, stand.themen.map(({ name, geschafft, gesamt }) =>
        h("li", {}, h("span", {}, name),
          h("span", { class: "kasten", role: "img", "aria-label": `${geschafft} von ${gesamt} Einheiten geschafft` },
            Array.from({ length: gesamt }, (_, i) => h("i", { class: i < geschafft ? "voll" : "" }))))))));
}

export function zeichne({ speicher }) {
  const heute = heutigerTag();
  const daten = speicher.lesen();
  const { kommend } = aufteilen(daten.klausuren, heute);
  return [
    serienKarte(daten, heute),
    kommend.length > 0
      ? h("section", { class: "gruppe" }, h("h2", {}, "Deine Klausuren"),
        h("ul", { class: "liste" }, kommend.map((klausur) => klausurKarte(klausur, daten.karten))))
      : leereSeite("Keine Klausur in Sicht", "Trag eine Klausur ein, dann siehst du hier, wie weit du bist.",
        h("a", { class: "knopf", href: "#/klausuren/neu" }, "Klausur eintragen")),
  ];
}
