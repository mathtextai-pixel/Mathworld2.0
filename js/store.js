// Progress is kept on this device only. Nothing is sent anywhere.

const KEY = 'mathworld.v1';

function read() {
  try {
    return JSON.parse(localStorage.getItem(KEY)) || { levels: {} };
  } catch {
    return { levels: {} };
  }
}

function write(data) {
  try {
    localStorage.setItem(KEY, JSON.stringify(data));
  } catch {
    // Storage can be blocked or full; the level still works, it just won't remember.
  }
}

export function getLevel(id) {
  return read().levels[id] || {};
}

export function saveLevel(id, patch) {
  const data = read();
  data.levels[id] = { ...(data.levels[id] || {}), ...patch };
  write(data);
}

export function resetAll() {
  try {
    localStorage.removeItem(KEY);
  } catch {
    // ignore
  }
}
