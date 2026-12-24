import {api} from '../services/api.js';
import {checkInterval, freeStarts, validDate} from '../domain/validation.js';
import {calculatePrice} from '../domain/pricing.js';
import {changeRoom, getDraft, updateDraft} from '../state/draft.js';
import {displayDate, el, find, hour, interval, money} from './ui.js';

const DEFAULT_HOURS = 2;

function renderWeek(today, changeDate) {
  const day = new Date(today + 'T12:00:00Z');
  for (let i = 0; i < 7; i++) {
    const date = day.toISOString().slice(0, 10);
    const name = day.toLocaleDateString('ru-RU', {weekday: 'short', timeZone: 'UTC'});
    const button = el('button');
    button.type = 'button';
    button.dataset.date = date;
    button.setAttribute('aria-label', (i === 0 ? 'Сегодня, ' : '') + displayDate(date));
    button.append(el('span', name), el('strong', day.getUTCDate()));
    button.onclick = () => changeDate(date);
    find('#week').append(button);
    day.setUTCDate(day.getUTCDate() + 1);
  }
}

export function mountTimeline(room, tariffs, meta, {navigate, signal}) {
  const dateField = find('#timeline-date');
  const slots = find('#time-slots');
  const note = find('#schedule-note');
  const reserve = find('#reserve-time');
  const retry = find('#retry-slots');
  const reset = el('button', 'Сбросить', 'reset-time');
  const {openHour, closeHour, minHours, maxHours} = tariffs;
  const saved = getDraft()?.spaceId === room.id ? getDraft() : null;
  const requested = new URLSearchParams(location.search).get('date');
  const initialDate = [requested, saved?.date, meta.today].find(date => validDate(date, meta.today));
  let hours = Math.min(maxHours, Math.max(minHours, DEFAULT_HOURS));
  let start = null;
  let busy = null; // null means unknown, [] means the whole day is available.
  let controller;

  dateField.min = meta.today;
  dateField.value = initialDate;
  if (saved?.date === initialDate && !checkInterval(saved.startHour, saved.hours, [], tariffs).reason) {
    hours = saved.hours;
    start = saved.startHour;
  }

  function render(message = '', error = false) {
    find('#duration').textContent = hours + ' ч';
    find('#shorter').disabled = hours <= minHours || !busy;
    find('#longer').disabled = hours >= maxHours || !busy;
    for (const button of find('#week').children) {
      button.setAttribute('aria-pressed', String(button.dataset.date === dateField.value));
    }
    for (const button of slots.querySelectorAll('[data-hour]')) {
      const time = Number(button.dataset.hour);
      const picked = start !== null && time >= start && time < start + hours;
      const taken = busy?.some(item => time >= item.startHour && time < item.startHour + item.hours);
      const label = !busy ? 'нет данных' : taken ? 'занято' : picked ? 'выбрано' : 'свободно';
      button.disabled = !busy || taken;
      button.classList.toggle('taken', Boolean(taken));
      button.classList.toggle('picked', picked);
      button.setAttribute('aria-pressed', String(picked));
      button.setAttribute('aria-label', button.textContent + ', ' + label);
    }

    const ready = busy !== null && start !== null;
    reset.disabled = start === null;
    reserve.disabled = !ready;
    const selection = {date: dateField.value, startHour: start, hours, serviceIds: []};
    find('#chosen-time').textContent = ready ? interval(selection) : '—';
    find('#rent').textContent = ready ? money(calculatePrice(room, selection, [], tariffs).total) : '—';
    if (!message && ready) message = 'Выбрано ' + interval(selection) + '. Стоимость без дополнительных услуг.';
    if (!message && busy && !freeStarts(busy, hours, tariffs).length) {
      message = 'Нет свободного интервала такой длины. Смените дату или уменьшите длительность.';
    }
    note.textContent = message || 'Нажмите на час начала. Подсветятся все часы брони.';
    note.classList.toggle('problem', error);
  }

  function select(time) {
    if (!busy) return;
    start = null;
    const {reason, conflict} = checkInterval(time, hours, busy, tariffs);
    if (reason === 'closed') {
      return render('Бронь должна закончиться не позднее ' + hour(closeHour) + '. Выберите более раннее начало.', true);
    }
    if (reason === 'busy') {
      const requestedTime = interval({startHour: time, hours});
      return render('Нельзя выбрать ' + requestedTime + '. Уже занято ' + interval(conflict) + '.', true);
    }
    if (reason) return render('Проверьте длительность.', true);
    start = time;
    render();
  }

  function resize(delta) {
    hours = Math.max(minHours, Math.min(maxHours, hours + delta));
    if (start === null) render();
    else select(start);
  }

  async function loadDay(confirm = false) {
    controller?.abort();
    controller = new AbortController();
    const request = controller;
    const date = dateField.value;
    const previousStart = start;
    start = null;
    busy = null;
    retry.hidden = true;
    const valid = validDate(date, meta.today);
    dateField.setAttribute('aria-invalid', String(!valid));
    if (!valid) return render('Выберите сегодняшнюю или будущую дату.', true);
    render(confirm ? 'Проверяем выбранное время…' : 'Загружаем расписание…');
    try {
      const result = await api.bookings({spaceId: room.id, date}, {signal: request.signal});
      if (request.signal.aborted) return;
      busy = result;
    } catch {
      if (request.signal.aborted) return;
      retry.hidden = false;
      render('Не удалось загрузить расписание. Проверьте соединение и повторите попытку.', true);
      return;
    }
    if (previousStart === null) return render();
    select(previousStart);
    if (!confirm || start === null) return;

    // Commit only after a fresh availability check. Keep compatible services.
    if (getDraft()?.spaceId !== room.id) changeRoom(room);
    updateDraft({spaceId: room.id, date, startHour: start, hours, reviewed: false});
    navigate('/booking/' + room.id + '/2');
  }

  function changeDate(date) {
    dateField.value = date;
    const url = new URL(location.href);
    if (validDate(date, meta.today)) url.searchParams.set('date', date);
    else url.searchParams.delete('date');
    history.replaceState(history.state, '', url);
    start = null;
    loadDay();
  }

  renderWeek(meta.today, changeDate);
  for (let time = openHour; time < closeHour; time++) {
    const slot = el('button', interval({startHour: time, hours: 1}), 'time-slot');
    slot.type = 'button';
    slot.dataset.hour = time;
    slot.onclick = () => select(time);
    slots.append(slot);
  }
  reset.type = 'button';
  reset.onclick = () => {
    start = null;
    render();
  };
  slots.append(reset);
  dateField.oninput = () => changeDate(dateField.value);
  find('#shorter').onclick = () => resize(-1);
  find('#longer').onclick = () => resize(1);
  retry.onclick = () => loadDay();
  reserve.onclick = () => loadDay(true);
  signal.addEventListener('abort', () => controller?.abort(), {once: true});
  loadDay();
}
