import type { Finding, Location } from "./report.ts";

/** axe-Regeln in Alltagssprache: [was stört und wen, was zu tun ist]. Regeln ohne Eintrag zeigen den Text von axe. */
export const PLAIN: Record<string, [problem: string, fix: string]> = {
  "color-contrast": ["Der Text hebt sich zu wenig vom Hintergrund ab. Wer schlecht sieht oder in der Sonne steht, kann ihn kaum lesen.", "Den Text dunkler oder den Hintergrund heller machen (oder umgekehrt)."],
  "link-in-text-block": ["Links im Fließtext sind nur an der Farbe zu erkennen. Wer Farben schlecht unterscheidet, übersieht sie.", "Die Links unterstreichen."],
  "image-alt": ["Das Bild hat keine Beschreibung. Blinde Menschen, die sich die Seite vorlesen lassen, erfahren nicht, was es zeigt.", "Eine kurze Bildbeschreibung hinterlegen. Reine Schmuckbilder als Schmuck kennzeichnen."],
  "svg-img-alt": ["Die Grafik hat keine Beschreibung. Blinde Menschen, die sich die Seite vorlesen lassen, erfahren nicht, was sie zeigt.", "Eine kurze Beschreibung hinterlegen."],
  "role-img-alt": ["Die Grafik hat keine Beschreibung. Blinde Menschen, die sich die Seite vorlesen lassen, erfahren nicht, was sie zeigt.", "Eine kurze Beschreibung hinterlegen."],
  "input-image-alt": ["Der Bild-Knopf hat keine Beschreibung. Beim Vorlesen bleibt unklar, was er auslöst.", "Hinterlegen, was der Knopf tut, zum Beispiel „Suchen“."],
  "image-redundant-alt": ["Die Bildbeschreibung wiederholt den Text daneben. Beim Vorlesen hört man dasselbe zweimal.", "Die Bildbeschreibung leer lassen oder etwas Neues beschreiben."],
  "button-name": ["Der Knopf hat keinen Namen. Beim Vorlesen hört man nur „Schalter“ und weiß nicht, was er tut.", "Den Knopf beschriften oder einen unsichtbaren Namen hinterlegen, zum Beispiel „Menü öffnen“."],
  "aria-command-name": ["Das Bedienelement hat keinen Namen. Beim Vorlesen bleibt unklar, was es tut.", "Eine Beschriftung oder einen unsichtbaren Namen hinterlegen."],
  "link-name": ["Der Link hat keinen Text. Beim Vorlesen bleibt unklar, wohin er führt.", "Einen Linktext oder einen unsichtbaren Namen hinterlegen, der das Ziel nennt."],
  label: ["Das Eingabefeld hat keine Beschriftung. Beim Vorlesen bleibt unklar, was man eintragen soll.", "Das Feld beschriften und die Beschriftung fest mit dem Feld verbinden."],
  "label-title-only": ["Die Beschriftung des Feldes erscheint erst, wenn man mit der Maus darüberfährt.", "Eine Beschriftung danebensetzen, die immer sichtbar ist."],
  "select-name": ["Die Auswahlliste hat keine Beschriftung. Beim Vorlesen bleibt unklar, was man auswählen soll.", "Die Liste beschriften und die Beschriftung fest mit ihr verbinden."],
  "aria-input-field-name": ["Ein Bedienelement, zum Beispiel ein Auswahlfeld oder eine Bilderleiste, hat keinen Namen. Beim Vorlesen bleibt unklar, worum es geht.", "Eine Beschriftung oder einen unsichtbaren Namen hinterlegen."],
  "label-content-name-mismatch": ["Der sichtbare Text und der hinterlegte Name passen nicht zusammen. Wer die Seite per Sprache steuert, sagt das sichtbare Wort, und nichts passiert.", "Den sichtbaren Text wörtlich in den hinterlegten Namen aufnehmen."],
  "empty-heading": ["Hier steht eine Überschrift ohne Text. Beim Vorlesen wird sie angekündigt, aber es kommt nichts.", "Die leere Überschrift füllen oder entfernen."],
  "heading-order": ["Bei den Überschriften wird eine Ebene übersprungen. Wer sich beim Vorlesen daran orientiert, denkt, dass ein Abschnitt fehlt.", "Die Ebenen ohne Lücke vergeben: nach einer Hauptüberschrift folgt die zweite Ebene, dann die dritte."],
  "page-has-heading-one": ["Der Seite fehlt eine Hauptüberschrift. Beim Vorlesen ist nicht sofort klar, worum es geht.", "Eine Hauptüberschrift festlegen, die das Thema der Seite nennt."],
  "html-has-lang": ["Die Seite gibt nicht an, in welcher Sprache sie geschrieben ist. Vorleseprogramme sprechen den Text dann womöglich falsch aus.", "Die Sprache der Seite im Code angeben."],
  "html-lang-valid": ["Die Sprachangabe der Seite ist ungültig. Vorleseprogramme sprechen den Text dann womöglich falsch aus.", "Eine gültige Sprache angeben, zum Beispiel „de“."],
  "document-title": ["Die Seite hat keinen Titel. Im Browser-Tab und beim Vorlesen bleibt unklar, welche Seite offen ist.", "Einen kurzen Titel vergeben, der den Inhalt nennt."],
  "frame-title": ["Ein eingebetteter Inhalt, zum Beispiel ein Video oder eine Karte, hat keinen Namen. Beim Vorlesen bleibt unklar, was dort kommt.", "Dem eingebetteten Inhalt einen Titel geben."],
  "meta-viewport": ["Am Handy lässt sich die Seite nicht größer ziehen. Wer schlecht sieht, kann kleine Schrift nicht vergrößern.", "Die Zoom-Sperre entfernen."],
  "meta-viewport-large": ["Am Handy lässt sich die Seite nur begrenzt größer ziehen.", "Die Begrenzung beim Zoomen entfernen."],
  "target-size": ["Das Bedienelement ist sehr klein oder liegt zu dicht am nächsten. Man tippt leicht daneben.", "Das Element größer machen oder mehr Abstand lassen."],
  region: ["Dieser Inhalt gehört zu keinem benannten Seitenbereich wie Kopf, Hauptteil oder Fuß. Wer beim Vorlesen von Bereich zu Bereich springt, verpasst ihn.", "Den Inhalt im Code einem Seitenbereich zuordnen."],
  "landmark-one-main": ["Im Code ist nicht markiert, wo der Hauptinhalt beginnt. Wer sich die Seite vorlesen lässt, kann nicht direkt dorthin springen.", "Den Hauptinhalt als solchen kennzeichnen."],
  "landmark-unique": ["Mehrere Seitenbereiche heißen gleich. Beim Vorlesen sind sie nicht zu unterscheiden.", "Jedem Bereich einen eigenen Namen geben, zum Beispiel „Hauptmenü“ und „Fußmenü“."],
  "landmark-banner-is-top-level": ["Der Kopfbereich steckt im Code in einem anderen Bereich. Beim Vorlesen wirkt der Aufbau der Seite verwirrend.", "Den Kopfbereich im Code aus dem anderen Bereich herauslösen."],
  "landmark-no-duplicate-banner": ["Die Seite hat im Code mehr als einen Kopfbereich. Beim Vorlesen ist unklar, welcher der richtige ist.", "Nur einen Bereich als Kopf der Seite kennzeichnen."],
  bypass: ["Man kann Menü und Kopfbereich nicht überspringen. Wer mit der Tastatur bedient, muss sich jedes Mal hindurcharbeiten.", "Ganz oben einen Link „Zum Inhalt springen“ anbieten."],
  "skip-link": ["Der Link zum Überspringen des Menüs funktioniert nicht richtig oder wird nie sichtbar.", "Prüfen, ob der Link beim Bedienen mit der Tastatur erscheint und zum Inhalt springt."],
  list: ["Diese Aufzählung ist im Code nicht sauber aufgebaut. Beim Vorlesen stimmt womöglich die Zahl der Punkte nicht.", "In der Aufzählung nur Listenpunkte verwenden und alles andere hineinpacken oder herausnehmen."],
  listitem: ["Dieser Listenpunkt gehört im Code zu keiner Liste. Beim Vorlesen ist nicht erkennbar, dass es eine Aufzählung ist.", "Den Punkt in eine richtige Liste setzen."],
  dlitem: ["Dieser Eintrag aus Begriff und Erklärung gehört im Code zu keiner Liste. Beim Vorlesen geht der Zusammenhang verloren.", "Den Eintrag in eine passende Liste setzen."],
  "definition-list": ["Diese Liste aus Begriffen und Erklärungen ist im Code nicht sauber aufgebaut. Beim Vorlesen geht der Zusammenhang verloren.", "In der Liste nur Begriffe und ihre Erklärungen verwenden."],
  tabindex: ["Mit der Tastatur springt man hier in einer anderen Reihenfolge, als man es erwartet.", "Die erzwungene Reihenfolge entfernen, damit sie der sichtbaren Anordnung folgt."],
  "scrollable-region-focusable": ["Dieser Bereich lässt sich mit der Tastatur nicht scrollen. Ohne Maus kommt man nicht an den ganzen Inhalt.", "Den Bereich mit der Tastatur erreichbar machen."],
  "nested-interactive": ["Hier steckt ein Bedienelement in einem anderen, zum Beispiel ein Link in einem Knopf. Beim Vorlesen und mit der Tastatur ist das innere oft nicht erreichbar.", "Beide Bedienelemente voneinander trennen."],
  "aria-hidden-focus": ["Mit der Tastatur landet man auf etwas, das beim Vorlesen verschwiegen wird. Man weiß nicht, wo man ist.", "Das Element entweder vorlesen lassen oder auch für die Tastatur ausblenden."],
  "aria-allowed-attr": ["Eine Zusatzangabe für Vorleseprogramme passt nicht zu diesem Element. Sie wird ignoriert oder falsch vorgelesen.", "Die unpassende Angabe entfernen oder das richtige Element verwenden."],
  "aria-prohibited-attr": ["Eine Zusatzangabe für Vorleseprogramme ist an diesem Element nicht vorgesehen. Sie wird womöglich nicht vorgelesen.", "Die Angabe entfernen oder ein passendes Element verwenden."],
  "aria-allowed-role": ["Das Element gibt sich Vorleseprogrammen gegenüber als etwas aus, das nicht zu ihm passt.", "Die falsche Angabe entfernen oder das richtige Element verwenden."],
  "aria-required-children": ["Dieses Bedienelement ist für Vorleseprogramme unvollständig aufgebaut. Seine Einträge werden womöglich nicht richtig angesagt.", "Die Einträge im Code so kennzeichnen, wie es zu diesem Bedienelement gehört."],
  "aria-required-parent": ["Dieser Eintrag gehört für Vorleseprogramme zu keinem Menü oder keiner Liste. Er wird womöglich falsch angesagt.", "Den Eintrag im Code in das passende Bedienelement setzen."],
  "aria-required-attr": ["Vorleseprogrammen fehlt eine nötige Angabe, zum Beispiel ob etwas ausgewählt ist.", "Die fehlende Angabe ergänzen."],
  "aria-valid-attr": ["Eine Zusatzangabe für Vorleseprogramme gibt es so nicht, oft ist es ein Tippfehler.", "Die Angabe berichtigen oder entfernen."],
  "aria-valid-attr-value": ["Eine Zusatzangabe für Vorleseprogramme hat einen ungültigen Wert oder verweist auf etwas, das es nicht gibt.", "Den Wert oder den Verweis berichtigen."],
  "duplicate-id-aria": ["Zwei Elemente haben im Code dieselbe Kennung. Eine Beschriftung kann dadurch beim falschen Element landen.", "Jede Kennung nur einmal vergeben."],
  "video-caption": ["Für das Video wurden keine Untertitel gefunden. Gehörlose Menschen bekommen den Ton nicht mit.", "Prüfen, ob das Video Untertitel hat, und sie sonst ergänzen."],
};

const decimal = (value: string) => value.replace(".", ",");

/** KI-Hinweise sind schon einfach formuliert und bleiben, wie sie sind. */
export function plain(finding: Finding): { problem: string; fix: (location: Location) => string } {
  const entry = finding.source === "axe" ? PLAIN[finding.id.replace(/^axe-(fehler|pruefen)-/, "")] : undefined;
  if (!entry) return { problem: finding.problem, fix: (location) => location.fix };
  const [problem, fix] = entry;
  return {
    problem,
    fix: (location) => {
      const contrast = /Kontrast von ([\d.]+) \(.*Kontrastverhältnis von ([\d.]+):1/.exec(location.fix);
      return contrast ? `${fix} Gemessener Kontrast: ${decimal(contrast[1]!)}, nötig sind ${decimal(contrast[2]!)}.` : fix;
    },
  };
}
