import { unpackData } from './data-pack.js?v=1.2.0';
const METERS_PER_DEGREE = 111195;
const GRID_SIZE = 650;
const SCALE = 1e6;
const PROFILES = {
  gravel: [1.50, 0.61, 0.88, 1.49],
  mixed: [1.00, 0.83, 1.20, 1.26],
  road: [0.83, 2.45, 3.42, 1.54],
};
const GRAVEL_EXPLORATION = [2.4, 0.54, 1.30, 2.12];
const GRAVEL_CELL = 1450;

export const SURFACES = ['Verhard', 'Gravel & schelpen', 'Overig onverhard', 'Onbekend'];
export const surfaceColors = ['#316c59', '#b86b3f', '#d2a452', '#969d94'];

export async function readGzip(url) {
  const response = await fetch(url);
  if (!response.ok || !response.body) throw Error(`Kaartbestand kan niet worden geopend (${response.status}).`);
  const decompressed = response.body.pipeThrough(new DecompressionStream('gzip'));
  return unpackData(new Uint8Array(await new Response(decompressed).arrayBuffer()));
}

export function distance(lon1, lat1, lon2, lat2) {
  const x = (lon2 - lon1) * Math.cos((lat1 + lat2) * Math.PI / 360);
  return METERS_PER_DEGREE * Math.hypot(x, lat2 - lat1);
}

class MinHeap {
  constructor() { this.items = []; this.scores = []; }
  clear() { this.items.length = 0; this.scores.length = 0; }
  push(item, score) {
    const items = this.items, scores = this.scores;
    let at = items.length;
    items.push(item); scores.push(score);
    while (at > 0) {
      const parent = (at - 1) >> 1;
      if (scores[parent] <= score) break;
      items[at] = items[parent]; scores[at] = scores[parent];
      at = parent;
    }
    items[at] = item; scores[at] = score;
  }
  pop() {
    const items = this.items, scores = this.scores;
    const result = items[0], item = items.pop(), score = scores.pop();
    if (!items.length) return result;
    let at = 0;
    while (at * 2 + 1 < items.length) {
      let child = at * 2 + 1;
      if (child + 1 < items.length && scores[child + 1] < scores[child]) child++;
      if (scores[child] >= score) break;
      items[at] = items[child]; scores[at] = scores[child];
      at = child;
    }
    items[at] = item; scores[at] = score;
    return result;
  }
}

