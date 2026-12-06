/**
 * Campus Commuters – SBB / ÖV-Adapter (transport.opendata.ch)
 *
 * Funktionen:
 *  - Bahnhofssuche (searchStations)
 *  - Umkreissuche per Koordinaten (findNearestStation)
 *  - Live-Abfahrtstafeln & Verbindungen (getDepartures)
 *  - Netz-Abfrage über Ostschweizer/CH-Pendel-Hubs (fetchNetworkHubs)
 *  - Fahrplan- & verspätungsbasierte Positions-, Fortschritts- und Richtungsberechnung (computeTrainPosition)
 */

import { DEFAULT_TRAINS, ROUTES } from './config.js';

const API_BASE = 'https://transport.opendata.ch/v1';
const FETCH_TIMEOUT_MS = 4500;

const cache = new Map();

function cacheGet(key) {
  const hit = cache.get(key);
  if (!hit) return null;
  if (Date.now() > hit.expiresAt) {
    cache.delete(key);
    return null;
  }
  return hit.value;
}

function cacheSet(key, value, ttlMs = 60_000) {
  cache.set(key, { value, expiresAt: Date.now() + ttlMs });
}

async function fetchJsonWithTimeout(url, timeoutMs = FETCH_TIMEOUT_MS) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

function getAllLocalStops() {
  const map = new Map();
  ROUTES.forEach((route) => {
    route.stops.forEach((stop) => {
      if (!map.has(stop.name)) {
        map.set(stop.name, {
          id: stop.id,
          name: stop.name,
          lat: stop.lat,
          lng: stop.lng,
          routeId: route.id
        });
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
  const a = Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function computeBearingDeg(lat1, lng1, lat2, lng2) {
  const toRad = (d) => (d * Math.PI) / 180;
  const toDeg = (r) => (r * 180) / Math.PI;
  const phi1 = toRad(lat1);
  const phi2 = toRad(lat2);
  const dLam = toRad(lng2 - lng1);
  const y = Math.sin(dLam) * Math.cos(phi2);
  const x = Math.cos(phi1) * Math.sin(phi2) - Math.sin(phi1) * Math.cos(phi2) * Math.cos(dLam);
  return (toDeg(Math.atan2(y, x)) + 360) % 360;
}

function inferRouteIdByStation(stationName = '') {
  const q = String(stationName).toLowerCase();
  const match = ROUTES.find((r) =>
    r.stops.some((s) => s.name.toLowerCase().includes(q) || q.includes(s.name.toLowerCase()))
  );
  return match ? match.id : 'zh-sg';
}

function formatIsoToHHMM(isoStr) {
  if (!isoStr) return '--:--';
  const d = new Date(isoStr);
  if (Number.isNaN(d.getTime())) return '--:--';
  return d.toLocaleTimeString('de-CH', { hour: '2-digit', minute: '2-digit' });
}

function parseHHMMToMinutes(hhmm) {
  const [h, m] = String(hhmm || '07:07').split(':').map(Number);
  return (Number.isFinite(h) ? h : 7) * 60 + (Number.isFinite(m) ? m : 7);
}

export async function searchStations(query) {
  const q = String(query || '').trim();
  if (q.length < 2) return getAllLocalStops().slice(0, 8);

  const key = `stations:${q.toLowerCase()}`;
  const cached = cacheGet(key);
  if (cached) return cached;

  try {
    const url = `${API_BASE}/locations?query=${encodeURIComponent(q)}&type=station`;
    const data = await fetchJsonWithTimeout(url);
    const list = (data.stations || [])
      .filter((s) => s.id && s.name && s.coordinate?.x && s.coordinate?.y)
      .slice(0, 8)
      .map((s) => ({
        id: String(s.id),
        name: s.name,
        lat: Number(s.coordinate.x),
        lng: Number(s.coordinate.y),
        routeId: inferRouteIdByStation(s.name),
        source: 'opendata'
      }));

    if (list.length) {
      cacheSet(key, list, 10 * 60_000);
      return list;
    }
  } catch {
    // Fallback
  }

  const local = getAllLocalStops().filter((s) => s.name.toLowerCase().includes(q.toLowerCase()));
  return local.length ? local : getAllLocalStops().slice(0, 6);
}

export async function findNearestStation(lat, lng) {
  const key = `near:${lat.toFixed(3)},${lng.toFixed(3)}`;
  const cached = cacheGet(key);
  if (cached) return cached;

  try {
    const url = `${API_BASE}/locations?x=${encodeURIComponent(lat)}&y=${encodeURIComponent(lng)}&type=station`;
    const data = await fetchJsonWithTimeout(url);
    const stations = (data.stations || [])
      .filter((s) => s.id && s.name && s.coordinate?.x && s.coordinate?.y)
      .map((s) => ({
        id: String(s.id),
        name: s.name,
        lat: Number(s.coordinate.x),
        lng: Number(s.coordinate.y),
        distanceKm: haversineKm(lat, lng, Number(s.coordinate.x), Number(s.coordinate.y)),
        routeId: inferRouteIdByStation(s.name),
        source: 'opendata'
      }))
      .sort((a, b) => a.distanceKm - b.distanceKm);

    if (stations[0]) {
      cacheSet(key, stations[0], 5 * 60_000);
      return stations[0];
    }
  } catch {
    // Fallback
  }

  const local = getAllLocalStops()
    .map((s) => ({ ...s, distanceKm: haversineKm(lat, lng, s.lat, s.lng), source: 'local' }))
    .sort((a, b) => a.distanceKm - b.distanceKm);

  return local[0] || null;
}

export async function getDepartures(fromStation, toStation = 'St. Gallen', limit = 5) {
  const from = String(fromStation || 'Zürich HB').trim();
  const to = from.toLowerCase().includes('st. gallen') ? 'Zürich HB' : String(toStation || 'St. Gallen').trim();
  const routeId = inferRouteIdByStation(from);
  const route = ROUTES.find((r) => r.id === routeId) || ROUTES[0];

  const key = `dep:${from.toLowerCase()}->${to.toLowerCase()}`;
  const cached = cacheGet(key);
  if (cached) return cached;

  try {
    const url = `${API_BASE}/connections?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}&limit=${limit}&transportations[]=train`;
    const data = await fetchJsonWithTimeout(url);
    const connections = (data.connections || [])
      .map((conn, idx) => {
        const dep = conn.from || {};
        const arr = conn.to || {};
        const firstTrainSection = (conn.sections || []).find((sec) => sec.journey) || conn.sections?.[0];
        const journey = firstTrainSection?.journey;
        const category = journey?.category || 'IC';
        const number = journey?.number || '';
        const line = `${category}${number ? ` ${number}` : ''}`.trim();
        const depHHMM = formatIsoToHHMM(dep.departure);
        const arrHHMM = formatIsoToHHMM(arr.arrival);
        const delayMin = Number(dep.delay || 0);
        const durMin = Math.max(
          10,
          Math.round((new Date(arr.arrival).getTime() - new Date(dep.departure).getTime()) / 60_000) || route.durationMin
        );

        const passList = (journey?.passList || [])
          .filter((p) => p.station?.name && p.station?.coordinate?.x && p.station?.coordinate?.y)
          .map((p) => ({
            name: p.station.name,
            lat: Number(p.station.coordinate.x),
            lng: Number(p.station.coordinate.y),
            departure: p.departure || p.arrival || null,
            arrival: p.arrival || p.departure || null,
            delayMin: Number(p.delay || delayMin || 0)
          }));

        const cleanId = `${category.toLowerCase()}${number || idx}-${depHHMM.replace(':', '')}-${routeId}`;
        return {
          id: cleanId,
          routeId,
          line,
          direction: to.toLowerCase().includes('st. gallen') ? 'Hinfahrt' : 'Rückfahrt',
          from: dep.station?.name || from,
          to: arr.station?.name || to,
          departure: depHHMM,
          arrival: arrHHMM,
          departureIso: dep.departure || null,
          arrivalIso: arr.arrival || null,
          delayMin,
          durationMin: durMin,
          defaultWagon: route.defaultWagon,
          platform: dep.platform ? `Gleis ${dep.platform}` : 'Gleis n/a',
          isRitualTrain: routeId === 'zh-sg' && depHHMM === '07:07',
          stops: passList.length >= 2 ? passList : route.stops,
          source: 'opendata'
        };
      })
      .filter((item) => item.departure !== '--:--');

    if (connections.length) {
      const ritual = DEFAULT_TRAINS.find((t) => t.id === 'ic1-0707-zh-sg');
      const hasRitual = connections.some((c) => c.id === 'ic1-0707-zh-sg' || c.isRitualTrain);
      const merged = routeId === 'zh-sg' && ritual && !hasRitual
        ? [ritual, ...connections.slice(0, limit - 1)]
        : connections;

      cacheSet(key, merged, 60_000);
      return merged;
    }
  } catch {
    // Fallback
  }

  const fallback = DEFAULT_TRAINS.filter((t) => t.routeId === routeId);
  return fallback.length ? fallback : DEFAULT_TRAINS.slice(0, 4);
}

export async function fetchNetworkHubs(
  hubNames = ['Zürich HB', 'Winterthur', 'St. Gallen', 'Rapperswil', 'Sargans', 'Romanshorn']
) {
  const key = `hubs:${hubNames.join('|')}`;
  const cached = cacheGet(key);
  if (cached) return cached;

  const results = await Promise.all(
    hubNames.map(async (hubName) => {
      try {
        const url = `${API_BASE}/stationboard?station=${encodeURIComponent(hubName)}&limit=4&transportations[]=train`;
        const data = await fetchJsonWithTimeout(url, 3800);
        const departures = (data.stationboard || []).map((item) => ({
          line: `${item.category || 'Zug'} ${item.number || ''}`.trim(),
          to: item.to || '',
          departure: formatIsoToHHMM(item.stop?.departure),
          delayMin: Number(item.stop?.delay || 0),
          platform: item.stop?.platform ? `Gl. ${item.stop.platform}` : ''
        }));
        return {
          station: data.station?.name || hubName,
          lat: Number(data.station?.coordinate?.x || 0),
          lng: Number(data.station?.coordinate?.y || 0),
          departures,
          source: 'opendata'
        };
      } catch {
        const localStop = getAllLocalStops().find((s) => s.name === hubName);
        const localTrains = DEFAULT_TRAINS
          .filter((t) => t.from === hubName || t.to === hubName)
          .slice(0, 3)
          .map((t) => ({
            line: t.line,
            to: t.from === hubName ? t.to : t.from,
            departure: t.departure,
            delayMin: 0,
            platform: t.platform || ''
          }));
        return {
          station: hubName,
          lat: localStop?.lat || 47.4232,
          lng: localStop?.lng || 9.3699,
          departures: localTrains,
          source: 'local'
        };
      }
    })
  );

  cacheSet(key, results, 90_000);
  return results;
}

export function computeTrainPosition(train, nowMs = Date.now()) {
  const route = ROUTES.find((r) => r.id === train.routeId) || ROUTES[0];
  let stops = Array.isArray(train.stops) && train.stops.length >= 2 ? train.stops : route.stops;

  const isReturn = train.direction === 'Rückfahrt' ||
    (stops[0]?.name && train.from && stops[stops.length - 1]?.name === train.from);
  if (isReturn && stops === route.stops) {
    const totalDur = route.durationMin || 65;
    stops = [...route.stops].reverse().map((s) => ({
      ...s,
      minOffset: Math.max(0, totalDur - (s.minOffset || 0))
    }));
  }

  const delayMin = Number(train.delayMin || 0);
  const durationMin = Math.max(10, Number(train.durationMin || route.durationMin || 65));

  let progress = 0;
  let status = 'unterwegs';

  if (train.departureIso && train.arrivalIso) {
    const depMs = new Date(train.departureIso).getTime() + delayMin * 60_000;
    const arrMs = new Date(train.arrivalIso).getTime() + delayMin * 60_000;
    if (nowMs <= depMs) {
      progress = 0.04;
      status = 'bereit';
    } else if (nowMs >= arrMs) {
      progress = 0.98;
      status = 'angekommen';
    } else {
      progress = (nowMs - depMs) / Math.max(60_000, arrMs - depMs);
      status = delayMin > 0 ? `+${delayMin} Min.` : 'pünktlich';
    }
  } else {
    const nowDate = new Date(nowMs);
    const nowMinutes = nowDate.getHours() * 60 + nowDate.getMinutes() + nowDate.getSeconds() / 60;
    const depMin = parseHHMMToMinutes(train.departure) + delayMin;
    const arrMin = depMin + durationMin;

    if (nowMinutes >= depMin && nowMinutes <= arrMin) {
      progress = (nowMinutes - depMin) / durationMin;
      status = delayMin > 0 ? `+${delayMin} Min.` : 'pünktlich';
    } else {
      const cycleSec = (nowMs / 1000) % 180;
      const hashOffset = (String(train.id || '').split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0) % 70) / 100;
      progress = (0.12 + hashOffset * 0.72 + (cycleSec / 180) * 0.25) % 0.94;
      if (progress < 0.08) progress = 0.08;
      status = delayMin > 0 ? `+${delayMin} Min.` : 'Fahrplan-Modus';
    }
  }

  progress = Math.max(0.01, Math.min(0.99, progress));

  const segmentFloat = progress * (stops.length - 1);
  const segIdx = Math.min(stops.length - 2, Math.floor(segmentFloat));
  const localT = segmentFloat - segIdx;

  const prevStop = stops[segIdx];
  const nextStop = stops[segIdx + 1] || stops[stops.length - 1];

  const lat = prevStop.lat + (nextStop.lat - prevStop.lat) * localT;
  const lng = prevStop.lng + (nextStop.lng - prevStop.lng) * localT;
  const bearingDeg = computeBearingDeg(prevStop.lat, prevStop.lng, nextStop.lat, nextStop.lng);

  const elapsedMin = progress * durationMin;
  const nextStopOffset = typeof nextStop.minOffset === 'number'
    ? nextStop.minOffset
    : Math.round(((segIdx + 1) / (stops.length - 1)) * durationMin);
  const minsToNext = Math.max(1, Math.round(nextStopOffset - elapsedMin + delayMin));

  return {
    trainId: train.id,
    routeId: train.routeId,
    progress,
    progressPct: Math.round(progress * 100),
    lat,
    lng,
    bearingDeg,
    delayMin,
    status,
    prevStop,
    nextStop,
    minsToNext,
    stopFloat: segmentFloat
  };
}
