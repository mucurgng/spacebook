import {test, expect} from '@playwright/test';
import {checkInterval} from '../src/domain/validation.js';

const slot = (page, time) => page.locator('[data-hour="' + time + '"]');
const draft = page => page.evaluate(() => JSON.parse(localStorage.getItem('spacebook:draft:v1')));
const bookings = /\/api\/bookings\?/;

async function openRoom(page, id = 2) {
  const {fixtureDates} = await (await page.request.get('/api/meta')).json();
  await page.goto('/spaces/' + id + '?date=' + fixtureDates.weekday);
  await expect(page.locator('#timeline-date')).toHaveValue(fixtureDates.weekday);
  return fixtureDates;
}

test('01. Проверка границ, полного покрытия брони и длительности', () => {
  const tariffs = {openHour: 9, closeHour: 20, minHours: 1, maxHours: 8};
  const busy = [{startHour: 12, hours: 2}];
  const reason = (start, hours) => checkInterval(start, hours, busy, tariffs).reason;
  for (const pair of [[9, 3], [10, 2], [14, 2], [18, 2], [19, 1]]) expect(reason(...pair)).toBeNull();
  for (const pair of [[11, 2], [12, 1], [13, 2], [11, 4], [12, 2]]) expect(reason(...pair)).toBe('busy');
  for (const pair of [[8, 1], [19, 2], [20, 1], [10.5, 1]]) expect(reason(...pair)).toBe('closed');
  for (const duration of [0, 1.5, 9]) expect(reason(9, duration)).toBe('duration');
});

test('02. Север, 12–14 занято. Отказ для 11–13 и черновик 14–16 после F5', async ({page}) => {
  const {weekday} = await openRoom(page);
  await expect(page.locator('.time-slot')).toHaveCount(11);
  await expect(slot(page, 9)).toHaveText('09:00–10:00');
  await expect(slot(page, 19)).toHaveText('19:00–20:00');
  await expect(slot(page, 12)).toHaveAccessibleName(/занято/);
  for (const time of [12, 13]) await expect(slot(page, time)).toBeDisabled();
  await slot(page, 11).click();
  await expect(page.locator('#schedule-note')).toHaveText('Нельзя выбрать 11:00–13:00. Уже занято 12:00–14:00.');
  await expect(page.locator('#reserve-time')).toBeDisabled();
  expect(await draft(page)).toBeNull();
  await slot(page, 14).click();
  await expect(page.locator('.time-slot[aria-pressed=true]')).toHaveText(['14:00–15:00', '15:00–16:00']);
  await expect(page.locator('#rent')).toHaveText('2 400 ₽');
  await page.locator('#reserve-time').click();
  await expect(page).toHaveURL(/\/booking\/2\/2$/);
  expect(await draft(page)).toMatchObject({spaceId: 2, date: weekday, startHour: 14, hours: 2, reviewed: false});
  await page.reload();
  for (const [id, text] of [['date', weekday], ['startHour', '14'], ['hours', '2']]) {
    await expect(page.locator('#' + id)).toHaveValue(text);
  }
  await page.goBack();
  await expect(page.locator('#chosen-time')).toHaveText('14:00–16:00');
  await slot(page, 11).click();
  expect((await draft(page)).startHour).toBe(14);
});

test('03. Клавиатура и закрытие ровно в 20 часов', async ({page}) => {
  await openRoom(page);
  await expect(slot(page, 18)).toBeEnabled();
  await slot(page, 18).press('Enter');
  await expect(page.locator('#chosen-time')).toHaveText('18:00–20:00');
  await page.keyboard.press('Tab');
  await expect(slot(page, 19)).toBeFocused();
  await page.keyboard.press('Space');
  await expect(page.locator('#schedule-note')).toContainText('20:00');
  await expect(page.locator('#reserve-time')).toBeDisabled();
  await page.locator('#shorter').press('Enter');
  await expect(page.locator('#shorter')).toBeDisabled();
  await slot(page, 19).press('Enter');
  await expect(page.locator('#chosen-time')).toHaveText('19:00–20:00');
  await page.locator('#longer').click();
  await expect(page.locator('#reserve-time')).toBeDisabled();
  await expect(page.locator('.time-slot.picked')).toHaveCount(0);
});

