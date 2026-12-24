// Turns a running game into plain text and back, so another phone can carry on with it exactly where it was.
// Lists, maps, sets and the game's own classes all survive, and something that is used in two places is still one thing afterwards.
// kinds: { Name: [Class, 'field to leave out', …] }

export function pack(root, kinds) {
  const seen = new Map(); let n = 0;
  const walk = (v) => {
    if (v === null || typeof v === 'string' || typeof v === 'boolean') return v;
    if (typeof v === 'number') return Number.isFinite(v) ? (Number.isInteger(v) ? v : Math.round(v * 1e4) / 1e4) : { $n: String(v) };
    if (typeof v !== 'object' || ArrayBuffer.isView(v)) return undefined;
    if (Array.isArray(v)) return Array.from(v, (q) => walk(q) ?? null);
    const was = seen.get(v); if (was) { was.$i ||= ++n; return { $u: was.$i }; }
    const o = {}; seen.set(v, o);
    if (v instanceof Map) o.$m = [...v].map(([a, b]) => [walk(a), walk(b) ?? null]);
    else if (v instanceof Set) o.$s = [...v].map((q) => walk(q) ?? null);
    else {
      const name = Object.keys(kinds).find((k) => kinds[k][0] === v.constructor), skip = name ? kinds[name] : []; if (name) o.$c = name; else if (v.constructor !== Object) return undefined;
      for (const k of Object.keys(v)) if (!skip.includes(k)) { const q = walk(v[k]); if (q !== undefined) o[k] = q; }
    }
    return o;
  };
  return walk(root);
}

export function unpack(data, kinds) {
  const by = new Map();
  const walk = (v) => {
    if (!v || typeof v !== 'object') return v; if (Array.isArray(v)) return v.map(walk); if ('$n' in v) return Number(v.$n); if ('$u' in v) return by.get(v.$u);
    const o = v.$m ? new Map() : v.$s ? new Set() : v.$c ? Object.create(kinds[v.$c][0].prototype) : {}; if (v.$i) by.set(v.$i, o);
    if (v.$m) for (const [a, b] of v.$m) o.set(walk(a), walk(b)); else if (v.$s) for (const q of v.$s) o.add(walk(q)); else for (const k of Object.keys(v)) if (k[0] !== '$') o[k] = walk(v[k]);
    return o;
  };
  return walk(data);
}
