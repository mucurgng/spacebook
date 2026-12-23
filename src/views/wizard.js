import {api} from '../services/api.js';
import {getDraft, updateDraft, changeRoom, clearDraft, bookingPayload, isPersisted} from '../state/draft.js';
import {calculatePrice} from '../domain/pricing.js';
import {validateStep, firstInvalidStep, freeStarts} from '../domain/validation.js';
import * as templates from './templates.js';
import {bookingDetails, capacity, el, find, hour, interval, link, money, rate, row} from './ui.js';

let sending = false;
const url = (id, step) => '/booking/' + id + '/' + step;

function showPrice(draft, room, services, tariffs, meta) {
  const target = find('#summary');
  target.replaceChildren(el('strong', room.name), el('p', rate(room), 'muted'));
  if (firstInvalidStep(draft, room, meta, tariffs) !== 4) {
    target.append(el('p', 'Уточните дату, время и число участников для расчёта.', 'muted'));
    find('#total').textContent = '— ₽';
    return;
  }
  const price = calculatePrice(room, draft, services, tariffs);
  target.append(row('Аренда за ' + draft.hours + ' ч', money(price.base)));
  if (price.weekend) target.append(row('Наценка за выходной', '+' + money(price.rent - price.base)));
  target.append(row('Скидка', (price.discount ? '−' : '') + money(price.discount)),
    row('Услуги', money(price.extras)));
  find('#total').textContent = money(price.total);
}

function fieldErrors(errors, focus) {
  for (const input of document.querySelectorAll('.fields input')) {
    const error = errors[input.name];
    input.setAttribute('aria-invalid', String(Boolean(error)));
    find('#' + input.name + '-error').textContent = error || '';
  }
  if (focus) find('[aria-invalid="true"]')?.focus();
}

function timeFields(room, meta, tariffs, save, active, routeSignal) {
  const {openHour, closeHour, minHours, maxHours} = tariffs;
  const form = find('#booking-form');
  find('#date').min = meta.today;
  Object.assign(find('#startHour'), {min: openHour, max: closeHour - 1});
  Object.assign(find('#hours'), {min: minHours, max: maxHours});
  find('#people').max = room.capacity;
  find('#limits').textContent = `Бронь на ${minHours}–${maxHours} ч с ${hour(openHour)} до ${hour(closeHour)}. ${capacity(room)}`;
  for (const input of form.querySelectorAll('input')) input.value = getDraft()[input.name] ?? '';

  let busy = [];
  let requestNumber = 0;
  let slotsController = null;
  routeSignal?.addEventListener('abort', () => slotsController?.abort(), {once: true});
  const target = find('#availability');
  function displaySlots() {
    if (!busy.length) return;
    const {hours} = getDraft();
    target.replaceChildren(el('p', 'Занято ' + busy.map(interval).join(', ')));
    if (!Number.isInteger(hours) || hours < minHours || hours > maxHours) return;
    const starts = freeStarts(busy, hours, tariffs);
    if (!starts.length) {
      target.append(el('p', 'Нет свободного интервала. Уменьшите длительность или смените дату.'));
      return;
    }
    target.append(el('p', 'Свободное время', 'muted'));
    const buttons = el('div', null, 'filters');
    for (const startHour of starts.slice(0, 4)) {
      const button = el('button', interval({startHour, hours}), 'filter');
      button.type = 'button';
      button.onclick = () => {
        find('#startHour').value = startHour;
        find('#startHour').dispatchEvent(new Event('input', {bubbles: true}));
        find('#startHour').focus();
      };
      buttons.append(button);
    }
    target.append(buttons);
  }

  const check = () => validateStep(2, getDraft(), room, meta, tariffs).errors;
  async function fetchSlots() {
    slotsController?.abort();
    const request = ++requestNumber;
    busy = [];
    target.replaceChildren();
    if (check().date) return;
    slotsController = new AbortController();
    try {
      const result = await api.bookings(
        {spaceId: room.id, date: getDraft().date},
        {signal: slotsController.signal},
      );
      if (!active() || requestNumber !== request) return;
      busy = result.sort((a, b) => a.startHour - b.startHour);
      displaySlots();
    } catch (error) {
      if (error.name === 'AbortError') return;
      if (active() && requestNumber === request) {
        target.textContent = 'Не удалось получить расписание. Сервер проверит время при подтверждении.';
      }
    }
  }
  form.oninput = event => {
    const {name, value, valueAsNumber} = event.target;
    const next = name === 'date' ? value : (Number.isFinite(valueAsNumber) ? valueAsNumber : null);
    save({[name]: next});
    find('#form-error').replaceChildren();
    const errors = check();
    if (!getDraft().date && name !== 'date' && find('#date').getAttribute('aria-invalid') !== 'true') {
      delete errors.date;
    }
    fieldErrors(errors, false);
    if (name === 'date') fetchSlots();
    if (name === 'hours') displaySlots();
  };
  const initialErrors = check();
  if (!getDraft().date) delete initialErrors.date;
  if (Object.keys(initialErrors).length) fieldErrors(initialErrors, false);
  fetchSlots();
}

