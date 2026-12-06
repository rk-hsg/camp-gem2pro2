/**
 * Campus Commuters – Zentrale Konfiguration & Domänen-Konstanten
 * HSG-Kurs 9,012 Community Management (Prof. Dr. Vera Lenz-Kesekamp, HS26)
 * Gruppe 8: Nina Behrendt, Xenia Getsios, Armina Haric, Riccardo Kühne
 */

export const APP_CONFIG = Object.freeze({
  appName: 'Campus Commuters',
  claim: 'Aus Pendelzeit wird gemeinsame Zeit.',
  institution: 'Universität St. Gallen (HSG)',
  courseCode: '9,012 Community Management · HS26',
  team: ['Nina Behrendt', 'Xenia Getsios', 'Armina Haric', 'Riccardo Kühne'],
  version: '1.0.0-hs26',
  defaultRoomId: 'hsg-hs26-live',
  storagePrefix: 'campus_commuters_v1_',
  broadcastChannelName: 'campus_commuters_sync_v1',
  criticalMassTarget: 30, // Ziel-Teilnehmende pro Pilotstrecke für selbsttragende Frequenz
  colors: {
    primary: '#0f5c32',
    secondary: '#e3d9c6',
    accent: '#7ba7b3',
    surface: '#f6f3ec',
    ink: '#17241d'
  },
  // Zero-CDN: Lokale Pfade für Firebase Modular ESM SDK (in vendor/firebase/)
  vendorPaths: {
    firebaseApp: '../vendor/firebase/firebase-app.js',
    firebaseAuth: '../vendor/firebase/firebase-auth.js',
    firebaseDatabase: '../vendor/firebase/firebase-database.js'
  }
});

/**
 * Firebase Realtime Database Konfiguration.
 * Bleiben apiKey oder databaseURL leer, aktiviert store.js automatisch den
 * lokalen Fallback (localStorage + BroadcastChannel) ohne Fehlermeldung.
 */
export const FIREBASE_CONFIG = {
  apiKey: "AIzaSyD_HpWa5bO3c8NN3V1lhdG7PsDtZjDACD8",
  authDomain: "camp-gem2pro2.firebaseapp.com",
  projectId: "camp-gem2pro2",
  storageBucket: "camp-gem2pro2.firebasestorage.app",
  messagingSenderId: "424253846973",
  appId: "1:424253846973:web:7d33a57cfaaed8a95c8ed4"
};

/**
 * Unterstützte Pendelstrecken (Pilotstrecke: Zürich HB ↔ St. Gallen)
 */
