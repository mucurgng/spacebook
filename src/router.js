const routes = [
  ['home', /^\/$/],
  ['catalog', /^\/spaces$/],
  ['detail', /^\/spaces\/([1-9]\d*)$/],
  ['booking', /^\/booking\/([1-9]\d*)\/([1-4])$/],
  ['confirmation', /^\/confirmation\/([1-9]\d*)$/],
  ['history', /^\/my-bookings$/],
];

export function matchRoute(path) {
  for (const [name, pattern] of routes) {
    const match = pattern.exec(path);
    if (!match) continue;
    const route = {name};
    if (match[1]) route.id = Number(match[1]);
    if (match[2]) route.step = Number(match[2]);
    return route;
  }
  return {name: 'notFound'};
}

export function startRouter(render) {
  // Abort in-flight reads and ignore late responses from previous navigations.
  let generation = 0;
  let controller = null;
  function show(message) {
    controller?.abort();
    controller = new AbortController();
    const current = ++generation;
    render(matchRoute(location.pathname), {
      navigate,
      message,
      signal: controller.signal,
      active: () => current === generation,
    });
  }
  function navigate(url, {replace = false, message} = {}) {
    if (replace) history.replaceState(null, '', url);
    else history.pushState(null, '', url);
    show(message);
  }

  window.addEventListener('popstate', () => show());
  document.addEventListener('click', event => {
    const link = event.target.closest('a[data-route]');
    if (!link || event.defaultPrevented || event.button !== 0 ||
        event.ctrlKey || event.metaKey || event.shiftKey || event.altKey ||
        link.hasAttribute('download') || (link.target && link.target !== '_self') ||
        link.origin !== location.origin) return;
    event.preventDefault();
    navigate(link.href);
  });
  show();
}
