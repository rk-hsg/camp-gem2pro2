/**
 * Campus Commuters – Haupt-Controller, Router, Views & Beamer-Modus
 * HSG-Kurs 9,012 Community Management (Prof. Dr. Vera Lenz-Kesekamp, HS26)
 */

import {
  AI_BRIDGE_POLICY,
  APP_CONFIG,
  DEFAULT_TRAINS,
  GOVERNANCE_RULES,
  HSG_PROGRAMS,
  INTENTS,
  MODERATION_STYLES,
  ROUTES,
  WEEKDAYS
} from './config.js';
import { store } from './store.js';
import {
  avatarColor,
  buildJoinUrl,
  computeLifecycleStage,
  debounce,
  escapeHtml,
  formatRelativeTime,
  formatTime,
  getQueryParams,
  getRoleMeta,
  initials,
  pairId,
  safeJsonParse
} from './util.js';

const PREFS_KEY = `${APP_CONFIG.storagePrefix}ui_prefs`;
const WAITLIST_KEY = `${APP_CONFIG.storagePrefix}waitlist_votes`;

const WAGONS = [
  'Wagen 7, Oberdeck',
  'Wagen 6, Ruhezone',
  'Wagen 5, Vierertisch',
  'Wagen 3, Bistro-Nähe',
  'Wagen 2, Oberdeck'
];

const WAITLIST_AXES = [
  { id: 'rj-sg', label: 'Rapperswil ↔ St. Gallen (VAE)', baseVotes: 19 },
  { id: 'chur-sg', label: 'Chur / Sargans ↔ St. Gallen (IR 13)', baseVotes: 14 },
  { id: 'kn-sg', label: 'Konstanz / Romanshorn ↔ St. Gallen (RE)', baseVotes: 11 },
  { id: 'bs-sg', label: 'Basel / Aarau ↔ St. Gallen (IC)', baseVotes: 9 },
  { id: 'be-sg', label: 'Bern ↔ St. Gallen (IC 1)', baseVotes: 16 }
];

const modules = {
  sbb: null,
  map: null,
  sim: null,
  theory: null
};

async function loadOptionalModules() {
  const specs = [
    ['sbb', './sbb.js'],
    ['map', './map.js'],
    ['sim', './sim.js'],
    ['theory', './theory.js']
  ];
  await Promise.all(specs.map(async ([key, path]) => {
    try {
      modules[key] = await import(path);
    } catch {
      modules[key] = null;
    }
  }));
}

const FALLBACK_THEORY = {
  purpose: {
    id: 'purpose',
    chapter: '1. Einführung & Motivation',
    title: 'Purpose & verbindendes Element',
    source: 'Feverbee (2010); VL01 S. 11–13 & 30',
    summary: 'Das verbindende Element («gleiche Strecke, gleiche Zeit, gleiche Lücke im Campusleben») nutzt vorhandene Pendelzeit statt Extra-Zeit zu fordern.',
    implementation: 'Hero-Claim, streckenbasierter Einstieg und Lernzug-Ritual machen den Purpose in unter 30 Sekunden erlebbar.'
  },
  personas_90_9_1: {
    id: 'personas_90_9_1',
    chapter: '2. Zielgruppe & Kritische Masse',
    title: '90-9-1 vs. 70-20-10 & Kritische Masse',
    source: 'Nielsen (2006); Schneider; Rogers (2003); VL01 S. 27–33',
    summary: 'Auch Lurker profitieren von Informationen und stärken den Social Proof; ab der kritischen Masse werden Netzwerkeffekte selbsttragend.',
    implementation: '«Nur mitfahren» gibt Lurkern eine legitime Rolle ohne Interaktionsdruck; der Kritische-Masse-Balken macht Wachstum transparent.'
  },
  profile_levels: {
    id: 'profile_levels',
    chapter: '2. Zielgruppe & Plattformabbildung',
    title: '3 Profilebenen & Social Graph',
    source: 'VL01 S. 35 & 40–41',
    summary: 'Jedes Mitglied hat ein persönliches Profil, ein öffentliches Profil und ein System-Profil sowie wechselseitige (Freundschafts-) und einseitige (Audience-)Beziehungen.',
    implementation: 'Sichtbare Trennung der 3 Ebenen im Profil-Tab, «Host folgen» (Audiencegraph) und «Vernetzen» (Freundschaftsgraph).'
  },
  lifecycle: {
    id: 'lifecycle',
    chapter: '2. Zielgruppe & Rollen',
    title: 'Rollen & Membership Life Cycle',
    source: 'Hinchcliffe / VL02 S. 12–15; Preece (2000)',
    summary: 'Mitglieder wandern von Peripheral (Beobachter:in) über Inbound und Insider bis zu Veteran (Streckenhost).',
    implementation: 'Dynamischer Life-Cycle-Tracker im Profil und einfache Übernahme der Streckenhost-Rolle.'
  },
  bki_matrix: {
    id: 'bki_matrix',
    chapter: '3. & 4. Kommunikations- & Informationsdesign',
    title: 'BKI-Matrix & synchrone/asynchrone Kanäle',
    source: 'VL02 S. 29–30, 34–38 & 66–67',
    summary: 'Verbindung, Entwicklung und Aktualität werden in synchrone (Zug-Chat) und asynchrone (Streckenchat, Ritual, Stammtisch) Kanäle übersetzt.',
    implementation: 'Temporärer Zug-Chat für spontane Koordination im Zug plus persistente Streckengruppe für Rituale.'
  },
  moderation_governance: {
    id: 'moderation_governance',
    chapter: '3. Kommunikationsdesign & Governance',
    title: 'Empowerment-Moderation & Governance',
    source: 'Ziegele & Heinbach (2021); Matias (2019); Kraut & Resnick (2012); VL02 S. 22–24 & 32–33',
    summary: 'Klare Netiquette, Meldeverfahren und bestärkende Moderation (Strukturgeber, Vorbild, Offenes Ohr) schützen vor Cues-Filtered-Out-Enthemmung.',
    implementation: 'Netiquette-Zustimmung im Onboarding, Ton-Reflexion vor dem Senden, Melde-/Blockierfunktion und Empowerment-Templates.'
  },
  ai_bridge: {
    id: 'ai_bridge',
    chapter: '3. Kommunikationsdesign · Gastvortrag',
    title: 'KI als Brücke statt Ersatz & Art. 50 KI-VO',
    source: 'Kai Jansen (13.11.2026); Verordnung (EU) 2024/1689 Art. 50',
    summary: 'Ein guter Community-Bot beantwortet Fragen nicht selbst (Knotenpunkt), sondern verknüpft Menschen und tritt zurück. Gemessen werden Mensch-zu-Mensch-Antworten.',
    implementation: 'Kennzeichnungspflichtiger Brücken-Bot («Strecken-Brücke KI») + M2M-Quote im Beamer-Dashboard.'
  },
  privacy_design: {
    id: 'privacy_design',
    chapter: '3. & 4. Governance & Informationsdesign',
    title: 'Privacy by Design & revDSG',
    source: 'EDPB; VL02 S. 24; Pitchfolien S. 7',
    summary: 'Datensparsamkeit schafft emotionale Sicherheit: Kein Live-GPS-Tracking, anonymes Mitfahren und volle Datenkontrolle.',
    implementation: 'Kartenpositionen basieren rein auf Fahrplänen/Bahnhöfen; «Nur mitfahren» bleibt unsichtbar; 1-Klick-Datenlöschung im Profil.'
  },
  nudging: {
    id: 'nudging',
    chapter: '6. Community Management',
    title: 'Digital Nudging & Hooked statt Addictive Design',
    source: 'Weinmann et al. (2016); Fogg (2009); Eyal (2014); VL03 S. 40–55',
    summary: 'Transparente, abschaltbare Choice-Architektur und Reibungsabbau (1-Tap-Aktionen) fördern echte Gewohnheiten ohne Suchtmechaniken.',
    implementation: 'Abschaltbare Streaks/Nudges im Profil, kein Endlos-Scrollen, keine künstliche FOMO.'
  }
};

function getTheoryEntry(id) {
  const dict = modules.theory?.THEORY || FALLBACK_THEORY;
  return dict[id] || FALLBACK_THEORY[id] || Object.values(dict)[0];
}

function getAllTheoryEntries() {
  if (modules.theory?.THEORY) return Object.values(modules.theory.THEORY);
  return Object.values(FALLBACK_THEORY);
}

const uiState = {
  route: 'join',
  snapshot: null,
  activeTrainId: 'ic1-0707-zh-sg',
  selectedRouteId: 'zh-sg',
  theoryFilter: 'all',
  prefs: safeJsonParse(localStorage.getItem(PREFS_KEY), {
    showTheoryChips: true,
    gamificationEnabled: true,
    nudgesEnabled: true,
    blockedUids: []
  }),
  waitlistVoted: safeJsonParse(localStorage.getItem(WAITLIST_KEY), []),
  mapFilters: {
    membersOnly: false,
    demoCommuters: true,
    railNetwork: true,
    mapStyle: 'grau'
  },
  wizard: {
    started: false,
    step: 1,
    displayName: '',
    studyProgram: HSG_PROGRAMS[0],
    semester: 3,
    intent: 'lernen',
    topic: '',
    routeId: 'zh-sg',
    boardingStation: 'Zürich HB',
    stationQuery: '',
    stationResults: [],
    departures: [],
    loadingDepartures: false,
    trainId: 'ic1-0707-zh-sg',
    wagon: WAGONS[0],
    governanceAccepted: false
  },
  tonePreview: {
    heute: null,
    strecke: null
  },
  knownUserIds: new Set(),
  knownCheckinKeys: new Set(),
  beamerSimActive: false,
  beamerSimTimer: null,
  beamerSimMinutes: 7 * 60 + 7
};

function savePrefs() {
  localStorage.setItem(PREFS_KEY, JSON.stringify(uiState.prefs));
  document.body.classList.toggle('hide-theory-chips', !uiState.prefs.showTheoryChips);
  const btn = document.getElementById('btn-toggle-theory-chips');
  if (btn) btn.setAttribute('aria-pressed', String(uiState.prefs.showTheoryChips));
}

function showToast(message, variant = 'default') {
  const stack = document.getElementById('toast-stack');
  if (!stack) return;
  const el = document.createElement('div');
  el.className = `toast ${variant !== 'default' ? `toast--${variant}` : ''}`;
  el.textContent = message;
  stack.appendChild(el);
  setTimeout(() => {
    el.style.opacity = '0';
    el.style.transform = 'translateY(-6px)';
    el.style.transition = 'opacity 0.2s ease, transform 0.2s ease';
    setTimeout(() => el.remove(), 220);
  }, 3200);
}

function theoryChipHtml(id, label = 'Warum so?') {
  return `<button type="button" class="theory-chip" data-theory-id="${escapeHtml(id)}" title="Theorie-Hintergrund aus HSG 9,012 anzeigen">🎓 ${escapeHtml(label)}</button>`;
}

