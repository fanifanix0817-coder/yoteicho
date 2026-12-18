/* 授業の色の自動割り当て
   科目どうしを「時間割上でどれだけ近くに並ぶか」で重み付けし、近くに並ぶ科目ほど見分けやすい色になるように選ぶ。
   ・色の近さは OKLab（人の目の感じ方に近い色空間）での距離。2型色覚（赤緑の区別がつきにくい見え方）の近似での距離も少し混ぜる
   ・近さの重み：同じ曜日で上下に隣接 4、同じ時限で左右に隣接 3、斜め 1、同じ曜日 0.6、同じ学期 0.3
   ・同じ色を使う罰点：同じ学期 3、別の学期 0.4（色が足りる限り、科目ごとに別の色にする）
   ・パレットの色数より科目が多いときは、離れた所にある科目どうしで同じ色を使う
   ・自分で選んだ色（pick）は動かさない。振り直しでは今の色から始め、変える必要のない色はそのまま残す */
const cFeat = (() => {
  const memo = {},
    lin = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4),
    lab = (r, g, b) => {
      const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b),
        m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b),
        s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
      return [
        0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
        1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
        0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
      ];
    };
  return (hex) => {
    hex = String(hex || "").toLowerCase();
    if (memo[hex]) return memo[hex];
    const m = /^#([0-9a-f]{6})$/.exec(hex),
      [r, g, b] = m ? [0, 2, 4].map((i) => lin(parseInt(m[1].slice(i, i + 2), 16) / 255)) : [0.5, 0.5, 0.5],
      /* 2型色覚の近似（Viénot ほか 1999） */
      d = 0.29275 * r + 0.70725 * g;
    return (memo[hex] = [lab(r, g, b), lab(d, d, -0.02234 * r + 0.02234 * g + b)]);
  };
})();
const cDist = (a, b) => {
  if (a === b) return 0;
  const [x, xd] = cFeat(a),
    [y, yd] = cFeat(b);
  return 0.75 * Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]) + 0.25 * Math.hypot(xd[0] - yd[0], xd[1] - yd[1], xd[2] - yd[2]);
};
/* 2色が並んだときの紛らわしさ（同じ色で1、OKLab で 0.25 以上離れていれば 0） */
const cClash = (a, b) => (a === b ? 1 : Math.max(0, 1 - cDist(a, b) / 0.25) ** 2);

/* 科目名ごとの近さの重み。extra = { term, key, name } で、まだ置いていない授業を仮に入れて計算できる */
function colorGraph(terms, extra) {
  const W = Object.create(null),
    add = (a, b, w, same) => {
      if (!a || !b || a === b) return;
      const k = a < b ? a + "\u0000" + b : b + "\u0000" + a,
        e = (W[k] = W[k] || [0, 0]);
      e[0] += w;
      e[1] = Math.max(e[1], same || 0);
    },
    names = new Set(),
    per = []; /* 学期ごとの [曜日番号, 時限, 科目名] */
  terms.forEach((t) => {
    const cells = Object.entries(t.classes || {})
      .filter(([k, c]) => c && c.name && !(extra && t === extra.term && k === extra.key))
      .map(([k, c]) => [k, c.name]);
    if (extra && t === extra.term && extra.name) cells.push([extra.key, extra.name]);
    per.push(
      cells.map(([k, n]) => {
        names.add(n);
        const [d, p] = k.split("-");
        return [DAYS.indexOf(d), +p, n];
      }),
    );
  });
  per.forEach((cells, ti) => {
    const inT = new Set(cells.map((c) => c[2]));
    cells.forEach(([d1, p1, a], i) =>
      cells.slice(i + 1).forEach(([d2, p2, b]) => {
        const dd = Math.abs(d1 - d2),
          dp = Math.abs(p1 - p2);
        add(a, b, dd === 0 && dp === 1 ? 4 : dp === 0 && dd === 1 ? 3 : dd === 1 && dp === 1 ? 1 : dd === 0 ? 0.6 : 0);
      }),
    );
    const ns = [...inT];
    ns.forEach((a, i) => ns.slice(i + 1).forEach((b) => add(a, b, 0.3, 3)));
    /* 別の学期にだけある科目とも、なるべく色を分ける */
    per.forEach((o, tj) => {
      if (tj <= ti) return;
      const ns2 = [...new Set(o.map((c) => c[2]))].filter((n) => !inT.has(n));
      ns.forEach((a) => ns2.forEach((b) => add(a, b, 0, 0.4)));
    });
  });
  const nb = Object.create(null);
  Object.entries(W).forEach(([k, [w, sm]]) => {
    const [a, b] = k.split("\u0000");
    (nb[a] = nb[a] || []).push([b, w, sm]);
    (nb[b] = nb[b] || []).push([a, w, sm]);
  });
  return { names: [...names], nb };
}

