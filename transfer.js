import { makeGpx } from './router.js?v=1.2.0';

export const TRANSFER_TARGETS = Object.freeze({
  komoot: Object.freeze({
    name: 'Komoot',
    url: 'https://www.komoot.com/upload',
    steps: 'Selecteer het GPX-bestand en kies Importeren om een route te plannen. Stel je sporttype in en sla de route op.',
    requirement: 'Log in bij Komoot. Je kunt één routebestand per keer importeren.',
    helpUrl: 'https://support.komoot.com/hc/nl/articles/10115477099674-Routes-en-activiteiten-exporteren-en-importeren',
  }),
  strava: Object.freeze({
    name: 'Strava',
    url: 'https://www.strava.com/maps/create',
    steps: 'Kies Uploaden in de routebouwer, selecteer het GPX-bestand en sla de route op in Mijn routes.',
    requirement: 'De routebouwer vereist een Strava-abonnement.',
    helpUrl: 'https://support.strava.com/nl/articles/15402061-hoe-maak-ik-een-route-aan-op-basis-van-een-gpx-bestand',
  }),
});

export function routeFileName(title) {
  const stem = String(title ?? '')
    .trim()
    .replace(/\.gpx$/i, '')
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 96)
    .replace(/-+$/g, '');
  if (!stem) return 'noordspoor-route.gpx';
  return /^(con|prn|aux|nul|com[0-9]|lpt[0-9])$/.test(stem)
    ? 'noordspoor-' + stem + '.gpx'
    : stem + '.gpx';
}

export function prepareGpx(route) {
  return { name: routeFileName(route.name), data: makeGpx(route) };
}

// Call directly from the user's download button. A bridge request still needs a save location.
export function saveGpx(file, hostWindow = window) {
  const bridge = hostWindow.chrome?.webview;
  if (bridge) {
    bridge.postMessage({ type: 'export-gpx', name: file.name, data: file.data });
    return 'save-dialog';
  }
  const link = document.createElement('a');
  const url = URL.createObjectURL(new Blob([file.data], { type: 'application/gpx+xml' }));
  try {
    link.href = url;
    link.download = file.name;
    document.body.append(link);
    link.click();
  } finally {
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
  }
  return 'download-requested';
}
