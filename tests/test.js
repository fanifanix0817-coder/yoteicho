/* 予定帳の動作テスト。今日を 2026-12-02(水) 10:50（日本時間）に固定し、壊れやすい処理とデータ保護の要点を確かめる。
   実行：npm install のあと npm test（TZ=Asia/Tokyo で動かす） */
const fs = require("fs"), path = require("path"), { JSDOM, VirtualConsole } = require("jsdom");
const dir = path.join(__dirname, "..", "dist", "public");
const FIX = Date.UTC(2026, 11, 2, 1, 50); // 2026-12-02 10:50 JST
const mock = `<script>(()=>{const R=Date;class D extends R{constructor(...a){a.length?super(...a):super(${FIX})}static now(){return ${FIX}}}window.Date=D;window.__YT=true})()</script>`;
const app = fs.readFileSync(path.join(dir, "app.js"), "utf8");
const html = fs.readFileSync(path.join(dir, "index.html"), "utf8")
  .replace(/<link rel="stylesheet" href="style\.css(?:\?[^"]*)?"\s*\/?>/, "")
  .replace(/<script src="app\.js(?:\?[^"]*)?"><\/script>/, () => mock + "<script>" + app + "</script>");
const errors = [];
const vc = new VirtualConsole();
vc.on("jsdomError", (e) => { if (!/getContext|Not implemented: HTMLCanvas/.test(e.message)) errors.push(e.message); });
const dom = new JSDOM(html, { runScripts: "dangerously", pretendToBeVisual: true, url: "https://example.test/", virtualConsole: vc });
let pass = 0, fail = 0;
const eq = (name, got, want) => {
  const g = JSON.stringify(got), w = JSON.stringify(want);
  if (g === w) pass++; else { fail++; console.log("NG  " + name + "\n    得た値: " + g + "\n    期待値: " + w); }
};
setTimeout(async () => {
  const T = dom.window.__YT, doc = dom.window.document;
  if (!T || typeof T !== "object") { console.log("NG  テスト用の入口が見つからない"); process.exit(1); }

  // 祝日・日付・時刻・URLリンク化・HTMLエスケープ
  const h26 = T.holidays(2026), h27 = T.holidays(2027);
  eq("祝日計算と範囲外ガード", [
    h26["2026-09-22"], h26["2026-05-06"], h27["2027-03-21"], h27["2027-03-22"], h27["2027-01-11"],
    T.holidays(NaN), T.holidays(1900),
  ], ["国民の休日", "振替休日", "春分の日", "振替休日", "成人の日", {}, {}]);
  eq("実在日付・時刻・終了時刻フォールバック", [
    ["2026-02-28", "2026-02-29", "2028-02-29", "2026-02-31"].map((d) => T.reD.test(d)),
    ["00:00", "23:59", "24:00", "9:00"].map((t) => T.reT.test(t)),
    [T.endOf("22:00", "01:00"), T.endOf("10:00", "10:00"), T.endOf("10:00", "")],
  ], [[true, false, true, false], [true, true, false, false], ["24:00", "10:00", "11:00"]]);
  eq("htmlテンプレートのエスケープとraw", [
    String(T.html`<b title="${'"x"'}">${"<i>&"}</b>`),
    String(T.html`<ul>${["a<", "b"].map((x) => T.html`<li>${x}</li>`)}${null}${false}${0}</ul>`),
    String(T.html`${T.raw("<br>")}`),
  ], ['<b title="&quot;x&quot;">&lt;i&gt;&amp;</b>', "<ul><li>a&lt;</li><li>b</li>0</ul>", "<br>"]);
  const links = (t) => [...String(T.lk(t)).matchAll(/href="([^"]*)"/g)].map((m) => m[1]);
  eq("URLリンク化（句読点・括弧・エスケープ・ホストなし拒否）", [
    links("見て https://example.com/a。 (https://example.com/b) https://ja.wikipedia.org/wiki/A_(B)"),
    String(T.lk("<b> https://example.com/?a=1&b=2")),
    links("https://. (https://)"),
  ], [
    ["https://example.com/a", "https://example.com/b", "https://ja.wikipedia.org/wiki/A_(B)"],
    '&lt;b&gt; <a href="https://example.com/?a=1&amp;b=2" target="_blank" rel="noopener noreferrer">https://example.com/?a=1&amp;b=2</a>',
    [],
  ]);

  // 試験日・隔週・日またぎ・複数日予定・週の始まり
  eq("試験判定と複数日試験の休み判定", [
    T.isExam({ title: "試験：化学" }), T.isExam({ title: "試験対策ゼミ" }),
    T.isExam({ title: "x", exam: true }), T.isExam({ title: "試験：x", exam: false }),
  ], [true, false, true, false]);
  T.S.events.push({ id: "ex2", title: "試験：集中", date: "2026-12-14", endDate: "2026-12-15", start: "", end: "" });
  eq("試験日と前日は休み（複数日含む）", ["2026-12-13", "2026-12-14", "2026-12-15", "2026-12-16"].map((d) => Object.keys(T.classDay(d))[0]), ["pre", "exam", "exam", "term"]);
  T.S.events = T.S.events.filter((e) => e.id !== "ex2");

  const bi = { title: "b", date: "2026-12-04", repeat: "biweekly" };
  eq("隔週くり返しの判定", [T.evOn(bi, "2026-12-04"), T.evOn(bi, "2026-12-11"), T.evOn(bi, "2026-12-18")], [true, false, true]);

  T.S.events.push({ id: "ov1", title: "夜の作業", date: "2026-12-10", start: "22:00", end: "02:00" });
  eq("日またぎ予定（当日・翌日・翌々日・.ics）", [
    T.itemsOn("2026-12-10").filter((x) => x.id === "ov1").map((x) => [x.s, T.endOf(x.s, x.e)]),
    T.itemsOn("2026-12-11").filter((x) => x.id === "ov1").map((x) => [x.s, x.e]),
    T.itemsOn("2026-12-12").filter((x) => x.id === "ov1").length,
    T.icsText({ ev: true, tk: false, cl: false }).text.split("\r\n").filter((l) => /^DT(START|END);TZID=Asia\/Tokyo:2026121[01]T(22|02)/.test(l)),
  ], [[["22:00", "24:00"]], [["00:00", "02:00"]], 0, ["DTSTART;TZID=Asia/Tokyo:20261210T220000", "DTEND;TZID=Asia/Tokyo:20261211T020000"]]);
  T.S.events = T.S.events.filter((e) => e.id !== "ov1");

  {
    const savedEv = T.S.events;
    T.S.events = [
      { id: "m1", title: "合宿", date: "2026-12-01", endDate: "2026-12-02", start: "10:00", end: "15:00" },
      { id: "ov2", title: "深夜作業", date: "2026-12-02", start: "09:00", end: "02:00" },
    ];
    T.rNow();
    const nb = doc.querySelector("#nowbar").textContent;
    eq("複数日最終日・日またぎ進行中・単日終了のみ補正", [
      T.itemsOn("2026-12-02").find((x) => x.id === "m1").allday,
      String(T.miniHTML("2026-12-02")).includes("〜15:00"),
      nb.includes("09:00〜翌02:00") && nb.includes("終了まで15時間10分"),
      T.fixEv({ date: "2026-12-02", start: "", end: "15:00" }).end,
    ], [false, true, true, ""]);
    T.S.events = [
      { id: "g1", title: "朝", date: "2026-12-02", start: "09:00", end: "10:00" },
      { id: "g2", title: "午後", date: "2026-12-02", start: "13:00", end: "14:00" },
    ];
    const h = String(T.agendaHTML("2026-12-02", { gaps: true }));
    eq("空き時間は現在時刻線より後に並ぶ", h.indexOf('class="nowl"') >= 0 && h.indexOf('class="nowl"') < h.indexOf('class="gap"'), true);
    T.S.events = savedEv;
  }

  {
    const wt = () => doc.querySelector("#wt").textContent;
    T.rWeek();
    const sun = [T.wkOf(new Date()).getDay(), wt()];
    T.S.cfg = Object.assign({}, T.S.cfg, { wstart: "1" });
    T.rWeek();
    const mon = wt();
    T.S.cfg = Object.assign({}, T.S.cfg, { wstart: "0" });
    T.rWeek();
    eq("週の始まり切替（日曜⇔月曜）", [sun, mon], [[0, "11/29(日) 〜 12/5(土)"], "11/30(月) 〜 12/6(日)"]);
  }

  // 授業の色割り当て・移行
  {
    const D = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"];
    const old = T.norm({ v: 2, cfg: { ai: "off", chips: true, hol: true }, terms: [{ id: "q", name: "Q", start: "2026-10-01", end: "2026-12-31", classes: { "mon-1": { name: "A", color: "#e0452b" }, "mon-2": { name: "B", color: "#3d5afe" } } }] });
    eq("旧版データ移行（版更新・不要設定削除・旧色置換）", [
      old.v, "ai" in old.cfg, "chips" in old.cfg, old.cfg.hol,
      old.terms[0].classes["mon-1"].color !== "#e0452b",
      old.terms[0].classes["mon-2"].color !== "#3d5afe",
    ], [T.DATA_V, false, false, true, true, true]);
    const saved = T.S.terms, tm = { id: "z", name: "Z", start: "2027-04-01", end: "2027-07-31", classes: {} };
    T.S.terms = [tm];
    let i = 0;
    D.slice(0, 6).forEach((d) => [1, 2, 3, 4, 5, 6].forEach((p) => {
      const n = "科目" + (i++ % 20), k = d + "-" + p;
      tm.classes[k] = { name: n, color: T.bestColor(tm, k, n) };
    }));
    Object.values(tm.classes).forEach((c) => { if (c.name === "科目0") { c.color = T.COLS[0]; c.pick = true; } });
    Object.values(tm.classes).forEach((c) => { if (c.name === "科目1") c.color = T.COLS[0]; });
    T.autoColor([tm]);
    eq("色の自動配置：同じ科目は同色・手動色は維持し隣接衝突を回避", [
      new Set(Object.values(tm.classes).filter((c) => c.name === "科目3").map((c) => c.color)).size,
      tm.classes["mon-1"].color,
      tm.classes["mon-2"].color !== T.COLS[0],
    ], [1, T.COLS[0], true]);
    T.S.terms = saved;
  }

  // 壊れたデータ・不正キー・非破壊norm・掃除・課題期限切れ
  {
    const bad = JSON.parse('{"tasks":[{"title":"x","due":""},{"id":123,"title":"ok","due":"2026-12-01","time":"99"}],"events":[null,{"title":"e","date":"bad"},{"title":"rep","date":"2026-12-01","repeat":"weekly","skip":"bad"}],"off":{"__proto__":{"polluted":1},"bad":"x","2026-12-01":"休"},"swap":{"2026-12-02":"invalid","2026-12-03":"mon"},"exam":["bad","2026-12-04"],"ovr":[],"att":[],"terms":[null,{"id":"q|bad","name":"Q1","start":"2026-12-31","end":"2026-10-01","classes":{"mon-1":{"name":"constructor","color":"#f00;background:url(x)"},"bad-slot":{"name":"B","color":"#ff3b30"}}}]}');
    const snapIn = JSON.stringify(bad), n = T.norm(bad);
    eq("norm：不正データ無害化・逆転期間補正・非破壊", [
      JSON.stringify(bad) === snapIn,
      n.tasks.length, n.tasks[0].id, n.tasks[0].time,
      n.events.length, n.events[0].skip,
      Array.isArray(n.ovr), Object.prototype.hasOwnProperty.call(n.off, "__proto__"),
      n.terms[0].id.includes("|"), n.terms[0].start, n.terms[0].end,
      n.terms[0].classes["mon-1"].color, "bad-slot" in n.terms[0].classes,
    ], [true, 1, "123", "23:59", 1, [], false, false, false, "2026-10-01", "2026-12-31", T.COLS[0], false]);

    const t0 = T.S.terms[0], ds = t0.start;
    t0.classes["wed-1"] = { name: "物理", color: "#ff3b30" };
    t0.classes["thu-1"] = { name: "物理", color: "#ff3b30" };
    T.S.att["物理"] = { a: 2, l: 1, max: 5 };
    T.S.ovr[ds + "|wed-1"] = { cancel: true };
    T.S.ovr[ds + "|tue-6"] = { cancel: true };
    eq("不要ovr掃除", T.pruneOvr(), 1);
    T.openMd("class", t0.id + "|wed-1", null, { edit: true });
    doc.querySelector("#f-title").value = "物理演習";
    doc.querySelector("#md").dispatchEvent(new dom.window.Event("submit", { cancelable: true }));
    T.S.att["物理演習"].a = 4;
    eq("同名科目の一部改名で出欠オブジェクトを共有しない", [T.S.att["物理"].a, T.S.att["物理演習"].a], [2, 4]);
    T.openMd("class", t0.id + "|wed-1", null, { edit: true });
    T.del();
    eq("授業削除でovrも掃除される", Object.keys(T.S.ovr).includes(ds + "|wed-1"), false);
    delete t0.classes["thu-1"];
    delete T.S.att["物理"];
    delete T.S.att["物理演習"];

    const savedT = T.S.tasks;
    T.S.tasks = [
      { id: "ovt", title: "朝の課題", due: "2026-12-02", time: "09:00", done: false },
      { id: "tdt", title: "夕方の課題", due: "2026-12-02", time: "17:00", done: false },
    ];
    T.rTasks();
    const grps = [...doc.querySelectorAll("#tl .grp")].map((el) => el.textContent);
    eq("当日時刻超過は期限切れグループ", grps, ["期限切れ（1）", "今日（1）"]);
    T.openMd("task", "tdt");
    doc.querySelector("#f-done").click();
    const afterDone = [T.S.tasks[1].done, !!doc.querySelector("#toast").inert];
    T.closeMd();
    const afterCloseInert = !!doc.querySelector("#toast").inert;
    doc.querySelector("#undo").click();
    eq("モーダル表示中はトーストもinertで閉じ込め、閉じた後に元に戻せる", [afterDone, afterCloseInert, T.S.tasks[1].done], [
      [true, true],
      false,
      false,
    ]);
    T.S.tasks = savedT;
  }

  // Gist 同期（競合検知・不正JSON拒否・UTF-8 keepalive・送信中再送・自動pull保護）
  {
    eq("Gist URLのID抽出", [
      T.parseGistId("https://gist.github.com/user/abc123/"),
      T.parseGistId("https://gist.github.com/user/abc123#file-yoteicho-json"),
    ], ["abc123", "abc123"]);
    const calls = [];
    let remoteUpd = 1000, holdPatch = null, remotePayload = null;
    dom.window.fetch = async (url, opt) => {
      calls.push({ method: opt.method, keepalive: opt.keepalive });
      if (opt.method === "GET")
        return { ok: true, status: 200, json: async () => ({ files: { "yoteicho.json": { content: JSON.stringify(remotePayload || { v: T.DATA_V, updatedAt: remoteUpd, tasks: [] }) } } }) };
      if (holdPatch) { const p = holdPatch; holdPatch = null; await p; }
      return { ok: true, status: 200, json: async () => ({ id: "g1" }) };
    };
    T.gset({ tok: "tok1", id: "g1", base: 900, auto: true });
    T.S.updatedAt = 1005;
    await T.gPush(false);
    eq("Gist 競合検知で上書きしない", calls.map((c) => c.method), ["GET"]);

    remotePayload = {};
    const beforeEv = T.S.events.length;
    await T.gPull(false);
    eq("Gist 不正JSON拒否", T.S.events.length, beforeEv);
    remotePayload = null;

    calls.length = 0;
    await T.gapi("PATCH", "/gists/g1", { s: "あ".repeat(25000) });
    await T.gapi("PATCH", "/gists/g1", { s: "abc" });
    eq("Gist keepalive UTF-8バイト判定", calls.map((c) => c.keepalive), [false, true]);

    calls.length = 0;
    remoteUpd = 900;
    let release;
    holdPatch = new Promise((r) => (release = r));
    const p1 = T.gPush(false);
    await new Promise((r) => setTimeout(r, 20));
    T.S.updatedAt = 1010;
    T.gPush(false);
    release();
    await p1;
    await new Promise((r) => setTimeout(r, 20));
    eq("Gist 送信中の変更を再送", calls.filter((c) => c.method === "PATCH").length, 2);

    let releaseGet;
    const holdGet = new Promise((r) => (releaseGet = r));
    dom.window.fetch = async () => {
      await holdGet;
      return { ok: true, status: 200, json: async () => ({ files: { "yoteicho.json": { content: JSON.stringify({ v: T.DATA_V, updatedAt: Date.now() + 99999, events: [{ id: "rem1", title: "リモート", date: "2026-12-02" }], tasks: [] }) } } }) };
    };
    const pullP = T.gPull(true);
    T.S.events.push({ id: "loc1", title: "編集中ローカル", date: "2026-12-02" });
    T.save();
    releaseGet();
    await pullP;
    eq("Gist 自動pull中のローカル編集を保護", [T.S.events.some((e) => e.id === "loc1"), T.S.events.some((e) => e.id === "rem1")], [true, false]);
    T.S.events = T.S.events.filter((e) => e.id !== "loc1");
    T.gset({ tok: "", id: "", auto: false });
  }

  // .ics の改行・75バイト折り返し・インジェクション対策
  {
    const savedAl = T.S.cfg.al1;
    T.S.tasks.push({ id: "t1\r\nINJECT:1", title: "とても長い件名の課題".repeat(6), note: "a\rb", due: "2026-12-10", time: "17:00", done: false });
    T.S.cfg.al1 = "-P1D\r\nBAD:1";
    const icsRaw = T.icsText({ ev: true, tk: true, cl: false }).text, ics = icsRaw.split("\r\n");
    eq(".ics 折り返し・整合性・改行無害化", [
      Math.max(...ics.map((l) => Buffer.byteLength(l))) <= 75,
      ics.filter((l) => l === "BEGIN:VEVENT").length === ics.filter((l) => l === "END:VEVENT").length,
      icsRaw.includes("INJECT:1"), icsRaw.includes("BAD:1"), icsRaw.includes("a\\nb"),
    ], [true, true, false, false, true]);
    T.S.tasks = T.S.tasks.filter((t) => !t.id.startsWith("t1\r\n"));
    T.S.cfg.al1 = savedAl;
  }

  // タイムスケジュールモード：正規化・重なり配置・モード切替とデータ保持・.ics・JSONマージ
  {
    const savedS = JSON.parse(JSON.stringify(T.S));
    const nsc = T.norm({
      v: 5,
      schedules: [{
        id: "bad|id", name: "合宿", start: "2026-12-04", end: "2026-12-02",
        items: [
          { id: "i1", date: "2026-12-02", start: "10:00", end: "11:30", title: "開会式", place: "ホール", color: "#0a7cff" },
          { id: "i2", date: "2026-12-02", start: "10:30", end: "12:00", title: "分科会", color: "invalid" },
          { id: "i3", date: "2026-12-02", start: "13:00", end: "14:00", title: "発表" },
          { id: "ng", date: "2026-12-02", start: "99:99", end: "10:00", title: "不正" },
        ],
      }],
    });
    const lay = T.layoutDayBlocks(T.schedItemsOn("2026-12-02", nsc.schedules[0]));
    eq("タイムスケジュール正規化と重なり横並び配置", [
      nsc.schedules[0].id.includes("|"), nsc.schedules[0].start, nsc.schedules[0].end,
      nsc.schedules[0].items.length, nsc.schedules[0].items[1].color,
      lay.map((b) => [b.it.id, b.col, b.cols]),
    ], [false, "2026-12-02", "2026-12-04", 3, "", [["i1", 0, 2], ["i2", 1, 2], ["i3", 0, 1]]]);

    T.S = T.norm({
      v: 5,
      cfg: { mode: "schedule", schedId: "ev1" },
      events: [{ id: "re1", title: "通常予定", date: "2026-12-02", start: "10:00", end: "11:00" }],
      tasks: [{ id: "rt1", title: "通常課題", due: "2026-12-02", time: "12:00", done: false }],
      terms: [{ id: "t1", name: "3Q", start: "2026-10-01", end: "2026-12-31", classes: { "wed-2": { name: "通常授業", color: "#ff3b30" } } }],
      schedules: [{
        id: "ev1", name: "冬合宿", start: "2026-12-02", end: "2026-12-04",
        items: [
          { id: "s1", date: "2026-12-02", start: "10:00", end: "11:30", title: "開会式", place: "ホール" },
          { id: "s2", date: "2026-12-02", start: "13:00", end: "14:00", title: "発表" },
          { id: "s3", date: "2026-12-03", start: "09:00", end: "11:00", title: "実習" },
        ],
      }],
    });
    T.route();
    T.rWeek();
    T.rSched();
    const nb = doc.querySelector("#nowbar").textContent, agVt = doc.querySelector("#ag-vt").textContent;
    eq("スケジュールモードは通常項目を隠しバーチカル描画する", [
      doc.body.dataset.mode,
      nb.includes("進行中") && nb.includes("開会式") && !nb.includes("通常"),
      agVt.includes("開会式") && !agVt.includes("通常"),
      doc.querySelectorAll("#wk-vt .vt-col").length,
      doc.querySelectorAll("#sc-body .vt-col").length,
    ], ["schedule", true, true, 7, 3]);

    // モード往復でも双方のデータを保持し、.ics・JSONマージも機能する
    T.S.cfg = Object.assign({}, T.S.cfg, { mode: "timetable" });
    T.route();
    T.importJSON(JSON.stringify({
      v: 5,
      events: [{ id: "re1", title: "重複", date: "2026-12-02" }],
      schedules: [{ id: "ev1", name: "冬合宿", start: "2026-12-02", end: "2026-12-04", items: [{ id: "s1", date: "2026-12-02", start: "10:00", end: "11:30", title: "重複" }, { id: "s9", date: "2026-12-04", start: "15:00", end: "16:00", title: "閉会式" }] }],
    }));
    doc.querySelector("#f-alt").click();
    const scIcs = T.icsText({ ev: false, tk: false, cl: false, sc: true });
    eq("モード復元・JSONマージ・.ics書き出し", [
      doc.body.dataset.mode,
      T.S.events.length, T.S.tasks.length, T.S.schedules[0].items.length,
      scIcs.cnt.sc, scIcs.text.includes("SUMMARY:閉会式"),
    ], ["timetable", 1, 1, 4, 4, true]);
    T.S = T.norm(savedS);
    T.route();
  }

  // 監査修正の回帰確認：モーダル不正入力の無言消去防止・31日超孤立防止・通知非対応行非表示・Gist手動上書き確認
  {
    const savedS = JSON.parse(JSON.stringify(T.S));
    T.openMd("event", null, "2026-12-10");
    doc.querySelector("#f-title").value = "検証予定";
    doc.querySelector("#f-edate").value = "2026-12-09";
    doc.querySelector("#md").dispatchEvent(new dom.window.Event("submit", { cancelable: true }));
    const rejectedBadEnd = !T.S.events.some((e) => e.title === "検証予定") && doc.querySelector("#f-edate").getAttribute("aria-invalid") === "true";
    doc.querySelector("#f-edate").value = "";
    doc.querySelector("#f-start").value = "";
    doc.querySelector("#f-end").value = "15:00";
    doc.querySelector("#md").dispatchEvent(new dom.window.Event("submit", { cancelable: true }));
    const rejectedNoStart = !T.S.events.some((e) => e.title === "検証予定") && doc.querySelector("#f-start").getAttribute("aria-invalid") === "true";
    T.closeMd();

    T.S.schedules = [{ id: "sc1", name: "短期", start: "2026-12-01", end: "2026-12-03", items: [] }];
    T.openMd("sched-item", null, "2026-12-01", { scId: "sc1" });
    doc.querySelector("#f-title").value = "遠すぎる予定";
    doc.querySelector("#f-date").value = "2027-02-01";
    doc.querySelector("#f-start").value = "10:00";
    doc.querySelector("#f-end").value = "11:00";
    doc.querySelector("#md").dispatchEvent(new dom.window.Event("submit", { cancelable: true }));
    const rejectedOrphan = T.S.schedules[0].items.length === 0 && doc.querySelector("#f-date").getAttribute("aria-invalid") === "true";
    T.closeMd();

    dom.window.fetch = async () => ({
      ok: true,
      status: 200,
      json: async () => ({ files: { "yoteicho.json": { content: JSON.stringify({ v: T.DATA_V, updatedAt: 2000, tasks: [] }) } } }),
    });
    T.gset({ tok: "tok1", id: "g1", base: 1000, auto: false });
    await T.gPush(false, true);
    const askedOverwrite = doc.querySelector("#ov").classList.contains("on") && doc.querySelector("#md-h").textContent.includes("新しく更新");
    T.closeMd();
    T.gset({ tok: "", id: "", auto: false });

    eq("無言消去・孤立・通知非対応行・手動上書き確認", [
      rejectedBadEnd,
      rejectedNoStart,
      rejectedOrphan,
      doc.querySelector("#notif-row").hidden,
      askedOverwrite,
    ], [true, true, true, true, true]);
    T.S = T.norm(savedS);
    T.route();
  }

  // レビュー指摘の回帰確認：版なしデータ保護・文字列真偽値・Gist競合/初回接続・容量不足時の控え保持・先頭空き・スケジュール保護・ICS・祝日・フォーカス
  {
    const savedS = JSON.parse(JSON.stringify(T.S));
    // 1. 版なしデータの読み込みと norm({}) の migrated フラグ
    const emptyNorm = T.norm({});
    const origLS = dom.window.localStorage.getItem("yoteicho-v1");
    dom.window.localStorage.setItem(
      "yoteicho-v1",
      JSON.stringify({
        tasks: [{ id: "old-t", title: "版なし課題", due: "2026-12-10", done: "false" }],
        events: [{ id: "old-e", title: "版なし予定", date: "2026-12-10", imp: "false", exam: "false" }],
      }),
    );
    T.S = T.norm({});
    T.localLoad();
    const loadedNoV = [
      !!emptyNorm.migrated,
      T.S.v,
      T.S.tasks.length,
      T.S.tasks[0] && T.S.tasks[0].done,
      T.S.events.length,
      T.S.events[0] && T.S.events[0].imp,
      T.S.events[0] && T.S.events[0].exam,
    ];
    if (origLS == null) dom.window.localStorage.removeItem("yoteicho-v1");
    else dom.window.localStorage.setItem("yoteicho-v1", origLS);
    eq("版なしデータ読み込み・不要migrated抑止・文字列真偽値正規化", loadedNoV, [
      false,
      T.DATA_V,
      1,
      false,
      1,
      false,
      false,
    ]);

    // 2. Gist 自動pullの競合保護（remAt > locAt > base でも上書きしない＋ヘッダーにエラー表示）・初回接続保護
    T.S = T.norm({
      v: T.DATA_V,
      updatedAt: 1500,
      events: [{ id: "locA", title: "ローカル編集", date: "2026-12-02" }],
    });
    T.gset({ tok: "tok1", id: "g1", base: 1000, auto: true });
    dom.window.fetch = async () => ({
      ok: true,
      status: 200,
      json: async () => ({
        files: {
          "yoteicho.json": {
            content: JSON.stringify({
              v: T.DATA_V,
              updatedAt: 2000,
              events: [{ id: "remB", title: "リモート編集", date: "2026-12-02" }],
              tasks: [],
            }),
          },
        },
      }),
    });
    await T.gPull(true);
    const syncEl = doc.querySelector("#sync");
    const keptLocalOnConflict = [
      T.S.events.some((e) => e.id === "locA"),
      T.S.events.some((e) => e.id === "remB"),
      !syncEl.hidden && syncEl.classList.contains("err"),
    ];
    // 初回接続（base===0）でローカルにデータ（offのみでも非空）があれば自動上書きしない
    T.S = T.norm({ v: T.DATA_V, updatedAt: 100, off: { "2026-12-25": "休業" } });
    T.gset({ tok: "tok1", id: "g1", base: 0, auto: true });
    await T.gPull(true);
    const keptFirstConn = [
      T.S.off["2026-12-25"] === "休業",
      !T.S.events.some((e) => e.id === "remB"),
      !syncEl.hidden && syncEl.classList.contains("err"),
    ];
    T.gset({ tok: "", id: "", base: 0, auto: false });
    eq("Gist 自動pull競合保護・初回接続保護・ヘッダーエラー表示", [keptLocalOnConflict, keptFirstConn], [
      [true, false, true],
      [true, true, true],
    ]);

    // 3. 容量不足時に本体保存が最後まで失敗したら自動控えを復元する
    const snapVal = JSON.stringify([{ d: "2026-12-01", t: 1, data: { events: [], tasks: [] } }]);
    dom.window.localStorage.setItem("yoteicho-v1-snaps", snapVal);
    const proto = Object.getPrototypeOf(dom.window.localStorage);
    const origSet = proto.setItem;
    proto.setItem = function (k, v) {
      if (k === "yoteicho-v1") throw new Error("QuotaExceededError");
      return origSet.call(this, k, v);
    };
    try {
      T.localSave();
    } finally {
      proto.setItem = origSet;
    }
    eq("容量不足フォールバック失敗時に自動控えを復元", dom.window.localStorage.getItem("yoteicho-v1-snaps"), snapVal);

    // 4. スケジュール期間縮小拒否・31日最終日の翌日複製拒否・深夜帯の次スロット
    T.S = T.norm({
      v: T.DATA_V,
      cfg: { mode: "schedule", schedId: "sc31" },
      schedules: [
        {
          id: "sc31",
          name: "長期合宿",
          start: "2026-12-01",
          end: "2026-12-31",
          items: [
            { id: "it-last", date: "2026-12-31", start: "22:30", end: "23:30", title: "年越し準備" },
          ],
        },
      ],
    });
    T.openMd("sched-event", "sc31", null, { edit: true });
    doc.querySelector("#f-edate").value = "2026-12-20";
    doc.querySelector("#md").dispatchEvent(new dom.window.Event("submit", { cancelable: true }));
    const rejectedShrink = T.S.schedules[0].end === "2026-12-31" && doc.querySelector("#f-edate").getAttribute("aria-invalid") === "true";
    T.closeMd();
    T.openMd("sched-item", "sc31|it-last", null, { ds: "2026-12-31", edit: true });
    doc.querySelector("#f-dup-sc").click();
    const rejectedDup31 = T.S.schedules[0].items.length === 1;
    T.closeMd();
    const lateSlot = T.nextSchedSlot(T.S.schedules[0], "2026-12-31");
    eq("スケジュール期間縮小拒否・31日超複製拒否・深夜スロット非重複", [
      rejectedShrink,
      rejectedDup31,
      lateSlot.start >= "23:30" && lateSlot.end > lateSlot.start,
    ], [true, true, true]);

    // 5. 今日の先頭空き（現在時刻 10:50 〜 最初の予定 13:00）と4時間超の長時間空き抑止
    T.S = T.norm({
      v: T.DATA_V,
      events: [{ id: "only-pm", title: "午後ミーティング", date: "2026-12-02", start: "13:00", end: "14:00" }],
    });
    const gapHtml = String(T.agendaHTML("2026-12-02", { gaps: true }));
    T.S = T.norm({
      v: T.DATA_V,
      events: [{ id: "late-ev", title: "夜の予定", date: "2026-12-02", start: "18:00", end: "19:00" }],
    });
    const longGapHtml = String(T.agendaHTML("2026-12-02", { gaps: true }));
    eq("最初の予定より前の空き時間を表示し、4時間超の長い空白は抑止", [
      gapHtml.includes('class="gap"') && gapHtml.includes("10:50〜13:00"),
      longGapHtml.includes('class="gap"'),
    ], [true, false]);

    // 6. .ics 課題DTEND（1分後、23:59→翌日00:00）と日本語IDのUID一意性
    T.S = T.norm({
      v: T.DATA_V,
      tasks: [
        { id: "課題あ", title: "レポートA", due: "2026-12-10", time: "23:59", done: false },
        { id: "課題い", title: "レポートB", due: "2026-12-10", time: "17:00", done: false },
      ],
    });
    const icsLines = T.icsText({ ev: false, tk: true, cl: false }).text.split("\r\n");
    const uids = icsLines.filter((l) => l.startsWith("UID:"));
    eq(".ics 課題DTEND>DTSTART・日本語IDの一意UID", [
      icsLines.includes("DTSTART;TZID=Asia/Tokyo:20261210T235900"),
      icsLines.includes("DTEND;TZID=Asia/Tokyo:20261211T000000"),
      new Set(uids).size === 2 && !uids.includes("UID:t-@yoteicho"),
    ], [true, true, true]);

    // 7. 2020/2021年五輪祝日特例と2019年範囲外ガード
    const h20 = T.holidays(2020), h21 = T.holidays(2021);
    eq("祝日2020/2021五輪特例と範囲外", [
      h20["2020-07-23"],
      h20["2020-07-24"],
      h20["2020-08-10"],
      h21["2021-07-22"],
      h21["2021-07-23"],
      h21["2021-08-08"],
      h21["2021-08-09"],
      T.holidays(2019),
    ], ["海の日", "スポーツの日", "山の日", "海の日", "スポーツの日", "山の日", "振替休日", {}]);

    // 8. 課題完了時に閉じた<details>内へフォーカスが落ちない（2件時・最後の1件時・今日の迫っている締切）
    T.S = T.norm({
      v: T.DATA_V,
      tasks: [
        { id: "fk1", title: "課題1", due: "2026-12-03", time: "12:00", done: false },
        { id: "fk2", title: "課題2", due: "2026-12-04", time: "12:00", done: false },
      ],
    });
    dom.window.location.hash = "#tasks";
    T.route();
    const cb1 = doc.querySelector('#tl [data-chk="fk1"]');
    cb1.focus();
    cb1.checked = true;
    cb1.dispatchEvent(new dom.window.Event("change", { bubbles: true }));
    const activeAfterDone = doc.activeElement;
    // 最後の1件を完了→完了した課題のsummaryへ移りBODYに落ちない
    const cb2 = doc.querySelector('#tl [data-chk="fk2"]');
    cb2.focus();
    cb2.checked = true;
    cb2.dispatchEvent(new dom.window.Event("change", { bubbles: true }));
    const activeAfterLast = doc.activeElement;
    const doneAria = doc.querySelector('#tl [data-chk="fk2"]')?.getAttribute("aria-label") || "";
    // 今日画面「迫っている締切」の最後の1件完了でもBODYに落ちない
    T.S = T.norm({
      v: T.DATA_V,
      tasks: [{ id: "fk3", title: "課題3", due: "2026-12-03", time: "12:00", done: false }],
    });
    dom.window.location.hash = "#today";
    T.route();
    const cb3 = doc.querySelector('#soon [data-chk="fk3"]');
    cb3.focus();
    cb3.checked = true;
    cb3.dispatchEvent(new dom.window.Event("change", { bubbles: true }));
    const activeAfterSoonLast = doc.activeElement;
    eq("課題完了後のフォーカス維持（2件・最後の1件・今日画面）とaria-label切替", [
      !!activeAfterDone && activeAfterDone !== doc.body && activeAfterDone.getAttribute("data-chk") === "fk2",
      !!activeAfterLast && activeAfterLast.tagName === "SUMMARY",
      doneAria.includes("未完了に戻す"),
      !!activeAfterSoonLast && activeAfterSoonLast !== doc.body,
    ], [true, true, true, true]);

    // 9. 深夜23:50〜23:59の次スロット・ダイアログ表示中の自動pull抑止・クオーター名のみの非空判定・開始=終了予定の.icsとフォーム拒否
    const scLate = {
      id: "scL",
      name: "深夜",
      start: "2026-12-02",
      end: "2026-12-02",
      items: [{ id: "il1", date: "2026-12-02", start: "23:50", end: "23:59", title: "終了間際" }],
    };
    const scLate2 = {
      id: "scL2",
      name: "深夜2",
      start: "2026-12-02",
      end: "2026-12-02",
      items: [{ id: "il2", date: "2026-12-02", start: "23:00", end: "23:55", title: "少し余白" }],
    };
    T.S = T.norm({
      v: T.DATA_V,
      updatedAt: 500,
      terms: [{ id: "t1", name: "秋クオーター", start: "2026-10-01", end: "2026-12-31", classes: {} }],
      events: [{ id: "same1", title: "同時刻予定", date: "2026-12-05", start: "10:00", end: "10:00" }],
    });
    const sameIcs = T.icsText({ ev: true, tk: false, cl: false }).text.split("\r\n");
    T.openMd("event", null, "2026-12-05");
    doc.querySelector("#f-title").value = "同時刻入力";
    doc.querySelector("#f-start").value = "10:00";
    doc.querySelector("#f-end").value = "10:00";
    doc.querySelector("#md").dispatchEvent(new dom.window.Event("submit", { cancelable: true }));
    const rejectedSameTime = !T.S.events.some((e) => e.title === "同時刻入力");
    // ダイアログを開いたまま自動pullしてもSを上書きしない
    T.gset({ tok: "tok1", id: "g1", base: 500, auto: true });
    dom.window.fetch = async () => ({
      ok: true,
      status: 200,
      json: async () => ({
        files: {
          "yoteicho.json": {
            content: JSON.stringify({
              v: T.DATA_V,
              updatedAt: 9999,
              events: [{ id: "remDlg", title: "編集中リモート", date: "2026-12-05" }],
              tasks: [],
            }),
          },
        },
      }),
    });
    await T.gPull(true);
    const blockedDuringDlg = !T.S.events.some((e) => e.id === "remDlg");
    T.closeMd();
    // クオーター名を変更しただけの端末は初回接続（base===0）で空扱いされず上書きされない
    T.S.events = [];
    T.gset({ tok: "tok1", id: "g1", base: 0, auto: true });
    await T.gPull(true);
    const keptRenamedTerm = T.S.terms[0].name === "秋クオーター" && !T.S.events.some((e) => e.id === "remDlg");
    T.gset({ tok: "", id: "", base: 0, auto: false });
    const cssText = fs.readFileSync(path.join(dir, "style.css"), "utf8");
    eq("深夜スロット非重複・開始=終了の.ics/拒否・編集中pull抑止・クオーター名非空・[hidden]CSS", [
      T.nextSchedSlot(scLate, "2026-12-02"),
      T.nextSchedSlot(scLate2, "2026-12-02"),
      sameIcs.includes("DTSTART;TZID=Asia/Tokyo:20261205T100000") && sameIcs.includes("DTEND;TZID=Asia/Tokyo:20261205T100100"),
      rejectedSameTime,
      blockedDuringDlg,
      keptRenamedTerm,
      /\[hidden\]\s*\{\s*display:\s*none\s*!important;/.test(cssText),
    ], [
      { start: "", end: "" },
      { start: "23:55", end: "23:59" },
      true,
      true,
      true,
      true,
      true,
    ]);

    // 10. 今回のレビュー指摘 1〜14 の回帰テスト
    // 10-1. 授業編集モーダル内の課題ボタン・課題行遷移と確認キャンセルでの未保存入力保護
    T.S = T.norm({
      v: T.DATA_V,
      terms: [
        {
          id: "t1",
          name: "Q1",
          start: "2026-10-01",
          end: "2026-12-31",
          classes: { "mon-1": { name: "解析学", room: "101", teacher: "山田", memo: "", color: "#2f6fd6" } },
        },
      ],
      tasks: [{ id: "ct1", title: "解析レポート", course: "解析学", due: "2026-12-10", time: "23:59", done: false }],
      schedules: [
        {
          id: "sc1",
          name: "合宿",
          start: "2026-12-10",
          end: "2026-12-12",
          items: [{ id: "si1", date: "2026-12-10", start: "22:00", end: "24:00", title: "夜企画" }],
        },
      ],
    });
    T.openMd("class", "t1|mon-1", null, { edit: true });
    doc.querySelector("#f-room").value = "変更中202";
    doc.querySelector("#f-memo").value = "電卓持参";
    doc.querySelector('#md [data-new="task"]').click();
    const openedSubTask = doc.querySelector("#md-h").textContent.includes("課題を追加");
    doc.querySelector("#f-x").click();
    const restoredAfterNew = [doc.querySelector("#f-room")?.value, doc.querySelector("#f-memo")?.value];
    doc.querySelector('#md [data-k="task"][data-id="ct1"]').click();
    doc.querySelector("#f-x").click();
    const restoredAfterView = [doc.querySelector("#f-room")?.value, doc.querySelector("#f-memo")?.value];
    T.closeMd(true);
    // タイムスケジュールイベント削除の確認キャンセルで編集中の名前が戻る
    T.openMd("sched-event", "sc1", null, { edit: true });
    doc.querySelector("#f-title").value = "合宿（編集中）";
    doc.querySelector("#f-del").click();
    const confirmShown = doc.querySelector("#md-h").textContent.includes("削除しますか");
    doc.querySelector("#f-x").click();
    const restoredSchedEv = doc.querySelector("#f-title")?.value;
    T.closeMd(true);
    eq("モーダル子遷移・削除確認キャンセルで未保存入力が保持される", [
      openedSubTask,
      restoredAfterNew,
      restoredAfterView,
      confirmShown,
      restoredSchedEv,
    ], [true, ["変更中202", "電卓持参"], ["変更中202", "電卓持参"], true, "合宿（編集中）"]);

    // 10-2. タイムスケジュール項目の 24:00 が編集保存で 23:59 に丸められない
    T.openMd("sched-item", "sc1|si1", null, { edit: true });
    const e24Checked = !!doc.querySelector("#f-e24")?.checked;
    doc.querySelector("#md").dispatchEvent(new dom.window.Event("submit", { cancelable: true }));
    const kept24 = T.S.schedules[0].items[0].end;
    eq("タイムスケジュール終了時刻24:00が編集保存で保持される", [e24Checked, kept24], [true, "24:00"]);

    // 10-3. 一覧のその場編集で開始時刻=終了時刻・開始空で終了時刻のみを拒否（モーダルと統一）
    T.S = T.norm({
      v: T.DATA_V,
      events: [
        { id: "le1", title: "会議", date: "2026-12-05", start: "10:00", end: "11:00" },
        { id: "le2", title: "終日予定", date: "2026-12-06", start: "", end: "" },
      ],
    });
    dom.window.location.hash = "#list";
    T.route();
    doc.querySelector("#l-edit").click();
    const le1End = doc.querySelector('#lt tr[data-id="le1"] [data-f="e"]');
    le1End.value = "10:00";
    le1End.dispatchEvent(new dom.window.Event("change", { bubbles: true }));
    const le2End = doc.querySelector('#lt tr[data-id="le2"] [data-f="e"]');
    le2End.value = "15:00";
    le2End.dispatchEvent(new dom.window.Event("change", { bubbles: true }));
    eq("一覧編集でも開始=終了・開始空の終了時刻を拒否", [
      T.S.events.find((e) => e.id === "le1").end,
      le1End.value,
      T.S.events.find((e) => e.id === "le2").end,
      le2End.value,
    ], ["11:00", "11:00", "", ""]);
    doc.querySelector("#l-edit").click();

    // 10-4. 初回Gist接続で期間変更のみのクオーターは空判定されず、真に空の手動取り込みではundoを出さない
    T.S = T.norm({});
    T.S.terms[0].start = "2026-04-01";
    T.S.terms[0].end = "2026-06-30";
    const emptyAfterPeriodEdit = T.gLocalEmpty();
    T.gset({ tok: "tok1", id: "g1", base: 0, auto: true });
    dom.window.fetch = async () => ({
      ok: true,
      status: 200,
      json: async () => ({
        updated_at: "2026-12-02T01:55:00Z",
        files: {
          "yoteicho.json": {
            content: JSON.stringify({
              v: T.DATA_V,
              updatedAt: 9999,
              events: [{ id: "remPer", title: "リモート予定", date: "2026-12-05" }],
              tasks: [],
            }),
          },
        },
      }),
    });
    await T.gPull(true);
    const keptEditedPeriod = T.S.terms[0].start === "2026-04-01" && !T.S.events.some((e) => e.id === "remPer");
    // 真に空のローカルで手動取り込みすると undo ボタンは非表示（無反応ボタンを出さない）
    T.S = T.norm({});
    T.gset({ tok: "tok1", id: "g1", base: 0, auto: false });
    await T.gPull(false);
    const undoHiddenOnFirstEmpty = doc.querySelector("#undo").hidden === true && T.S.events.some((e) => e.id === "remPer");
    eq("クオーター期間変更は非空判定・初回空取り込みで無反応undoを出さない", [
      emptyAfterPeriodEdit,
      keptEditedPeriod,
      undoHiddenOnFirstEmpty,
    ], [false, true, true]);

    // 10-5. 未来版データの保持と読み込み拒否・単調増加updatedAt・入力中の自動pull抑止
    const futureNorm = T.norm({ v: T.DATA_V + 1, updatedAt: 500, events: [{ id: "fe1", title: "未来", date: "2026-12-05" }] });
    T.S = T.norm({ v: T.DATA_V, updatedAt: 100, events: [{ id: "cur1", title: "現在", date: "2026-12-05" }] });
    T.importJSON(JSON.stringify({ v: T.DATA_V + 1, events: [{ id: "fe2", title: "未来JSON", date: "2026-12-05" }], tasks: [] }));
    const rejectedFutureJson = !T.S.events.some((e) => e.id === "fe2") && !doc.querySelector("#ov").classList.contains("on");
    T.gset({ tok: "tok1", id: "g1", base: 100, auto: true });
    dom.window.fetch = async () => ({
      ok: true,
      status: 200,
      json: async () => ({
        files: {
          "yoteicho.json": {
            content: JSON.stringify({
              v: T.DATA_V + 1,
              updatedAt: 99999,
              events: [{ id: "fe3", title: "未来Gist", date: "2026-12-05" }],
              tasks: [],
            }),
          },
        },
      }),
    });
    await T.gPull(false);
    const rejectedFutureGist = !T.S.events.some((e) => e.id === "fe3");
    // updatedAt の単調増加（同一ミリ秒でも必ず増える）
    T.S.updatedAt = Date.now() + 100000;
    const prevU = T.S.updatedAt;
    T.save();
    const monotonicUpd = T.S.updatedAt > prevU;
    // 入力欄にフォーカス中の自動pull抑止
    const inp = doc.querySelector("#lq");
    inp.focus();
    const editingDetected = T.isEditingNow();
    inp.blur();
    T.gset({ tok: "", id: "", base: 0, baseSrv: "", auto: false });
    eq("未来版保護・単調増加updatedAt・入力中検出", [
      futureNorm.v === T.DATA_V + 1 && futureNorm.futureV === true,
      rejectedFutureJson,
      rejectedFutureGist,
      monotonicUpd,
      editingDetected,
    ], [true, true, true, true, true]);

    // 10-6. 繰り返し予定の複製で until も 7 日ずれ skip を引き継がない・400日上限・繰り返し試験禁止
    T.S = T.norm({
      v: T.DATA_V,
      events: [
        {
          id: "rep1",
          title: "ゼミ",
          date: "2026-12-01",
          repeat: "weekly",
          until: "2026-12-07",
          skip: ["2026-12-08"],
        },
      ],
    });
    T.openMd("event", "rep1", null, { edit: true });
    const dupBtn = doc.createElement("button");
    dupBtn.id = "f-dup";
    doc.querySelector("#md").appendChild(dupBtn);
    dupBtn.click();
    const dupEv = T.S.events.find((e) => e.id !== "rep1");
    const longErr = T.validateEv({ title: "超長期", date: "2026-01-01", endDate: "2028-01-01" });
    const repExamFixed = T.fixEv({ title: "試験：毎週", date: "2026-12-01", repeat: "weekly", exam: true });
    eq("繰り返し複製until追従とskip初期化・400日上限・繰り返し試験無効", [
      dupEv && dupEv.date === "2026-12-08" && dupEv.until === "2026-12-14" && Array.isArray(dupEv.skip) && dupEv.skip.length === 0,
      !!longErr && longErr.field === "endDate",
      repExamFixed.exam === false && T.isExam(repExamFixed) === false,
    ], [true, true, true]);

    // 10-7. norm() の重複ID解消・不正periods除外・cfg/ovr/att正規化・CSSの印刷ライト化と入力枠コントラスト・アイコン個別ハッシュ
    const dirtyNorm = T.norm({
      v: T.DATA_V,
      tasks: [
        { id: "dup", title: "A", due: "2026-12-03", course: { bad: 1 } },
        { id: "dup", title: "B", due: "2026-12-04" },
      ],
      events: [
        { id: "de", title: "E1", date: "2026-12-03" },
        { id: "de", title: "E2", date: "2026-12-04" },
      ],
      periods: [
        { s: "10:00", e: "09:00" },
        { s: "09:00", e: "10:30" },
      ],
      cfg: { accent: "shu", badObj: { x: 1 } },
      ovr: { "2026-12-02|mon-1": { cancel: true, room: { bad: 1 } } },
      att: { 英語: { a: -3, l: "2", max: "abc" } },
    });
    const htmlBuilt = fs.readFileSync(path.join(dir, "index.html"), "utf8");
    const svgHashMatch = htmlBuilt.match(/icon\.svg\?v=([0-9a-f]+)/);
    const pngHashMatch = htmlBuilt.match(/icon-192\.png\?v=([0-9a-f]+)/);
    eq("norm堅牢性（重複ID・periods・型正規化）・印刷CSS・入力枠変数・アイコン個別ハッシュ", [
      new Set(dirtyNorm.tasks.map((t) => t.id)).size === 2 && dirtyNorm.tasks[0].course === "",
      new Set(dirtyNorm.events.map((e) => e.id)).size === 2,
      dirtyNorm.periods.length === 1 && dirtyNorm.periods[0].s === "09:00",
      dirtyNorm.cfg.accent === "shu" && !("badObj" in dirtyNorm.cfg),
      dirtyNorm.ovr["2026-12-02|mon-1"].cancel === true && !("room" in dirtyNorm.ovr["2026-12-02|mon-1"]),
      dirtyNorm.att["英語"].a === 0 && dirtyNorm.att["英語"].l === 2 && !("max" in dirtyNorm.att["英語"]),
      cssText.includes("--line-strong:") && /@media print[\s\S]*color-scheme:\s*light\s*!important/.test(cssText),
      !!svgHashMatch && !!pngHashMatch && svgHashMatch[1] !== pngHashMatch[1],
    ], [true, true, true, true, true, true, true, true]);

    // 10-8. 週・月・今日の追加導線統一（週の個別＋・月下の重複ボタンなし、ヘッダー追加で選択日を自動引き継ぎ）
    dom.window.location.hash = "#week";
    T.route();
    const weekHasAddBtn = !!doc.querySelector("#wk .wadd");
    dom.window.location.hash = "#calendar";
    T.route();
    const calHasBottomAdd = !!doc.querySelector("#sel-ev") || !!doc.querySelector("#sel-tk");
    doc.querySelector('[data-day="2026-12-18"]')?.click();
    doc.querySelector('header [data-new="event"]').click();
    const calInheritedDate = doc.querySelector("#f-date")?.value;
    T.closeMd(true);
    doc.querySelector('header [data-new="task"]').click();
    const calInheritedDue = doc.querySelector("#f-date")?.value;
    T.closeMd(true);
    eq("週・月の重複追加ボタン排除とヘッダー追加での選択日引き継ぎ", [
      weekHasAddBtn,
      calHasBottomAdd,
      calInheritedDate,
      calInheritedDue,
    ], [false, false, "2026-12-18", "2026-12-18"]);

    // 11. 追加コードレビュー修正の回帰テスト
    // 11-1. IME変換中の Escape でモーダルが閉じず、一覧編集の変換確定 Enter で blur しない
    T.openMd("event", null, "2026-12-10");
    doc.querySelector("#f-title").value = "変換中";
    const escComp = new dom.window.KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true });
    Object.defineProperty(escComp, "isComposing", { value: true });
    dom.window.dispatchEvent(escComp);
    const stayedOpenOnImeEsc = !!T.dlg.cur && doc.querySelector("#f-title")?.value === "変換中";
    T.closeMd(true);

    // 11-2. 複数日の終日予定は「進行中」にならず現在時刻線を消さない・nowbarクリックでagOffが今日へ戻る・日またぎ閲覧に「翌」表示・終了日min予防
    T.S = T.norm({
      v: T.DATA_V,
      events: [
        { id: "all3", title: "学園祭期間", date: "2026-12-01", endDate: "2026-12-03" },
        { id: "ovView", title: "夜間メンテ", date: "2026-12-05", start: "22:00", end: "02:00" },
      ],
    });
    dom.window.location.hash = "#today";
    T.view.agOff = 3;
    T.route();
    const nbAll3 = doc.querySelector("#nowbar").textContent;
    doc.querySelector('#nowbar a[data-ag="0"]').click();
    const agAfterNbClick = T.view.agOff;
    const agAll3Html = String(T.agendaHTML("2026-12-02", { gaps: true }));
    T.openMd("event", "ovView");
    const ovDetailText = doc.querySelector("#md").textContent;
    T.closeMd(true);
    T.openMd("event", null, "2026-12-10");
    const minEndDate = doc.querySelector("#f-edate")?.min;
    T.closeMd(true);
    eq("複数日終日予定の非進行中扱い・nowbar今日復帰・日またぎ翌表示・終了日min", [
      StayedAndNowCheck(),
      agAfterNbClick,
      agAll3Html.includes('class="nowl"') && !agAll3Html.includes("進行中"),
      ovDetailText.includes("22:00〜翌02:00"),
      minEndDate,
    ], [true, 0, true, true, "2026-12-11"]);
    function StayedAndNowCheck() {
      return stayedOpenOnImeEsc && nbAll3.includes("今日") && !nbAll3.includes("進行中");
    }

    // 11-3. 授業編集モーダルの出欠キャンセル保護・保存Undo・上限空欄削除・授業ありQ削除確認・当日教室変更の時間割反映
    T.S = T.norm({
      v: T.DATA_V,
      terms: [
        {
          id: "t1",
          name: "3Q",
          start: "2026-10-01",
          end: "2026-12-31",
          classes: { "wed-2": { name: "線形代数", room: "101", color: "#2b63a8" } },
        },
        { id: "t2", name: "空Q", start: "2027-01-01", end: "2027-03-31", classes: {} },
      ],
      att: { 線形代数: { a: 1, l: 0, max: 4 } },
      ovr: { "2026-12-02|wed-2": { room: "305" } },
    });
    T.openMd("class", "t1|wed-2", null, { edit: true });
    doc.querySelector('#md [data-att="a"][data-d="1"]').click();
    doc.querySelector("#f-x").click();
    const attAfterCancel = T.S.att["線形代数"].a;
    T.openMd("class", "t1|wed-2", null, { edit: true });
    doc.querySelector('#md [data-att="a"][data-d="1"]').click();
    doc.querySelector("#f-amax").value = "";
    doc.querySelector("#f-amax").dispatchEvent(new dom.window.Event("input", { bubbles: true }));
    doc.querySelector("#md").dispatchEvent(new dom.window.Event("submit", { cancelable: true }));
    const attAfterSave = [T.S.att["線形代数"].a, "max" in T.S.att["線形代数"]];
    doc.querySelector("#undo").click();
    const attAfterUndo = [T.S.att["線形代数"].a, T.S.att["線形代数"].max];
    dom.window.location.hash = "#timetable";
    T.view.ttEdit = true;
    T.route();
    const ttTodayRoom = doc.querySelector('#tt [data-cell="t1|wed-2"] .r')?.textContent;
    doc.querySelector('#terms [data-tid="t1"] [data-tdel]').click();
    const askedNonEmptyTerm = !!T.dlg.cur && T.dlg.cur.kind === "confirm" && T.S.terms.length === 2;
    T.closeMd(true);
    doc.querySelector('#terms [data-tid="t2"] [data-tdel]').click();
    const deletedEmptyTerm = !T.dlg.cur && T.S.terms.length === 1;
    T.view.ttEdit = false;
    eq("出欠キャンセル保護とUndo・上限削除・当日教室の時間割表示・授業ありQ削除確認", [
      attAfterCancel,
      attAfterSave,
      attAfterUndo,
      ttTodayRoom,
      askedNonEmptyTerm,
      deletedEmptyTerm,
    ], [1, [2, false], [1, 4], "305", true, true]);

    // 11-4. normとJSONマージの整合性（空授業/0限/pick偽除外・スケジュール逆転時刻除外と期間自動拡張）・検索の授業優先・GistのupdatedAtなし再pull・設定初期化Undo・透明背景の明暗判定
    const nFix = T.norm({
      v: T.DATA_V,
      terms: [
        {
          id: "t1",
          name: "Q1",
          start: "2026-10-01",
          end: "2026-12-31",
          classes: {
            "mon-0": { name: "ゼロ限" },
            "mon-1": { name: "   ", room: "101" },
            "mon-2": { name: "化学", pick: "false" },
          },
        },
      ],
      schedules: [
        {
          id: "scM",
          name: "合宿",
          start: "2026-12-02",
          end: "2026-12-03",
          items: [{ id: "i1", date: "2026-12-04", start: "14:00", end: "13:00", title: "延長日" }],
        },
      ],
    });
    T.S = T.norm({
      v: T.DATA_V,
      schedules: [{ id: "scM", name: "合宿", start: "2026-12-02", end: "2026-12-03", items: [] }],
    });
    T.importJSON(
      JSON.stringify({
        v: T.DATA_V,
        schedules: [
          {
            id: "scM",
            name: "合宿",
            start: "2026-12-02",
            end: "2026-12-05",
            items: [
              { id: "okIt", date: "2026-12-05", start: "10:00", end: "11:00", title: "最終日" },
              { id: "farIt", date: "2027-03-01", start: "10:00", end: "11:00", title: "遠すぎ" },
            ],
          },
        ],
      }),
    );
    doc.querySelector("#f-alt").click();
    const mergedSc = [T.S.schedules[0].end, T.S.schedules[0].items.map((x) => x.id)];

    // 検索で65件の過去課題があっても授業が先頭に出て切り捨てられない
    T.S = T.norm({
      v: T.DATA_V,
      terms: [
        {
          id: "t1",
          name: "3Q",
          start: "2026-10-01",
          end: "2026-12-31",
          classes: { "mon-1": { name: "英語I", color: "#2b63a8" } },
        },
      ],
      tasks: Array.from({ length: 65 }, (_, i) => ({
        id: "tk" + i,
        title: "英語小テスト" + i,
        course: "英語I",
        due: "2026-10-10",
        done: true,
      })),
    });
    T.openSearch();
    doc.querySelector("#sq").value = "英語";
    T.srch();
    const firstSrHasClass = !!doc.querySelector("#sr li[data-cell]");
    T.closeMd(true);

    // Gistで updatedAt が 0 のデータを手動pullした直後の自動pullで初回未接続エラーにならない
    dom.window.fetch = async () => ({
      ok: true,
      status: 200,
      json: async () => ({
        updated_at: "2026-12-02T02:00:00Z",
        files: {
          "yoteicho.json": {
            content: JSON.stringify({ v: T.DATA_V, events: [{ id: "g0", title: "旧Gist", date: "2026-12-05" }], tasks: [] }),
          },
        },
      }),
    });
    T.gset({ tok: "tok1", id: "g1", base: 0, baseSrv: "", auto: true });
    await T.gPull(false);
    await T.gPull(true);
    const noFalseFirstConnErr = doc.querySelector("#sync").hidden === true;
    T.gset({ tok: "", id: "", base: 0, baseSrv: "", auto: false });

    // 設定を初期値に戻す → 元に戻す で端末表示設定も復元される
    dom.window.localStorage.setItem("yoteicho-v1-paper", "kinari");
    dom.window.localStorage.setItem("yoteicho-v1-fs", "l");
    T.S.cfg = { accent: "ao" };
    doc.querySelector("#cfg-reset").click();
    doc.querySelector("#md .pri").click();
    const afterCfgReset = [dom.window.localStorage.getItem("yoteicho-v1-paper"), T.S.cfg.accent];
    doc.querySelector("#undo").click();
    const afterCfgUndo = [
      dom.window.localStorage.getItem("yoteicho-v1-paper"),
      dom.window.localStorage.getItem("yoteicho-v1-fs"),
      T.S.cfg.accent,
    ];
    dom.window.localStorage.removeItem("yoteicho-v1-paper");
    dom.window.localStorage.removeItem("yoteicho-v1-fs");
    dom.window.localStorage.removeItem("yoteicho-v1-theme");
    const darkOnTransparent = T.isDarkNow();

    eq("norm/JSONマージ保護・検索の授業優先・updatedAtなしGist同期・設定初期化Undo・透明背景明暗", [
      Object.keys(nFix.terms[0].classes),
      "pick" in nFix.terms[0].classes["mon-2"],
      [nFix.schedules[0].end, nFix.schedules[0].items[0].end],
      mergedSc,
      firstSrHasClass,
      noFalseFirstConnErr,
      afterCfgReset,
      afterCfgUndo,
      darkOnTransparent,
    ], [
      ["mon-2"],
      false,
      ["2026-12-04", ""],
      ["2026-12-05", ["okIt"]],
      true,
      true,
      [null, undefined],
      ["kinari", "l", "ao"],
      false,
    ]);

    // 11-5. 配色アルゴリズム改良：黒地で潰れる同系色回避・2-opt入替による局所解脱出・別Q影響からの独立・空きコマ挟み隣接・3桁hex対応
    const dSameHue = Math.max(T.cDist("#237a57", "#2d5e3e"), T.cDist("#2b63a8", "#3b4d99")), // 常盤-深緑, 紺青-群青
      dCrossHue = T.cDist("#237a57", "#2b63a8"), // 常盤-紺青
      d3Hex = T.cDist("#f00", "#ff0000");
    // 1-optでは動かせない初期配置（mon-1:紺青, mon-2:群青, thu-4:琥珀, thu-5:柿茶）をautoColor(デフォルトstay)が入替で解消する
    const tmSwap = {
      id: "tsw",
      name: "Q1",
      start: "2026-04-01",
      end: "2026-07-31",
      classes: {
        "mon-1": { name: "A", color: "#2b63a8" },
        "mon-2": { name: "B", color: "#3b4d99" },
        "thu-4": { name: "C", color: "#b88218" },
        "thu-5": { name: "D", color: "#c26227" },
      },
    };
    const beforeWorst = Math.min(
      T.cDist(tmSwap.classes["mon-1"].color, tmSwap.classes["mon-2"].color),
      T.cDist(tmSwap.classes["thu-4"].color, tmSwap.classes["thu-5"].color),
    );
    T.autoColor([tmSwap]);
    const afterWorst = Math.min(
      T.cDist(tmSwap.classes["mon-1"].color, tmSwap.classes["mon-2"].color),
      T.cDist(tmSwap.classes["thu-4"].color, tmSwap.classes["thu-5"].color),
    );
    // 空きコマ挟み（mon-1 と mon-3、mon-2 空き）が同じ曜日の離れた非連続（mon-1 と mon-5、間に mon-3 あり）より強い重みを持つ
    const gGap = T.colorGraph([
      {
        id: "tg",
        name: "Q",
        start: "2026-04-01",
        end: "2026-07-31",
        classes: {
          "mon-1": { name: "朝", color: T.COLS[0] },
          "mon-3": { name: "昼", color: T.COLS[1] },
          "mon-5": { name: "夕", color: T.COLS[2] },
        },
      },
    ]);
    const w13 = gGap.nb["朝"].find((x) => x[0] === "昼")[1],
      w15 = gGap.nb["朝"].find((x) => x[0] === "夕")[1];
    // 別Qに10科目あっても、今Q（6科目）が鈍色（#646b75）に追い込まれたり同色が重複したりしない
    const tmQ1 = {
      id: "tq1",
      name: "1Q",
      start: "2026-04-01",
      end: "2026-05-31",
      classes: {
        "mon-1": { name: "Q1_1", color: T.COLS[0] },
        "mon-2": { name: "Q1_2", color: T.COLS[0] },
        "tue-1": { name: "Q1_3", color: T.COLS[0] },
        "tue-2": { name: "Q1_4", color: T.COLS[0] },
        "wed-1": { name: "Q1_5", color: T.COLS[0] },
        "wed-2": { name: "Q1_6", color: T.COLS[0] },
      },
    };
    const tmQ2 = {
      id: "tq2",
      name: "2Q",
      start: "2026-06-01",
      end: "2026-07-31",
      classes: Object.fromEntries(
        Array.from({ length: 10 }, (_, i) => [
          ["mon", "tue", "wed", "thu", "fri"][i % 5] + "-" + (1 + Math.floor(i / 5)),
          { name: "Q2_" + i, color: T.COLS[0] },
        ]),
      ),
    };
    T.autoColor([tmQ1, tmQ2], 0);
    const q1Cols = Object.values(tmQ1.classes).map((c) => c.color);
    eq("配色改良：黒地同系色反発・2-opt局所解脱出・空きコマ直結重み・別Q非干渉・3桁hex", [
      dSameHue < 0.06 && dCrossHue > 0.14,
      d3Hex === 0,
      afterWorst > beforeWorst * 2,
      w13 > w15,
      new Set(q1Cols).size === 6 && !q1Cols.includes("#646b75"),
    ], [true, true, true, true, true]);

    // 11-6. 時間割編集モードの「色を振り直す」巡回＆Undo・週画面の別週既定日・カレンダー月移動の選択日追従
    T.S = T.norm({
      v: T.DATA_V,
      terms: [
        {
          id: "t1",
          name: "3Q",
          start: "2026-10-01",
          end: "2026-12-31",
          classes: {
            "mon-1": { name: "固定科目", color: T.COLS[0], pick: true },
            "mon-2": { name: "科目B", color: T.COLS[1] },
            "tue-1": { name: "科目C", color: T.COLS[2] },
            "tue-2": { name: "科目D", color: T.COLS[3] },
          },
        },
      ],
    });
    dom.window.location.hash = "#timetable";
    T.route();
    const hiddenInViewMode = doc.querySelector("#tt-recolor").hidden === true;
    doc.querySelector("#tt-edit").click();
    const visibleInEditMode = doc.querySelector("#tt-recolor").hidden === false;
    const snapCols = () =>
      ["mon-1", "mon-2", "tue-1", "tue-2"].map((k) => T.S.terms[0].classes[k].color).join(",");
    const c0 = snapCols();
    doc.querySelector("#tt-recolor").click();
    const c1 = snapCols();
    doc.querySelector("#tt-recolor").click();
    const c2 = snapCols();
    doc.querySelector("#tt-recolor").click();
    const c3 = snapCols();
    const fixedKept = T.S.terms[0].classes["mon-1"].color === T.COLS[0];
    doc.querySelector("#undo").click();
    const undoneToC2 = snapCols() === c2;
    doc.querySelector("#tt-edit").click();

    // 週画面：今週は今日（2026-12-02）、来週へ移動したらその週の初日（2026-12-06）を引き継ぐ
    dom.window.location.hash = "#week";
    T.view.wk0 = null;
    T.route();
    doc.querySelector('header [data-new="event"]').click();
    const thisWeekDate = doc.querySelector("#f-date")?.value;
    T.closeMd(true);
    doc.querySelector("#wnext").click();
    doc.querySelector('header [data-new="event"]').click();
    const nextWeekDate = doc.querySelector("#f-date")?.value;
    T.closeMd(true);
    doc.querySelector("#thisw").click();

    // カレンダー：翌月へ移動すると翌月1日、今月へ戻ると今日（2026-12-02）へ選択日が追従する
    dom.window.location.hash = "#calendar";
    T.route();
    doc.querySelector("#next").click();
    const janSel = T.view.sel;
    doc.querySelector("#prev").click();
    const decSel = T.view.sel;

    eq("時間割の配色巡回ボタン・週の別週既定日・カレンダー月移動の選択日追従", [
      hiddenInViewMode && visibleInEditMode,
      new Set([c0, c1, c2, c3]).size >= 3,
      fixedKept,
      undoneToC2,
      [thisWeekDate, nextWeekDate],
      [janSel, decSel],
    ], [true, true, true, true, ["2026-12-02", "2026-12-06"], ["2027-01-01", "2026-12-02"]]);

    T.S = T.norm(savedS);
    dom.window.location.hash = "#today";
    T.route();
  }

  eq("読み込み時のエラーなし", errors, []);
  console.log(`\n${pass} 件成功、${fail} 件失敗`);
  process.exit(fail ? 1 : 0);
}, 800);
