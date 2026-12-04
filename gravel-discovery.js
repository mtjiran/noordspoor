import { distance } from './router.js?v=1.2.0';

const scale = 1e6;
const grid = 2350;
const lonMeters = 66800;
const latMeters = 111200;
const localityTypes = new Set(['city', 'town', 'village', 'hamlet', 'suburb']);

export function indexGravelAreas(data) {
  const cells = new Map(), counted = new Set();
  for (const road of data.roads) {
    if (road[1] !== 1 || !road[2] || road.length < 6) continue;
    const nameId = road[3];
    for (let i = 5; i < road.length; i++) {
      const a = road[i - 1], b = road[i];
      const edge = Math.min(a,b) + ':' + Math.max(a,b);
      if (counted.has(edge)) continue;
      counted.add(edge);
      const lonA = data.coords[a * 2] / scale, latA = data.coords[a * 2 + 1] / scale;
      const lonB = data.coords[b * 2] / scale, latB = data.coords[b * 2 + 1] / scale;
      const meters = distance(lonA,latA,lonB,latB);
      if (meters < 1) continue;
      const lon = (lonA + lonB) / 2, lat = (latA + latB) / 2;
      const key = Math.floor(lon * lonMeters / grid) + ':' + Math.floor(lat * latMeters / grid);
      const area = cells.get(key) || { key, gravel: 0, span: 0 };
      area.gravel += meters;
      if (meters > area.span) {
        Object.assign(area, { lon, lat, span: meters, road: data.names[nameId] || '' });
      }
      cells.set(key,area);
    }
  }
  const localities = data.places.filter(place => localityTypes.has(place[3]));
  return [...cells.values()].filter(area => area.gravel >= 450).map(area => {
    let place = '', nearest = 7500;
    for (const [x,y,name] of localities) {
      const meters = distance(area.lon,area.lat,x / scale,y / scale);
      if (meters < nearest) { place = name; nearest = meters; }
    }
    return { ...area, name: place ? 'Gravel bij ' + place : area.road || 'Gravelgebied' };
  });
}

export function nearbyGravel(areas, origin, { limit = 5, maxDistance = 36000 } = {}) {
  if (!origin || !Number.isFinite(origin.lon) || !Number.isFinite(origin.lat)) return [];
  const ranked = areas.map(area => ({
    ...area,
    distanceFromStart: distance(origin.lon,origin.lat,area.lon,area.lat),
  })).filter(area => area.distanceFromStart <= maxDistance);
  const score = area => area.gravel / (3100 + area.distanceFromStart);
  ranked.sort((a,b) => score(b) - score(a) || a.distanceFromStart - b.distanceFromStart);
  const picked = [];
  for (const area of ranked) {
    if (picked.length >= limit) break;
    if (picked.some(other => other.name === area.name || distance(area.lon,area.lat,other.lon,other.lat) < 2800)) continue;
    picked.push(area);
  }
  return picked;
}
