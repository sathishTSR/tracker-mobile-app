let idCounter = 0;

export function createUniqueId(prefix = 'id') {
  idCounter = (idCounter + 1) % 1000000;
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}-${Date.now()}-${idCounter}-${rand}`;
}

export function normalizeListeningRules(rules) {
  if (!Array.isArray(rules)) {
    return { rules: [], changed: false };
  }

  const seenIds = new Set();
  let changed = false;
  const normalized = [];

  for (const rule of rules) {
    if (!rule || typeof rule !== 'object') {
      changed = true;
      continue;
    }
    const rawId = typeof rule.id === 'string' ? rule.id.trim() : '';
    let id = rawId;
    if (!id || id === 'null' || seenIds.has(id)) {
      id = createUniqueId('rule');
      changed = true;
    }
    seenIds.add(id);
    normalized.push(id === rule.id ? rule : { ...rule, id });
  }

  return { rules: normalized, changed };
}

export function formatTime(postTime) {
  if (!postTime) {
    return '';
  }
  return new Date(postTime)
    .toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    })
    .replace(/\b(am|pm)\b/gi, (m) => m.toUpperCase());
}

export function formatFullTimestamp(postTime) {
  if (!postTime) {
    return '';
  }
  const date = new Date(postTime);
  const now = new Date();
  const startOfToday = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate()
  ).getTime();
  const startOfItemDay = new Date(
    date.getFullYear(),
    date.getMonth(),
    date.getDate()
  ).getTime();
  const diffDays = Math.round(
    (startOfToday - startOfItemDay) / (1000 * 60 * 60 * 24)
  );

  const day = date.toLocaleDateString([], { weekday: 'short' });
  const dateText = date.toLocaleDateString([], {
    month: 'short',
    day: 'numeric',
  });
  const time = formatTime(postTime);

  if (diffDays > 7) {
    return `${dateText} • ${time} • ${day}`;
  }
  return `${day} • ${time} • ${dateText}`;
}

export function formatDayLabel(postTime) {
  if (!postTime) {
    return 'Unknown Date';
  }
  const date = new Date(postTime);
  const now = new Date();

  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const startOfItemDay = new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
  const diffDays = Math.round((startOfToday - startOfItemDay) / (1000 * 60 * 60 * 24));

  if (diffDays === 0) {
    return 'Today';
  }
  if (diffDays === 1) {
    return 'Yesterday';
  }
  return date.toLocaleDateString([], {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
}

export function groupNotificationsByDay(items) {
  const groups = new Map();

  for (const item of items) {
    const label = formatDayLabel(item.postTime);
    if (!groups.has(label)) {
      groups.set(label, []);
    }
    groups.get(label).push(item);
  }

  return Array.from(groups.entries()).map(([title, data]) => ({
    title,
    data,
  }));
}

export function mergeNotifications(existing, incomingList) {
  const seen = new Set();
  const merged = [];

  for (const item of [...incomingList, ...existing]) {
    if (!item || !item.id || seen.has(item.id)) {
      continue;
    }
    seen.add(item.id);
    merged.push(item);
  }

  return merged.sort((a, b) => (b.postTime || 0) - (a.postTime || 0));
}

export function getAppInitials(appName) {
  const clean = (appName || '?').trim();
  const parts = clean.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return clean.slice(0, 2).toUpperCase();
}

const BADGE_PALETTE = [
  '#1F2937',
  '#B91C1C',
  '#1D4ED8',
  '#0F766E',
  '#7C2D12',
  '#4338CA',
  '#0369A1',
  '#4D7C0F',
];

export function getAppBadgeColor(packageName) {
  const str = packageName || 'default';
  let hash = 0;
  for (let i = 0; i < str.length; i += 1) {
    hash = (hash * 31 + str.charCodeAt(i)) | 0;
  }
  return BADGE_PALETTE[Math.abs(hash) % BADGE_PALETTE.length];
}
