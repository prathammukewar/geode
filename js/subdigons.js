// Core combinatorics for subdigons (subdivisions of a convex polygon by
// non-crossing diagonals) and the hyper-Catalan numbers that count them.
//
// Conventions follow Wildberger–Rubine: a type vector m assigns to each
// index k >= 2 the number m_k of (k+1)-gon faces, so m_2 counts triangles,
// m_3 counts quadrilaterals, and so on. A subdigon of type m lives in a
// polygon with n(m) = 2 + Σ (k-1)·m_k corners.

export function factorial(n) {
  let r = 1n;
  for (let i = 2n; i <= BigInt(n); i++) r *= i;
  return r;
}

// m is a plain object {2: m2, 3: m3, ...} (missing keys = 0).
export function hyperCatalan(m) {
  let top = 0, bottom = 1, denom = 1n;
  for (const [k, c] of Object.entries(m)) {
    if (!c) continue;
    top += Number(k) * c;
    bottom += (Number(k) - 1) * c;
    denom *= factorial(c);
  }
  return factorial(top) / (factorial(bottom) * denom);
}

export function vertexCount(m) {
  let n = 2;
  for (const [k, c] of Object.entries(m)) n += (Number(k) - 1) * (c || 0);
  return n;
}

export function faceCount(m) {
  let f = 0;
  for (const c of Object.values(m)) f += c || 0;
  return f;
}

// All dissections of the convex n-gon on vertices 0..n-1.
// Each dissection is a list of faces; each face is a list of vertex indices.
// The empty dissection of the 2-gon is [] (no faces).
export function enumerateDissections(n) {
  function subsets(lo, hi) {
    // non-empty increasing subsets of {lo..hi}
    const out = [];
    const pool = [];
    for (let v = lo; v <= hi; v++) pool.push(v);
    const total = 1 << pool.length;
    for (let mask = 1; mask < total; mask++) {
      const s = [];
      for (let i = 0; i < pool.length; i++) if (mask & (1 << i)) s.push(pool[i]);
      out.push(s);
    }
    return out;
  }
  function rec(lo, hi) {
    if (hi - lo < 2) return [[]];
    const out = [];
    for (const S of subsets(lo + 1, hi - 1)) {
      const face = [lo, ...S, hi];
      let parts = [[]];
      for (let i = 0; i + 1 < face.length; i++) {
        const sub = rec(face[i], face[i + 1]);
        const next = [];
        for (const p of parts) for (const q of sub) next.push([...p, ...q]);
        parts = next;
      }
      for (const p of parts) out.push([face, ...p]);
    }
    return out;
  }
  return rec(0, n - 1);
}

export function typeOf(dissection) {
  const m = {};
  for (const face of dissection) {
    const k = face.length - 1; // (k+1)-gon contributes to m_k
    m[k] = (m[k] || 0) + 1;
  }
  return m;
}

export function typeKey(m) {
  return Object.entries(m)
    .filter(([, c]) => c)
    .sort((a, b) => a[0] - b[0])
    .map(([k, c]) => `${k}:${c}`)
    .join(',');
}

// All subdigons of a given type, by filtering the dissections of its polygon.
export function subdigonsOfType(m) {
  const key = typeKey(m);
  if (key === '') return [[]];
  return enumerateDissections(vertexCount(m)).filter(d => typeKey(typeOf(d)) === key);
}

// Central face of a subdigon: the face containing the roof edge (0, n-1).
// Theorem 5 of Rubine–Mukewar: the number of type-m subdigons whose central
// face is an (r+1)-gon is r · m_r · C_m / (E_m − 1), with E_m = 1 + Σ k·m_k.
export function centralFace(dissection, n) {
  return dissection.find(f => f.includes(0) && f.includes(n - 1)) || null;
}

export function edgeCount(m) {
  let e = 1;
  for (const [k, c] of Object.entries(m)) e += Number(k) * (c || 0);
  return e;
}

export function centralCount(m, r) {
  const mr = m[r] || 0;
  if (!mr) return 0n;
  return (BigInt(r) * BigInt(mr) * hyperCatalan(m)) / BigInt(edgeCount(m) - 1);
}

// Coefficient of t^m in S^r (Theorem 7 of Rubine–Mukewar):
//   C^(r)_m = r · (r − 2 + E_m)! / ( (r − 2 + V_m)! · m! )
// Theorem 6 reads the same number combinatorially: it counts subdigons of
// type m plus one extra (r+1)-gon whose central face is that (r+1)-gon.
export function powerCoeff(r, m) {
  let denom = 1n;
  for (const c of Object.values(m)) denom *= factorial(c || 0);
  return (BigInt(r) * factorial(r - 2 + edgeCount(m))) /
    (factorial(r - 2 + vertexCount(m)) * denom);
}

// The Geode G is what is left of S − 1 after dividing out t2 + t3 + t4 + ⋯, so
// C_m is the sum of G over the types one piece smaller. Read backwards, with a
// triangles, b quadrilaterals and c pentagons:
//   G[a,b,c] = C[a+1,b,c] − G[a+1,b−1,c] − G[a+1,b,c−1]
// Entries checked against Amdeberhan, Kauers and Zeilberger (2025).
const geodeMemo = new Map();
export function geodeEntry(a, b, c = 0) {
  const key = `${a},${b},${c}`;
  if (!geodeMemo.has(key)) {
    let g = hyperCatalan({ 2: a + 1, 3: b, 4: c });
    if (b > 0) g -= geodeEntry(a + 1, b - 1, c);
    if (c > 0) g -= geodeEntry(a + 1, b, c - 1);
    geodeMemo.set(key, g);
  }
  return geodeMemo.get(key);
}

// All type vectors over face-size indices ks (e.g. [2,3,5]) whose polygon has
// at most maxVertices vertices, in increasing vertex order.
export function typeVectors(ks, maxVertices) {
  const out = [];
  function rec(i, m, n) {
    if (i === ks.length) {
      out.push({ ...m });
      return;
    }
    const k = ks[i];
    for (let c = 0; n + (k - 1) * c <= maxVertices; c++) {
      if (c > 0) m[k] = c;
      rec(i + 1, m, n + (k - 1) * c);
      delete m[k];
    }
  }
  rec(0, {}, 2);
  out.sort((a, b) => vertexCount(a) - vertexCount(b) || faceCount(a) - faceCount(b));
  return out;
}
