/**
 * Campus Commuters – Dual-Backend Store (Vanilla ES Module)
 *
 * 1. Primär: Firebase Realtime Database mit anonymer Authentifizierung (signInAnonymously).
 *    Lädt lokal aus vendor/firebase/ und fällt bei unpatched Sub-Imports oder fehlenden
 *    vendor-Dateien automatisch auf die konsistenten offiziellen gstatic-ESM-Module zurück.
 * 2. Fallback: localStorage + BroadcastChannel, falls FIREBASE_CONFIG leer ist.
 */

import {
  AI_BRIDGE_POLICY,
  APP_CONFIG,
  DEFAULT_TRAINS,
  FIREBASE_CONFIG,
  INTENTS,
  MODERATION_STYLES,
  ROUTES
} from './config.js';
import {
  checkNetiquetteTone,
  computeEngagementTier,
  computeLifecycleStage,
  deepClone,
  getQueryParams,
  pairId,
  safeJsonParse,
  sanitizeRoomId,
  sanitizeText,
  uid
} from './util.js';

const USER_LOCAL_KEY = `${APP_CONFIG.storagePrefix}session_user`;
const NUDGE_LOCAL_KEY = `${APP_CONFIG.storagePrefix}nudge_prefs`;

const GSTATIC_FIREBASE_URLS = Object.freeze({
  firebaseApp: 'https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js',
  firebaseAuth: 'https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js',
  firebaseDatabase: 'https://www.gstatic.com/firebasejs/10.14.1/firebase-database.js'
});

