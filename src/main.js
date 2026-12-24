import {startRouter} from './router.js';
import {api} from './services/api.js';
import {clearDraft, getDraft} from './state/draft.js';
import * as templates from './views/templates.js';
import {illustrate} from './views/interior.js';
import {showWizard} from './views/wizard.js';
import {mountTimeline} from './views/timeline.js';
import {bookingDetails, capacity, displayDate, el, find, hour, interval, link, money, rate} from './views/ui.js';

const app = find('#app');
const types = {
  desk: 'Рабочие места', meeting: 'Переговорные', office: 'Кабинеты', hall: 'Конференц-залы',
};

function screen(name, title, spaces) {
  app.innerHTML = templates[name];
  document.title = title + ' | SpaceBook';
  window.scrollTo(0, 0);
  app.focus({preventScroll: true});
  const draft = getDraft();
  const resume = find('#resume');
  if (!draft || !resume) return;
  if (spaces && !spaces.some(room => room.id === draft.spaceId)) {
    clearDraft();
    return;
  }
  resume.append(link('Продолжить оформление', '/booking/' + draft.spaceId + '/4', 'forward'));
}

function showHome(spaces) {
  screen('home', 'Рабочие пространства', spaces);
  for (const [type, title] of Object.entries(types)) {
    const rooms = spaces.filter(room => room.type === type);
    if (!rooms.length) continue;
    const item = link('', '/spaces?type=' + type, 'type');
    const price = Math.min(...rooms.map(room => room.hourlyRate));
    item.append(el('strong', title, 'forward'), el('span', 'от ' + money(price) + ' / час', 'muted'));
    find('#types').append(item);
  }
}

function showCatalog(spaces) {
  screen('catalog', 'Каталог помещений', spaces);
  const query = new URLSearchParams(location.search).get('type');
  const selected = Object.hasOwn(types, query) ? query : '';
  for (const [key, title] of Object.entries({'': 'Все', ...types})) {
    const filter = link(title, key ? '/spaces?type=' + key : '/spaces', 'filter');
    if (selected === key) filter.setAttribute('aria-current', 'true');
    find('#filters').append(filter);
  }
  const rooms = spaces.filter(room => !selected || room.type === selected);
  find('#catalog-count').textContent = 'Показано ' + rooms.length + ' из ' + spaces.length;
  for (const room of rooms) {
    const card = templates.card();
    illustrate(card.querySelector('.thumb'), room);
    card.querySelector('h2').textContent = room.name;
    card.querySelector('.muted').textContent = capacity(room);
    card.querySelector('.rate').textContent = rate(room);
    const anchor = card.querySelector('a');
    anchor.href = '/spaces/' + room.id;
    anchor.setAttribute('aria-label', 'Подробнее — ' + room.name);
    find('#space-list').append(card);
  }
}

function showDetail(room, services, tariffs, meta, context) {
  screen('detail', room.name);
  illustrate(find('.thumb'), room);
  find('#space-name').textContent = room.name;
  find('#space-description').textContent = room.description;
  find('#space-capacity').textContent = capacity(room);
  find('#space-rate').textContent = rate(room);
  find('#start-booking').href = '/booking/' + room.id + '/1';
  const {openHour, closeHour, discountRate, discountFromHours, weekendFactor} = tariffs;
  find('#conditions').textContent = `Открыто с ${hour(openHour)} до ${hour(closeHour)}. От ${discountFromHours} ч скидка ${discountRate * 100}% на аренду. В выходные наценка ${Math.round((weekendFactor - 1) * 100)}%.`;
  const extras = services.filter(service => room.services.includes(service.id));
  if (extras.length) {
    const target = find('#space-services');
    target.append(el('h2', 'Дополнительные услуги'));
    for (const service of extras) target.append(el('p', service.name + ' — ' + money(service.price)));
  }
  mountTimeline(room, tariffs, meta, context);
}

function showHistory(bookings, rooms) {
  screen('history', 'Мои бронирования', rooms);
  const list = find('#bookings-list');
  const own = bookings.filter(b => b.seed === false).reverse();
  if (!own.length) {
    const panel = el('section', null, 'panel stack result');
    panel.append(el('h2', 'Здесь пока нет бронирований'), link('Открыть каталог', '/spaces', 'button'));
    list.append(panel);
    return;
  }
  for (const booking of own) {
    const room = rooms.find(item => item.id === booking.spaceId);
    const item = link('', '/confirmation/' + booking.id, 'panel history-item');
    const thumb = el('div', null, 'thumb');
    illustrate(thumb, room);
    const details = el('div');
    details.append(el('span', 'Бронь № ' + booking.id, 'eyebrow'), el('h2', room.name),
      el('p', displayDate(booking.date) + ', ' + interval(booking), 'muted'));
    item.append(thumb, details, el('strong', money(booking.total), 'forward'));
    list.append(item);
  }
}

async function render(route, context) {
  const {id, name} = route;
  const {active, navigate, signal} = context;
  const read = {signal};
  app.replaceChildren(el('p', 'Загрузка…', 'loading'));
  app.setAttribute('aria-busy', 'true');
  for (const anchor of document.querySelectorAll('nav a')) {
    const selected = anchor.pathname === '/spaces' ? ['catalog', 'detail', 'booking'] : ['history', 'confirmation'];
    if (selected.includes(name)) anchor.setAttribute('aria-current', 'page');
    else anchor.removeAttribute('aria-current');
  }

  try {
    if (name === 'home' || name === 'catalog') {
      const spaces = await api.spaces(read);
      if (active()) (name === 'home' ? showHome : showCatalog)(spaces);
    } else if (name === 'detail') {
      const data = await Promise.all([api.space(id, read), api.services(read), api.tariffs(read), api.meta(read)]);
      if (active()) showDetail(...data, context);
    } else if (name === 'booking') {
      const data = await Promise.all([
        api.space(id, read), api.spaces(read), api.services(read), api.tariffs(read), api.meta(read),
      ]);
      if (active()) showWizard(route, context, screen, ...data);
    } else if (name === 'confirmation') {
      const booking = await api.booking(id, read);
      const [room, services] = await Promise.all([api.space(booking.spaceId, read), api.services(read)]);
      if (!active()) return;
      screen('confirmation', 'Бронь № ' + id);
      const result = find('#booking-result');
      result.append(el('h2', 'Бронь № ' + booking.id));
      bookingDetails(result, booking, room, services, booking.total);
    } else if (name === 'history') {
      const data = await Promise.all([api.bookings({}, read), api.spaces(read)]);
      if (active()) showHistory(...data);
    } else {
      screen('notFound', '404 — Страница не найдена');
    }
  } catch (error) {
    if (!active() || error.name === 'AbortError') return;
    if (error.status === 404) {
      screen('notFound', '404 — Страница не найдена');
    } else {
      screen('unavailable', 'Ошибка загрузки');
      find('#retry').onclick = () => navigate(location.href, {replace: true, message: context.message});
      if (!(error instanceof TypeError) && !error.status) console.error(error);
    }
  } finally {
    if (active()) app.removeAttribute('aria-busy');
  }
}

startRouter(render);
