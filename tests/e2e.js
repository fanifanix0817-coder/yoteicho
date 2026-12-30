/* 予定帳の画面操作テスト（ブラウザで実際に押して確かめる）。
   実行：npm run e2e（Chrome か Chromium が要る。場所は環境変数 CHROME_PATH で指定、なければ /usr/bin/google-chrome）
   今日は 2026-12-02(水) 10:50（日本時間）に固定。公開版（dist/public）を使う */
const fs = require("fs");
const http = require("http");
const path = require("path");
const { chromium } = require("playwright-core");

const PUB_DIR = path.join(__dirname, "..", "dist", "public");
const URL = "file://" + path.join(PUB_DIR, "index.html");
const T0 = new Date("2026-12-02T10:50:00+09:00");
let pass = 0,
  fail = 0;
const eq = (name, got, want) => {
  const g = JSON.stringify(got),
    w = JSON.stringify(want);
  if (g === w) pass++;
  else {
    fail++;
    console.log("NG  " + name + "\n    得た値: " + g + "\n    期待値: " + w);
  }
};
const SEED = {
  v: 7,
  cfg: { editMode: true },
  events: [
    { id: "e1", title: "面談", date: "2026-12-02", start: "14:40", end: "15:10" },
    { id: "e2", title: "サークル", date: "2026-12-04", start: "18:00", end: "20:00" },
  ],
  terms: [
    {
      id: "t1",
      name: "3Q",
      start: "2026-10-01",
      end: "2026-12-31",
      classes: {
        "wed-2": { name: "英語A4", color: "#2b63a8" },
      },
    },
  ],
};

