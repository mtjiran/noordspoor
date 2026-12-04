import { surfaceColors } from './router.js';

const X = 66928, Y = 111195, SCALE = 1e6, CELL = 3500;
const defaultView = { lon: 6.563, lat: 53.195 };
const areaColors = ['#b2d2db', '#c4d6bb', '#d2e0c3', '#e4dfd3', '#e4ead8'];
const areaOrder = [4, 3, 2, 1, 0];
const village = new Set(['village','hamlet','suburb','quarter','neighbourhood']);
const priority = { city: 10, town: 9, village: 6, hamlet: 4, suburb: 5, quarter: 3, neighbourhood: 2, natuur: 4, station: 2 };

function makeIndex(entries) {
  const cells = new Map(), large = [];
  for (const entry of entries) {
    const [minX, minY, maxX, maxY] = entry.bounds;
    const lowX = Math.floor(minX / CELL), highX = Math.floor(maxX / CELL);
    const lowY = Math.floor(minY / CELL), highY = Math.floor(maxY / CELL);
    if ((highX - lowX + 1) * (highY - lowY + 1) > 24) { large.push(entry); continue; }
    for (let x = lowX; x <= highX; x++) {
      for (let y = lowY; y <= highY; y++) {
        const key = x * 20000 + y;
        if (!cells.has(key)) cells.set(key, []);
        cells.get(key).push(entry);
      }
    }
  }
  return { cells, large };
}

function query(index, bounds) {
  const [minX, minY, maxX, maxY] = bounds;
  const result = [];
  const include = entry => {
    const [a, b, c, d] = entry.bounds;
    if (a <= maxX && c >= minX && b <= maxY && d >= minY) result.push(entry);
  };
  const seen = new Set();
  for (let x = Math.floor(minX / CELL); x <= Math.floor(maxX / CELL); x++) {
    for (let y = Math.floor(minY / CELL); y <= Math.floor(maxY / CELL); y++) {
      for (const entry of index.cells.get(x * 20000 + y) || []) {
        if (seen.has(entry)) continue;
        seen.add(entry); include(entry);
      }
    }
  }
  for (const entry of index.large) include(entry);
  return result;
}

export class RideMap {
  constructor(canvas, {
    onClick = () => {}, onMove = () => {}, onScale = () => {},
    onStroke = () => {}, onAnchorMove = () => {}, onAnchorClick = () => {}, interactive = true,
  } = {}) {
    this.canvas = canvas;
    this.context = canvas.getContext('2d', { alpha: false });
    this.onClick = onClick; this.onMove = onMove; this.onScale = onScale;
    this.onStroke = onStroke; this.onAnchorMove = onAnchorMove; this.onAnchorClick = onAnchorClick;
    this.x = defaultView.lon * X; this.y = defaultView.lat * Y;
    this.mpp = 39;
    this.routes = []; this.selected = 0; this.pins = [];
    this.editor = null; this.stroke = []; this.dragPoint = null;
    this.layer = 'bike';
    this.frame = 0;
    this.resize = this.resize.bind(this);
    this.observer = new ResizeObserver(this.resize);
    this.observer.observe(canvas);
    if (interactive) this.bind();
    this.resize();
  }

  resize() {
    const rect = this.canvas.getBoundingClientRect();
    this.width = rect.width || 1; this.height = rect.height || 1;
    this.ratio = Math.min(2, window.devicePixelRatio || 1);
    this.canvas.width = Math.round(this.width * this.ratio);
    this.canvas.height = Math.round(this.height * this.ratio);
    this.request();
  }

