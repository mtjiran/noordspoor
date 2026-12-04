import { RideMap, drawPreview } from './map.js?v=1.2.0';
import { readGzip, distance, SURFACES, surfaceColors } from './router.js?v=1.2.0';
import { sampleStroke, withinMap } from './drawing.js?v=1.2.0';
import { indexGravelAreas, nearbyGravel } from './gravel-discovery.js?v=1.2.0';
import { findRoutePhotos, findCommonsRoutePhotos } from './photos.js?v=1.2.0';
import { prepareGpx, saveGpx, TRANSFER_TARGETS } from './transfer.js?v=1.2.0';

const icons = {
  brand: '<path d="M4.6 18.7 12.5 5.3h3.1L7.8 18.7Z" fill="currentColor" stroke="none"/><path d="m11 18.7 5.9-10.2H20l-5.8 10.2Z" fill="#b9d1b6" stroke="none"/><path d="m17.1 18.7 2.4-4.1h2.8l-2.4 4.1Z" fill="#db9a62" stroke="none"/>',
  route: '<circle cx="5.5" cy="17.5" r="2.5"/><circle cx="18.5" cy="6.5" r="2.5"/><path d="M8 17.5h8a2.75 2.75 0 0 0 0-5.5H8a2.75 2.75 0 0 1 0-5.5h8"/>',
  compass: '<circle cx="12" cy="12" r="9"/><path d="m15.7 8.3-2 5.4-5.4 2 2-5.4 5.4-2Z"/>',
  bookmark: '<path d="M6 4.5h12v15l-6-4-6 4z"/>',
  saved: '<path d="M6 4.5h12v15l-6-4-6 4z" fill="currentColor"/>',
  settings: '<path d="M4 7h16M4 12h16M4 17h16"/><circle cx="8" cy="7" r="2" fill="#fafbf7"/><circle cx="16" cy="12" r="2" fill="#fafbf7"/><circle cx="10" cy="17" r="2" fill="#fafbf7"/>',
  reset: '<path d="M4 10a8 8 0 1 1 1.8 7.4M4 4.5v5.7h5.7"/>',
  loop: '<path d="M20 6v5h-5M4 18v-5h5"/><path d="M4.4 9a8 8 0 0 1 13-3L20 9M4 15l2.6 3a8 8 0 0 0 13-3"/>',
  forward: '<path d="M4 12h15m-5.5-5.5L19 12l-5.5 5.5"/>',
  crosshair: '<circle cx="12" cy="12" r="6.5"/><path d="M12 2.5v4m0 11v4m9.5-9.5h-4m-11 0h-4"/><circle cx="12" cy="12" r="1.2" fill="currentColor" stroke="none"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  minus: '<path d="M5 12h14"/>',
  leaf: '<path d="M19.5 4c.4 7-2 12.5-8 12.5a5 5 0 0 1-5-5c0-5 5-7 13-7.5Z"/><path d="M4.5 20c2.4-3.7 5-6.1 9.5-9"/>',
  gravel: '<path d="m3.3 13 3.2-3.6 3 2.6-2 4H4ZM12 6.4l2.3-2 2.2 1.6-.7 3.2H13Zm2 9.6 2.4-3.9 4.4 1.6.1 4.4-4.6 1.4Z"/><path d="M10 19h.1M7.5 5h.1M20 7.5h.1"/>',
  mixed: '<path d="M4 17.5 8.5 6l4.3 9 2.4-4.3 4.8 6.8Z"/><path d="M4 20h16" stroke-dasharray="2 3"/>',
  road: '<path d="m7.4 3.5-3 17m12.2-17 3 17M12 4v3m0 3v3m0 3v4"/>',
  layers: '<path d="m12 4 9 5-9 5-9-5 9-5Zm-8.8 9L12 18l8.8-5M3.2 17 12 22l8.8-5"/>',
  down: '<path d="m6 9 6 6 6-6"/>',
  up: '<path d="m6 15 6-6 6 6"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  north: '<path d="m12 3 6 17-6-4-6 4z" stroke-width="1.4" fill="currentColor"/>',
  fit: '<path d="M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5"/><circle cx="12" cy="12" r="2.1"/>',
  pin: '<path d="M19 10c0 5-7 10.5-7 10.5S5 15 5 10a7 7 0 0 1 14 0Z"/><circle cx="12" cy="10" r="2.1"/>',
  flag: '<path d="M5.5 21V4m0 1c3-2 5.5 2 8.5 1.8 2-.1 3.3-.9 4.3-1.6v9c-1 .7-2.3 1.5-4.3 1.6-3 .2-5.5-3.8-8.5-1.8"/>',
  coffee: '<path d="M4 9h12v6a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4zm12.5 1H18a2.5 2.5 0 0 1 0 5h-2M3 21h16M8 3v3m4-3v3"/>',
  station: '<rect x="5.2" y="3.7" width="13.6" height="14.6" rx="3"/><path d="M6 11h12M9 18.5l-2 3m8-3 2 3M9 15h.1m6 0h.1"/>',
  download: '<path d="M12 3.5v11m-4-4 4 4 4-4M5 15v4.5h14V15"/>',
  check: '<path d="m5 12 4.5 4.5L19 7"/>',
  edit: '<path d="m4 20 4.5-1 11-11-3.5-3.5-11 11zM14 7l3.5 3.5"/>',
  trash: '<path d="M4.5 7h15m-12 0 .6 13h7.8l.6-13M9 7V4.5h6V7m-4.3 4v5m2.6-5v5"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-8h.1"/>',
  undo: '<path d="M9 5 4 10l5 5M4 10h10a5.5 5.5 0 0 1 0 11"/>',
  redo: '<path d="m15 5 5 5-5 5m5-5H10a5.5 5.5 0 0 0 0 11"/>',
  reverse: '<path d="M4 7h15m-4-4 4 4-4 4M20 17H5m4-4-4 4 4 4"/>',
  hand: '<path d="M8 13V6a1.5 1.5 0 0 1 3 0v5-7a1.5 1.5 0 0 1 3 0v7-5a1.5 1.5 0 0 1 3 0v6-3a1.5 1.5 0 0 1 3 0v5c0 4.5-2.8 7-6.1 7h-1.6c-2.3 0-3.5-1.5-4.8-3.5L4 13.2a1.6 1.6 0 0 1 2.4-2z"/>',
  photo: '<path d="M4.5 5.5h15v13h-15zM4.5 15l4-4 3.2 3.3 2.7-2.6 5.1 5.3"/><circle cx="15.8" cy="8.7" r="1"/>',
  outbound: '<path d="M12 5h7v7m0-7-8 8m5 1v5H5V8h5"/>',
};

