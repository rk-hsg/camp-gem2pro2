/**
 * Campus Commuters â€“ Utility-Funktionen (Zero-Dependency ES Module)
 * Sanitization, Zeitformatierung, Life-Cycle-Berechnung & Ton-Reflexion
 */

import { APP_CONFIG, ROLES } from './config.js';

export function uid(prefix = 'id') {
  const rand = Math.random().toString(36).slice(2, 8);
  const time = Date.now().toString(36).slice(-5);
  return `${prefix}_${time}${rand}`;
}

export function pairId(uidA, uidB) {
  return [String(uidA), String(uidB)].sort().join('__');
}

export function escapeHtml(value) {
  if (value === null || value === undefined) return '';
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function sanitizeText(value, maxLen = 400) {
  if (typeof value !== 'string') return '';
  return value.replace(/\s+/g, ' ').trim().slice(0, maxLen);
}

export function initials(name = '') {
  const cleaned = String(name).replace(/[^a-zA-ZÃ¤Ã¶Ã¼Ã„Ã–ÃœÃŸ\s-]/g, '').trim();
  if (!cleaned) return 'HS';
  const parts = cleaned.split(/[\s-]+/).filter(Boolean);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function avatarColor(seed = '') {
  const palette = [
    '#0f5c32',
    '#1f7a4a',
    '#4f7d89',
    '#7ba7b3',
    '#8b6f4e',
    '#3d5a47',
    '#667c5c'
  ];
  let hash = 0;
  const str = String(seed);
  for (let i = 0; i < str.length; i += 1) {
    hash = ((hash << 5) - hash) + str.charCodeAt(i);
    hash |= 0;
  }
  return palette[Math.abs(hash) % palette.length];
}

export function formatTime(ts) {
  if (!ts) return '--:--';
  const d = new Date(ts);
  if (Number.isNaN(d.getTime())) return '--:--';
  return d.toLocaleTimeString('de-CH', { hour: '2-digit', minute: '2-digit' });
}

export function formatDateCH(ts = Date.now()) {
  const d = new Date(ts);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('de-CH', {
    weekday: 'short',
    day: '2-digit',
    month: 'short'
  });
}

export function formatRelativeTime(ts) {
  if (!ts) return '';
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 45) return 'gerade eben';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `vor ${diffMin} Min.`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `vor ${diffHr} Std.`;
  const diffDays = Math.floor(diffHr / 24);
  return `vor ${diffDays} T.`;
}

export function safeJsonParse(raw, fallback = null) {
  if (!raw || typeof raw !== 'string') return fallback;
  try {
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

export function deepClone(obj) {
  if (typeof structuredClone === 'function') {
    return structuredClone(obj);
  }
  return JSON.parse(JSON.stringify(obj));
}

export function debounce(fn, waitMs = 200) {
  let timer = null;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), waitMs);
  };
}

export function getQueryParams() {
  const searchParams = new URLSearchParams(window.location.search);
  const hashQuery = window.location.hash.includes('?')
    ? window.location.hash.slice(window.location.hash.indexOf('?') + 1)
    : '';
  const hashParams = new URLSearchParams(hashQuery);
  const pick = (key) => searchParams.get(key) || hashParams.get(key) || '';
  return {
    mode: pick('mode') || 'mobile',
    room: sanitizeRoomId(pick('room') || APP_CONFIG.defaultRoomId),
    route: pick('route') || '',
    demo: pick('demo') === '1'
  };
}

export function sanitizeRoomId(roomId) {
  const cleaned = String(roomId || '')
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 48);
  return cleaned || APP_CONFIG.defaultRoomId;
}

export function buildJoinUrl(roomId, extraParams = {}) {
  const url = new URL(window.location.href);
  url.search = '';
  url.hash = '';
  url.searchParams.set('room', sanitizeRoomId(roomId));
  Object.entries(extraParams).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== '') {
      url.searchParams.set(k, String(v));
    }
  });
  return url.toString();
}

export function computeLifecycleStage(user) {
  if (!user) return { key: 'visitor', label: 'Peripheral (Visitor)', step: 1 };
  const stats = user.systemProfile || {};
  const score = (stats.sharedRides || 0) * 2 + (stats.messagesSent || 0) + (stats.m2mReplies || 0) * 2;

  if (user.role === 'host' || score >= 12) {
    return { key: 'veteran', label: 'Veteran (Streckenhost)', step: 4 };
  }
  if (user.role === 'regular' || score >= 4) {
    return { key: 'insider', label: 'Insider (Mitpendelnd)', step: 3 };
  }
  if (user.role === 'novice' || score >= 1 || user.intent !== 'mitfahren') {
    return { key: 'inbound', label: 'Inbound (Neu dabei)', step: 2 };
  }
  return { key: 'peripheral', label: 'Peripheral (Beobachter:in)', step: 1 };
}

export function computeEngagementTier(user) {
  if (!user) return 'lurker';
  if (user.role === 'host') return 'creator';
  const stats = user.systemProfile || {};
  const activity = (stats.messagesSent || 0) + (stats.sharedRides || 0) + (stats.ritualsJoined || 0);
  if (user.role === 'regular' || activity >= 2) return 'contributor';
  if (user.intent === 'mitfahren' && activity === 0) return 'lurker';
  return user.role === 'lurker' ? 'lurker' : 'contributor';
}

export function getRoleMeta(roleId) {
  return ROLES[roleId] || ROLES.novice;
}

export function checkNetiquetteTone(text) {
  const input = String(text || '').trim();
  if (!input) return { flagged: false, reason: '', suggestion: '' };

  const harshPatterns = [
    { re: /\b(ausbrems\w*|nerv\w*|dumm\w*|blÃ¶d\w*|idiot\w*|halt\s+die\s+klappe|shut\s+up)\b/i, type: 'abwertend' },
    { re: /\b(trainier\s+erst\s+mal|lern\s+erst\s+mal|peinlich|unfÃ¤hig|keine\s+ahnung)\b/i, type: 'herabsetzend' },
    { re: /!{3,}/, type: 'aggressiv' }
  ];

  const match = harshPatterns.find((p) => p.re.test(input));
  if (!match) return { flagged: false, reason: '', suggestion: '' };

  return {
    flagged: true,
    type: match.type,
    reason: 'Dein Entwurf kÃ¶nnte im Textchat schÃ¤rfer ankommen als gemeint (Cues-Filtered-Out-Effekt).',
    suggestion: 'Ich habe dazu eine andere Erfahrung gemacht â€“ lass uns gerne kurz abstimmen, was im Lernzug fÃ¼r alle gut passt.'
  };
}
