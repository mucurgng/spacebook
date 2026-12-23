export function calculatePrice(room, draft, services, tariffs) {
  if (!room || !Number.isFinite(room.hourlyRate) || room.hourlyRate <= 0) {
    throw new Error('Invalid room rate');
  }
  if (!draft || typeof draft.date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(draft.date)) {
    throw new Error('Invalid date');
  }
  if (!Number.isInteger(draft.hours) || draft.hours < 1) {
    throw new Error('Invalid hours');
  }
  if (!Array.isArray(draft.serviceIds) || !Array.isArray(services) || !tariffs) {
    throw new Error('Invalid pricing arguments');
  }
  const {date, hours, serviceIds} = draft;
  const dayDate = new Date(date + 'T12:00:00');
  if (Number.isNaN(+dayDate)) throw new Error('Invalid date');
  const weekend = [0, 6].includes(dayDate.getDay());
  const base = room.hourlyRate * hours;
  const rent = base * (weekend ? tariffs.weekendFactor : 1);
  const discount = hours >= tariffs.discountFromHours ? rent * tariffs.discountRate : 0;
  const extras = services
    .filter(service => serviceIds.includes(service.id))
    .reduce((sum, service) => sum + service.price, 0);
  return {base, weekend, rent, discount, extras, total: Math.round(rent - discount + extras)};
}