const $ = query => document.querySelector(query);
const $$ = query => [...document.querySelectorAll(query)];
const icon = name => `<i data-icon="${name}">${svg(name)}</i>`;
const svg = name => `<svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${icons[name] || ''}</svg>`;
const esc = value => String(value ?? '').replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[ch]);
const normalized = text => String(text).normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().replace(/[\s,·–-]+/g, ' ').trim();
const km = meters => new Intl.NumberFormat('nl-NL', { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(meters / 1000);
const integer = value => new Intl.NumberFormat('nl-NL', { maximumFractionDigits: 0 }).format(value);
const clone = value => structuredClone(value);
const STORE = 'noordspoor.v1.';
const startingPoint = { name: 'Groningen · Grote Markt', lat: 53.21936, lon: 6.56710 };
const terrainLabels = ['Verhard','Gravel','Ander onverhard','Onbekend'];
const profileLabels = { gravel: 'Gravel', mixed: 'Gemengd', road: 'Verhard' };
const locationLabels = { city: 'Stad', town: 'Plaats', village: 'Dorp', hamlet: 'Buurtschap', suburb: 'Wijk', quarter: 'Wijk', neighbourhood: 'Buurt', natuur: 'Natuurgebied', cafe: 'Horeca', station: 'Station', bezienswaardigheid: 'Bezienswaardigheid', waterpunt: 'Drinkwater', straat: 'Straat', adres: 'Adres', coords: 'Coördinaten' };
const locationIcons = { cafe: 'coffee', station: 'station', natuur: 'leaf', bezienswaardigheid: 'flag', coords: 'crosshair' };
const locationScore = { city: 10, town: 9, village: 8, hamlet: 5, natuur: 6, station: 7, straat: 1, adres: 12 };

function stored(key, fallback) {
  try { return JSON.parse(localStorage.getItem(STORE + key)) ?? fallback; }
  catch { return fallback; }
}

function persist(key, value) {
  try { localStorage.setItem(STORE + key, JSON.stringify(value)); return true; }
  catch { return false; }
}

function freshForm() {
  return { mode: 'loop', profile: 'gravel', target: 55, start: { ...startingPoint }, finish: null, stops: [], quiet: true };
}

const freshDrawing = () => ({ start: null, points: [], closed: false });

const prefs = { speed: 23, avoidSand: true, layer: 'surface', ...stored('preferences', {}) };
if (prefs.layerVersion !== 2) { prefs.layer = 'surface'; prefs.layerVersion = 2; }
if (!(Number.isFinite(prefs.speed) && prefs.speed >= 10 && prefs.speed <= 42)) prefs.speed = 23;
const storedRoutes = stored('rides', []);
const state = {
  form: freshForm(), drafts: new Map(), saved: Array.isArray(storedRoutes) ? storedRoutes.filter(item => item?.route?.points?.length && item.input) : [],
  view: 'planner', routes: [], selected: 0, picking: null, revision: 0, id: 0, workerReady: false, mapReady: false,
  drawing: freshDrawing(), drawTool: 'points', drawPan: false, undo: [], redo: [], viaKind: 'natuur',
};
const canvas = $('#map');
const result = $('#result');
const modal = $('#modal');
const pickBanner = $('#pick-banner');
const mapPopup = $('#map-popup');
let networkStats, searchData, searchPromise, toastTimer, lastScale;
let running = null, previewMaps = [], drawTimer, queuedPlan;
let gravelAreas;
let gallery = { route: null, photos: [], expanded: false, state: 'idle' };
for (const node of $$('[data-icon]')) node.innerHTML = svg(node.dataset.icon);

const map = new RideMap(canvas, {
  onClick: onMapClick, onMove: closeMapPopup, onScale: setScale,
  onStroke: onMapStroke, onAnchorMove: moveAnchor, onAnchorClick: openAnchor,
});
map.layer = prefs.layer;

const presets = [
  { title: 'Reitdiep en wierden', note: 'Garnwerd · Ezinge', target: 50, spots: [['Garnwerd', 53.309, 6.490], ['Ezinge', 53.310, 6.441]], view: [53.290, 6.452, 49] },
  { title: 'Dwars door de Onlanden', note: 'Roderwolde · Peize', target: 47, spots: [['Roderwolde', 53.173, 6.470], ['Peize', 53.145, 6.496]], view: [53.169, 6.511, 37] },
  { title: 'Rond het Zuidlaardermeer', note: 'Noordlaren · Kropswolde', target: 61, spots: [['Noordlaren', 53.120, 6.666], ['Kropswolde', 53.145, 6.722]], view: [53.132, 6.692, 38] },
  { title: 'Drentse boswegen', note: 'Roden · Norg', target: 76, spots: [['Roden', 53.138, 6.432], ['Norg', 53.066, 6.459]], view: [53.106, 6.449, 44] },
];

function notify(message, error = false) {
  const toast = $('#toast');
  toast.innerHTML = `${icon(error ? 'info' : 'check')}<span>${esc(message)}</span>`;
  toast.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { toast.hidden = true; }, error ? 5400 : 2850);
}

function status(message = '') {
  const field = $('#planner-status');
  field.textContent = message;
  field.hidden = !message;
}

function setScale(meters, pixels) {
  const next = `${meters}:${Math.round(pixels)}`;
  if (next === lastScale) return;
  lastScale = next;
  $('#map-scale').innerHTML = `<span>${meters >= 1000 ? meters / 1000 + ' km' : meters + ' m'}</span><span class="scale-line" style="width:${Math.round(pixels)}px"></span>`;
}

function setView(view) {
  if (state.view === view && view === 'planner') return;
  state.view = view;
  cancelPick();
  for (const id of ['planner','discover','library']) document.getElementById(id).hidden = id !== view;
  for (const button of $$('[data-view]')) {
    if (button.dataset.view === view) button.setAttribute('aria-current', 'page');
    else button.removeAttribute('aria-current');
  }
  if (view === 'discover') renderDiscovery();
  if (view === 'library') renderLibrary();
}

const drawingMode = () => state.form.mode === 'draw';
const routeEntries = () => drawingMode() ? state.drawing.points : state.form.stops;
const viaEntries = () => drawingMode() ? state.drawing.points.filter(entry => entry.type === 'via') : state.form.stops;

function invalidate(replan = true) {
  state.revision++;
  clearTimeout(drawTimer);
  queuedPlan = null;
  state.routes = []; state.selected = 0;
  map.highlight = null; map.focusLocation = null;
  status();
  renderResult();
  updatePins();
  updateDrawControls();
  if (replan) planDrawingSoon();
}

function updatePins() {
  const { start, stops, finish, mode } = state.form;
  const drawing = state.drawing;
  if (drawingMode()) {
    const anchors = new Map((state.routes[state.selected]?.anchors || []).map(anchor => [anchor.key, anchor]));
    const sequence = drawing.points.filter(entry => entry.place);
    const pins = drawing.start ? [{ ...drawing.start, ...anchors.get('start'), key: 'start', role: 'start' }] : [];
    sequence.forEach((entry, i) => {
      const end = !drawing.closed && i === sequence.length - 1;
      const role = end ? 'finish' : entry.type === 'via' ? 'stop' : 'shape';
      pins.push({ ...entry.place, ...anchors.get(entry.key), key: entry.key, role, soft: entry.soft });
    });
    map.pins = pins.filter(pin => pin.role !== 'shape');
    const interactive = state.view === 'planner' && !state.picking;
    map.editor = interactive ? { points: pins, closed: drawing.closed, tool: state.drawPan ? 'pan' : state.drawTool } : null;
    canvas.classList.toggle('drawing', interactive && !state.drawPan);
    map.request();
    return;
  }
  map.editor = null;
  canvas.classList.remove('drawing','anchor-hover');
  map.pins = [
    ...(start ? [{ ...start, role: 'start' }] : []),
    ...stops.filter(stop => stop.place).map(stop => ({ ...stop.place, role: 'stop' })),
    ...(finish && mode === 'point' ? [{ ...finish, role: 'finish' }] : []),
  ];
  map.request();
}

function updateControls() {
  const form = state.form;
  $('#target-distance').value = form.target;
  $('#target-distance').style.setProperty('--pct', `${(form.target - 12) / 138 * 100}%`);
  $('#distance-output').innerHTML = `<strong>${form.target}</strong> km`;
  $('#distance-section').hidden = form.mode !== 'loop';
  $('#quiet').checked = form.quiet;
  for (const button of $$('[data-mode]')) button.setAttribute('aria-pressed', button.dataset.mode === form.mode);
  for (const button of $$('[data-profile]')) button.setAttribute('aria-pressed', button.dataset.profile === form.profile);
  for (const button of $$('[data-km]')) button.setAttribute('aria-pressed', Number(button.dataset.km) === form.target);
  updateDrawControls();
}

function updateDrawControls() {
  const active = drawingMode();
  const { drawing, drawTool, drawPan, picking } = state;
  $('#planner-title').textContent = active ? 'Teken je rit' : 'Plan je rit';
  $('#drawing-section').hidden = !active;
  $('#draw-map-tools').hidden = !active || state.view !== 'planner' || !!picking;
  $('#draw-count').textContent = drawing.points.length ? `${drawing.points.filter(p => p.place && !p.soft).length + Number(!!drawing.start)} routepunten` : '';
  $('#draw-instruction').textContent = drawPan ? 'Sleep om de kaart te verschuiven. Klik op je tekenmethode om verder te tekenen.'
    : drawTool === 'stroke' ? 'Sleep een lijn over de kaart. Houd Shift ingedrukt om de kaart te verschuiven.'
      : 'Klik punten op de kaart. Versleep een punt om je lijn aan te passen.';
  $('#draw-pan').setAttribute('aria-pressed', drawPan);
  $('#draw-close').setAttribute('aria-pressed', drawing.closed);
  $('#draw-close span').textContent = drawing.closed ? 'Open rondje' : 'Sluit rondje';
  const complete = !!drawing.start && drawing.points.length > 0 && drawing.points.every(point => point.place);
  for (const id of ['draw-close','draw-reverse']) document.getElementById(id).disabled = !complete;
  $('#draw-undo').disabled = !state.undo.length;
  $('#draw-redo').disabled = !state.redo.length;
  for (const button of $$('[data-draw-tool]')) button.setAttribute('aria-pressed', !drawPan && button.dataset.drawTool === drawTool);
}

function rememberDrawing() {
  state.undo.push(clone(state.drawing));
  if (state.undo.length > 40) state.undo.shift();
  state.redo.length = 0;
}

function stepDrawing(from, to) {
  if (!from.length) return;
  to.push(clone(state.drawing));
  state.drawing = from.pop();
  state.drafts.clear(); cancelPick(); closeMapPopup(); invalidate(); renderPoints();
}

function reverseDrawing() {
  const draft = state.drawing;
  const last = draft.points.at(-1);
  if (!draft.start || !last?.place || draft.points.some(point => !point.place)) return;
  rememberDrawing();
  if (draft.closed) draft.points.reverse();
  else {
    draft.points.pop();
    draft.points.reverse().push({ key: `teken-${++state.id}`, place: draft.start, type: 'shape', soft: false });
    draft.start = last.place;
  }
  state.drafts.clear(); closeMapPopup(); invalidate(); renderPoints();
}

function selectTarget(value) {
  if (state.form.target === value) return;
  state.form.target = value; invalidate(); updateControls();
}

function getPoint(key) {
  if (key === 'start') return drawingMode() ? state.drawing.start : state.form.start;
  if (key === 'finish') return state.form.finish;
  return routeEntries().find(stop => stop.key === key)?.place;
}

function replacePoint(key, place) {
  if (key === 'start' && drawingMode()) state.drawing.start = place;
  else if (key === 'start' || key === 'finish') state.form[key] = place;
  else {
    const stop = routeEntries().find(entry => entry.key === key);
    if (stop) stop.place = place;
  }
}

function choosePoint(key, place, center = true) {
  if (drawingMode()) rememberDrawing();
  replacePoint(key, { name: place.name, lon: place.lon, lat: place.lat });
  state.drafts.delete(key);
  invalidate(); renderPoints(); cancelPick(); closeMapPopup();
  if (center) map.center(place, Math.min(42, map.mpp));
}

function addStop(place = null, focus = true, after = null) {
  const key = `stop-${++state.id}`;
  if (drawingMode()) rememberDrawing();
  const entries = routeEntries();
  const entry = { key, place, type: 'via', soft: false };
  if (after) entries.splice(after === 'start' ? 0 : entries.findIndex(item => item.key === after) + 1, 0, entry);
  else entries.push(entry);
  invalidate(); renderPoints();
  if (focus) document.getElementById(`point-${key}`)?.focus();
  return key;
}

function reorder(key, delta) {
  const stops = viaEntries();
  const index = stops.findIndex(stop => stop.key === key);
  if (index < 0 || !stops[index + delta]) return;
  if (drawingMode()) rememberDrawing();
  const entries = routeEntries();
  const a = entries.indexOf(stops[index]), b = entries.indexOf(stops[index + delta]);
  [entries[a], entries[b]] = [entries[b], entries[a]];
  invalidate(); renderPoints();
  document.getElementById(`point-${key}`)?.focus();
}

function removePoint(key) {
  if (drawingMode()) rememberDrawing();
  const entries = routeEntries();
  const index = entries.findIndex(point => point.key === key);
  if (index < 0) return;
  entries.splice(index, 1);
  state.drafts.delete(key); cancelPick(); closeMapPopup(); invalidate(); renderPoints();
}

function pointButton(parent, iconName, label, action) {
  const button = document.createElement('button');
  button.type = 'button'; button.title = label; button.setAttribute('aria-label', label);
  button.innerHTML = icon(iconName); button.addEventListener('click', action);
  parent.append(button);
}

function renderPoints() {
  const form = state.form;
  const target = $('#route-points');
  const points = [{ key: 'start', label: 'Startpunt', pin: 'A', role: 'start' }];
  const stops = viaEntries();
  stops.forEach((stop, i) => points.push({ key: stop.key, label: `Via ${i + 1}`, pin: i + 1, role: 'stop', i }));
  if (form.mode === 'point') points.push({ key: 'finish', label: 'Aankomst', pin: 'B', role: 'finish' });
  target.replaceChildren();
  for (const item of points) {
    const { key, label, pin, role, i } = item;
    const row = $('#point-template').content.firstElementChild.cloneNode(true);
    const input = row.querySelector('input'), list = row.querySelector('.location-results'), actions = row.querySelector('.point-actions');
    const marker = row.querySelector('.point-marker');
    marker.textContent = pin; marker.classList.add(role);
    input.id = `point-${key}`; list.id = `suggestions-${key}`;
    input.setAttribute('aria-controls', list.id);
    input.placeholder = 'Zoek een plaats of adres';
    input.value = state.drafts.get(key) ?? getPoint(key)?.name ?? '';
    const labelNode = row.querySelector('label');
    labelNode.textContent = label; labelNode.htmlFor = input.id;
    pointButton(actions, 'crosshair', `${label} kiezen op kaart`, () => beginPick(key));
    if (role === 'stop') {
      if (i > 0) pointButton(actions, 'up', `${label} eerder bezoeken`, () => reorder(key, -1));
      if (i < stops.length - 1) pointButton(actions, 'down', `${label} later bezoeken`, () => reorder(key, 1));
      pointButton(actions, 'close', `${label} verwijderen`, () => {
        removePoint(key); $('#add-stop').focus();
      });
    }
    attachSearch(input, list, key);
    target.append(row);
  }
  if (!$('#via-suggestions').hidden) renderViaSuggestions();
}

function prepareSearch() {
  if (!searchPromise) searchPromise = readGzip('./data/zoeken.bin').then(data => {
    searchData = {
      ...data,
      streetKeys: data.names.map(normalized),
      placeKeys: data.places.map(place => normalized(place[2])),
    };
    return searchData;
  }).catch(error => { searchPromise = null; throw error; });
  return searchPromise;
}

function coordsFor(text) {
  const input = text.trim();
  const fields = input.includes(';') ? input.split(';').map(s => s.trim().replace(',','.'))
    : input.split(/\s*,\s*|\s+/);
  if (fields.length !== 2 || !fields.every(part => /^[-+]?\d+(?:\.\d+)?$/.test(part))) return null;
  let [lat, lon] = fields.map(Number);
  if (Math.abs(lat) < 15 && Math.abs(lon) > 40) [lat,lon] = [lon,lat];
  if (Math.abs(lat) > 90 || Math.abs(lon) > 180) return null;
  return { name: `${lat.toFixed(5)}, ${lon.toFixed(5)}`, kind: 'coords', lat, lon };
}

function nearbyPlace(x, y, max = 6000) {
  let nearest, best = max;
  for (const [lon,lat,name,kind] of map.data?.places || []) {
    if (!['city','town','village','hamlet'].includes(kind)) continue;
    const d = distance(x,y,lon / 1e6,lat / 1e6);
    if (d < best) { best = d; nearest = name; }
  }
  return nearest || '';
}

function renderViaSuggestions() {
  const rows = $('#via-results');
  if (!state.mapReady) { rows.innerHTML = '<p class="location-note">Kaartlocaties laden…</p>'; return; }
  const last = routeEntries().findLast(entry => entry.place)?.place || getPoint('start') || map.unproject(map.width / 2, map.height / 2);
  const already = [getPoint('start'), ...viaEntries().map(entry => entry.place)].filter(Boolean);
  const kinds = state.viaKind === 'plaatsen' ? ['city','town','village','hamlet'] : [state.viaKind];
  const places = map.data.places.flatMap(([x,y,name,kind]) => {
    if (!kinds.includes(kind)) return [];
    const lon = x / 1e6, lat = y / 1e6;
    const meters = distance(last.lon,last.lat,lon,lat);
    if (meters > 24000 || already.some(point => distance(point.lon,point.lat,lon,lat) < 120)) return [];
    return [{ lon, lat, name, kind, meters }];
  });
  places.sort((a,b) => a.meters - b.meters);
  const found = places.filter((place,index) => places.findIndex(other => other.name === place.name) === index).slice(0,4);
  if (!found.length) { rows.innerHTML = '<p class="location-note">Geen passende locatie in de buurt.</p>'; return; }
  rows.innerHTML = found.map((place,i) => `<button type="button" data-nearby="${i}" aria-label="Via ${esc(place.name)} toevoegen" title="Afstand hemelsbreed">${icon(locationIcons[place.kind] || 'pin')}<strong>${esc(place.name)}</strong><small>${km(place.meters)} km</small></button>`).join('');
  for (const button of rows.querySelectorAll('button')) button.addEventListener('click', () => {
    addStop(found[Number(button.dataset.nearby)], false);
    $('#suggest-via').focus({ preventScroll: true });
  });
}

function search(text) {
  const coords = coordsFor(text);
  if (coords) return [coords];
  const q = normalized(text);
  const tokens = q.split(' ');
  const matches = [];
  const near = getPoint('start') || startingPoint;
  const add = (x, y, name, kind, score, detail = '') => {
    const lon = x / 1e6, lat = y / 1e6;
    const local = Math.min(6, distance(near.lon, near.lat, lon, lat) / 3600);
    matches.push({ lat, lon, name, kind, detail, score: score - local });
  };
  const address = q.match(/^(.+?) (\d+)([a-z]?)($| .*)/);
  if (address && searchData) {
    const [, street, number, suffix, city] = address;
    for (const [x,y,streetId,house,cityId] of searchData.addresses) {
      const key = searchData.streetKeys[streetId];
      if (!key.includes(street) || city.trim() && cityId && !searchData.streetKeys[cityId].includes(city.trim())) continue;
      const n = String(house).toLowerCase().replace(/\s/g,'');
      if (n !== number + suffix) continue;
      const placeName = searchData.names[cityId] || nearbyPlace(x / 1e6, y / 1e6);
      add(x,y,`${searchData.names[streetId]} ${house}${placeName ? ' · ' + placeName : ''}`,'adres',key === street ? 74 : 47,placeName);
    }
  }
  const places = searchData?.places || map.data?.places || [];
  for (let i = 0; i < places.length; i++) {
    const [x,y,name,kind] = places[i], key = searchData?.placeKeys[i] ?? normalized(name);
    let score = key === q ? 65 : key.startsWith(q) ? 40 : tokens.every(token => key.includes(token)) ? 23 : 0;
    if (!score && kind === 'straat' && tokens.length > 1 && key === tokens.slice(0,-1).join(' ')) {
      const city = normalized(nearbyPlace(x / 1e6,y / 1e6));
      if (city.includes(tokens[tokens.length - 1])) score = 55;
    }
    if (score) add(x,y,name,kind,score + (locationScore[kind] || 0));
  }
  if ('groningen grote markt'.includes(q) || q === 'grote markt groningen') add(6567100, 53219360, startingPoint.name, 'bezienswaardigheid', 57);
  const used = new Set();
  return matches.sort((a,b) => b.score - a.score).filter(item => {
    const key = `${item.name}|${Math.round(item.lon * 100)}|${Math.round(item.lat * 100)}`;
    if (used.has(key)) return false;
    used.add(key); return true;
  }).slice(0,7).map(item => ({ ...item, detail: item.detail || (item.kind === 'straat' ? nearbyPlace(item.lon,item.lat) : '') }));
}

function attachSearch(input, list, key) {
  let choices = [], active = -1, timer, version = 0, was = null;
  function close() {
    input.removeAttribute('aria-activedescendant');
    list.hidden = true; input.setAttribute('aria-expanded', 'false');
  }
  function show() {
    list.hidden = false; input.setAttribute('aria-expanded', 'true');
  }
  function results() {
    const text = input.value.trim(), revision = ++version;
    if (text.length < 2) {
      choices = []; active = -1;
      list.innerHTML = '<div class="location-note">Typ een plaats, straat, adres of coördinaten.</div>'; show(); return;
    }
    const display = () => {
      if (revision !== version || !input.isConnected || document.activeElement !== input) return;
      choices = search(text); active = -1;
      if (!choices.length) list.innerHTML = '<div class="location-note">Geen locatie gevonden. Probeer een andere spelling of kies een punt op de kaart.</div>';
      else list.innerHTML = choices.map((choice, at) => `<button type="button" class="location-option" tabindex="-1" role="option" aria-selected="false" id="${list.id}-${at}">${icon(locationIcons[choice.kind] || 'pin')}<span><strong>${esc(choice.name)}</strong><small>${esc(locationLabels[choice.kind] || 'Locatie')}${choice.detail ? ' · ' + esc(choice.detail) : ''}</small></span></button>`).join('');
      show();
      for (const [i, button] of [...list.querySelectorAll('button')].entries()) {
        button.addEventListener('pointerdown', event => event.preventDefault());
        button.addEventListener('click', () => choosePoint(key, choices[i]));
      }
    };
    display();
    if (!searchData && !coordsFor(text)) {
      if (!choices.length) list.innerHTML = '<div class="location-note">Offline adressen laden…</div>';
      prepareSearch().then(display, display);
    }
  }
  input.addEventListener('focus', () => { was = getPoint(key); prepareSearch().catch(() => {}); if (!getPoint(key)) results(); });
  input.addEventListener('input', () => {
    version++; choices = []; active = -1; close();
    if (drawingMode() && getPoint(key)) rememberDrawing();
    state.drafts.set(key, input.value); replacePoint(key, null); invalidate();
    clearTimeout(timer); timer = setTimeout(results, 95);
  });
  input.addEventListener('blur', () => { version++; clearTimeout(timer); close(); });
  input.addEventListener('keydown', event => {
    if (event.key === 'Escape') {
      event.stopPropagation(); version++; clearTimeout(timer); close();
      if (was && !getPoint(key)) choosePoint(key, was, false);
      return;
    }
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      if (list.hidden) results();
      if (!choices.length) return;
      active = active < 0 ? (event.key === 'ArrowDown' ? 0 : choices.length - 1) : (active + (event.key === 'ArrowDown' ? 1 : choices.length - 1)) % choices.length;
      [...list.querySelectorAll('button')].forEach((choice, i) => choice.setAttribute('aria-selected', i === active));
      const option = document.getElementById(`${list.id}-${active}`);
      input.setAttribute('aria-activedescendant', option.id);
      option.scrollIntoView({ block: 'nearest' });
    }
    if (event.key === 'Enter' && (!list.hidden || !getPoint(key))) {
      event.preventDefault();
      const coordinate = coordsFor(input.value);
      if (coordinate) choosePoint(key, coordinate);
      else {
        if (!choices.length) results();
        const selected = choices[active < 0 ? 0 : active];
        if (selected) choosePoint(key, selected);
      }
    }
  });
}

