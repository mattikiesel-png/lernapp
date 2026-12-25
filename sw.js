// Macht die App ohne Internet nutzbar: Beim ersten Besuch werden alle Dateien gespeichert.
//
// WICHTIG: Nach jeder Änderung an der App muss VERSION neu sein, sonst sehen Nutzer die alte Fassung.
// Der Test "Offline: Version passt zu den Dateien" nennt den richtigen Wert.
const VERSION = "e86f6a5158";
const DATEIEN = [
  "./", "css/style.css", "manifest.webmanifest",
  "icons/icon.svg", "icons/icon-180.png", "icons/icon-192.png", "icons/icon-512.png",
  "js/backup.js", "js/cards.js", "js/datum.js", "js/dom.js", "js/exams.js", "js/files.js", "js/helper.js", "js/install.js",
  "js/ki.js", "js/kontakt.js", "js/main.js", "js/planner.js", "js/progress.js", "js/review.js", "js/share.js", "js/store.js",
  "js/views/einstellungen.js", "js/views/fortschritt.js", "js/views/helfer.js", "js/views/heute.js",
  "js/views/karten-formular.js", "js/views/karten.js", "js/views/ki.js", "js/views/klausur-formular.js",
  "js/views/klausuren.js", "js/views/lernen.js", "js/views/notfall.js", "js/views/plan.js", "js/views/quiz.js", "js/views/rechtliches.js", "js/views/rueckblick.js", "js/views/teilen.js",
  "js/views/willkommen.js",
];

const VORNE = "lernapp-";
const LAGER = VORNE + VERSION;
// Beim Entwickeln auf dem Mac soll immer die neueste Fassung erscheinen.
const ENTWICKLUNG = self.location.hostname === "localhost";

self.addEventListener("install", (ereignis) => {
  ereignis.waitUntil((async () => {
    const lager = await caches.open(LAGER);
    // "reload" holt alles frisch. Fehlt eine Datei, bleibt die alte Fassung aktiv.
    await lager.addAll(DATEIEN.map((datei) => new Request(datei, { cache: "reload" })));
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", (ereignis) => {
  ereignis.waitUntil((async () => {
    for (const name of await caches.keys()) {
      if (name.startsWith(VORNE) && name !== LAGER) await caches.delete(name);
    }
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", (ereignis) => {
  const { request } = ereignis;
  // Nur eigene Dateien. Fragen an die KI gehen hier nie durch den Speicher.
  if (request.method !== "GET" || !request.url.startsWith(self.registration.scope)) return;
  ereignis.respondWith((async () => {
    const lager = await caches.open(LAGER);
    const gespeichert = () => lager.match(request.mode === "navigate" ? "./" : request, { ignoreSearch: true });
    if (ENTWICKLUNG) {
      try {
        return await fetch(request);
      } catch {
        return await gespeichert() ?? Response.error();
      }
    }
    return await gespeichert() ?? fetch(request);
  })());
});
