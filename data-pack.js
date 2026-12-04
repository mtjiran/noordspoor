const prefix = [78,83,80,1];

export function unpackData(bytes) {
  if (!prefix.every((byte,i) => bytes[i] === byte)) throw Error('Onbekend kaartformaat.');
  let at = prefix.length;
  const kind = bytes[at++];
  function number() {
    let value = 0, place = 1;
    for (let i = 0; i < 7; i++) {
      const byte = bytes[at++];
      if (byte === undefined) break;
      value += (byte & 127) * place;
      if (byte < 128) return value;
      place *= 128;
    }
    throw Error('Kaartbestand is onvolledig.');
  }
  function delta() {
    const n = number();
    return n % 2 ? -(n + 1) / 2 : n / 2;
  }
  const metaBytes = number();
  const meta = JSON.parse(new TextDecoder().decode(bytes.subarray(at,at + metaBytes)));
  at += metaBytes;
  let x = 0, y = 0, node = 0;
  const refs = () => {
    const count = number(), values = new Array(count);
    for (let i=0; i<count; i++) { node += delta(); values[i] = node; }
    return values;
  };
  const rowsWithRefs = fields => {
    const count = number(), rows = new Array(count);
    for (let i=0; i<count; i++) {
      const header = [];
      for (let f=0; f<fields; f++) header.push(number());
      rows[i] = header.concat(refs());
    }
    return rows;
  };
  if (kind === 3) {
    const { houseNumbers, ...search } = meta;
    const count = number();
    search.addresses = new Array(count);
    for (let i=0; i<count; i++) {
      x += delta(); y += delta();
      search.addresses[i] = [x,y,number(),houseNumbers[number()],number()];
    }
    if (at !== bytes.length) throw Error('Zoekbestand bevat ongeldige data.');
    return search;
  }
  if (kind !== 1 && kind !== 2) throw Error('Onbekende kaartlaag.');
  const points = number();
  meta.coords = new Array(points * 2);
  for (let i=0; i<points; i++) {
    x += delta(); y += delta();
    meta.coords[i * 2] = x; meta.coords[i * 2 + 1] = y;
  }
  meta.roads = rowsWithRefs(kind === 1 ? 4 : 5);
  if (kind === 1) {
    const areas = number();
    meta.areas = new Array(areas);
    for (let i=0; i<areas; i++) {
      const type = number(), rings = number(), geometry = new Array(rings);
      for (let j = 0; j < rings; j++) geometry[j] = refs();
      meta.areas[i] = [type,geometry];
    }
    meta.water = rowsWithRefs(1);
  }
  if (at !== bytes.length) throw Error('Kaartbestand bevat ongeldige data.');
  return meta;
}
