/**
 * Campus Commuters – Interaktive Schweizer Bahn- & Pendlerkarte (swisstopo / BAV)
 *
 * Kartenmaterial vom Bund (geo.admin.ch, kostenlos & ohne API-Key):
 *  - Landeskarte farbig (ch.swisstopo.pixelkarte-farbe): offizielle Schweizer Karte inkl. Bahnlinien
 *  - Landeskarte grau (ch.swisstopo.pixelkarte-grau): ruhige Variante mit maximalem Marker-Kontrast
 *  - BAV Schienennetz (ch.bav.schienennetz): hebt das gesamte Schweizer Schienennetz klar hervor
 *
 * Zoom & Bedienung:
 *  - Volles Zoomen per Mausrad, Pinch-to-Zoom, Doppelklick sowie + / − Buttons.
 *  - Lädt Leaflet zuerst lokal (vendor/leaflet/). Fehlt der Ordner auf GitHub, wird Leaflet 1.9.4
 *    automatisch nachgeladen; erst bei komplettem Offline-Ausfall greift die zoombare SVG-Karte.
 */

import { DEFAULT_TRAINS, INTENTS, ROUTES } from './config.js';
import { computeTrainPosition, fetchNetworkHubs } from './sbb.js';
import { getDeterministicDemoCommuters, getSimulatedNowMs, isTimeLapseRunning } from './sim.js';
import { avatarColor, escapeHtml, initials } from './util.js';

const instances = new Map();
let cachedSwitzerlandGeoJson = null;
let leafletLoadPromise = null;

// Offizielle WMTS-Kartenkacheln des Bundes (swisstopo / BAV, EPSG:3857)
const SWISSTOPO_LAYERS = Object.freeze({
  farbe: {
    url: 'https://wmts.geo.admin.ch/1.0.0/ch.swisstopo.pixelkarte-farbe/default/current/3857/{z}/{x}/{y}.jpeg',
    attribution: '© swisstopo (Bund)',
    maxZoom: 17,
    minZoom: 7
  },
  grau: {
    url: 'https://wmts.geo.admin.ch/1.0.0/ch.swisstopo.pixelkarte-grau/default/current/3857/{z}/{x}/{y}.jpeg',
    attribution: '© swisstopo (Bund)',
    maxZoom: 17,
    minZoom: 7
  },
  bavRail: {
    url: 'https://wmts.geo.admin.ch/1.0.0/ch.bav.schienennetz/default/current/3857/{z}/{x}/{y}.png',
    attribution: '© BAV Schienennetz',
    maxZoom: 17,
    minZoom: 7
  }
});

const CH_FALLBACK_GEOJSON = {
  type: 'FeatureCollection',
  features: [
    {
      type: 'Feature',
      properties: { name: 'Schweiz' },
      geometry: {
        type: 'Polygon',
        coordinates: [[
          [5.96, 46.20], [6.15, 46.50], [6.55, 46.90], [6.95, 47.42],
          [7.59, 47.58], [8.22, 47.62], [8.60, 47.78], [9.18, 47.66],
          [9.56, 47.50], [9.62, 47.24], [9.52, 47.05], [10.48, 46.85],
          [10.35, 46.52], [9.85, 46.30], [9.15, 46.18], [9.02, 45.82],
          [8.40, 46.12], [7.95, 45.98], [7.10, 45.86], [6.80, 46.12],
          [6.20, 46.15], [5.96, 46.20]
        ]]
      }
    }
  ]
};

/**
 * Stellt sicher, dass Leaflet verfügbar ist:
 * 1. Nutzt sofort window.L, falls vendor/leaflet/leaflet.js vorhanden ist.
 * 2. Lädt andernfalls Leaflet 1.9.4 automatisch (CSS + JS) nach, damit Zoom & swisstopo funktionieren.
 */
function ensureLeafletLoaded() {
  if (typeof window.L !== 'undefined') return Promise.resolve(true);
  if (leafletLoadPromise) return leafletLoadPromise;

  leafletLoadPromise = new Promise((resolve) => {
    // Leaflet CSS nachladen
    if (!document.querySelector('link[data-cc-leaflet-css]')) {
      const link = document.createElement('link');
      link.rel = 'stylesheet';
      link.href = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css';
      link.setAttribute('data-cc-leaflet-css', '1');
      document.head.appendChild(link);
    }

    const loadScript = (src, onFail) => {
      const s = document.createElement('script');
      s.src = src;
      s.charset = 'UTF-8';
      s.async = true;
      s.onload = () => resolve(typeof window.L !== 'undefined');
      s.onerror = () => (onFail ? onFail() : resolve(false));
      document.head.appendChild(s);
    };

    loadScript('https://unpkg.com/leaflet@1.9.4/dist/leaflet.js', () => {
      loadScript('https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.js', () => resolve(false));
    });
  });

  return leafletLoadPromise;
}