function parseRouteFromHash() {
  const raw = (window.location.hash || '').replace(/^#\/?/, '').split('?')[0].toLowerCase();
  const valid = ['join', 'heute', 'karte', 'strecke', 'profil', 'theorie', 'beamer'];
  if (valid.includes(raw)) return raw;
  const params = getQueryParams();
  if (params.mode === 'beamer') return 'beamer';
  return uiState.snapshot?.me ? 'heute' : 'join';
}

function navigate(route) {
  const target = route.startsWith('#/') ? route : `#/${route}`;
  if (window.location.hash !== target) {
    window.location.hash = target;
  } else {
    handleRouteChange();
  }
}

function handleRouteChange() {
  const nextRoute = parseRouteFromHash();
  const prevRoute = uiState.route;
  uiState.route = nextRoute;

  const beamerEl = document.getElementById('beamer-overlay');
  const navEl = document.getElementById('app-nav');
  const headerEl = document.getElementById('app-header');

  const isBeamer = nextRoute === 'beamer';
  const isJoin = nextRoute === 'join';
  const isMap = nextRoute === 'karte';

  document.body.classList.toggle('mode-beamer', isBeamer);
  document.body.classList.toggle('mode-map', isMap);
  beamerEl?.classList.toggle('hidden', !isBeamer);
  navEl?.classList.toggle('hidden', isJoin || isBeamer);
  headerEl?.classList.toggle('hidden', isBeamer);

  document.querySelectorAll('.bottom-nav .nav-item').forEach((a) => {
    a.classList.toggle('active', a.dataset.route === nextRoute);
  });

  if (prevRoute === 'karte' && nextRoute !== 'karte' && modules.map?.destroyMap) {
    modules.map.destroyMap('leaflet-map');
  }
  if (prevRoute === 'beamer' && nextRoute !== 'beamer' && modules.map?.destroyMap) {
    modules.map.destroyMap('beamer-map');
  }

  renderCurrentView();
}

function renderCurrentView() {
  if (!uiState.snapshot) return;
  updateHeaderStatus();

  if (uiState.route === 'beamer') {
    renderBeamerView();
    return;
  }

  const main = document.getElementById('app-main');
  if (!main) return;

  // Aktiven Chat-Entwurf & Fokus über Echtzeit-Updates hinweg retten
  const activeEl = document.activeElement;
  let savedInput = null;
  if (activeEl && activeEl.id && (activeEl.tagName === 'INPUT' || activeEl.tagName === 'TEXTAREA') && main.contains(activeEl)) {
    savedInput = {
      id: activeEl.id,
      value: activeEl.value,
      selStart: activeEl.selectionStart,
      selEnd: activeEl.selectionEnd
    };
  }

  switch (uiState.route) {
    case 'join':
      renderJoinView(main);
      break;
    case 'heute':
      renderHeuteView(main);
      break;
    case 'karte':
      renderKarteView(main);
      break;
    case 'strecke':
      renderStreckeView(main);
      break;
    case 'profil':
      renderProfilView(main);
      break;
    case 'theorie':
      renderTheorieView(main);
      break;
    default:
      renderHeuteView(main);
  }

  // Fokus & Entwurf wiederherstellen
  if (savedInput) {
    const restored = document.getElementById(savedInput.id);
    if (restored && restored.value !== savedInput.value) {
      restored.value = savedInput.value;
    }
    if (restored) {
      restored.focus({ preventScroll: true });
      try {
        if (typeof savedInput.selStart === 'number') {
          restored.setSelectionRange(savedInput.selStart, savedInput.selEnd);
        }
      } catch {}
    }
  }

  // Chat-Feeds automatisch zur neuesten Nachricht scrollen
  main.querySelectorAll('.chat-feed').forEach((feed) => {
    feed.scrollTop = feed.scrollHeight;
  });
}

function updateHeaderStatus() {
  const badge = document.getElementById('header-sync-badge');
  if (!badge || !uiState.snapshot) return;
  const { mode, connectionStatus, lastError } = uiState.snapshot;
  if (lastError) badge.title = `Firebase-Hinweis: ${lastError}`;
  const label = badge.querySelector('.sync-label');

  badge.classList.remove('sync-pill--live', 'sync-pill--local', 'sync-pill--offline');
  if (mode === 'firebase' && connectionStatus === 'connected') {
    badge.classList.add('sync-pill--live');
    label.textContent = 'Echtzeit-Sync';
  } else if (connectionStatus === 'offline') {
    badge.classList.add('sync-pill--offline');
    label.textContent = 'Offline-Puffer';
  } else {
    badge.classList.add('sync-pill--local');
    label.textContent = 'Lokal-Sync';
  }
}

function getAllStops() {
  const map = new Map();
  ROUTES.forEach((r) => {
    r.stops.forEach((s) => {
      if (!map.has(s.name)) {
        map.set(s.name, { ...s, routeId: r.id, routeName: r.shortName });
      }
    });
  });
  return Array.from(map.values());
}

function haversineKm(lat1, lng1, lat2, lng2) {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

async function fetchWizardDepartures(stationName) {
  uiState.wizard.loadingDepartures = true;
  renderCurrentView();

  let list = [];
  if (modules.sbb?.getDepartures) {
    try {
      list = await modules.sbb.getDepartures(stationName, 'St. Gallen');
    } catch {
      list = [];
    }
  }

  if (!list || !list.length) {
    const matchedRoute = ROUTES.find((r) => r.stops.some((s) => s.name.toLowerCase() === stationName.toLowerCase())) || ROUTES[0];
    uiState.wizard.routeId = matchedRoute.id;
    list = DEFAULT_TRAINS.filter((t) => t.routeId === matchedRoute.id);
    if (!list.length) list = DEFAULT_TRAINS.slice(0, 3);
  }

  uiState.wizard.departures = list;
  if (list[0]) {
    uiState.wizard.trainId = list[0].id;
    uiState.wizard.routeId = list[0].routeId || uiState.wizard.routeId;
  }
  uiState.wizard.loadingDepartures = false;
  renderCurrentView();
}

function renderJoinView(container) {
  const { metrics, me } = uiState.snapshot;
  const w = uiState.wizard;

  const heroHtml = `
    <section class="card card--hero">
      <div class="card-head">
        <div>
          <span class="card-kicker">${escapeHtml(APP_CONFIG.institution)} · ${escapeHtml(APP_CONFIG.courseCode)}</span>
          <h1 style="margin:4px 0 0; font-size:1.55rem; letter-spacing:-0.03em;">${escapeHtml(APP_CONFIG.appName)}</h1>
          <p class="card-subtitle">«${escapeHtml(APP_CONFIG.claim)}»</p>
        </div>
        ${theoryChipHtml('purpose', 'Purpose')}
      </div>

      <p style="margin:10px 0 0; font-size:0.9rem; opacity:0.92;">
        Verbinde dich mit HSG-Studierenden auf derselben Zugstrecke – zum ruhigen Lernen, lockeren Reden oder anonymen Mitfahren. Kein Passwort, kein Live-GPS.
      </p>

      <div class="hero-stats-grid">
        <div class="hero-stat">
          <span class="hero-stat-val">${metrics.totalUsers}</span>
          <span class="hero-stat-lbl">Mitglieder</span>
        </div>
        <div class="hero-stat">
          <span class="hero-stat-val">${metrics.totalCheckins}</span>
          <span class="hero-stat-lbl">Heute im Zug</span>
        </div>
        <div class="hero-stat">
          <span class="hero-stat-val">${metrics.criticalMassPct}%</span>
          <span class="hero-stat-lbl">Krit. Masse</span>
        </div>
      </div>

      <div class="btn-row">
        ${!w.started ? `<button type="button" class="btn btn--secondary btn--block" id="btn-start-wizard">🚆 In 30 Sekunden einsteigen</button>` : ''}
        ${me ? `<button type="button" class="btn btn--ghost btn--block" style="color:#fff; border-color:rgba(255,255,255,0.4);" data-nav="#/heute">Weiter zu meinem Zug (${escapeHtml(me.displayName)}) →</button>` : ''}
      </div>
    </section>
  `;

  if (!w.started) {
    container.innerHTML = `
      ${heroHtml}
      <section class="card">
        <div class="card-head">
          <div>
            <span class="card-kicker">Warum Campus Commuters?</span>
            <h2 class="card-title">8 Stunden pro Woche im Zug – endlich sinnvoll vernetzt</h2>
          </div>
          ${theoryChipHtml('bki_matrix', 'BKI-Matrix')}
        </div>
        <ul style="margin:8px 0 14px; padding-left:18px; font-size:0.88rem; color:var(--ink-muted);">
          <li><strong>Klar signalisierte Absicht:</strong> Du siehst sofort, wer lernen, reden oder in Ruhe mitfahren möchte.</li>
          <li><strong>Fester Lernzug &amp; Rituale:</strong> Jeden Dienstag 07:07 IC 1 ab Zürich HB (Wagen 7, Oberdeck).</li>
          <li><strong>Privacy by Design:</strong> «Nur mitfahren» bleibt unsichtbar; es wird nie ein Live-GPS gespeichert.</li>
        </ul>
        <div class="btn-row">
          <button type="button" class="btn btn--primary" id="btn-start-wizard-2">Onboarding starten (5 Schritte)</button>
          <button type="button" class="btn btn--ghost" data-nav="#/beamer">📽️ Beamer-Modus</button>
        </div>
      </section>
    `;

    container.querySelector('#btn-start-wizard')?.addEventListener('click', () => {
      uiState.wizard.started = true;
      renderCurrentView();
    });
    container.querySelector('#btn-start-wizard-2')?.addEventListener('click', () => {
      uiState.wizard.started = true;
      renderCurrentView();
    });
    return;
  }

  const dotsHtml = [1, 2, 3, 4, 5].map((n) => `
    <div class="wizard-step-dot ${n < w.step ? 'done' : n === w.step ? 'active' : ''}"></div>
  `).join('');

  let stepContent = '';
  if (w.step === 1) {
    stepContent = `
      <span class="card-kicker">Schritt 1 von 5 · Wer bist du?</span>
      <h2 class="card-title" style="margin-bottom:12px;">Kurzprofil für deine Pendelstrecke</h2>
      <div class="field">
        <label for="wiz-name">Vorname &amp; Kürzel (z. B. Lea B.)</label>
        <input id="wiz-name" class="input" type="text" maxlength="40" placeholder="z. B. Lea B." value="${escapeHtml(w.displayName)}">
      </div>
      <div class="field">
        <label for="wiz-program">HSG-Studiengang</label>
        <select id="wiz-program" class="select">
          ${HSG_PROGRAMS.map((p) => `<option value="${escapeHtml(p)}" ${w.studyProgram === p ? 'selected' : ''}>${escapeHtml(p)}</option>`).join('')}
        </select>
      </div>
      <div class="field">
        <label for="wiz-semester">Semester</label>
        <input id="wiz-semester" class="input" type="number" min="1" max="14" value="${escapeHtml(w.semester)}">
      </div>
    `;
  } else if (w.step === 2) {
    stepContent = `
      <div class="card-head">
        <div>
          <span class="card-kicker">Schritt 2 von 5 · Deine Absicht</span>
          <h2 class="card-title">Wie möchtest du heute pendeln?</h2>
        </div>
        ${theoryChipHtml('personas_90_9_1', 'Lurker-Schutz')}
      </div>
      <div class="intent-card-grid">
        ${Object.values(INTENTS).map((item) => {
          const icon = item.id === 'lernen' ? '📚' : item.id === 'reden' ? '☕' : '🎧';
          return `
            <button type="button" class="intent-option ${w.intent === item.id ? 'active' : ''}" data-wiz-intent="${item.id}">
              <span class="intent-option-icon">${icon}</span>
              <div>
                <strong>${escapeHtml(item.label)}</strong>
                <div style="font-size:0.82rem; color:var(--ink-muted); margin-top:2px;">${escapeHtml(item.description)}</div>
              </div>
            </button>
          `;
        }).join('')}
      </div>
      ${w.intent !== 'mitfahren' ? `
        <div class="field" style="margin-top:12px;">
          <label for="wiz-topic">Optionales Thema / Kurs (z. B. Corporate Finance, Statistik)</label>
          <input id="wiz-topic" class="input" type="text" maxlength="80" placeholder="Woran arbeitest du heute?" value="${escapeHtml(w.topic)}">
        </div>
      ` : `
        <div class="card card--privacy" style="margin-top:12px; margin-bottom:0; padding:11px;">
          <small>🔒 <strong>Anonymität aktiv:</strong> Dein Name erscheint nicht in der Zugliste. Du zählst nur im anonymen Zähler («Nur mitfahren») und kannst trotzdem alle Tipps mitlesen.</small>
        </div>
      `}
    `;
  } else if (w.step === 3) {
    const allStops = getAllStops();
    const query = w.stationQuery.trim().toLowerCase();
    const filteredStops = query
      ? allStops.filter((s) => s.name.toLowerCase().includes(query) || s.routeName.toLowerCase().includes(query))
      : allStops.slice(0, 8);

    stepContent = `
      <div class="card-head">
        <div>
          <span class="card-kicker">Schritt 3 von 5 · Dein Einstiegsbahnhof</span>
          <h2 class="card-title">Wo steigst du ein?</h2>
        </div>
        ${theoryChipHtml('privacy_design', 'Kein Live-GPS')}
      </div>
      <div class="btn-row" style="margin-bottom:10px;">
        <button type="button" class="btn btn--secondary btn--sm" id="btn-wiz-gps">📍 Nächsten Bahnhof per GPS vorschlagen</button>
      </div>
      <div class="field">
        <label for="wiz-station-search">Bahnhof suchen</label>
        <input id="wiz-station-search" class="input" type="search" placeholder="z. B. Zürich HB, Winterthur, Wil SG, Rapperswil…" value="${escapeHtml(w.stationQuery)}">
      </div>
      <div class="chip-group" style="margin-bottom:10px;">
        ${filteredStops.map((s) => `
          <button type="button" class="choice-chip ${w.boardingStation === s.name ? 'active' : ''}" data-wiz-station="${escapeHtml(s.name)}" data-wiz-route="${escapeHtml(s.routeId)}">
            ${escapeHtml(s.name)}
          </button>
        `).join('')}
      </div>
      <small style="color:var(--ink-muted);">Gewählt: <strong>${escapeHtml(w.boardingStation)}</strong> · GPS wird nur lokal für den Vorschlag genutzt und nie gespeichert.</small>
    `;
  } else if (w.step === 4) {
    const trains = w.departures.length ? w.departures : DEFAULT_TRAINS.filter((t) => t.routeId === w.routeId);
    const checkins = uiState.snapshot.state.checkins || {};
    stepContent = `
      <span class="card-kicker">Schritt 4 von 5 · Live-Abfahrten ab ${escapeHtml(w.boardingStation)}</span>
      <h2 class="card-title" style="margin-bottom:10px;">Welchen Zug nimmst du?</h2>
      ${w.loadingDepartures ? '<p style="color:var(--ink-muted);">Lade Abfahrten…</p>' : `
        <div class="departure-list">
          ${trains.map((t) => {
            const count = Object.keys(checkins[t.id] || {}).length;
            return `
              <button type="button" class="departure-item ${w.trainId === t.id ? 'active' : ''}" data-wiz-train="${escapeHtml(t.id)}" data-wiz-route="${escapeHtml(t.routeId || w.routeId)}">
                <div>
                  <div><span class="departure-line">${escapeHtml(t.line)}</span><span class="departure-time">${escapeHtml(t.departure)} → ${escapeHtml(t.arrival)}</span></div>
                  <div style="font-size:0.8rem; color:var(--ink-muted); margin-top:2px;">
                    ${escapeHtml(t.from)} → ${escapeHtml(t.to)} · ${escapeHtml(t.platform || 'Gleis n/a')} · ${t.durationMin || 65} Min.
                  </div>
                </div>
                <div style="text-align:right;">
                  <span class="badge ${count > 0 ? 'badge--primary' : ''}">${count} an Bord</span>
                  ${t.isRitualTrain ? '<div style="font-size:0.7rem; color:var(--primary); font-weight:700; margin-top:3px;">★ Lernzug</div>' : ''}
                </div>
              </button>
            `;
          }).join('')}
        </div>
      `}
    `;
  } else if (w.step === 5) {
    stepContent = `
      <div class="card-head">
        <div>
          <span class="card-kicker">Schritt 5 von 5 · Wagen &amp; Spielregeln</span>
          <h2 class="card-title">Fast an Bord!</h2>
        </div>
        ${theoryChipHtml('moderation_governance', 'Governance')}
      </div>
      <div class="field">
        <label>Wagenbereich wählen (Orientierung statt GPS)</label>
        <div class="chip-group">
          ${WAGONS.map((wg) => `
            <button type="button" class="choice-chip ${w.wagon === wg ? 'active' : ''}" data-wiz-wagon="${escapeHtml(wg)}">${escapeHtml(wg)}</button>
          `).join('')}
        </div>
      </div>
      <div class="gov-item" style="margin-top:12px;">
        <strong>Kurzfassung Netiquette &amp; Datenschutz:</strong>
        <ul style="margin:6px 0 0; padding-left:18px; font-size:0.82rem; color:var(--ink-muted);">
          <li>Respektvoller Umgang im Chat und im Zug – Kopfhörer &amp; «Nur mitfahren» werden respektiert.</li>
          <li>Kein Live-Standort, jederzeit 1-Klick-Löschung im Profil (revDSG).</li>
          <li>KI-Vermittlung wird gemäss Art. 50 KI-VO klar gekennzeichnet.</li>
        </ul>
      </div>
      <label class="checkbox-card" style="margin-top:10px;">
        <input id="wiz-gov-check" type="checkbox" ${w.governanceAccepted ? 'checked' : ''}>
        <span>Ich stimme der <strong>Campus-Commuters-Netiquette</strong> und den Datenschutzregeln zu.</span>
      </label>
    `;
  }

  container.innerHTML = `
    ${heroHtml}
    <section class="card">
      <div class="wizard-stepper">${dotsHtml}</div>
      ${stepContent}
      <div class="btn-row" style="margin-top:16px; justify-content:space-between;">
        <button type="button" class="btn btn--ghost" id="btn-wiz-prev">${w.step === 1 ? 'Abbrechen' : '← Zurück'}</button>
        ${w.step < 5
          ? `<button type="button" class="btn btn--primary" id="btn-wiz-next">Weiter →</button>`
          : `<button type="button" class="btn btn--primary" id="btn-wiz-finish" ${w.governanceAccepted ? '' : 'disabled'}>🚆 Einchecken &amp; losfahren</button>`
        }
      </div>
    </section>
  `;

  container.querySelector('#wiz-name')?.addEventListener('input', (e) => { uiState.wizard.displayName = e.target.value; });
  container.querySelector('#wiz-program')?.addEventListener('change', (e) => { uiState.wizard.studyProgram = e.target.value; });
  container.querySelector('#wiz-semester')?.addEventListener('input', (e) => { uiState.wizard.semester = Number(e.target.value) || 3; });
  container.querySelector('#wiz-topic')?.addEventListener('input', (e) => { uiState.wizard.topic = e.target.value; });

  container.querySelectorAll('[data-wiz-intent]').forEach((btn) => {
    btn.addEventListener('click', () => {
      uiState.wizard.intent = btn.dataset.wizIntent;
      renderCurrentView();
    });
  });

  container.querySelector('#wiz-station-search')?.addEventListener('input', debounce((e) => {
    uiState.wizard.stationQuery = e.target.value;
    renderCurrentView();
  }, 150));

  container.querySelectorAll('[data-wiz-station]').forEach((btn) => {
    btn.addEventListener('click', () => {
      uiState.wizard.boardingStation = btn.dataset.wizStation;
      uiState.wizard.routeId = btn.dataset.wizRoute;
      renderCurrentView();
    });
  });

  container.querySelector('#btn-wiz-gps')?.addEventListener('click', () => {
    if (!navigator.geolocation) {
      showToast('GPS in diesem Browser nicht verfügbar – bitte Bahnhof tippen.', 'warn');
      return;
    }
    showToast('Ermittle nächsten Bahnhof lokal…');
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const { latitude, longitude } = pos.coords;
        let nearest = null;
        if (modules.sbb?.findNearestStation) {
          try {
            nearest = await modules.sbb.findNearestStation(latitude, longitude);
          } catch {
            nearest = null;
          }
        }
        if (!nearest) {
          const stops = getAllStops();
          stops.sort((a, b) => haversineKm(latitude, longitude, a.lat, a.lng) - haversineKm(latitude, longitude, b.lat, b.lng));
          nearest = stops[0];
        }
        if (nearest) {
          uiState.wizard.boardingStation = nearest.name;
          if (nearest.routeId) uiState.wizard.routeId = nearest.routeId;
          showToast(`Nächster Bahnhof erkannt: ${nearest.name}`);
          renderCurrentView();
        }
      },
      () => showToast('Standortfreigabe abgelehnt – wähle deinen Bahnhof manuell.', 'warn'),
      { timeout: 6000 }
    );
  });

  container.querySelectorAll('[data-wiz-train]').forEach((btn) => {
    btn.addEventListener('click', () => {
      uiState.wizard.trainId = btn.dataset.wizTrain;
      uiState.wizard.routeId = btn.dataset.wizRoute;
      renderCurrentView();
    });
  });

  container.querySelectorAll('[data-wiz-wagon]').forEach((btn) => {
    btn.addEventListener('click', () => {
      uiState.wizard.wagon = btn.dataset.wizWagon;
      renderCurrentView();
    });
  });

  container.querySelector('#wiz-gov-check')?.addEventListener('change', (e) => {
    uiState.wizard.governanceAccepted = e.target.checked;
    const finishBtn = container.querySelector('#btn-wiz-finish');
    if (finishBtn) finishBtn.disabled = !e.target.checked;
  });

  container.querySelector('#btn-wiz-prev')?.addEventListener('click', () => {
    if (uiState.wizard.step === 1) {
      uiState.wizard.started = false;
    } else {
      uiState.wizard.step -= 1;
    }
    renderCurrentView();
  });

  container.querySelector('#btn-wiz-next')?.addEventListener('click', async () => {
    if (uiState.wizard.step === 1 && !uiState.wizard.displayName.trim()) {
      showToast('Bitte gib einen Vornamen oder ein Kürzel ein.', 'warn');
      return;
    }
    uiState.wizard.step += 1;
    if (uiState.wizard.step === 4) {
      await fetchWizardDepartures(uiState.wizard.boardingStation);
    } else {
      renderCurrentView();
    }
  });

  container.querySelector('#btn-wiz-finish')?.addEventListener('click', async () => {
    if (!uiState.wizard.governanceAccepted) {
      showToast('Bitte stimme zuerst der Netiquette zu.', 'warn');
      return;
    }
    const wNow = uiState.wizard;
    const selectedTrainMeta = (wNow.departures || []).find((t) => t.id === wNow.trainId)
      || DEFAULT_TRAINS.find((t) => t.id === wNow.trainId)
      || null;
    try {
      await store.joinQuick({
        displayName: wNow.displayName,
        studyProgram: wNow.studyProgram,
        semester: wNow.semester,
        routeId: wNow.routeId,
        boardingStation: wNow.boardingStation,
        intent: wNow.intent,
        topic: wNow.topic,
        trainId: wNow.trainId,
        autoCheckIn: false
      });
      await store.checkInTrain(wNow.trainId, {
        intent: wNow.intent,
        wagon: wNow.wagon,
        topic: wNow.topic,
        boardingStation: wNow.boardingStation,
        trainMeta: selectedTrainMeta
      });
      uiState.activeTrainId = wNow.trainId;
      uiState.selectedRouteId = wNow.routeId;
      uiState.wizard.started = false;
      uiState.wizard.step = 1;
      showToast(`Willkommen an Bord, ${wNow.displayName}! 🚆`);
      navigate('heute');
    } catch (err) {
      showToast(`Fehler beim Speichern: ${err?.message || err}`, 'danger');
    }
  });
}