export function createSeedRoomState(roomId) {
  const now = Date.now();
  const min = 60 * 1000;

  const users = {
    'seed_mara': {
      uid: 'seed_mara',
      displayName: 'Mara K.',
      studyProgram: 'MBI / MACFin / MUG (Master)',
      semester: 7,
      routeId: 'zh-sg',
      boardingStation: 'Zürich HB',
      commuteDays: ['Mo', 'Di', 'Do'],
      outboundTime: '07:07',
      returnTime: '16:53',
      intent: 'lernen',
      topic: 'Corporate Finance',
      role: 'host',
      visibleInTrain: true,
      hsgVerified: true,
      governanceAccepted: true,
      isSeed: true,
      joinedAt: now - 14 * 24 * 60 * min,
      lastActiveAt: now - 2 * min,
      systemProfile: {
        sharedRides: 14,
        messagesSent: 18,
        m2mReplies: 12,
        ritualsJoined: 6,
        streakWeeks: 4
      }
    },
    'seed_jonas': {
      uid: 'seed_jonas',
      displayName: 'Jonas S.',
      studyProgram: 'BWL (Bachelor)',
      semester: 5,
      routeId: 'zh-sg',
      boardingStation: 'Winterthur',
      commuteDays: ['Di', 'Mi', 'Do'],
      outboundTime: '07:07',
      returnTime: '16:53',
      intent: 'lernen',
      topic: 'Statistik',
      role: 'regular',
      visibleInTrain: true,
      hsgVerified: true,
      governanceAccepted: true,
      isSeed: true,
      joinedAt: now - 9 * 24 * 60 * min,
      lastActiveAt: now - 6 * min,
      systemProfile: {
        sharedRides: 6,
        messagesSent: 7,
        m2mReplies: 5,
        ritualsJoined: 3,
        streakWeeks: 2
      }
    },
    'seed_amira': {
      uid: 'seed_amira',
      displayName: 'Amira H.',
      studyProgram: 'BIA (International Affairs)',
      semester: 3,
      routeId: 'zh-sg',
      boardingStation: 'Zürich HB',
      commuteDays: ['Mo', 'Di', 'Fr'],
      outboundTime: '07:07',
      returnTime: '17:38',
      intent: 'reden',
      topic: 'Kaffee & Austausch 3. Sem.',
      role: 'regular',
      visibleInTrain: true,
      hsgVerified: true,
      governanceAccepted: true,
      isSeed: true,
      joinedAt: now - 5 * 24 * 60 * min,
      lastActiveAt: now - 10 * min,
      systemProfile: {
        sharedRides: 4,
        messagesSent: 5,
        m2mReplies: 4,
        ritualsJoined: 2,
        streakWeeks: 2
      }
    },
    'seed_lea': {
      uid: 'seed_lea',
      displayName: 'Lea B.',
      studyProgram: 'BWL (Bachelor)',
      semester: 3,
      routeId: 'zh-sg',
      boardingStation: 'Zürich HB',
      commuteDays: ['Di', 'Mi', 'Do'],
      outboundTime: '07:07',
      returnTime: '16:53',
      intent: 'mitfahren',
      topic: 'Community Management',
      role: 'lurker',
      visibleInTrain: false,
      hsgVerified: true,
      governanceAccepted: true,
      isSeed: true,
      joinedAt: now - 2 * 24 * 60 * min,
      lastActiveAt: now - 15 * min,
      systemProfile: {
        sharedRides: 1,
        messagesSent: 0,
        m2mReplies: 0,
        ritualsJoined: 1,
        streakWeeks: 1
      }
    },
    'seed_noah': {
      uid: 'seed_noah',
      displayName: 'Noah T.',
      studyProgram: 'BCS (Computer Science)',
      semester: 3,
      routeId: 'rj-sg',
      boardingStation: 'Rapperswil',
      commuteDays: ['Di', 'Do'],
      outboundTime: '07:26',
      returnTime: '17:04',
      intent: 'lernen',
      topic: 'Algorithmen & Datenstrukturen',
      role: 'host',
      visibleInTrain: true,
      hsgVerified: true,
      governanceAccepted: true,
      isSeed: true,
      joinedAt: now - 10 * 24 * 60 * min,
      lastActiveAt: now - 25 * min,
      systemProfile: {
        sharedRides: 9,
        messagesSent: 11,
        m2mReplies: 8,
        ritualsJoined: 4,
        streakWeeks: 3
      }
    }
  };

  const checkins = {
    'ic1-0707-zh-sg': {
      'seed_mara': {
        uid: 'seed_mara',
        trainId: 'ic1-0707-zh-sg',
        routeId: 'zh-sg',
        intent: 'lernen',
        wagon: 'Wagen 7, Oberdeck',
        topic: 'Corporate Finance',
        boardingStation: 'Zürich HB',
        visible: true,
        isSeed: true,
        updatedAt: now - 18 * min
      },
      'seed_jonas': {
        uid: 'seed_jonas',
        trainId: 'ic1-0707-zh-sg',
        routeId: 'zh-sg',
        intent: 'lernen',
        wagon: 'Wagen 7, Oberdeck',
        topic: 'Statistik',
        boardingStation: 'Winterthur',
        visible: true,
        isSeed: true,
        updatedAt: now - 14 * min
      },
      'seed_amira': {
        uid: 'seed_amira',
        trainId: 'ic1-0707-zh-sg',
        routeId: 'zh-sg',
        intent: 'reden',
        wagon: 'Wagen 7, Oberdeck',
        topic: '3. Semester Austausch',
        boardingStation: 'Zürich HB',
        visible: true,
        isSeed: true,
        updatedAt: now - 11 * min
      },
      'seed_lea': {
        uid: 'seed_lea',
        trainId: 'ic1-0707-zh-sg',
        routeId: 'zh-sg',
        intent: 'mitfahren',
        wagon: 'Wagen 7, Oberdeck',
        topic: '',
        boardingStation: 'Zürich HB',
        visible: false,
        isSeed: true,
        updatedAt: now - 9 * min
      }
    },
    'vae-0726-rj-sg': {
      'seed_noah': {
        uid: 'seed_noah',
        trainId: 'vae-0726-rj-sg',
        routeId: 'rj-sg',
        intent: 'lernen',
        wagon: 'Wagen 3, Bistrobereich',
        topic: 'Algorithmen',
        boardingStation: 'Rapperswil',
        visible: true,
        isSeed: true,
        updatedAt: now - 22 * min
      }
    }
  };

  const rituals = {
    'ritual_zh_sg_lernzug': {
      id: 'ritual_zh_sg_lernzug',
      routeId: 'zh-sg',
      trainId: 'ic1-0707-zh-sg',
      title: 'Fester Lernzug · Dienstag 07:07',
      schedule: 'Jeden Dienstag · 07:07 ab Zürich HB',
      wagon: 'Wagen 7, Oberdeck',
      hostUid: 'seed_mara',
      hostName: 'Mara K.',
      description: 'Ruhig lernen, 10 Min. Kaffeepause in Wil. Einsteigen in Zürich HB oder Winterthur – Kopfhörer völlig okay.',
      participants: {
        seed_mara: now - 7 * 24 * 60 * min,
        seed_jonas: now - 5 * 24 * 60 * min,
        seed_amira: now - 3 * 24 * 60 * min,
        seed_lea: now - 1 * 24 * 60 * min
      }
    },
    'ritual_rj_sg_vae': {
      id: 'ritual_rj_sg_vae',
      routeId: 'rj-sg',
      trainId: 'vae-0726-rj-sg',
      title: 'Voralpen-Lernrunde · Donnerstag 07:26',
      schedule: 'Jeden Donnerstag · 07:26 ab Rapperswil',
      wagon: 'Wagen 3, Bistrobereich',
      hostUid: 'seed_noah',
      hostName: 'Noah T.',
      description: 'Gemeinsam Aufgaben lösen bis St. Gallen. Einstieg in Rapperswil, Uznach oder Wattwil.',
      participants: {
        seed_noah: now - 4 * 24 * 60 * min
      }
    }
  };

  const events = {
    'event_sg_stammtisch': {
      id: 'event_sg_stammtisch',
      routeId: 'zh-sg',
      title: 'Pendler-Stammtisch vor dem 17:38er',
      dateLabel: 'Do, 11. Dez · 17:15',
      location: 'Bahnhof St. Gallen, Treffpunkt Gleis 3 (Kaffee-Stand)',
      hostUid: 'seed_mara',
      hostName: 'Mara K.',
      description: 'Kurzer Kaffee vor der Rückfahrt. Offen für alle auf der Strecke – ausdrücklich auch wer sonst «nur mitfährt».',
      rsvps: {
        seed_mara: 'going',
        seed_jonas: 'going',
        seed_amira: 'going',
        seed_lea: 'maybe'
      }
    }
  };

  const messages = {
    'msg_seed_1': {
      id: 'msg_seed_1',
      channelId: 'route:zh-sg',
      routeId: 'zh-sg',
      category: 'ritual',
      authorId: 'seed_mara',
      authorName: 'Mara K.',
      authorRole: 'host',
      text: 'Morgen Lernzug wie immer im 07:07er, Wagen 7 Oberdeck! Wir haben am Vierertisch noch zwei Plätze frei. Wer kommt in Winterthur dazu?',
      createdAt: now - 48 * min,
      isAi: false,
      aiDisclosure: '',
      replyToId: null,
      moderationTag: 'cognitive',
      hidden: false,
      reactions: { '👍': { seed_jonas: true, seed_amira: true }, '📚': { seed_jonas: true } }
    },
    'msg_seed_2': {
      id: 'msg_seed_2',
      channelId: 'route:zh-sg',
      routeId: 'zh-sg',
      category: 'chat',
      authorId: 'seed_jonas',
      authorName: 'Jonas S.',
      authorRole: 'regular',
      text: 'Bin ab Winterthur (07:31) dabei! Bringe meine Statistik-Übungsblätter mit.',
      createdAt: now - 35 * min,
      isAi: false,
      aiDisclosure: '',
      replyToId: 'msg_seed_1',
      moderationTag: null,
      hidden: false,
      reactions: { '🙌': { seed_mara: true } }
    },
    'msg_seed_3': {
      id: 'msg_seed_3',
      channelId: 'route:zh-sg',
      routeId: 'zh-sg',
      category: 'question',
      authorId: 'seed_amira',
      authorName: 'Amira H.',
      authorRole: 'regular',
      text: 'Sitzt heute jemand im 07:07er, der Lust auf einen kurzen Kaffee-Talk zum 3. Semester BIA hat?',
      createdAt: now - 22 * min,
      isAi: false,
      aiDisclosure: '',
      replyToId: null,
      moderationTag: null,
      hidden: false,
      reactions: {}
    },
    'msg_seed_4': {
      id: 'msg_seed_4',
      channelId: 'route:zh-sg',
      routeId: 'zh-sg',
      category: 'bridge',
      authorId: AI_BRIDGE_POLICY.botId,
      authorName: AI_BRIDGE_POLICY.botName,
      authorRole: 'ai_bridge',
      text: 'Ich bin eine KI-Vermittlungshilfe (Art. 50 KI-VO): @Mara K. (Streckenhost) steigt ebenfalls in Zürich HB in Wagen 7 ein und kennt zwei weitere BIA-Pendelnde auf dieser Strecke. Ich halte mich ab hier wieder aus dem Gespräch heraus.',
      createdAt: now - 19 * min,
      isAi: true,
      aiRole: 'bridge',
      aiDisclosure: AI_BRIDGE_POLICY.article50Disclosure,
      bridgedTargetUid: 'seed_mara',
      bridgedSourceMsgId: 'msg_seed_3',
      replyToId: 'msg_seed_3',
      m2mFollowUpCount: 1,
      moderationTag: null,
      hidden: false,
      reactions: {}
    },
    'msg_seed_5': {
      id: 'msg_seed_5',
      channelId: 'route:zh-sg',
      routeId: 'zh-sg',
      category: 'chat',
      authorId: 'seed_mara',
      authorName: 'Mara K.',
      authorRole: 'host',
      text: 'Hey Amira! Sehr gerne – bis Winterthur können wir kurz plaudern, bevor die ruhige Lernphase startet. Ich winke dir am Eingang Wagen 7!',
      createdAt: now - 16 * min,
      isAi: false,
      aiDisclosure: '',
      replyToId: 'msg_seed_4',
      isM2MAfterBridge: true,
      moderationTag: 'social_integrative',
      hidden: false,
      reactions: { '☕': { seed_amira: true } }
    }
  };

  return {
    meta: {
      roomId,
      label: `${APP_CONFIG.appName} · Live-Raum`,
      activeRouteId: 'zh-sg',
      createdAt: now,
      updatedAt: now
    },
    users,
    checkins,
    rituals,
    events,
    messages,
    socialGraph: {
      follows: {
        seed_jonas: { seed_mara: now - 5 * 24 * 60 * min },
        seed_amira: { seed_mara: now - 3 * 24 * 60 * min },
        seed_lea: { seed_mara: now - 1 * 24 * 60 * min }
      },
      connections: {
        [pairId('seed_mara', 'seed_jonas')]: {
          a: 'seed_jonas',
          b: 'seed_mara',
          status: 'accepted',
          requestedBy: 'seed_jonas',
          updatedAt: now - 4 * 24 * 60 * min
        }
      }
    },
    reports: {},
    analytics: {
      bridgeInterventions: 1,
      m2mRepliesAfterBridge: 1,
      toneChecksTriggered: 0,
      toneChecksAccepted: 0,
      nudgesDismissed: 0,
      nudgesActed: 2
    }
  };
}

