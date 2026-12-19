/* ある日の項目一覧（itemsOn）、時刻の計算、上の帯（rNow） */
/* 日付ごとの索引：カレンダーのように何十日も続けて描くとき、日ごとに全件を調べ直さないで済むようにする */
function dayIndex() {
  const ev = {},
    rep = [],
    due = {},
    ord = new Map();
  S.events.forEach((e, i) => {
    ord.set(e, i);
    if (e.repeat) rep.push(e);
    else evDays(e).forEach((d) => (ev[d] = ev[d] || []).push(e));
  });
  S.tasks.forEach((t) => (due[t.due] = due[t.due] || []).push(t));
  return {
    ex: exDays(),
    exam: new Set(S.exam),
    /* 元の並び順を保つ（くり返し予定がなければ配列をそのまま返す） */
    events: (ds) => {
      const base = ev[ds] || [];
      if (!rep.length) return base;
      const hit = rep.filter((e) => evOn(e, ds));
      return hit.length ? base.concat(hit).sort((a, b) => ord.get(a) - ord.get(b)) : base;
    },
    due: (ds) => due[ds] || [],
  };
}
/* 1日だけの予定で、終了が開始より前（日をまたいで翌日に終わる） */
const overnight = (e) => !!(e.start && e.end && e.end < e.start && (e.repeat || !(e.endDate > e.date)));
/* ix：dayIndex() の索引（なくてもよい） */
function itemsOn(ds, ix) {
  const cd = classDay(ds, ix && ix.ex, ix && ix.exam),
    out = [];
  if (cd.term && cd.k)
    S.periods.forEach((p, i) => {
      const ck = cd.k + "-" + (i + 1),
        c = cd.term.classes[ck];
      if (!c || !c.name) return;
      const ov = S.ovr[ovk(ds, ck)] || {};
      const at = hasOwn(S.att, c.name) ? S.att[c.name] : null,
        warn = at && at.max > 0 && (at.a || 0) >= at.max - 1 ? (at.a || 0) + "/" + at.max : "";
      out.push({
        kind: "class",
        s: p.s,
        e: p.e,
        title: c.name,
        meta: [
          i + 1 + "限",
          ov.room ? ov.room + "（この日だけ）" : c.room,
          c.teacher,
          c.memo,
        ]
          .filter(Boolean)
          .join("・"),
        c: c.color,
        key: cd.term.id + "|" + ck,
        cancelled: !!ov.cancel,
        warn,
      });
    });
  (ix ? ix.events(ds) : S.events.filter((e) => evOn(e, ds))).forEach((e) => {
      if (e.repeat || !(e.endDate > e.date)) {
        out.push({
          kind: "event",
          s: e.start || "",
          e: e.end || "",
          ov: overnight(e),
          cs: e.start ? e.start + " " : "",
          title: e.title,
          meta: [e.repeat ? REP[e.repeat] : "", e.note].filter(Boolean).join("・"),
          id: e.id,
        });
        return;
      }
      /* 複数日の予定：初日は開始時刻から、途中は終日、最終日は終了時刻まで */
      const fst = ds === e.date,
        lst = ds === e.endDate,
        s = fst ? e.start || "00:00" : "00:00",
        en = lst ? e.end || "24:00" : "24:00";
      const rg =
        jd(e.date) + (e.start ? " " + e.start : "") + "〜" + jd(e.endDate) + (e.end ? " " + e.end : "");
      const tl = fst
        ? html`${e.start || "終日"}<small>から</small>`
        : lst && e.end
          ? html`${e.end}<small>まで</small>`
          : html`終日<small>${lst ? "最終日" : "続き"}</small>`;
      out.push({
        kind: "event",
        s,
        e: en,
        tl,
        rng: rg,
        fst,
        lst,
        allday: s === "00:00" && en === "24:00",
        cs: fst ? (e.start ? e.start + " " : "") : "→ ",
        title: e.title,
        meta: [rg, e.note].filter(Boolean).join("・"),
        id: e.id,
      });
    });
  /* 前の日から日をまたいで続く予定（例：22:00〜02:00）は、この日の 0:00〜終了 に「続き」として出す */
  const pv = addD(ds, -1);
  (ix ? ix.events(pv) : S.events.filter((e) => evOn(e, pv)))
    .filter((e) => overnight(e))
    .forEach((e) =>
      out.push({
        kind: "event",
        s: "00:00",
        e: e.end,
        tl: html`${e.end}<small>まで</small>`,
        rng: jd(pv) + " " + e.start + "〜" + jd(ds) + " " + e.end,
        fst: false,
        lst: true,
        cs: "→ ",
        title: e.title,
        meta: [jd(pv) + " " + e.start + "から", e.repeat ? REP[e.repeat] : "", e.note].filter(Boolean).join("・"),
        id: e.id,
      }),
    );
  (ix ? ix.due(ds) : S.tasks.filter((t) => t.due === ds)).forEach((t) =>
      out.push({
        kind: "task",
        s: t.time || "23:59",
        e: "",
        title: t.title,
        meta: [t.status === "doing" ? "作業中" : "", t.course, t.note].filter(Boolean).join("・"),
        id: t.id,
        done: t.done,
      }),
    );
  /* 取りかかる日：その日の「作業」。今日は、終わっていない過去の作業予定も持ち越して出す */
  const isTd = ds === today();
  S.tasks
    .filter(
      (t) =>
        !t.done && t.plan && t.due !== ds && (isTd ? t.plan <= ds : t.plan === ds) && (isTd || t.due >= ds),
    )
    .forEach((t) =>
      out.push({
        kind: "task",
        plan: true,
        s: "",
        e: "",
        tl: "作業",
        title: t.title,
        meta: [
          t.plan < ds ? jd(t.plan) + "から持ち越し" : "",
          "締切 " + jd(t.due) + " " + (t.time || "23:59"),
          t.course,
        ]
          .filter(Boolean)
          .join("・"),
        id: t.id,
      }),
    );
  /* 並び順：時刻 → 授業・予定・締切 → 件名（同じ時刻でも毎回同じ順） */
  const KO = { class: 0, event: 1, task: 2 };
  return out.sort(
    (a, b) =>
      (a.s || "00:00").localeCompare(b.s || "00:00") ||
      KO[a.kind] - KO[b.kind] ||
      String(a.title).localeCompare(String(b.title), "ja"),
  );
}
const toM = (t) => {
    const [a, b] = t.split(":").map(Number);
    return a * 60 + b;
  },
  fromM = (m) => pad(Math.floor(m / 60)) + ":" + pad(m % 60);
