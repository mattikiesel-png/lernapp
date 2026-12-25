import { h, leereSeite } from "../dom.js";
import { heutigerTag, plusTage, schoenesDatum, tageZwischen } from "../datum.js";
import { aufteilen } from "../exams.js";
import { kartenAufgabe, kartenMinuten, kartenProTag } from "../cards.js";
import { merkeLerntag, pruefeLerntag, serie } from "../progress.js";
import { offenerRueckblick } from "../review.js";
import { MAX_AUFGABEN, hakeAb, plane, ungeloest } from "../planner.js";

export const titel = "Heute";

function countdown(klausur, heute) {
  const tage = tageZwischen(heute, klausur.datum);
  return h("section", { class: "countdown", "data-farbe": klausur.farbe },
    h("p", { class: "countdown-zahl" }, tage === 0 ? "Heute" : String(tage)),
    h("p", {},
      tage === 0 ? "ist deine Klausur in " : tage === 1 ? "Tag bis zur Klausur in " : "Tage bis zur Klausur in ",
      h("strong", {}, klausur.fach), tage === 0 ? "Viel Erfolg!" : ""));
}

// Kleine bunte Punkte, wenn alles geschafft ist
function konfetti() {
  const farben = ["blau", "orange", "lila", "gruen", "pink", "tuerkis"];
  return h("div", { class: "konfetti", "aria-hidden": "true" }, Array.from({ length: 18 }, (_, i) => {
    const winkel = (i / 18) * 2 * Math.PI;
    const weite = 70 + (i % 3) * 35;
    return h("i", {
      "data-farbe": farben[i % farben.length],
      style: `--x:${Math.round(Math.cos(winkel) * weite * 1.4)}px;--y:${Math.round(Math.sin(winkel) * weite)}px`,
    });
  }));
}

// Führt zur Lernrunde. Der Haken kommt von selbst, wenn alle Karten gelernt sind.
function kartenZeile({ ziel, geschafft, fertig }) {
  const rest = ziel - geschafft;
  const text = fertig ? `${ziel === 1 ? "1 Karte" : `${ziel} Karten`} gelernt`
    : `${geschafft > 0 ? "Noch " : ""}${rest === 1 ? "1 Karte" : `${rest} Karten`}, etwa ${kartenMinuten(rest)} Min.`;
  return h("li", {},
    h("a", { class: fertig ? "aufgabe karten fertig" : "aufgabe karten", href: fertig ? "#/karten" : "#/lernen" },
      h("span", { class: "haken", "aria-hidden": "true" }),
      h("span", { class: "aufgabe-text" }, h("strong", {}, "Karteikarten"), h("span", {}, text))));
}