export class Graph {
  constructor(dataset) {
    if (dataset.v !== 1 || !dataset.coords?.length || !dataset.roads?.length) throw Error('Onleesbare fietskaart. Pak het volledige zip-bestand opnieuw uit.');
    const coords = dataset.coords;
    this.coords = coords;
    this.bounds = dataset.bounds;
    this.date = dataset.date;
    this.names = dataset.names;
    this.lonMeters = METERS_PER_DEGREE * Math.cos(dataset.bounds[3] * Math.PI / 180);
    const junctions = new Uint8Array(coords.length / 2);
    for (const road of dataset.roads) {
      for (let i = 5; i < road.length; i++) {
        if (junctions[road[i]] < 2) junctions[road[i]]++;
      }
    }

    const edges = [], vertices = [];
    const vertexIds = new Map();
    function vertex(point) {
      let id = vertexIds.get(point);
      if (id === undefined) { id = vertices.length; vertexIds.set(point, id); vertices.push(point); }
      return id;
    }
    for (const road of dataset.roads) {
      const [cls, surface, dir, name, rough] = road;
      let line = [road[5]], length = 0;
      const addEdge = () => {
        if (length < 0.10) return;
        const a = vertex(line[0]), b = vertex(line[line.length - 1]);
        if (a !== b) edges.push({ a, b, line, length, cls, surface, dir, name, rough });
      };
      for (let i = 6; i < road.length; i++) {
        const last = road[i - 1], point = road[i];
        const x1 = coords[last * 2], y1 = coords[last * 2 + 1], x2 = coords[point * 2], y2 = coords[point * 2 + 1];
        const d = distance(x1 / SCALE, y1 / SCALE, x2 / SCALE, y2 / SCALE);
        const pieces = Math.max(1, Math.ceil(d / 125));
        for (let piece = 1; piece <= pieces; piece++) {
          let selected = point;
          if (piece < pieces) {
            selected = coords.length / 2;
            coords.push(Math.round(x1 + (x2 - x1) * piece / pieces), Math.round(y1 + (y2 - y1) * piece / pieces));
          }
          if (selected === line[line.length - 1]) continue;
          line.push(selected);
          length += d / pieces;
          if (length >= 100 || junctions[selected] >= 2 || (piece === pieces && i === road.length - 1)) {
            addEdge();
            line = [selected]; length = 0;
          }
        }
      }
    }
    this.edges = edges;
    this.vertexPoints = vertices;
    const n = vertices.length;
    const degree = new Uint32Array(n + 1), sizes = new Uint32Array(n), parents = new Int32Array(n);
    sizes.fill(1);
    for (let i = 0; i < n; i++) parents[i] = i;
    function root(i) {
      while (i !== parents[i]) { parents[i] = parents[parents[i]]; i = parents[i]; }
      return i;
    }
    for (const { a, b, dir } of edges) {
      if (dir !== 3) degree[a + 1]++;
      if (dir !== 2) degree[b + 1]++;
      let one = root(a), two = root(b);
      if (one === two) continue;
      if (sizes[one] < sizes[two]) [one, two] = [two, one];
      parents[two] = one; sizes[one] += sizes[two];
    }
    for (let i = 1; i <= n; i++) degree[i] += degree[i - 1];
    const outgoing = new Int32Array(degree[n]), write = degree.slice();
    for (let i = 0; i < edges.length; i++) {
      const { a, b, dir } = edges[i];
      if (dir !== 3) outgoing[write[a]++] = i + 1;
      if (dir !== 2) outgoing[write[b]++] = -i - 1;
    }
    this.degree = degree; this.outgoing = outgoing;
    this.component = parents; this.componentSize = sizes;
    this.x = new Float64Array(n); this.y = new Float64Array(n);
    this.grid = new Map();
    for (let i = 0; i < n; i++) {
      parents[i] = root(i);
      const point = vertices[i];
      const x = coords[point * 2] * this.lonMeters / SCALE;
      const y = coords[point * 2 + 1] * METERS_PER_DEGREE / SCALE;
      this.x[i] = x; this.y[i] = y;
      if (sizes[parents[i]] < 3) continue;
      const key = this.cell(Math.floor(x / GRID_SIZE), Math.floor(y / GRID_SIZE));
      if (!this.grid.has(key)) this.grid.set(key, []);
      this.grid.get(key).push(i);
    }
    this.cost = new Float64Array(n);
    this.previous = new Int32Array(n);
    this.seen = new Uint32Array(n);
    this.closed = new Uint32Array(n);
    this.seq = 0;
    this.queue = new MinHeap();
  }

  cell(x, y) { return x * 20000 + y; }

  separation(a, b) { return Math.hypot(this.x[a] - this.x[b], this.y[a] - this.y[b]); }

  point(vertex) {
    const at = this.vertexPoints[vertex] * 2;
    return { lon: this.coords[at] / SCALE, lat: this.coords[at + 1] / SCALE };
  }

  snap(point, component = null, max = 620, connected = false) {
    const x = point.lon * this.lonMeters, y = point.lat * METERS_PER_DEGREE;
    const cellX = Math.floor(x / GRID_SIZE), cellY = Math.floor(y / GRID_SIZE);
    const range = Math.ceil(max / GRID_SIZE);
    let best = -1, bestScore = max ** 2, bestDistance = Infinity;
    for (let dy = -range; dy <= range; dy++) {
      for (let dx = -range; dx <= range; dx++) {
        for (const i of this.grid.get(this.cell(cellX + dx, cellY + dy)) || []) {
          const c = this.component[i];
          if (component !== null && c !== component) continue;
          if (connected && this.componentSize[c] < 15) continue;
          const d = (x - this.x[i]) ** 2 + (y - this.y[i]) ** 2;
          if (d >= bestScore) continue;
          const score = d + (this.componentSize[c] < 55 ? 140 ** 2 : 0);
          if (score >= bestScore) continue;
          best = i; bestScore = score; bestDistance = Math.sqrt(d);
        }
      }
    }
    if (best < 0) return null;
    return { id: best, ...this.point(best), offset: bestDistance };
  }