function beginPick(key) {
  setView('planner');
  state.picking = key; closeMapPopup();
  const label = key === 'start' ? 'je startpunt' : key === 'finish' ? 'je aankomst' : 'je via-punt';
  pickBanner.querySelector('span').textContent = `Klik op de kaart voor ${label}`;
  pickBanner.hidden = false; canvas.classList.add('picking'); canvas.focus({ preventScroll: true });
  updatePins(); updateDrawControls();
}

function cancelPick() {
  state.picking = null; pickBanner.hidden = true; canvas.classList.remove('picking');
  updatePins(); updateDrawControls();
}

function closeMapPopup() { mapPopup.hidden = true; }

function placeAt(point) {
  const { lon, lat } = point;
  return { lon, lat, name: nearbyPlace(lon,lat,190) || `Kaartpunt ${lat.toFixed(4)}, ${lon.toFixed(4)}` };
}

function openMapMenu(title, actions, x, y) {
  mapPopup.innerHTML = `<strong>${esc(title)}</strong>${actions.map(([label,mark]) => `<button type="button">${icon(mark)} ${esc(label)}</button>`).join('')}`;
  mapPopup.hidden = false;
  const maxY = Math.max(10, map.height - mapPopup.offsetHeight - 16);
  mapPopup.style.left = `${Math.max(8, Math.min(map.width - mapPopup.offsetWidth - 8, x + 12))}px`;
  mapPopup.style.top = `${Math.min(maxY, Math.max(10,y - 14))}px`;
  [...mapPopup.querySelectorAll('button')].forEach((button,i) => button.addEventListener('click', () => {
    closeMapPopup(); actions[i][2]();
  }));
}