/* 終わりの時刻。未定は設定の長さ（初期値1時間）後、開始と同じなら長さ0、開始より前の終了は日をまたぐ予定とみなしてその日は24:00まで
   （'24:00'は文字列比較でもどの時刻より後。翌日の分は itemsOn が「続き」として出す） */
const endOf = (s, e) => {
  if (!s) return e || "";
  if (e && e >= s) return e;
  if (e && e < s) return "24:00";
  return fromM(Math.min(toM(s) + (+cf("evLen") || 60), 1440));
};
const isNow = (ds, s, e) => !!s && ds === today() && s <= nowHM() && nowHM() < endOf(s, e);
const minsTo = (t) => toM(t) - toM(nowHM());
const minsToNextDay = (t) => 1440 - toM(nowHM()) + toM(t);
const leftEndM = (x) => (x.ov ? 1440 - toM(nowHM()) + toM(x.e) : minsTo(endOf(x.s, x.e)));
const endLabel = (x) => (x.ov ? "翌" + x.e : endOf(x.s, x.e));
const dur = (m) => (m >= 60 ? Math.floor(m / 60) + "時間" + (m % 60 ? (m % 60) + "分" : "") : m + "分");
const firstOf = (ds, ix) =>
  itemsOn(ds, ix).filter((x) => x.kind !== "task" && !x.cancelled && x.s && !x.allday && !(x.lst && x.s === "00:00"))[0];
