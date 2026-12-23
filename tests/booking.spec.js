import {test, expect} from '@playwright/test';
import {calculatePrice} from '../src/domain/pricing.js';
import {freeStarts} from '../src/domain/validation.js';

const key = 'spacebook:draft:v1';
const next = page => page.locator('#next-step').click();
const back = page => page.locator('#prev-step').click();
const draft = page => page.evaluate(k => JSON.parse(localStorage.getItem(k)), key);
const post = response => response.request().method() === 'POST' && response.url().endsWith('/api/bookings');

async function dates(page) {
  const response = await page.request.get('/api/meta');
  return response.json();
}

async function enterTime(page, {id = 2, start = 9, hours = 2, people = 2, weekend = false} = {}) {
  const {fixtureDates} = await dates(page);
  await page.goto('/booking/' + id + '/1');
  await next(page);
  const date = weekend ? fixtureDates.weekend : fixtureDates.weekday;
  await page.locator('#date').fill(date);
  await page.locator('#startHour').fill(String(start));
  await page.locator('#hours').fill(String(hours));
  await page.locator('#people').fill(String(people));
  return date;
}

async function review(page, options) {
  await enterTime(page, options);
  await next(page);
  await page.getByRole('checkbox', {name: /Проектор/}).check();
  await next(page);
  await expect(page.locator('#review')).toBeVisible();
}

test('T01–T02. Прямая ссылка, F5, каталог и история без перезагрузки', async ({page}) => {
  await page.goto('/spaces/2');
  await expect(page.locator('h1')).toHaveText('Переговорная «Север»');
  await page.reload();
  await expect(page.locator('#space-rate')).toHaveText('1 200 ₽ / час');
  await page.evaluate(() => { window.sameDocument = true; });
  await page.getByText('В каталог', {exact: true}).click();
  await expect(page.locator('article')).toHaveCount(20);
  await page.locator('article a[href="/spaces/2"]').click();
  await page.goBack();
  await expect(page).toHaveURL(/\/spaces$/);
  await expect(page.locator('article')).toHaveCount(20);
  await page.goForward();
  await expect(page).toHaveURL(/\/spaces\/2$/);
  await expect(page.locator('h1')).toHaveText('Переговорная «Север»');
  expect(await page.evaluate(() => window.sameDocument)).toBe(true);
});

test('T03. Неизвестный адрес, номер помещения, шаг и бронь', async ({page}) => {
  for (const path of ['/unknown', '/spaces/999', '/booking/2/5', '/booking/999/2', '/confirmation/101']) {
    await page.goto(path);
    await expect(page.locator('h1')).toContainText('404');
    await expect(page.getByRole('link', {name: 'На главную'})).toHaveAttribute('href', '/');
  }
});

test('T04. Пропуск шагов и смена ID в адресной строке', async ({page}) => {
  await page.goto('/booking/2/4');
  await expect(page.locator('#space-select')).toHaveValue('2');
  await expect(page).toHaveURL(/\/booking\/2\/1$/);
  await page.goto('/booking/2/4');
  await expect(page.locator('#date')).toHaveValue('');
  await expect(page).toHaveURL(/\/booking\/2\/2$/);
  await page.goto('/booking/1/4');
  await expect(page.locator('#space-select')).toHaveValue('1');
  await expect(page).toHaveURL(/\/booking\/1\/1$/);
});

test('T05. После F5 на шаге 3 восстановлены услуга, сумма и параметры', async ({page}) => {
  const date = await enterTime(page, {start: 10, people: 5});
  await next(page);
  const projector = page.getByRole('checkbox', {name: /Проектор/});
  await projector.check();
  await page.reload();
  await expect(projector).toBeChecked();
  await expect(page.locator('#total')).toHaveText('2 900 ₽');
  expect(await draft(page)).toMatchObject({version: 1, date, startHour: 10, hours: 2, people: 5});
  expect(await draft(page)).not.toHaveProperty('total');
  await back(page);
  await expect(page.locator('#date')).toHaveValue(date);
  await expect(page.locator('#people')).toHaveValue('5');
});