function appendDrawing(points, freehand) {
  if (!points.length) return;
  const draft = state.drawing;
  const tail = draft.points.findLast(entry => entry.place)?.place || draft.start;
  const first = points[0], end = points[points.length - 1];
  if (!withinMap(end,map.data.bounds) || !draft.start && !withinMap(first,map.data.bounds)) {
    notify('Begin en eindig de tekening binnen de offline kaart.',true); return;
  }
  rememberDrawing();
  let from = 0;
  if (!draft.start) {
    draft.start = placeAt(first); state.drafts.delete('start'); from = 1;
  } else if (freehand && points.length > 1 && tail && distance(tail.lon,tail.lat,first.lon,first.lat) < Math.min(260, Math.max(35, 7 * map.mpp))) {
    from = 1;
  }
  for (let i = from; i < points.length; i++) {
    const soft = freehand && i < points.length - 1;
    const place = soft ? { ...points[i], name: 'Schetspunt' } : placeAt(points[i]);
    draft.points.push({ key: `teken-${++state.id}`, place, type: 'shape', soft });
  }
  closeMapPopup(); invalidate(); renderPoints();
}

function onMapStroke(stroke, metersPerPixel) {
  if (!state.mapReady || state.view !== 'planner' || !drawingMode() || state.picking || state.drawPan) return;
  appendDrawing(sampleStroke(stroke,metersPerPixel), true);
}

function moveAnchor(key, point) {
  if (!state.mapReady || !drawingMode() || !getPoint(key)) return;
  if (!withinMap(point,map.data.bounds)) { notify('Verplaats het routepunt binnen de offline kaart.',true); return; }
  choosePoint(key,placeAt(point),false);
}

function openAnchor(key, x, y) {
  if (!drawingMode() || !getPoint(key)) return;
  const insert = ['Hierna een via-punt invoegen','plus',() => addStop(null,true,key)];
  const actions = key === 'start' ? [insert, ['Startpunt verplaatsen','crosshair',() => beginPick(key)]]
    : [insert, ['Punt verwijderen','trash',() => removePoint(key)]];
  openMapMenu(getPoint(key).name,actions,x,y);
}

function nearestDrawLeg(x, y) {
  const route = state.routes[state.selected];
  if (route?.mode !== 'draw' || !route.anchors?.some(anchor => Number.isInteger(anchor.index))) return null;
  let best = null, min = 10 ** 2;
  for (let at = 0; at < route.points.length - 2; at += 2) {
    const [ax,ay] = map.project(route.points[at] / 1e6,route.points[at + 1] / 1e6);
    const [bx,by] = map.project(route.points[at + 2] / 1e6,route.points[at + 3] / 1e6);
    const dx = bx - ax, dy = by - ay, size = dx * dx + dy * dy;
    const t = size ? Math.min(1,Math.max(0,((x - ax) * dx + (y - ay) * dy) / size)) : 0;
    const px = ax + dx * t, py = ay + dy * t, d = (x - px) ** 2 + (y - py) ** 2;
    if (d < min) { min = d; best = { px, py, index: at / 2 }; }
  }
  if (!best) return null;
  const from = route.anchors.findLast(anchor => anchor.index <= best.index);
  return { after: from?.key || 'start', place: placeAt(map.unproject(best.px,best.py)) };
}

