/* 授業の色の自動割り当て
   科目どうしを「時間割・今日・週の各画面でどれだけ近くに並ぶか」で重み付けし、近くに並ぶ科目ほど見分けやすい色を選ぶ。
   ・色の距離：白地と黒地（暗色の明度持ち上げ後）の両方の OKLab 距離、1型・2型色覚での距離、色相環上の角度差を組み合わせる
     （細い3pxの色帯・6pxの点では明度差より色相差が効くため色相・彩度軸を重視し、中彩度の緑・浅葱・鴬茶も赤・紫と対等に分散させる）
   ・近さの重み：同じ曜日で上下隣接 6.0、同じ時限で左右隣接 4.8、空きコマを挟んで同じ曜日に前後する授業（今日・週画面では直結）2.0、
     斜め隣接 1.4、1日空けた同じ時限 0.4（空き曜日を挟む同じ時限 0.8 と加算され計 1.2）、同じ曜日 0.8、
     隣り合う曜日の先頭授業どうし 0.7、同じ学期内の色相分散 0.9/√N
   ・同じ色を使う罰点：同じ学期 4.0、別の学期 0.05（まず同じ学期内の隣接・分散を最優先し、余裕があれば別学期とも色を分ける）
   ・色数に余裕がある学期では、無彩色に近い鈍色や暗すぎる補助色より見分けやすい基本色相を先に使う
   ・探索：色数×色数の事前計算表上で DSATUR＋後悔値（第2候補との差）による多点初期配置 → 1科目変更（1-opt）・2科目入替（2-opt）・
     3科目巡回入替（3-opt）の局所探索を行い、最悪隣接ペア（ボトルネック）も含めて最も見分けやすい配置を選ぶ */
const cFeat = (() => {
  const memo = Object.create(null),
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
    const m3 = /^#([0-9a-f]{3})$/.exec(hex),
      norm = m3 ? "#" + m3[1][0] + m3[1][0] + m3[1][1] + m3[1][1] + m3[1][2] + m3[1][2] : hex,
      m = /^#([0-9a-f]{6})$/.exec(norm),
      [r, g, b] = m ? [0, 2, 4].map((i) => lin(parseInt(m[1].slice(i, i + 2), 16) / 255)) : [0.5, 0.5, 0.5],
      /* 2型色覚（Deutan）・1型色覚（Protan）の近似（Viénot ほか 1999） */
      deu = 0.29275 * r + 0.70725 * g,
      pro = 0.11238 * r + 0.88762 * g,
      lt = lab(r, g, b),
      /* 黒地（style.css の max(l, 0.5)）で明度差が潰れる暗色ペアも検出する */
      dk = [Math.max(lt[0], 0.5), lt[1], lt[2]],
      ld = lab(deu, deu, -0.02234 * r + 0.02234 * g + b),
      lp = lab(pro, pro, 0.00401 * r - 0.00401 * g + b),
      ch = Math.hypot(lt[1], lt[2]),
      hw = Math.tanh(ch / 0.055),
      hx = ch > 1e-4 ? (lt[1] / ch) * hw : 0,
      hy = ch > 1e-4 ? (lt[2] / ch) * hw : 0;
    return (memo[hex] = { lt, dk, ld, lp, ch, hx, hy });
  };
})();
const labDist = (u, v) => Math.hypot(0.75 * (u[0] - v[0]), u[1] - v[1], u[2] - v[2]);
const cDist = (a, b) => {
  if (a === b) return 0;
  const x = cFeat(a),
    y = cFeat(b),
    perceptual = 0.34 * labDist(x.lt, y.lt) + 0.34 * labDist(x.dk, y.dk) + 0.18 * labDist(x.ld, y.ld) + 0.14 * labDist(x.lp, y.lp),
    hueChord = Math.hypot(x.hx - y.hx, x.hy - y.hy) * 0.13;
  return 0.52 * perceptual + 0.48 * hueChord;
};
/* 隣接・近傍での紛らわしさ（近い色ほど急激に増え、十分離れてもより遠い色を選べる滑らかな勾配を残す） */
const cClash = (a, b) => {
  if (a === b) return 1;
  const d = cDist(a, b);
  return Math.max(0, 1 - d / 0.25) ** 3.4 + 0.18 * Math.max(0, 1 - d / 0.32) ** 1.6;
};
/* 同じ学期全体で色相が偏らないようにする広域の分散コスト */
const cSpread = (a, b) => (a === b ? 1 : Math.max(0, 1 - cDist(a, b) / 0.28) ** 1.8);
/* 科目数が少ないときは無彩色に近い色や極端に暗い補助色を後回しにする */
const cPrior = (hex) => {
  const f = cFeat(hex);
  return (f.ch < 0.075 ? (0.075 - f.ch) * 3.0 : 0) + (f.lt[0] < 0.47 ? (0.47 - f.lt[0]) * 2.0 : 0);
};
const C_LEN = COLS.length,
  CLASH_M = COLS.map((a) => COLS.map((b) => cClash(a, b))),
  SPREAD_M = COLS.map((a) => COLS.map((b) => cSpread(a, b))),
  PRIOR_V = COLS.map(cPrior),
  COL_IDX = Object.create(null);