export const ROUTES = Object.freeze([
  {
    id: 'zh-sg',
    name: 'Zürich HB ↔ St. Gallen',
    shortName: 'Zürich – St. Gallen',
    isPilot: true,
    durationMin: 65,
    primaryLine: 'IC 1 / IC 5',
    defaultWagon: 'Wagen 7, Oberdeck',
    stops: [
      { id: 'zh', name: 'Zürich HB', lat: 47.3779, lng: 8.5402, minOffset: 0 },
      { id: 'zh-flughafen', name: 'Zürich Flughafen', lat: 47.4504, lng: 8.5625, minOffset: 10 },
      { id: 'winterthur', name: 'Winterthur', lat: 47.5003, lng: 8.7238, minOffset: 24 },
      { id: 'wil', name: 'Wil SG', lat: 47.4624, lng: 9.0410, minOffset: 42 },
      { id: 'gossau', name: 'Gossau SG', lat: 47.4126, lng: 9.2586, minOffset: 56 },
      { id: 'sg', name: 'St. Gallen', lat: 47.4232, lng: 9.3699, minOffset: 65 }
    ]
  },
  {
    id: 'rj-sg',
    name: 'Rapperswil ↔ St. Gallen',
    shortName: 'Rapperswil – St. Gallen',
    isPilot: false,
    durationMin: 56,
    primaryLine: 'VAE (Voralpen-Express)',
    defaultWagon: 'Wagen 3, Bistrobereich',
    stops: [
      { id: 'rapperswil', name: 'Rapperswil', lat: 47.2255, lng: 8.8165, minOffset: 0 },
      { id: 'uznach', name: 'Uznach', lat: 47.2236, lng: 8.9818, minOffset: 14 },
      { id: 'wattwil', name: 'Wattwil', lat: 47.3005, lng: 9.0886, minOffset: 29 },
      { id: 'herisau', name: 'Herisau', lat: 47.3895, lng: 9.2747, minOffset: 48 },
      { id: 'sg', name: 'St. Gallen', lat: 47.4232, lng: 9.3699, minOffset: 56 }
    ]
  },
  {
    id: 'chur-sg',
    name: 'Chur / Sargans ↔ St. Gallen',
    shortName: 'Rheintal – St. Gallen',
    isPilot: false,
    durationMin: 74,
    primaryLine: 'IR 13',
    defaultWagon: 'Wagen 5, Ruhezone',
    stops: [
      { id: 'chur', name: 'Chur', lat: 46.8531, lng: 9.5289, minOffset: 0 },
      { id: 'sargans', name: 'Sargans', lat: 47.0445, lng: 9.4453, minOffset: 20 },
      { id: 'buchs', name: 'Buchs SG', lat: 47.1684, lng: 9.4785, minOffset: 33 },
      { id: 'st-margrethen', name: 'St. Margrethen', lat: 47.4534, lng: 9.6383, minOffset: 53 },
      { id: 'rorschach', name: 'Rorschach', lat: 47.4786, lng: 9.5037, minOffset: 62 },
      { id: 'sg', name: 'St. Gallen', lat: 47.4232, lng: 9.3699, minOffset: 74 }
    ]
  },
  {
    id: 'kn-sg',
    name: 'Konstanz / Romanshorn ↔ St. Gallen',
    shortName: 'Bodensee – St. Gallen',
    isPilot: false,
    durationMin: 44,
    primaryLine: 'RE / S1',
    defaultWagon: 'Wagen 2, Oberdeck',
    stops: [
      { id: 'konstanz', name: 'Konstanz', lat: 47.6592, lng: 9.1778, minOffset: 0 },
      { id: 'kreuzlingen', name: 'Kreuzlingen', lat: 47.6499, lng: 9.1753, minOffset: 5 },
      { id: 'romanshorn', name: 'Romanshorn', lat: 47.5656, lng: 9.3792, minOffset: 22 },
      { id: 'sg', name: 'St. Gallen', lat: 47.4232, lng: 9.3699, minOffset: 44 }
    ]
  }
]);

/**
 * Standard-Zugverbindungen für sofortige Demo- & Offline-Fähigkeit
 */
export const DEFAULT_TRAINS = Object.freeze([
  {
    id: 'ic1-0707-zh-sg',
    routeId: 'zh-sg',
    line: 'IC 1',
    direction: 'Hinfahrt',
    from: 'Zürich HB',
    to: 'St. Gallen',
    departure: '07:07',
    arrival: '08:12',
    durationMin: 65,
    defaultWagon: 'Wagen 7, Oberdeck',
    isRitualTrain: true,
    platform: 'Gleis 33'
  },
  {
    id: 'ic5-0907-zh-sg',
    routeId: 'zh-sg',
    line: 'IC 1',
    direction: 'Hinfahrt',
    from: 'Zürich HB',
    to: 'St. Gallen',
    departure: '09:07',
    arrival: '10:12',
    durationMin: 65,
    defaultWagon: 'Wagen 6, Oberdeck',
    isRitualTrain: false,
    platform: 'Gleis 33'
  },
  {
    id: 'ic1-1653-sg-zh',
    routeId: 'zh-sg',
    line: 'IC 1',
    direction: 'Rückfahrt',
    from: 'St. Gallen',
    to: 'Zürich HB',
    departure: '16:53',
    arrival: '17:58',
    durationMin: 65,
    defaultWagon: 'Wagen 7, Oberdeck',
    isRitualTrain: false,
    platform: 'Gleis 3'
  },
  {
    id: 'ic1-1738-sg-zh',
    routeId: 'zh-sg',
    line: 'IC 5',
    direction: 'Rückfahrt',
    from: 'St. Gallen',
    to: 'Zürich HB',
    departure: '17:38',
    arrival: '18:45',
    durationMin: 67,
    defaultWagon: 'Wagen 4, Oberdeck',
    isRitualTrain: false,
    platform: 'Gleis 3'
  },
  {
    id: 'vae-0726-rj-sg',
    routeId: 'rj-sg',
    line: 'VAE',
    direction: 'Hinfahrt',
    from: 'Rapperswil',
    to: 'St. Gallen',
    departure: '07:26',
    arrival: '08:22',
    durationMin: 56,
    defaultWagon: 'Wagen 3, Bistrobereich',
    isRitualTrain: false,
    platform: 'Gleis 2'
  },
  {
    id: 'ir13-0709-chur-sg',
    routeId: 'chur-sg',
    line: 'IR 13',
    direction: 'Hinfahrt',
    from: 'Chur',
    to: 'St. Gallen',
    departure: '07:09',
    arrival: '08:23',
    durationMin: 74,
    defaultWagon: 'Wagen 5, Ruhezone',
    isRitualTrain: false,
    platform: 'Gleis 9'
  },
  {
    id: 're-0734-kn-sg',
    routeId: 'kn-sg',
    line: 'RE',
    direction: 'Hinfahrt',
    from: 'Konstanz',
    to: 'St. Gallen',
    departure: '07:34',
    arrival: '08:18',
    durationMin: 44,
    defaultWagon: 'Wagen 2, Oberdeck',
    isRitualTrain: false,
    platform: 'Gleis 1'
  }
]);