function onMapClick(point, x, y) {
  if (!state.mapReady) return;
  if (!withinMap(point,map.data.bounds)) {
    notify('Dit punt ligt buiten de offline kaart.', true); return;
  }
  const place = placeAt(point);
  if (state.picking) { choosePoint(state.picking, place, false); return; }
  if (drawingMode() && state.view === 'planner') {
    if (state.drawPan) return;
    const leg = state.drawTool === 'points' ? nearestDrawLeg(x,y) : null;
    if (leg) {
      openMapMenu(leg.place.name,[['Via-punt hier invoegen','plus',() => addStop(leg.place,false,leg.after)],['Punt aan einde toevoegen','forward',() => appendDrawing([point],false)]],x,y);
    } else appendDrawing([point],false);
    return;
  }
  const actions = [
    ['Stel in als start','pin',() => { setView('planner'); choosePoint('start',place,false); }],
    ['Voeg via-punt toe','plus',() => { setView('planner'); addStop(place,false); }],
  ];
  if (state.form.mode === 'point') actions.push(['Stel in als aankomst','flag',() => { setView('planner'); choosePoint('finish',place,false); }]);
  openMapMenu(place.name,actions,x,y);
}

function inputForRoute() {
  const { finish, mode, profile, target, quiet, stops } = state.form;
  const start = getPoint('start');
  if (!start) throw Error('Kies een startpunt uit de zoekresultaten of wijs het aan op de kaart.');
  if (drawingMode()) {
    const { points, closed } = state.drawing;
    if (!points.length) throw Error('Teken na je startpunt minstens één volgend punt.');
    if (points.some(point => !point.place)) throw Error('Kies een locatie voor elk via-punt of verwijder het lege veld.');
    const controls = points.map((point,i) => ({ ...point.place, key: point.key, type: point.type, soft: !!point.soft && i < points.length - 1 }));
    return { start, mode, profile, quiet, avoidSand: prefs.avoidSand, stops: [], draw: { points: controls, closed } };
  }
  if (mode === 'point' && !finish) throw Error('Kies een aankomstpunt voor je enkele rit.');
  if (stops.some(stop => !stop.place)) throw Error('Kies voor elke tussenstop een locatie, of verwijder de lege tussenstop.');
  return { start, finish, mode, profile, target, quiet, avoidSand: prefs.avoidSand, stops: stops.map(stop => stop.place) };
}

function planDrawingSoon() {
  clearTimeout(drawTimer);
  const { start, points } = state.drawing;
  if (!state.workerReady || !drawingMode() || !start || !points.length || points.some(point => !point.place)) return;
  drawTimer = setTimeout(() => generate({ automatic: true }), 135);
}

const worker = new Worker('./route-worker.js?v=1.2.0', { type: 'module' });
worker.addEventListener('message', ({ data }) => {
  if (data.type === 'ready') {
    state.workerReady = true; networkStats = data; updateGenerate();
    if (state.view === 'discover') renderDiscovery();
    startDefault(); planDrawingSoon(); return;
  }
  if (data.type === 'load-error') { loadError(data.message); return; }
  if (!running || data.id !== running.id) return;
  if (data.type === 'progress') { $('#generate').style.setProperty('--progress', `${Math.round(data.progress * 100)}%`); return; }
  const current = running;
  running = null; updateGenerate();
  const next = queuedPlan;
  queuedPlan = null;
  if (current.revision !== state.revision) {
    if (next?.revision === state.revision) generate(next);
    return;
  }
  if (data.type === 'error') { status(data.message); notify(data.message, true); return; }
  const { routes } = data;
  state.routes = routes; state.selected = 0;
  for (const route of routes) route.input = current.input;
  renderResult(); updatePins();
  if (current.input.mode !== 'draw') fitMap();
});
worker.addEventListener('error', () => loadError('De routeberekening kon niet worden geopend.'));

function updateGenerate() {
  const button = $('#generate');
  button.disabled = !state.workerReady || !!running;
  button.setAttribute('aria-busy', Boolean(running));
  const label = drawingMode() ? 'Bereken getekende route' : 'Bereken routes';
  button.innerHTML = running ? '<span class="spinner"></span><span>Route berekenen…</span>' : `${icon('route')}<span>${label}</span><i data-icon="forward" class="plan-arrow">${svg('forward')}</i>`;
}

function generate({ automatic = false } = {}) {
  if (!state.workerReady) return;
  clearTimeout(drawTimer);
  if (running) { queuedPlan = { revision: state.revision, automatic }; return; }
  try {
    const input = inputForRoute();
    if (!automatic) cancelPick();
    status();
    running = { id: ++state.id, revision: state.revision, input };
    $('#generate').style.setProperty('--progress', '0%');
    updateGenerate();
    worker.postMessage({ type: 'plan', id: running.id, input });
  } catch (error) { status(error.message); }
}

let defaultStarted = false;
function startDefault() {
  if (defaultStarted || !state.workerReady || !state.mapReady) return;
  defaultStarted = true;
  if (!state.revision) generate();
}

function loadError(text) {
  state.workerReady = false; running = null; updateGenerate();
  const message = window.chrome?.webview
    ? 'Kaartbestand kan niet worden geopend. Pak Noordspoor opnieuw volledig uit.'
    : 'De fietskaart kon niet worden geladen. Vernieuw de pagina om opnieuw te proberen.';
  status(message);
  $('#map-loading').textContent = message;
  $('#map-loading').hidden = false;
  console.error(text);
}

function ridingTime(route) {
  const factors = [1,0.87,0.73,0.9];
  const minutes = Math.round(route.totals.reduce((sum, length, i) => sum + length * .06 / (prefs.speed * factors[i]), 0));
  const hours = Math.floor(minutes / 60), remaining = minutes % 60;
  return hours ? `${hours}u ${String(remaining).padStart(2,'0')}` : `${Math.max(1,remaining)} min`;
}

function fitMap() {
  map.resize();
  map.fit(state.routes[state.selected], 34);
}

function updateGravelLens(route = state.routes[state.selected]) {
  const toggle = $('#gravel-lens-toggle');
  if (toggle) toggle.setAttribute('aria-pressed', prefs.layer === 'surface');
  const field = $('#gravel-lens-status');
  if (field) field.textContent = route
    ? `${km(route.totals[1])} km bekend gravel in je voorstel`
    : 'Gemarkeerde gravelpaden uit de fietskaart';
}

function syncGallery(route) {
  if (gallery.route === route) return;
  gallery.abort?.abort();
  gallery = {
    route,
    photos: route ? findRoutePhotos(route, { maxDistance: 900, limit: 6 }) : [],
    expanded: Boolean(route && gallery.expanded && route.mode !== 'draw'),
    state: 'idle',
  };
}

function photoUrl(value, image = false) {
  if (image && /^\.\/photos\/[\w.-]+$/.test(value || '')) return value;
  try {
    const url = new URL(value);
    if (url.protocol !== 'https:' || url.username || url.password) return '';
    if (image && !['upload.wikimedia.org','thumb.wikimedia.org','commons.wikimedia.org'].includes(url.hostname)) return '';
    return url.href;
  } catch { return ''; }
}

function markLocation(location, kind, zoom) {
  map.focusLocation = { lon: location.lon, lat: location.lat, kind };
  map.center(location, zoom);
}

function openRoutePhoto(photo) {
  const image = photoUrl(photo.thumb, true);
  const source = photoUrl(photo.sourceUrl);
  const license = photoUrl(photo.licenseUrl);
  showModal(photo.title, `<figure class="photo-detail">
    ${image ? `<img src="${esc(image)}" referrerpolicy="no-referrer" alt="${esc(photo.title)}">` : ''}
    <figcaption>${esc(photo.credit || 'Wikimedia Commons')}${license ? ` · <a href="${esc(license)}" target="_blank" rel="noopener noreferrer">${esc(photo.license || 'Licentie')}</a>` : ` · ${esc(photo.license || '')}`}</figcaption>
  </figure>
  <div class="dialog-actions">
    ${source ? `<a class="quiet-button" href="${esc(source)}" target="_blank" rel="noopener noreferrer">${icon('outbound')} Fotobron</a>` : ''}
    <button id="photo-on-map" class="primary" type="button">${icon('pin')} Op kaart</button>
  </div>`);
  $('#photo-on-map').addEventListener('click', () => {
    modal.close();
    markLocation(photo, 'photo', Math.min(map.mpp, 10));
  });
}

function routePhotoLabel() {
  return gallery.photos.length ? `Onderweg · ${gallery.photos.length} ${gallery.photos.length === 1 ? 'foto' : 'foto’s'}` : 'Foto’s onderweg';
}

