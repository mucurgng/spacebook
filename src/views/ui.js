export const find = selector => document.querySelector(selector);
export const money = value => value.toLocaleString('ru-RU') + ' ₽';
export const hour = value => String(value).padStart(2, '0') + ':00';
export const interval = ({startHour, hours}) => hour(startHour) + '–' + hour(startHour + hours);
export const displayDate = date => new Date(date + 'T12:00:00').toLocaleDateString('ru-RU', {
  day: 'numeric', month: 'long', year: 'numeric',
});
export const capacity = room => 'Вместимость до ' + room.capacity + ' чел.';
export const rate = room => money(room.hourlyRate) + ' / час';

export function el(tag, text, className) {
  const element = document.createElement(tag);
  if (text != null) element.textContent = text;
  if (className) element.className = className;
  return element;
}

export function link(text, href, className) {
  const anchor = el('a', text, className);
  anchor.href = href;
  anchor.dataset.route = '';
  return anchor;
}

export function row(label, value) {
  const line = el('div', null, 'row');
  line.append(el('span', label, 'muted'), el('strong', value));
  return line;
}

export function bookingDetails(target, booking, room, services, total) {
  const extras = services.filter(item => booking.serviceIds.includes(item.id));
  target.append(
    row('Помещение', room.name),
    row('Дата', displayDate(booking.date)),
    row('Время', interval(booking) + ' (' + booking.hours + ' ч)'),
    row('Участники', booking.people),
    row('Услуги', extras.map(s => s.name + ' (' + money(s.price) + ')').join(', ') || 'Без услуг'),
    row('Итого', money(total)),
  );
}