  weights(input, variant = 0) {
    const explore = variant > 0 && input.profile === 'gravel';
    const surface = explore ? GRAVEL_EXPLORATION : PROFILES[input.profile] || PROFILES.mixed;
    return Float32Array.from(this.edges, edge => {
      if (input.avoidSand && edge.rough) return Infinity;
      let w = surface[edge.surface];
      if (edge.cls === 5) w += input.quiet ? 1.15 : 0.49;
      else if (edge.cls === 4) w += input.quiet ? 0.42 : 0.15;
      else if (edge.cls === 1) w -= 0.04;
      if (edge.rough) w += 0.80;
      if (variant && !explore && edge.surface === 1) w -= 0.075 * variant;
      return w * edge.length;
    });
  }

  shortest(from, to, weights, previousLegs = null, repeatCost = 2.1, edgeBias = 0, maxCost = Infinity) {
    if (from === to) return [];
    if (this.component[from] !== this.component[to]) return null;
    const seq = ++this.seq, queue = this.queue;
    queue.clear();
    const gx = this.x[to], gy = this.y[to];
    const heuristic = node => 0.47 * Math.hypot(gx - this.x[node], gy - this.y[node]);
    this.seen[from] = seq; this.cost[from] = 0;
    queue.push(from, heuristic(from));
    while (queue.items.length) {
      const node = queue.pop();
      if (this.closed[node] === seq) continue;
      if (node === to) {
        const route = [];
        let current = to;
        while (current !== from) {
          const link = this.previous[current];
          route.push(link);
          const edge = this.edges[Math.abs(link) - 1];
          current = link > 0 ? edge.a : edge.b;
        }
        return route.reverse();
      }
      this.closed[node] = seq;
      const currentCost = this.cost[node];
      for (let at = this.degree[node]; at < this.degree[node + 1]; at++) {
        const link = this.outgoing[at], id = Math.abs(link) - 1;
        const edge = this.edges[id], next = link > 0 ? edge.b : edge.a;
        if (this.closed[next] === seq || weights[id] === Infinity) continue;
        let cost = currentCost + weights[id];
        if (previousLegs?.has(id)) cost += edge.length * repeatCost;
        if (edgeBias) cost += edge.length * (((id * 17 + edgeBias * 697) % 79) / 79) * 0.19;
        if (this.seen[next] === seq && this.cost[next] <= cost) continue;
        const score = cost + heuristic(next);
        if (score > maxCost) continue;
        this.seen[next] = seq; this.cost[next] = cost; this.previous[next] = link;
        queue.push(next, score);
      }
    }
    return null;
  }

  connect(points, weights, { avoid = null, bias = 0, repeat = 2.1, hints = null } = {}) {
    const used = new Set(avoid || []), links = [];
    const visits = [{ at: 0, index: 0, linkCount: 0 }];
    for (let i = 1; i < points.length; i++) {
      let previous = visits[visits.length - 1], leg;
      while (true) {
        const from = points[previous.at], to = points[i];
        // A sample from a freehand stroke can land on the wrong side of an obstacle.
        // Cap the search around optional samples so they cannot force a major detour.
        const budget = hints?.[i] || hints?.[previous.at] ? 560 + 4.6 * this.separation(from, to) : Infinity;
        leg = this.shortest(from, to, weights, used, repeat, bias, budget);
        if (leg || hints?.[i]) break;
        if (!hints?.[previous.at]) return null;
        // Drop the last optional sample if it strands the route before a required point.
        visits.pop();
        previous = visits[visits.length - 1];
        links.length = previous.linkCount;
        used.clear();
        for (const id of avoid || []) used.add(id);
        for (const link of links) used.add(Math.abs(link) - 1);
      }
      if (!leg) continue;
      let index = previous.index;
      for (const link of leg) {
        const id = Math.abs(link) - 1;
        links.push(link);
        used.add(id);
        index += this.edges[id].line.length - 1;
      }
      visits.push({ at: i, index, linkCount: links.length });
    }
    if (!links.length) return null;
    const totals = [0, 0, 0, 0], seen = new Set();
    let length = 0, repeated = 0;
    for (const link of links) {
      const id = Math.abs(link) - 1, edge = this.edges[id];
      totals[edge.surface] += edge.length;
      length += edge.length;
      if (seen.has(id)) repeated += edge.length;
      seen.add(id);
    }
    return { links, length, repeated, totals, seen, visits };
  }