function drawPhotoGallery() {
  const panel = $('#route-places');
  if (!panel) return;
  const button = result.querySelector('[data-photos-toggle]');
  button?.setAttribute('aria-expanded', gallery.expanded);
  const label = button?.querySelector('span');
  if (label) label.textContent = routePhotoLabel();
  panel.hidden = !gallery.expanded;
  if (!gallery.expanded) return;
  const { photos, state: phase } = gallery;
  const cards = photos.map((photo, i) => {
    const image = photoUrl(photo.thumb,true);
    const position = `${km(photo.distanceAlong)} km vanaf start`;
    const offset = photo.distanceFrom <= 90 ? 'langs de route' : `${integer(photo.distanceFrom)} m van de route`;
    return `<button type="button" class="route-photo-card" data-photo="${i}" aria-label="Foto van ${esc(photo.title)} bekijken">
      <span class="route-photo-image">
        ${image ? `<img src="${esc(image)}" loading="lazy" decoding="async" referrerpolicy="no-referrer" alt="">` : ''}
        <span class="photo-fallback" aria-hidden="true">${icon('photo')}</span>
      </span>
      <span class="route-photo-info"><strong>${esc(photo.title)}</strong><small>${position} · ${offset}</small></span>
    </button>`;
  }).join('');
  const message = phase === 'error' ? 'Wikimedia Commons is op dit moment onbereikbaar. Je kunt later opnieuw zoeken.'
    : phase === 'ready' && !photos.length ? 'Er zijn geen foto’s gevonden dicht bij deze rit.'
      : !photos.length && phase !== 'loading' ? 'Zoek openbare foto’s dicht bij de route.'
        : '';
  panel.innerHTML = `<div class="route-places-head"><div><h3 id="route-places-title">Onderweg</h3><span>Foto’s van Wikimedia Commons</span></div>
    ${phase !== 'ready' ? `<button type="button" class="quiet-button" data-more-photos ${phase === 'loading' ? 'disabled' : ''}>${phase === 'loading' ? 'Foto’s zoeken…' : photos.length ? 'Meer foto’s zoeken' : 'Zoek routefoto’s'}</button>` : ''}
    </div>${message ? `<p class="route-places-note" role="status">${esc(message)}</p>` : ''}
    <div class="route-place-grid">${cards}</div>`;
  for (const card of panel.querySelectorAll('[data-photo]')) {
    const image = card.querySelector('img');
    if (image) {
      const failed = () => { card.classList.add('photo-image-failed'); image.hidden = true; };
      image.addEventListener('error', failed, { once: true });
      if (image.complete && !image.naturalWidth) failed();
    }
    card.addEventListener('click', () => openRoutePhoto(photos[Number(card.dataset.photo)]));
  }
  panel.querySelector('[data-more-photos]')?.addEventListener('click', loadMoreRoutePhotos);
}

async function loadMoreRoutePhotos() {
  if (!gallery.route || gallery.state === 'loading') return;
  const active = gallery;
  active.abort = new AbortController();
  active.state = 'loading';
  drawPhotoGallery();
  try {
    const results = await findCommonsRoutePhotos(active.route, { signal: active.abort.signal, exclude: active.photos });
    if (gallery !== active) return;
    const unique = new Map(active.photos.map(photo => [photo.sourceUrl,photo]));
    for (const photo of results) if (!unique.has(photo.sourceUrl)) unique.set(photo.sourceUrl,photo);
    active.photos = [...unique.values()].sort((a,b) => a.distanceAlong - b.distanceAlong).slice(0,12);
    active.state = 'ready';
  } catch (error) {
    if (gallery !== active || error?.name === 'AbortError') return;
    active.state = 'error';
  } finally {
    if (gallery === active) {
      active.abort = null;
      drawPhotoGallery();
    }
  }
}

function renderResult() {
  const route = state.routes[state.selected];
  map.routes = state.routes; map.selected = state.selected; map.request();
  syncGallery(route || null);
  updateGravelLens(route);
  result.hidden = !route;
  if (!route) { result.replaceChildren(); return; }
  const parts = route.totals.map(value => value / route.length * 100);
  const id = route.savedId || route.id;
  const isSaved = state.saved.some(item => item.id === id);
  const viaCount = route.mode === 'draw' ? route.input?.draw.points.filter(point => point.type === 'via').length || 0 : route.pins.filter(pin => pin.role === 'stop').length;
  const viaText = viaCount ? ` · ${viaCount} via-punt${viaCount > 1 ? 'en' : ''}` : '';
  const sub = route.mode === 'point' ? `${profileLabels[route.profile]}${viaText}` : `${route.pins[0].name} · ${profileLabels[route.profile]}${viaText}`;
  const title = route.displayTitle || (route.mode === 'loop' ? route.name.replace(route.pins[0].name + ' · ', '') : route.name);
  const alerts = [];
  if (route.target && Math.abs(route.length / 1000 - route.target) > Math.max(3,route.target * .12)) alerts.push(`${km(Math.abs(route.length - route.target * 1000))} km ${route.length > route.target * 1000 ? 'boven' : 'onder'} je richtafstand`);
  const maxOffset = Math.max(...route.pins.map(pin => pin.offset));
  if (maxOffset > 105) alerts.push(`Een routepunt is maximaal ${integer(maxOffset)} m verschoven naar een fietspad`);
  if (route.skipped) alerts.push(`${route.skipped} schetspunt${route.skipped === 1 ? '' : 'en'} zonder aansluiting op het fietsnetwerk`);
  if (route.repeated / route.length > 0.14 && route.mode === 'loop') alerts.push('Deze route gebruikt enkele paden in beide richtingen');
  const buttons = state.routes.length > 1 ? `<div class="route-options" role="group" aria-label="Routevoorstellen">${state.routes.map((choice, i) => `<button type="button" data-route="${i}" aria-pressed="${i === state.selected}"><span class="route-dot"></span><span class="route-option-meta"><strong>${esc(choice.label)}</strong><small>${km(choice.length)} km</small></span><span class="route-option-surface">${km(choice.totals[1])} km gravel</span></button>`).join('')}</div>` : '';
  result.innerHTML = `${buttons}<div class="result-inner">
    <div class="route-title-row"><div><h2>${esc(title)}</h2><p class="route-place" title="${esc(sub)}">${esc(sub)}</p></div>
      <div class="route-actions">
        <button type="button" class="quiet-button" data-save aria-label="${isSaved ? 'Route opgeslagen' : 'Route opslaan'}">${icon(isSaved ? 'saved' : 'bookmark')}<span class="button-label optional">${isSaved ? 'Opgeslagen' : 'Opslaan'}</span></button>
        <button type="button" class="quiet-button transfer-button" data-transfer="komoot">${icon('outbound')} Naar Komoot</button>
        <button type="button" class="quiet-button transfer-button" data-transfer="strava">${icon('outbound')} Naar Strava</button>
        <button type="button" class="quiet-button" data-export>${icon('download')} GPX</button>
      </div>
    </div>
    <div class="result-data">
      <div class="metrics">
        <div class="metric"><strong>${km(route.length)} km</strong><span>Afstand</span></div>
        <div class="metric" title="Geschatte rijtijd op basis van je ingestelde tempo en de ondergrond"><strong>${ridingTime(route)}</strong><span>Rijtijd, geschat</span></div>
        <div class="metric gravel-metric"><strong>${integer(parts[1])}%</strong><span>Bekend gravel</span></div>
      </div>
      <div class="terrain-summary" aria-label="Ondergrond">
        <div class="terrain-strip" aria-hidden="true">${parts.map((p,i) => p > 0 ? `<span style="width:${p}%;background:${surfaceColors[i]}"></span>` : '').join('')}</div>
        <div class="terrain-legend">${parts.map((p,i) => `<button type="button" class="legend-item" data-surface="${i}" title="${esc(SURFACES[i])} markeren op de kaart" aria-pressed="${map.highlight === i}">${i === 3 && p === 0 ? '' : `<i style="background:${surfaceColors[i]}"></i>${terrainLabels[i]} <strong>${km(route.totals[i])} km</strong>`}</button>`).join('')}</div>
      </div>
    </div>
    <div class="route-extras">
      <button type="button" class="quiet-button" data-photos-toggle aria-controls="route-places" aria-expanded="${gallery.expanded}">${icon('photo')}<span>${routePhotoLabel()}</span>${icon('down')}</button>
    </div>
    <section class="route-places" id="route-places" aria-labelledby="route-places-title" hidden></section>
    ${alerts.length ? `<p class="route-notice">${esc(alerts.join(' · '))}</p>` : ''}
  </div>`;
  for (const button of result.querySelectorAll('[data-route]')) button.addEventListener('click', () => {
    state.selected = Number(button.dataset.route); map.highlight = null; map.focusLocation = null;
    renderResult(); updatePins(); fitMap();
    result.querySelector(`[data-route="${state.selected}"]`)?.focus({ preventScroll: true });
  });
  for (const button of result.querySelectorAll('[data-surface]')) {
    if (!button.textContent.trim()) { button.remove(); continue; }
    button.addEventListener('click', () => {
      const value = Number(button.dataset.surface);
      map.highlight = map.highlight === value ? null : value;
      for (const b of result.querySelectorAll('[data-surface]')) b.setAttribute('aria-pressed', Number(b.dataset.surface) === map.highlight);
      map.request();
    });
  }
  result.querySelector('[data-save]').addEventListener('click', () => isSaved ? setView('library') : saveRoute(route));
  result.querySelector('[data-export]').addEventListener('click', () => exportRoute(route));
  for (const button of result.querySelectorAll('[data-transfer]')) {
    button.addEventListener('click', () => openTransfer(route, button.dataset.transfer));
  }
  result.querySelector('[data-photos-toggle]').addEventListener('click', () => {
    gallery.expanded = !gallery.expanded;
    drawPhotoGallery();
    map.resize();
  });
  drawPhotoGallery();
}