async function loadSwitzerlandGeoJson() {
  if (cachedSwitzerlandGeoJson) return cachedSwitzerlandGeoJson;
  try {
    const res = await fetch('./assets/ch.geo.json');
    if (res.ok) {
      cachedSwitzerlandGeoJson = await res.json();
      return cachedSwitzerlandGeoJson;
    }
  } catch {
    // Fallback
  }
  cachedSwitzerlandGeoJson = CH_FALLBACK_GEOJSON;
  return cachedSwitzerlandGeoJson;
}

function buildIntentRingSvg(counts, total) {
  const r = 18;
  const c = 2 * Math.PI * r;
  const safeTotal = Math.max(1, total);

  const segments = [
    { val: counts.lernen || 0, color: INTENTS.lernen.color },
    { val: counts.reden || 0, color: INTENTS.reden.color },
    { val: counts.mitfahren || 0, color: INTENTS.mitfahren.color }
  ];

  let offset = 0;
  const circles = segments
    .filter((s) => s.val > 0)
    .map((s) => {
      const len = (s.val / safeTotal) * c;
      const svgCircle = `
        <circle cx="22" cy="22" r="${r}" fill="none" stroke="${s.color}" stroke-width="5"
          stroke-dasharray="${len.toFixed(2)} ${(c - len).toFixed(2)}"
          stroke-dashoffset="${(-offset).toFixed(2)}"
          transform="rotate(-90 22 22)" />
      `;
      offset += len;
      return svgCircle;
    })
    .join('');

  return `
    <div style="position:relative; width:44px; height:44px; display:flex; align-items:center; justify-content:center; filter:drop-shadow(0 3px 6px rgba(0,0,0,0.32));">
      <svg width="44" height="44" viewBox="0 0 44 44">
        <circle cx="22" cy="22" r="16" fill="#17241d" />
        <circle cx="22" cy="22" r="${r}" fill="none" stroke="rgba(255,255,255,0.22)" stroke-width="5" />
        ${circles}
      </svg>
      <span style="position:absolute; color:#fff; font-weight:800; font-size:12px;">${total}</span>
    </div>
  `;
}