function computeTrainProgress(train, route) {
  if (modules.sbb?.computeTrainPosition) {
    const pos = modules.sbb.computeTrainPosition(train);
    return {
      pct: pos.progressPct,
      nextStop: pos.nextStop,
      minsToNext: pos.minsToNext,
      stops: route?.stops || ROUTES[0].stops
    };
  }
  const [depH, depM] = (train.departure || '07:07').split(':').map(Number);
  const [arrH, arrM] = (train.arrival || '08:12').split(':').map(Number);
  const depMin = depH * 60 + depM;
  const arrMin = arrH * 60 + arrM;
  const now = new Date();
  const nowMin = now.getHours() * 60 + now.getMinutes();

  let pct = 42;
  if (nowMin >= depMin && nowMin <= arrMin && arrMin > depMin) {
    pct = Math.round(((nowMin - depMin) / (arrMin - depMin)) * 100);
  }
  const stops = route?.stops || ROUTES[0].stops;
  const totalDur = train.durationMin || route?.durationMin || 65;
  const elapsed = Math.round((pct / 100) * totalDur);
  const nextStop = stops.find((s) => s.minOffset > elapsed) || stops[stops.length - 1];
  const minsToNext = Math.max(1, (nextStop?.minOffset || totalDur) - elapsed);

  return { pct, nextStop, minsToNext, stops };
}

function renderHeuteView(container) {
  const { me, state, currentUid } = uiState.snapshot;
  if (!me) {
    container.innerHTML = `
      <section class="card card--hero">
        <span class="card-kicker">Noch nicht eingecheckt</span>
        <h2 class="card-title" style="font-size:1.3rem;">Steig in deinen heutigen HSG-Zug ein</h2>
        <p class="card-subtitle">In 30 Sekunden siehst du, wer aus der HSG heute im selben Zug lernt oder redet.</p>
        <div class="btn-row" style="margin-top:14px;">
          <button type="button" class="btn btn--secondary" data-nav="#/join">🚆 Onboarding starten</button>
        </div>
      </section>
    `;
    return;
  }

  const allCheckins = state.checkins || {};
  // Alle verfügbaren Züge sammeln (Standardzüge + alle live eingecheckten SBB-Züge aus Firebase!)
  const trainsById = new Map(DEFAULT_TRAINS.map((t) => [t.id, t]));
  (uiState.wizard.departures || []).forEach((t) => {
    if (t?.id && !trainsById.has(t.id)) trainsById.set(t.id, t);
  });
  Object.entries(allCheckins).forEach(([tId, map]) => {
    if (trainsById.has(tId) || !map) return;
    const sample = Object.values(map)[0];
    if (!sample) return;
    const rObj = ROUTES.find((r) => r.id === sample.routeId) || ROUTES[0];
    trainsById.set(tId, {
      id: tId,
      routeId: rObj.id,
      line: sample.trainLine || rObj.primaryLine.split('/')[0].trim(),
      direction: 'Hinfahrt',
      from: sample.trainFrom || sample.boardingStation || rObj.stops[0].name,
      to: sample.trainTo || rObj.stops[rObj.stops.length - 1].name,
      departure: sample.trainDeparture || '07:07',
      arrival: sample.trainArrival || '08:12',
      durationMin: sample.durationMin || rObj.durationMin,
      defaultWagon: sample.wagon || rObj.defaultWagon,
      isRitualTrain: false,
      platform: sample.trainPlatform || ''
    });
  });

  // Nur überschreiben, wenn Nutzer nicht manuell einen anderen Zug im Dropdown gewählt hat
  let activeTrainId = uiState.activeTrainId;
  if (!uiState.manualTrainSelect) {
    for (const [tId, map] of Object.entries(allCheckins)) {
      if (map && map[currentUid]) {
        activeTrainId = tId;
        break;
      }
    }
  }
  if (!trainsById.has(activeTrainId)) {
    activeTrainId = DEFAULT_TRAINS[0].id;
  }
  uiState.activeTrainId = activeTrainId;

  const selectableTrains = Array.from(trainsById.values());
  const train = trainsById.get(activeTrainId) || DEFAULT_TRAINS[0];
  const route = ROUTES.find((r) => r.id === train.routeId) || ROUTES[0];
  const trainCheckinsMap = allCheckins[train.id] || {};
  const trainCheckins = Object.values(trainCheckinsMap);
  const myCheckin = trainCheckinsMap[currentUid] || null;

  const visibleCheckins = trainCheckins.filter((c) => c.visible !== false && c.intent !== 'mitfahren');
  const anonymousCount = trainCheckins.length - visibleCheckins.length;
  const learningCount = visibleCheckins.filter((c) => c.intent === 'lernen').length;
  const talkingCount = visibleCheckins.filter((c) => c.intent === 'reden').length;

  const { pct, nextStop, minsToNext, stops } = computeTrainProgress(train, route);
  const myFollows = state.socialGraph?.follows?.[currentUid] || {};
  const connections = state.socialGraph?.connections || {};

  const trainChannelId = `train:${train.id}`;
  const blocked = uiState.prefs.blockedUids || [];
  const trainMessages = Object.values(state.messages || {})
    .filter((m) => m.channelId === trainChannelId && !m.hidden && !blocked.includes(m.authorId))
    .sort((a, b) => a.createdAt - b.createdAt);

  const showNudge = uiState.prefs.nudgesEnabled && myCheckin && trainMessages.length === 0 && !uiState.snapshot.nudgePrefs?.muted;

  container.innerHTML = `
    <section class="card card--hero">
      <div class="card-head">
        <div>
          <span class="card-kicker">${escapeHtml(train.direction)} · ${escapeHtml(train.line)} · ${escapeHtml(train.platform || '')}</span>
          <h1 style="margin:2px 0 0; font-size:1.35rem;">${escapeHtml(train.departure)} ${escapeHtml(train.from)} → ${escapeHtml(train.to)}</h1>
          <p class="card-subtitle">Ankunft ${escapeHtml(train.arrival)} · ${train.durationMin} Min. · ${escapeHtml(myCheckin?.wagon || train.defaultWagon)}</p>
        </div>
        ${theoryChipHtml('bki_matrix', 'Matching')}
      </div>

      <div style="margin:14px 0 10px;">
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px; gap:8px; flex-wrap:wrap;">
          <span class="train-stop-pill">📍 Nächster Halt: ${escapeHtml(nextStop?.name || train.to)} (ca. ${minsToNext} Min.)</span>
          <strong style="font-size:0.84rem;">${pct}%</strong>
        </div>
        <div class="progress-track progress-track--dark">
          <div class="progress-fill" style="width:${pct}%"></div>
        </div>
        <div class="train-progress-stops">
          <span>${escapeHtml(stops[0]?.name || train.from)}</span>
          <span>${escapeHtml(stops[Math.floor(stops.length / 2)]?.name || '')}</span>
          <span>${escapeHtml(stops[stops.length - 1]?.name || train.to)}</span>
        </div>
      </div>

      <div class="btn-row" style="margin-top:12px;">
        ${myCheckin ? `
          <button type="button" class="btn btn--secondary btn--sm" id="btn-switch-intent">Absicht: ${escapeHtml(INTENTS[myCheckin.intent]?.label || myCheckin.intent)} ▾</button>
          <button type="button" class="btn btn--ghost btn--sm" style="color:#fff; border-color:rgba(255,255,255,0.35);" id="btn-checkout-train">Aussteigen</button>
        ` : `
          <button type="button" class="btn btn--secondary btn--sm" id="btn-quick-checkin">🚆 In diesen Zug einchecken</button>
        `}
        <select id="select-active-train" class="select" style="width:auto; min-height:36px; padding:4px 10px; font-size:0.8rem; color:var(--ink);">
          ${selectableTrains.map((t) => {
            const cnt = Object.keys(allCheckins[t.id] || {}).length;
            return `<option value="${escapeHtml(t.id)}" ${t.id === train.id ? 'selected' : ''}>${escapeHtml(t.departure)} ${escapeHtml(t.line)} (${escapeHtml(t.from)}→${escapeHtml(t.to)})${cnt ? ` · ${cnt}` : ''}</option>`;
          }).join('')}
        </select>
      </div>
    </section>

    <section class="card">
      <div class="card-head">
        <div>
          <span class="card-kicker">Heute in meinem Zug</span>
          <h2 class="card-title">${trainCheckins.length} Mitglieder an Bord</h2>
        </div>
        ${theoryChipHtml('privacy_design', 'Datenschutz')}
      </div>

      <div class="chip-group" style="margin-bottom:12px;">
        <span class="badge intent-lernen">📚 ${learningCount} lernen</span>
        <span class="badge intent-reden">☕ ${talkingCount} reden</span>
        <span class="badge intent-mitfahren">🎧 ${anonymousCount} nur mitfahren (anonym)</span>
      </div>

      <div class="member-list">
        ${visibleCheckins.length ? visibleCheckins.map((c) => {
          const user = state.users?.[c.uid] || { uid: c.uid, displayName: 'HSG-Mitglied', studyProgram: '', semester: '', role: 'novice' };
          const isMe = c.uid === currentUid;
          const isHost = user.role === 'host';
          const isFollowing = Boolean(myFollows[c.uid]);
          const conn = connections[pairId(currentUid, c.uid)];
          const connLabel = conn?.status === 'accepted' ? '✓ Vernetzt' : conn?.status === 'pending' ? '⏳ Angefragt' : '🤝 Vernetzen';
          const intentMeta = INTENTS[c.intent] || INTENTS.lernen;

          return `
            <article class="member-row">
              <div class="avatar" style="background:${avatarColor(user.uid)}">${escapeHtml(initials(user.displayName))}</div>
              <div class="member-info">
                <div class="member-name-row">
                  <span class="member-name">${escapeHtml(user.displayName)} ${isMe ? '(Du)' : ''}</span>
                  <span class="badge ${intentMeta.badgeClass}">${escapeHtml(intentMeta.label)}</span>
                  ${isHost ? '<span class="badge badge--sand">★ Host</span>' : ''}
                </div>
                <div class="member-meta">
                  ${escapeHtml(user.studyProgram || 'HSG')} ${user.semester ? `· ${user.semester}. Sem.` : ''}
                  ${c.topic ? `· <strong>${escapeHtml(c.topic)}</strong>` : ''}
                </div>
                <div class="member-meta">
                  🚉 steigt in <strong>${escapeHtml(c.boardingStation || train.from)}</strong> ein · ${escapeHtml(c.wagon || train.defaultWagon)}
                </div>
                ${!isMe ? `
                  <div class="member-actions">
                    ${c.intent === 'lernen' ? `<button type="button" class="btn btn--primary btn--sm" data-action="join-study" data-uid="${escapeHtml(c.uid)}">📚 Zum Lernen dazusetzen</button>` : ''}
                    <button type="button" class="btn btn--ghost btn--sm" data-action="connect-user" data-uid="${escapeHtml(c.uid)}">${connLabel}</button>
                    ${isHost ? `<button type="button" class="btn btn--ghost btn--sm" data-action="follow-host" data-uid="${escapeHtml(c.uid)}">${isFollowing ? '✓ Folge Host' : '+ Host folgen'}</button>` : ''}
                  </div>
                ` : ''}
              </div>
            </article>
          `;
        }).join('') : '<p style="color:var(--ink-muted); font-size:0.88rem;">Noch keine sichtbaren Mitpendelnden in diesem Zug – checke ein oder lade per Streckenchat ein.</p>'}
      </div>

      ${anonymousCount > 0 ? `
        <div class="card card--privacy" style="margin-top:12px; margin-bottom:0; padding:11px 13px;">
          <div style="font-size:0.83rem;">
            🎧 <strong>${anonymousCount} ${anonymousCount === 1 ? 'Mitglied fährt' : 'Mitglieder fahren'} anonym mit («Nur mitfahren»)</strong> – aus Datenschutzgründen nicht namentlich sichtbar, aber Teil deiner Strecke.
          </div>
        </div>
      ` : ''}
    </section>

    <section class="card">
      <div class="card-head">
        <div>
          <span class="card-kicker">Synchrone Kommunikation · Nur für diese Fahrt</span>
          <h2 class="card-title">Temporärer Zug-Chat (${escapeHtml(train.line)} ${escapeHtml(train.departure)})</h2>
        </div>
        ${theoryChipHtml('ai_bridge', 'KI-Brücke')}
      </div>

      ${showNudge ? `
        <div class="gov-item" style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:10px;">
          <small>💡 <strong>Sanfter Impuls:</strong> Schreib kurz deinen Wagen oder freien Platz – hilft Neuen beim Einstieg.</small>
          <button type="button" class="btn btn--ghost btn--sm" id="btn-dismiss-nudge">Ausblenden</button>
        </div>
      ` : ''}

      <div class="chip-group" style="margin-bottom:10px;">
        <button type="button" class="msg-action-btn" data-quick-chat="Bin im ${escapeHtml(myCheckin?.wagon || train.defaultWagon)} – am Vierertisch ist noch Platz!">+ Platz frei</button>
        <button type="button" class="msg-action-btn" data-quick-chat="Steige gleich in Winterthur zu – noch jemand am Lernen?">+ Einstieg Winterthur</button>
        <button type="button" class="msg-action-btn" data-quick-chat="Lust auf 10 Min. Kaffeepause nach Wil?">+ Kaffeepause Wil</button>
      </div>

      <div class="chat-feed" id="train-chat-feed">
        ${trainMessages.length
          ? trainMessages.map((m) => renderMessageCard(m, currentUid, me.role === 'host')).join('')
          : '<p style="font-size:0.85rem; color:var(--ink-muted); margin:6px 0;">Noch ruhig im Zug-Chat. Nutze einen 1-Tap-Impuls oder schreib kurz, in welchem Wagen du sitzt.</p>'
        }
      </div>

      ${renderTonePreviewBox('heute')}

      <form id="train-chat-form" class="chat-composer">
        <input id="train-chat-input" class="input" type="text" maxlength="500" placeholder="Nachricht an diesen Zug (z. B. Wagen, freier Platz)…" autocomplete="off">
        <button type="submit" class="btn btn--primary">Senden</button>
      </form>
    </section>
  `;

  container.querySelector('#select-active-train')?.addEventListener('change', (e) => {
    uiState.activeTrainId = e.target.value;
    uiState.manualTrainSelect = true;
    renderCurrentView();
  });

  container.querySelector('#btn-quick-checkin')?.addEventListener('click', async () => {
    try {
      await store.checkInTrain(train.id, { intent: me.intent, wagon: train.defaultWagon, topic: me.topic, boardingStation: me.boardingStation, trainMeta: train });
      uiState.manualTrainSelect = false;
      showToast(`In ${train.line} (${train.departure}) eingecheckt.`);
    } catch (err) {
      showToast(`Check-in fehlgeschlagen: ${err?.message || err}`, 'danger');
    }
  });

  container.querySelector('#btn-checkout-train')?.addEventListener('click', async () => {
    await store.checkOutTrain(train.id);
    showToast('Aus dem Zug ausgecheckt.');
  });

  container.querySelector('#btn-switch-intent')?.addEventListener('click', async () => {
    const order = ['lernen', 'reden', 'mitfahren'];
    const next = order[(order.indexOf(myCheckin.intent) + 1) % order.length];
    await store.updateProfile({ intent: next });
    showToast(`Absicht geändert: ${INTENTS[next].label}`);
  });

  container.querySelector('#btn-dismiss-nudge')?.addEventListener('click', () => {
    store.recordNudgeInteraction('heute_first_msg', 'dismissed');
    uiState.prefs.nudgesEnabled = false;
    savePrefs();
    renderCurrentView();
  });

  container.querySelectorAll('[data-action="join-study"]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      await store.joinStudyCompanion(train.id, btn.dataset.uid);
      showToast('Zum Lernen dazugesetzt & kurze Info gesendet! 📚');
    });
  });

  container.querySelectorAll('[data-action="connect-user"]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      await store.requestConnection(btn.dataset.uid);
      showToast('Verbindungsanfrage im Freundschaftsgraph gesendet.');
    });
  });

  container.querySelectorAll('[data-action="follow-host"]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const nowFollowing = await store.toggleFollowHost(btn.dataset.uid);
      showToast(nowFollowing ? 'Du folgst diesem Streckenhost (Audiencegraph).' : 'Host nicht mehr gefolgt.');
    });
  });

  container.querySelectorAll('[data-quick-chat]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      await store.sendMessage({ channelId: trainChannelId, routeId: train.routeId, text: btn.dataset.quickChat, category: 'checkin' });
    });
  });

  bindChatInteractions(container, 'train-chat-form', 'train-chat-input', 'heute', trainChannelId, train.routeId);
}