function exportRoute(route) {
  if (saveGpx(prepareGpx(route)) === 'download-requested') notify('GPX-download gestart.');
}

function openTransfer(route, platform) {
  const destination = TRANSFER_TARGETS[platform];
  if (!destination) return;
  const file = prepareGpx(route);
  showModal('Naar ' + destination.name, `
    <p>Bewaar je GPX en importeer het bestand als route bij ${esc(destination.name)}.</p>
    <p>${esc(destination.steps)}</p>
    <p class="handoff-note">${esc(destination.requirement)}</p>
    <div id="handoff-status" class="handoff-status" role="status"></div>
    <div class="dialog-actions">
      <button id="handoff-download" class="quiet-button" type="button">${icon('download')} GPX opslaan</button>
      <a class="primary" href="${esc(destination.url)}" target="_blank" rel="noopener noreferrer">Open ${esc(destination.name)} ${icon('outbound')}</a>
    </div>`);
  $('#handoff-download').addEventListener('click', () => {
    const outcome = saveGpx(file);
    $('#handoff-status').textContent = outcome === 'save-dialog'
      ? 'Kies de map waarin je het GPX-bestand wilt opslaan.'
      : `Kies ${file.name} bij het importeren.`;
  });
}

window.chrome?.webview?.addEventListener('message', ({ data }) => {
  if (data?.type !== 'export-result') return;
  if (data.status === 'saved') notify('GPX-bestand opgeslagen.');
  else if (data.status === 'error') notify('Het GPX-bestand kon niet worden opgeslagen.', true);
});

function setSaved(next) {
  if (!persist('rides', next)) { notify('Opslaan lukt niet. Exporteer de route als GPX om hem te bewaren.', true); return false; }
  state.saved = next; return true;
}

function saveRoute(route) {
  const item = { id: route.id, route: clone(route), input: clone(route.input), savedAt: new Date().toISOString() };
  if (!setSaved([item, ...state.saved])) return;
  renderResult(); notify('Route toegevoegd aan Mijn routes.');
}

function loadRide(item) {
  const input = item.input;
  const restored = { ...item.route, savedId: item.id };
  if (input.mode === 'draw') {
    state.form = { ...freshForm(), mode: 'draw', profile: input.profile, quiet: input.quiet };
    const keys = new Map();
    const points = input.draw.points.map(({ key, type, soft, ...place }) => {
      const newKey = `teken-${++state.id}`;
      keys.set(key,newKey);
      return { key: newKey, type, soft, place };
    });
    state.drawing = { start: input.start, points, closed: input.draw.closed };
    restored.anchors = restored.anchors?.map(anchor => ({ ...anchor, key: keys.get(anchor.key) || anchor.key }));
    state.undo.length = 0; state.redo.length = 0; state.drawPan = false;
  } else {
    state.form = { ...input, stops: input.stops.map(place => ({ key: `stop-${++state.id}`, place })) };
  }
  state.drafts.clear(); invalidate(false); updateControls(); renderPoints();
  state.routes = [restored];
  state.selected = 0;
  setView('planner'); updateGenerate(); renderResult(); updatePins(); fitMap();
}

function renderLibrary() {
  const list = $('#saved-routes');
  if (!state.saved.length) {
    list.innerHTML = '<div class="empty-state"><p>Sla een berekende route op om hem hier terug te vinden.</p><button class="secondary" type="button">Naar de routeplanner</button></div>';
    list.querySelector('button').addEventListener('click', () => setView('planner'));
    return;
  }
  list.innerHTML = state.saved.map((item, index) => `<article class="saved-card" data-saved="${index}"><header><div><strong>${esc(item.route.name)}</strong><small>${km(item.route.length)} km · ${ridingTime(item.route)} · ${esc(profileLabels[item.route.profile] || 'Fietsroute')}</small></div><button class="icon-button muted" type="button" data-delete aria-label="Route verwijderen">${icon('trash')}</button></header><div class="saved-card-actions"><button class="secondary" type="button" data-open>${icon('route')} Open</button><button class="quiet-button" type="button" data-rename aria-label="Route hernoemen">${icon('edit')}</button><button class="quiet-button" type="button" data-gpx>${icon('download')} GPX</button></div></article>`).join('');
  for (const card of list.querySelectorAll('[data-saved]')) {
    const item = state.saved[Number(card.dataset.saved)];
    card.querySelector('[data-open]').addEventListener('click', () => loadRide(item));
    card.querySelector('[data-gpx]').addEventListener('click', () => exportRoute(item.route));
    card.querySelector('[data-rename]').addEventListener('click', () => renameRide(item));
    card.querySelector('[data-delete]').addEventListener('click', () => {
      showModal('Route verwijderen', `<p>${esc(item.route.name)} uit Mijn routes verwijderen?</p><div class="dialog-actions"><button data-close class="quiet-button" type="button">Annuleren</button><button id="confirm-delete" class="primary" type="button">Verwijderen</button></div>`);
      $('#confirm-delete').addEventListener('click', () => {
        if (setSaved(state.saved.filter(saved => saved.id !== item.id))) { modal.close(); renderLibrary(); renderResult(); }
      });
    });
  }
}

function renameRide(item) {
  showModal('Route hernoemen', `<form id="rename-ride"><label class="dialog-field">Routenaam<input id="route-name" type="text" maxlength="100" required value="${esc(item.route.name)}"></label><div class="dialog-actions"><button data-close class="quiet-button" type="button">Annuleren</button><button class="primary" type="submit">Opslaan</button></div></form>`);
  $('#route-name').select();
  $('#rename-ride').addEventListener('submit', event => {
    event.preventDefault();
    const name = $('#route-name').value.trim();
    if (!name) return;
    if (setSaved(state.saved.map(saved => saved.id === item.id ? { ...saved, route: { ...saved.route, name, displayTitle: name } } : saved))) {
      const route = state.routes.find(current => (current.savedId || current.id) === item.id);
      if (route) { route.name = name; route.displayTitle = name; }
      modal.close(); renderLibrary(); renderResult();
    }
  });
}

function presetPoint(spot) {
  const [name, lat, lon] = spot;
  const actual = map.data?.places.find(p => p[2] === name && ['town','village','hamlet'].includes(p[3]) && distance(lon,lat,p[0]/1e6,p[1]/1e6) < 3100);
  return { name, lat: actual ? actual[1] / 1e6 : lat, lon: actual ? actual[0] / 1e6 : lon };
}

function renderGravelSpots() {
  const target = $('#gravel-spots');
  if (!target) return;
  if (!state.mapReady) {
    target.innerHTML = '<p class="location-note">Gravelpaden laden…</p>';
    return;
  }
  gravelAreas ??= indexGravelAreas(map.data);
  const origin = getPoint('start') || startingPoint;
  const candidates = nearbyGravel(gravelAreas, origin);
  if (!candidates.length) {
    target.innerHTML = '<p class="location-note">Binnen 36 km zijn geen grotere groepen bekende gravelpaden gevonden.</p>';
    return;
  }
  target.innerHTML = candidates.map((spot, index) => `
    <article class="gravel-spot">
      <div class="spot-kicker">${icon('gravel')}<strong>${km(spot.gravel)} km gravel in dit gebied</strong></div>
      <div class="gravel-spot-copy"><h3>${esc(spot.name)}</h3><span>${km(spot.distanceFromStart)} km hemelsbreed vanaf je start</span></div>
      <div class="gravel-spot-actions">
        <button class="quiet-button" type="button" data-spot-map="${index}">${icon('pin')} Op kaart</button>
        <button class="secondary" type="button" data-spot-via="${index}">${icon('plus')} Als via-punt</button>
      </div>
    </article>`).join('');
  for (const button of target.querySelectorAll('[data-spot-map]')) {
    button.addEventListener('click', () => {
      const spot = candidates[Number(button.dataset.spotMap)];
      setLayer('surface');
      markLocation(spot, 'gravel', 8);
    });
  }
  for (const button of target.querySelectorAll('[data-spot-via]')) {
    button.addEventListener('click', () => {
      const spot = candidates[Number(button.dataset.spotVia)];
      setView('planner');
      addStop({ name: spot.road ? `${spot.road} · ${spot.name}` : spot.name, lon: spot.lon, lat: spot.lat }, false);
      setLayer('surface');
      markLocation(spot, 'gravel', Math.min(map.mpp, 25));
      notify('Het gravelgebied is toegevoegd als via-punt.');
    });
  }
}

function renderDiscovery() {
  renderGravelSpots();
  renderPresets();
}

function renderPresets() {
  for (const preview of previewMaps) preview.observer.disconnect();
  previewMaps = [];
  const list = $('#presets');
  list.innerHTML = presets.map((preset,i) => `<button type="button" class="preset-card" data-preset="${i}" ${state.workerReady && state.mapReady ? '' : 'disabled'}><canvas class="preset-map" aria-hidden="true"></canvas><span class="preset-info"><span><strong>${esc(preset.title)}</strong><small>${esc(preset.note)}</small></span><span class="preset-km">± ${preset.target} km</span></span></button>`).join('');
  for (const button of list.querySelectorAll('button')) {
    const preset = presets[Number(button.dataset.preset)];
    if (state.mapReady) previewMaps.push(drawPreview(button.querySelector('canvas'), map, preset.spots.map(spot => ({ ...presetPoint(spot), role: 'stop' })), ...preset.view));
    button.addEventListener('click', () => {
      state.form = { ...freshForm(), target: preset.target, stops: preset.spots.map(spot => ({ key: `stop-${++state.id}`, place: presetPoint(spot) })) };
      state.drafts.clear(); invalidate(); updateControls(); renderPoints(); setView('planner');
      generate();
    });
  }
}