test('T06. Смена помещения сохраняет только совместимые услуги и требует исправить вместимость', async ({page}) => {
  await enterTime(page, {people: 6});
  await next(page);
  await page.getByRole('checkbox', {name: /Проектор/}).check();
  await page.getByRole('checkbox', {name: /Кофе/}).check();
  await back(page);
  await back(page);
  await page.locator('#space-select').selectOption('3');
  await expect(page).toHaveURL(/\/booking\/3\/1$/);
  await expect(page.locator('#room-capacity')).toContainText('2 чел.');
  await next(page);
  await next(page);
  await expect(page.locator('#people')).toBeFocused();
  await expect(page.locator('#people-error')).toContainText('от 1 до 2');
  await page.locator('#people').fill('2');
  await next(page);
  await expect(page.getByRole('checkbox')).toHaveCount(1);
  await expect(page.getByRole('checkbox', {name: /Кофе/})).toBeChecked();
  expect((await draft(page)).serviceIds).toEqual(['coffee']);
});

test('T07. Вчера, выход за 20:00 и дробные часы блокируют переход', async ({page}) => {
  await enterTime(page, {start: 19});
  await next(page);
  await expect(page.locator('#hours-error')).toContainText('20:00');
  const {today} = await dates(page);
  const yesterday = new Date(Date.parse(today) - 86400000).toISOString().slice(0, 10);
  await page.locator('#date').fill(yesterday);
  await page.locator('#hours').fill('1.5');
  await next(page);
  await expect(page.locator('#date')).toHaveAttribute('aria-invalid', 'true');
  await expect(page.locator('#hours-error')).toContainText('целое');
  await expect(page).toHaveURL(/\/booking\/2\/2$/);
  await page.locator('#date').fill(today);
  await page.locator('#hours').fill('1');
  await next(page);
  await expect(page.locator('#service-options')).toBeVisible();
});

test('T08–T09. Порог скидки, наценка за выходной и разовая оплата проектора', async ({page}) => {
  await enterTime(page, {hours: 3});
  await expect(page.locator('#total')).toHaveText('3 600 ₽');
  await page.locator('#hours').fill('4');
  await expect(page.locator('#total')).toHaveText('4 320 ₽');
  await page.locator('#date').fill((await dates(page)).fixtureDates.weekend);
  await next(page);
  await page.getByRole('checkbox', {name: /Проектор/}).check();
  await expect(page.locator('#total')).toHaveText('5 684 ₽');
  await next(page);
  await expect(page.locator('#review')).toContainText('5 684 ₽');
});

test('T10–T11. Реальный 409, свободный интервал, 201, очистка и история', async ({page}) => {
  await review(page, {start: 12});
  const waitConflict = page.waitForResponse(post);
  await next(page);
  const conflict = await waitConflict;
  expect(conflict.status()).toBe(409);
  await expect(page.locator('#form-error')).toContainText('занято');
  await expect(page.locator('#people')).toHaveValue('2');
  await expect(page.locator('#availability')).toContainText('12:00–14:00');
  expect((await draft(page)).serviceIds).toEqual(['projector']);
  await page.getByRole('button', {name: '09:00–11:00'}).click();
  await next(page);
  await expect(page.getByRole('checkbox', {name: /Проектор/})).toBeChecked();
  await next(page);
  const waitCreated = page.waitForResponse(post);
  await next(page);
  const response = await waitCreated;
  expect(response.status()).toBe(201);
  expect(response.request().postDataJSON()).not.toHaveProperty('total');
  const booking = await response.json();
  expect(booking).toMatchObject({total: 2900, seed: false, startHour: 9});
  await expect(page.locator('#booking-result')).toContainText('2 900 ₽');
  await expect(page).toHaveURL('/confirmation/' + booking.id);
  expect(await draft(page)).toBeNull();
  await page.reload();
  await page.locator('#app a[href="/my-bookings"]').click();
  await expect(page.locator('.history-item[href="/confirmation/' + booking.id + '"]')).toContainText('09:00–11:00');
  await expect(page.locator('#bookings-list')).not.toContainText(/Бронь № 10[123]/);
});