  setData(data) {
    this.data = data;
    this.xx = new Float32Array(data.coords.length / 2);
    this.yy = new Float32Array(data.coords.length / 2);
    for (let i = 0; i < this.xx.length; i++) {
      this.xx[i] = data.coords[i * 2] * X / SCALE;
      this.yy[i] = data.coords[i * 2 + 1] * Y / SCALE;
    }
    const bounds = (parts, skip) => {
      let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity;
      for (const line of parts) {
        for (let i = skip; i < line.length; i++) {
          const x = this.xx[line[i]], y = this.yy[line[i]];
          a = Math.min(a,x); b = Math.min(b,y); c = Math.max(c,x); d = Math.max(d,y);
        }
      }
      return [a,b,c,d];
    };
    this.roadIndex = makeIndex(data.roads.map(road => ({ road, bounds: bounds([road], 4) })));
    this.areaIndex = makeIndex(data.areas.map(area => ({ area, bounds: bounds(area[1], 0) })));
    this.waterIndex = makeIndex(data.water.map(line => ({ line, bounds: bounds([line], 1) })));
    this.labels = data.places.filter(p => p[3] in priority).sort((a,b) => priority[b[3]] - priority[a[3]]);
    this.request();
  }

  request() { if (!this.frame) this.frame = requestAnimationFrame(() => { this.frame = 0; this.draw(); }); }

  adjustBounds() {
    if (!this.data) return;
    const [w,s,e,n] = this.data.bounds;
    this.x = Math.min(e * X + 12000, Math.max(w * X - 12000, this.x));
    this.y = Math.min(n * Y + 12000, Math.max(s * Y - 12000, this.y));
  }

  unproject(x, y) {
    return { lon: (this.x + (x - this.width / 2) * this.mpp) / X, lat: (this.y - (y - this.height / 2) * this.mpp) / Y };
  }

  project(lon, lat) {
    return [(lon * X - this.x) / this.mpp + this.width / 2, (this.y - lat * Y) / this.mpp + this.height / 2];
  }

  center(point, mpp = this.mpp) {
    this.x = point.lon * X; this.y = point.lat * Y;
    this.mpp = mpp;
    this.adjustBounds(); this.request(); this.onMove();
  }

  zoom(factor, x = this.width / 2, y = this.height / 2) {
    const point = this.unproject(x, y);
    this.mpp = Math.max(0.65, Math.min(165, this.mpp * factor));
    this.x = point.lon * X - (x - this.width / 2) * this.mpp;
    this.y = point.lat * Y + (y - this.height / 2) * this.mpp;
    this.adjustBounds(); this.onMove(); this.request();
  }

  fit(route, bottom = 150) {
    if (!route?.points?.length) { this.center(defaultView, 34); return; }
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (let i = 0; i < route.points.length; i += 2) {
      const x = route.points[i] / SCALE * X, y = route.points[i + 1] / SCALE * Y;
      minX = Math.min(minX,x); minY = Math.min(minY,y); maxX = Math.max(maxX,x); maxY = Math.max(maxY,y);
    }
    const top = 69, left = 51, right = 59;
    const fitWidth = Math.max(140, this.width - left - right);
    const fitHeight = Math.max(110, this.height - top - bottom);
    this.mpp = Math.max(1.7, Math.min(160, Math.max((maxX - minX) / fitWidth, (maxY - minY) / fitHeight) * 1.07));
    this.x = (minX + maxX) / 2 + (right - left) * this.mpp / 2;
    this.y = (minY + maxY) / 2 - (bottom - top) * this.mpp / 2;
    this.onMove(); this.request();
  }

  anchorAt(x, y) {
    let nearest, limit = 12;
    for (const point of this.editor?.points || []) {
      if (point.soft && point.role === 'shape') continue;
      const [px, py] = this.project(point.lon, point.lat);
      const distance = Math.hypot(x - px, y - py);
      if (distance < limit) { limit = distance; nearest = point; }
    }
    return nearest;
  }