  compare(a, b) {
    let shared = 0;
    for (const id of a.seen) if (b.seen.has(id)) shared += this.edges[id].length;
    return shared / Math.max(1, Math.min(a.length - a.repeated, b.length - b.repeated));
  }

  materialize(candidate, pins, input, rank) {
    const points = [], runs = [];
    for (const link of candidate.links) {
      const edge = this.edges[Math.abs(link) - 1];
      const line = edge.line;
      const start = Math.max(0, points.length / 2 - 1);
      for (let k = points.length ? 1 : 0; k < line.length; k++) {
        const offset = line[link > 0 ? k : line.length - k - 1] * 2;
        points.push(this.coords[offset], this.coords[offset + 1]);
      }
      const end = points.length / 2 - 1, prev = runs[runs.length - 1];
      if (prev?.[2] === edge.surface) { prev[1] = end; prev[3] += edge.length; }
      else runs.push([start, end, edge.surface, edge.length]);
    }
    const name = input.mode === 'point' ? `${pins[0].name} – ${pins[pins.length - 1].name}` : `${pins[0].name} · ${candidate.title || 'Rondrit'}`;
    return {
      id: `${Date.now().toString(36)}-${rank}-${candidate.links.length}`,
      name, points, runs, pins,
      length: candidate.length, repeated: candidate.repeated,
      totals: candidate.totals, profile: input.profile, mode: input.mode,
      target: input.mode === 'loop' ? input.target : null,
      label: candidate.label || (rank === 0 ? 'Beste match' : candidate.title || 'Alternatief'),
      date: this.date,
    };
  }
}

const compass = ['oosten', 'noordoosten', 'noorden', 'noordwesten', 'westen', 'zuidwesten', 'zuiden', 'zuidoosten'];

function estimate(candidate, input) {
  const [paved, gravel, other, unknown] = candidate.totals.map(value => value / candidate.length);
  const straight = input.mode === 'point';
  const deviation = straight ? 0.0 : Math.abs(candidate.length - input.target * 1000) / (input.target * 1000);
  const terrain = input.profile === 'gravel' ? paved * 0.5 - gravel * 1.27 - other * 0.30
    : input.profile === 'road' ? gravel * 1.45 + other * 2.0 : other * 0.20 - gravel * 0.32;
  return deviation * 4.2 + candidate.repeated / candidate.length * 4.8 + terrain + unknown * 0.32;
}

function gravelZones(graph, start, avoidSand) {
  const component = graph.component[start];
  const cells = new Map(), connection = new Float32Array(graph.x.length);
  for (const edge of graph.edges) {
    const { a, b, length } = edge;
    if (edge.surface !== 1 || (avoidSand && edge.rough) || graph.component[a] !== component) continue;
    const x = Math.floor((graph.x[a] + graph.x[b]) / (2 * GRAVEL_CELL));
    const y = Math.floor((graph.y[a] + graph.y[b]) / (2 * GRAVEL_CELL));
    const key = graph.cell(x,y);
    if (!cells.has(key)) cells.set(key, { key, x, y, length: 0, nodes: new Set() });
    const cell = cells.get(key);
    cell.length += length;
    cell.nodes.add(a); cell.nodes.add(b);
    connection[a] += length; connection[b] += length;
  }
  const zones = [];
  for (const cell of cells.values()) {
    if (cell.length < 200) continue;
    const { x, y, nodes, key } = cell;
    let node = -1, best = Infinity, concentration = cell.length;
    const centerX = (x + 0.5) * GRAVEL_CELL, centerY = (y + 0.5) * GRAVEL_CELL;
    for (const id of nodes) {
      const score = Math.hypot(graph.x[id] - centerX, graph.y[id] - centerY) - connection[id];
      if (score < best) { node = id; best = score; }
    }
    for (let dx = -1; dx <= 1; dx++) {
      for (let dy = -1; dy <= 1; dy++) {
        if (dx || dy) concentration += 0.32 * (cells.get(graph.cell(x + dx,y + dy))?.length || 0);
      }
    }
    zones.push({ key, node, concentration });
  }
  return zones;
}

