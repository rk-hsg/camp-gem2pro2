/**
 * Campus Commuters – Deterministische Demo-Pendler & Hörsaal-Zeitraffer (×20)
 */

import { DEFAULT_TRAINS, INTENTS, ROUTES } from './config.js';

export const DEMO_DISCLOSURE = 'Demo-Pendler (Simulation · transparent gekennzeichnet analog Art. 50 KI-VO)';

function hashSeed(str) {
  let h = 2166136261 >>> 0;
  const input = String(str || 'cc-default');
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const DEMO_NAMES = [
  'Lukas M.', 'Sofia R.', 'Céline W.', 'Timon K.', 'Elena B.',
  'Fabian Z.', 'Nora H.', 'Matteo G.', 'Chiara L.', 'David P.',
  'Hannah S.', 'Janis F.', 'Mila V.', 'Noel D.', 'Alina T.',
  'Moritz N.', 'Selina K.', 'Yannick R.', 'Flavia M.', 'Sandro E.'
];

const DEMO_PROGRAMS = [
  'BWL (Bachelor)', 'VWL (Bachelor)', 'BIA (International Affairs)',
  'BLE (Law & Economics)', 'BCS (Computer Science)',
  'MBI / MACFin / MUG (Master)', 'SIM / MBF / Marketing (Master)'
];

const DEMO_TOPICS = [
  'Corporate Finance', 'Statistik II', 'Makroökonomik', 'Community Management',
  'Strategisches Management', 'Datenschutzrecht', 'Kaffee & Austausch',
  'Prüfungsvorbereitung', 'Masterarbeit-Exposé', 'Python & Data Science'
];

const LERNZUG_ROSTER = [
  { uid: 'demo_lz_1', displayName: 'Mara K.', studyProgram: 'MBI (Master)', semester: 7, intent: 'lernen', topic: 'Corporate Finance (Lernzug-Host)', role: 'host', boardingStopIdx: 0, alightingStopIdx: 5, wagon: 'Wagen 7, Oberdeck', visible: true },
  { uid: 'demo_lz_2', displayName: 'Amira H.', studyProgram: 'BIA (Bachelor)', semester: 3, intent: 'reden', topic: 'Kaffee-Talk 3. Semester', role: 'regular', boardingStopIdx: 0, alightingStopIdx: 5, wagon: 'Wagen 7, Oberdeck', visible: true },
  { uid: 'demo_lz_3', displayName: 'Lea B.', studyProgram: 'BWL (Bachelor)', semester: 3, intent: 'mitfahren', topic: '', role: 'lurker', boardingStopIdx: 0, alightingStopIdx: 5, wagon: 'Wagen 7, Oberdeck', visible: false },
  { uid: 'demo_lz_4', displayName: 'Céline W.', studyProgram: 'SIM (Master)', semester: 2, intent: 'lernen', topic: 'Strategy Case Prep', role: 'regular', boardingStopIdx: 1, alightingStopIdx: 5, wagon: 'Wagen 7, Oberdeck', visible: true },
  { uid: 'demo_lz_5', displayName: 'Jonas S.', studyProgram: 'BWL (Bachelor)', semester: 5, intent: 'lernen', topic: 'Statistik Übungsserie', role: 'regular', boardingStopIdx: 2, alightingStopIdx: 5, wagon: 'Wagen 7, Oberdeck', visible: true },
  { uid: 'demo_lz_6', displayName: 'Timon K.', studyProgram: 'BCS (Bachelor)', semester: 3, intent: 'reden', topic: 'Tech & Startups', role: 'novice', boardingStopIdx: 2, alightingStopIdx: 5, wagon: 'Wagen 7, Oberdeck', visible: true },
  { uid: 'demo_lz_7', displayName: 'Anonym (Lurker)', studyProgram: 'VWL (Bachelor)', semester: 4, intent: 'mitfahren', topic: '', role: 'lurker', boardingStopIdx: 3, alightingStopIdx: 5, wagon: 'Wagen 6, Ruhezone', visible: false },
  { uid: 'demo_lz_8', displayName: 'Elena B.', studyProgram: 'BLE (Bachelor)', semester: 5, intent: 'lernen', topic: 'Wirtschaftsrecht', role: 'regular', boardingStopIdx: 3, alightingStopIdx: 5, wagon: 'Wagen 7, Oberdeck', visible: true }
];

export function getDeterministicDemoCommuters(trainId, progressPct = 42, explicitRoute = null) {
  const train = DEFAULT_TRAINS.find((t) => t.id === trainId);
  const route = explicitRoute || ROUTES.find((r) => r.id === (train?.routeId || 'zh-sg')) || ROUTES[0];
  const stops = route.stops || [];
  const lastIdx = Math.max(1, stops.length - 1);
  const currentStopFloat = (Math.max(0, Math.min(100, progressPct)) / 100) * lastIdx;

  if (trainId === 'ic1-0707-zh-sg') {
    return LERNZUG_ROSTER
      .filter((p) => currentStopFloat >= p.boardingStopIdx && currentStopFloat <= p.alightingStopIdx)
      .map((p) => ({
        ...p,
        trainId,
        routeId: route.id,
        boardingStation: stops[p.boardingStopIdx]?.name || 'Zürich HB',
        alightingStation: stops[p.alightingStopIdx]?.name || 'St. Gallen',
        isDemo: true,
        demoLabel: 'Demo',
        demoDisclosure: DEMO_DISCLOSURE
      }));
  }

  const rng = mulberry32(hashSeed(`cc_train_${trainId}`));
  const totalCount = 3 + Math.floor(rng() * 5);
  const roster = [];

  for (let i = 0; i < totalCount; i += 1) {
    const name = DEMO_NAMES[Math.floor(rng() * DEMO_NAMES.length)];
    const program = DEMO_PROGRAMS[Math.floor(rng() * DEMO_PROGRAMS.length)];
    const semester = 1 + Math.floor(rng() * 8);

    const rIntent = rng();
    const intent = rIntent < 0.45 ? 'lernen' : rIntent < 0.7 ? 'reden' : 'mitfahren';
    const role = i === 0 ? 'host' : intent === 'mitfahren' ? 'lurker' : rng() < 0.5 ? 'regular' : 'novice';

    const boardingStopIdx = Math.min(lastIdx - 1, Math.floor(rng() * lastIdx));
    const alightingStopIdx = lastIdx;

    if (currentStopFloat >= boardingStopIdx && currentStopFloat <= alightingStopIdx) {
      roster.push({
        uid: `demo_${hashSeed(`${trainId}_${i}`).toString(36)}`,
        displayName: intent === 'mitfahren' ? 'Anonym (Demo)' : name,
        studyProgram: program,
        semester,
        intent,
        topic: intent === 'mitfahren' ? '' : DEMO_TOPICS[Math.floor(rng() * DEMO_TOPICS.length)],
        role,
        boardingStopIdx,
        alightingStopIdx,
        boardingStation: stops[boardingStopIdx]?.name || stops[0]?.name || 'Zürich HB',
        alightingStation: stops[alightingStopIdx]?.name || 'St. Gallen',
        wagon: route.defaultWagon || 'Wagen 7, Oberdeck',
        visible: intent !== 'mitfahren',
        trainId,
        routeId: route.id,
        isDemo: true,
        demoLabel: 'Demo',
        demoDisclosure: DEMO_DISCLOSURE
      });
    }
  }

  return roster;
}

let batchCursor = 0;

export async function spawnDemoBatch(store, count = 3) {
  const route = ROUTES[0];
  const stops = route.stops;
  const injected = [];

  for (let i = 0; i < count; i += 1) {
    const idx = (batchCursor + i) % DEMO_NAMES.length;
    const rng = mulberry32(hashSeed(`batch_${Date.now()}_${idx}`));
    const rIntent = rng();
    const intent = i === count - 1 ? 'mitfahren' : (rIntent < 0.6 ? 'lernen' : 'reden');
    const stop = stops[Math.min(stops.length - 2, Math.floor(rng() * (stops.length - 1)))];
    const topic = DEMO_TOPICS[idx % DEMO_TOPICS.length];
    const displayName = intent === 'mitfahren'
      ? `Gast-Lurker ${idx + 1}`
      : `${DEMO_NAMES[idx]} (Demo)`;

    const profile = {
      displayName,
      studyProgram: DEMO_PROGRAMS[idx % DEMO_PROGRAMS.length],
      semester: 1 + (idx % 8),
      routeId: route.id,
      boardingStation: stop.name,
      intent,
      topic: intent === 'mitfahren' ? '' : topic,
      role: intent === 'mitfahren' ? 'lurker' : (i === 0 ? 'regular' : 'novice'),
      visibleInTrain: intent !== 'mitfahren',
      isDemo: true,
      demoDisclosure: DEMO_DISCLOSURE,
      systemProfile: {
        sharedRides: intent === 'mitfahren' ? 0 : 1 + (idx % 4),
        messagesSent: intent === 'mitfahren' ? 0 : 1,
        m2mReplies: 0,
        ritualsJoined: intent === 'lernen' ? 1 : 0,
        streakWeeks: 1
      }
    };

    const optionalMsg = intent === 'mitfahren'
      ? null
      : `[Demo] Steige in ${stop.name} in den IC 1 ein – ${INTENTS[intent].label} (${topic}) in Wagen 7!`;

    const member = await store.injectSimulatedMember(profile, 'ic1-0707-zh-sg', optionalMsg);
    injected.push(member);
  }

  batchCursor = (batchCursor + count) % DEMO_NAMES.length;
  return injected;
}

const timeLapseState = {
  running: false,
  timer: null,
  simMinutes: 7 * 60 + 7,
  speed: 20,
  triggeredStops: new Set()
};

const SCENARIO_EVENTS = [
  { atMin: 7 * 60 + 10, stop: 'Zürich HB' },
  { atMin: 7 * 60 + 17, stop: 'Zürich Flughafen' },
  { atMin: 7 * 60 + 31, stop: 'Winterthur' },
  { atMin: 7 * 60 + 49, stop: 'Wil SG' },
  { atMin: 8 * 60 + 3, stop: 'Gossau SG' }
];

export function getSimulatedNowMs() {
  if (!timeLapseState.running) return Date.now();
  const d = new Date();
  const hours = Math.floor(timeLapseState.simMinutes / 60) % 24;
  const mins = Math.floor(timeLapseState.simMinutes % 60);
  const secs = Math.floor((timeLapseState.simMinutes % 1) * 60);
  d.setHours(hours, mins, secs, 0);
  return d.getTime();
}

export function isTimeLapseRunning() {
  return timeLapseState.running;
}

export function toggleTimeLapse(store, { speed = 20, onTick = null } = {}) {
  if (timeLapseState.running) {
    clearInterval(timeLapseState.timer);
    timeLapseState.timer = null;
    timeLapseState.running = false;
    return false;
  }

  timeLapseState.running = true;
  timeLapseState.speed = speed;
  timeLapseState.simMinutes = 7 * 60 + 7;
  timeLapseState.triggeredStops.clear();

  const tickMs = 500;
  const minPerTick = (tickMs / 60_000) * speed;

  const formatClock = (totalMin) => {
    const hh = String(Math.floor(totalMin / 60) % 24).padStart(2, '0');
    const mm = String(Math.floor(totalMin % 60)).padStart(2, '0');
    return `${hh}:${mm}`;
  };

  if (typeof onTick === 'function') onTick(formatClock(timeLapseState.simMinutes));

  timeLapseState.timer = setInterval(async () => {
    timeLapseState.simMinutes += minPerTick;
    const label = formatClock(timeLapseState.simMinutes);
    if (typeof onTick === 'function') onTick(label);

    for (const ev of SCENARIO_EVENTS) {
      if (timeLapseState.simMinutes >= ev.atMin && !timeLapseState.triggeredStops.has(ev.stop)) {
        timeLapseState.triggeredStops.add(ev.stop);
        await spawnDemoBatch(store, 2);
      }
    }

    if (timeLapseState.simMinutes >= 8 * 60 + 14) {
      timeLapseState.simMinutes = 7 * 60 + 7;
      timeLapseState.triggeredStops.clear();
    }
  }, tickMs);

  return true;
}