COLS.forEach((c, i) => {
  COL_IDX[c] = i;
});

/* 2つのコマの盤面上の位置関係から、見分けにくさに対する重みを返す */
const cellPairWeight = (d1, p1, d2, p2) => {
  const dd = Math.abs(d1 - d2);
  const dp = Math.abs(p1 - p2);
  if (dd === 0 && dp === 1) return 6.0; /* 同じ曜日で上下隣接 */
  if (dp === 0 && dd === 1) return 4.8; /* 同じ時限で左右隣接 */
  if (dd === 1 && dp === 1) return 1.4; /* 斜め隣接 */
  if (dd === 0) return 0.8; /* 同じ曜日 */
  if (dp === 0 && dd === 2) return 0.4; /* 1日空けた同じ時限 */
  return 0;
};

/* 科目名ごとの近さの重み。extra = { term, key, name } で、まだ置いていない授業を仮に入れて計算できる */
function colorGraph(terms, extra) {
  const W = Object.create(null);
  const add = (a, b, w, same, sp) => {
    if (!a || !b || a === b) return;
    const k = a < b ? a + "\u0000" + b : b + "\u0000" + a;
    const e = (W[k] = W[k] || [0, 0, 0]);
    e[0] += w;
    e[1] = Math.max(e[1], same || 0);
    e[2] += sp || 0;
  };
  const names = new Set();
  const per = []; /* 学期ごとの [曜日番号, 時限, 科目名] */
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
    const byDay = new Map();
    const byPer = new Map();
    cells.forEach(([d, p, n]) => {
      if (!byDay.has(d)) byDay.set(d, []);
      byDay.get(d).push([p, n]);
      if (!byPer.has(p)) byPer.set(p, []);
      byPer.get(p).push([d, n]);
    });
    cells.forEach(([d1, p1, a], i) =>
      cells.slice(i + 1).forEach(([d2, p2, b]) => {
        const w = cellPairWeight(d1, p1, d2, p2);
        if (w) add(a, b, w, 0, 0);
      }),
    );
    /* 今日・週画面では空きコマを詰めて縦に並ぶため、同じ曜日の前後授業（空きコマ挟み）も離す */
    for (const arr of byDay.values()) {
      arr.sort((x, y) => x[0] - y[0]);
      for (let i = 0; i + 1 < arr.length; i++)
        if (arr[i + 1][0] - arr[i][0] > 1) add(arr[i][1], arr[i + 1][1], 2.0, 0, 0);
    }
    /* 空き曜日を挟んで同じ時限に並ぶ授業と、週画面で横に並ぶ隣り合う曜日の先頭授業どうしも離す */
    for (const arr of byPer.values()) {
      arr.sort((x, y) => x[0] - y[0]);
      for (let i = 0; i + 1 < arr.length; i++)
        if (arr[i + 1][0] - arr[i][0] > 1) add(arr[i][1], arr[i + 1][1], 0.8, 0, 0);
    }
    const firsts = [...byDay.entries()].sort((a, b) => a[0] - b[0]).map(([d, arr]) => [d, arr[0][1]]);
    for (let i = 0; i + 1 < firsts.length; i++)
      if (firsts[i + 1][0] - firsts[i][0] === 1) add(firsts[i][1], firsts[i + 1][1], 0.7, 0, 0);

    const ns = [...inT];
    const spW = 0.9 / Math.max(2, Math.sqrt(ns.length));
    ns.forEach((a, i) => ns.slice(i + 1).forEach((b) => add(a, b, 0, 4.0, spW)));
    /* 別の学期にだけある科目とは、同じ学期内の見分けを損なわない範囲で色を分ける */
    per.forEach((o, tj) => {
      if (tj <= ti) return;
      const ns2 = [...new Set(o.map((c) => c[2]))].filter((n) => !inT.has(n));
      ns.forEach((a) => ns2.forEach((b) => add(a, b, 0, 0.05, 0)));
    });
  });
  const nb = Object.create(null);
  Object.entries(W).forEach(([k, [w, sm, sp]]) => {
    const [a, b] = k.split("\u0000");
    (nb[a] = nb[a] || []).push([b, w, sm, sp]);
    (nb[b] = nb[b] || []).push([a, w, sm, sp]);
  });
  return { names: [...names], nb };
}

