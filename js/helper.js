// Der Lernhelfer: Tipps, Quiz, geführte Lernzeit und fertige Fragen für eine KI.
// Hier gibt es keine Oberfläche, nur Berechnungen. Alles läuft ohne Internet und ohne KI.

export const FRAGEN_PRO_QUIZ = 10;
const LANGE_ANTWORT = 40; // Zeichen. Längere Antworten muss man nicht tippen.

// ---------- Tipps ----------

// Zeigt die ersten Buchstaben jedes Wortes: tipp("sich ausleihen", 1) ergibt "s___ a________"
export function tipp(text, buchstaben) {
  return text.replace(/[\p{L}\p{N}]+/gu, (wort) => {
    const zeichen = [...wort];
    const sichtbar = Math.min(buchstaben, zeichen.length - 1);
    return zeichen.slice(0, sichtbar).join("") + "_".repeat(zeichen.length - sichtbar);
  });
}

// ---------- Getippte Antworten prüfen ----------

const vereinfache = (text) =>
  text.toLowerCase().normalize("NFC").replace(/[.!?"'„“”‚‘’()]/g, "").replace(/\s+/g, " ").trim();

// Wie viele Buchstaben muss man ändern, um von a nach b zu kommen?
function unterschied(a, b) {
  let zeile = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i += 1) {
    const neu = [i];
    for (let j = 1; j <= b.length; j += 1) {
      neu[j] = Math.min(zeile[j] + 1, neu[j - 1] + 1, zeile[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    zeile = neu;
  }
  return zeile[b.length];
}

export function istRichtig(eingabe, loesung) {
  // Bei Zahlen und Formeln zählt jedes Zeichen, nur Leerzeichen sind egal.
  if (/\d/.test(loesung)) {
    const genau = (text) => text.toLowerCase().replace(/\s/g, "").replace(/[.!?]$/, "");
    return genau(eingabe) === genau(loesung);
  }
  const getippt = vereinfache(eingabe);
  if (getippt === "") return false;
  // "leihen, borgen" gilt auch, wenn man nur eins davon weiß.
  return [loesung, ...loesung.split(/[;,]/)].map(vereinfache).filter(Boolean).some((richtig) => {
    const erlaubt = richtig.length >= 10 ? 2 : richtig.length >= 5 ? 1 : 0; // kleine Tippfehler
    return unterschied(getippt, richtig) <= erlaubt;
  });
}

// ---------- Quiz ----------

function mische(liste, zufall) {
  const kopie = [...liste];
  for (let i = kopie.length - 1; i > 0; i -= 1) {
    const j = Math.floor(zufall() * (i + 1));
    [kopie[i], kopie[j]] = [kopie[j], kopie[i]];
  }
  return kopie;
}

// Macht aus Karteikarten Fragen: [{ karte, art, optionen }]
//   "auswahl": eine von mehreren Antworten antippen
//   "tippen":  Antwort selbst schreiben
//   "selbst":  Antwort ansehen und selbst einschätzen
export function quizFragen(karten, zufall = Math.random) {
  // Schwierige Karten zuerst auswählen, dann mischen
  const auswahl = mische(karten, zufall).sort((a, b) => a.kasten - b.kasten).slice(0, FRAGEN_PRO_QUIZ);
  return mische(auswahl, zufall).map((karte, i) => {
    const andere = [...new Set(karten.map(({ hinten }) => hinten))].filter((text) => vereinfache(text) !== vereinfache(karte.hinten));
    const lang = karte.hinten.length > LANGE_ANTWORT;
    if (andere.length >= 3 && (i % 2 === 0 || lang)) {
      return { karte, art: "auswahl", optionen: mische([karte.hinten, ...mische(andere, zufall).slice(0, 3)], zufall) };
    }
    return { karte, art: lang ? "selbst" : "tippen", optionen: [] };
  });
}

// ---------- Geführte Lernzeit ----------

// Teilt die Lernzeit in drei Abschnitte. "anteil" ist der Teil der Zeit.
export function abschnitte(art, thema, minuten) {
  const plan = art === "lernen"
    ? [
      [0.2, "Was weißt du schon?", `Schreib auf, was dir zu „${thema}“ einfällt. Noch nicht nachschauen!`],
      [0.55, "Verstehen und üben", "Lies in Heft oder Buch nach und ergänze, was gefehlt hat. Mach dann eine Aufgabe dazu."],
      [0.25, "Erklär es", "Erklär das Thema laut in eigenen Worten. Wo du hängst, liegt deine Lücke. Schreib dazu eine Karteikarte."],
    ]
    : [
      [0.3, "Aus dem Kopf", `Schreib ohne Hilfe auf, was du über „${thema}“ weißt. Vergleich danach mit dem Heft.`],
      [0.5, "Aufgaben", "Löse Aufgaben, ohne in die Lösung zu schauen. Nimm die, die dir schwerfallen."],
      [0.2, "Lücken schließen", "Schau an, was falsch war, und schreib dazu eine Karteikarte."],
    ];
  return plan.map(([anteil, titel, text]) => ({ titel, text, sekunden: Math.round(anteil * minuten * 60) }));
}

export function uhrzeit(sekunden) {
  const rest = Math.max(0, Math.ceil(sekunden));
  return `${Math.floor(rest / 60)}:${String(rest % 60).padStart(2, "0")}`;
}

// ---------- KI-Brücke ----------

export const BRUECKEN = [["erklaeren", "Erklären"], ["ueben", "Aufgaben"], ["abfragen", "Abfragen"], ["eigene", "Eigene Frage"]];

// Schreibt einen fertigen Text, den man in eine KI kopieren kann.
export function fertigeFrage(art, { fach, thema, klasse = "", frage = "" }) {
  const wer = klasse === "" ? "Ich gehe zur Schule" : `Ich bin in Klasse ${klasse}`;
  const auftrag = {
    erklaeren: "Erkläre mir das Thema in kurzen, einfachen Schritten mit einem Beispiel. Stell mir danach eine Frage, um zu prüfen, ob ich es verstanden habe.",
    ueben: "Gib mir drei Übungsaufgaben, von leicht nach schwer. Verrate die Lösungen noch nicht. Ich schicke dir meine Antworten, und du sagst mir, was stimmt und wo mein Fehler liegt.",
    abfragen: "Frag mich ab. Stell immer nur eine Frage und warte auf meine Antwort. Wenn ich falsch liege, gib mir erst einen Tipp und dann die Lösung.",
    eigene: `Meine Frage: ${frage.trim() === "" ? "…" : frage.trim()}\nHilf mir mit Tipps, selbst auf die Lösung zu kommen.`,
  }[art];
  return `${wer} und lerne für eine Klausur in ${fach}. Mein Thema ist: ${thema}.\n${auftrag}\nWenn du dir bei etwas nicht sicher bist, sag es mir.`;
}
