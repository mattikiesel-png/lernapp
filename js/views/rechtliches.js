// Impressum und Datenschutz. Die Texte sind Vorlagen und keine Rechtsberatung.
// Name und Adresse stehen in ../kontakt.js

import { h } from "../dom.js";
import { KONTAKT } from "../kontakt.js";

const FEHLT = "Noch nicht ausgefüllt";

function anschrift() {
  const { name, strasse, ort, email } = KONTAKT;
  return [
    h("p", {}, name || FEHLT, h("br"), strasse || FEHLT, h("br"), ort || FEHLT),
    h("p", {}, "E-Mail: ", email ? h("a", { href: `mailto:${email}` }, email) : FEHLT),
  ];
}

const teil = (ueberschrift, ...inhalt) => h("section", { class: "helferteil" }, h("h2", {}, ueberschrift), ...inhalt);
const absatz = (text) => h("p", {}, text);
const punkte = (...texte) => h("ul", { class: "punkte" }, texte.map((text) => h("li", {}, text)));

export const impressum = {
  titel: "Impressum",
  leiste: "einstellungen",
  zeichne: () => [
    teil("Verantwortlich für diese App", ...anschrift()),
    teil("Über die App", absatz("Die Lernapp ist ein privates Projekt für Schüler. Sie ist kostenlos und zeigt keine Werbung.")),
    h("a", { class: "knopf leise", href: "#/datenschutz" }, "Datenschutz"),
  ],
};

export const datenschutz = {
  titel: "Datenschutz",
  leiste: "einstellungen",
  zeichne: () => [
    teil("Kurz gesagt",
      punkte(
        "Deine Klausuren, Karten und dein Fortschritt bleiben auf deinem Gerät.",
        "Es gibt kein Konto, keine Werbung, keine Cookies und keine Auswertung.",
        "Nur beim Laden der App erfährt der Anbieter GitHub deine IP-Adresse.")),
    teil("Verantwortlich", ...anschrift()),
    teil("Beim Öffnen der App",
      absatz("Die App liegt bei GitHub Pages. Beim Laden und beim Suchen nach einer neuen Fassung überträgt dein Browser technisch nötige Daten an GitHub, vor allem deine IP-Adresse. GitHub speichert sie nach eigenen Angaben aus Sicherheitsgründen. Wie lange, nennt GitHub nicht genau. Wir selbst bekommen diese Daten nicht zu sehen."),
      absatz("Anbieter: GitHub B.V., Prins Bernhardplein 200, 1097 JB Amsterdam, Niederlande, und GitHub, Inc., 88 Colin P. Kelly Jr. St., San Francisco, CA 94107, USA. Dabei können Daten in die USA gelangen. GitHub gibt an, nach dem Datenschutzrahmen zwischen EU und USA zertifiziert zu sein."),
      absatz("Rechtsgrundlage ist Art. 6 Abs. 1 Buchstabe f DSGVO. Unser berechtigtes Interesse ist, die App sicher und zuverlässig bereitzustellen."),
      h("p", {}, h("a", { href: "https://docs.github.com/de/site-policy/privacy-policies/github-general-privacy-statement", target: "_blank", rel: "noopener noreferrer" }, "Datenschutzerklärung von GitHub"))),
    teil("Auf deinem Gerät",
      absatz("Die App speichert im Browser, was du einträgst: Klausuren, Themen, Karten, Noten, Lernstand und Einstellungen. Dazu kommen die Dateien der App, damit sie ohne Internet läuft. Ohne diesen Speicher funktioniert die App nicht, darum ist keine Einwilligung nötig (§ 25 Abs. 2 Nr. 2 TDDDG)."),
      absatz("Wir können diese Daten nicht sehen. Du löschst sie in den Einstellungen mit „Alles löschen“. Speichere vorher eine Sicherung, wenn du sie behalten willst.")),
    teil("Wenn du selbst etwas weitergibst",
      absatz("Sicherungen und geteilte Klausuren entstehen auf deinem Gerät. Du entscheidest, wem du sie schickst. In einer Sicherung stehen auch dein Lernstand und deine Noten, in einer geteilten Klausur nicht."),
      absatz("Der Lernhelfer kann einen Text für eine KI zum Kopieren vorbereiten. Die App verschickt ihn nicht. Fügst du ihn bei einem anderen Anbieter ein, gelten dessen Regeln. Schreib dort nichts Privates.")),
    teil("Deine Rechte",
      absatz("Du hast nach der DSGVO das Recht auf Auskunft, Berichtigung, Löschung, Einschränkung der Verarbeitung und Datenübertragbarkeit. Du kannst der Verarbeitung aus Gründen deiner besonderen Situation widersprechen. Schreib dafür an die E-Mail-Adresse oben. Wenn du eine E-Mail schickst, nutzen wir deine Angaben nur, um dir zu antworten."),
      absatz("Du kannst dich auch bei einer Datenschutzbehörde beschweren, zum Beispiel in deinem Bundesland.")),
    h("p", { class: "klein" }, "Stand: Dezember 2026"),
    h("a", { class: "knopf leise", href: "#/impressum" }, "Impressum"),
  ],
};
