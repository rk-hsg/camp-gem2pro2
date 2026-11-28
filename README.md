# Campus Commuters – «Aus Pendelzeit wird gemeinsame Zeit.»

Vollständiger, sofort lauffähiger **Mobile-First PWA-Prototyp + Live-Beamer-Präsentationsmodus** für den HSG-Kurs **9,012 Community Management** (Prof. Dr. Vera Lenz-Kesekamp, HS26 – Gruppe 8: Nina Behrendt, Xenia Getsios, Armina Haric, Riccardo Kühne).

- **Kein Build-Step:** Reines HTML5, CSS3 und Vanilla ES-Modules JavaScript – direkt lauffähig auf GitHub Pages.
- **Zero-CDN-Prinzip:** Alle Drittbibliotheken (Leaflet, Firebase Modular SDK, QR-Code-Generator, Inter-Font) liegen lokal in `vendor/`.
- **Dual-Backend:** Echtzeit-Synchronisation via **Firebase Realtime Database** (`signInAnonymously`, ohne Passwort) mit automatischem **Offline-/Local-Fallback** (`localStorage` + `BroadcastChannel`), sobald `js/config.js` keine Firebase-Keys enthält.
- **Privacy by Design:** Keine Speicherung von Live-GPS-Koordinaten, anonymes Mitfahren («Nur mitfahren» nur als Zähler sichtbar), 1-Klick-Datenexport & -löschung nach revDSG.
- **KI als Brücke (Art. 50 KI-VO):** Kennzeichnungspflichtige KI-Vermittlungshilfe, die Fragen nie selbst beantwortet, sondern passende Mitglieder derselben Strecke verknüpft und sich danach zurückzieht.

## Lokal starten & testen

```bash
python3 -m http.server 8080
```

- **Mobile-App:** `http://localhost:8080/#/join`
- **Beamer-Präsentationsmodus:** `http://localhost:8080/#/beamer`

## Beamer-Shortcuts

- **D:** Demo-Pendler-Welle injizieren
- **S:** Zeitraffer-Szenario ×20 starten/pausieren (IC 1 07:07 → 08:12)
- **Z:** Pilotstrecke Zürich HB ↔ St. Gallen fokussieren
- **C:** Ostschweiz-Übersicht anzeigen
- **F:** Vollbild umschalten
- **ESC:** Beamer-Overlay schliessen

Für den Live-Echtzeit-Sync über mehrere Smartphones im Hörsaal siehe `FIREBASE_SETUP.md`.