function gravelLoopPairs(graph, zones, start, target) {
  const close = zones.map(zone => ({ ...zone, span: graph.separation(start, zone.node) }))
    .filter(zone => zone.span >= Math.min(1700, target * 0.12) && zone.span <= target * 0.48);
  const pairs = [];
  for (let i = 0; i < close.length; i++) {
    const left = close[i];
    for (let j = i + 1; j < close.length; j++) {
      const right = close[j], separation = graph.separation(left.node, right.node);
      if (separation < target * 0.07) continue;
      const estimate = (left.span + right.span + separation) * 1.30;
      const error = Math.abs(estimate - target);
      if (error <= target * 0.18) {
        pairs.push({ left, right, score: 0.67 * error - left.concentration - right.concentration });
      }
    }
  }
  pairs.sort((a,b) => a.score - b.score);
  const used = new Map(), selected = [];
  const limit = target < 95000 ? 24 : 14;
  for (const { left, right } of pairs) {
    const l = used.get(left.key) || 0, r = used.get(right.key) || 0;
    if (l >= 3 || r >= 3) continue;
    selected.push([start, left.node, right.node, start]);
    used.set(left.key, l + 1); used.set(right.key, r + 1);
    if (selected.length >= limit) break;
  }
  return selected;
}

function gravelDetours(graph, zones, required, length, target, followSketch = false) {
  const options = [];
  const fixed = new Set(required);
  const allowance = Math.max(1000, (target - length) + target * 0.12);
  for (let at = 1; at < required.length; at++) {
    const from = required[at - 1], to = required[at], direct = graph.separation(from,to);
    if (followSketch && direct < 1700) continue;
    for (const { node, concentration } of zones) {
      if (fixed.has(node)) continue;
      const approach = graph.separation(from,node), departure = graph.separation(node,to);
      const extra = (approach + departure - direct) * 1.25;
      if (extra > allowance || Math.min(approach, departure) < 280) continue;
      if (followSketch && extra > Math.min(1400, direct * 0.26)) continue;
      const score = 0.64 * Math.abs(length + extra - target) - concentration;
      options.push({ at, node, score });
    }
  }
  options.sort((a,b) => a.score - b.score);
  const selected = [], used = new Set();
  for (const { at, node } of options) {
    if (used.has(node)) continue;
    selected.push({ at, points: [...required.slice(0,at), node, ...required.slice(at)] });
    used.add(node);
    if (selected.length >= 7) break;
  }
  return selected;
}

function upgradesGravel(candidate, base, extraDistance) {
  return candidate.length <= base.length + extraDistance &&
    candidate.totals[1] >= base.totals[1] + Math.max(500, base.length * 0.017) &&
    candidate.totals[1] / candidate.length >= base.totals[1] / base.length + 0.018 &&
    candidate.repeated <= base.repeated + Math.max(350, candidate.length * 0.035);
}

function chooseRoutes(graph, candidates, input) {
  candidates.sort((a,b) => a.score - b.score);
  const best = candidates[0], selected = [best];
  const loopTarget = input.mode === 'loop' ? input.target * 1000 : null;
  if (input.profile === 'gravel') {
    const target = loopTarget || best.length;
    const gain = candidates.slice(1).filter(candidate =>
      (input.mode !== 'loop' || Math.abs(candidate.length - target) <= Math.max(Math.abs(best.length - target), target * 0.14)) &&
      upgradesGravel(candidate, best, Math.max(850, target * (input.mode === 'loop' ? 0.14 : 0.25))) &&
      graph.compare(candidate,best) < 0.94);
    if (gain.length) {
      gain.sort((a,b) => b.totals[1] - a.totals[1] || a.score - b.score);
      gain[0].label = 'Meer gravel';
      selected.push(gain[0]);
    }
  }
  for (const candidate of candidates.slice(1)) {
    if (selected.includes(candidate) || candidate.length > best.length * (input.mode === 'point' ? 1.65 : 1.85)) continue;
    if (loopTarget && input.profile === 'gravel' &&
        Math.abs(candidate.length - loopTarget) > Math.max(loopTarget * 0.20, Math.abs(best.length - loopTarget) + loopTarget * 0.08)) continue;
    if (selected.every(chosen => graph.compare(candidate, chosen) < (input.mode === 'point' ? 0.91 : 0.75))) selected.push(candidate);
    if (selected.length >= 3) break;
  }
  return selected;
}