let lastNowH = "";
function rNow() {
  const td = today(),
    el = $("#nowbar");
  if (isSchedMode()) {
    const sc = curSched(),
      its = sc ? schedItemsOn(td, sc) : [],
      now = nowHM(),
      cur = its.filter((x) => x.start <= now && now < schedEnd(x)),
      nx = its.find((x) => x.start > now),
      parts = [];
    cur.forEach((x) => {
      const en = schedEnd(x),
        a = toM(x.start),
        b = toM(en),
        p = Math.max(0, Math.min(100, Math.round(((toM(now) - a) / Math.max(1, b - a)) * 100)));
      parts.push(
        html`<a href="#today" data-ag="0" class="nb cur"><i class="pg" style="--p:${p}%"></i><b>進行中</b><span class="nt">${x.title}</span><span class="nm">${x.start}〜${en}・終了まで${dur(b - toM(now))}</span></a>`,
      );
    });
    if (nx)
      parts.push(
        html`<a href="#today" data-ag="0" class="nb"><b>次</b><span class="nt">${nx.title}</span><span class="nm">${nx.start}から・開始まで${dur(minsTo(nx.start))}</span></a>`,
      );
    else if (!cur.length && sc && curView() !== "today") {
      const tm = addD(td, 1),
        f = schedItemsOn(tm, sc)[0];
      if (f)
        parts.push(
          html`<a href="#today" data-ag="1" class="nb tmr"><b>明日</b><span class="nt">${f.title}</span><span class="nm">${jd(tm)} ${f.start}から・開始まで${dur(minsToNextDay(f.start))}</span></a>`,
        );
    }
    const nextH = String(html`${parts}`);
    if (lastNowH !== nextH) {
      el.innerHTML = nextH;
      lastNowH = nextH;
    }
    el.hidden = !parts.length;
    return;
  }
  const all = itemsOn(td) /* 今日の項目は1回だけ組み立てる */,
    it = all.filter((x) => x.kind !== "task" && x.s && !x.allday && !x.cancelled);
  const cur = it.filter((x) => isNow(td, x.s, x.e)),
    nx = it.filter((x) => x.s > nowHM())[0],
    due = S.tasks.filter((t) => !t.done && t.due === td && (t.time || "23:59") > nowHM()).sort(byDue)[0];
  const pg = (x) => {
    if (x.rng) return "";
    const a = toM(x.s),
      b = x.ov ? 1440 + toM(x.e) : toM(endOf(x.s, x.e)),
      p = Math.max(0, Math.min(100, Math.round(((toM(nowHM()) - a) / Math.max(1, b - a)) * 100)));
    return html`<i class="pg" style="--p:${p}%"></i>`;
  };
  const od = S.tasks
    .filter((t) => !t.done && (t.due < td || (t.due === td && (t.time || "23:59") <= nowHM())))
    .sort(byDue);
  const parts = [];
  if (od.length)
    parts.push(
      html`<a href="#tasks" class="nb hot"><b>期限切れ</b><span class="nt">${od[0].title}${od.length > 1 ? " ほか" + (od.length - 1) + "件" : ""}</span><span class="nm">${jd(od[0].due)} ${od[0].time || "23:59"}</span></a>`,
    );
  all
    .filter((x) => x.kind === "event" && (!x.s || x.allday))
    .forEach((x) =>
      parts.push(html`<a href="#today" data-ag="0" class="nb"><b>今日</b><span class="nt">${x.title}</span><span class="nm">${x.rng || "終日"}</span></a>`),
    );
  cur.forEach((x) =>
    parts.push(
      html`<a href="#today" data-ag="0" class="nb cur">${pg(x)}<b>進行中</b><span class="nt">${x.title}</span><span class="nm">${
        x.rng ? x.rng : x.s + "〜" + endLabel(x) + "・終了まで" + dur(leftEndM(x))
      }</span></a>`,
    ),
  );
  if (nx)
    parts.push(
      html`<a href="#today" data-ag="0" class="nb"><b>次</b><span class="nt">${nx.title}</span><span class="nm">${nx.s}から・開始まで${dur(minsTo(nx.s))}</span></a>`,
    );
  else if (!cur.length && curView() !== "today") {
    const tm = addD(td, 1),
      f = firstOf(tm);
    if (f)
      parts.push(
        html`<a href="#today" data-ag="1" class="nb tmr"><b>明日</b><span class="nt">${f.title}</span><span class="nm">${jd(tm)} ${f.s}から・開始まで${dur(minsToNextDay(f.s))}</span></a>`,
      );
  }
  if (due && minsTo(due.time || "23:59") <= 360)
    parts.push(
      html`<a href="#tasks" class="nb hot"><b>締切</b><span class="nt">${due.title}</span><span class="nm">${due.time || "23:59"}締切・残り${dur(minsTo(due.time || "23:59"))}</span></a>`,
    );
  const nextH = String(html`${parts}`);
  if (lastNowH !== nextH) {
    el.innerHTML = nextH;
    lastNowH = nextH;
  }
  el.hidden = !parts.length;
}
