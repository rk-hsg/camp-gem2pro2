/**
 * Campus Commuters â€“ Animierte Korridorkarte (Leaflet + automatischer Zero-Dependency SVG-Fallback)
 *
 * - Wenn vendor/leaflet/leaflet.js geladen ist: volle Leaflet-Karte mit CH-GeoJSON, BAV-Schienennetz,
 *   Basiskarte, ResizeObserver und animierten Zug-Markern (Richtungspfeil + Initialen-Bubbles / Absichts-Ring).
 * - Wenn Leaflet fehlt oder blockiert ist: automatischer, identisch animierter SVG-Korridor-Renderer,
 *   sodass die Karte sowohl normal als auch im Beamer-Modus garantiert immer sichtbar ist.
 */

import { DEFAULT_TRAINS, INTENTS, ROUTES } from './config.js';
import { computeTrainPosition, fetchNetworkHubs } from './sbb.js';
import { getDeterministicDemoCommuters, getSimulatedNowMs, isTimeLapseRunning } from './sim.js';
import { avatarColor, escapeHtml, initials } from './util.js';

const instances = new Map();
let cachedSwitzerlandGeoJson = null;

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
    <div style="position:relative; width:44px; height:44px; display:flex; align-items:center; justify-content:center; filter:drop-shadow(0 3px 6px rgba(0,0,0,0.3));">
      <svg width="44" height="44" viewBox="0 0 44 44">
        <circle cx="22" cy="22" r="16" fill="#17241d" />
        <circle cx="22" cy="22" r="${r}" fill="none" stroke="rgba(255,255,255,0.18)" stroke-width="5" />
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
          box-shadow:0 2px 5px rgba(0,0,0,0.28);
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

  const pillBg = isDark ? 'rgba(11, 20, 16, 0.92)' : 'rgba(255, 255, 255, 0.96)';
  const pillColor = isDark ? '#f3f6f4' : '#17241d';
  const borderCol = train.isRitualTrain ? '#0f5c32' : '#7ba7b3';

  return `
    <div style="display:flex; flex-direction:column; align-items:center; transform:translate(-50%, -50%); pointer-events:auto;">
      ${clusterHtml}
      <div style="
        display:inline-flex; align-items:center; gap:5px;
        margin-top:3px; padding:3px 8px; border-radius:999px;
        background:${pillBg}; color:${pillColor};
        border:2px solid ${borderCol};
        box-shadow:0 4px 12px rgba(0,0,0,0.26);
        font-size:11px; font-weight:800; white-space:nowrap;
      ">
        <span style="display:inline-block; transform:rotate(${Math.round(pos.bearingDeg)}deg); line-height:1; color:#0f5c32;">â–²</span>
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
    <div style="min-width:210px; font-family:Inter, sans-serif;">
      <div style="font-weight:800; color:#0f5c32; font-size:13px;">
        ðŸš† ${escapeHtml(train.line)} Â· ${escapeHtml(train.from)} â†’ ${escapeHtml(train.to)}
      </div>
      <div style="font-size:11px; color:#52635a; margin:2px 0 6px;">
        Abfahrt ${escapeHtml(train.departure)} Â· NÃ¤chster Halt: <strong>${escapeHtml(pos.nextStop?.name || train.to)}</strong> (${pos.minsToNext} Min.) Â· ${pos.progressPct}%
      </div>
      <div style="margin-bottom:6px;">
        ${listHtml || '<div style="font-size:12px; color:#666;">Keine sichtbaren Profile im aktuellen Filter.</div>'}
      </div>
      ${anonCount > 0 ? `<div style="font-size:11px; color:#544a39; background:#f2eadc; padding:4px 7px; border-radius:8px; margin-bottom:5px;">ðŸŽ§ +${anonCount} anonym (Â«Nur mitfahrenÂ»)</div>` : ''}
      <div style="font-size:10px; color:#7c8c83;">
        ${realCount} Live Â· ${demoCount} Demo (Art. 50 KI-VO analog) Â· ðŸ”’ Fahrplanbasiert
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
   Zero-Dependency SVG-Korridorkarte (Fallback, wenn vendor/leaflet fehlt)
   ========================================================================== */

const SVG_BOUNDS = {
  pilot: { minLng: 8.42, maxLng: 9.52, minLat: 47.28, maxLat: 47.58 },
  overview: { minLng: 8.20, maxLng: 9.85, minLat: 46.78, maxLat: 47.76 }
};

function renderSvgFallbackMap(inst) {
  const { container, dark, filters, snapshot, preset } = inst;
  if (!container) return;

  const b = SVG_BOUNDS[preset || 'overview'] || SVG_BOUNDS.overview;
  const W = 900;
  const H = 560;
  const proj = (lat, lng) => ({
    x: ((lng - b.minLng) / (b.maxLng - b.minLng)) * W,
    y: H - ((lat - b.minLat) / (b.maxLat - b.minLat)) * H
  });

  const bg = dark ? '#101d16' : '#ede7db';
  const gridCol = dark ? 'rgba(255,255,255,0.05)' : 'rgba(23,36,29,0.06)';
  const landFill = dark ? '#172b21' : '#e2dac9';
  const landStroke = dark ? '#2d5943' : '#b7ad9a';

  // CH-Polygon projizieren
  const chCoords = (cachedSwitzerlandGeoJson || CH_FALLBACK_GEOJSON).features[0]?.geometry?.coordinates?.[0] || [];
  const chPoints = chCoords.map(([lng, lat]) => {
    const p = proj(lat, lng);
    return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
  }).join(' ');

  // Korridore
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

  // BahnhÃ¶fe
  const seen = new Set();
  const stopsSvg = ROUTES.flatMap((r) => r.stops).filter((s) => {
    if (seen.has(s.name)) return false;
    seen.add(s.name);
    return true;
  }).map((s) => {
    const p = proj(s.lat, s.lng);
    const isHsg = s.name === 'St. Gallen';
    const textCol = dark ? '#e7f0eb' : '#17241d';
    const labelBg = dark ? 'rgba(11,20,16,0.78)' : 'rgba(255,255,255,0.82)';
    return `
      <g transform="translate(${p.x.toFixed(1)}, ${p.y.toFixed(1)})">
        <circle r="${isHsg ? 8.5 : 5}" fill="${isHsg ? '#0f5c32' : (dark ? '#e3d9c6' : '#17241d')}" stroke="#ffffff" stroke-width="2.5" />
        <rect x="10" y="-12" width="${Math.max(58, (s.name.length + (isHsg ? 6 : 0)) * 6.8)}" height="20" rx="6" fill="${labelBg}" />
        <text x="16" y="2" font-size="11.5" font-weight="${isHsg ? 800 : 650}" fill="${textCol}" font-family="Inter, sans-serif">
          ${escapeHtml(isHsg ? 'ðŸŽ“ St. Gallen (HSG)' : s.name)}
        </text>
      </g>
    `;
  }).join('');

  // Animierte ZÃ¼ge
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
        const cx = (idx - (Math.min(3, visible.length) - 1) / 2) * 18;
        const fill = m.intent === 'lernen' ? INTENTS.lernen.color : INTENTS.reden.color;
        return `
          <circle cx="${cx}" cy="-26" r="10.5" fill="${fill}" stroke="#ffffff" stroke-width="2" />
          <text x="${cx}" y="-22.5" text-anchor="middle" fill="#ffffff" font-size="8.5" font-weight="800" font-family="Inter, sans-serif">${escapeHtml(initials(m.displayName))}</text>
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
    <svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice" style="width:100%; height:100%; display:block; background:${bg};">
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
   Ã–ffentliche API (Leaflet mit automatischem SVG-Fallback)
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
    ...(filters || {})
  };

  // Modus A: Zero-Dependency SVG-Korridorkarte, falls Leaflet (vendor/leaflet/leaflet.js) nicht geladen ist
  if (typeof window.L === 'undefined') {
    const inst = {
      elementId,
      container,
      mode: 'svg',
      dark,
      preset: dark ? 'pilot' : 'overview',
      filters: mergedFilters,
      snapshot,
      timer: null
    };
    instances.set(elementId, inst);
    loadSwitzerlandGeoJson().then(() => renderSvgFallbackMap(inst));
    renderSvgFallbackMap(inst);
    inst.timer = setInterval(() => renderSvgFallbackMap(inst), isTimeLapseRunning() ? 450 : 1200);
    return inst;
  }

  // Modus B: Volle Leaflet-Karte
  // Schutz gegen bereits initialisierten Leaflet-Container
  if (container._leaflet_id) {
    container._leaflet_id = null;
    container.innerHTML = '';
  }

  const L = window.L;
  const map = L.map(container, {
    zoomControl: !dark,
    attributionControl: !dark,
    preferCanvas: true
  }).setView([47.43, 8.95], 10);

  // Dezente Grundkarte (online) + CH-GeoJSON-Silhouette (offline-sicher)
  const baseTileUrl = dark
    ? 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png'
    : 'https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png';
  const baseTileLayer = L.tileLayer(baseTileUrl, {
    maxZoom: 18,
    minZoom: 7,
    opacity: dark ? 0.65 : 0.78,
    attribution: 'Â© OpenStreetMap Â· Â© CARTO'
  }).addTo(map);

  const chGeoLayer = L.layerGroup().addTo(map);
  const bavRailLayer = L.tileLayer(
    'https://wmts.geo.admin.ch/1.0.0/ch.bav.schienennetz/default/current/3857/{z}/{x}/{y}.png',
    {
      maxZoom: 16,
      minZoom: 7,
      opacity: dark ? 0.5 : 0.65,
      attribution: 'Â© swisstopo / BAV'
    }
  );
  const corridorLayer = L.layerGroup().addTo(map);
  const stopsLayer = L.layerGroup().addTo(map);
  const trainsLayer = L.layerGroup().addTo(map);

  let resizeObserver = null;
  if (typeof ResizeObserver !== 'undefined') {
    resizeObserver = new ResizeObserver(() => {
      try { map.invalidateSize(); } catch {}
    });
    resizeObserver.observe(container);
  }

  const inst = {
    elementId,
    container,
    mode: 'leaflet',
    map,
    dark,
    filters: mergedFilters,
    snapshot,
    layers: { baseTileLayer, chGeoLayer, bavRailLayer, corridorLayer, stopsLayer, trainsLayer },
    trainMarkers: new Map(),
    resizeObserver,
    timer: null
  };

  instances.set(elementId, inst);

  if (inst.filters.railNetwork) {
    bavRailLayer.addTo(map);
  }
  drawRoutesAndStops(inst);
  refreshLeafletLayers(inst);

  // GeoJSON asynchron nachladen (blockiert initiales Rendern nicht)
  loadSwitzerlandGeoJson().then((geo) => {
    if (!instances.has(elementId)) return;
    L.geoJSON(geo, {
      style: {
        color: dark ? '#2d5943' : '#7b8f83',
        weight: 1.5,
        fillColor: dark ? '#13241b' : '#ebe5d8',
        fillOpacity: 0.28
      }
    }).addTo(chGeoLayer);
  });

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
    L.polyline(latlngs, {
      color: route.isPilot ? '#0f5c32' : '#7ba7b3',
      weight: route.isPilot ? 5 : 3,
      opacity: route.isPilot ? 0.92 : 0.72,
      dashArray: route.isPilot ? null : '7 7'
    }).addTo(corridorLayer);

    route.stops.forEach((s) => {
      if (seenStops.has(s.name)) return;
      seenStops.add(s.name);
      const isCampusHub = s.name === 'St. Gallen';
      const marker = L.circleMarker([s.lat, s.lng], {
        radius: isCampusHub ? 8 : 5,
        color: '#ffffff',
        weight: 2,
        fillColor: isCampusHub ? '#0f5c32' : (inst.dark ? '#e3d9c6' : '#17241d'),
        fillOpacity: 1
      });
      marker.bindTooltip(isCampusHub ? 'ðŸŽ“ St. Gallen (HSG)' : s.name, {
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
        `<div style="font-size:11px;"><strong>${escapeHtml(d.departure)}</strong> ${escapeHtml(d.line)} â†’ ${escapeHtml(d.to)} ${d.delayMin > 0 ? `<span style="color:#c94038;">+${d.delayMin}'</span>` : ''}</div>`
      ).join('');
      layer.bindPopup(`
        <div style="font-family:Inter, sans-serif; min-width:170px;">
          <strong style="color:#0f5c32;">ðŸš‰ ${escapeHtml(hub.station)}</strong>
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

  const hasBav = inst.map.hasLayer(inst.layers.bavRailLayer);
  if (inst.filters.railNetwork && !hasBav) {
    inst.layers.bavRailLayer.addTo(inst.map);
  } else if (!inst.filters.railNetwork && hasBav) {
    inst.map.removeLayer(inst.layers.bavRailLayer);
  }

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

export function focusMapView(elementId, preset = 'pilot') {
  const inst = instances.get(elementId);
  if (!inst) return;

  if (inst.mode === 'svg') {
    inst.preset = preset;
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
