# Firebase Setup – Echtzeit-Sync für die Hörsaal-Präsentation

Ohne Firebase-Konfiguration läuft Campus Commuters automatisch im **Lokal-Sync-Modus** (`localStorage` + `BroadcastChannel`).
Für die Live-Präsentation im Hörsaal:

1. **Firebase-Projekt anlegen:** https://console.firebase.google.com/ → Projekt hinzufügen.
2. **Anonyme Authentifizierung aktivieren:** Build → Authentication → Sign-in method → **Anonym** aktivieren.
3. **Realtime Database erstellen:** Build → Realtime Database → Standort `europe-west1` → Regeln aus `database.rules.json` übernehmen und veröffentlichen.
4. **Web-App registrieren:** Projekteinstellungen → Web-App `</>` → `firebaseConfig` in `js/config.js` eintragen.
5. **Zero-CDN lokale SDK-Dateien ablegen:**
   ```bash
   mkdir -p vendor/firebase
   curl -L https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js -o vendor/firebase/firebase-app.js
   curl -L https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js -o vendor/firebase/firebase-auth.js
   curl -L https://www.gstatic.com/firebasejs/10.14.1/firebase-database.js -o vendor/firebase/firebase-database.js
   ```
6. **Live testen:** Beamer unter `?mode=beamer&room=hsg-final-2026` öffnen, QR-Code mit dem Smartphone scannen und Beitritte in Echtzeit beobachten.
