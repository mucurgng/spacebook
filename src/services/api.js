async function request(path, options = {}) {
  const response = await fetch('/api' + path, {
    ...options,
    headers: {'Content-Type': 'application/json', ...options.headers},
  });
  const data = await response.json();
  if (!response.ok) {
    const error = new Error(data.message || 'Ошибка сервера');
    error.status = response.status;
    throw error;
  }
  return data;
}

export const api = {
  spaces: () => request('/spaces'),
  space: id => request('/spaces/' + id),
  services: () => request('/services'),
  tariffs: () => request('/tariffs'),
  meta: () => request('/meta'),
  bookings: (query = {}) => request('/bookings?' + new URLSearchParams(query)),
  booking: id => request('/bookings/' + id),
  createBooking: draft => request('/bookings', {method: 'POST', body: JSON.stringify(draft)}),
};