  bind() {
    const canvas = this.canvas;
    let drag;
    const pointerPosition = event => {
      const rect = canvas.getBoundingClientRect();
      const x = event.clientX - rect.left, y = event.clientY - rect.top;
      return { x, y, ...this.unproject(x, y) };
    };
    canvas.addEventListener('pointerdown', event => {
      if (![0,1].includes(event.button) || !event.isPrimary) return;
      if (event.button === 1) event.preventDefault();
      const point = pointerPosition(event);
      const tool = !event.shiftKey && event.button === 0 ? this.editor?.tool : null;
      const anchor = tool ? this.anchorAt(point.x, point.y) : null;
      const action = tool === 'stroke' ? 'stroke' : anchor ? 'anchor' : 'pan';
      drag = { id: event.pointerId, point, cx: this.x, cy: this.y, moving: false, anchor, action, onlyPan: tool === 'pan' || event.button === 1 || event.shiftKey };
      canvas.focus({ preventScroll: true });
      canvas.setPointerCapture(event.pointerId);
    });
    canvas.addEventListener('pointermove', event => {
      const point = pointerPosition(event);
      if (drag?.id !== event.pointerId) {
        canvas.classList.toggle('anchor-hover', this.editor?.tool === 'points' && !!this.anchorAt(point.x, point.y));
        return;
      }
      const dx = point.x - drag.point.x, dy = point.y - drag.point.y;
      if (!drag.moving && Math.hypot(dx, dy) < 4) return;
      if (!drag.moving) {
        drag.moving = true;
        if (drag.action !== 'stroke') canvas.classList.add('dragging');
        if (drag.action === 'stroke') this.stroke = [drag.point];
        this.onMove();
      }
      if (drag.action === 'anchor') this.dragPoint = { ...point, key: drag.anchor.key };
      else if (drag.action === 'stroke') {
        const last = this.stroke[this.stroke.length - 1];
        if (Math.hypot(point.x - last.x, point.y - last.y) >= 5) this.stroke.push(point);
      } else {
        this.x = drag.cx - dx * this.mpp; this.y = drag.cy + dy * this.mpp;
        this.adjustBounds();
      }
      this.request();
    });
    const finish = event => {
      if (drag?.id !== event.pointerId) return;
      const completed = drag, stroke = this.stroke;
      drag = null; this.stroke = []; this.dragPoint = null;
      canvas.classList.remove('dragging');
      if (event.type === 'pointerup') {
        const point = pointerPosition(event);
        if (completed.moving && completed.action === 'stroke') this.onStroke([...stroke, point], this.mpp);
        else if (completed.moving && completed.action === 'anchor') this.onAnchorMove(completed.anchor.key, point);
        else if (!completed.moving && !completed.onlyPan) {
          if (completed.anchor) this.onAnchorClick(completed.anchor.key, point.x, point.y);
          else this.onClick(point, point.x, point.y);
        }
      }
      this.request();
    };
    canvas.addEventListener('pointerup', finish);
    canvas.addEventListener('pointercancel', finish);
    canvas.addEventListener('lostpointercapture', finish);
    canvas.addEventListener('pointerleave', () => canvas.classList.remove('anchor-hover'));
    canvas.addEventListener('wheel', event => {
      event.preventDefault();
      if (drag) return;
      this.zoom(Math.exp(Math.min(1.1, Math.max(-1.1, event.deltaY * (event.deltaMode ? 0.045 : 0.0022)))), event.offsetX, event.offsetY);
    }, { passive: false });
    canvas.addEventListener('keydown', event => {
      const moves = { ArrowLeft: [-70,0], ArrowRight: [70,0], ArrowUp: [0,70], ArrowDown: [0,-70] };
      if (event.key in moves) {
        event.preventDefault();
        const [dx,dy] = moves[event.key];
        this.x += dx * this.mpp; this.y += dy * this.mpp;
        this.adjustBounds(); this.onMove(); this.request();
      } else if (['+','=','-'].includes(event.key)) {
        event.preventDefault(); this.zoom(event.key === '-' ? 1.45 : 0.69);
      } else if ((event.key === 'Enter' || event.key === ' ') && this.editor?.tool !== 'pan') {
        event.preventDefault(); this.onClick(this.unproject(this.width / 2, this.height / 2), this.width / 2, this.height / 2);
      }
    });
  }

