/* 予定帳の画面操作テスト（ブラウザで実際に押して確かめる）。
   実行：npm run e2e（Chrome か Chromium が要る。場所は環境変数 CHROME_PATH で指定、なければ /usr/bin/google-chrome）
   今日は 2026-12-02(水) 10:50（日本時間）に固定。公開版（dist/public）を使う */
const path = require("path");
const { chromium } = require("playwright-core");

const URL = "file://" + path.join(__dirname, "..", "dist", "public", "index.html");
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
  v: 5,
  tasks: [
    { id: "t1", title: "英語エッセイ", course: "英語", due: "2026-12-03", time: "17:00", done: false },
    { id: "t2", title: "化学の演習", course: "化学", due: "2026-12-05", time: "23:59", done: false },
  ],
  events: [
    { id: "e1", title: "面談", date: "2026-12-02", start: "14:40", end: "15:10" },
    { id: "e2", title: "サークル", date: "2026-12-04", start: "18:00", end: "20:00" },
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
    }, JSON.stringify(SEED));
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
      const { pg } = await page(browser);
      await pg.focus('header [data-new="task"]');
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
      eq("閉じると開いたボタンへ戻る", await active(pg), "BUTTON[data-new=task]");
      eq("閉じたら後ろの画面は操作できる", await pg.evaluate(() => document.querySelector(".wrap").inert), false);
      /* undo 付きトースト表示中のモーダルでも Tab で #undo へ抜けない */
      await pg.locator('#soon [data-k="task"]', { hasText: "英語エッセイ" }).click();
      await pg.waitForTimeout(80);
      await pg.click("#f-done");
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
    /* 3. 課題の完了チェックをキーボードで切り替えても、フォーカスが消えない */
    {
      const { pg } = await page(browser);
      await pg.focus('#soon [data-chk="t1"]');
      await pg.keyboard.press("Space");
      await pg.waitForTimeout(150);
      eq("完了にした課題が消えても、フォーカスは同じ場所（次の課題のチェック）", await active(pg), "INPUT[data-chk=t2]");
    }
    /* 4. スマホの＋：予定か課題かを選んで追加（カレンダーでは選んでいる日に） */
    {
      const { pg } = await page(browser, { mobile: true, hash: "#calendar" });
      await pg.click('[data-day="2026-12-10"]');
      await pg.click("#fab");
      await pg.click('#md [data-new="task"]');
      eq("選んでいる日が締切に入る", await pg.inputValue("#f-date"), "2026-12-10");
      await pg.fill("#f-title", "レポート");
      await pg.click("#md .pri");
      eq("カレンダーに出る", await pg.locator('[data-day="2026-12-10"]').innerText().then((t) => t.includes("レポート")), true);
    }
    /* 5. 一覧：編集モードでその場修正・元に戻す・終了日チェック・削除後のフォーカス移動 */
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
    /* 6. 検索：Ctrl+K → 入力 → ↓ → Enter で開く */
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
    /* 7. 複数のタブ：ほかのタブで保存した内容を読み込み、古い内容で上書きしない */
    {
      const a = await page(browser);
      const b = await page(browser, { ctx: a.ctx, keep: true });
      await a.pg.click('header [data-new="event"]');
      await a.pg.fill("#f-title", "タブAで追加");
      await a.pg.click("#md .pri");
      await b.pg.waitForTimeout(200);
      eq("ほかのタブの変更が届く", await b.pg.locator("#ag").innerText().then((t) => t.includes("タブAで追加")), true);
      await b.pg.click('header [data-new="task"]');
      await b.pg.fill("#f-title", "タブBで追加");
      await b.pg.click("#md .pri");
      await a.pg.waitForTimeout(200);
      const saved = JSON.parse(await a.pg.evaluate(() => localStorage.getItem("yoteicho-v1")));
      eq("両方の変更が残る", [saved.events.some((e) => e.title === "タブAで追加"), saved.tasks.some((t) => t.title === "タブBで追加")], [true, true]);
    }
    /* 8. 開いたまま日付が変わると、今日を選んでいたカレンダーは新しい今日へ */
    {
      const { pg } = await page(browser, { hash: "#calendar", time: new Date("2026-12-02T23:59:20+09:00") });
      eq("はじめは12/2", (await pg.textContent("#sel-t")).startsWith("12/2"), true);
      await pg.clock.fastForward("01:30");
      await pg.waitForTimeout(100);
      eq("0時を過ぎると12/3", (await pg.textContent("#sel-t")).startsWith("12/3"), true);
    }
    /* 9. ダークテーマでも印刷メディアでは白地・黒文字になる */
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
  } finally {
    await browser.close();
  }
  console.log(`\n画面操作 ${pass} 件成功、${fail} 件失敗`);
  process.exit(fail ? 1 : 0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