function getEffectiveFirebaseConfigs() {
  if (!FIREBASE_CONFIG || typeof FIREBASE_CONFIG.apiKey !== 'string' || FIREBASE_CONFIG.apiKey.trim().length < 8) {
    return [];
  }
  const explicitUrl = typeof FIREBASE_CONFIG.databaseURL === 'string' ? FIREBASE_CONFIG.databaseURL.trim() : '';
  if (explicitUrl.startsWith('https://')) {
    return [{ ...FIREBASE_CONFIG, databaseURL: explicitUrl.replace(/\/+$/, '') }];
  }
  const pid = typeof FIREBASE_CONFIG.projectId === 'string' ? FIREBASE_CONFIG.projectId.trim() : '';
  if (!pid) return [];
  return [
    { ...FIREBASE_CONFIG, databaseURL: `https://${pid}-default-rtdb.europe-west1.firebasedatabase.app` },
    { ...FIREBASE_CONFIG, databaseURL: `https://${pid}-default-rtdb.firebaseio.com` }
  ];
}

export function hasFirebaseConfig() {
  return getEffectiveFirebaseConfigs().length > 0;
}

class CommunityStore {
  constructor() {
    this.mode = 'local';
    this.connectionStatus = 'initializing';
    this.authMode = 'none'; // 'anonymous' | 'direct' | 'none'
    this.resolvedDatabaseURL = '';
    this.lastError = '';
    this.roomId = APP_CONFIG.defaultRoomId;
    this.currentUid = null;
    this.roomState = createSeedRoomState(this.roomId);
    this.listeners = new Set();
    this.channel = null;
    this.firebase = null;
    this.unsubFirebase = null;
    this.initialized = false;
    this.nudgePrefs = safeJsonParse(localStorage.getItem(NUDGE_LOCAL_KEY), {
      dismissedIds: [],
      muted: false
    });
  }

  _getOrCreateLocalUid() {
    const saved = safeJsonParse(localStorage.getItem(USER_LOCAL_KEY), null);
    if (saved && saved.uid) return saved.uid;
    const generated = uid('u');
    localStorage.setItem(USER_LOCAL_KEY, JSON.stringify({ uid: generated }));
    return generated;
  }

  async init(explicitRoomId = null) {
    if (this.initialized) return this.getSnapshot();

    const params = getQueryParams();
    this.roomId = sanitizeRoomId(explicitRoomId || params.room || APP_CONFIG.defaultRoomId);

    if (hasFirebaseConfig()) {
      const ok = await this._initFirebase();
      if (ok) {
        this.mode = 'firebase';
        this.connectionStatus = 'connected';
        this.initialized = true;
        this._emit();
        return this.getSnapshot();
      }
    } else {
      this.lastError = 'FIREBASE_CONFIG in js/config.js ist leer (apiKey / databaseURL fehlen).';
    }

    this._initLocalFallback();
    this.mode = 'local';
    this.connectionStatus = 'fallback';
    this.initialized = true;
    this._emit();
    return this.getSnapshot();
  }

  async _loadFirebaseSdk() {
    // 1. Versuch: Lokale Zero-CDN-Dateien aus vendor/firebase/
    try {
      const [appMod, authMod, dbMod] = await Promise.all([
        import(APP_CONFIG.vendorPaths.firebaseApp),
        import(APP_CONFIG.vendorPaths.firebaseAuth),
        import(APP_CONFIG.vendorPaths.firebaseDatabase)
      ]);
      // Testen, ob alle 3 Dateien zur selben Firebase-App-Instanz gehören
      const testName = '__cc_probe__';
      const probeApp = appMod.getApps().find((a) => a.name === testName)
        || appMod.initializeApp(getEffectiveFirebaseConfigs()[0], testName);
      authMod.getAuth(probeApp);
      dbMod.getDatabase(probeApp);
      return { appMod, authMod, dbMod };
    } catch {
      // 2. Versuch: Offizielle konsistente Firebase-ESM-Module (verhindert Dual-Module-Konflikt)
      const [appMod, authMod, dbMod] = await Promise.all([
        import(GSTATIC_FIREBASE_URLS.firebaseApp),
        import(GSTATIC_FIREBASE_URLS.firebaseAuth),
        import(GSTATIC_FIREBASE_URLS.firebaseDatabase)
      ]);
      return { appMod, authMod, dbMod };
    }
  }