function buildTrainMarkerHtml(train, pos, members, isDark) {
  const total = members.length;
  const visible = members.filter((m) => m.visible !== false && m.intent !== 'mitfahren');
  const anonCount = total - visible.length;

  const counts = {
    lernen: members.filter((m) => m.intent === 'lernen').length,
    reden: members.filter((m) => m.intent === 'reden').length,
    mitfahren: anonCount
  };

  let clusterHtml = '';
  if (total >= 5) {
    clusterHtml = buildIntentRingSvg(counts, total);
  } else if (total > 0) {
    const bubbles = visible.slice(0, 4).map((m, idx) => {
      const bg = m.intent === 'lernen' ? INTENTS.lernen.color : m.intent === 'reden' ? INTENTS.reden.color : avatarColor(m.uid);
      return `
        <span style="
          display:inline-flex; align-items:center; justify-content:center;
          width:24px; height:24px; border-radius:50%;
          background:${bg}; color:#fff; font-size:10px; font-weight:800;
          border:2px solid #fff; margin-left:${idx === 0 ? '0' : '-7px'};
          box-shadow:0 2px 5px rgba(0,0,0,0.3);
        ">${escapeHtml(initials(m.displayName))}</span>
      `;
    }).join('');

    const anonBubble = anonCount > 0 ? `
      <span style="
        display:inline-flex; align-items:center; justify-content:center;
        width:24px; height:24px; border-radius:50%;
        background:#8f8470; color:#fff; font-size:10px; font-weight:800;
        border:2px solid #fff; margin-left:${visible.length ? '-7px' : '0'};
      ">+${anonCount}</span>
    ` : '';

    clusterHtml = `<div style="display:flex; align-items:center;">${bubbles}${anonBubble}</div>`;
  }

  const pillBg = isDark ? 'rgba(11, 20, 16, 0.94)' : 'rgba(255, 255, 255, 0.96)';
  const pillColor = isDark ? '#f3f6f4' : '#17241d';
  const borderCol = train.isRitualTrain ? '#0f5c32' : '#4f7d89';

  return `
    <div style="display:flex; flex-direction:column; align-items:center; transform:translate(-50%, -50%); pointer-events:auto;">
      ${clusterHtml}
      <div style="
        display:inline-flex; align-items:center; gap:5px;
        margin-top:3px; padding:3px 8px; border-radius:999px;
        background:${pillBg}; color:${pillColor};
        border:2px solid ${borderCol};
        box-shadow:0 4px 12px rgba(0,0,0,0.28);
        font-size:11px; font-weight:800; white-space:nowrap;
      ">
        <span style="display:inline-block; transform:rotate(${Math.round(pos.bearingDeg)}deg); line-height:1; color:#0f5c32;">▲</span>
        <span>${escapeHtml(train.line)}</span>
        ${pos.delayMin > 0 ? `<span style="color:#d9534f;">+${pos.delayMin}'</span>` : ''}
      </div>
    </div>
  `;
}

function buildTrainPopupHtml(train, pos, members) {
  const realCount = members.filter((m) => !m.isDemo).length;
  const demoCount = members.filter((m) => m.isDemo).length;
  const visible = members.filter((m) => m.visible !== false && m.intent !== 'mitfahren');
  const anonCount = members.length - visible.length;

  const listHtml = visible.slice(0, 6).map((m) => `
    <div style="display:flex; justify-content:space-between; gap:8px; font-size:12px; padding:3px 0; border-bottom:1px solid rgba(0,0,0,0.06);">
      <span>
        <strong>${escapeHtml(m.displayName)}</strong>
        ${m.isDemo ? '<span style="background:#e3d9c6; color:#4f412a; padding:1px 5px; border-radius:99px; font-size:10px; font-weight:700;">Demo</span>' : ''}
      </span>
      <span style="color:#52635a;">${escapeHtml(INTENTS[m.intent]?.shortLabel || '')}</span>
    </div>
  `).join('');

  return `
    <div style="min-width:210px; font-family:Inter, -apple-system, sans-serif;">
      <div style="font-weight:800; color:#0f5c32; font-size:13px;">
        🚆 ${escapeHtml(train.line)} · ${escapeHtml(train.from)} → ${escapeHtml(train.to)}
      </div>
      <div style="font-size:11px; color:#52635a; margin:2px 0 6px;">
        Abfahrt ${escapeHtml(train.departure)} · Nächster Halt: <strong>${escapeHtml(pos.nextStop?.name || train.to)}</strong> (${pos.minsToNext} Min.) · ${pos.progressPct}%
      </div>
      <div style="margin-bottom:6px;">
        ${listHtml || '<div style="font-size:12px; color:#666;">Keine sichtbaren Profile im aktuellen Filter.</div>'}
      </div>
      ${anonCount > 0 ? `<div style="font-size:11px; color:#544a39; background:#f2eadc; padding:4px 7px; border-radius:8px; margin-bottom:5px;">🎧 +${anonCount} anonym («Nur mitfahren»)</div>` : ''}
      <div style="font-size:10px; color:#7c8c83;">
        ${realCount} Live · ${demoCount} Demo (Art. 50 KI-VO analog) · 🔒 Fahrplanbasiert
      </div>
    </div>
  `;
}

function resolveTrainMembers(train, pos, snapshot, filters) {
  const state = snapshot?.state || {};
  const checkinsMap = state.checkins?.[train.id] || {};
  const usersMap = state.users || {};

  const realMembers = Object.values(checkinsMap).map((c) => {
    const u = usersMap[c.uid] || {};
    return {
      uid: c.uid,
      displayName: u.displayName || 'HSG-Mitglied',
      intent: c.intent || u.intent || 'lernen',
      visible: c.visible !== false && (c.intent || u.intent) !== 'mitfahren',
      boardingStation: c.boardingStation || u.boardingStation || train.from,
      isDemo: Boolean(u.isSimulated || u.isDemo)
    };
  });

  if (filters.membersOnly) {
    return realMembers.filter((m) => !m.isDemo);
  }

  let combined = [...realMembers];
  if (filters.demoCommuters) {
    const demo = getDeterministicDemoCommuters(train.id, pos.progressPct);
    const existingNames = new Set(combined.map((m) => m.displayName.toLowerCase()));
    demo.forEach((d) => {
      if (!existingNames.has(d.displayName.toLowerCase())) {
        combined.push(d);
      }
    });
  }
  return combined;
}

/* ==========================================================================
   Zoombare Offline-SVG-Korridorkarte (Fallback nur ohne Internet & ohne vendor/leaflet)
   ========================================================================== */

function renderSvgFallbackMap(inst) {
  const { container, dark, filters, snapshot } = inst;
  if (!container) return;

  const zoom = inst.svgZoom || 1;
  const cx = inst.svgCenter?.lng ?? 8.98;
  const cy = inst.svgCenter?.lat ?? 47.42;
  const spanLng = 1.4 / zoom;
  const spanLat = 0.85 / zoom;

  const minLng = cx - spanLng / 2;
  const maxLng = cx + spanLng / 2;
  const minLat = cy - spanLat / 2;
  const maxLat = cy + spanLat / 2;

  const W = 900;
  const H = 560;
  const proj = (lat, lng) => ({
    x: ((lng - minLng) / (maxLng - minLng)) * W,
    y: H - ((lat - minLat) / (maxLat - minLat)) * H
  });

  const bg = dark ? '#101d16' : '#ede7db';
  const gridCol = dark ? 'rgba(255,255,255,0.05)' : 'rgba(23,36,29,0.06)';
  const landFill = dark ? '#172b21' : '#e2dac9';
  const landStroke = dark ? '#2d5943' : '#b7ad9a';

  const chCoords = (cachedSwitzerlandGeoJson || CH_FALLBACK_GEOJSON).features[0]?.geometry?.coordinates?.[0] || [];
  const chPoints = chCoords.map(([lng, lat]) => {
    const p = proj(lat, lng);
    return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
  }).join(' ');

  const routeLines = filters.railNetwork
    ? ROUTES.map((r) => {
        const pts = r.stops.map((s) => {
          const p = proj(s.lat, s.lng);
          return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
        }).join(' ');
        const stroke = r.isPilot ? '#0f5c32' : '#7ba7b3';
        const width = r.isPilot ? 6 : 3.5;
        const dash = r.isPilot ? '' : 'stroke-dasharray="9 7"';
        return `<polyline points="${pts}" fill="none" stroke="${stroke}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round" ${dash} opacity="${r.isPilot ? 0.95 : 0.78}" />`;
      }).join('')
    : '';

  const seen = new Set();
  const stopsSvg = ROUTES.flatMap((r) => r.stops).filter((s) => {
    if (seen.has(s.name)) return false;
    seen.add(s.name);
    return true;
  }).map((s) => {
    const p = proj(s.lat, s.lng);
    const isHsg = s.name === 'St. Gallen';
    const textCol = dark ? '#e7f0eb' : '#17241d';
    const labelBg = dark ? 'rgba(11,20,16,0.78)' : 'rgba(255,255,255,0.86)';
    return `
      <g transform="translate(${p.x.toFixed(1)}, ${p.y.toFixed(1)})">
        <circle r="${isHsg ? 8.5 : 5}" fill="${isHsg ? '#0f5c32' : (dark ? '#e3d9c6' : '#17241d')}" stroke="#ffffff" stroke-width="2.5" />
        <rect x="10" y="-12" width="${Math.max(58, (s.name.length + (isHsg ? 6 : 0)) * 6.8)}" height="20" rx="6" fill="${labelBg}" />
        <text x="16" y="2" font-size="11.5" font-weight="${isHsg ? 800 : 650}" fill="${textCol}" font-family="Inter, sans-serif">
          ${escapeHtml(isHsg ? '🎓 St. Gallen (HSG)' : s.name)}
        </text>
      </g>
    `;
  }).join('');

  const nowMs = getSimulatedNowMs();
  const trainsSvg = DEFAULT_TRAINS.map((train) => {
    const pos = computeTrainPosition(train, nowMs);
    const members = resolveTrainMembers(train, pos, snapshot, filters);
    if (filters.membersOnly && members.length === 0) return '';

    const p = proj(pos.lat, pos.lng);
    const total = members.length;
    const visible = members.filter((m) => m.visible !== false && m.intent !== 'mitfahren');
    const anonCount = total - visible.length;
    const pillBg = dark ? '#0b1410' : '#ffffff';
    const pillText = dark ? '#f3f6f4' : '#17241d';
    const borderCol = train.isRitualTrain ? '#0f5c32' : '#7ba7b3';

    let badgeCluster = '';
    if (total >= 5) {
      const counts = {
        lernen: members.filter((m) => m.intent === 'lernen').length,
        reden: members.filter((m) => m.intent === 'reden').length,
        mitfahren: anonCount
      };
      const r = 15;
      const c = 2 * Math.PI * r;
      let off = 0;
      const segs = [
        { val: counts.lernen, color: INTENTS.lernen.color },
        { val: counts.reden, color: INTENTS.reden.color },
        { val: counts.mitfahren, color: INTENTS.mitfahren.color }
      ].filter((s) => s.val > 0).map((s) => {
        const len = (s.val / total) * c;
        const el = `<circle cx="0" cy="-28" r="${r}" fill="none" stroke="${s.color}" stroke-width="4.5" stroke-dasharray="${len.toFixed(1)} ${(c - len).toFixed(1)}" stroke-dashoffset="${(-off).toFixed(1)}" transform="rotate(-90 0 -28)" />`;
        off += len;
        return el;
      }).join('');
      badgeCluster = `
        <circle cx="0" cy="-28" r="13" fill="#17241d" />
        ${segs}
        <text x="0" y="-24" text-anchor="middle" fill="#ffffff" font-size="11" font-weight="800" font-family="Inter, sans-serif">${total}</text>
      `;
    } else if (total > 0) {
      const items = visible.slice(0, 3).map((m, idx) => {
        const cxOff = (idx - (Math.min(3, visible.length) - 1) / 2) * 18;
        const fill = m.intent === 'lernen' ? INTENTS.lernen.color : INTENTS.reden.color;
        return `
          <circle cx="${cxOff}" cy="-26" r="10.5" fill="${fill}" stroke="#ffffff" stroke-width="2" />
          <text x="${cxOff}" y="-22.5" text-anchor="middle" fill="#ffffff" font-size="8.5" font-weight="800" font-family="Inter, sans-serif">${escapeHtml(initials(m.displayName))}</text>
        `;
      }).join('');
      const anonBadge = anonCount > 0 ? `
        <circle cx="${visible.length ? 24 : 0}" cy="-26" r="10.5" fill="#8f8470" stroke="#ffffff" stroke-width="2" />
        <text x="${visible.length ? 24 : 0}" y="-22.5" text-anchor="middle" fill="#ffffff" font-size="8.5" font-weight="800" font-family="Inter, sans-serif">+${anonCount}</text>
      ` : '';
      badgeCluster = items + anonBadge;
    }

    return `
      <g transform="translate(${p.x.toFixed(1)}, ${p.y.toFixed(1)})">
        ${badgeCluster}
        <rect x="-32" y="-11" width="64" height="22" rx="11" fill="${pillBg}" stroke="${borderCol}" stroke-width="2.2" />
        <g transform="translate(-19, 0) rotate(${Math.round(pos.bearingDeg)})">
          <polygon points="0,-5 4.5,4 -4.5,4" fill="#179b52" />
        </g>
        <text x="6" y="4" text-anchor="middle" font-size="11" font-weight="800" fill="${pillText}" font-family="Inter, sans-serif">${escapeHtml(train.line)}</text>
      </g>
    `;
  }).join('');

  container.innerHTML = `
    <svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice" style="width:100%; height:100%; display:block; background:${bg}; cursor:grab;">
      <defs>
        <pattern id="cc-grid-${inst.elementId}" width="45" height="45" patternUnits="userSpaceOnUse">
          <path d="M 45 0 L 0 0 0 45" fill="none" stroke="${gridCol}" stroke-width="1" />
        </pattern>
      </defs>
      <rect width="${W}" height="${H}" fill="url(#cc-grid-${inst.elementId})" />
      <polygon points="${chPoints}" fill="${landFill}" stroke="${landStroke}" stroke-width="2" />
      ${routeLines}
      ${stopsSvg}
      ${trainsSvg}
    </svg>
  `;
}

/* ==========================================================================
   Öffentliche API: Leaflet + swisstopo (Bundeskarten) + BAV-Bahnnetz
   ========================================================================== */

export async function initMap(elementId, { dark = false, filters = null, snapshot = null } = {}) {
  const container = document.getElementById(elementId);
  if (!container) return null;

  const existing = instances.get(elementId);
  if (existing && existing.container === container) {
    existing.snapshot = snapshot || existing.snapshot;
    if (filters) existing.filters = { ...existing.filters, ...filters };
    if (existing.mode === 'leaflet' && existing.map) {
      existing.map.invalidateSize();
      refreshLeafletLayers(existing);
    } else if (existing.mode === 'svg') {
      renderSvgFallbackMap(existing);
    }
    return existing;
  }

  if (existing) {
    destroyMap(elementId);
  }

  const mergedFilters = {
    membersOnly: false,
    demoCommuters: true,
    railNetwork: true,
    mapStyle: dark ? 'grau' : 'farbe', // 'farbe' | 'grau' (swisstopo Bundeskarten)
    ...(filters || {})
  };

  // Leaflet laden (zuerst lokal, bei Bedarf automatisch online)
  const leafletReady = await ensureLeafletLoaded();

  // Falls der Nutzer zwischenzeitlich die View gewechselt hat, abbrechen
  const liveContainer = document.getElementById(elementId);
  if (!liveContainer) return null;

  // Modus A: Zoombare SVG-Karte nur wenn komplett offline und ohne vendor/leaflet
  if (!leafletReady || typeof window.L === 'undefined') {
    const inst = {
      elementId,
      container: liveContainer,
      mode: 'svg',
      dark,
      svgZoom: dark ? 1.35 : 1.0,
      svgCenter: { lat: 47.42, lng: 8.98 },
      filters: mergedFilters,
      snapshot,
      timer: null
    };
    instances.set(elementId, inst);
    liveContainer.addEventListener('wheel', (e) => {
      e.preventDefault();
      zoomMap(elementId, e.deltaY < 0 ? 1 : -1);
    }, { passive: false });
    loadSwitzerlandGeoJson().then(() => renderSvgFallbackMap(inst));
    renderSvgFallbackMap(inst);
    inst.timer = setInterval(() => renderSvgFallbackMap(inst), isTimeLapseRunning() ? 450 : 1200);
    return inst;
  }

  // Modus B: Volle interaktive Leaflet-Karte mit Bundeskarten (swisstopo + BAV Schienennetz)
  if (liveContainer._leaflet_id) {
    liveContainer._leaflet_id = null;
    liveContainer.innerHTML = '';
  }

  const L = window.L;
  const map = L.map(liveContainer, {
    zoomControl: false, // eigene gut erreichbare +/- Buttons rechts unten (keine Überdeckung durch Topbar!)
    scrollWheelZoom: true,
    touchZoom: true,
    doubleClickZoom: true,
    boxZoom: true,
    dragging: true,
    attributionControl: !dark,
    minZoom: 7,
    maxZoom: 17,
    preferCanvas: true
  }).setView([47.43, 8.95], 10);

  // Offizielle Schweizer Landeskarten vom Bund (swisstopo)
  const swisstopoFarbe = L.tileLayer(SWISSTOPO_LAYERS.farbe.url, {
    maxZoom: SWISSTOPO_LAYERS.farbe.maxZoom,
    minZoom: SWISSTOPO_LAYERS.farbe.minZoom,
    attribution: SWISSTOPO_LAYERS.farbe.attribution
  });

  const swisstopoGrau = L.tileLayer(SWISSTOPO_LAYERS.grau.url, {
    maxZoom: SWISSTOPO_LAYERS.grau.maxZoom,
    minZoom: SWISSTOPO_LAYERS.grau.minZoom,
    attribution: SWISSTOPO_LAYERS.grau.attribution
  });

  // Offizielles Schweizer Schienennetz vom Bund (BAV)
  const bavRailLayer = L.tileLayer(SWISSTOPO_LAYERS.bavRail.url, {
    maxZoom: SWISSTOPO_LAYERS.bavRail.maxZoom,
    minZoom: SWISSTOPO_LAYERS.bavRail.minZoom,
    opacity: 0.85,
    attribution: SWISSTOPO_LAYERS.bavRail.attribution
  });

  const corridorLayer = L.layerGroup().addTo(map);
  const stopsLayer = L.layerGroup().addTo(map);
  const trainsLayer = L.layerGroup().addTo(map);

  if (mergedFilters.mapStyle === 'grau') {
    swisstopoGrau.addTo(map);
  } else {
    swisstopoFarbe.addTo(map);
  }

  if (mergedFilters.railNetwork) {
    bavRailLayer.addTo(map);
  }

  let resizeObserver = null;
  if (typeof ResizeObserver !== 'undefined') {
    resizeObserver = new ResizeObserver(() => {
      try { map.invalidateSize(); } catch {}
    });
    resizeObserver.observe(liveContainer);
  }

  const inst = {
    elementId,
    container: liveContainer,
    mode: 'leaflet',
    map,
    dark,
    filters: mergedFilters,
    snapshot,
    layers: { swisstopoFarbe, swisstopoGrau, bavRailLayer, corridorLayer, stopsLayer, trainsLayer },
    trainMarkers: new Map(),
    resizeObserver,
    timer: null
  };

  instances.set(elementId, inst);

  drawRoutesAndStops(inst);
  refreshLeafletLayers(inst);

  inst.timer = setInterval(() => {
    refreshLeafletLayers(inst);
  }, isTimeLapseRunning() ? 450 : 1200);

  enrichHubPopups(inst);

  setTimeout(() => map.invalidateSize(), 150);
  setTimeout(() => map.invalidateSize(), 500);
  return inst;
}

function drawRoutesAndStops(inst) {
  const L = window.L;
  const { corridorLayer, stopsLayer } = inst.layers;
  corridorLayer.clearLayers();
  stopsLayer.clearLayers();

  const seenStops = new Set();

  ROUTES.forEach((route) => {
    const latlngs = route.stops.map((s) => [s.lat, s.lng]);
    // Dezente HSG-Korridor-Hervorhebung über dem echten swisstopo-/BAV-Gleisnetz
    L.polyline(latlngs, {
      color: route.isPilot ? '#0f5c32' : '#4f7d89',
      weight: route.isPilot ? 4.5 : 2.8,
      opacity: route.isPilot ? 0.8 : 0.65,
      dashArray: route.isPilot ? null : '7 7'
    }).addTo(corridorLayer);

    route.stops.forEach((s) => {
      if (seenStops.has(s.name)) return;
      seenStops.add(s.name);
      const isCampusHub = s.name === 'St. Gallen';
      const marker = L.circleMarker([s.lat, s.lng], {
        radius: isCampusHub ? 8 : 5,
        color: '#ffffff',
        weight: 2.5,
        fillColor: isCampusHub ? '#0f5c32' : '#17241d',
        fillOpacity: 1
      });
      marker.bindTooltip(isCampusHub ? '🎓 St. Gallen (HSG)' : s.name, {
        direction: 'top',
        offset: [0, -6]
      });
      marker._stationName = s.name;
      marker.addTo(stopsLayer);
    });
  });
}

async function enrichHubPopups(inst) {
  try {
    const hubs = await fetchNetworkHubs();
    if (!instances.has(inst.elementId)) return;
    const byName = new Map(hubs.map((h) => [h.station, h]));
    inst.layers.stopsLayer.eachLayer((layer) => {
      const hub = byName.get(layer._stationName);
      if (!hub) return;
      const rows = (hub.departures || []).slice(0, 3).map((d) =>
        `<div style="font-size:11px;"><strong>${escapeHtml(d.departure)}</strong> ${escapeHtml(d.line)} → ${escapeHtml(d.to)} ${d.delayMin > 0 ? `<span style="color:#c94038;">+${d.delayMin}'</span>` : ''}</div>`
      ).join('');
      layer.bindPopup(`
        <div style="font-family:Inter, -apple-system, sans-serif; min-width:170px;">
          <strong style="color:#0f5c32;">🚉 ${escapeHtml(hub.station)}</strong>
          <div style="margin-top:4px;">${rows || '<small>Keine aktuellen Abfahrten</small>'}</div>
        </div>
      `);
    });
  } catch {
    // Offline-Fallback
  }
}

function refreshLeafletLayers(inst) {
  if (!inst || !inst.map || typeof window.L === 'undefined') return;
  const L = window.L;
  const nowMs = getSimulatedNowMs();

  // swisstopo Basiskarte (Farbe vs. Grau) synchronisieren
  const wantGrau = inst.filters.mapStyle === 'grau';
  if (wantGrau) {
    if (inst.map.hasLayer(inst.layers.swisstopoFarbe)) inst.map.removeLayer(inst.layers.swisstopoFarbe);
    if (!inst.map.hasLayer(inst.layers.swisstopoGrau)) inst.layers.swisstopoGrau.addTo(inst.map).bringToBack();
  } else {
    if (inst.map.hasLayer(inst.layers.swisstopoGrau)) inst.map.removeLayer(inst.layers.swisstopoGrau);
    if (!inst.map.hasLayer(inst.layers.swisstopoFarbe)) inst.layers.swisstopoFarbe.addTo(inst.map).bringToBack();
  }

  // BAV Schienennetz-Overlay ein-/ausblenden
  const hasBav = inst.map.hasLayer(inst.layers.bavRailLayer);
  if (inst.filters.railNetwork && !hasBav) {
    inst.layers.bavRailLayer.addTo(inst.map);
  } else if (!inst.filters.railNetwork && hasBav) {
    inst.map.removeLayer(inst.layers.bavRailLayer);
  }

  // Animierte Zug-Marker aktualisieren
  DEFAULT_TRAINS.forEach((train) => {
    const pos = computeTrainPosition(train, nowMs);
    const members = resolveTrainMembers(train, pos, inst.snapshot, inst.filters);

    if (inst.filters.membersOnly && members.length === 0) {
      const existingMarker = inst.trainMarkers.get(train.id);
      if (existingMarker) {
        inst.layers.trainsLayer.removeLayer(existingMarker);
        inst.trainMarkers.delete(train.id);
      }
      return;
    }

    const icon = L.divIcon({
      className: 'cc-train-div-icon',
      html: buildTrainMarkerHtml(train, pos, members, inst.dark),
      iconSize: [0, 0],
      iconAnchor: [0, 0]
    });

    const popupHtml = buildTrainPopupHtml(train, pos, members);
    let marker = inst.trainMarkers.get(train.id);

    if (!marker) {
      marker = L.marker([pos.lat, pos.lng], { icon }).addTo(inst.layers.trainsLayer);
      marker.bindPopup(popupHtml);
      inst.trainMarkers.set(train.id, marker);
    } else {
      marker.setLatLng([pos.lat, pos.lng]);
      marker.setIcon(icon);
      if (marker.getPopup()) {
        marker.getPopup().setContent(popupHtml);
      }
    }
  });
}

export function updateMapState(elementId, snapshot, filters = null) {
  const inst = instances.get(elementId);
  if (!inst) return;
  inst.snapshot = snapshot;
  if (filters) inst.filters = { ...inst.filters, ...filters };
  if (inst.mode === 'leaflet') {
    refreshLeafletLayers(inst);
  } else {
    renderSvgFallbackMap(inst);
  }
}

export function setMapFilters(elementId, filters) {
  const inst = instances.get(elementId);
  if (!inst) return;
  inst.filters = { ...inst.filters, ...filters };
  if (inst.mode === 'leaflet') {
    refreshLeafletLayers(inst);
  } else {
    renderSvgFallbackMap(inst);
  }
}

/**
 * Zoomt die Karte um +1 / -1 Stufe (funktioniert für Leaflet UND SVG-Fallback).
 */
export function zoomMap(elementId, delta = 1) {
  const inst = instances.get(elementId);
  if (!inst) return;
  if (inst.mode === 'leaflet' && inst.map) {
    if (delta > 0) inst.map.zoomIn();
    else inst.map.zoomOut();
    return;
  }
  if (inst.mode === 'svg') {
    const next = (inst.svgZoom || 1) * (delta > 0 ? 1.35 : 1 / 1.35);
    inst.svgZoom = Math.max(0.7, Math.min(6, next));
    renderSvgFallbackMap(inst);
  }
}

export function focusMapView(elementId, preset = 'pilot') {
  const inst = instances.get(elementId);
  if (!inst) return;

  if (inst.mode === 'svg') {
    if (preset === 'overview') {
      inst.svgZoom = 0.9;
      inst.svgCenter = { lat: 47.34, lng: 9.05 };
    } else {
      inst.svgZoom = 1.45;
      inst.svgCenter = { lat: 47.43, lng: 8.95 };
    }
    renderSvgFallbackMap(inst);
    return;
  }

  if (!inst.map) return;
  if (preset === 'overview') {
    inst.map.flyTo([47.34, 9.05], 9, { duration: 0.7 });
  } else {
    inst.map.flyToBounds([[47.36, 8.51], [47.52, 9.40]], { padding: [36, 36], duration: 0.7 });
  }
}

export function destroyMap(elementId) {
  const inst = instances.get(elementId);
  if (!inst) return;
  if (inst.timer) clearInterval(inst.timer);
  if (inst.resizeObserver) {
    try { inst.resizeObserver.disconnect(); } catch {}
  }
  if (inst.mode === 'leaflet' && inst.map) {
    try { inst.map.remove(); } catch {}
  }
  instances.delete(elementId);
}
