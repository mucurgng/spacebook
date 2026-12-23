async function request(path, options = {}) {
  const headers = {...options.headers};
  if (options.body != null && !('Content-Type' in headers)) {
    headers['Content-Type'] = 'application/json';
  }
  const response = await fetch('/api' + path, {...options, headers});
  let data = null;
  try {
    data = await response.json();
  } catch {
    data = null;
  }
  if (!response.ok) {
    const error = new Error(data?.message || 'Ошибка сервера (' + response.status + ')');
    error.status = response.status;
    throw error;
  }
  if (data === null) {
    const error = new Error('Некорректный ответ сервера');
    error.status = response.status;
    throw error;
  }
  return data;
}

export const api = {
  spaces: options => request('/spaces', options),
  space: (id, options) => request('/spaces/' + id, options),
  services: options => request('/services', options),
  tariffs: options => request('/tariffs', options),
  meta: options => request('/meta', options),
  bookings: (query = {}, options) => request('/bookings?' + new URLSearchParams(query), options),
  booking: (id, options) => request('/bookings/' + id, options),
  createBooking: (draft, options) => request('/bookings', {
    ...options,
    method: 'POST',
    body: JSON.stringify(draft),
  }),
};