/**
 * Die drei Absichten im Zug (gemäss BKI-Matrix & Mockup Gruppe 8)
 */
export const INTENTS = Object.freeze({
  lernen: {
    id: 'lernen',
    label: 'Lernen',
    shortLabel: 'Lernen',
    description: 'Ruhig, mit Unterlagen, gern zu zweit oder im Lernzug',
    defaultVisible: true,
    color: '#0f5c32',
    badgeClass: 'intent-lernen'
  },
  reden: {
    id: 'reden',
    label: 'Reden',
    shortLabel: 'Reden',
    description: 'Leute kennenlernen, Kaffee trinken, lockerer Austausch',
    defaultVisible: true,
    color: '#7ba7b3',
    badgeClass: 'intent-reden'
  },
  mitfahren: {
    id: 'mitfahren',
    label: 'Nur mitfahren',
    shortLabel: 'Nur mitfahren',
    description: 'Ich bin da, aber für mich – anonym gezählt, nicht sichtbar',
    defaultVisible: false,
    color: '#8f8470',
    badgeClass: 'intent-mitfahren'
  }
});

/**
 * Rollen & Membership Life Cycle (Nielsen 2006; Hinchcliffe / VL02; Preece 2000)
 */
export const ROLES = Object.freeze({
  host: {
    id: 'host',
    label: 'Streckenhost',
    tier: 'creator',
    lifecycle: 'Veteran (Leader)',
    description: 'Legt Lernzüge an, begrüsst Neue, moderiert empowernd (Ziegele & Heinbach 2021).',
    permissions: ['create_ritual', 'moderate', 'pin_info', 'resolve_reports']
  },
  regular: {
    id: 'regular',
    label: 'Mitpendelnde:r',
    tier: 'contributor',
    lifecycle: 'Insider (Regular)',
    description: 'Checkt regelmässig ein, teilt Wagen- & Sitzplatztipps, beantwortet Fragen.',
    permissions: ['checkin', 'post', 'rsvp', 'connect']
  },
  novice: {
    id: 'novice',
    label: 'Neu auf der Strecke',
    tier: 'contributor',
    lifecycle: 'Inbound (Novice)',
    description: 'Erste Fahrten in der Community – profitiert von Begrüssung & KI-Brücke.',
    permissions: ['checkin', 'post', 'rsvp', 'connect']
  },
  lurker: {
    id: 'lurker',
    label: 'Beobachter:in',
    tier: 'lurker',
    lifecycle: 'Peripheral (Visitor)',
    description: 'Strecke hinterlegt, liest mit oder fährt anonym mit («Nur mitfahren»).',
    permissions: ['checkin_anonymous', 'read', 'follow_host']
  }
});