  draw() {
    const ctx = this.context, w = this.width, h = this.height, mpp = this.mpp;
    ctx.setTransform(this.ratio, 0, 0, this.ratio, 0, 0);
    ctx.fillStyle = '#e9ede2'; ctx.fillRect(0,0,w,h);
    if (!this.data) return;
    const left = this.x - w / 2 * mpp, top = this.y + h / 2 * mpp;
    const bounds = [left - 40 * mpp, top - (h + 40) * mpp, left + (w + 40) * mpp, top + 40 * mpp];
    const px = x => (x - left) / mpp, py = y => (top - y) / mpp;
    const line = (ids, start = 0) => {
      ctx.moveTo(px(this.xx[ids[start]]), py(this.yy[ids[start]]));
      for (let i = start + 1; i < ids.length; i++) ctx.lineTo(px(this.xx[ids[i]]), py(this.yy[ids[i]]));
    };

    const areas = [[],[],[],[],[]];
    for (const entry of query(this.areaIndex, bounds)) areas[entry.area[0]]?.push(entry);
    for (const cls of areaOrder) {
      ctx.fillStyle = areaColors[cls];
      for (const { area, bounds: b } of areas[cls]) {
        if (Math.max(b[2] - b[0], b[3] - b[1]) < mpp * (cls === 0 ? 1.2 : 3.5)) continue;
        ctx.beginPath();
        for (const ring of area[1]) { line(ring); ctx.closePath(); }
        ctx.fill('evenodd');
      }
    }

    const water = query(this.waterIndex, bounds);
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    for (const large of [0,1]) {
      if (!large && mpp > 32) continue;
      ctx.beginPath();
      for (const item of water) if (item.line[0] === large) line(item.line, 1);
      ctx.strokeStyle = large ? '#9ebfc8' : '#afcbd1';
      ctx.lineWidth = large ? Math.min(3.8, 1 + 16 / mpp) : .68;
      ctx.stroke();
    }

    const groups = { local: [], path: [], trail: [], gravel: [], cycle: [], medium: [], main: [], highway: [] };
    for (const { road } of query(this.roadIndex, bounds)) {
      const [cls, surface, bike] = road;
      if (cls === 7) groups.highway.push(road);
      else if (cls === 5) groups.main.push(road);
      else if (cls === 4) groups.medium.push(road);
      else if (surface === 1 && bike) groups.gravel.push(road);
      else if (cls === 1) groups.cycle.push(road);
      else if (cls === 2 || cls === 3 && bike) groups.trail.push(road);
      else if (cls === 3 || cls === 6) groups.path.push(road);
      else groups.local.push(road);
    }
    const stroke = (roads, color, size, dash = []) => {
      if (!roads.length) return;
      ctx.beginPath();
      for (const road of roads) line(road,4);
      ctx.setLineDash(dash); ctx.strokeStyle = color; ctx.lineWidth = size; ctx.stroke();
      ctx.setLineDash([]);
    };
    if (mpp < 18) stroke(groups.path, '#c2cbbd', Math.min(1.6, .54 + 3.5 / mpp), [2,3]);
    if (mpp < 64) stroke(groups.local, '#fcfcf6', Math.min(5.5, .61 + 8.5 / mpp));
    if (mpp < 73) stroke(groups.cycle, '#b8c5b2', Math.min(2.4, .58 + 6 / mpp));
    if (mpp < 46) stroke(groups.trail, '#a8b29a', Math.min(2.2, .60 + 6 / mpp), [2.4,3.8]);
    if (mpp < 100) {
      stroke(groups.medium, '#c6c7b5', Math.min(6.5, 1.50 + 10 / mpp));
      stroke(groups.medium, '#fffdf1', Math.min(4.5, .83 + 7 / mpp));
    }
    stroke(groups.main, '#c3c4b1', Math.min(8, 1.75 + 13.5 / mpp));
    stroke(groups.main, '#fdf9e7', Math.min(6.2, .98 + 10 / mpp));
    stroke(groups.highway, '#c5b896', Math.min(9, 2.45 + 17 / mpp));
    stroke(groups.highway, '#f5e5bb', Math.min(7, 1.65 + 12 / mpp));
    if (mpp < 56 || this.layer === 'surface') {
      const strong = this.layer === 'surface';
      stroke(groups.gravel, strong ? '#b67549' : '#b9a78a', Math.min(3.6, (strong ? 1.45 : .75) + 10 / mpp), strong ? [3.7,2.1] : [2.0,2.6]);
      if (strong) stroke(groups.trail.filter(road => road[1] === 2), '#b99850', Math.min(2.7, 1.1 + 6 / mpp), [2,2]);
    }

    this.drawLabels(ctx, px, py);
    this.drawDraft(ctx, this.editor?.points || []);
    this.drawRoutes(ctx, px, py);
    this.drawHandles(ctx);
    this.drawScale();
  }

