// Kleine Hilfe zum Bauen von Seiten.
// Beispiel: h("button", { class: "knopf", onclick: tuWas }, "Speichern")
// Texte werden immer als Text eingesetzt, nie als HTML. Das ist sicher.

export function h(name, eigenschaften = {}, ...kinder) {
  const element = document.createElement(name);
  for (const [schluessel, wert] of Object.entries(eigenschaften)) {
    if (wert === false || wert === null || wert === undefined) continue;
    if (schluessel.startsWith("on")) element.addEventListener(schluessel.slice(2), wert);
    else if (schluessel === "checked") element.checked = wert;
    else element.setAttribute(schluessel, wert === true ? "" : wert);
  }
  element.append(...kinder.flat().filter((kind) => kind !== null && kind !== undefined && kind !== false));
  return element;
}

// Fragt nach, bevor etwas verloren geht. Öffnen mit .showModal()
export function loeschNachfrage(titel, text, loeschen, { nein = "Behalten", ja = "Löschen" } = {}) {
  const dialog = h("dialog", { class: "nachfrage", "aria-labelledby": "nachfrage-titel" },
    h("h2", { id: "nachfrage-titel" }, titel),
    h("p", {}, text),
    h("div", { class: "knoepfe" },
      h("button", { class: "knopf leise", type: "button", onclick: () => dialog.close() }, nein),
      h("button", { class: "knopf gefahr", type: "button", onclick: () => { dialog.close(); loeschen(); } }, ja)));
  return dialog;
}

export function leereSeite(titel, text, ...mehr) {
  return h("section", { class: "leer" }, h("h2", {}, titel), h("p", {}, text), ...mehr);
}