function showModal(title, body) {
  $('#modal-body').innerHTML = `<header class="modal-title"><h2 id="modal-title">${esc(title)}</h2><button class="icon-button muted" type="button" data-close aria-label="Venster sluiten">${icon('close')}</button></header><div class="modal-content">${body}</div>`;
  for (const close of modal.querySelectorAll('[data-close]')) close.addEventListener('click', () => modal.close());
  if (!modal.open) modal.showModal();
}

function openAbout() {
  const date = map.data?.date && new Date(map.data.date + 'T12:00:00Z').toLocaleDateString('nl-NL', { day: 'numeric', month: 'long', year: 'numeric' });
  showModal('Regionale fietskaart', `<p><strong>Groningen en omgeving</strong></p><p>Plan in Groningen, het noorden van Drenthe en het oosten van Friesland. ${date ? `Kaartpeildatum ${esc(date)}.` : ''} ${networkStats ? `Het fietsnetwerk bevat ${integer(networkStats.links)} verbindingen.` : ''}</p>
  <p>De routeplanner gebruikt fiets- en ondergrondgegevens uit OpenStreetMap. Tijdelijke afsluitingen en de actuele staat van een pad kunnen afwijken. Volg de verkeersborden ter plaatse.</p>
  <p>Je routepunten en opgeslagen routes blijven in deze browser. ‘Meer foto’s zoeken’ vraagt Wikimedia Commons om foto’s in enkele afgeronde gebieden langs je route.</p>
  <p><a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap-bijdragers</a> · <a href="https://opendatacommons.org/licenses/odbl/1-0/" target="_blank" rel="noopener">ODbL 1.0</a></p>`);
}

function openSettings() {
  showModal('Instellingen', `<form id="settings-form"><label class="dialog-field">Tempo op verhard (km/u)<input id="riding-speed" type="number" min="10" max="42" step="1" value="${prefs.speed}" required></label>
  <label class="switch-row"><span>Vermijd los zand en erg ruwe paden</span><input id="avoid-sand" type="checkbox" ${prefs.avoidSand ? 'checked' : ''}><span class="switch" aria-hidden="true"></span></label>
  <div class="dialog-actions"><button data-close type="button" class="quiet-button">Annuleren</button><button type="submit" class="primary">Opslaan</button></div></form>`);
  $('#settings-form').addEventListener('submit', event => {
    event.preventDefault();
    const avoidSand = $('#avoid-sand').checked;
    const reroute = prefs.avoidSand !== avoidSand;
    prefs.speed = Number($('#riding-speed').value); prefs.avoidSand = avoidSand;
    persist('preferences', prefs); modal.close();
    if (reroute) invalidate();
    else { renderResult(); if (state.view === 'library') renderLibrary(); }
  });
}

function setLayer(layer) {
  prefs.layer = layer; map.layer = layer; map.highlight = null; map.request();
  persist('preferences', prefs);
  $('#layers span').textContent = layer === 'surface' ? 'Gravelkaart' : 'Fietskaart';
  for (const button of $$('[data-layer]')) button.setAttribute('aria-pressed', button.dataset.layer === layer);
  $('#layer-chooser').hidden = true; $('#layers').setAttribute('aria-expanded', 'false');
  for (const item of result.querySelectorAll('[data-surface]')) item.setAttribute('aria-pressed', false);
  updateGravelLens();
}

for (const button of $$('[data-view]')) button.addEventListener('click', () => setView(button.dataset.view));
$('#home').addEventListener('click', () => setView('planner'));
for (const button of $$('[data-mode]')) button.addEventListener('click', () => {
  if (state.form.mode === button.dataset.mode) return;
  state.form.mode = button.dataset.mode;
  state.drawPan = false; state.drafts.clear();
  cancelPick(); invalidate(); renderPoints(); updateControls(); updateGenerate();
});
for (const button of $$('[data-profile]')) button.addEventListener('click', () => {
  if (state.form.profile === button.dataset.profile) return;
  state.form.profile = button.dataset.profile; invalidate(); updateControls();
});
for (const button of $$('[data-km]')) button.addEventListener('click', () => selectTarget(Number(button.dataset.km)));
$('#target-distance').addEventListener('input', event => selectTarget(Number(event.target.value)));
$('#quiet').addEventListener('change', event => { state.form.quiet = event.target.checked; invalidate(); });
$('#gravel-lens-toggle')?.addEventListener('click', () => setLayer(prefs.layer === 'surface' ? 'bike' : 'surface'));
$('#find-gravel')?.addEventListener('click', () => {
  setLayer('surface');
  setView('discover');
});
$('#add-stop').addEventListener('click', () => addStop());
$('#suggest-via').addEventListener('click', () => {
  const section = $('#via-suggestions');
  section.hidden = !section.hidden;
  $('#suggest-via').setAttribute('aria-expanded', !section.hidden);
  if (!section.hidden) renderViaSuggestions();
});
for (const button of $$('[data-via-kind]')) button.addEventListener('click', () => {
  state.viaKind = button.dataset.viaKind;
  for (const chip of $$('[data-via-kind]')) chip.setAttribute('aria-pressed', chip === button);
  renderViaSuggestions();
});
for (const button of $$('[data-draw-tool]')) button.addEventListener('click', () => {
  state.drawTool = button.dataset.drawTool; state.drawPan = false;
  cancelPick(); closeMapPopup(); canvas.focus({ preventScroll: true });
});
$('#draw-pan').addEventListener('click', () => {
  state.drawPan = !state.drawPan; closeMapPopup(); updatePins(); updateDrawControls();
});
$('#draw-undo').addEventListener('click', () => stepDrawing(state.undo,state.redo));
$('#draw-redo').addEventListener('click', () => stepDrawing(state.redo,state.undo));
$('#draw-reverse').addEventListener('click', reverseDrawing);
$('#draw-close').addEventListener('click', () => {
  rememberDrawing(); state.drawing.closed = !state.drawing.closed;
  closeMapPopup(); invalidate();
});
$('#map-pick').addEventListener('click', () => beginPick('start'));
$('#cancel-pick').addEventListener('click', cancelPick);
$('#generate').addEventListener('click', generate);
$('#zoom-in').addEventListener('click', () => map.zoom(.67));
$('#zoom-out').addEventListener('click', () => map.zoom(1.48));
$('#fit-map').addEventListener('click', fitMap);
$('#about').addEventListener('click', openAbout);
$('#settings').addEventListener('click', openSettings);
$('#reset').addEventListener('click', () => {
  if (drawingMode()) {
    if (state.drawing.start || state.drawing.points.length) rememberDrawing();
    state.drawing = freshDrawing(); state.drawPan = false;
  } else state.form = freshForm();
  state.drafts.clear(); cancelPick(); invalidate(); renderPoints(); updateControls(); updateGenerate();
  fitMap();
});
$('#layers').addEventListener('click', () => {
  const chooser = $('#layer-chooser');
  chooser.hidden = !chooser.hidden; $('#layers').setAttribute('aria-expanded', !chooser.hidden);
});
for (const button of $$('[data-layer]')) button.addEventListener('click', () => setLayer(button.dataset.layer));
document.addEventListener('pointerdown', event => {
  if (!event.target.closest('.layers')) { $('#layer-chooser').hidden = true; $('#layers').setAttribute('aria-expanded', 'false'); }
  if (!event.target.closest('#map, .map-popup')) closeMapPopup();
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && !modal.open) {
    cancelPick(); closeMapPopup(); $('#layer-chooser').hidden = true; $('#layers').setAttribute('aria-expanded', 'false');
  }
  if (modal.open || state.view !== 'planner' || !drawingMode() || !(event.ctrlKey || event.metaKey)) return;
  if (event.target instanceof HTMLElement && event.target.closest('input,textarea,[contenteditable="true"]')) return;
  if (event.key.toLowerCase() === 'z') {
    event.preventDefault();
    if (event.shiftKey) stepDrawing(state.redo,state.undo);
    else stepDrawing(state.undo,state.redo);
  } else if (event.key.toLowerCase() === 'y') {
    event.preventDefault(); stepDrawing(state.redo,state.undo);
  }
});

setLayer(prefs.layer === 'surface' ? 'surface' : 'bike');
renderPoints(); updateControls(); updatePins();
readGzip('./data/kaart.bin').then(data => {
  if (data.v !== 1) throw Error('Onbekende kaartversie');
  map.setData(data); state.mapReady = true;
  $('#map-loading').hidden = true;
  if (state.view === 'discover') renderDiscovery();
  if (!$('#via-suggestions').hidden) renderViaSuggestions();
  startDefault();
}).catch(error => loadError(error.message));