  async _initFirebase() {
    const configs = getEffectiveFirebaseConfigs();
    if (!configs.length) return false;

    let sdk = null;
    try {
      sdk = await this._loadFirebaseSdk();
    } catch (err) {
      this.lastError = `Firebase SDK konnte nicht geladen werden: ${err?.message || err}`;
      return false;
    }

    const { appMod, authMod, dbMod } = sdk;
    let lastErrMsg = '';

    for (let i = 0; i < configs.length; i += 1) {
      const cfg = configs[i];
      const appName = `cc_live_${i}`;
      try {
        const app = appMod.getApps().find((a) => a.name === appName) || appMod.initializeApp(cfg, appName);
        const auth = authMod.getAuth(app);
        const db = dbMod.getDatabase(app, cfg.databaseURL);

        // 1. Bevorzugt: Anonyme Authentifizierung
        let activeUid = null;
        let authMode = 'direct';
        try {
          const cred = await authMod.signInAnonymously(auth);
          activeUid = cred.user.uid;
          authMode = 'anonymous';
        } catch (authErr) {
          // Falls Anonyme Auth in Firebase Console nicht aktiviert wurde, NICHT sofort abbrechen:
          // Prüfe, ob die Realtime Database direkt erreichbar ist (z. B. Test-Modus-Regeln).
          lastErrMsg = `Anonyme Auth fehlgeschlagen (${authErr?.code || authErr?.message}). Prüfe direkten DB-Zugriff…`;
          activeUid = this._getOrCreateLocalUid();
          authMode = 'direct';
        }

        // 2. Echten Lese-Test auf rooms/$roomId mit Timeout (6s) durchführen
        const roomRef = dbMod.ref(db, `rooms/${this.roomId}`);
        const probePromise = dbMod.get(roomRef);
        const timeoutPromise = new Promise((_, reject) =>
          setTimeout(() => reject(new Error('Zeitüberschreitung bei Realtime Database (databaseURL prüfen)')), 6000)
        );
        const snap = await Promise.race([probePromise, timeoutPromise]);

        this.currentUid = activeUid;
        this.authMode = authMode;
        this.resolvedDatabaseURL = cfg.databaseURL;
        this.firebase = { app, auth, db, dbMod };
        this.lastError = authMode === 'direct'
          ? 'Verbunden ohne Anonyme Auth (Tipp: Anonyme Auth + database.rules.json aktivieren).'
          : '';

        if (!snap.exists()) {
          try {
            await dbMod.set(roomRef, createSeedRoomState(this.roomId));
          } catch (seedErr) {
            console.warn('[Campus Commuters] Initiales Raum-Seeding übersprungen:', seedErr?.message || seedErr);
          }
        } else {
          this.roomState = this._normalizeRoomState(snap.val(), this.roomId);
        }

        await this._attachFirebaseRoom(this.roomId, false);
        return true;
      } catch (err) {
        const code = err?.code || err?.message || String(err);
        if (String(code).includes('PERMISSION_DENIED')) {
          lastErrMsg = 'Firebase PERMISSION_DENIED: Bitte in der Firebase Console (1) Authentication → Anonym aktivieren UND (2) die neue database.rules.json unter Realtime Database → Regeln veröffentlichen.';
        } else {
          lastErrMsg = `Firebase-Verbindung fehlgeschlagen (${cfg.databaseURL}): ${code}`;
        }
      }
    }

    this.lastError = lastErrMsg || 'Firebase nicht erreichbar.';
    console.warn('[Campus Commuters]', this.lastError);
    return false;
  }

  async _attachFirebaseRoom(roomId, shouldSeed = true) {
    if (!this.firebase) return;
    if (typeof this.unsubFirebase === 'function') {
      this.unsubFirebase();
      this.unsubFirebase = null;
    }

    const { db, dbMod } = this.firebase;
    const roomRef = dbMod.ref(db, `rooms/${roomId}`);

    if (shouldSeed) {
      try {
        const snap = await dbMod.get(roomRef);
        if (!snap.exists()) {
          await dbMod.set(roomRef, createSeedRoomState(roomId));
        }
      } catch (seedErr) {
        console.warn('[Campus Commuters] Raum-Seeding übersprungen:', seedErr?.message || seedErr);
      }
    }

    this.unsubFirebase = dbMod.onValue(
      roomRef,
      (snapshot) => {
        const val = snapshot.val();
        if (val) {
          this.roomState = this._normalizeRoomState(val, roomId);
        } else {
          this.roomState = createSeedRoomState(roomId);
        }
        this._emit();
      },
      (err) => {
        this.lastError = `Firebase Lese-Fehler: ${err?.message || err}`;
        console.warn('[Campus Commuters] Firebase Listener-Fehler:', err);
        this.connectionStatus = 'offline';
        this._emit();
      }
    );

    const connectedRef = dbMod.ref(db, '.info/connected');
    dbMod.onValue(connectedRef, (s) => {
      this.connectionStatus = s.val() ? 'connected' : 'offline';
      this._emit();
    });
  }

  _initLocalFallback() {
    const savedSession = safeJsonParse(localStorage.getItem(USER_LOCAL_KEY), null);
    if (savedSession && savedSession.uid) {
      this.currentUid = savedSession.uid;
    } else {
      this.currentUid = uid('u');
      localStorage.setItem(USER_LOCAL_KEY, JSON.stringify({ uid: this.currentUid }));
    }

    this._loadLocalRoom(this.roomId);

    if (typeof BroadcastChannel !== 'undefined') {
      try {
        this.channel = new BroadcastChannel(APP_CONFIG.broadcastChannelName);
        this.channel.onmessage = (event) => {
          const msg = event.data;
          if (!msg || msg.roomId !== this.roomId) return;
          if (msg.type === 'STATE_UPDATED' && msg.state) {
            this.roomState = this._normalizeRoomState(msg.state, this.roomId);
            this._emit();
          }
        };
      } catch {
        this.channel = null;
      }
    }

    window.addEventListener('storage', (e) => {
      if (e.key === this._localStorageKey(this.roomId) && e.newValue) {
        const parsed = safeJsonParse(e.newValue, null);
        if (parsed) {
          this.roomState = this._normalizeRoomState(parsed, this.roomId);
          this._emit();
        }
      }
    });
  }

  _localStorageKey(roomId) {
    return `${APP_CONFIG.storagePrefix}room_${sanitizeRoomId(roomId)}`;
  }

  _loadLocalRoom(roomId) {
    const raw = localStorage.getItem(this._localStorageKey(roomId));
    const parsed = safeJsonParse(raw, null);
    if (parsed && parsed.meta) {
      this.roomState = this._normalizeRoomState(parsed, roomId);
    } else {
      this.roomState = createSeedRoomState(roomId);
      this._persistLocalRoom(false);
    }
  }

  _persistLocalRoom(broadcast = true) {
    this.roomState.meta.updatedAt = Date.now();
    const key = this._localStorageKey(this.roomId);
    try {
      localStorage.setItem(key, JSON.stringify(this.roomState));
    } catch (err) {
      console.warn('[Campus Commuters] localStorage voll oder blockiert:', err);
    }
    if (broadcast && this.channel) {
      try {
        this.channel.postMessage({
          type: 'STATE_UPDATED',
          roomId: this.roomId,
          state: this.roomState
        });
      } catch {
        // Ignorieren
      }
    }
  }