/* 色を決める本体。cur：今の色、fixed：動かさない科目、vars：決め直す科目。stay：今の色を変えるときの手間（小さな罰点） */
function solveColors(g, cur, fixed, vars, stay, avoid) {
  if (!vars.length) return Object.assign(Object.create(null), cur, fixed);
  const allNames = [...new Set([...g.names, ...Object.keys(fixed), ...vars])],
    N = allNames.length,
    idOf = Object.create(null);
  allNames.forEach((n, i) => {
    idOf[n] = i;
  });
  const isVar = new Uint8Array(N),
    varIds = vars.map((n) => {
      const i = idOf[n];
      isVar[i] = 1;
      return i;
    }),
    curIdx = new Int8Array(N).fill(-1),
    fixIdx = new Int8Array(N).fill(-1),
    fixHex = Object.create(null);
  allNames.forEach((n, i) => {
    if (n in fixed) {
      const low = String(fixed[n] || "").toLowerCase(),
        ci = COL_IDX[low];
      if (ci !== undefined) fixIdx[i] = ci;
      else if (low) fixHex[i] = low;
    }
    if (cur[n]) {
      const ci = COL_IDX[String(cur[n] || "").toLowerCase()];
      if (ci !== undefined) curIdx[i] = ci;
    }
  });
  const adj = Array.from({ length: N }, () => []),
    edgeMap = Array.from({ length: N }, () => Object.create(null)),
    extPen = Array.from({ length: N }, () => new Float64Array(C_LEN)),
    extWorst = Array.from({ length: N }, () => new Float64Array(C_LEN));
  if (Array.isArray(avoid)) {
    allNames.forEach((n, i) => {
      avoid.forEach((hm, age) => {
        const ci = COL_IDX[String(hm[n] || "").toLowerCase()];
        if (ci !== undefined) extPen[i][ci] += 0.35 * 0.82 ** age;
      });
    });
  }
  allNames.forEach((n, i) => {
    for (const [m, w, sm, sp = 0] of g.nb[n] || []) {
      const j = idOf[m];
      if (j === undefined) continue;
      if (fixHex[j]) {
        for (let c = 0; c < C_LEN; c++) {
          const cl = cClash(COLS[c], fixHex[j]);
          extPen[i][c] += w * cl + sp * cSpread(COLS[c], fixHex[j]) + (COLS[c] === fixHex[j] ? sm : 0);
          if (w >= 3.5 && cl > extWorst[i][c]) extWorst[i][c] = cl;
        }
      } else {
        const e = [j, w, sm, sp];
        adj[i].push(e);
        edgeMap[i][j] = e;
      }
    }
  });
  const eCost = (e, c1, c2) => (e ? e[1] * CLASH_M[c1][c2] + e[3] * SPREAD_M[c1][c2] + (c1 === c2 ? e[2] : 0) : 0),
    nodeCost = (st, i, c) => {
      let s = PRIOR_V[c] + extPen[i][c] + (stay && curIdx[i] >= 0 && curIdx[i] !== c ? stay : 0);
      const nb = adj[i];
      for (let k = 0; k < nb.length; k++) {
        const [j, w, sm, sp] = nb[k],
          cj = st[j];
        if (cj >= 0) s += w * CLASH_M[c][cj] + sp * SPREAD_M[c][cj] + (c === cj ? sm : 0);
      }
      return s;
    },
    totalCost = (st) => {
      let s = 0,
        worst = 0;
      for (let idx = 0; idx < varIds.length; idx++) {
        const i = varIds[idx],
          c = st[i];
        s += PRIOR_V[c] + extPen[i][c] + (stay && curIdx[i] >= 0 && curIdx[i] !== c ? stay : 0);
        if (extWorst[i][c] > worst) worst = extWorst[i][c];
        const nb = adj[i];
        for (let k = 0; k < nb.length; k++) {
          const [j, w, sm, sp] = nb[k],
            cj = st[j];
          if (cj < 0) continue;
          if (!isVar[j] || i < j) {
            s += w * CLASH_M[c][cj] + sp * SPREAD_M[c][cj] + (c === cj ? sm : 0);
            if (w >= 3.5 && CLASH_M[c][cj] > worst) worst = CLASH_M[c][cj];
          }
        }
      }
      return s + worst * 1.5;
    };

  /* 1科目だけ決めるとき（bestColor）は全16色を厳密比較して最良の色を即座に返す */
  if (varIds.length === 1) {
    const st = new Int8Array(N).fill(-1);
    for (let i = 0; i < N; i++) if (fixIdx[i] >= 0) st[i] = fixIdx[i];
    const target = varIds[0];
    let bc = 0,
      bv = Infinity;
    for (let c = 0; c < C_LEN; c++) {
      st[target] = c;
      const v = totalCost(st);
      if (v < bv - 1e-9) {
        bc = c;
        bv = v;
      }
    }
    const out = Object.assign(Object.create(null), cur, fixed);
    out[allNames[target]] = COLS[bc];
    return out;
  }

  /* 1科目変更（1-opt）：各科目を最もコストの低い色へ移す */
  const tryOpt1 = (st) => {
    let moved = false;
    for (let a = 0; a < varIds.length; a++) {
      const i = varIds[a];
      let bc = st[i];
      let bv = nodeCost(st, i, bc);
      for (let c = 0; c < C_LEN; c++) {
        if (c === st[i]) continue;
        const v = nodeCost(st, i, c);
        if (v < bv - 1e-9) {
          bc = c;
          bv = v;
        }
      }
      if (bc !== st[i]) {
        st[i] = bc;
        moved = true;
      }
    }
    return moved;
  };
  /* 2科目入替（2-opt）：異なる色の2科目の色を入れ替えて改善するなら採用 */
  const tryOpt2 = (st) => {
    let moved = false;
    const M = varIds.length;
    for (let a = 0; a < M; a++) {
      const i = varIds[a];
      for (let b = a + 1; b < M; b++) {
        const j = varIds[b];
        const ci = st[i];
        const cj = st[j];
        if (ci === cj) continue;
        const before = nodeCost(st, i, ci) + nodeCost(st, j, cj);
        st[i] = cj;
        st[j] = ci;
        const after = nodeCost(st, i, cj) + nodeCost(st, j, ci);
        if (after < before - 1e-9) moved = true;
        else {
          st[i] = ci;
          st[j] = cj;
        }
      }
    }
    return moved;
  };
  /* 3科目巡回入替（3-opt）：3科目の色を巡回させて改善するなら採用（1つ見つかったら戻る） */
  const tryOpt3 = (st) => {
    const M = varIds.length;
    if (M < 3 || M > 22) return false;
    for (let a = 0; a < M; a++) {
      const i = varIds[a];
      for (let b = a + 1; b < M; b++) {
        const j = varIds[b];
        if (st[i] === st[j]) continue;
        const eij = edgeMap[i][j];
        for (let d = b + 1; d < M; d++) {
          const k = varIds[d];
          const ci = st[i];
          const cj = st[j];
          const ck = st[k];
          if (ck === ci || ck === cj) continue;
          const eik = edgeMap[i][k];
          const ejk = edgeMap[j][k];
          const tri = (x, y, z) => eCost(eij, x, y) + eCost(eik, x, z) + eCost(ejk, y, z);
          const base = nodeCost(st, i, ci) + nodeCost(st, j, cj) + nodeCost(st, k, ck) - tri(ci, cj, ck);
          st[i] = cj;
          st[j] = ck;
          st[k] = ci;
          if (nodeCost(st, i, cj) + nodeCost(st, j, ck) + nodeCost(st, k, ci) - tri(cj, ck, ci) < base - 1e-9)
            return true;
          st[i] = ck;
          st[j] = ci;
          st[k] = cj;
          if (nodeCost(st, i, ck) + nodeCost(st, j, ci) + nodeCost(st, k, cj) - tri(ck, ci, cj) < base - 1e-9)
            return true;
          st[i] = ci;
          st[j] = cj;
          st[k] = ck;
        }
      }
    }
    return false;
  };
  /* 1-opt・2-opt・3-opt を組み合わせて局所解から抜け出す */
  const refine = (st) => {
    for (let pass = 0; pass < 35; pass++) {
      const m1 = tryOpt1(st);
      const m2 = tryOpt2(st);
      const moved = m1 || m2 || tryOpt3(st);
      if (!moved) break;
    }
    return st;
  };

  /* DSATUR＋後悔値（第1候補と第2候補の差が大きい詰まりやすい科目から先に決める）による初期配置 */
  const buildSeed = (seedCol, startFromCur) => {
    const st = new Int8Array(N).fill(-1);
    for (let i = 0; i < N; i++) if (fixIdx[i] >= 0) st[i] = fixIdx[i];
    if (startFromCur) for (const i of varIds) if (curIdx[i] >= 0) st[i] = curIdx[i];
    const rem = varIds.filter((i) => st[i] < 0);
    if (seedCol >= 0 && rem.length) {
      let bestI = rem[0],
        bestW = -1;
      for (const i of rem) {
        const w = adj[i].reduce((s, x) => s + x[1] + x[2] + x[3], 0);
        if (w > bestW) {
          bestW = w;
          bestI = i;
        }
      }
      if (adj[bestI].every(([j]) => st[j] < 0) && extPen[bestI].every((v) => v === 0)) st[bestI] = seedCol;
      else {
        let bc = 0,
          bv = Infinity;
        for (let c = 0; c < C_LEN; c++) {
          const v = nodeCost(st, bestI, c);
          if (v < bv - 1e-9) {
            bc = c;
            bv = v;
          }
        }
        st[bestI] = bc;
      }
      rem.splice(rem.indexOf(bestI), 1);
    }
    while (rem.length) {
      let pickPos = 0,
        pickC = 0,
        maxUrg = -Infinity;
      for (let r = 0; r < rem.length; r++) {
        const i = rem[r];
        let b1 = Infinity,
          b2 = Infinity,
          bc = 0,
          satW = 0;
        for (const [j, w, sm, sp] of adj[i]) if (st[j] >= 0) satW += w + sm * 0.5 + sp;
        for (let c = 0; c < C_LEN; c++) {
          const v = nodeCost(st, i, c);
          if (v < b1 - 1e-9) {
            b2 = b1;
            b1 = v;
            bc = c;
          } else if (v < b2 - 1e-9) b2 = v;
        }
        const urg = satW * 8 + b1 * 4 + (Number.isFinite(b2) ? (b2 - b1) * 3 : 0);
        if (urg > maxUrg + 1e-9) {
          maxUrg = urg;
          pickPos = r;
          pickC = bc;
        }
      }
      st[rem[pickPos]] = pickC;
      rem.splice(pickPos, 1);
    }
    return refine(st);
  };

  let bestSt = Int8Array.from(buildSeed(0, false)),
    bestSc = totalCost(bestSt);
  const tryCand = (st) => {
    const sc = totalCost(st);
    if (sc < bestSc - 1e-9) {
      bestSc = sc;
      bestSt = Int8Array.from(st);
    }
  };
  if (stay) tryCand(buildSeed(-1, true));
  for (const sc of [1, 2, 3, 4, 5, 6, 8, 14]) tryCand(buildSeed(sc, false));

  const out = Object.assign(Object.create(null), cur);
  for (const i of varIds) out[allNames[i]] = COLS[bestSt[i]];
  Object.keys(fixed).forEach((n) => {
    out[n] = fixed[n];
  });
  return out;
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

/* 配色マップ col を全学期の授業へ反映し、色が変わった科目の数を返す */
const applyColorMap = (terms, col) => {
  const seen = new Set();
  terms.forEach((t) =>
    Object.values(t.classes || {}).forEach((c) => {
      if (!c || !c.name || !col[c.name] || c.color === col[c.name]) return;
      c.color = col[c.name];
      seen.add(c.name);
    }),
  );
  return seen.size;
};

/* すべての授業の色を振り直す。変えた科目の数を返す */
function autoColor(terms, stay) {
  const g = colorGraph(terms);
  const { cur, fixed } = nameColors(terms);
  const vars = g.names.filter((n) => !(n in fixed));
  const col = solveColors(g, cur, fixed, vars, stay == null ? 0.08 : stay);
  return applyColorMap(terms, col);
}

/* 画面の「色を振り直す」操作：まず見分けにくい箇所があればそこを整え、すでに十分見分けやすい状態なら履歴を避けて別の高コントラスト配色へ切り替える */
let rollHist = [],
  lastRollKey = "";
function recolorCycle(terms) {
  const g = colorGraph(terms);
  const { cur, fixed } = nameColors(terms);
  const vars = g.names.filter((n) => !(n in fixed));
  if (!vars.length) return { n: 0, alt: false, locked: g.names.length > 0 };
  const gk = JSON.stringify([
    g.names,
    g.nb,
    Object.keys(fixed)
      .sort()
      .map((k) => k + ":" + fixed[k]),
  ]);
  if (gk !== lastRollKey) {
    lastRollKey = gk;
    rollHist = [];
  }
  if (!rollHist.length) {
    const prev = Object.assign(Object.create(null), cur);
    const n0 = autoColor(terms);
    if (n0) {
      rollHist.unshift(prev);
      return { n: n0, alt: false, locked: false };
    }
  }
  rollHist.unshift(Object.assign(Object.create(null), cur));
  if (rollHist.length > 6) rollHist.pop();
  const col = solveColors(g, cur, fixed, vars, 0, rollHist);
  return { n: applyColorMap(terms, col), alt: true, locked: false };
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