test('T12. Шесть ширин экрана без горизонтальной прокрутки', async ({page}) => {
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text()); });
  await review(page, {id: 4});
  const pages = ['/', '/spaces', '/spaces/4', '/booking/4/1', '/booking/4/2', '/booking/4/3',
    '/booking/4/4', '/my-bookings', '/unknown'];
  const own = (await (await page.request.get('/api/bookings')).json()).find(b => !b.seed);
  if (own) pages.push('/confirmation/' + own.id);
  for (const path of pages) {
    await page.goto(path);
    await expect(page.locator('h1')).toBeVisible();
    await expect(page).toHaveURL(path);
    for (const width of [320, 375, 768, 1024, 1440, 1920]) {
      await page.setViewportSize({width, height: 800});
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect(overflow, path + ' при ' + width + ' px').toBe(0);
    }
  }
  expect(errors).toEqual([]);
});

test('T13. Tab и Enter открывают следующий шаг, ошибка получает фокус и описание', async ({page}) => {
  await page.goto('/booking/2/1');
  await expect(page.locator('#space-select')).toBeVisible();
  for (let i = 0; i < 4; i++) await page.keyboard.press('Tab');
  await expect(page.locator('#next-step')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('#date')).toBeVisible();
  await page.locator('#next-step').press('Enter');
  await expect(page.locator('#date')).toBeFocused();
  await expect(page.locator('#date')).toHaveAccessibleDescription(/будущую дату/);
  await expect(page.locator('[aria-current="step"]')).toHaveAttribute('data-step', '2');
});

test('T14. Повреждённый JSON, чужая версия и недоступные услуги', async ({page}) => {
  await page.goto('/');
  for (const value of ['{bad', '{"version":99,"spaceId":2}']) {
    await page.evaluate(([k, v]) => localStorage.setItem(k, v), [key, value]);
    await page.goto('/booking/2/4');
    await expect(page.locator('#space-select')).toHaveValue('2');
  }
  await review(page);
  const tampered = {...await draft(page), serviceIds: ['board', 'board', 'unknown']};
  await page.evaluate(([k, v]) => localStorage.setItem(k, JSON.stringify(v)), [key, tampered]);
  await page.reload();
  await expect(page.locator('#service-options')).toBeVisible();
  await expect(page.getByRole('checkbox', {checked: true})).toHaveCount(0);
});

test('T15. Повторное подтверждение не отправляет второй POST', async ({page}) => {
  let count = 0;
  await review(page, {id: 6});
  await page.route('**/api/bookings', async route => {
    count++;
    await new Promise(resolve => setTimeout(resolve, 250));
    await route.continue();
  });
  await page.locator('#next-step').evaluate(button => { button.click(); button.click(); });
  await expect(page.locator('#next-step')).toBeDisabled();
  await expect(page.locator('#booking-result')).toBeVisible();
  expect(count).toBe(1);
});

test('T16. Без сети нет автоматической отправки, черновик и ссылка на историю доступны', async ({page, context}) => {
  await review(page, {id: 10});
  const saved = await draft(page);
  let requests = 0;
  page.on('request', req => { if (req.method() === 'POST') requests++; });
  await context.setOffline(true);
  await next(page);
  await expect(page.locator('#form-error a')).toHaveAttribute('href', '/my-bookings');
  await expect(page.locator('#next-step')).toBeEnabled();
  await context.setOffline(false);
  await page.reload();
  await expect(page.locator('#review')).toBeVisible();
  expect(await draft(page)).toEqual(saved);
  expect(requests).toBe(1);
});

test('422. Сервер отклоняет число участников, мастер возвращает шаг 2', async ({page}) => {
  await review(page, {id: 14});
  // Simulate outdated capacity data in transit. The real API supplies the 422.
  await page.route('**/api/bookings', route => route.continue({
    postData: JSON.stringify({...route.request().postDataJSON(), people: 7}),
  }));
  const response = page.waitForResponse(post);
  await next(page);
  expect((await response).status()).toBe(422);
  await expect(page.locator('#form-error')).toContainText('вместимость');
  await expect(page).toHaveURL('/booking/14/2');
  expect((await draft(page)).people).toBe(2);
});