  _normalizeRoomState(raw, roomId) {
    const base = createSeedRoomState(roomId);
    return {
      meta: { ...base.meta, ...(raw.meta || {}), roomId },
      users: raw.users && Object.keys(raw.users).length ? raw.users : base.users,
      checkins: raw.checkins && Object.keys(raw.checkins).length ? raw.checkins : base.checkins,
      rituals: raw.rituals && Object.keys(raw.rituals).length ? raw.rituals : base.rituals,
      events: raw.events && Object.keys(raw.events).length ? raw.events : base.events,
      messages: raw.messages && Object.keys(raw.messages).length ? raw.messages : base.messages,
      socialGraph: {
        follows: raw.socialGraph?.follows || base.socialGraph.follows,
        connections: raw.socialGraph?.connections || base.socialGraph.connections
      },
      reports: raw.reports || {},
      analytics: { ...base.analytics, ...(raw.analytics || {}) }
    };
  }

  subscribe(listener) {
    this.listeners.add(listener);
    listener(this.getSnapshot());
    return () => this.listeners.delete(listener);
  }

  _emit() {
    const snap = this.getSnapshot();
    this.listeners.forEach((fn) => {
      try {
        fn(snap);
      } catch (err) {
        console.error('[Campus Commuters] Listener-Fehler:', err);
      }
    });
  }

  getSnapshot() {
    const me = this.currentUid ? (this.roomState.users[this.currentUid] || null) : null;
    return {
      mode: this.mode,
      connectionStatus: this.connectionStatus,
      authMode: this.authMode,
      resolvedDatabaseURL: this.resolvedDatabaseURL,
      lastError: this.lastError,
      roomId: this.roomId,
      currentUid: this.currentUid,
      me,
      state: this.roomState,
      metrics: this.getMetrics(),
      nudgePrefs: this.nudgePrefs
    };
  }

  async setRoomId(newRoomId) {
    const target = sanitizeRoomId(newRoomId);
    if (target === this.roomId) return this.getSnapshot();
    this.roomId = target;

    if (this.mode === 'firebase') {
      await this._attachFirebaseRoom(target);
    } else {
      this._loadLocalRoom(target);
      this._emit();
    }
    return this.getSnapshot();
  }

  async _writePath(subPath, value) {
    const now = Date.now();
    if (this.mode === 'firebase' && this.firebase) {
      const { db, dbMod } = this.firebase;
      try {
        const targetRef = dbMod.ref(db, `rooms/${this.roomId}/${subPath}`);
        await dbMod.set(targetRef, value);
        // meta/updatedAt separat und non-fatal aktualisieren
        dbMod.set(dbMod.ref(db, `rooms/${this.roomId}/meta/updatedAt`), now).catch(() => {});
        return;
      } catch (err) {
        this.lastError = err?.message || 'Firebase Schreibfehler';
        console.error('[Campus Commuters] Firebase Write fehlgeschlagen:', subPath, err);
        throw err;
      }
    }

    const parts = subPath.split('/').filter(Boolean);
    let cursor = this.roomState;
    for (let i = 0; i < parts.length - 1; i += 1) {
      const key = parts[i];
      if (!cursor[key] || typeof cursor[key] !== 'object') {
        cursor[key] = {};
      }
      cursor = cursor[key];
    }
    const lastKey = parts[parts.length - 1];
    if (value === null) {
      delete cursor[lastKey];
    } else {
      cursor[lastKey] = deepClone(value);
    }
    this._persistLocalRoom(true);
    this._emit();
  }

  async joinQuick({
    displayName,
    studyProgram = 'BWL (Bachelor)',
    semester = 3,
    routeId = 'zh-sg',
    boardingStation = '',
    intent = 'lernen',
    topic = '',
    role = null,
    trainId = null,
    autoCheckIn = true
  }) {
    const cleanName = sanitizeText(displayName, 40) || `HSG-Gast ${this.currentUid.slice(-3).toUpperCase()}`;
    const route = ROUTES.find((r) => r.id === routeId) || ROUTES[0];
    const station = sanitizeText(boardingStation, 60) || route.stops[0].name;
    const validIntent = INTENTS[intent] ? intent : 'lernen';
    const resolvedRole = role || (validIntent === 'mitfahren' ? 'lurker' : 'novice');
    const existing = this.roomState.users[this.currentUid] || {};
    const now = Date.now();

    const profile = {
      uid: this.currentUid,
      displayName: cleanName,
      studyProgram: sanitizeText(studyProgram, 60) || 'BWL (Bachelor)',
      semester: Math.min(16, Math.max(1, Number(semester) || 3)),
      routeId: route.id,
      boardingStation: station,
      commuteDays: existing.commuteDays || ['Di', 'Do'],
      outboundTime: existing.outboundTime || '07:07',
      returnTime: existing.returnTime || '16:53',
      intent: validIntent,
      topic: sanitizeText(topic, 80),
      role: resolvedRole,
      visibleInTrain: validIntent !== 'mitfahren',
      hsgVerified: true,
      governanceAccepted: true,
      isSeed: false,
      joinedAt: existing.joinedAt || now,
      lastActiveAt: now,
      systemProfile: existing.systemProfile || {
        sharedRides: 0,
        messagesSent: 0,
        m2mReplies: 0,
        ritualsJoined: 0,
        streakWeeks: 1
      }
    };

    await this._writePath(`users/${this.currentUid}`, profile);

    if (autoCheckIn) {
      const targetTrain = trainId || (DEFAULT_TRAINS.find((t) => t.routeId === route.id)?.id || DEFAULT_TRAINS[0].id);
      await this.checkInTrain(targetTrain, {
        intent: validIntent,
        topic: profile.topic,
        boardingStation: station,
        wagon: route.defaultWagon
      });
    }

    return profile;
  }

  async updateProfile(patch = {}) {
    const current = this.roomState.users[this.currentUid];
    if (!current) return null;

    const nextIntent = patch.intent && INTENTS[patch.intent] ? patch.intent : current.intent;
    const nextVisible = typeof patch.visibleInTrain === 'boolean'
      ? (nextIntent === 'mitfahren' ? false : patch.visibleInTrain)
      : (nextIntent === 'mitfahren' ? false : current.visibleInTrain);

    const updated = {
      ...current,
      displayName: patch.displayName !== undefined ? sanitizeText(patch.displayName, 40) || current.displayName : current.displayName,
      studyProgram: patch.studyProgram !== undefined ? sanitizeText(patch.studyProgram, 60) : current.studyProgram,
      semester: patch.semester !== undefined ? Math.min(16, Math.max(1, Number(patch.semester) || current.semester)) : current.semester,
      routeId: patch.routeId && ROUTES.some((r) => r.id === patch.routeId) ? patch.routeId : current.routeId,
      boardingStation: patch.boardingStation !== undefined ? sanitizeText(patch.boardingStation, 60) : current.boardingStation,
      commuteDays: Array.isArray(patch.commuteDays) ? patch.commuteDays.slice(0, 5) : current.commuteDays,
      outboundTime: patch.outboundTime !== undefined ? sanitizeText(patch.outboundTime, 10) : current.outboundTime,
      returnTime: patch.returnTime !== undefined ? sanitizeText(patch.returnTime, 10) : current.returnTime,
      intent: nextIntent,
      topic: patch.topic !== undefined ? sanitizeText(patch.topic, 80) : current.topic,
      role: patch.role && ['host', 'regular', 'novice', 'lurker'].includes(patch.role) ? patch.role : current.role,
      visibleInTrain: nextVisible,
      lastActiveAt: Date.now()
    };

    await this._writePath(`users/${this.currentUid}`, updated);

    const checkins = this.roomState.checkins || {};
    for (const [trainId, trainMap] of Object.entries(checkins)) {
      if (trainMap && trainMap[this.currentUid]) {
        await this._writePath(`checkins/${trainId}/${this.currentUid}`, {
          ...trainMap[this.currentUid],
          intent: updated.intent,
          topic: updated.topic,
          boardingStation: updated.boardingStation,
          visible: updated.visibleInTrain,
          updatedAt: Date.now()
        });
      }
    }

    return updated;
  }