/* 色を決める本体。cur：今の色、fixed：動かさない科目、vars：決め直す科目。stay：今の色を変えるときの手間（小さな罰点） */
function solveColors(g, cur, fixed, vars, stay) {
  const col = Object.assign(Object.create(null), cur),
    cost = (n, c) =>
      (g.nb[n] || []).reduce((s, [m, w, sm]) => s + (col[m] ? w * cClash(c, col[m]) + (c === col[m] ? sm : 0) : 0), 0) +
      (cur[n] && cur[n] !== c ? stay : 0),
    wsum = (n) => (g.nb[n] || []).reduce((s, x) => s + x[1] + x[2], 0),
    order = [...vars].sort((a, b) => wsum(b) - wsum(a) || (a < b ? -1 : 1)),
    best = (n) => {
      let bc = col[n],
        bv = bc ? cost(n, bc) : Infinity;
      COLS.forEach((c) => {
        const v = cost(n, c);
        if (v < bv - 1e-9) [bc, bv] = [c, v];
      });
      return bc;
    };
  /* stay が 0 なら一から：重みの大きい科目から順に置く。stay があれば今の色から始め、困っている所だけ動かす。
     そのあと、1科目ずつもっと良い色があれば動かすのを、動かなくなるまでくり返す */
  const fresh = order.filter((n) => !stay || !COLS.includes(col[n]));
  fresh.forEach((n) => delete col[n]);
  fresh.forEach((n) => (col[n] = best(n)));
  for (let pass = 0; pass < 30; pass++) {
    let moved = false;
    order.forEach((n) => {
      const c = best(n);
      if (c !== col[n]) [col[n], moved] = [c, true];
    });
    if (!moved) break;
  }
  Object.keys(fixed).forEach((n) => (col[n] = fixed[n]));
  return col;
}
const nameColors = (terms) => {
  const cur = Object.create(null),
    fixed = Object.create(null);
  terms.forEach((t) =>
    Object.values(t.classes || {}).forEach((c) => {
      if (!c || !c.name) return;
      if (!cur[c.name] || c.pick) cur[c.name] = c.color;
      if (c.pick) fixed[c.name] = c.color;
    }),
  );
  return { cur, fixed };
};

/* すべての授業の色を振り直す。変えた科目の数を返す */
function autoColor(terms, stay) {
  const g = colorGraph(terms),
    { cur, fixed } = nameColors(terms),
    vars = g.names.filter((n) => !(n in fixed)),
    col = solveColors(g, cur, fixed, vars, stay == null ? 0.5 : stay);
  const seen = new Set();
  terms.forEach((t) =>
    Object.values(t.classes || {}).forEach((c) => {
      if (!c || !c.name || !col[c.name] || c.color === col[c.name]) return;
      c.color = col[c.name];
      seen.add(c.name);
    }),
  );
  return seen.size;
}

/* 新しく置く授業（科目名 name、学期 tm の key の升目）にいちばん合う色。ほかの授業の色は変えない */
function bestColor(tm, key, name) {
  const nm = name || "\u0001新しい授業",
    g = colorGraph(S.terms, { term: tm, key, name: nm }),
    { cur } = nameColors(S.terms);
  if (name && cur[name] && sameCls(name, tm, key).length) return cur[name];
  const fixed = Object.assign(Object.create(null), cur);
  delete fixed[nm];
  delete cur[nm];
  return solveColors(g, cur, fixed, [nm], 0)[nm] || COLS[0];
}

/* 学期 tm で、ほかの科目がすでに使っている色 */
const usedColors = (tm, name) =>
  new Set(
    Object.values(tm.classes || {})
      .filter((c) => c && c.name && c.name !== name)
      .map((c) => c.color),
  );
