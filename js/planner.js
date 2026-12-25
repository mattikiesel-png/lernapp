// Der Lernplan. Hier gibt es keine Oberfläche, nur Berechnungen.
//
// So funktioniert er:
// 1. Jedes Thema besteht aus Blöcken von 15 Minuten. Der erste ist Lernen, der Rest Wiederholen.
// 2. Die offenen Blöcke jeder Klausur werden gleichmäßig auf die Lerntage bis zur Klausur verteilt.
// 3. Passt das nicht, wird früher und dichter gelernt, bis es passt.
// 4. Der Plan wird jedes Mal neu aus dem berechnet, was noch offen ist.
//    Darum verteilen sich verpasste Tage von selbst.
// 5. Notfallmodus: Sind bei einer Klausur Themen als "sicher" markiert, kommen ihre
//    übrigen Themen erst dran, wenn alles andere verplant ist.
//
// Ein Thema merkt sich in "gelernt", an welchem Tag wie viele Blöcke geschafft wurden,
// zum Beispiel { "2027-01-15": 1 }.
//
// Gerechnet wird immer mit dem Stand von heute früh. Darum bleiben die Aufgaben
// von heute gleich, auch wenn man eine abhakt.

import { plusTage, wochentag } from "./datum.js";

export const BLOCK_MINUTEN = 15;
export const MAX_AUFGABEN = 3;
export const MINUTEN_AUSWAHL = [15, 30, 45, 60, 90, 120];
export const BLOECKE = { leicht: 2, mittel: 3, schwer: 5 };
export const EXTRA_BLOECKE = 2; // für Themen, die in der letzten Klausur nicht gut liefen

export const bloeckeVon = ({ stufe, mehr }) => BLOECKE[stufe] + (mehr ? EXTRA_BLOECKE : 0);

// 1 = gleichmäßig bis zur Klausur, 0 = so früh wie möglich
const DEHNUNGEN = [1, 0.75, 0.5, 0.25, 0];

// Geschaffte Blöcke vor einem bestimmten Tag
function erledigtVor(thema, tag) {
  return Object.entries(thema.gelernt ?? {})
    .filter(([gelerntAm]) => gelerntAm < tag)
    .reduce((summe, [, bloecke]) => summe + bloecke, 0);
}

// Der Notfallmodus gilt, wenn manche Themen markiert sind. Sind alle markiert, ist nichts wichtiger als der Rest.
export function istNotfall(klausur) {
  return klausur.themen.some(({ sicher }) => sicher) && klausur.themen.some(({ sicher }) => !sicher);
}

const kannWarten = (klausur, thema) => (istNotfall(klausur) && !thema.sicher ? 1 : 0);

export function offeneBloecke(thema, vorTag) {
  return Math.max(0, bloeckeVon(thema) - erledigtVor(thema, vorTag));
}

// Hakt eine Aufgabe ab oder nimmt den Haken wieder weg.
export function hakeAb(klausuren, { klausurId, themaId, minuten }, tag, fertig) {
  const thema = klausuren.find(({ id }) => id === klausurId)?.themen.find(({ id }) => id === themaId);
  if (!thema) return;
  thema.gelernt = { ...thema.gelernt };
  if (fertig) thema.gelernt[tag] = minuten / BLOCK_MINUTEN;
  else delete thema.gelernt[tag];
}

// Alle Tage von heute bis zum Tag vor der letzten Klausur, ohne freie Tage
function lerntageBis(ende, start, freieTage) {
  const tage = [];
  for (let tag = start; tag < ende; tag = plusTage(tag, 1)) {
    if (!freieTage.includes(wochentag(tag))) tage.push(tag);
  }
  return tage;
}

// Erst alle Themen einmal lernen, dann alle einmal wiederholen und so weiter.
function bloeckeInReihenfolge(klausur, heute) {
  return klausur.themen
    .flatMap((thema, stelle) => Array.from({ length: offeneBloecke(thema, heute) }, (_, i) => ({
      klausur, thema, stelle, runde: erledigtVor(thema, heute) + i, warten: kannWarten(klausur, thema),
    })))
    .sort((a, b) => a.warten - b.warten || a.runde - b.runde || a.stelle - b.stelle);
}

