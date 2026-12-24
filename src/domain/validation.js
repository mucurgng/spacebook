export function validDate(date, today) {
  if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date) || date < today) return false;
  const parsed = new Date(date + 'T12:00:00Z');
  return Number.isFinite(+parsed) && parsed.toISOString().slice(0, 10) === date;
}

function inRange(value, min, max) {
  return Number.isInteger(value) && value >= min && value <= max;
}

export function validateStep(step, draft, room, meta, tariffs) {
  const errors = {};
  const {date, startHour, hours, people, serviceIds} = draft;
  if (step === 1 && (!room || room.id !== draft.spaceId)) {
    errors.spaceId = 'Выберите помещение.';
  }
  if (step === 2) {
    const {openHour, closeHour, minHours, maxHours} = tariffs;
    if (!validDate(date, meta.today)) errors.date = 'Выберите сегодняшнюю или будущую дату.';
    if (!inRange(startHour, openHour, closeHour - 1)) {
      errors.startHour = 'Укажите целый час от ' + openHour + ' до ' + (closeHour - 1) + '.';
    }
    if (!inRange(hours, minHours, maxHours)) {
      errors.hours = 'Укажите целое число часов от ' + minHours + ' до ' + maxHours + '.';
    } else if (!errors.startHour && startHour + hours > closeHour) {
      errors.hours = 'Бронь должна закончиться до ' + closeHour + ':00 включительно.';
    }
    if (!inRange(people, 1, room.capacity)) {
      errors.people = 'Допустимое число участников от 1 до ' + room.capacity + '.';
    }
  }
  if (step === 3 && (!Array.isArray(serviceIds) ||
      new Set(serviceIds).size !== serviceIds.length ||
      serviceIds.some(id => !room.services.includes(id)))) {
    errors.serviceIds = 'Выберите доступные услуги без повторов.';
  }
  return {valid: !Object.keys(errors).length, errors};
}

export function firstInvalidStep(draft, room, meta, tariffs) {
  for (const step of [1, 2, 3]) {
    if (!validateStep(step, draft, room, meta, tariffs).valid) return step;
  }
  return 4;
}

// Both ranges are half-open. A booking ending at 14:00 leaves 14:00 free.
export function checkInterval(start, hours, busy, tariffs) {
  if (!inRange(hours, tariffs.minHours, tariffs.maxHours)) return {reason: 'duration'};
  const end = start + hours;
  if (!Number.isInteger(start) || start < tariffs.openHour || end > tariffs.closeHour) {
    return {reason: 'closed'};
  }
  const conflict = busy.find(item => start < item.startHour + item.hours && item.startHour < end);
  return conflict ? {reason: 'busy', conflict} : {reason: null};
}

export function freeStarts(busy, hours, tariffs) {
  const result = [];
  for (let start = tariffs.openHour; start < tariffs.closeHour; start++) {
    if (!checkInterval(start, hours, busy, tariffs).reason) result.push(start);
  }
  return result;
}
