export const DRAFT_KEY = 'spacebook:draft:v1';
export const emptyDraft = () => ({
  spaceId: null, date: '', startHour: 9, hours: 1, people: 1, serviceIds: [],
});

function readDraft() {
  try {
    const saved = JSON.parse(localStorage.getItem(DRAFT_KEY));
    if (saved?.version !== 1 || !Number.isSafeInteger(saved.spaceId) || saved.spaceId < 1) return null;
    const {spaceId, date, startHour, hours, people, serviceIds, reviewed} = saved;
    if (typeof date !== 'string' || ![hours, startHour, people].every(n => n === null || Number.isFinite(n)) ||
        !Array.isArray(serviceIds) || !serviceIds.every(id => typeof id === 'string')) return null;
    return {spaceId, date, startHour, hours, people, serviceIds, reviewed: reviewed === true};
  } catch {
    return null;
  }
}

let current = readDraft();
let persisted = true;
export function isPersisted() {
  return persisted;
}

export function getDraft() {
  return current;
}

export function updateDraft(fields) {
  current = {...(current || emptyDraft()), ...fields};
  try {
    localStorage.setItem(DRAFT_KEY, JSON.stringify({version: 1, ...current}));
    persisted = true;
  } catch {
    persisted = false;
  }
  return persisted;
}

export function changeRoom(room) {
  const draft = current || emptyDraft();
  return updateDraft({
    spaceId: room.id,
    serviceIds: draft.serviceIds.filter(id => room.services.includes(id)),
    reviewed: false,
  });
}

export function clearDraft() {
  current = null;
  try {
    localStorage.removeItem(DRAFT_KEY);
  } catch {
    // The in-memory draft also works when Web Storage is disabled.
  }
}

export function bookingPayload({spaceId, date, startHour, hours, people, serviceIds}) {
  return {spaceId, date, startHour, hours, people, serviceIds};
}