test('04. Изменение длительности, смена даты и сброс', async ({page}) => {
  const {weekend} = await openRoom(page);
  await page.locator('#shorter').click();
  await slot(page, 11).click();
  await expect(page.locator('#chosen-time')).toHaveText('11:00–12:00');
  await page.locator('#longer').click();
  await expect(page.locator('#schedule-note')).toContainText('Уже занято');
  await slot(page, 14).click();
  await page.locator('[data-date="' + weekend + '"]').click();
  await expect(slot(page, 12)).toBeEnabled();
  await expect(page.locator('#reserve-time')).toBeDisabled();
  await page.reload();
  await expect(page.locator('#timeline-date')).toHaveValue(weekend);
  await slot(page, 12).click();
  await expect(page.locator('#rent')).toHaveText('2 880 ₽');
  for (let i = 0; i < 6; i++) await page.locator('#longer').click();
  await expect(page.locator('#longer')).toBeDisabled();
  await expect(page.locator('#chosen-time')).toHaveText('12:00–20:00');
  await page.locator('.reset-time').click();
  await expect(page.locator('#reserve-time')).toBeDisabled();
  await page.locator('#timeline-date').fill('2001-01-01');
  await expect(page.locator('#timeline-date')).toHaveAttribute('aria-invalid', 'true');
  await expect(page.locator('.time-slot:disabled')).toHaveCount(11);
  expect(await draft(page)).toBeNull();
});

test('05. Сбой API, повторная попытка и день без свободных часов', async ({page}) => {
  await page.route(bookings, route => route.abort(), {times: 1});
  const {weekend} = await openRoom(page);
  await expect(page.locator('#retry-slots')).toBeVisible();
  await expect(page.locator('.time-slot:disabled')).toHaveCount(11);
  await page.locator('#retry-slots').click();
  await expect(slot(page, 14)).toBeEnabled();
  await page.route(bookings, route => route.fulfill({json: [
    {startHour: 9, hours: 8}, {startHour: 17, hours: 3},
  ]}), {times: 1});
  await page.locator('#timeline-date').fill(weekend);
  await expect(page.locator('#schedule-note')).toContainText('Нет свободного интервала');
  await expect(page.locator('.time-slot.taken')).toHaveCount(11);
  await expect(page.locator('#reserve-time')).toBeDisabled();
});

test('06. Между выбором и записью в черновик появилась новая бронь', async ({page}) => {
  const {weekday} = await openRoom(page, 4);
  await slot(page, 14).click();
  const response = await page.request.post('/api/bookings', {data: {
    spaceId: 4, date: weekday, startHour: 15, hours: 1, people: 1, serviceIds: [],
  }});
  expect(response.status()).toBe(201);
  await page.locator('#reserve-time').click();
  await expect(page.locator('#schedule-note')).toContainText('Уже занято 15:00–16:00');
  await expect(slot(page, 15)).toBeDisabled();
  await expect(page.locator('#reserve-time')).toBeDisabled();
  expect(await draft(page)).toBeNull();
});

test('07. Выделение и цена помещаются на шести ширинах экрана', async ({page}) => {
  await openRoom(page);
  await slot(page, 14).click();
  for (const width of [320, 375, 768, 1024, 1440, 1920]) {
    await page.setViewportSize({width, height: 800});
    await expect(page.locator('#chosen-time')).toHaveText('14:00–16:00');
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
    expect(await page.locator('.time-slot').evaluateAll(slots =>
      slots.every(button => button.scrollWidth <= button.clientWidth))).toBe(true);
  }
});
