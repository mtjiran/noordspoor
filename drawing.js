import { distance } from './router.js?v=1.2.0';

export function withinMap(point, bounds) {
  return point.lon >= bounds[0] && point.lat >= bounds[1] && point.lon <= bounds[2] && point.lat <= bounds[3];
}

function segmentError(point, start, end) {
  const dx = end.x - start.x, dy = end.y - start.y;
  const length = dx * dx + dy * dy;
  const t = length ? Math.min(1, Math.max(0, ((point.x - start.x) * dx + (point.y - start.y) * dy) / length)) : 0;
  return (point.x - start.x - t * dx) ** 2 + (point.y - start.y - t * dy) ** 2;
}

// Keep the corners of the line and enough intermediate points to follow long strokes.
export function sampleStroke(stroke, metersPerPixel) {
  if (stroke.length < 2) return [];
  const last = stroke.length - 1;
  const kept = new Set([0, last]);
  const sections = [[0, last]];
  const tolerance = Math.max(2.5, Math.min(7, 135 / metersPerPixel));
  while (sections.length) {
    const [from, to] = sections.pop();
    let max = tolerance ** 2, next = -1;
    for (let i = from + 1; i < to; i++) {
      const error = segmentError(stroke[i], stroke[from], stroke[to]);
      if (error > max) { max = error; next = i; }
    }
    if (next >= 0) { kept.add(next); sections.push([from, next], [next, to]); }
  }
  const interval = Math.max(85, Math.min(1050, 15 * metersPerPixel));
  const samples = [];
  const add = ({ lon, lat }) => {
    const previous = samples[samples.length - 1];
    if (previous?.lon === lon && previous.lat === lat) return;
    samples.push({ lon, lat });
  };
  add(stroke[0]);
  let gap = 0;
  for (let i = 1; i <= last; i++) {
    const a = stroke[i - 1], b = stroke[i];
    const length = distance(a.lon, a.lat, b.lon, b.lat);
    let traveled = 0;
    while (gap + length - traveled > interval) {
      traveled += interval - gap;
      const progress = traveled / length;
      add({ lon: a.lon + progress * (b.lon - a.lon), lat: a.lat + progress * (b.lat - a.lat) });
      gap = 0;
    }
    gap += length - traveled;
    if (kept.has(i)) { add(b); gap = 0; }
  }
  return samples;
}