test('Отмена требует подтверждения и удаляет только черновик SpaceBook', async ({page}) => {
  await enterTime(page);
  await page.evaluate(() => localStorage.setItem('other', 'keep'));
  page.once('dialog', dialog => dialog.dismiss());
  await page.locator('#cancel-draft').click();
  expect(await draft(page)).not.toBeNull();
  page.once('dialog', dialog => dialog.accept());
  await page.locator('#cancel-draft').click();
  await expect(page).toHaveURL('/spaces');
  expect(await draft(page)).toBeNull();
  expect(await page.evaluate(() => localStorage.getItem('other'))).toBe('keep');
});

test('Две вкладки. Второй запрос получает 409 и восстанавливает черновик после F5', async ({page, context}) => {
  await review(page, {id: 18});
  const other = await context.newPage();
  await other.goto('/booking/18/4');
  await expect(other.locator('#review')).toBeVisible();
  await next(page);
  await expect(page.locator('#booking-result')).toBeVisible();
  const response = other.waitForResponse(post);
  await next(other);
  expect((await response).status()).toBe(409);
  await expect(other.locator('#form-error')).toContainText('занято');
  await other.reload();
  await expect(other.locator('#people')).toHaveValue('2');
  await expect(other.locator('#availability')).toContainText('09:00–11:00');
  expect((await draft(other)).serviceIds).toEqual(['projector']);
});

test('Ошибка загрузки не равна 404, а повторная попытка возвращает карточку', async ({page}) => {
  await page.route('**/api/spaces/2', route => route.abort(), {times: 1});
  await page.goto('/spaces/2');
  await expect(page.locator('h1')).toContainText('Не удалось загрузить данные');
  await page.getByRole('button', {name: 'Повторить'}).click();
  await expect(page.locator('h1')).toHaveText('Переговорная «Север»');
});

test('При запрете localStorage мастер работает в памяти до перезагрузки', async ({page}) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', {
      get() { throw new DOMException('Storage disabled', 'SecurityError'); },
    });
  });
  await review(page, {id: 2});
  await expect(page.locator('#storage-warning')).toBeVisible();
  await expect(page.locator('#review')).toContainText('2 900 ₽');
});

test('Устаревший черновик с несуществующим ID очищается, а истёкшая дата подсвечивается сразу', async ({page}) => {
  await page.goto('/');
  await expect(page.locator('#resume')).toBeAttached();
  await page.evaluate(k => localStorage.setItem(k, JSON.stringify({
    version: 1, spaceId: 999, date: '', startHour: 9, hours: 1, people: 1, serviceIds: [], reviewed: false,
  })), key);

  // Hold the catalog response until the test has observed the loading state.
  const catalog = Promise.withResolvers();
  await page.route('**/api/spaces', async route => {
    await catalog.promise;
    await route.continue();
  }, {times: 1});
  try {
    await page.reload();
    await expect(page.locator('#app')).toHaveAttribute('aria-busy', 'true');
    expect(await draft(page)).toMatchObject({spaceId: 999});
  } finally {
    catalog.resolve();
  }
  await expect(page.locator('#resume')).toBeAttached();
  await expect.poll(() => draft(page)).toBeNull();
  await expect(page.locator('#resume a')).toHaveCount(0);

  const {today} = await dates(page);
  const yesterday = new Date(Date.parse(today) - 86400000).toISOString().slice(0, 10);
  await page.evaluate(([k, date]) => localStorage.setItem(k, JSON.stringify({
    version: 1, spaceId: 2, date, startHour: 9, hours: 2, people: 2, serviceIds: [], reviewed: true,
  })), [key, yesterday]);
  await page.goto('/booking/2/4');
  await expect(page).toHaveURL(/\/booking\/2\/2$/);
  await expect(page.locator('#date')).toHaveAttribute('aria-invalid', 'true');
  await expect(page.locator('#date-error')).toContainText('будущую дату');
});