  drawDraft(ctx, points) {
    if (points.length < 2 || (this.routes[this.selected] && !this.dragPoint)) return;
    const line = points.map(point => point.key === this.dragPoint?.key ? this.dragPoint : point);
    if (this.editor.closed) line.push(line[0]);
    this.strokeSketch(ctx, line, [4,5], '#a66f4cba', 2);
  }

  strokeSketch(ctx, points, dash, color, width) {
    if (points.length < 2) return;
    ctx.beginPath();
    ctx.moveTo(...this.project(points[0].lon, points[0].lat));
    for (const point of points.slice(1)) ctx.lineTo(...this.project(point.lon, point.lat));
    ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.setLineDash(dash);
    ctx.strokeStyle = '#fffdf1'; ctx.lineWidth = width + 2.5; ctx.stroke();
    ctx.strokeStyle = color; ctx.lineWidth = width; ctx.stroke(); ctx.setLineDash([]);
  }

  drawHandles(ctx) {
    this.strokeSketch(ctx, this.stroke, [], '#ad6039', 3);
    const route = this.routes[this.selected];
    for (const point of this.editor?.points || []) {
      if (point.key !== this.dragPoint?.key && (point.role !== 'shape' || point.soft && route)) continue;
      const moved = point.key === this.dragPoint?.key;
      const p = moved ? this.dragPoint : point;
      const [x,y] = this.project(p.lon,p.lat);
      if (x < -12 || x > this.width + 12 || y < -12 || y > this.height + 12) continue;
      ctx.beginPath(); ctx.arc(x,y,moved ? 8 : point.soft ? 2 : 5,0,Math.PI * 2);
      ctx.fillStyle = '#fffdf4'; ctx.fill();
      ctx.strokeStyle = moved ? '#b7653d' : '#2c694d'; ctx.lineWidth = moved ? 2.5 : 1.65; ctx.stroke();
    }
  }

  drawLabels(ctx, px, py) {
    const mpp = this.mpp, occupied = [];
    for (const [x0, y0, name, kind] of this.labels) {
      if (kind === 'station' || kind === 'natuur' && mpp > 40 || village.has(kind) && mpp > (kind === 'village' ? 77 : kind === 'hamlet' ? 28 : 17)) continue;
      const x = px(x0 / SCALE * X), y = py(y0 / SCALE * Y);
      if (x < 15 || x > this.width - 15 || y < 9 || y > this.height - 11) continue;
      const major = kind === 'city' || kind === 'town', natural = kind === 'natuur';
      const size = kind === 'city' ? 18 : kind === 'town' ? 13 : natural ? 10 : 11;
      ctx.font = `${natural ? 'italic ' : ''}${major ? 710 : 570} ${size}px "Segoe UI Variable", "Segoe UI", sans-serif`;
      const half = ctx.measureText(name).width / 2 + 4;
      const box = [x - half, y - size * .5 - 2, x + half, y + size * .5 + 2];
      if (occupied.some(b => b[0] < box[2] && b[2] > box[0] && b[1] < box[3] && b[3] > box[1])) continue;
      occupied.push(box);
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.strokeStyle = '#f4f6ed'; ctx.lineWidth = major ? 3.5 : 2.7;
      ctx.strokeText(name,x,y);
      ctx.fillStyle = major ? '#2b4133' : natural ? '#49694e' : '#566555';
      ctx.fillText(name,x,y);
    }
  }