function planDrawing(graph, input, progress) {
  const requested = input.draw?.points || [];
  if (!input.start || !requested.length) throw Error('Kies een startpunt en teken minstens één volgend punt.');
  const within = point => Number.isFinite(point.lon) && Number.isFinite(point.lat) &&
    point.lon >= graph.bounds[0] && point.lon <= graph.bounds[2] && point.lat >= graph.bounds[1] && point.lat <= graph.bounds[3];
  if (!within(input.start)) throw Error('Het startpunt ligt buiten de offline kaart.');
  const first = graph.snap(input.start, null, 620, true);
  if (!first) throw Error('Er ligt geen aangesloten fietspad bij het startpunt. Verplaats het startpunt dichter naar een weg.');
  const component = graph.component[first.id];
  const weights = graph.weights(input);
  const snapped = [{ ...first, key: 'start', name: input.start.name, role: 'start' }];
  for (let i = 0; i < requested.length; i++) {
    const point = requested[i];
    const final = i === requested.length - 1;
    const soft = !!point.soft && point.type !== 'via' && !final;
    const snap = within(point) ? graph.snap(point, component, soft ? 380 : 620) : null;
    if (!snap) {
      if (soft) continue;
      throw Error(`Geen aangesloten fietspad gevonden bij ${point.name || 'dit tekenpunt'}. Verplaats dit punt op de kaart.`);
    }
    const role = final && !input.draw.closed ? 'finish' : point.type === 'via' ? 'stop' : null;
    snapped.push({ ...snap, key: point.key, name: point.name, role, soft });
  }
  if (snapped.every(point => point.id === first.id)) throw Error('De tekenpunten komen op hetzelfde punt van het fietspad uit. Teken een punt verderop.');
  const ids = snapped.map(point => point.id);
  if (input.draw.closed) ids.push(first.id);
  progress(0.35);
  const options = { repeat: 0.14, hints: snapped.map(point => point.soft) };
  const candidate = graph.connect(ids, weights, options);
  if (!candidate) throw Error('De tekenpunten zijn niet allemaal met elkaar verbonden. Verplaats een punt of pas je routevoorkeuren aan.');
  const selected = [candidate];
  if (input.profile === 'gravel') {
    const surfaceWeights = graph.weights(input, 1);
    const extraDistance = Math.max(650, candidate.length * 0.23);
    const choices = [];
    const add = (points, insertedAt = null) => {
      const option = graph.connect(points, surfaceWeights, insertedAt === null ? options : { repeat: 0.75 });
      if (!option || !upgradesGravel(option,candidate,extraDistance)) return;
      if (insertedAt !== null) {
        option.visits = option.visits.filter(visit => visit.at !== insertedAt)
          .map(visit => ({ ...visit, at: visit.at >= insertedAt ? visit.at - 1 : visit.at }));
      }
      if (option.visits.length === candidate.visits.length && option.visits.every(({ at }, i) => at === candidate.visits[i].at)) choices.push(option);
    };
    add(ids);
    // Clicked legs can explore nearby gravel while a freehand sketch keeps its sampled line.
    if (!requested.some(point => point.soft) && ids.some((id,i) => i > 0 && graph.separation(ids[i - 1], id) >= 1700)) {
      const zones = gravelZones(graph, first.id, input.avoidSand);
      for (const { at, points } of gravelDetours(graph,zones,ids,candidate.length,candidate.length,true).slice(0,4)) add(points,at);
    }
    if (choices.length) {
      choices.sort((a,b) => b.totals[1] - a.totals[1] || a.length - b.length);
      choices[0].label = 'Meer gravel';
      selected.push(choices[0]);
    }
  }
  const routes = selected.map((choice, rank) => {
    const visits = choice.visits.filter(visit => visit.at < snapped.length);
    const pins = [], anchors = [];
    for (const { at, index } of visits) {
      const { lon, lat, offset, key, name, role } = snapped[at];
      anchors.push({ key, lon, lat, offset: Math.round(offset), index });
      if (role) pins.push({ name, lon, lat, offset: Math.round(offset), role });
    }
    choice.title = input.draw.closed ? 'Getekende rondrit' : 'Getekende route';
    const route = graph.materialize(choice, pins, input, rank);
    route.displayTitle = choice.title;
    route.anchors = anchors;
    route.closed = !!input.draw.closed;
    route.skipped = requested.length + 1 - visits.length;
    return route;
  });
  progress(1);
  return routes;
}