function serviceOptions(room, services, save) {
  const target = find('#service-options');
  if (!room.services.length) {
    find('legend').textContent = 'Для этого помещения нет дополнительных услуг. Перейдите к проверке.';
  }
  for (const service of services.filter(s => room.services.includes(s.id))) {
    const label = el('label', null, 'check');
    const input = el('input');
    input.type = 'checkbox';
    input.name = 'serviceIds';
    input.value = service.id;
    input.checked = getDraft().serviceIds.includes(service.id);
    input.onchange = () => {
      const ids = Array.from(target.querySelectorAll(':checked'), option => option.value);
      save({serviceIds: ids});
    };
    label.append(input, el('span', service.name), el('strong', '+' + money(service.price)));
    target.append(label);
  }
}

function serverErrorStep(message) {
  if (/помещен/i.test(message)) return 1;
  if (/услуг/i.test(message)) return 3;
  return 2;
}

async function confirmBooking(draft, context) {
  const {navigate, active} = context;
  if (sending) return;
  sending = true;
  const form = find('#booking-form');
  const errorBox = find('#form-error');
  errorBox.replaceChildren();
  for (const button of form.querySelectorAll('button')) button.disabled = true;
  find('#next-step').textContent = 'Отправляем…';
  try {
    const created = await api.createBooking(bookingPayload(draft));
    if (getDraft() === draft) clearDraft();
    if (active()) navigate('/confirmation/' + created.id, {replace: true});
  } catch (error) {
    if (!active()) return;
    if (error.status === 409 || error.status === 422) {
      // Another tab may have cleared the shared draft when its booking succeeded.
      updateDraft(draft);
      const step = error.status === 409 ? 2 : serverErrorStep(error.message);
      const message = error.status === 409
        ? 'Время уже занято. Выберите другой интервал или дату.' : error.message;
      navigate(url(draft.spaceId, step), {replace: true, message});
    } else {
      errorBox.append('Не удалось подтвердить бронь. Перед повторной отправкой проверьте ',
        link('мои бронирования', '/my-bookings'), '.');
      errorBox.focus();
    }
  } finally {
    sending = false;
    if (active()) {
      for (const button of form.querySelectorAll('button')) button.disabled = false;
      find('#next-step').textContent = 'Подтвердить';
    }
  }
}

export function showWizard(route, context, screen, room, rooms, services, tariffs, meta) {
  const {id, step} = route;
  const {navigate, message, active, signal} = context;
  const go = (next, options) => navigate(url(id, next), options);
  const previous = getDraft();
  if (step > 1 && previous?.spaceId !== id) return go(1, {replace: true});

  if (previous?.spaceId !== id) changeRoom(room);
  if (!validateStep(3, getDraft(), room, meta, tariffs).valid) {
    updateDraft({serviceIds: [], reviewed: false});
  }
  const allowed = () => Math.min(firstInvalidStep(getDraft(), room, meta, tariffs), getDraft().reviewed ? 4 : 3);
  if (step > allowed()) return go(allowed(), {replace: true});

  screen('booking', 'Бронирование · Шаг ' + step + ' из 4');
  const form = find('#booking-form');
  const error = find('#form-error');
  const warning = find('#storage-warning');
  warning.hidden = isPersisted();
  if (message) error.textContent = message;
  for (const label of document.querySelectorAll('[data-step]')) {
    const number = Number(label.dataset.step);
    if (number === step) label.setAttribute('aria-current', 'step');
    if (number < step) label.classList.add('complete');
  }
  find('#step-content').innerHTML = templates['step' + step];
  function save(fields) {
    warning.hidden = updateDraft(fields);
    showPrice(getDraft(), room, services, tariffs, meta);
  }

  if (step === 1) {
    const select = find('#space-select');
    for (const item of rooms) select.add(new Option(item.name, item.id));
    select.value = id;
    select.onchange = () => {
      const next = rooms.find(item => item.id === Number(select.value));
      changeRoom(next);
      navigate(url(next.id, 1), {replace: true});
    };
    find('#room-capacity').textContent = capacity(room);
    find('#room-description').textContent = room.description;
  } else if (step === 2) {
    timeFields(room, meta, tariffs, save, active, signal);
  } else if (step === 3) {
    serviceOptions(room, services, save);
  } else {
    const price = calculatePrice(room, getDraft(), services, tariffs);
    bookingDetails(find('#review'), getDraft(), room, services, price.total);
    find('#next-step').textContent = 'Подтвердить';
  }

  showPrice(getDraft(), room, services, tariffs, meta);
  find('#prev-step').onclick = () => step === 1 ? navigate('/spaces/' + id) : go(step - 1);
  find('#cancel-draft').onclick = () => {
    if (window.confirm('Удалить черновик и отменить оформление?')) {
      clearDraft();
      navigate('/spaces', {replace: true});
    }
  };
  form.onsubmit = event => {
    event.preventDefault();
    if (sending) return;
    const first = firstInvalidStep(getDraft(), room, meta, tariffs);
    if (first < step) return go(first, {replace: true});
    if (first === step && step < 4) {
      const {errors} = validateStep(step, getDraft(), room, meta, tariffs);
      error.textContent = 'Исправьте отмеченные поля.';
      fieldErrors(errors, true);
      return;
    }
    if (step === 3) save({reviewed: true});
    if (step < 4) go(step + 1);
    else confirmBooking(getDraft(), context);
  };
}