/**
 * Governance-Bausteine (VL02 S. 24 & Pitchfolien S. 7)
 */
export const GOVERNANCE_RULES = Object.freeze([
  {
    id: 'netiquette',
    title: 'Netiquette',
    summary: 'Respektvoller Umgang im Chat und im Zug. «Nur mitfahren» und Kopfhörer werden jederzeit respektiert – kein Ansprechdruck.'
  },
  {
    id: 'privacy',
    title: 'Datenschutz & Privacy by Design',
    summary: 'Zugang nur für HSG-Studierende (verifiziertes Kürzel im Prototyp). Kein Live-GPS-Standort – nur freiwillige Zug- & Wagenangabe.'
  },
  {
    id: 'copyright',
    title: 'Urheberrecht',
    summary: 'Nur eigene Zusammenfassungen und freigegebene Lernnotizen teilen; keine urheberrechtlich geschützten Skripte hochladen.'
  },
  {
    id: 'reporting',
    title: 'Meldung & Einspruch',
    summary: 'Probleme direkt an Streckenhosts melden. Eingriffe werden transparent begründet (Jhaver et al. 2019).'
  }
]);

/**
 * Empowerment-Moderationsstile (Ziegele & Heinbach, 2021; VL02 S. 32–33)
 */
export const MODERATION_STYLES = Object.freeze({
  cognitive: {
    id: 'cognitive',
    label: 'Strukturgeber (Kognitiv)',
    template: 'Danke für eure Beiträge! Um beim Thema der Strecke zu bleiben: Wer möchte sich für den 07:07er in Wagen 7 konkret anschliessen?'
  },
  affective: {
    id: 'affective',
    label: 'Vorbild (Affektiv)',
    template: 'Grossartig, wie hilfsbereit ihr hier Tipps zu freien Plätzen und Lernunterlagen teilt – genau das macht unsere Pendelgruppe aus!'
  },
  social_integrative: {
    id: 'social_integrative',
    label: 'Offenes Ohr (Sozial-integrativ)',
    template: 'Willkommen auf der Strecke! Schön, dass du fragst – hier darf jede:r im eigenen Tempo einsteigen. Wer fährt morgen ab Winterthur mit?'
  },
  counterspeech: {
    id: 'counterspeech',
    label: 'Regelhinweis (Counterspeech)',
    template: 'Kurzer Hinweis auf unsere Netiquette: Wir kritisieren Ideen, nie Personen. Jede:r entscheidet selbst, ob gelernt, geredet oder in Ruhe mitgefahren wird.'
  }
});

/**
 * KI-Brücken-Policy (Kai Jansen Gastvortrag 13.11.2026 & Art. 50 EU KI-VO)
 */
export const AI_BRIDGE_POLICY = Object.freeze({
  botId: 'ai-bridge-bot',
  botName: 'Strecken-Brücke (KI)',
  role: 'bridge',
  article50Disclosure: 'KI-Hinweis (Art. 50 KI-VO): Automatische Vermittlungshilfe – verknüpft Mitglieder und zieht sich danach aus dem Gespräch zurück.',
  systemPromptSummary: [
    'Ziel: Mitglieder sollen miteinander ins Gespräch kommen.',
    'Beantworte Fach- oder Streckenfragen nie selbst. Hole ein passendes Mitglied dazu.',
    'Du bist eine KI und sagst das transparent (Art. 50 KI-VO).',
    'Benenne bei Konflikten die Regel, nicht die Person.',
    'Halte dich nach dem Brückenschlag aus dem Gespräch heraus.'
  ]
});

export const HSG_PROGRAMS = Object.freeze([
  'BWL (Bachelor)',
  'VWL (Bachelor)',
  'BIA (International Affairs)',
  'BLE (Law & Economics)',
  'BCS (Computer Science)',
  'MBI / MACFin / MUG (Master)',
  'SIM / MBF / Marketing (Master)',
  'Assessmentjahr'
]);

export const WEEKDAYS = Object.freeze(['Mo', 'Di', 'Mi', 'Do', 'Fr']);