  async checkInTrain(trainId, { intent, wagon, topic, boardingStation, trainMeta = null } = {}) {
    const me = this.roomState.users[this.currentUid];
    if (!me) throw new Error('Bitte zuerst kurz beitreten.');

    const train = trainMeta || DEFAULT_TRAINS.find((t) => t.id === trainId);
    const routeId = train?.routeId || me.routeId;
    const resolvedIntent = intent && INTENTS[intent] ? intent : me.intent;
    const isVisible = resolvedIntent !== 'mitfahren' && me.visibleInTrain !== false;

    const alreadyInTrain = Boolean(this.roomState.checkins?.[trainId]?.[this.currentUid]);
    const entry = {
      uid: this.currentUid,
      trainId,
      routeId,
      trainLine: sanitizeText(train?.line || 'IC 1', 24),
      trainDeparture: sanitizeText(train?.departure || '07:07', 12),
      trainArrival: sanitizeText(train?.arrival || '08:12', 12),
      trainFrom: sanitizeText(train?.from || boardingStation || me.boardingStation || 'Zürich HB', 60),
      trainTo: sanitizeText(train?.to || 'St. Gallen', 60),
      trainPlatform: sanitizeText(train?.platform || '', 24),
      durationMin: Number(train?.durationMin || 65),
      intent: resolvedIntent,
      wagon: sanitizeText(wagon || train?.defaultWagon || 'Wagen 7, Oberdeck', 40),
      topic: sanitizeText(topic !== undefined ? topic : me.topic, 80),
      boardingStation: sanitizeText(boardingStation || me.boardingStation, 60),
      visible: isVisible,
      updatedAt: Date.now()
    };

    await this._writePath(`checkins/${trainId}/${this.currentUid}`, entry);

    if (!alreadyInTrain) {
      const nextStats = {
        ...(me.systemProfile || {}),
        sharedRides: (me.systemProfile?.sharedRides || 0) + 1
      };
      const nextRole = me.role === 'lurker' && resolvedIntent !== 'mitfahren'
        ? 'novice'
        : (me.role === 'novice' && nextStats.sharedRides >= 3 ? 'regular' : me.role);

      await this._writePath(`users/${this.currentUid}`, {
        ...me,
        intent: resolvedIntent,
        visibleInTrain: isVisible,
        role: nextRole,
        lastActiveAt: Date.now(),
        systemProfile: nextStats
      });
    }

    return entry;
  }

  async checkOutTrain(trainId) {
    if (!this.currentUid) return;
    await this._writePath(`checkins/${trainId}/${this.currentUid}`, null);
  }

  async joinStudyCompanion(trainId, targetUid) {
    const me = this.roomState.users[this.currentUid];
    const target = this.roomState.users[targetUid];
    const targetCheckin = this.roomState.checkins?.[trainId]?.[targetUid];
    if (!me || !target || !targetCheckin) return null;

    await this.checkInTrain(trainId, {
      intent: 'lernen',
      wagon: targetCheckin.wagon,
      topic: me.topic || targetCheckin.topic,
      boardingStation: me.boardingStation
    });

    await this.requestConnection(targetUid);

    await this.sendMessage({
      channelId: `route:${targetCheckin.routeId}`,
      routeId: targetCheckin.routeId,
      category: 'checkin',
      text: `Ich setze mich heute im ${targetCheckin.wagon} gerne zu ${target.displayName} zum Lernen dazu!`
    });

    return true;
  }

  async toggleRitualRsvp(ritualId) {
    const me = this.roomState.users[this.currentUid];
    const ritual = this.roomState.rituals?.[ritualId];
    if (!me || !ritual) return false;

    const isJoined = Boolean(ritual.participants?.[this.currentUid]);
    await this._writePath(`rituals/${ritualId}/participants/${this.currentUid}`, isJoined ? null : Date.now());

    const delta = isJoined ? -1 : 1;
    const nextStats = {
      ...(me.systemProfile || {}),
      ritualsJoined: Math.max(0, (me.systemProfile?.ritualsJoined || 0) + delta)
    };
    await this._writePath(`users/${this.currentUid}/systemProfile`, nextStats);
    return !isJoined;
  }

  async setEventRsvp(eventId, status) {
    const me = this.roomState.users[this.currentUid];
    if (!me || !this.roomState.events?.[eventId]) return null;
    const valid = status === 'going' || status === 'maybe' ? status : null;
    await this._writePath(`events/${eventId}/rsvps/${this.currentUid}`, valid);
    return valid;
  }

  previewMessageTone(text) {
    return checkNetiquetteTone(text);
  }

  async sendMessage({
    channelId = 'route:zh-sg',
    routeId = 'zh-sg',
    text,
    category = 'chat',
    replyToId = null,
    acceptedToneSuggestion = false
  }) {
    const me = this.roomState.users[this.currentUid];
    if (!me) throw new Error('Bitte zuerst kurz beitreten.');
    const clean = sanitizeText(text, 600);
    if (!clean) return null;

    const id = uid('msg');
    const parent = replyToId ? this.roomState.messages?.[replyToId] : null;
    const isM2MAfterBridge = Boolean(parent && (parent.isAi || parent.bridgedSourceMsgId));

    const msg = {
      id,
      channelId,
      routeId,
      category,
      authorId: me.uid,
      authorName: me.displayName,
      authorRole: me.role,
      text: clean,
      createdAt: Date.now(),
      isAi: false,
      aiDisclosure: '',
      replyToId: replyToId || null,
      isM2MAfterBridge,
      moderationTag: null,
      hidden: false,
      reactions: {}
    };

    await this._writePath(`messages/${id}`, msg);

    if (isM2MAfterBridge && parent) {
      await this._writePath(`messages/${parent.id}/m2mFollowUpCount`, (parent.m2mFollowUpCount || 0) + 1);
      await this._writePath('analytics/m2mRepliesAfterBridge', (this.roomState.analytics?.m2mRepliesAfterBridge || 0) + 1);
    }

    if (acceptedToneSuggestion) {
      await this._writePath('analytics/toneChecksAccepted', (this.roomState.analytics?.toneChecksAccepted || 0) + 1);
    }

    const nextStats = {
      ...(me.systemProfile || {}),
      messagesSent: (me.systemProfile?.messagesSent || 0) + 1,
      m2mReplies: (me.systemProfile?.m2mReplies || 0) + (replyToId ? 1 : 0)
    };
    const nextRole = me.role === 'lurker'
      ? 'novice'
      : (me.role === 'novice' && nextStats.messagesSent >= 3 ? 'regular' : me.role);

    await this._writePath(`users/${me.uid}`, {
      ...me,
      role: nextRole,
      lastActiveAt: Date.now(),
      systemProfile: nextStats
    });

    return msg;
  }