export function plan(graph, input, progress = () => {}) {
  if (!['loop','point','draw'].includes(input.mode) || !PROFILES[input.profile]) throw Error('Kies een geldige route en ondergrond.');
  if (input.mode === 'draw') return planDrawing(graph, input, progress);
  if (!input.start || input.mode === 'point' && !input.finish) throw Error('Kies eerst je start en aankomst.');
  if (input.mode === 'loop' && !(input.target >= 12 && input.target <= 150)) throw Error('Kies een richtafstand tussen 12 en 150 km.');
  const requested = [input.start, ...input.stops, ...(input.mode === 'point' ? [input.finish] : [])];
  for (const point of requested) {
    if (!Number.isFinite(point.lon) || !Number.isFinite(point.lat) || point.lon < graph.bounds[0] || point.lon > graph.bounds[2] || point.lat < graph.bounds[1] || point.lat > graph.bounds[3]) {
      throw Error(`${point.name} ligt buiten de offline kaart.`);
    }
  }
  const start = graph.snap(input.start, null, 620, true);
  if (!start) throw Error(`Rond ${input.start.name} is geen aangesloten fietsweg gevonden. Kies een startpunt dichter bij een pad.`);
  const component = graph.component[start.id];
  const snapped = [start];
  for (const point of requested.slice(1)) {
    const snap = graph.snap(point, component, 620);
    if (!snap) throw Error(`${point.name} ligt te ver van een fietsweg die vanaf je start bereikbaar is.`);
    if (snap.id === snapped[snapped.length - 1].id) throw Error(`${point.name} valt samen met het vorige punt. Kies een locatie iets verderop.`);
    snapped.push(snap);
  }
  const pins = snapped.map((point, i) => ({
    lat: point.lat, lon: point.lon, offset: Math.round(point.offset), name: requested[i].name,
    role: i === 0 ? 'start' : i === snapped.length - 1 && input.mode === 'point' ? 'finish' : 'stop',
  }));
  const ids = snapped.map(point => point.id);
  const weights = graph.weights(input);
  const gravel = input.profile === 'gravel';
  const candidates = [];
  const add = (points, title, opts, customWeights = weights) => {
    const candidate = graph.connect(points, customWeights, opts);
    if (candidate && candidate.length >= (input.mode === 'loop' ? 3500 : 80)) {
      candidate.title = title;
      candidate.score = estimate(candidate, input);
      candidates.push(candidate);
    }
    return candidate;
  };
  progress(0.15);
  if (input.mode === 'point') {
    const base = add(ids, 'Directe fietsroute');
    if (!base) throw Error('Er is met deze instellingen geen doorlopende route tussen de gekozen punten.');
    const surfaceWeights = input.profile === 'road' ? weights : graph.weights(input, 1);
    add(ids, 'Alternatief via andere paden', { avoid: base.seen, repeat: 0.35, bias: 1 });
    add(ids, 'Andere fietsverbinding', { avoid: base.seen, repeat: 0.58, bias: 2 }, surfaceWeights);
    if (gravel) {
      add(ids, 'Via gravelpaden', {}, surfaceWeights);
      const zones = gravelZones(graph, start.id, input.avoidSand);
      const detours = gravelDetours(graph, zones, ids, base.length, base.length);
      for (const [i, { points }] of detours.entries()) {
        add(points, 'Via gravelpaden', { repeat: 1.4 }, surfaceWeights);
        progress(0.3 + i / detours.length * 0.65);
      }
    }
    for (const candidate of candidates) candidate.score += Math.max(0, candidate.length / base.length - 1) * 0.94;
  } else {
    const closedIds = [...ids, start.id];
    const base = ids.length > 1 ? add(closedIds, 'Via je tussenstops') : null;
    if (ids.length > 1 && !base) throw Error('De gekozen tussenstops vormen met deze instellingen geen doorlopende rondrit.');
    const target = input.target * 1000;
    const anchorAt = (center, m, angle) => graph.snap({
      lon: center.lon + m * Math.cos(angle) / graph.lonMeters,
      lat: center.lat + m * Math.sin(angle) / METERS_PER_DEGREE,
    }, component, Math.min(2900, Math.max(900, m * 0.26)));
    const existing = new Set(ids);
    const addAnchors = (r, angle, step) => {
      const one = anchorAt(start, r, angle - 0.76);
      const two = anchorAt(start, r * 0.92, angle + 0.69);
      if (!one || !two || one.id === two.id || existing.has(one.id) || existing.has(two.id)) return;
      const title = `Lus naar het ${compass[(step + 8) % 8]}`;
      add([start.id, one.id, two.id, start.id], title, { bias: step % 3 });
    };
    if (!base) {
      const radius = target / 4.25;
      for (let i = 0; i < 8; i++) {
        const angle = i * Math.PI / 4;
        addAnchors(radius, angle, i);
        progress(0.18 + i * 0.072);
      }
      const initial = [...candidates].sort((a, b) => a.score - b.score).slice(0, 3);
      for (const candidate of initial) {
        const sector = compass.findIndex(value => candidate.title.endsWith(` ${value}`));
        const factor = Math.min(1.38, Math.max(0.64, target / candidate.length));
        if (sector >= 0 && Math.abs(1 - factor) > 0.035) addAnchors(radius * factor, sector * Math.PI / 4 + 0.13, sector);
      }
      if (candidates.length < 3) {
        for (let i = 0; i < 8; i++) addAnchors(radius * 0.64, i * Math.PI / 4 + 0.19, i);
      }
    } else {
      const gap = Math.max(0, target - base.length);
      const leg = snapped.length - 1;
      const anchorCenter = snapped[leg];
      const forward = Math.atan2((anchorCenter.lat - start.lat) * METERS_PER_DEGREE, (anchorCenter.lon - start.lon) * graph.lonMeters);
      const radius = Math.max(1400, Math.min(target * 0.48, gap / 1.75 + target * 0.08));
      for (let i = 0; i < 8; i++) {
        const angle = forward + (i % 2 ? -1 : 1) * (0.50 + Math.floor(i / 2) * 0.64);
        const anchor = anchorAt(anchorCenter, radius * (i > 3 ? 0.72 : 1), angle);
        if (anchor && !existing.has(anchor.id)) add([...ids, anchor.id, start.id], 'Ruimere lus via je tussenstops', { bias: 1 + i % 2 });
        progress(0.18 + i * 0.075);
      }
      add(closedIds, 'Andere terugweg', { bias: 1, repeat: 3.5 }, graph.weights(input, input.profile === 'road' ? 0 : 1));
    }
    if (gravel) {
      const zones = gravelZones(graph, start.id, input.avoidSand);
      const surfaceWeights = graph.weights(input, 1);
      const options = base ? gravelDetours(graph, zones, closedIds, base.length, target).map(option => option.points)
        : gravelLoopPairs(graph, zones, start.id, target);
      for (const [i, points] of options.entries()) {
        add(points, 'Rondrit langs gravelpaden', { repeat: 2.8 }, surfaceWeights);
        progress(0.78 + i / options.length * 0.20);
      }
    }
  }
  if (!candidates.length) throw Error('Geen passende rondrit gevonden. Probeer een andere start, afstand of ondergrondvoorkeur.');
  progress(1);
  return chooseRoutes(graph, candidates, input).map((route, rank) => graph.materialize(route, pins, input, rank));
}