test('Модифицированный клик по внутренней ссылке не перехватывается маршрутизатором', async ({page, context}) => {
  await page.goto('/');
  const popup = context.waitForEvent('page');
  await page.getByRole('link', {name: 'Открыть каталог'}).click({modifiers: ['Control']});
  const tab = await popup;
  await expect(tab).toHaveURL(/\/spaces$/);
  await expect(page).toHaveURL(/\/$/);
  await tab.close();
});

test('Чистые функции цены и интервалов проверяют граничные и некорректные значения', () => {
  const room = {id: 2, hourlyRate: 1200, capacity: 6, services: ['projector']};
  const services = [{id: 'projector', name: 'Проектор', price: 500}];
  const tariffs = {
    openHour: 9, closeHour: 20, minHours: 1, maxHours: 8,
    weekendFactor: 1.2, discountFromHours: 4, discountRate: 0.1,
  };
  expect(calculatePrice(room, {date: '2026-12-24', hours: 3, serviceIds: []}, services, tariffs).total).toBe(3600);
  expect(calculatePrice(room, {date: '2026-12-24', hours: 4, serviceIds: []}, services, tariffs).total).toBe(4320);
  expect(calculatePrice(room, {date: '2026-12-26', hours: 4, serviceIds: ['projector']}, services, tariffs).total).toBe(5684);
  expect(() => calculatePrice(room, {date: '2026-12-24', hours: Number.NaN, serviceIds: []}, services, tariffs)).toThrow();
  expect(freeStarts([{startHour: 12, hours: 2}], 1, tariffs)).toEqual([9, 10, 11, 14, 15, 16, 17, 18, 19]);
  expect(freeStarts([{startHour: 12, hours: 2}], 2, tariffs)).toEqual([9, 10, 14, 15, 16, 17, 18]);
});

test('Не-JSON ответ ошибки API и маршрут с точкой обрабатываются корректно', async ({page}) => {
  await page.goto('/spaces/2.5');
  await expect(page.locator('h1')).toContainText('404');

  const malformed = await page.request.get('/%E0%A4%A');
  expect(malformed.status()).toBe(400);

  await page.route('**/api/spaces/2', route => route.fulfill({
    status: 502,
    contentType: 'text/plain',
    body: 'Bad Gateway',
  }), {times: 1});
  await page.goto('/spaces/2');
  await expect(page.locator('h1')).toContainText('Не удалось загрузить данные');
  await page.getByRole('button', {name: 'Повторить'}).click();
  await expect(page.locator('h1')).toHaveText('Переговорная «Север»');
});

test('API различает некорректное число участников и превышение вместимости', async ({request}) => {
  const {today} = await (await request.get('/api/meta')).json();
  const booking = {spaceId: 2, date: today, startHour: 9, hours: 1, serviceIds: []};
  for (const people of [0, -1, 1.5, '2', null, 7]) {
    const response = await request.post('/api/bookings', {data: {...booking, people}});
    expect(response.status()).toBe(422);
    const expected = people === 7 ? 'Превышена вместимость' : 'Укажите целое число участников от 1 до 6';
    expect((await response.json()).message, 'people=' + JSON.stringify(people)).toBe(expected);
  }
});

test('Отсутствующие файлы возвращают 404, прямые ссылки открывают приложение', async ({request}) => {
  for (const path of ['/missing-logo.png', '/assets/missing.js', '/src/missing.css',
    '/assets/missing', '/images/unknown.svg?v=1', '/favicon.ico', '/spaces/missing.png']) {
    for (const method of ['GET', 'HEAD']) {
      const response = await request.fetch(path, {method});
      expect(response.status(), method + ' ' + path).toBe(404);
      expect(response.headers()['content-type']).not.toContain('text/html');
    }
  }
  for (const path of ['/', '/index.html', '/spaces/2', '/spaces/2.5', '/unknown']) {
    const response = await request.get(path);
    expect(response.status(), path).toBe(200);
    expect(response.headers()['content-type']).toContain('text/html');
  }
});