  drawRoutes(ctx, px, py) {
    const route = this.routes[this.selected];
    function path(points, start = 0, end = points.length / 2 - 1) {
      ctx.beginPath();
      ctx.moveTo(px(points[start * 2] / SCALE * X), py(points[start * 2 + 1] / SCALE * Y));
      for (let i = start + 1; i <= end; i++) ctx.lineTo(px(points[i * 2] / SCALE * X), py(points[i * 2 + 1] / SCALE * Y));
    }
    if (route) {
      ctx.lineJoin = 'round'; ctx.lineCap = 'round';
      for (const choice of this.routes) {
        if (choice === route) continue;
        path(choice.points);
        ctx.strokeStyle = '#5c776777'; ctx.lineWidth = 2.0; ctx.setLineDash([4,5]); ctx.stroke();
      }
      ctx.setLineDash([]);
      path(route.points);
      ctx.strokeStyle = '#fffef0'; ctx.lineWidth = 8; ctx.stroke();
      ctx.strokeStyle = '#245e45'; ctx.lineWidth = 5; ctx.stroke();
      if (this.layer === 'surface') {
        for (const [start, end, type] of route.runs) {
          path(route.points, start, end);
          ctx.strokeStyle = surfaceColors[type]; ctx.lineWidth = 5; ctx.stroke();
        }
      }
      if (this.highlight !== null && this.highlight !== undefined) {
        ctx.globalAlpha = .65;
        path(route.points); ctx.strokeStyle = '#f2f4e3'; ctx.lineWidth = 5.2; ctx.stroke();
        ctx.globalAlpha = 1;
        for (const [start,end,type] of route.runs) {
          if (type !== this.highlight) continue;
          path(route.points,start,end); ctx.strokeStyle = surfaceColors[type]; ctx.lineWidth = 5.5; ctx.stroke();
        }
      }
      // Draw a few forward chevrons so the chosen direction is visible on a closed loop.
      let since = 0;
      const pts = route.points;
      for (let at = 2; at < pts.length; at += 2) {
        const ax = px(pts[at - 2] * X / SCALE), ay = py(pts[at - 1] * Y / SCALE);
        const bx = px(pts[at] * X / SCALE), by = py(pts[at + 1] * Y / SCALE);
        const d = Math.hypot(bx - ax, by - ay);
        since += d;
        if (since < 112 || d < 3) continue;
        since = 0;
        ctx.save(); ctx.translate((ax + bx) / 2, (ay + by) / 2); ctx.rotate(Math.atan2(by - ay, bx - ax));
        ctx.beginPath(); ctx.moveTo(-2.2,-2.0); ctx.lineTo(.9,0); ctx.lineTo(-2.2,2.0);
        ctx.strokeStyle = '#fffdf3'; ctx.lineWidth = 1.1; ctx.stroke(); ctx.restore();
      }
    }
    const pins = route ? route.pins : this.pins;
    let stop = 0;
    for (const point of pins) {
      const x = px(point.lon * X), y = py(point.lat * Y);
      const letter = point.role === 'start' ? 'A' : point.role === 'finish' ? 'B' : String(++stop);
      if (x < -24 || x > this.width + 24 || y < -24 || y > this.height + 24) continue;
      ctx.save(); ctx.translate(x,y);
      ctx.beginPath(); ctx.arc(0,0,point.role === 'stop' ? 9 : 11,0,Math.PI * 2);
      ctx.fillStyle = point.role === 'finish' ? '#a45b38' : '#235b42';
      ctx.shadowColor = '#2c483a55'; ctx.shadowBlur = 7; ctx.fill();
      ctx.shadowBlur = 0; ctx.strokeStyle = '#fffdf4'; ctx.lineWidth = 2.25; ctx.stroke();
      ctx.fillStyle = '#fffdf3'; ctx.font = '750 10px "Segoe UI", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(letter,0,.1);
      ctx.restore();
    }
  }

  drawScale() {
    const meters = this.mpp * 85;
    const unit = 10 ** Math.floor(Math.log10(meters));
    const scale = (meters / unit >= 5 ? 5 : meters / unit >= 2 ? 2 : 1) * unit;
    this.onScale(scale, scale / this.mpp);
  }
}

export function drawPreview(canvas, data, places, lat, lon, mpp) {
  const preview = new RideMap(canvas, { interactive: false });
  Object.assign(preview, { data: data.data, xx: data.xx, yy: data.yy, roadIndex: data.roadIndex, areaIndex: data.areaIndex, waterIndex: data.waterIndex, labels: data.labels, pins: places });
  preview.center({lat,lon}, mpp);
  return preview;
}