// Gibt jedem Block einen Wunschtag.
function mitWunschtagen(klausur, heute, freieTage, dehnung) {
  const bloecke = bloeckeInReihenfolge(klausur, heute);
  const anzahl = bloecke.length;
  const zuletzt = klausur.themen
    .flatMap((thema) => Object.keys(thema.gelernt ?? {}))
    .filter((tag) => tag < heute)
    .reduce((a, b) => (a > b ? a : b), "");

  // Schon gelernt? Dann Abstand zum letzten Lerntag halten, statt sofort weiterzumachen.
  if (zuletzt !== "" && anzahl > 0) {
    const tage = lerntageBis(klausur.datum, plusTage(zuletzt, 1), freieTage);
    const wunsch = (i, dichte) => tage[Math.floor((dichte * (i + 1) * tage.length) / (anzahl + 1))];
    if (tage.length > 0 && wunsch(0, 1) >= heute) {
      return bloecke.map((block, i) => ({ ...block, wunsch: wunsch(i, dehnung) }));
    }
  }

  // Noch nichts gelernt oder einen Lerntag verpasst: ab heute neu verteilen.
  const tage = lerntageBis(klausur.datum, heute, freieTage);
  return bloecke.map((block, i) => ({
    ...block, wunsch: tage[Math.floor((dehnung * i * tage.length) / anzahl)] ?? heute,
  }));
}

const schluesselVon = (klausur, thema) => `${klausur.id}/${thema.id}`;

// Was heute schon abgehakt ist, bleibt auf jeden Fall in der Liste von heute.
function heuteFertige(klausuren, heute) {
  const fertige = new Map();
  for (const klausur of klausuren) {
    for (const thema of klausur.themen) {
      const bloecke = thema.gelernt?.[heute] ?? 0;
      if (bloecke === 0) continue;
      fertige.set(schluesselVon(klausur, thema), {
        klausurId: klausur.id, themaId: thema.id,
        art: erledigtVor(thema, heute) === 0 ? "lernen" : "wiederholen",
        minuten: bloecke * BLOCK_MINUTEN, fertig: true,
      });
    }
  }
  return fertige;
}

function versuche(klausuren, { minuten, freieTage }, heute, dehnung, fertigeBeachten, kartenTage) {
  const platz = Math.floor(minuten / BLOCK_MINUTEN);
  const umfang = new Map(klausuren.map((klausur) => [klausur.id, bloeckeInReihenfolge(klausur, heute).length]));
  let offen = klausuren
    .flatMap((klausur) => mitWunschtagen(klausur, heute, freieTage, dehnung))
    // Im Notfallmodus kommt Unwichtiges zuletzt. Sonst: nächste Klausur zuerst,
    // bei gleichem Datum die mit mehr Stoff
    .sort((a, b) => a.warten - b.warten
      || a.klausur.datum.localeCompare(b.klausur.datum)
      || umfang.get(b.klausur.id) - umfang.get(a.klausur.id)
      || a.klausur.id.localeCompare(b.klausur.id)
      || a.runde - b.runde || a.stelle - b.stelle);

  // Reihenfolge merken, damit eine abgehakte Aufgabe in der Liste nicht springt
  const rang = new Map();
  for (const { klausur, thema } of offen) {
    const schluessel = schluesselVon(klausur, thema);
    if (!rang.has(schluessel)) rang.set(schluessel, rang.size);
  }

  // Heute geschaffte Blöcke sind vergeben.
  const fertige = fertigeBeachten ? heuteFertige(klausuren, heute) : new Map();
  const nochAbziehen = new Map([...fertige].map(([schluessel, { minuten: m }]) => [schluessel, m / BLOCK_MINUTEN]));
  offen = offen.filter(({ klausur, thema }) => {
    const schluessel = schluesselVon(klausur, thema);
    const rest = nochAbziehen.get(schluessel) ?? 0;
    if (rest > 0) nochAbziehen.set(schluessel, rest - 1);
    return rest === 0;
  });

  const ende = klausuren.reduce((spaeteste, klausur) => (klausur.datum > spaeteste ? klausur.datum : spaeteste), heute);
  const lerntage = lerntageBis(ende, heute, freieTage);
  const heuteFrei = freieTage.includes(wochentag(heute));
  if (heuteFrei && fertige.size > 0) lerntage.unshift(heute);

  const tage = [];
  for (const tag of lerntage) {
    const aufgaben = tag === heute ? fertige : new Map();
    if (offen.length === 0 && aufgaben.size === 0) break;
    // Eine Kartenrunde zählt als Aufgabe und braucht einen Block Zeit.
    // Bei nur 15 Minuten am Tag bleibt der Block für das Thema.
    const mitKarten = kartenTage.has(tag);
    const hoechstens = mitKarten ? MAX_AUFGABEN - 1 : MAX_AUFGABEN;
    const tagesPlatz = tag === heute && heuteFrei ? 0 : mitKarten && platz > 1 ? platz - 1 : platz;
    let belegt = [...aufgaben.values()].reduce((summe, aufgabe) => summe + aufgabe.minuten / BLOCK_MINUTEN, 0);
    offen = offen.filter((block) => {
      const moeglich = belegt < tagesPlatz && block.wunsch <= tag && tag < block.klausur.datum;
      const schluessel = schluesselVon(block.klausur, block.thema);
      if (!moeglich || aufgaben.get(schluessel)?.fertig) return true;
      if (!aufgaben.has(schluessel) && aufgaben.size >= hoechstens) return true;
      const aufgabe = aufgaben.get(schluessel) ?? {
        klausurId: block.klausur.id, themaId: block.thema.id,
        art: block.runde === 0 ? "lernen" : "wiederholen", minuten: 0, fertig: false,
      };
      aufgabe.minuten += BLOCK_MINUTEN;
      aufgaben.set(schluessel, aufgabe);
      belegt += 1;
      return false;
    });
    const sortiert = [...aufgaben].sort(([a], [b]) => (rang.get(a) ?? 0) - (rang.get(b) ?? 0));
    if (sortiert.length > 0) tage.push({ tag, aufgaben: sortiert.map(([, aufgabe]) => aufgabe) });
  }
  return { tage, uebrig: offen };
}