function renderKarteView(container) {
  const { metrics } = uiState.snapshot;
  const f = uiState.mapFilters;

  const existingMap = container.querySelector('#leaflet-map');
  if (existingMap) {
    const statEl = container.querySelector('#map-active-stat');
    if (statEl) {
      statEl.textContent = `${metrics.totalCheckins} aktiv · 🇨🇭 swisstopo & BAV · 🔒 Kein GPS`;
    }
    container.querySelectorAll('[data-map-filter]').forEach((btn) => {
      btn.classList.toggle('active', Boolean(f[btn.dataset.mapFilter]));
    });
    const styleBtn = container.querySelector('#btn-map-style');
    if (styleBtn) {
      styleBtn.textContent = f.mapStyle === 'farbe' ? '🇨🇭 swisstopo Farbe' : '🇨🇭 swisstopo Grau';
    }
    modules.map?.updateMapState?.('leaflet-map', uiState.snapshot, f);
    return;
  }

  container.innerHTML = `
    <div class="map-view-wrap">
      <div id="leaflet-map" class="map-canvas" aria-label="Interaktive Schweizer Bahn- und Pendlerkarte"></div>

      <div class="map-overlay-top">
        <div class="map-topbar-card glass-surface">
          <div>
            <strong style="font-size:0.9rem;">HSG Pendlerkarte</strong>
            <div id="map-active-stat" style="font-size:0.73rem; color:var(--ink-muted);">
              ${metrics.totalCheckins} aktiv · 🇨🇭 swisstopo &amp; BAV · 🔒 Kein GPS
            </div>
          </div>
          <div class="btn-row">
            ${theoryChipHtml('privacy_design', 'Kein GPS')}
            <button type="button" class="btn btn--ghost btn--sm" id="btn-map-pilot">Pilot</button>
            <button type="button" class="btn btn--ghost btn--sm" id="btn-map-overview">CH</button>
          </div>
        </div>

        <div class="map-filters">
          <button type="button" class="map-filter-btn ${f.membersOnly ? 'active' : ''}" data-map-filter="membersOnly">👥 Mitglieder</button>
          <button type="button" class="map-filter-btn ${f.demoCommuters ? 'active' : ''}" data-map-filter="demoCommuters">✨ Demo</button>
          <button type="button" class="map-filter-btn ${f.railNetwork ? 'active' : ''}" data-map-filter="railNetwork">🚆 BAV-Bahnnetz</button>
          <button type="button" class="map-filter-btn" id="btn-map-style">${f.mapStyle === 'farbe' ? '🇨🇭 swisstopo Farbe' : '🇨🇭 swisstopo Grau'}</button>
        </div>
      </div>

      <div class="map-zoom-controls">
        <button type="button" class="map-zoom-btn" data-map-zoom="in" data-map-target="leaflet-map" aria-label="Hineinzoomen">+</button>
        <button type="button" class="map-zoom-btn" data-map-zoom="out" data-map-target="leaflet-map" aria-label="Herauszoomen">−</button>
      </div>

      <div class="map-legend glass-surface">
        <strong>Legende</strong>
        <div class="legend-row"><span class="legend-dot" style="background:#0f5c32"></span> Lernen (sichtbar)</div>
        <div class="legend-row"><span class="legend-dot" style="background:#7ba7b3"></span> Reden / Austausch</div>
        <div class="legend-row"><span class="legend-dot" style="background:#8f8470"></span> Anonym (nur Zähler)</div>
      </div>
    </div>
  `;

  container.querySelectorAll('[data-map-filter]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const key = btn.dataset.mapFilter;
      uiState.mapFilters[key] = !uiState.mapFilters[key];
      if (key === 'membersOnly' && uiState.mapFilters.membersOnly) {
        uiState.mapFilters.demoCommuters = false;
      }
      modules.map?.setMapFilters?.('leaflet-map', uiState.mapFilters);
      renderKarteView(container);
    });
  });

  container.querySelector('#btn-map-style')?.addEventListener('click', () => {
    uiState.mapFilters.mapStyle = uiState.mapFilters.mapStyle === 'farbe' ? 'grau' : 'farbe';
    modules.map?.setMapFilters?.('leaflet-map', uiState.mapFilters);
    renderKarteView(container);
  });

  container.querySelector('#btn-map-pilot')?.addEventListener('click', () => {
    modules.map?.focusMapView?.('leaflet-map', 'pilot');
  });

  container.querySelector('#btn-map-overview')?.addEventListener('click', () => {
    modules.map?.focusMapView?.('leaflet-map', 'overview');
  });

  requestAnimationFrame(() => mountCorridorMap('leaflet-map', false));
}

function mountCorridorMap(elementId, isDark) {
  const el = document.getElementById(elementId);
  if (!el) return;

  if (modules.map?.initMap) {
    const mapFilters = isDark
      ? { membersOnly: false, demoCommuters: true, railNetwork: true, mapStyle: 'grau' }
      : uiState.mapFilters;
    modules.map.initMap(elementId, {
      dark: isDark,
      filters: mapFilters,
      snapshot: uiState.snapshot
    });
    return;
  }

  if (typeof window.L !== 'undefined') {
    if (el._ccFallbackMap) {
      el._ccFallbackMap.invalidateSize();
      return;
    }
    const map = window.L.map(el, { zoomControl: !isDark }).setView([47.43, 8.95], 10);
    el._ccFallbackMap = map;
    ROUTES.forEach((route) => {
      const latlngs = route.stops.map((s) => [s.lat, s.lng]);
      window.L.polyline(latlngs, {
        color: route.isPilot ? '#0f5c32' : '#7ba7b3',
        weight: route.isPilot ? 5 : 3,
        dashArray: route.isPilot ? null : '6 6'
      }).addTo(map);
      route.stops.forEach((s) => {
        window.L.circleMarker([s.lat, s.lng], {
          radius: 6,
          color: '#ffffff',
          weight: 2,
          fillColor: route.isPilot ? '#0f5c32' : '#7ba7b3',
          fillOpacity: 1
        }).bindPopup(`<strong>${escapeHtml(s.name)}</strong><br>${escapeHtml(route.name)}`).addTo(map);
      });
    });
  } else {
    el.innerHTML = `
      <div style="height:100%; display:flex; align-items:center; justify-content:center; padding:24px; text-align:center; color:${isDark ? '#cfe2d8' : '#35483e'};">
        <div>
          <div style="font-size:2rem; margin-bottom:6px;">🗺️</div>
          <strong>Korridorkarte bereit</strong>
          <p style="font-size:0.84rem; opacity:0.8; max-width:340px;">Lege <code>vendor/leaflet/leaflet.js</code> ab, um das interaktive Schienennetz live zu rendern.</p>
        </div>
      </div>
    `;
  }
}