  async toggleReaction(msgId, emoji = '👍') {
    const msg = this.roomState.messages?.[msgId];
    if (!msg || !this.currentUid) return;
    const hasReacted = Boolean(msg.reactions?.[emoji]?.[this.currentUid]);
    await this._writePath(`messages/${msgId}/reactions/${emoji}/${this.currentUid}`, hasReacted ? null : true);
  }

  async triggerAiBridge(sourceMsgId) {
    const sourceMsg = this.roomState.messages?.[sourceMsgId];
    if (!sourceMsg || sourceMsg.isAi) return null;

    const users = Object.values(this.roomState.users || {});
    const candidates = users
      .filter((u) => u.uid !== sourceMsg.authorId && u.visibleInTrain !== false && u.routeId === sourceMsg.routeId)
      .sort((a, b) => {
        const rank = (u) => (u.role === 'host' ? 3 : u.role === 'regular' ? 2 : 1);
        return rank(b) - rank(a);
      });

    const match = candidates[0] || users.find((u) => u.role === 'host' && u.uid !== sourceMsg.authorId);
    const id = uid('msg_ai');
    const bridgeText = match
      ? `KI-Vermittlung (Art. 50 KI-VO): Ich beantworte das nicht selbst, sondern hole @${match.displayName} (${match.role === 'host' ? 'Streckenhost' : 'Mitpendelnd'}, ${match.boardingStation}) dazu – ihr fahrt dieselbe Strecke! Ich ziehe mich ab hier wieder aus dem Gespräch zurück.`
      : `KI-Vermittlung (Art. 50 KI-VO): Wer auf dieser Strecke kann ${sourceMsg.authorName} kurz weiterhelfen? Ich halte mich danach aus dem Gespräch heraus.`;

    const aiMsg = {
      id,
      channelId: sourceMsg.channelId,
      routeId: sourceMsg.routeId,
      category: 'bridge',
      authorId: AI_BRIDGE_POLICY.botId,
      authorName: AI_BRIDGE_POLICY.botName,
      authorRole: 'ai_bridge',
      text: bridgeText,
      createdAt: Date.now(),
      isAi: true,
      aiRole: AI_BRIDGE_POLICY.role,
      aiDisclosure: AI_BRIDGE_POLICY.article50Disclosure,
      bridgedTargetUid: match ? match.uid : null,
      bridgedSourceMsgId: sourceMsg.id,
      replyToId: sourceMsg.id,
      m2mFollowUpCount: 0,
      moderationTag: null,
      hidden: false,
      reactions: {}
    };

    await this._writePath(`messages/${id}`, aiMsg);
    await this._writePath('analytics/bridgeInterventions', (this.roomState.analytics?.bridgeInterventions || 0) + 1);
    return aiMsg;
  }

  async reportMessage(msgId, reason = 'Unangemessener Ton / Netiquette') {
    const me = this.roomState.users[this.currentUid];
    if (!me || !this.roomState.messages?.[msgId]) return null;

    const id = uid('rep');
    const report = {
      id,
      targetMsgId: msgId,
      reporterId: me.uid,
      reporterName: me.displayName,
      reason: sanitizeText(reason, 200),
      status: 'open',
      createdAt: Date.now()
    };

    await this._writePath(`reports/${id}`, report);
    return report;
  }

  async moderateMessage(msgId, { styleId = 'social_integrative', action = 'empower', customNote = '' } = {}) {
    const me = this.roomState.users[this.currentUid];
    const target = this.roomState.messages?.[msgId];
    if (!me || !target) return null;

    const style = MODERATION_STYLES[styleId] || MODERATION_STYLES.social_integrative;

    if (action === 'hide') {
      await this._writePath(`messages/${msgId}/hidden`, true);
      await this._writePath(`messages/${msgId}/moderationNote`, sanitizeText(
        customNote || 'Verborgener Beitrag wegen Netiquette-Verstoss. Einspruch an Streckenhosts möglich.',
        240
      ));
    } else {
      const text = sanitizeText(customNote || style.template, 500);
      await this.sendMessage({
        channelId: target.channelId,
        routeId: target.routeId,
        category: 'moderation',
        replyToId: msgId,
        text: `[${style.label}] ${text}`
      });
    }

    const reports = this.roomState.reports || {};
    for (const [repId, rep] of Object.entries(reports)) {
      if (rep.targetMsgId === msgId && rep.status === 'open') {
        await this._writePath(`reports/${repId}/status`, 'resolved');
      }
    }

    return true;
  }

  async toggleFollowHost(targetUid) {
    if (!this.currentUid || !targetUid || targetUid === this.currentUid) return false;
    const isFollowing = Boolean(this.roomState.socialGraph?.follows?.[this.currentUid]?.[targetUid]);
    await this._writePath(
      `socialGraph/follows/${this.currentUid}/${targetUid}`,
      isFollowing ? null : Date.now()
    );
    return !isFollowing;
  }

  async requestConnection(targetUid) {
    if (!this.currentUid || !targetUid || targetUid === this.currentUid) return null;
    const id = pairId(this.currentUid, targetUid);
    const existing = this.roomState.socialGraph?.connections?.[id];

    if (existing && existing.status === 'pending' && existing.requestedBy !== this.currentUid) {
      return this.acceptConnection(targetUid);
    }
    if (existing && existing.status === 'accepted') return existing;

    const conn = {
      a: [this.currentUid, targetUid].sort()[0],
      b: [this.currentUid, targetUid].sort()[1],
      status: 'pending',
      requestedBy: this.currentUid,
      updatedAt: Date.now()
    };
    await this._writePath(`socialGraph/connections/${id}`, conn);
    return conn;
  }

  async acceptConnection(targetUid) {
    if (!this.currentUid || !targetUid) return null;
    const id = pairId(this.currentUid, targetUid);
    const existing = this.roomState.socialGraph?.connections?.[id];
    if (!existing) return null;

    const updated = { ...existing, status: 'accepted', updatedAt: Date.now() };
    await this._writePath(`socialGraph/connections/${id}`, updated);
    return updated;
  }