const xml = value => String(value).replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g, '').replace(/[&<>"']/g, symbol => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' })[symbol]);

export function makeGpx(route) {
  const name = xml(route.name);
  const description = xml(`${(route.length / 1000).toFixed(1)} km, gepland met Noordspoor. Kaartgegevens © OpenStreetMap-bijdragers (ODbL).`);
  const waypoints = route.pins.map(pin => `  <wpt lat="${pin.lat.toFixed(6)}" lon="${pin.lon.toFixed(6)}"><name>${xml(pin.name)}</name></wpt>`).join('\n');
  const points = [];
  for (let i = 0; i < route.points.length; i += 2) points.push(`      <trkpt lat="${(route.points[i + 1] / SCALE).toFixed(6)}" lon="${(route.points[i] / SCALE).toFixed(6)}"/>`);
  return `<?xml version="1.0" encoding="UTF-8"?>\n<gpx version="1.1" creator="Noordspoor" xmlns="http://www.topografix.com/GPX/1/1">\n  <metadata><name>${name}</name><desc>${description}</desc><link href="https://www.openstreetmap.org/copyright"><text>OpenStreetMap</text></link></metadata>\n${waypoints}\n  <trk><name>${name}</name><trkseg>\n${points.join('\n')}\n  </trkseg></trk>\n</gpx>\n`;
}