function renderStreckeView(container) {
  const { me, state, metrics, currentUid } = uiState.snapshot;
  const route = ROUTES.find((r) => r.id === uiState.selectedRouteId) || ROUTES[0];
  const routeChannelId = `route:${route.id}`;
  const blocked = uiState.prefs.blockedUids || [];

  const routeRituals = Object.values(state.rituals || {}).filter((r) => r.routeId === route.id);
  const routeEvents = Object.values(state.events || {}).filter((e) => e.routeId === route.id);
  const routeMessages = Object.values(state.messages || {})
    .filter((m) => m.channelId === routeChannelId && !m.hidden && !blocked.includes(m.authorId))
    .sort((a, b) => a.createdAt - b.createdAt);

  const routeUsersCount = metrics.routesCount[route.id] || 0;
  const routeHostsCount = Object.values(state.users || {}).filter((u) => u.routeId === route.id && u.role === 'host').length;

  container.innerHTML = `
    <section class="card">
      <div class="card-head">
        <div>
          <span class="card-kicker">Streckengruppe · ${route.isPilot ? 'Pilotstrecke HS26' : 'Wachstumsachse'}</span>
          <h1 class="card-title" style="font-size:1.25rem;">${escapeHtml(route.name)}</h1>
          <p class="card-subtitle">${routeUsersCount} Mitglieder · ${routeHostsCount} Streckenhost(s) · ${escapeHtml(route.primaryLine)}</p>
        </div>
        ${theoryChipHtml('personas_90_9_1', 'Kritische Masse')}
      </div>

      <div class="chip-group" style="margin-bottom:14px;">
        ${ROUTES.map((r) => `
          <button type="button" class="choice-chip ${r.id === route.id ? 'active' : ''}" data-select-route="${r.id}">
            ${escapeHtml(r.shortName)} ${r.isPilot ? '★' : ''}
          </button>
        `).join('')}
      </div>

      <div style="padding:12px; border-radius:var(--radius-md); background:#f8f5ee; border:1px solid var(--border);">
        <div style="display:flex; justify-content:space-between; font-size:0.84rem; margin-bottom:6px;">
          <span><strong>Kritische Masse</strong> (Ziel: ${metrics.criticalMassTarget} Pendelnde)</span>
          <strong>${metrics.totalUsers} / ${metrics.criticalMassTarget} (${metrics.criticalMassPct}%)</strong>
        </div>
        <div class="progress-track">
          <div class="progress-fill" style="width:${metrics.criticalMassPct}%"></div>
        </div>
        <div style="display:flex; justify-content:space-between; flex-wrap:wrap; gap:6px; margin-top:8px; font-size:0.75rem; color:var(--ink-muted);">
          <span>Harter Kern (Hosts): <strong>${metrics.tierPct.creator}%</strong></span>
          <span>Mitpendelnde: <strong>${metrics.tierPct.contributor}%</strong></span>
          <span>Beobachter/Lurker: <strong>${metrics.tierPct.lurker}%</strong></span>
        </div>
      </div>
    </section>

    <section class="card card--sand">
      <div class="card-head">
        <div>
          <span class="card-kicker">Wöchentliches Ritual</span>
          <h2 class="card-title">Fester Lernzug auf deiner Strecke</h2>
        </div>
        ${theoryChipHtml('purpose', 'Rituale')}
      </div>
      ${routeRituals.length ? routeRituals.map((rit) => {
        const count = Object.keys(rit.participants || {}).length;
        const joined = Boolean(rit.participants?.[currentUid]);
        return `
          <div>
            <div style="font-weight:750; font-size:0.98rem;">🚆 ${escapeHtml(rit.title)}</div>
            <div style="font-size:0.82rem; color:var(--ink-muted); margin:3px 0 6px;">
              ${escapeHtml(rit.schedule)} · ${escapeHtml(rit.wagon)} · Host: <strong>${escapeHtml(rit.hostName)}</strong>
            </div>
            <p style="margin:0 0 10px; font-size:0.86rem;">${escapeHtml(rit.description)}</p>
            <div style="display:flex; align-items:center; justify-content:space-between; gap:8px; flex-wrap:wrap;">
              <span class="badge badge--primary">${count} regelmäßig dabei</span>
              <button type="button" class="btn ${joined ? 'btn--ghost' : 'btn--primary'} btn--sm" data-toggle-ritual="${escapeHtml(rit.id)}">
                ${joined ? '✓ Dabei (abmelden)' : '+ Fester Lernzug beitreten'}
              </button>
            </div>
          </div>
        `;
      }).join('') : '<p style="font-size:0.86rem; color:var(--ink-muted); margin:0;">Auf dieser Achse startet das erste Lernzug-Ritual, sobald 10 Pendelnde auf der Warteliste stehen.</p>'}
    </section>

    <section class="card">
      <div class="card-head">
        <div>
          <span class="card-kicker">Von Online zu Offline · Bindeglied</span>
          <h2 class="card-title">Nächster Strecken-Stammtisch</h2>
        </div>
        ${theoryChipHtml('bki_matrix', 'Event-RSVP')}
      </div>
      ${routeEvents.length ? routeEvents.map((ev) => {
        const rsvps = ev.rsvps || {};
        const goingCount = Object.values(rsvps).filter((v) => v === 'going').length;
        const maybeCount = Object.values(rsvps).filter((v) => v === 'maybe').length;
        const myRsvp = rsvps[currentUid] || null;
        return `
          <div>
            <div style="font-weight:750;">☕ ${escapeHtml(ev.title)}</div>
            <div style="font-size:0.82rem; color:var(--ink-muted); margin:3px 0 6px;">
              📅 ${escapeHtml(ev.dateLabel)} · 📍 ${escapeHtml(ev.location)}
            </div>
            <p style="margin:0 0 10px; font-size:0.86rem;">${escapeHtml(ev.description)}</p>
            <div class="btn-row" style="align-items:center; justify-content:space-between;">
              <span class="badge">${goingCount} zugesagt · ${maybeCount} vielleicht</span>
              <div class="btn-row">
                <button type="button" class="btn ${myRsvp === 'going' ? 'btn--primary' : 'btn--ghost'} btn--sm" data-rsvp-event="${ev.id}" data-rsvp-val="${myRsvp === 'going' ? '' : 'going'}">Ich komme</button>
                <button type="button" class="btn ${myRsvp === 'maybe' ? 'btn--secondary' : 'btn--ghost'} btn--sm" data-rsvp-event="${ev.id}" data-rsvp-val="${myRsvp === 'maybe' ? '' : 'maybe'}">Vielleicht</button>
              </div>
            </div>
          </div>
        `;
      }).join('') : '<p style="font-size:0.86rem; color:var(--ink-muted); margin:0;">Noch kein Stammtisch für diese Achse geplant – übernimm als Host die erste Kaffeerunde!</p>'}
    </section>

    <section class="card">
      <div class="card-head">
        <div>
          <span class="card-kicker">Asynchroner Austausch · Streckengruppe</span>
          <h2 class="card-title">Streckenchat ${escapeHtml(route.shortName)}</h2>
        </div>
        ${theoryChipHtml('ai_bridge', 'KI-Brücke')}
      </div>

      <div class="chat-feed" id="route-chat-feed">
        ${routeMessages.length
          ? routeMessages.map((m) => renderMessageCard(m, currentUid, me?.role === 'host')).join('')
          : '<p style="font-size:0.86rem; color:var(--ink-muted);">Noch keine Beiträge auf dieser Strecke.</p>'
        }
      </div>

      ${renderTonePreviewBox('strecke')}

      <form id="route-chat-form" class="chat-composer">
        <input id="route-chat-input" class="input" type="text" maxlength="500" placeholder="Frage, Wagen-Tipp oder Lernzug-Einladung schreiben…" autocomplete="off">
        <button type="submit" class="btn btn--primary">Senden</button>
      </form>
    </section>

    <section class="card">
      <div class="card-head">
        <div>
          <span class="card-kicker">Skalierung · Demand-Test</span>
          <h2 class="card-title">Warteliste für weitere Pendelachsen</h2>
        </div>
        ${theoryChipHtml('personas_90_9_1', 'Netzwerkeffekte')}
      </div>
      <p class="card-subtitle" style="margin-bottom:10px;">Wir starten fokussiert auf Zürich–St. Gallen. Melde Interesse für deine Achse, damit wir dort als Nächstes Hosts aktivieren.</p>
      ${WAITLIST_AXES.map((ax) => {
        const voted = uiState.waitlistVoted.includes(ax.id);
        const total = ax.baseVotes + (voted ? 1 : 0);
        return `
          <div class="waitlist-row">
            <div>
              <div style="font-weight:650; font-size:0.88rem;">${escapeHtml(ax.label)}</div>
              <small style="color:var(--ink-muted);">${total} HSG-Studierende interessiert</small>
            </div>
            <button type="button" class="btn ${voted ? 'btn--primary' : 'btn--ghost'} btn--sm" data-waitlist-id="${ax.id}">
              ${voted ? '✓ Gemerkt' : '+ Interesse'}
            </button>
          </div>
        `;
      }).join('')}
    </section>

    <section class="card">
      <div class="card-head">
        <div>
          <span class="card-kicker">Community Governance</span>
          <h2 class="card-title">Netiquette &amp; Spielregeln</h2>
        </div>
        ${theoryChipHtml('moderation_governance', 'Governance')}
      </div>
      ${GOVERNANCE_RULES.map((g) => `
        <div class="gov-item">
          <strong>${escapeHtml(g.title)}</strong>
          <div style="font-size:0.83rem; color:var(--ink-muted); margin-top:2px;">${escapeHtml(g.summary)}</div>
        </div>
      `).join('')}
    </section>
  `;

  container.querySelectorAll('[data-select-route]').forEach((btn) => {
    btn.addEventListener('click', () => {
      uiState.selectedRouteId = btn.dataset.selectRoute;
      renderCurrentView();
    });
  });

  container.querySelectorAll('[data-toggle-ritual]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      if (!me) { navigate('join'); return; }
      const joined = await store.toggleRitualRsvp(btn.dataset.toggleRitual);
      showToast(joined ? 'Du bist im wöchentlichen Lernzug dabei! 🚆' : 'Vom Lernzug abgemeldet.');
    });
  });

  container.querySelectorAll('[data-rsvp-event]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      if (!me) { navigate('join'); return; }
      const val = btn.dataset.rsvpVal || null;
      await store.setEventRsvp(btn.dataset.rsvpEvent, val);
      showToast(val === 'going' ? 'Zusage für den Stammtisch gespeichert ☕' : val === 'maybe' ? 'Als «Vielleicht» markiert.' : 'RSVP entfernt.');
    });
  });

  container.querySelectorAll('[data-waitlist-id]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.waitlistId;
      if (uiState.waitlistVoted.includes(id)) {
        uiState.waitlistVoted = uiState.waitlistVoted.filter((x) => x !== id);
      } else {
        uiState.waitlistVoted.push(id);
        showToast('Interesse für diese Achse vorgemerkt!');
      }
      localStorage.setItem(WAITLIST_KEY, JSON.stringify(uiState.waitlistVoted));
      renderCurrentView();
    });
  });

  bindChatInteractions(container, 'route-chat-form', 'route-chat-input', 'strecke', routeChannelId, route.id);
}

function renderMessageCard(m, currentUid, isHost) {
  const isMe = m.authorId === currentUid;
  const isAi = Boolean(m.isAi);
  const isMod = m.category === 'moderation';
  const roleLabel = isAi ? 'KI-Brücke' : getRoleMeta(m.authorRole).label;
  const thumbsCount = Object.keys(m.reactions?.['👍'] || {}).length;
  const thumbsActive = Boolean(m.reactions?.['👍']?.[currentUid]);

  return `
    <article class="chat-msg ${isMe ? 'chat-msg--me' : ''} ${isAi ? 'chat-msg--ai' : ''} ${isMod ? 'chat-msg--mod' : ''}">
      <div class="chat-msg-head">
        <span class="chat-msg-author">
          ${escapeHtml(m.authorName)}
          <span class="badge ${isAi ? 'badge--ai' : m.authorRole === 'host' ? 'badge--sand' : ''}" style="padding:2px 7px; font-size:0.68rem;">${escapeHtml(roleLabel)}</span>
        </span>
        <span class="chat-msg-time">${formatTime(m.createdAt)}</span>
      </div>
      <p class="chat-msg-text">${escapeHtml(m.text)}</p>
      ${isAi ? `<div class="chat-ai-disclosure">⚖️ ${escapeHtml(m.aiDisclosure || AI_BRIDGE_POLICY.article50Disclosure)}</div>` : ''}
      <div class="chat-msg-footer">
        <button type="button" class="msg-action-btn ${thumbsActive ? 'active' : ''}" data-msg-react="${escapeHtml(m.id)}">👍 ${thumbsCount || ''}</button>
        ${!isAi ? `<button type="button" class="msg-action-btn" data-msg-bridge="${escapeHtml(m.id)}" title="KI als Brücke (verknüpft passende Mitglieder)">🌉 KI-Brücke</button>` : ''}
        ${!isMe && !isAi ? `<button type="button" class="msg-action-btn" data-msg-report="${escapeHtml(m.id)}">🚩 Melden / Blockieren</button>` : ''}
        ${isHost && !isAi ? `<button type="button" class="msg-action-btn" data-msg-mod="${escapeHtml(m.id)}">🛡️ Moderieren</button>` : ''}
      </div>
    </article>
  `;
}

function renderTonePreviewBox(scope) {
  const preview = uiState.tonePreview[scope];
  if (!preview || !preview.flagged) return '';
  return `
    <div class="tone-warning-box">
      <strong>🤝 Kurzer Ton-Check (KI als Stellvertreter · Argyle et al. 2023):</strong>
      <div style="margin:4px 0;">${escapeHtml(preview.reason)}</div>
      <div style="background:#fff; padding:8px; border-radius:8px; margin:6px 0; font-style:italic;">«${escapeHtml(preview.suggestion)}»</div>
      <div class="btn-row">
        <button type="button" class="btn btn--primary btn--sm" data-tone-accept="${scope}">Ruhigere Fassung senden</button>
        <button type="button" class="btn btn--ghost btn--sm" data-tone-send-raw="${scope}">Original trotzdem senden</button>
      </div>
    </div>
  `;
}

function bindChatInteractions(container, formId, inputId, scope, channelId, routeId) {
  const form = container.querySelector(`#${formId}`);
  const input = container.querySelector(`#${inputId}`);

  form?.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!uiState.snapshot.me) {
      showToast('Bitte erst kurz im Onboarding beitreten.', 'warn');
      navigate('join');
      return;
    }
    const text = (input?.value || '').trim();
    if (!text) return;

    const check = store.previewMessageTone(text);
    if (check.flagged) {
      uiState.tonePreview[scope] = { ...check, originalText: text };
      renderCurrentView();
      return;
    }

    try {
      await store.sendMessage({ channelId, routeId, text });
      if (input) input.value = '';
    } catch (err) {
      showToast(`Nachricht nicht gesendet (${err?.code || err?.message || 'Firebase-Fehler'})`, 'danger');
    }
  });

  container.querySelector(`[data-tone-accept="${scope}"]`)?.addEventListener('click', async () => {
    const p = uiState.tonePreview[scope];
    if (!p) return;
    uiState.tonePreview[scope] = null;
    await store.sendMessage({ channelId, routeId, text: p.suggestion, acceptedToneSuggestion: true });
    showToast('Konstruktive Fassung gesendet.');
  });

  container.querySelector(`[data-tone-send-raw="${scope}"]`)?.addEventListener('click', async () => {
    const p = uiState.tonePreview[scope];
    if (!p) return;
    uiState.tonePreview[scope] = null;
    await store.sendMessage({ channelId, routeId, text: p.originalText });
  });

  container.querySelectorAll('[data-msg-react]').forEach((btn) => {
    btn.addEventListener('click', () => store.toggleReaction(btn.dataset.msgReact, '👍'));
  });

  container.querySelectorAll('[data-msg-bridge]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      await store.triggerAiBridge(btn.dataset.msgBridge);
      showToast('KI-Brücke hat ein passendes Mitglied verknüpft und zieht sich zurück.');
    });
  });

  container.querySelectorAll('[data-msg-report]').forEach((btn) => {
    btn.addEventListener('click', () => openReportBlockModal(btn.dataset.msgReport));
  });

  container.querySelectorAll('[data-msg-mod]').forEach((btn) => {
    btn.addEventListener('click', () => openModerationModal(btn.dataset.msgMod));
  });
}