function besterVersuch(klausuren, einstellungen, heute, fertigeBeachten, kartenTage) {
  let bester = null;
  for (const dehnung of DEHNUNGEN) {
    const versuch = { ...versuche(klausuren, einstellungen, heute, dehnung, fertigeBeachten, kartenTage), dehnung };
    if (bester === null || versuch.uebrig.length < bester.uebrig.length) bester = versuch;
    if (bester.uebrig.length === 0) break;
  }
  return bester;
}

// Wählt die Verteilung so, als wäre heute noch nichts abgehakt. Sonst könnte
// ein Haken den restlichen Plan verschieben. Nur wenn das nicht mehr passt,
// zum Beispiel nach einer neuen Klausur, wird neu gewählt.
function berechne(klausuren, einstellungen, heute, kartenTage) {
  const vonHeuteFrueh = besterVersuch(klausuren, einstellungen, heute, false, kartenTage);
  const jetzt = versuche(klausuren, einstellungen, heute, vonHeuteFrueh.dehnung, true, kartenTage);
  if (jetzt.uebrig.length <= vonHeuteFrueh.uebrig.length) return jetzt;
  const neu = besterVersuch(klausuren, einstellungen, heute, true, kartenTage);
  return neu.uebrig.length < jetzt.uebrig.length ? neu : jetzt;
}

// Ergebnis:
//   tage: [{ tag, aufgaben: [{ klausurId, themaId, art, minuten, fertig }] }]
//   fehlend: [{ klausurId, minuten }], wenn die Zeit für eine Klausur nicht reicht
//   fehlendeThemen: dasselbe pro Thema, [{ klausurId, themaId, minuten }]
//   empfohleneMinuten: so viele Minuten am Tag würden reichen, sonst null
//
// kartenTage: Map mit den Tagen, an denen Karteikarten dran sind (siehe cards.js)
export function plane(alleKlausuren, einstellungen, heute, kartenTage = new Map()) {
  const klausuren = alleKlausuren.filter((klausur) => klausur.datum > heute);
  const { tage, uebrig } = berechne(klausuren, einstellungen, heute, kartenTage);

  const fehlend = klausuren
    .map((klausur) => ({
      klausurId: klausur.id,
      minuten: uebrig.filter((block) => block.klausur.id === klausur.id).length * BLOCK_MINUTEN,
    }))
    .filter(({ minuten }) => minuten > 0);

  const fehlendeThemen = klausuren.flatMap((klausur) => klausur.themen.map((thema) => ({
    klausurId: klausur.id,
    themaId: thema.id,
    minuten: uebrig.filter((block) => block.klausur === klausur && block.thema === thema).length * BLOCK_MINUTEN,
  }))).filter(({ minuten }) => minuten > 0);

  const empfohleneMinuten = fehlend.length === 0 ? null : MINUTEN_AUSWAHL.find((minuten) =>
    minuten > einstellungen.minuten
    && berechne(klausuren, { ...einstellungen, minuten }, heute, kartenTage).uebrig.length === 0) ?? null;

  return { tage, fehlend, fehlendeThemen, empfohleneMinuten };
}

// Wie viel Zeit bekommt jedes Thema einer Klausur, und wie viel passt nicht mehr hinein?
export function themenStand(klausur, plan) {
  const summe = (liste, thema) => liste
    .filter(({ klausurId, themaId }) => klausurId === klausur.id && themaId === thema.id)
    .reduce((minuten, eintrag) => minuten + eintrag.minuten, 0);
  const aufgaben = plan.tage.flatMap((tag) => tag.aufgaben);
  return klausur.themen.map((thema) => ({
    thema, geplant: summe(aufgaben, thema), fehlt: summe(plan.fehlendeThemen, thema),
  }));
}

// Klausuren mit zu wenig Zeit, bei denen der Notfallmodus nicht schon alles Wichtige untergebracht hat
export function ungeloest(klausuren, plan) {
  return plan.fehlend.filter(({ klausurId }) => {
    const klausur = klausuren.find(({ id }) => id === klausurId);
    return !istNotfall(klausur) || themenStand(klausur, plan).some(({ thema, fehlt }) => thema.sicher && fehlt > 0);
  });
}
