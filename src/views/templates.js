import {interior} from './interior.js';

export const home = `
  <section class="hero">
    <div>
      <p class="eyebrow">Коворкинг SpaceBook</p>
      <h1>Найдите место для продуктивной работы</h1>
      <p>Выберите помещение, время и услуги. Забронируйте рабочее место или зал для всей команды.</p>
      <a class="button forward" data-route href="/spaces">Открыть каталог</a>
    </div>
    ${interior('desk')}
  </section>
  <div id="resume"></div>
  <section class="selection">
    <h2>Пространства</h2>
    <div class="types" id="types"></div>
  </section>`;

export const catalog = `
  <h1>Каталог помещений</h1>
  <div id="resume"></div>
  <div class="toolbar">
    <div id="filters" class="filters" role="group" aria-label="Тип помещения"></div>
    <p class="muted" id="catalog-count" role="status"></p>
  </div>
  <section class="grid" id="space-list" aria-label="Помещения"></section>`;

export function card() {
  const el = document.createElement('article');
  el.className = 'space-card';
  el.innerHTML = `
    <div class="thumb"></div>
    <div class="card-body">
      <h2></h2><p class="muted"></p>
      <div class="row"><strong class="rate"></strong><a class="forward" data-route>Подробнее</a></div>
    </div>`;
  return el;
}

export const detail = `
  <a class="back" data-route href="/spaces">В каталог</a>
  <div class="layout room-layout">
    <section class="panel detail">
      <div class="thumb"></div>
      <div class="stack room-info">
        <h1 id="space-name"></h1>
        <div class="row"><strong id="space-rate"></strong><span id="space-capacity"></span></div>
        <p id="space-description"></p>
        <div id="space-services"></div>
        <p class="muted" id="conditions"></p>
      </div>
    </section>
    <section class="panel timeline" aria-labelledby="timeline-title">
      <div class="row">
        <h2 id="timeline-title">Выберите время</h2>
        <input type="date" id="timeline-date" aria-label="Дата бронирования" required>
      </div>
      <div id="week" role="group" aria-label="Ближайшие семь дней"></div>
      <div class="row duration-row">
        <span>Длительность</span>
        <div class="duration-control" role="group" aria-label="Длительность">
          <button id="shorter" type="button" aria-label="Уменьшить на час">−</button>
          <output id="duration" aria-label="Часов"></output>
          <button id="longer" type="button" aria-label="Увеличить на час">+</button>
        </div>
      </div>
      <div class="time-legend">
        <span>Свободно</span><span class="taken">Занято</span><span class="picked">Выбрано</span>
      </div>
      <div id="time-slots" role="group" aria-label="Начало бронирования" aria-describedby="schedule-note"></div>
      <div id="schedule-note" role="status" aria-live="polite"></div>
      <button id="retry-slots" type="button" class="secondary" hidden>Повторить загрузку</button>
      <div class="time-summary">
        <div><span class="muted">Время брони</span><strong id="chosen-time">—</strong></div>
        <div><span class="muted">Аренда</span><strong id="rent">—</strong></div>
        <button type="button" class="forward" id="reserve-time" disabled>Забронировать</button>
      </div>
      <a id="start-booking" data-route>Ввести время вручную</a>
    </section>
  </div>`;

export const booking = `
  <a class="back" data-route href="/spaces">Каталог</a>
  <h1>Оформление бронирования</h1>
  <ol class="steps" aria-label="Этапы">
    <li data-step="1">Помещение</li><li data-step="2">Дата и время</li>
    <li data-step="3">Услуги</li><li data-step="4">Проверка</li>
  </ol>
  <div class="layout">
    <section class="panel">
      <form id="booking-form" class="stack" novalidate>
        <p id="form-error" class="error" role="alert" tabindex="-1"></p>
        <div id="step-content" class="stack"></div>
        <div class="actions">
          <button type="button" class="secondary" id="prev-step">Назад</button>
          <button type="submit" id="next-step" class="forward">Продолжить</button>
        </div>
        <button type="button" class="text-button" id="cancel-draft">Отменить оформление</button>
        <p id="storage-warning" role="status" hidden>Не удалось сохранить черновик. Данные доступны до перезагрузки страницы.</p>
      </form>
    </section>
    <aside class="panel stack summary" aria-label="Расчёт стоимости">
      <h2>Ваше бронирование</h2>
      <div id="summary" class="stack"></div>
      <div class="row total">Итого <strong class="price" id="total" aria-live="polite"></strong></div>
    </aside>
  </div>`;

export const step1 = `
  <h2>Помещение</h2>
  <label>Выбранное помещение<select id="space-select" name="spaceId" required></select></label>
  <p id="room-capacity"></p><p class="muted" id="room-description"></p>`;

export const step2 = `
  <h2>Дата и время</h2>
  <div class="fields">
    <label>Дата<input id="date" name="date" type="date" required aria-describedby="date-error">
      <span class="field-error" id="date-error"></span></label>
    <label>Начало (час)<input id="startHour" name="startHour" type="number" step="1" required aria-describedby="startHour-error">
      <span class="field-error" id="startHour-error"></span></label>
    <label>Продолжительность (ч)<input id="hours" name="hours" type="number" step="1" required aria-describedby="hours-error">
      <span class="field-error" id="hours-error"></span></label>
    <label>Количество участников<input id="people" name="people" type="number" min="1" step="1" required aria-describedby="people-error">
      <span class="field-error" id="people-error"></span></label>
  </div>
  <p class="muted" id="limits"></p>
  <div id="availability" role="status"></div>`;

export const step3 = `
  <h2>Дополнительные услуги</h2>
  <fieldset><legend class="muted">Можно выбрать несколько услуг или продолжить без них.</legend>
    <div id="service-options" class="stack"></div>
  </fieldset>`;

export const step4 = `<h2>Проверьте данные</h2><div id="review" class="stack"></div>`;

export const confirmation = `
  <section class="panel stack result">
    <div class="checkmark" aria-hidden="true">✓</div>
    <h1>Бронирование оформлено</h1>
    <div id="booking-result" class="stack"></div>
    <div class="actions">
      <a class="button" data-route href="/my-bookings">Мои бронирования</a>
      <a class="button secondary" data-route href="/spaces">В каталог</a>
    </div>
  </section>`;

export const history = `<h1>Мои бронирования</h1><div id="resume"></div><div id="bookings-list" class="stack"></div>`;
export const notFound = `
  <section class="panel stack result">
    <h1>404 — Страница не найдена</h1>
    <p>Проверьте адрес или выберите помещение в каталоге.</p>
    <a class="button" data-route href="/">На главную</a>
  </section>`;
export const unavailable = `
  <section class="panel stack result">
    <h1>Не удалось загрузить данные</h1>
    <p>Проверьте соединение с сервером. Черновик сохранится.</p>
    <button id="retry">Повторить</button>
  </section>`;