  async recordNudgeInteraction(nudgeId, action = 'acted') {
    if (action === 'dismissed' || action === 'mute') {
      if (action === 'mute') {
        this.nudgePrefs.muted = true;
      } else if (!this.nudgePrefs.dismissedIds.includes(nudgeId)) {
        this.nudgePrefs.dismissedIds.push(nudgeId);
      }
      localStorage.setItem(NUDGE_LOCAL_KEY, JSON.stringify(this.nudgePrefs));
      await this._writePath('analytics/nudgesDismissed', (this.roomState.analytics?.nudgesDismissed || 0) + 1);
    } else {
      await this._writePath('analytics/nudgesActed', (this.roomState.analytics?.nudgesActed || 0) + 1);
    }
    this._emit();
  }

  async injectSimulatedMember(memberProfile, trainId = 'ic1-0707-zh-sg', optionalMessage = null) {
    const simUid = memberProfile.uid || uid('sim');
    const fullUser = {
      ...memberProfile,
      uid: simUid,
      isSimulated: true,
      hsgVerified: true,
      governanceAccepted: true,
      joinedAt: Date.now(),
      lastActiveAt: Date.now()
    };

    await this._writePath(`users/${simUid}`, fullUser);

    if (trainId) {
      await this._writePath(`checkins/${trainId}/${simUid}`, {
        uid: simUid,
        trainId,
        routeId: fullUser.routeId || 'zh-sg',
        intent: fullUser.intent || 'lernen',
        wagon: 'Wagen 7, Oberdeck',
        topic: fullUser.topic || '',
        boardingStation: fullUser.boardingStation || 'Zürich HB',
        visible: fullUser.intent !== 'mitfahren',
        isSimulated: true,
        updatedAt: Date.now()
      });
    }

    if (optionalMessage) {
      const msgId = uid('msg_sim');
      await this._writePath(`messages/${msgId}`, {
        id: msgId,
        channelId: `route:${fullUser.routeId || 'zh-sg'}`,
        routeId: fullUser.routeId || 'zh-sg',
        category: 'chat',
        authorId: simUid,
        authorName: fullUser.displayName,
        authorRole: fullUser.role || 'novice',
        text: sanitizeText(optionalMessage, 400),
        createdAt: Date.now(),
        isAi: false,
        aiDisclosure: '',
        replyToId: null,
        moderationTag: null,
        hidden: false,
        reactions: {}
      });
    }

    return fullUser;
  }

  async resetRoom() {
    const fresh = createSeedRoomState(this.roomId);
    if (this.mode === 'firebase' && this.firebase) {
      const { db, dbMod } = this.firebase;
      await dbMod.set(dbMod.ref(db, `rooms/${this.roomId}`), fresh);
    } else {
      this.roomState = fresh;
      this._persistLocalRoom(true);
      this._emit();
    }
    return fresh;
  }

  async sendSyncTestPing() {
    const id = uid('msg_ping');
    const authorName = this.roomState.users?.[this.currentUid]?.displayName || `Gerät ${String(this.currentUid || '').slice(-4)}`;
    const msg = {
      id,
      channelId: 'route:zh-sg',
      routeId: 'zh-sg',
      category: 'chat',
      authorId: this.currentUid || 'ping',
      authorName,
      authorRole: this.roomState.users?.[this.currentUid]?.role || 'novice',
      text: `📡 Live-Sync-Test erfolgreich (${new Date().toLocaleTimeString('de-CH', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}) – sichtbar auf allen verbundenen Geräten!`,
      createdAt: Date.now(),
      isAi: false,
      aiDisclosure: '',
      replyToId: null,
      moderationTag: null,
      hidden: false,
      reactions: {}
    };
    await this._writePath(`messages/${id}`, msg);
    return msg;
  }

  getMetrics() {
    const users = Object.values(this.roomState.users || {});
    const totalUsers = users.length;
    const liveGuests = users.filter((u) => !u.isSeed && !u.isSimulated).length;

    const tiers = { creator: 0, contributor: 0, lurker: 0 };
    const intents = { lernen: 0, reden: 0, mitfahren: 0 };
    const routesCount = {};
    const lifecycleCounts = { peripheral: 0, inbound: 0, insider: 0, veteran: 0 };

    users.forEach((u) => {
      const tier = computeEngagementTier(u);
      tiers[tier] = (tiers[tier] || 0) + 1;
      intents[u.intent] = (intents[u.intent] || 0) + 1;
      routesCount[u.routeId] = (routesCount[u.routeId] || 0) + 1;
      const stage = computeLifecycleStage(u);
      lifecycleCounts[stage.key] = (lifecycleCounts[stage.key] || 0) + 1;
    });

    let totalCheckins = 0;
    let anonymousCheckins = 0;
    Object.values(this.roomState.checkins || {}).forEach((trainMap) => {
      Object.values(trainMap || {}).forEach((c) => {
        totalCheckins += 1;
        if (c.visible === false || c.intent === 'mitfahren') anonymousCheckins += 1;
      });
    });

    const messages = Object.values(this.roomState.messages || {}).filter((m) => !m.hidden);
    const humanMessages = messages.filter((m) => !m.isAi);
    const aiMessages = messages.filter((m) => m.isAi);
    const m2mReplies = humanMessages.filter((m) => Boolean(m.replyToId)).length;
    const bridgeCount = Math.max(aiMessages.length, this.roomState.analytics?.bridgeInterventions || 0);
    const m2mAfterBridge = this.roomState.analytics?.m2mRepliesAfterBridge || 0;

    const followsCount = Object.values(this.roomState.socialGraph?.follows || {})
      .reduce((sum, map) => sum + Object.keys(map || {}).length, 0);
    const connectionsCount = Object.values(this.roomState.socialGraph?.connections || {})
      .filter((c) => c.status === 'accepted').length;

    const openReports = Object.values(this.roomState.reports || {})
      .filter((r) => r.status === 'open').length;

    const pct = (n) => (totalUsers > 0 ? Math.round((n / totalUsers) * 100) : 0);

    return {
      totalUsers,
      liveGuests,
      totalCheckins,
      anonymousCheckins,
      criticalMassPct: Math.min(100, Math.round((totalUsers / APP_CONFIG.criticalMassTarget) * 100)),
      criticalMassTarget: APP_CONFIG.criticalMassTarget,
      tiers,
      tierPct: {
        creator: pct(tiers.creator),
        contributor: pct(tiers.contributor),
        lurker: pct(tiers.lurker)
      },
      intents,
      routesCount,
      lifecycleCounts,
      messagesCount: messages.length,
      humanMessagesCount: humanMessages.length,
      aiMessagesCount: aiMessages.length,
      m2mReplies,
      bridgeCount,
      m2mAfterBridge,
      m2mBridgeRatioPct: bridgeCount > 0 ? Math.round((m2mAfterBridge / bridgeCount) * 100) : 100,
      followsCount,
      connectionsCount,
      openReports
    };
  }
}

export const store = new CommunityStore();
