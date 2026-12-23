export function calculatePrice(room, draft, services, tariffs) {
  const {date, hours, serviceIds} = draft;
  const weekend = [0, 6].includes(new Date(date + 'T12:00:00').getDay());
  const base = room.hourlyRate * hours;
  const rent = base * (weekend ? tariffs.weekendFactor : 1);
  const discount = hours >= tariffs.discountFromHours ? rent * tariffs.discountRate : 0;
  const extras = services
    .filter(service => serviceIds.includes(service.id))
    .reduce((sum, service) => sum + service.price, 0);
  return {base, weekend, rent, discount, extras, total: Math.round(rent - discount + extras)};
}