function openReportBlockModal(msgId) {
  const msg = uiState.snapshot.state.messages?.[msgId];
  if (!msg) return;
  openAppModal({
    title: 'Beitrag melden oder Person blockieren',
    bodyHtml: `
      <p style="margin-top:0; color:var(--ink-muted);">Beitrag von <strong>${escapeHtml(msg.authorName)}</strong>: «${escapeHtml(msg.text.slice(0, 120))}»</p>
      <div class="field">
        <label for="report-reason">Grund für Meldung an Streckenhosts</label>
        <select id="report-reason" class="select">
          <option value="Persönlicher Angriff / Netiquette-Verstoss">Persönlicher Angriff / Netiquette-Verstoss</option>
          <option value="Unerwünschte Kontaktaufnahme trotz Ruhe-Signal">Unerwünschte Kontaktaufnahme trotz Ruhe-Signal</option>
          <option value="Urheberrechtlich geschütztes Material">Urheberrechtlich geschütztes Material</option>
          <option value="Spam / Off-Topic">Spam / Off-Topic</option>
        </select>
      </div>
      <small style="color:var(--ink-muted);">Blockierte Personen werden sofort für dich ausgeblendet und können im Profil wieder freigegeben werden.</small>
    `,
    footerHtml: `
      <button type="button" class="btn btn--ghost" id="btn-do-block">🚫 Person für mich blockieren</button>
      <button type="button" class="btn btn--danger" id="btn-do-report">🚩 An Host melden</button>
    `,
    onMount: (modal) => {
      modal.querySelector('#btn-do-report')?.addEventListener('click', async () => {
        const reason = modal.querySelector('#report-reason')?.value || 'Netiquette';
        await store.reportMessage(msgId, reason);
        closeModal('app-modal');
        showToast('Meldung an die Streckenhosts übermittelt.');
      });
      modal.querySelector('#btn-do-block')?.addEventListener('click', () => {
        if (!uiState.prefs.blockedUids.includes(msg.authorId)) {
          uiState.prefs.blockedUids.push(msg.authorId);
          savePrefs();
        }
        closeModal('app-modal');
        showToast(`${msg.authorName} wurde für dich ausgeblendet.`);
        renderCurrentView();
      });
    }
  });
}

function openModerationModal(msgId) {
  const msg = uiState.snapshot.state.messages?.[msgId];
  if (!msg) return;
  openAppModal({
    title: 'Empowerment-Moderation (Ziegele & Heinbach 2021)',
    bodyHtml: `
      <p style="margin-top:0; font-size:0.86rem; color:var(--ink-muted);">Wähle einen bestärkenden Moderationsstil oder verbirg den Beitrag mit transparenter Begründung (Jhaver et al. 2019):</p>
      <div class="field">
        <label for="mod-style">Moderationsstil</label>
        <select id="mod-style" class="select">
          ${Object.values(MODERATION_STYLES).map((s) => `<option value="${s.id}">${escapeHtml(s.label)}</option>`).join('')}
        </select>
      </div>
      <div class="field">
        <label for="mod-note">Antwort / Begründung</label>
        <textarea id="mod-note" class="textarea">${escapeHtml(MODERATION_STYLES.social_integrative.template)}</textarea>
      </div>
    `,
    footerHtml: `
      <button type="button" class="btn btn--danger btn--sm" id="btn-mod-hide">Beitrag verbergen</button>
      <button type="button" class="btn btn--primary btn--sm" id="btn-mod-empower">Bestärkend kommentieren</button>
    `,
    onMount: (modal) => {
      const sel = modal.querySelector('#mod-style');
      const note = modal.querySelector('#mod-note');
      sel?.addEventListener('change', () => {
        const s = MODERATION_STYLES[sel.value];
        if (s && note) note.value = s.template;
      });
      modal.querySelector('#btn-mod-empower')?.addEventListener('click', async () => {
        await store.moderateMessage(msgId, { styleId: sel.value, action: 'empower', customNote: note.value });
        closeModal('app-modal');
        showToast('Empowerment-Moderation gepostet.');
      });
      modal.querySelector('#btn-mod-hide')?.addEventListener('click', async () => {
        await store.moderateMessage(msgId, { styleId: sel.value, action: 'hide', customNote: note.value });
        closeModal('app-modal');
        showToast('Beitrag mit Begründung verborgen.');
      });
    }
  });
}

