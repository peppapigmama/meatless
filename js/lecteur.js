// Lecteur de texte : un modèle trouve les lignes, un autre les lit. Chaque ligne est redressée en suivant sa courbe.
const toile = (w, h) => new OffscreenCanvas(Math.max(1, Math.round(w)), Math.max(1, Math.round(h)));
const ctx = (t) => t.getContext('2d', { willReadFrequently: true });
const mediane = (a) => { const b = Float64Array.from(a).sort(); return b[b.length >> 1]; };

export async function creerLecteur(ort, { det, rec, dico, reglages = {} }) {
  const o = { cote: 1280, seuil: 0.3, sur: 0.5, haut: 2.3, lot: 6, conf: 0.5, espace: 0.15, ...reglages };
  const opt = { executionProviders: ['wasm'], graphOptimizationLevel: 'all' };
  const sd = await ort.InferenceSession.create(det, opt), sr = await ort.InferenceSession.create(rec, opt);
  const lettres = dico.replace(/\r/g, '').split('\n'); if (lettres.at(-1) === '') lettres.pop();
  if (lettres[0] !== '') lettres.unshift('');

  async function trouver(src) {
    const e = o.cote / Math.max(src.width, src.height);
    const w = Math.max(32, Math.round(src.width * e / 32) * 32), h = Math.max(32, Math.round(src.height * e / 32) * 32);
    const t = toile(w, h), x = ctx(t); x.imageSmoothingQuality = 'high'; x.drawImage(src, 0, 0, w, h);
    const d = x.getImageData(0, 0, w, h).data, n = w * h, T = new Float32Array(3 * n);
    for (let i = 0; i < n; i++) { T[i] = (d[i*4+2]/255-.485)/.229; T[n+i] = (d[i*4+1]/255-.456)/.224; T[2*n+i] = (d[i*4]/255-.406)/.225; }
    const r = await sd.run({ [sd.inputNames[0]]: new ort.Tensor('float32', T, [1, 3, h, w]) });
    const p = r[sd.outputNames[0]].data;
    return { lignes: composantes(p, w, h), ex: src.width / w, ey: src.height / h };
  }

  function composantes(p, w, h) {
    const vu = new Uint8Array(w * h), pile = new Int32Array(w * h), out = [];
    for (let s = 0; s < p.length; s++) {
      if (vu[s] || p[s] <= o.seuil) continue;
      let n = 0, k = 1, som = 0; pile[0] = s; vu[s] = 1;
      while (n < k) { const i = pile[n++], c = i % w; som += p[i];
        for (const j of [c ? i-1 : -1, c < w-1 ? i+1 : -1, i-w, i+w, c ? i-w-1 : -1, c < w-1 ? i-w+1 : -1, c ? i+w-1 : -1, c < w-1 ? i+w+1 : -1])
          if (j >= 0 && j < p.length && !vu[j] && p[j] > o.seuil) { vu[j] = 1; pile[k++] = j; } }
      if (k < 12 || som / k < o.sur) continue;
      const l = suivre(pile.subarray(0, k), w); if (l) out.push(l);
    }
    return out;
  }

  // ligne -> axe, courbe du milieu (degré 2) et épaisseur
  function suivre(pts, w) {
    const n = pts.length; let mx = 0, my = 0; for (const i of pts) { mx += i % w; my += (i / w) | 0; } mx /= n; my /= n;
    let a = 0, b = 0, c = 0; for (const i of pts) { const x = i % w - mx, y = ((i / w) | 0) - my; a += x*x; b += x*y; c += y*y; }
    let an = Math.atan2(2 * b, a - c) / 2; if (an > Math.PI/2 - .3) an -= Math.PI;
    const ratio = Math.sqrt((a + c + Math.hypot(a - c, 2*b)) / Math.max(1, a + c - Math.hypot(a - c, 2*b)));
    if (ratio < 1.6) an = 0;
    const co = Math.cos(an), si = Math.sin(an); let u0 = 1e9, u1 = -1e9;
    const U = new Float32Array(n), Vv = new Float32Array(n);
    pts.forEach((i, k) => { const x = i % w - mx, y = ((i / w) | 0) - my; U[k] = x*co + y*si; Vv[k] = -x*si + y*co; if (U[k] < u0) u0 = U[k]; if (U[k] > u1) u1 = U[k]; });
    const lg = u1 - u0 + 1, nb = Math.max(1, Math.round(lg / 4)), N = new Float64Array(nb), S = new Float64Array(nb), mn = new Float64Array(nb).fill(1e9), mxv = new Float64Array(nb).fill(-1e9);
    for (let k = 0; k < n; k++) { const q = Math.min(nb-1, ((U[k]-u0) / lg * nb) | 0); N[q]++; S[q] += Vv[k]; if (Vv[k] < mn[q]) mn[q] = Vv[k]; if (Vv[k] > mxv[q]) mxv[q] = Vv[k]; }
    const ep = []; for (let q = 0; q < nb; q++) if (N[q]) ep.push(mxv[q] - mn[q] + 1);
    const e = mediane(ep); if (e < 2) return null;
    // moindres carrés pondérés, v = c0 + c1 t + c2 t²  (t dans -1..1)
    const M = [[0,0,0,0],[0,0,0,0],[0,0,0,0]];
    for (let q = 0; q < nb; q++) { if (!N[q]) continue; const t = nb > 1 ? 2*q/(nb-1)-1 : 0, v = (mn[q]+mxv[q])/2, f = [1,t,t*t], po = Math.min(1, (mxv[q]-mn[q]+1)/e); for (let i=0;i<3;i++) { for (let j=0;j<3;j++) M[i][j]+=po*f[i]*f[j]; M[i][3]+=po*f[i]*v; } }
    const deg = lg > 6 * e ? 3 : 1, C = resoudre(M, deg);
    return { mx, my, co, si, u0, u1: u0 + lg, e, C, lg, an };
  }
  function resoudre(M, n) {
    const A = M.slice(0, n).map((l) => [...l.slice(0, n), l[3]]);
    for (let i = 0; i < n; i++) { A[i][i] += 1e-6; for (let k = 0; k < n; k++) if (k !== i) { const f = A[k][i]/A[i][i]; for (let j = i; j <= n; j++) A[k][j] -= f*A[i][j]; } }
    return [0,1,2].map((i) => i < n ? A[i][n]/A[i][i] : 0);
  }
  const point = (l, u, v, ex, ey) => { const t = l.u1 - l.u0 > 1 ? 2*(u-l.u0)/(l.u1-l.u0)-1 : 0, vv = l.C[0]+l.C[1]*t+l.C[2]*t*t + v; return [(l.mx + u*l.co - vv*l.si + .5) * ex, (l.my + u*l.si + vv*l.co + .5) * ey]; };

  function decouper(l, niveaux, ex, ey) {
    const H = l.e * o.haut, marge = l.e * .75, W = Math.max(16, Math.round((l.lg + 2*marge) * ex / (H * ey) * 48)), pas = (l.lg + 2*marge) / W;
    const reduc = H * ey / 48; let k = 0; while (k < niveaux.length-1 && reduc / niveaux[k+1].f >= .9) k++;
    const { d, w, h, f } = niveaux[k], R = new Float32Array(3 * 48 * W), n = 48 * W;
    for (let i = 0; i < W; i++) { const u = l.u0 - marge + (i+.5)*pas;
      for (let j = 0; j < 48; j++) { let [x, y] = point(l, u, ((j+.5)/48-.5)*H, ex, ey);
        x = Math.min(w-1.001, Math.max(0, x/f-.5)); y = Math.min(h-1.001, Math.max(0, y/f-.5));
        const x0 = x|0, y0 = y|0, a = x-x0, b = y-y0, q = (y0*w+x0)*4, s = q+w*4;
        for (let c = 0; c < 3; c++) R[(2-c)*n + j*W + i] = ((d[q+c]*(1-a)+d[q+4+c]*a)*(1-b) + (d[s+c]*(1-a)+d[s+4+c]*a)*b) / 127.5 - 1; } }
    return { R, W };
  }

  async function lireLot(ms) {
    const W = Math.ceil(Math.max(...ms.map((m) => m.W), 64) / 8) * 8, T = new Float32Array(ms.length * 3 * 48 * W);
    ms.forEach((m, b) => { for (let c = 0; c < 3; c++) for (let j = 0; j < 48; j++) { const z = (b*3+c)*48*W + j*W, s = c*48*m.W + j*m.W; T.set(m.R.subarray(s, s+m.W), z); T.fill(m.R[s+m.W-1], z+m.W, z+W); } });
    const r = (await sr.run({ [sr.inputNames[0]]: new ort.Tensor('float32', T, [ms.length, 3, 48, W]) }))[sr.outputNames[0]];
    const [, L, K] = r.dims, d = r.data;
    return ms.map((m, b) => { let t = '', s = 0, n = 0, av = 0, esp = 0; const fin = Math.min(L, Math.ceil(L * m.W / W) + 1);
      for (let i = 0; i < fin; i++) { let q = (b*L+i)*K, k = 0, mx = d[q]; for (let c = 1; c < K; c++) if (d[q+c] > mx) { mx = d[q+c]; k = c; }
        const pe = d[q+K-1]; if (k === K-1) esp = 0; else if (!k) esp = Math.max(esp, pe);
        if (k && k !== av) { if (esp > o.espace && t && !t.endsWith(' ') && k !== K-1) t += ' '; esp = 0; t += k === K-1 ? ' ' : lettres[k] ?? ' '; s += mx; n++; } av = k; }
      return { texte: t.trim(), conf: n ? s/n : 0 }; });
  }

  // remet les morceaux dans l'ordre : lignes, puis blocs (colonnes)
  function ordonner(ls) {
    ls = ls.map((l) => { const P = [l.u0, (l.u0+l.u1)/2, l.u1].map((u) => point(l, u, 0, l.ex, l.ey)); return { ...l, g: P[0], m: P[1], d: P[2], h: l.e * l.ey * 1.7 }; });
    const suite = new Map(), pris = new Set(), ca = [];
    for (const a of ls) for (const b of ls) { if (a === b) continue; const dx = b.g[0]-a.d[0], h = Math.min(a.h, b.h), pente = Math.abs(a.d[0]-a.g[0]) > 3*a.h ? (a.d[1]-a.m[1])/Math.max(1, a.d[0]-a.m[0]) : 0;
      const dy = Math.abs(b.g[1]-a.d[1]-pente*dx); if (dx > -h && dx < 1.3*h && dy < .45*h && Math.max(a.h,b.h) < 1.8*h) ca.push([Math.abs(dx)+3*dy, a, b]); }
    for (const [, a, b] of ca.sort((x, y) => x[0]-y[0])) { if (suite.has(a) || pris.has(b)) continue; suite.set(a, b); pris.add(b); }
    const rangs = ls.filter((l) => !pris.has(l)).map((l) => { const m = []; for (let x = l; x && !m.includes(x); x = suite.get(x)) m.push(x); return { m, g: m[0].g, d: m.at(-1).d, h: Math.max(...m.map((x) => x.h)), y: m.reduce((s, x) => s+x.m[1]*x.lg, 0)/m.reduce((s, x) => s+x.lg, 0) }; }).sort((a, b) => a.y-b.y);
    const blocs = [];
    for (const r of rangs) { let best = null, bs = 1e9;
      for (const b of blocs) { const q = b.at(-1), rec = Math.min(q.d[0], r.d[0]) - Math.max(q.g[0], r.g[0]), h = Math.max(q.h, r.h), dy = r.y-q.y;
        if (rec > .5*Math.min(q.d[0]-q.g[0], r.d[0]-r.g[0]) && dy < 2.2*h && dy > .3*Math.min(q.h, r.h)) { const s = dy + Math.abs(r.g[0]-q.g[0])*.5; if (s < bs) { bs = s; best = b; } } }
      if (best) best.push(r); else blocs.push([r]); }
    // ordre de lecture : ce qui est au-dessus d'abord, puis la colonne de gauche avant celle de droite
    const B = blocs.map((b) => ({ x0: Math.min(...b.map((r) => r.g[0])), x1: Math.max(...b.map((r) => r.d[0])), y0: b[0].y - b[0].h / 2, y1: b.at(-1).y + b.at(-1).h / 2, t: b.map((r) => r.m.map((x) => x.texte).join(' ')).join('\n') }));
    const avant = (p, q) => { const cx = Math.min(p.x1, q.x1) - Math.max(p.x0, q.x0), cy = Math.min(p.y1, q.y1) - Math.max(p.y0, q.y0);
      return cx > .2 * Math.min(p.x1-p.x0, q.x1-q.x0) ? p.y0 < q.y0 : cy > .2 * Math.min(p.y1-p.y0, q.y1-q.y0) ? p.x0 < q.x0 : false; };
    const fini = [];
    while (B.length) { let k = B.findIndex((q) => !B.some((p) => p !== q && avant(p, q))); if (k < 0) k = 0; fini.push(B.splice(k, 1)[0].t); }
    return fini.join('\n\n');
  }

  function tourner(src, quarts) {
    const t = quarts % 2 ? toile(src.height, src.width) : toile(src.width, src.height), x = ctx(t);
    x.translate(t.width/2, t.height/2); x.rotate(quarts * Math.PI/2); x.drawImage(src, -src.width/2, -src.height/2); return t;
  }

  async function lireDroit(src, surProgres, force) {
      const { lignes, ex, ey } = await trouver(src);
      const debout = lignes.filter((l) => Math.abs(l.an) > .8).reduce((s, l) => s + l.lg, 0) / Math.max(1, lignes.reduce((s, l) => s + l.lg, 0));
      if (debout > .5 && !force) return { debout };
      const niveaux = []; for (let f = 1, c = src; f <= 8 && c.width > 64; f *= 2) { const x = ctx(c); niveaux.push({ f, w: c.width, h: c.height, d: x.getImageData(0, 0, c.width, c.height).data }); const t = toile(c.width/2, c.height/2), y = ctx(t); y.imageSmoothingQuality = 'high'; y.drawImage(c, 0, 0, t.width, t.height); c = t; }
      const file = lignes.map((l) => ({ l, ...decouper(l, niveaux, ex, ey) })).sort((a, b) => a.W-b.W), out = [];
      for (let i = 0; i < file.length;) { let n = 1; while (n < o.lot && i+n < file.length && file[i+n].W < file[i].W*1.3+40) n++; const lot = file.slice(i, i+n); i += n;
        (await lireLot(lot)).forEach((r, k) => { if (r.conf >= o.conf && r.texte) out.push({ ...lot[k].l, ex, ey, ...r }); }); surProgres?.(i / file.length); }
      return { texte: ordonner(out), lignes: out, debout, conf: out.reduce((s, l) => s+l.conf*l.texte.length, 0)/Math.max(1, out.reduce((s, l) => s+l.texte.length, 0)) };
  }

  return {
    /** Lit l'image. Photo couchée ou à l'envers : on essaie les autres sens et on garde le mieux lu. */
    async lire(src, surProgres) {
      const points = (r) => r.conf * r.conf * r.texte.length;
      let r = await lireDroit(src, surProgres);
      const sens = r.debout > .5 ? [1, 3] : r.conf < .8 && r.texte.length > 20 ? [2] : [];
      for (const q of sens) { const z = await lireDroit(tourner(src, q), surProgres, true); if (!r.texte || points(z) > points(r)) r = { ...z, sens: q }; }
      return r;
    },
  };
}