async function page(browser, opt = {}) {
  const ctx = opt.ctx || (await browser.newContext({ viewport: opt.mobile ? { width: 390, height: 844 } : { width: 1280, height: 900 }, timezoneId: "Asia/Tokyo", locale: "ja-JP" }));
  const pg = await ctx.newPage();
  await pg.clock.install({ time: opt.time || T0 });
  if (!opt.keep)
    await pg.addInitScript((s) => {
      if (!sessionStorage.getItem("seeded")) {
        sessionStorage.setItem("seeded", "1");
        localStorage.clear();
        localStorage.setItem("yoteicho-v1", s);
      }
    }, JSON.stringify(opt.seed || SEED));
  const errs = [];
  pg.on("pageerror", (e) => errs.push(String(e)));
  await pg.goto(URL + (opt.hash || ""));
  await pg.waitForTimeout(300);
  return { pg, ctx, errs };
}
const active = (pg) => pg.evaluate(() => {
  const a = document.activeElement;
  return a ? a.tagName + (a.id ? "#" + a.id : "") + [...a.attributes].filter((x) => x.name.startsWith("data-")).map((x) => "[" + x.name + "=" + x.value + "]").join("") : "";
});

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || "/usr/bin/google-chrome", args: ["--no-sandbox"] });
  try {
    /* 0. 既定（編集オフ・科目詳細オフ）：閲覧のみ・色振り直し常時表示・設定で科目詳細オンオフ */
    {
      const viewSeed = Object.assign({}, SEED, { cfg: {} });
      const { pg, errs } = await page(browser, { seed: viewSeed, hash: "#timetable" });
      eq("既定は編集オフ", await pg.evaluate(() => document.body.dataset.edit), "off");
      eq("編集オフでも色振り直しボタンは表示", await pg.isVisible("#tt-recolor"), true);
      eq("編集オフでヘッダー追加ボタンは非表示", await pg.isVisible('header [data-new="event"]'), false);
      await pg.click('[data-cell="t1|wed-2"]');
      await pg.waitForTimeout(80);
      eq("既定は科目詳細オフで時間割タップしても開かない", await pg.isVisible("#ov.on"), false);
      await pg.click('#nav a[href="#today"]');
      await pg.waitForTimeout(80);
      await pg.locator('#ag [data-k="class"]', { hasText: "英語A4" }).click();
      await pg.waitForTimeout(80);
      eq("既定は科目詳細オフで今日の科目タップしても開かない", await pg.isVisible("#ov.on"), false);
      await pg.click('#nav a[href="#prefs"]');
      await pg.waitForTimeout(80);
      await pg.check('#v-prefs [data-cfg="classDetail"]');
      await pg.waitForTimeout(80);
      await pg.click('#nav a[href="#timetable"]');
      await pg.waitForTimeout(80);
      await pg.click('[data-cell="t1|wed-2"]');
      await pg.waitForTimeout(80);
      eq("科目詳細オンで閲覧モーダルが開き編集ボタンはない", [await pg.isVisible("#ov.on"), await pg.locator("#f-edit").count()], [true, 0]);
      await pg.keyboard.press("Escape");
      await pg.click('#nav a[href="#today"]');
      await pg.waitForTimeout(80);
      await pg.locator('#ag [data-k="class"]', { hasText: "英語A4" }).click();
      await pg.waitForTimeout(80);
      eq("科目詳細オンで今日の科目タップでも開く", await pg.isVisible("#ov.on"), true);
      await pg.keyboard.press("Escape");
      eq("エラーなし（編集オフ・科目詳細切替）", errs, []);
    }
    /* 1. 予定を追加・編集・削除して、元に戻す */
    {
      const { pg, errs } = await page(browser);
      await pg.click('header [data-new="event"]');
      await pg.fill("#f-title", "歯医者");
      await pg.fill("#f-start", "16:30");
      await pg.click("#md .pri");
      eq("予定を追加すると今日に出る", await pg.locator("#ag").innerText().then((t) => t.includes("歯医者")), true);
      await pg.locator('#ag [data-k="event"]', { hasText: "歯医者" }).click();
      await pg.click("#f-edit");
      await pg.fill("#f-title", "歯医者（再診）");
      await pg.click("#md .pri");
      eq("予定を直すと反映される", await pg.locator("#ag").innerText().then((t) => t.includes("歯医者（再診）")), true);
      await pg.locator('#ag [data-k="event"]', { hasText: "歯医者（再診）" }).click();
      await pg.click("#f-edit");
      await pg.click("#f-del");
      if (await pg.locator("#md .pri").isVisible()) await pg.click("#md .pri");
      eq("削除すると消える", await pg.locator("#ag").innerText().then((t) => t.includes("歯医者")), false);
      await pg.click("#undo");
      eq("元に戻すと戻る", await pg.locator("#ag").innerText().then((t) => t.includes("歯医者（再診）")), true);
      eq("エラーなし（追加・編集・削除）", errs, []);
    }
    /* 2. ダイアログを開いている間は、Tab でダイアログの外へ出ない。閉じると元の場所へ戻る */
    {
      const { pg } = await page(browser, { seed: Object.assign({}, SEED, { cfg: { editMode: true, classDetail: true } }) });
      await pg.focus('header [data-new="event"]');
      await pg.keyboard.press("Enter");
      await pg.waitForTimeout(100);
      const outside = [];
      for (let i = 0; i < 25; i++) {
        await pg.keyboard.press("Tab");
        /* 最後の要素の次はブラウザ自身（アドレス欄など）へ行くことがあり、そのとき body になる。後ろの画面の要素へ行かなければよい */
        if (!(await pg.evaluate(() => document.getElementById("md").contains(document.activeElement) || document.activeElement === document.body)))
          outside.push(await active(pg));
      }
      eq("Tab で外に出ない", outside, []);
      await pg.keyboard.press("Escape");
      await pg.waitForTimeout(100);
      eq("閉じると開いたボタンへ戻る", await active(pg), "BUTTON[data-new=event]");
      eq("閉じたら後ろの画面は操作できる", await pg.evaluate(() => document.querySelector(".wrap").inert), false);
      /* undo 付きトースト表示中のモーダルでも Tab で #undo へ抜けない */
      await pg.locator('#ag [data-k="event"]', { hasText: "面談" }).click();
      await pg.waitForTimeout(80);
      await pg.click("#f-edit");
      await pg.fill("#f-title", "面談（確認）");
      await pg.click("#md .pri");
      await pg.waitForTimeout(80);
      await pg.locator('#ag [data-k="event"]', { hasText: "面談（確認）" }).click();
      await pg.waitForTimeout(80);
      await pg.click("#f-edit");
      await pg.click("#f-del");
      await pg.waitForTimeout(80);
      await pg.locator('#ag [data-k="class"]', { hasText: "英語A4" }).click();
      await pg.waitForTimeout(80);
      const outsideWithToast = [];
      for (let i = 0; i < 15; i++) {
        await pg.keyboard.press("Tab");
        if (!(await pg.evaluate(() => document.getElementById("md").contains(document.activeElement) || document.activeElement === document.body)))
          outsideWithToast.push(await active(pg));
      }
      eq("undo付きトースト表示中のモーダルでもTabで外に出ない", outsideWithToast, []);
      await pg.keyboard.press("Escape");
      await pg.waitForTimeout(80);
    }
    /* 3. スマホの＋：予定を追加（カレンダーでは選んでいる日に） */
    {
      const { pg } = await page(browser, { mobile: true, hash: "#calendar" });
      await pg.click('[data-day="2026-12-10"]');
      await pg.click("#fab");
      eq("選んでいる日が開始日に入る", await pg.inputValue("#f-date"), "2026-12-10");
      await pg.fill("#f-title", "ライブ");
      await pg.click("#md .pri");
      eq("カレンダーに出る", await pg.locator('[data-day="2026-12-10"]').innerText().then((t) => t.includes("ライブ")), true);
    }
    /* 4. 一覧：編集モードでその場修正・元に戻す・終了日チェック・削除後のフォーカス移動 */
    {
      const { pg } = await page(browser, { hash: "#list" });
      await pg.click("#l-edit");
      const row = (id) => '#lt tr[data-id="' + id + '"]';
      await pg.fill(row("e1") + ' [data-f="title"]', "面談（変更）");
      await pg.press(row("e1") + ' [data-f="title"]', "Tab");
      await pg.waitForTimeout(100);
      eq("その場で直すと知らせが出る", await pg.isVisible("#undo"), true);
      await pg.click("#undo");
      eq("元に戻すと戻る", await pg.inputValue(row("e1") + ' [data-f="title"]'), "面談");
      await pg.click(row("e2") + " [data-addend]");
      const ed = row("e2") + ' [data-f="ed"]';
      if (await pg.locator(ed).count()) {
        await pg.fill(ed, "2026-12-01");
        eq("開始日より前の終了日は戻される", [await pg.inputValue(ed), (await pg.textContent("#toast-t")).includes("より後の日")], ["", true]);
      } else eq("終了日の欄が出る", false, true);
      await pg.focus(row("e1") + " [data-ldel]");
      await pg.keyboard.press("Enter");
      await pg.waitForTimeout(150);
      const a = await active(pg);
      eq("削除のあとは次の行の削除ボタン", /data-ldel/.test(a) || /#lq/.test(a), true);
    }
    /* 5. 検索：Ctrl+K → 入力 → ↓ → Enter で開く */
    {
      const { pg } = await page(browser);
      await pg.keyboard.press("Control+k");
      await pg.fill("#sq", "サークル");
      await pg.dispatchEvent("#sq", "input");
      await pg.keyboard.press("ArrowDown");
      eq("↓で候補へ", await active(pg), "LI[data-k=event][data-id=e2]");
      await pg.keyboard.press("Enter");
      await pg.waitForTimeout(100);
      eq("Enterで閲覧モーダルが開く", (await pg.textContent("#md-h")).includes("サークル"), true);
      await pg.click("#f-edit");
      await pg.waitForTimeout(100);
      eq("編集でフォームが開く", await pg.inputValue("#f-title"), "サークル");
    }
    /* 6. 複数のタブ：ほかのタブで保存した内容を読み込み、古い内容で上書きしない */
    {
      const a = await page(browser);
      const b = await page(browser, { ctx: a.ctx, keep: true });
      await a.pg.click('header [data-new="event"]');
      await a.pg.fill("#f-title", "タブAで追加");
      await a.pg.click("#md .pri");
      await b.pg.waitForTimeout(200);
      eq("ほかのタブの変更が届く", await b.pg.locator("#ag").innerText().then((t) => t.includes("タブAで追加")), true);
      await b.pg.click('header [data-new="event"]');
      await b.pg.fill("#f-title", "タブBで追加");
      await b.pg.click("#md .pri");
      await a.pg.waitForTimeout(200);
      const saved = JSON.parse(await a.pg.evaluate(() => localStorage.getItem("yoteicho-v1")));
      eq("両方の変更が残る", [saved.events.some((e) => e.title === "タブAで追加"), saved.events.some((e) => e.title === "タブBで追加")], [true, true]);
    }
    /* 7. 開いたまま日付が変わると、今日を選んでいたカレンダーは新しい今日へ */
    {
      const { pg } = await page(browser, { hash: "#calendar", time: new Date("2026-12-02T23:59:20+09:00") });
      eq("はじめは12/2", (await pg.textContent("#sel-t")).startsWith("12/2"), true);
      await pg.clock.fastForward("01:30");
      await pg.waitForTimeout(100);
      eq("0時を過ぎると12/3", (await pg.textContent("#sel-t")).startsWith("12/3"), true);
    }
    /* 8. ダークテーマでも印刷メディアでは白地・黒文字になる */
    {
      const { pg } = await page(browser);
      await pg.evaluate(() => {
        localStorage.setItem("yoteicho-v1-theme", "dark");
        document.documentElement.dataset.scheme = "dark";
      });
      await pg.emulateMedia({ media: "print" });
      await pg.waitForTimeout(80);
      const printColors = await pg.evaluate(() => {
        const bs = getComputedStyle(document.body);
        const rs = getComputedStyle(document.documentElement);
        return [bs.backgroundColor, bs.color, rs.getPropertyValue("--ink").trim(), rs.getPropertyValue("--bg").trim()];
      });
      eq("ダークテーマの印刷メディアは白地・黒文字", printColors, ["rgb(255, 255, 255)", "rgb(0, 0, 0)", "#000", "#fff"]);
    }
    /* 9. オフラインキャッシュ（Service Worker）：初回表示のあと通信を完全に切っても時間割・今日の画面が開ける */
    {
      const mime = {
        ".html": "text/html; charset=utf-8",
        ".css": "text/css; charset=utf-8",
        ".js": "application/javascript; charset=utf-8",
        ".json": "application/manifest+json; charset=utf-8",
        ".svg": "image/svg+xml",
        ".png": "image/png",
      };
      const srv = http.createServer((req, res) => {
        const cleanPath = (req.url || "/").split("?")[0];
        if (!cleanPath.startsWith("/yoteicho/")) {
          res.writeHead(404);
          res.end();
          return;
        }
        const rel = cleanPath.slice("/yoteicho/".length) || "index.html";
        const abs = path.join(PUB_DIR, rel);
        if (!abs.startsWith(PUB_DIR) || !fs.existsSync(abs) || fs.statSync(abs).isDirectory()) {
          res.writeHead(404);
          res.end();
          return;
        }
        res.writeHead(200, { "Content-Type": mime[path.extname(abs)] || "application/octet-stream" });
        fs.createReadStream(abs).pipe(res);
      });
      await new Promise((resolve) => srv.listen(0, "127.0.0.1", resolve));
      const port = srv.address().port;
      const baseUrl = `http://127.0.0.1:${port}/yoteicho/`;
      const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, timezoneId: "Asia/Tokyo", locale: "ja-JP" });
      try {
        const pg = await ctx.newPage();
        await pg.clock.install({ time: T0 });
        await pg.addInitScript((s) => {
          if (!localStorage.getItem("yoteicho-v1")) localStorage.setItem("yoteicho-v1", s);
        }, JSON.stringify(SEED));
        const errs = [];
        pg.on("pageerror", (e) => errs.push(String(e)));
        await pg.goto(baseUrl + "#timetable");
        await pg.waitForFunction(() => "serviceWorker" in navigator && !!navigator.serviceWorker.controller, null, { timeout: 5000 });
        const swReady = await pg.evaluate(() => !!navigator.serviceWorker.controller);
        /* ネットワークを遮断し、サーバーも止めた状態で再読み込みしても時間割が表示される */
        await ctx.setOffline(true);
        await new Promise((resolve) => srv.close(resolve));
        await pg.reload({ waitUntil: "domcontentloaded" });
        await pg.waitForTimeout(300);
        const ttText = await pg.locator("#tt").innerText();
        await pg.click('#nav a[href="#today"]');
        await pg.waitForTimeout(100);
        const agText = await pg.locator("#ag").innerText();
        eq("オフラインでもService Workerキャッシュから時間割と今日の画面が開ける", [
          swReady,
          ttText.includes("英語A4"),
          agText.includes("面談"),
          errs,
        ], [true, true, true, []]);
      } finally {
        await ctx.close();
        if (srv.listening) await new Promise((resolve) => srv.close(resolve));
      }
    }
  } finally {
    await browser.close();
  }
  console.log(`\n画面操作 ${pass} 件成功、${fail} 件失敗`);
  process.exit(fail ? 1 : 0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