function renderProfilView(container) {
  const { me, state, currentUid } = uiState.snapshot;
  if (!me) {
    navigate('join');
    return;
  }

  const stage = computeLifecycleStage(me);
  const stats = me.systemProfile || {};
  const myFollows = Object.keys(state.socialGraph?.follows?.[currentUid] || {});
  const myConnections = Object.values(state.socialGraph?.connections || {})
    .filter((c) => (c.a === currentUid || c.b === currentUid) && c.status === 'accepted');

  const stages = [
    { key: 'peripheral', num: 1, title: 'Peripheral', sub: 'Beobachter' },
    { key: 'inbound', num: 2, title: 'Inbound', sub: 'Neu dabei' },
    { key: 'insider', num: 3, title: 'Insider', sub: 'Mitpendelnd' },
    { key: 'veteran', num: 4, title: 'Veteran', sub: 'Streckenhost' }
  ];

  container.innerHTML = `
    <section class="card">
      <div class="card-head">
        <div style="display:flex; align-items:center; gap:12px;">
          <div class="avatar" style="width:52px; height:52px; font-size:1.05rem; background:${avatarColor(me.uid)}">${escapeHtml(initials(me.displayName))}</div>
          <div>
            <h1 class="card-title" style="font-size:1.2rem;">${escapeHtml(me.displayName)}</h1>
            <div style="font-size:0.82rem; color:var(--ink-muted);">
              ${escapeHtml(me.studyProgram)} · ${me.semester}. Sem. · <span class="badge badge--primary" style="padding:2px 8px;">✓ HSG-Login</span>
            </div>
          </div>
        </div>
        ${theoryChipHtml('lifecycle', 'Life Cycle')}
      </div>

      <div style="margin-top:10px;">
        <span class="card-kicker">Membership Life Cycle (Hinchcliffe / VL02)</span>
        <div class="lifecycle-track">
          ${stages.map((s) => `
            <div class="lifecycle-step ${s.num < stage.step ? 'done' : s.num === stage.step ? 'current' : ''}">
              <div>${s.title}</div>
              <small style="opacity:0.8;">${s.sub}</small>
            </div>
          `).join('')}
        </div>
        ${me.role !== 'host' ? `
          <button type="button" class="btn btn--secondary btn--sm btn--block" id="btn-become-host">★ Als Streckenhost mithelfen (Lernzüge &amp; Moderation)</button>
        ` : `<div class="badge badge--sand">★ Du bist aktiver Streckenhost auf deiner Achse</div>`}
      </div>
    </section>

    <section class="card">
      <div class="card-head">
        <div>
          <span class="card-kicker">Profilebenen 1 &amp; 2 · Persönlich &amp; Öffentlich</span>
          <h2 class="card-title">Mein Pendelprofil</h2>
        </div>
        ${theoryChipHtml('profile_levels', '3 Ebenen')}
      </div>

      <form id="profile-edit-form">
        <div class="field">
          <label for="prof-name">Anzeigename</label>
          <input id="prof-name" class="input" type="text" maxlength="40" value="${escapeHtml(me.displayName)}">
        </div>
        <div class="field">
          <label for="prof-route">Meine Stammstrecke</label>
          <select id="prof-route" class="select">
            ${ROUTES.map((r) => `<option value="${r.id}" ${me.routeId === r.id ? 'selected' : ''}>${escapeHtml(r.name)}</option>`).join('')}
          </select>
        </div>
        <div class="field">
          <label>Pendeltage</label>
          <div class="chip-group">
            ${WEEKDAYS.map((d) => `
              <button type="button" class="choice-chip ${(me.commuteDays || []).includes(d) ? 'active' : ''}" data-prof-day="${d}">${d}</button>
            `).join('')}
          </div>
        </div>
        <div style="display:grid; grid-template-columns:1fr 1fr; gap:10px;">
          <div class="field">
            <label for="prof-out">Hinfahrt</label>
            <input id="prof-out" class="input" type="time" value="${escapeHtml(me.outboundTime || '07:07')}">
          </div>
          <div class="field">
            <label for="prof-ret">Rückfahrt</label>
            <input id="prof-ret" class="input" type="time" value="${escapeHtml(me.returnTime || '16:53')}">
          </div>
        </div>
        <div class="field">
          <label for="prof-intent">Öffentliche Absicht im Zug</label>
          <select id="prof-intent" class="select">
            ${Object.values(INTENTS).map((i) => `<option value="${i.id}" ${me.intent === i.id ? 'selected' : ''}>${escapeHtml(i.label)} – ${escapeHtml(i.description)}</option>`).join('')}
          </select>
        </div>
        <div class="field">
          <label for="prof-topic">Öffentliches Lernthema / Kurs</label>
          <input id="prof-topic" class="input" type="text" maxlength="80" value="${escapeHtml(me.topic || '')}" placeholder="z. B. Corporate Finance, Statistik">
        </div>
        <button type="submit" class="btn btn--primary btn--block">Pendelprofil speichern</button>
      </form>
    </section>

    <section class="card">
      <div class="card-head">
        <div>
          <span class="card-kicker">Profilebene 3 · System-Profil (transparent einsehbar)</span>
          <h2 class="card-title">Aktivität &amp; Social Graph</h2>
        </div>
        ${theoryChipHtml('nudging', 'Nudging')}
      </div>

      ${uiState.prefs.gamificationEnabled ? `
        <div class="stats-mini-grid" style="margin-bottom:12px;">
          <div class="stats-mini-box">
            <span class="stats-mini-val">${stats.sharedRides || 0}</span>
            <span class="stats-mini-lbl">Gemeinsame Fahrten</span>
          </div>
          <div class="stats-mini-box">
            <span class="stats-mini-val">${stats.streakWeeks || 1} Wo.</span>
            <span class="stats-mini-lbl">Pendel-Rhythmus (abschaltbar)</span>
          </div>
          <div class="stats-mini-box">
            <span class="stats-mini-val">${myConnections.length}</span>
            <span class="stats-mini-lbl">Freundschaftsgraph (wechselseitig)</span>
          </div>
          <div class="stats-mini-box">
            <span class="stats-mini-val">${myFollows.length}</span>
            <span class="stats-mini-lbl">Audiencegraph (Hosts gefolgt)</span>
          </div>
        </div>
      ` : `
        <p style="font-size:0.86rem; color:var(--ink-muted); margin:0 0 10px;">
          Gamification &amp; Streaks sind pausiert (bewusste Entscheidung gegen Addictive Design). Vernetzungen: ${myConnections.length} gegenseitig, ${myFollows.length} Hosts gefolgt.
        </p>
      `}

      <div class="toggle-row">
        <div>
          <strong>Gamification &amp; Rhythmus-Anzeige</strong>
          <div style="font-size:0.78rem; color:var(--ink-muted);">Zeigt gemeinsame Fahrten &amp; Wochenrhythmus ohne Verlustaversion.</div>
        </div>
        <label class="switch">
          <input id="toggle-gamification" type="checkbox" ${uiState.prefs.gamificationEnabled ? 'checked' : ''}>
          <span class="switch-slider"></span>
        </label>
      </div>

      <div class="toggle-row">
        <div>
          <strong>Sanfte Lernzug-Nudges</strong>
          <div style="font-size:0.78rem; color:var(--ink-muted);">Transparente Hinweise vor der Abfahrt (Weinmann et al. 2016).</div>
        </div>
        <label class="switch">
          <input id="toggle-nudges" type="checkbox" ${uiState.prefs.nudgesEnabled ? 'checked' : ''}>
          <span class="switch-slider"></span>
        </label>
      </div>

      <div class="toggle-row">
        <div>
          <strong>🎓 Theorie-Chips («Warum so?»)</strong>
          <div style="font-size:0.78rem; color:var(--ink-muted);">Verknüpft App-Features direkt mit den HSG 9,012 Kurskonzepten.</div>
        </div>
        <label class="switch">
          <input id="toggle-theory" type="checkbox" ${uiState.prefs.showTheoryChips ? 'checked' : ''}>
          <span class="switch-slider"></span>
        </label>
      </div>
    </section>

    <section class="card card--privacy">
      <div class="card-head">
        <div>
          <span class="card-kicker">Schweizer Datenschutzgesetz (revDSG)</span>
          <h2 class="card-title">Deine Datenhoheit</h2>
        </div>
        ${theoryChipHtml('privacy_design', 'revDSG')}
      </div>
      <p style="font-size:0.84rem; color:var(--ink-muted); margin-top:0;">
        Du kannst alle zu deiner Session gespeicherten Daten jederzeit als JSON exportieren oder vollständig löschen.
        ${uiState.prefs.blockedUids.length ? `Aktuell blockiert: ${uiState.prefs.blockedUids.length} Person(en).` : ''}
      </p>
      <div class="btn-row">
        <button type="button" class="btn btn--ghost btn--sm" id="btn-export-data">⬇️ Daten exportieren (JSON)</button>
        ${uiState.prefs.blockedUids.length ? `<button type="button" class="btn btn--ghost btn--sm" id="btn-clear-blocks">Blockierungen zurücksetzen</button>` : ''}
        <button type="button" class="btn btn--danger btn--sm" id="btn-delete-mydata">🗑️ Alle meine Daten löschen</button>
      </div>
    </section>
  `;

  let selectedDays = [...(me.commuteDays || ['Di', 'Do'])];
  container.querySelectorAll('[data-prof-day]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const d = btn.dataset.profDay;
      if (selectedDays.includes(d)) {
        selectedDays = selectedDays.filter((x) => x !== d);
      } else {
        selectedDays.push(d);
      }
      btn.classList.toggle('active');
    });
  });

  container.querySelector('#profile-edit-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    await store.updateProfile({
      displayName: container.querySelector('#prof-name').value,
      routeId: container.querySelector('#prof-route').value,
      commuteDays: selectedDays,
      outboundTime: container.querySelector('#prof-out').value,
      returnTime: container.querySelector('#prof-ret').value,
      intent: container.querySelector('#prof-intent').value,
      topic: container.querySelector('#prof-topic').value
    });
    showToast('Pendelprofil gespeichert ✓');
  });

  container.querySelector('#btn-become-host')?.addEventListener('click', async () => {
    await store.updateProfile({ role: 'host' });
    showToast('Stark! Du bist jetzt Streckenhost ★');
  });

  container.querySelector('#toggle-gamification')?.addEventListener('change', (e) => {
    uiState.prefs.gamificationEnabled = e.target.checked;
    savePrefs();
    renderCurrentView();
  });

  container.querySelector('#toggle-nudges')?.addEventListener('change', (e) => {
    uiState.prefs.nudgesEnabled = e.target.checked;
    savePrefs();
    showToast(e.target.checked ? 'Sanfte Nudges aktiviert.' : 'Nudges deaktiviert.');
  });

  container.querySelector('#toggle-theory')?.addEventListener('change', (e) => {
    uiState.prefs.showTheoryChips = e.target.checked;
    savePrefs();
  });

  container.querySelector('#btn-clear-blocks')?.addEventListener('click', () => {
    uiState.prefs.blockedUids = [];
    savePrefs();
    showToast('Alle Blockierungen aufgehoben.');
    renderCurrentView();
  });

  container.querySelector('#btn-export-data')?.addEventListener('click', () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      law: 'revDSG Auskunftsrecht',
      profile: me,
      follows: state.socialGraph?.follows?.[currentUid] || {},
      myMessages: Object.values(state.messages || {}).filter((m) => m.authorId === currentUid)
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `campus-commuters-daten-${currentUid}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Datenexport (JSON) heruntergeladen.');
  });

  container.querySelector('#btn-delete-mydata')?.addEventListener('click', () => {
    openAppModal({
      title: 'Datenlöschung nach revDSG bestätigen',
      bodyHtml: `<p style="margin-top:0;">Dein Pendelprofil, deine Zug-Check-ins und lokale Einstellungen werden unwiderruflich aus diesem Raum gelöscht.</p>`,
      footerHtml: `
        <button type="button" class="btn btn--ghost" data-close-modal="app-modal">Abbrechen</button>
        <button type="button" class="btn btn--danger" id="btn-confirm-delete">Endgültig löschen</button>
      `,
      onMount: (modal) => {
        modal.querySelector('#btn-confirm-delete')?.addEventListener('click', async () => {
          const checkins = state.checkins || {};
          for (const trainId of Object.keys(checkins)) {
            if (checkins[trainId]?.[currentUid]) {
              await store.checkOutTrain(trainId);
            }
          }
          await store._writePath(`users/${currentUid}`, null);
          await store._writePath(`socialGraph/follows/${currentUid}`, null);
          localStorage.removeItem(PREFS_KEY);
          localStorage.removeItem(WAITLIST_KEY);
          closeModal('app-modal');
          showToast('Alle deine Daten wurden gemäss revDSG gelöscht.');
          navigate('join');
        });
      }
    });
  });
}

function renderTheorieView(container) {
  const entries = getAllTheoryEntries();
  const chapters = ['all', ...Array.from(new Set(entries.map((e) => e.chapter)))];
  const visible = uiState.theoryFilter === 'all'
    ? entries
    : entries.filter((e) => e.chapter === uiState.theoryFilter);

  container.innerHTML = `
    <section class="card card--hero">
      <span class="card-kicker">Wissenschaftliche Fundierung · HSG 9,012 HS26</span>
      <h1 style="margin:4px 0 0; font-size:1.35rem;">Vom Konzept zum Live-Prototyp</h1>
      <p class="card-subtitle">Jede Funktion in Campus Commuters ist direkt aus den 6 Abgabekapiteln (VL01–VL04) und dem Gastvortrag von Kai Jansen abgeleitet.</p>
      <div class="btn-row" style="margin-top:12px;">
        <button type="button" class="btn btn--secondary btn--sm" id="btn-theory-toggle-all">
          🎓 Theorie-Chips überall: ${uiState.prefs.showTheoryChips ? 'AN' : 'AUS'}
        </button>
        <button type="button" class="btn btn--ghost btn--sm" style="color:#fff; border-color:rgba(255,255,255,0.35);" data-nav="#/beamer">📽️ Beamer-Modus</button>
      </div>
    </section>

    <div class="chip-group" style="margin-bottom:12px;">
      ${chapters.map((ch) => `
        <button type="button" class="choice-chip ${uiState.theoryFilter === ch ? 'active' : ''}" data-theory-filter="${escapeHtml(ch)}">
          ${ch === 'all' ? 'Alle Kapitel' : escapeHtml(ch)}
        </button>
      `).join('')}
    </div>

    ${visible.map((t) => `
      <article class="card">
        <div class="card-head">
          <div>
            <span class="card-kicker">${escapeHtml(t.chapter)}</span>
            <h2 class="card-title">${escapeHtml(t.title)}</h2>
          </div>
          <button type="button" class="theory-chip" data-theory-id="${escapeHtml(t.id)}">Details</button>
        </div>
        <p style="font-size:0.87rem; margin:4px 0 8px;">${escapeHtml(t.summary)}</p>
        <div class="gov-item" style="margin-bottom:6px;">
          <strong>Umsetzung im Prototyp:</strong> ${escapeHtml(t.implementation)}
        </div>
        <small style="color:var(--ink-light);">Quelle: ${escapeHtml(t.source)}</small>
      </article>
    `).join('')}
  `;

  container.querySelector('#btn-theory-toggle-all')?.addEventListener('click', () => {
    uiState.prefs.showTheoryChips = !uiState.prefs.showTheoryChips;
    savePrefs();
    renderCurrentView();
  });

  container.querySelectorAll('[data-theory-filter]').forEach((btn) => {
    btn.addEventListener('click', () => {
      uiState.theoryFilter = btn.dataset.theoryFilter;
      renderCurrentView();
    });
  });
}

let lastQrUrl = '';

function renderBeamerQr(joinUrl) {
  const box = document.getElementById('beamer-qr-box');
  const urlEl = document.getElementById('beamer-join-url');
  if (urlEl) urlEl.textContent = joinUrl;
  if (!box || lastQrUrl === joinUrl) return;
  lastQrUrl = joinUrl;

  if (typeof window.qrcode === 'function') {
    try {
      const qr = window.qrcode(0, 'M');
      qr.addData(joinUrl);
      qr.make();
      box.innerHTML = qr.createSvgTag({ scalable: true, margin: 2 });
      return;
    } catch (err) {
      console.warn('[Beamer QR] Fehler mit window.qrcode:', err);
    }
  }

  box.innerHTML = `
    <div style="color:#17241d; font-size:0.75rem; padding:8px; text-align:center;">
      <div style="font-size:2rem;">📱</div>
      <strong>QR-Ready</strong><br>
      <span>vendor/qrcode/qrcode.min.js einbinden</span>
    </div>
  `;
}

function pushBeamerPopup({ title, subtitle, anonymous = false }) {
  const host = document.getElementById('beamer-popups');
  if (!host) return;
  const item = document.createElement('div');
  item.className = `beamer-popup-item ${anonymous ? 'beamer-popup-item--anon' : ''}`;
  item.innerHTML = `
    <span style="font-size:1.5rem;">${anonymous ? '🎧' : '🚆'}</span>
    <div>
      <div style="font-weight:750; font-size:0.98rem;">${escapeHtml(title)}</div>
      <div style="font-size:0.8rem; opacity:0.88;">${escapeHtml(subtitle)}</div>
    </div>
  `;
  host.appendChild(item);
  while (host.children.length > 3) {
    host.firstElementChild.remove();
  }
  setTimeout(() => {
    item.style.opacity = '0';
    item.style.transform = 'translateY(10px)';
    item.style.transition = 'all 0.25s ease';
    setTimeout(() => item.remove(), 260);
  }, 4600);
}

function detectNewJoinsForBeamer(snap) {
  const users = snap.state?.users || {};
  const checkins = snap.state?.checkins || {};

  if (uiState.knownUserIds.size === 0) {
    Object.keys(users).forEach((id) => uiState.knownUserIds.add(id));
    Object.entries(checkins).forEach(([tId, map]) => {
      Object.keys(map || {}).forEach((uid) => uiState.knownCheckinKeys.add(`${tId}:${uid}`));
    });
    return;
  }

  Object.values(users).forEach((u) => {
    if (!uiState.knownUserIds.has(u.uid)) {
      uiState.knownUserIds.add(u.uid);
      if (uiState.route === 'beamer') {
        const isAnon = u.intent === 'mitfahren' || u.visibleInTrain === false;
        pushBeamerPopup({
          anonymous: isAnon,
          title: isAnon ? '1 weiteres Mitglied fährt anonym mit' : `${u.displayName} ist beigetreten!`,
          subtitle: isAnon
            ? `Absicht: Nur mitfahren · Datenschutz gewahrt`
            : `${u.studyProgram || 'HSG'} · steigt in ${u.boardingStation || 'Zürich HB'} ein · ${INTENTS[u.intent]?.label || ''}`
        });
      }
    }
  });

  // Auch neue Zug-Check-ins von bestehenden/anderen Geräten als Pop-up anzeigen
  Object.entries(checkins).forEach(([tId, map]) => {
    Object.entries(map || {}).forEach(([uId, c]) => {
      const key = `${tId}:${uId}`;
      if (!uiState.knownCheckinKeys.has(key)) {
        uiState.knownCheckinKeys.add(key);
        if (uiState.route === 'beamer' && uiState.knownUserIds.has(uId)) {
          const u = users[uId];
          const train = DEFAULT_TRAINS.find((t) => t.id === tId);
          const isAnon = c.visible === false || c.intent === 'mitfahren';
          pushBeamerPopup({
            anonymous: isAnon,
            title: isAnon ? `Anonym eingecheckt (${train?.line || 'Zug'})` : `${u?.displayName || 'Mitglied'} im ${train?.line || 'Zug'} eingecheckt!`,
            subtitle: isAnon
              ? 'Nur mitfahren · nicht namentlich sichtbar'
              : `${c.wagon || 'Wagen 7'} · ${INTENTS[c.intent]?.label || ''} · ab ${c.boardingStation || train?.from || ''}`
          });
        }
      }
    });
  });
}

function buildUnifiedBeamerFeed(state) {
  const items = [];
  const users = state.users || {};

  // 1. Chat- & KI-Brücken-Nachrichten (sowohl Zug-Chat als auch Streckenchat)
  Object.values(state.messages || {})
    .filter((m) => !m.hidden)
    .forEach((m) => {
      items.push({
        id: `msg:${m.id}`,
        ts: m.createdAt || 0,
        isAi: Boolean(m.isAi),
        badge: m.isAi ? '⚖️ Art. 50' : (String(m.channelId || '').startsWith('train:') ? '🚆 Zug-Chat' : '💬 Chat'),
        author: m.authorName || 'HSG-Mitglied',
        text: m.text || ''
      });
    });

  // 2. Zug-Check-ins von anderen Geräten (Datenschutz für «Nur mitfahren» gewahrt!)
  Object.entries(state.checkins || {}).forEach(([trainId, map]) => {
    const train = DEFAULT_TRAINS.find((t) => t.id === trainId);
    const sample = Object.values(map || {})[0];
    const trainLabel = train
      ? `${train.line} (${train.departure})`
      : sample?.trainLine
        ? `${sample.trainLine} (${sample.trainDeparture || ''})`
        : trainId;
    Object.values(map || {}).forEach((c) => {
      if (c.isSeed) return;
      const u = users[c.uid];
      const isAnon = c.visible === false || c.intent === 'mitfahren';
      items.push({
        id: `ci:${trainId}:${c.uid}`,
        ts: c.updatedAt || u?.lastActiveAt || 0,
        isAi: false,
        badge: isAnon ? '🎧 Anonym' : '🚆 Check-in',
        author: isAnon ? 'Anonymes Mitglied' : (u?.displayName || 'HSG-Mitglied'),
        text: isAnon
          ? `Fährt anonym im ${trainLabel} mit («Nur mitfahren»).`
          : `Eingecheckt im ${trainLabel} · ${INTENTS[c.intent]?.label || c.intent}${c.topic ? ` (${c.topic})` : ''} · ab ${c.boardingStation || train?.from || ''} (${c.wagon || 'Wagen 7'}).`
      });
    });
  });

  // 3. Neue Beitritte ohne Check-in (nicht-Seed)
  const checkedInUids = new Set();
  Object.values(state.checkins || {}).forEach((map) => {
    Object.keys(map || {}).forEach((id) => checkedInUids.add(id));
  });
  Object.values(users).forEach((u) => {
    if (u.isSeed || checkedInUids.has(u.uid)) return;
    const isAnon = u.visibleInTrain === false || u.intent === 'mitfahren';
    items.push({
      id: `join:${u.uid}`,
      ts: u.joinedAt || u.lastActiveAt || 0,
      isAi: false,
      badge: '👋 Neu',
      author: isAnon ? 'Anonymes Mitglied' : u.displayName,
      text: isAnon
        ? 'Ist der Community beigetreten (Modus: Nur mitfahren).'
        : `Ist der Strecke beigetreten (${u.studyProgram || 'HSG'}, ab ${u.boardingStation || 'Zürich HB'}).`
    });
  });

  return items.sort((a, b) => b.ts - a.ts).slice(0, 18);
}

function renderBeamerView() {
  const snap = uiState.snapshot;
  if (!snap) return;
  const { metrics, state, roomId, mode, lastError } = snap;

  renderBeamerQr(buildJoinUrl(roomId));

  const setTxt = (id, val) => {
    const el = document.getElementById(id);
    if (el) el.textContent = String(val);
  };

  setTxt('beamer-room-code', roomId);
  const syncTag = document.getElementById('beamer-sync-mode');
  if (syncTag) {
    syncTag.textContent = mode === 'firebase' ? '● Firebase Live' : 'Lokal-Sync';
    syncTag.style.background = mode === 'firebase' ? 'rgba(23, 155, 82, 0.28)' : 'rgba(184, 122, 28, 0.3)';
    syncTag.style.color = mode === 'firebase' ? '#8bf2b4' : '#f7d59c';
    syncTag.title = lastError ? `Firebase-Hinweis: ${lastError}` : (mode === 'firebase' ? 'Mit Firebase Realtime Database verbunden' : 'Läuft lokal (localStorage)');
  }

  setTxt('beamer-kpi-users', metrics.totalUsers);
  setTxt('beamer-kpi-checkins', metrics.totalCheckins);
  setTxt('beamer-kpi-anon', metrics.anonymousCheckins);
  setTxt('beamer-kpi-m2m', `${metrics.m2mBridgeRatioPct}%`);
  setTxt('beamer-mass-pct', `${metrics.criticalMassPct}%`);

  const bar = document.getElementById('beamer-mass-bar');
  if (bar) bar.style.width = `${metrics.criticalMassPct}%`;

  const tierEl = document.getElementById('beamer-tier-split');
  if (tierEl) {
    tierEl.innerHTML = `
      <span>Hosts: <strong>${metrics.tierPct.creator}%</strong></span>
      <span>Aktiv: <strong>${metrics.tierPct.contributor}%</strong></span>
      <span>Lurker: <strong>${metrics.tierPct.lurker}%</strong></span>
    `;
  }

  const intentsEl = document.getElementById('beamer-intent-bars');
  if (intentsEl) {
    const total = Math.max(1, metrics.totalUsers);
    intentsEl.innerHTML = Object.values(INTENTS).map((intent) => {
      const count = metrics.intents[intent.id] || 0;
      const pct = Math.round((count / total) * 100);
      return `
        <div class="beamer-intent-row">
          <span>${escapeHtml(intent.shortLabel)}</span>
          <div class="progress-track progress-track--dark">
            <div class="progress-fill" style="width:${pct}%; background:${intent.color};"></div>
          </div>
          <strong style="text-align:right;">${count}</strong>
        </div>
      `;
    }).join('');
  }

  const feedEl = document.getElementById('beamer-feed-list');
  if (feedEl) {
    const feedItems = buildUnifiedBeamerFeed(state);
    const syncWarnHtml = mode !== 'firebase' ? `
      <div class="sync-diag-box">
        <strong>⚠️ Lokal-Sync aktiv (nur dieses Gerät):</strong>
        <div style="margin:3px 0 6px;">${escapeHtml(lastError || 'Firebase nicht verbunden.')}</div>
        <button type="button" class="beamer-key-btn" data-open-sync-diag="1" style="padding:4px 9px; font-size:0.74rem;">🔧 Sync-Diagnose öffnen</button>
      </div>
    ` : '';
    feedEl.innerHTML = syncWarnHtml + feedItems.map((item) => `
      <div class="beamer-feed-item ${item.isAi ? 'beamer-feed-item--ai' : ''}">
        <div style="display:flex; justify-content:space-between; gap:6px; font-size:0.74rem; opacity:0.82; margin-bottom:3px;">
          <strong>${escapeHtml(item.author)} <span style="opacity:0.85; font-weight:600;">· ${escapeHtml(item.badge)}</span></strong>
          <span>${formatRelativeTime(item.ts)}</span>
        </div>
        <div>${escapeHtml(item.text)}</div>
      </div>
    `).join('');
  }

  requestAnimationFrame(() => mountCorridorMap('beamer-map', true));
}

async function triggerBeamerAction(action) {
  switch (action) {
    case 'demo': {
      if (modules.sim?.spawnDemoBatch) {
        await modules.sim.spawnDemoBatch(store, 3);
      } else {
        const samples = [
          { displayName: 'Lukas M.', studyProgram: 'VWL (Bachelor)', semester: 4, routeId: 'zh-sg', boardingStation: 'Winterthur', intent: 'lernen', topic: 'Makroökonomik', role: 'novice', visibleInTrain: true },
          { displayName: 'Sofia R.', studyProgram: 'SIM (Master)', semester: 2, routeId: 'zh-sg', boardingStation: 'Zürich HB', intent: 'reden', topic: 'Kaffee & Austausch', role: 'regular', visibleInTrain: true },
          { displayName: 'Anonym-Demo', studyProgram: 'BWL (Bachelor)', semester: 1, routeId: 'zh-sg', boardingStation: 'Wil SG', intent: 'mitfahren', topic: '', role: 'lurker', visibleInTrain: false }
        ];
        const pick = samples[Math.floor(Math.random() * samples.length)];
        await store.injectSimulatedMember(
          { ...pick },
          'ic1-0707-zh-sg',
          pick.intent === 'mitfahren' ? null : `Gerade in ${pick.boardingStation} eingestiegen – Wagen 7 Oberdeck!`
        );
      }
      showToast('Demo-Pendler eingestiegen (Shortcut D)');
      break;
    }
    case 'scenario': {
      const clockEl = document.getElementById('beamer-sim-clock');
      const btn = document.querySelector('[data-beamer-action="scenario"]');

      if (modules.sim?.toggleTimeLapse) {
        const running = modules.sim.toggleTimeLapse(store, {
          speed: 20,
          onTick: (timeLabel) => {
            if (clockEl) {
              clockEl.classList.remove('hidden');
              clockEl.textContent = `⏱️ ${timeLabel} · ×20`;
            }
          }
        });
        btn?.classList.toggle('active', running);
        if (!running) clockEl?.classList.add('hidden');
        showToast(running ? 'Zeitraffer-Szenario ×20 gestartet (S)' : 'Zeitraffer pausiert');
        return;
      }

      uiState.beamerSimActive = !uiState.beamerSimActive;
      btn?.classList.toggle('active', uiState.beamerSimActive);
      if (uiState.beamerSimActive) {
        uiState.beamerSimMinutes = 7 * 60 + 7;
        clockEl?.classList.remove('hidden');
        uiState.beamerSimTimer = setInterval(async () => {
          uiState.beamerSimMinutes += 3;
          const hh = String(Math.floor(uiState.beamerSimMinutes / 60) % 24).padStart(2, '0');
          const mm = String(uiState.beamerSimMinutes % 60).padStart(2, '0');
          if (clockEl) clockEl.textContent = `⏱️ ${hh}:${mm} · ×20`;
          if (uiState.beamerSimMinutes % 9 === 0) {
            await triggerBeamerAction('demo');
          }
          if (uiState.beamerSimMinutes >= 8 * 60 + 12) {
            clearInterval(uiState.beamerSimTimer);
            uiState.beamerSimActive = false;
            btn?.classList.remove('active');
            showToast('IC 1 Ankunft St. Gallen (08:12) erreicht! 🎓');
          }
        }, 1200);
        showToast('Zeitraffer-Szenario ×20 gestartet (Shortcut S)');
      } else {
        clearInterval(uiState.beamerSimTimer);
        clockEl?.classList.add('hidden');
        showToast('Zeitraffer pausiert');
      }
      break;
    }
    case 'fullscreen': {
      if (!document.fullscreenElement) {
        document.documentElement.requestFullscreen?.().catch(() => {});
      } else {
        document.exitFullscreen?.().catch(() => {});
      }
      break;
    }
    case 'overview': {
      modules.map?.focusMapView?.('beamer-map', 'overview');
      const map = document.getElementById('beamer-map')?._ccFallbackMap;
      map?.setView([47.35, 9.05], 9);
      showToast('Kartenansicht: Ostschweiz-Übersicht (C)');
      break;
    }
    case 'pilot': {
      modules.map?.focusMapView?.('beamer-map', 'pilot');
      const map = document.getElementById('beamer-map')?._ccFallbackMap;
      map?.setView([47.43, 8.95], 11);
      showToast('Kartenansicht: Pilotstrecke Zürich HB ↔ St. Gallen (Z)');
      break;
    }
    case 'exit': {
      if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {});
      navigate(uiState.snapshot?.me ? 'heute' : 'join');
      break;
    }
    default:
      break;
  }
}

function openTheoryModal(theoryId) {
  const entry = getTheoryEntry(theoryId);
  const modal = document.getElementById('theory-modal');
  if (!modal || !entry) return;

  document.getElementById('theory-modal-kicker').textContent = `HSG 9,012 · ${entry.chapter}`;
  document.getElementById('theory-modal-title').textContent = entry.title;
  document.getElementById('theory-modal-body').innerHTML = `
    <p style="margin-top:0;">${escapeHtml(entry.summary)}</p>
    <div class="gov-item">
      <strong>Konkrete Umsetzung in Campus Commuters:</strong>
      <div style="margin-top:4px; color:var(--ink-muted);">${escapeHtml(entry.implementation)}</div>
    </div>
    <p style="font-size:0.8rem; color:var(--ink-light); margin-bottom:0;">
      <strong>Quelle / Kursbezug:</strong> ${escapeHtml(entry.source)}
    </p>
  `;
  modal.classList.remove('hidden');
}

function openAppModal({ title, bodyHtml, footerHtml, onMount }) {
  const modal = document.getElementById('app-modal');
  if (!modal) return;
  document.getElementById('app-modal-title').textContent = title;
  document.getElementById('app-modal-body').innerHTML = bodyHtml;
  document.getElementById('app-modal-footer').innerHTML = footerHtml || '';
  modal.classList.remove('hidden');
  if (typeof onMount === 'function') onMount(modal);
}

function openSyncDiagnosticsModal() {
  const snap = uiState.snapshot;
  if (!snap) return;
  const isLive = snap.mode === 'firebase';
  openAppModal({
    title: 'Echtzeit-Sync & Diagnose',
    bodyHtml: `
      <div class="gov-item" style="margin-bottom:10px;">
        <div><strong>Status:</strong> ${isLive ? '<span style="color:#0f5c32;">● Firebase Live (Geräte-übergreifend)</span>' : '<span style="color:#b87a1c;">● Lokal-Sync (nur dieser Browser)</span>'}</div>
        <div style="font-size:0.82rem; color:var(--ink-muted); margin-top:4px;">
          <strong>Raum-ID:</strong> <code>${escapeHtml(snap.roomId)}</code><br>
          <strong>Auth-Modus:</strong> ${escapeHtml(snap.authMode || 'none')}<br>
          <strong>Datenbank-URL:</strong> <code style="word-break:break-all;">${escapeHtml(snap.resolvedDatabaseURL || 'nicht konfiguriert')}</code><br>
          <strong>Meine Geräte-ID:</strong> <code>${escapeHtml(snap.currentUid || '-')}</code>
        </div>
      </div>
      ${snap.lastError ? `
        <div class="tone-warning-box" style="margin-bottom:10px;">
          <strong>Hinweis / Fehlerursache:</strong><br>
          ${escapeHtml(snap.lastError)}
        </div>
      ` : ''}
      <div class="field">
        <label for="diag-room-input">Raum-ID wechseln (alle Geräte müssen dieselbe Raum-ID nutzen)</label>
        <div class="chat-composer">
          <input id="diag-room-input" class="input" type="text" value="${escapeHtml(snap.roomId)}">
          <button type="button" class="btn btn--secondary btn--sm" id="btn-diag-switch-room">Wechseln</button>
        </div>
      </div>
    `,
    footerHtml: `
      <button type="button" class="btn btn--ghost btn--sm" id="btn-diag-copy-url">🔗 Beitritts-Link kopieren</button>
      <button type="button" class="btn btn--primary btn--sm" id="btn-diag-ping">📡 Test-Ping an alle Geräte</button>
    `,
    onMount: (modal) => {
      modal.querySelector('#btn-diag-switch-room')?.addEventListener('click', async () => {
        const nextRoom = modal.querySelector('#diag-room-input')?.value?.trim();
        if (!nextRoom) return;
        await store.setRoomId(nextRoom);
        closeModal('app-modal');
        showToast(`Raum gewechselt zu: ${nextRoom}`);
      });
      modal.querySelector('#btn-diag-copy-url')?.addEventListener('click', async () => {
        const link = buildJoinUrl(store.roomId);
        try {
          await navigator.clipboard.writeText(link);
          showToast('Beitritts-Link kopiert!');
        } catch {
          showToast(link);
        }
      });
      modal.querySelector('#btn-diag-ping')?.addEventListener('click', async () => {
        try {
          await store.sendSyncTestPing();
          closeModal('app-modal');
          showToast('Test-Ping gesendet – sollte sofort auf allen Geräten erscheinen! 📡');
        } catch (err) {
          showToast(`Ping fehlgeschlagen: ${err?.code || err?.message || err}`, 'danger');
        }
      });
    }
  });
}

function closeModal(modalId) {
  document.getElementById(modalId)?.classList.add('hidden');
}

function bindGlobalEvents() {
  window.addEventListener('hashchange', handleRouteChange);

  document.addEventListener('click', (e) => {
    const diagBtn = e.target.closest('[data-open-sync-diag]');
    if (diagBtn) {
      e.preventDefault();
      e.stopPropagation();
      openSyncDiagnosticsModal();
      return;
    }

    const theoryBtn = e.target.closest('[data-theory-id]');
    if (theoryBtn) {
      e.preventDefault();
      openTheoryModal(theoryBtn.dataset.theoryId);
      return;
    }

    const navEl = e.target.closest('[data-nav]');
    if (navEl) {
      e.preventDefault();
      navigate(navEl.dataset.nav);
      return;
    }

    const closeBtn = e.target.closest('[data-close-modal]');
    if (closeBtn) {
      closeModal(closeBtn.dataset.closeModal);
      return;
    }

    const zoomBtn = e.target.closest('[data-map-zoom]');
    if (zoomBtn) {
      const targetId = zoomBtn.dataset.mapTarget || 'leaflet-map';
      const delta = zoomBtn.dataset.mapZoom === 'in' ? 1 : -1;
      modules.map?.zoomMap?.(targetId, delta);
      return;
    }

    const beamerBtn = e.target.closest('[data-beamer-action]');
    if (beamerBtn) {
      triggerBeamerAction(beamerBtn.dataset.beamerAction);
      return;
    }

    if (e.target.classList?.contains('modal-backdrop')) {
      e.target.classList.add('hidden');
    }
  });

  document.getElementById('btn-toggle-theory-chips')?.addEventListener('click', () => {
    uiState.prefs.showTheoryChips = !uiState.prefs.showTheoryChips;
    savePrefs();
    showToast(uiState.prefs.showTheoryChips ? '🎓 Theorie-Chips eingeblendet' : 'Theorie-Chips ausgeblendet');
  });

  document.getElementById('btn-open-beamer')?.addEventListener('click', () => {
    navigate('beamer');
  });

  document.addEventListener('keydown', (e) => {
    if (uiState.route !== 'beamer') return;
    const tag = (e.target?.tagName || '').toLowerCase();
    if (tag === 'input' || tag === 'textarea' || tag === 'select') return;

    const key = e.key.toLowerCase();
    if (key === 'd') { e.preventDefault(); triggerBeamerAction('demo'); }
    else if (key === 's') { e.preventDefault(); triggerBeamerAction('scenario'); }
    else if (key === 'f') { e.preventDefault(); triggerBeamerAction('fullscreen'); }
    else if (key === 'c') { e.preventDefault(); triggerBeamerAction('overview'); }
    else if (key === 'z') { e.preventDefault(); triggerBeamerAction('pilot'); }
    else if (key === 'escape') { triggerBeamerAction('exit'); }
  });
}

async function bootstrap() {
  savePrefs();
  bindGlobalEvents();

  await Promise.all([
    loadOptionalModules(),
    store.init()
  ]);

  store.subscribe((snap) => {
    uiState.snapshot = snap;
    detectNewJoinsForBeamer(snap);
    renderCurrentView();
    if (uiState.route === 'karte' && modules.map?.updateMapState) {
      modules.map.updateMapState('leaflet-map', snap, uiState.mapFilters);
    }
    if (uiState.route === 'beamer' && modules.map?.updateMapState) {
      modules.map.updateMapState('beamer-map', snap, { membersOnly: false, demoCommuters: true, railNetwork: true, mapStyle: 'grau' });
    }
  });

  handleRouteChange();
}

bootstrap();