export function zeichne({ speicher, neuZeichnen }) {
  const heute = heutigerTag();
  const daten = speicher.lesen();
  const serienText = () => {
    const { aktuell } = serie(speicher.lesen().tagebuch, heute);
    return aktuell === 0 ? "" : aktuell === 1 ? "Serie: 1 Tag" : `Serie: ${aktuell} Tage`;
  };
  const serienLink = h("a", { class: "serienlink", href: "#/fortschritt", hidden: serienText() === "" }, serienText());
  const datum = h("div", { class: "datum datumzeile" },
    h("p", {}, new Date().toLocaleDateString("de-DE", { weekday: "long", day: "numeric", month: "long" })), serienLink);
  const { klausuren, einstellungen } = daten;
  const { kommend } = aufteilen(klausuren, heute);

  const kartenTage = kartenProTag(daten, heute);
  const plan = plane(klausuren, einstellungen, heute, kartenTage);
  const aufgaben = plan.tage.find(({ tag }) => tag === heute)?.aufgaben ?? [];
  // Sind schon 3 Themen geschafft, kommen neue Karten erst morgen dazu.
  const karten = aufgaben.length < MAX_AUFGABEN ? kartenAufgabe(daten, heute) : null;

  const ohneRueckblick = offenerRueckblick(klausuren, heute);
  const rueckblick = ohneRueckblick && h("section", { class: "geschafft" },
    h("h2", {}, `Wie lief ${ohneRueckblick.fach}?`),
    h("p", {}, "Trag ein, was schwierig war. Dafür plant die App nächstes Mal mehr Zeit ein."),
    h("a", { class: "knopf", href: `#/rueckblick/${ohneRueckblick.id}` }, "Rückblick eintragen"));

  if (kommend.length === 0 && !karten) {
    return [datum, leereSeite("Noch nichts zu lernen",
      "Trag deine nächste Klausur ein. Dann steht hier jeden Tag, was dran ist.",
      h("a", { class: "knopf", href: "#/klausuren/neu" }, "Klausur eintragen")), rueckblick].filter(Boolean);
  }

  const naechster = [...plan.tage.map(({ tag }) => tag), ...kartenTage.keys()].filter((tag) => tag > heute).sort()[0];
  const wieWeiter = !naechster ? "Mehr ist gerade nicht geplant."
    : naechster === plusTage(heute, 1) ? "Morgen geht es weiter."
    : `Weiter geht es am ${schoenesDatum(naechster)}.`;

  const zumPlan = kommend.length > 0
    ? h("div", { class: "knoepfe" },
      h("a", { class: "knopf leise", href: "#/plan" }, "Ganzer Lernplan"),
      h("a", { class: "knopf leise", href: "#/helfer" }, "Lernhelfer"))
    : h("a", { class: "knopf leise", href: "#/klausuren/neu" }, "Klausur eintragen");
  const oben = kommend.length > 0 && countdown(kommend[0], heute);
  const knapp = ungeloest(kommend, plan).length > 0 && h("p", { class: "warnung" },
    "Die Zeit wird knapp. ", h("a", { href: "#/plan" }, "Was du tun kannst"));

  if (aufgaben.length === 0 && !karten) {
    const allesGelernt = kommend.some((klausur) => klausur.datum > heute) && !naechster && plan.fehlend.length === 0;
    return [datum, oben, knapp,
      leereSeite(allesGelernt ? "Alles gelernt" : "Heute ist nichts dran", wieWeiter), zumPlan, rueckblick].filter(Boolean);
  }

  const stand = h("p", { role: "status" });
  const geschafft = h("section", { class: "geschafft" },
    h("h2", {}, "Für heute geschafft!"), h("p", {}, wieWeiter));
  const meldung = h("p", { class: "fehler", role: "alert" });

  function zeigeStand() {
    const alle = [...aufgaben, karten].filter(Boolean);
    const fertig = alle.filter((aufgabe) => aufgabe.fertig).length;
    stand.textContent = `${fertig} von ${alle.length} geschafft`;
    geschafft.hidden = fertig < alle.length;
  }

  function abhaken(aufgabe, feld) {
    // Wurde die App über Mitternacht offen gelassen, gilt inzwischen ein neuer Plan.
    if (heutigerTag() !== heute) {
      neuZeichnen();
      return;
    }
    try {
      speicher.aendern((neu) => {
        hakeAb(neu.klausuren, aufgabe, heute, feld.checked);
        if (feld.checked) merkeLerntag(neu, heute);
        else pruefeLerntag(neu, heute);
      });
      aufgabe.fertig = feld.checked;
      meldung.textContent = "";
    } catch {
      feld.checked = aufgabe.fertig;
      meldung.textContent = "Das konnte nicht gespeichert werden. Vielleicht ist der Speicher voll.";
    }
    zeigeStand();
    const neuerText = serienText();
    if (neuerText !== serienLink.textContent) {
      serienLink.textContent = neuerText;
      serienLink.hidden = neuerText === "";
    }
    geschafft.querySelector(".konfetti")?.remove();
    if (!geschafft.hidden) geschafft.append(konfetti());
  }

  const liste = h("ul", { class: "aufgaben" }, aufgaben.map((aufgabe) => {
    const klausur = klausuren.find(({ id }) => id === aufgabe.klausurId);
    const thema = klausur.themen.find(({ id }) => id === aufgabe.themaId);
    return h("li", { class: "mit-hilfe" },
      h("label", { class: "aufgabe", "data-farbe": klausur.farbe },
        h("input", {
          type: "checkbox", checked: aufgabe.fertig,
          onchange: (ereignis) => abhaken(aufgabe, ereignis.target),
        }),
        h("span", { class: "haken", "aria-hidden": "true" }),
        h("span", { class: "aufgabe-text" },
          h("strong", {}, thema.name),
          h("span", {}, `${klausur.fach}, ${aufgabe.art === "lernen" ? "Lernen" : "Wiederholen"}, ${aufgabe.minuten} Min.${thema.sicher ? ", sicher dran" : ""}${thema.mehr ? ", extra Übung" : ""}`))),
      h("a", { class: "hilfe", href: `#/helfer/${klausur.id}/${thema.id}`, "aria-label": `Lernhelfer für ${thema.name}` }, "Hilfe"));
  }), karten && kartenZeile(karten));

  zeigeStand();
  return [
    datum, oben, knapp,
    h("div", { class: "aufgaben-kopf" }, h("h2", {}, "Deine Aufgaben"), stand),
    liste, meldung, geschafft, zumPlan, rueckblick,
  ].filter(Boolean);
}
