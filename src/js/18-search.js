/* 全体検索とキーボード操作の一覧 */
/* ---------- 全体検索（予定・課題・授業・教室・担当・メモ） ---------- */
function openSearch() {
  if (!dlg.cur) dlg.lastF = document.activeElement;
  document.body.classList.add("mdopen");
  dlg.cur = { kind: "search" };
  const ph = isSchedMode() ? "タイムスケジュールの内容・場所・メモ" : "予定・課題・授業・教室・担当・メモ";
  $("#md").innerHTML = html`<h3 id="md-h">検索</h3><input id="sq" type="search" placeholder="${ph}" aria-label="検索する言葉" autocomplete="off"><ul class="sr" id="sr"></ul><div class="acts"><span class="sp"></span><button type="button" class="ghost" id="f-x">閉じる</button></div>`;
  showOv();
  setTimeout(() => $("#sq").focus(), 30);
  srch();
}
function srch() {
  const q = ($("#sq")?.value || "").trim().toLowerCase(),
    box = $("#sr");
  if (!box) return;
  if (!q) {
    box.innerHTML = html`<li class="meta note">${
      isSchedMode() ? "タイムスケジュールの項目を検索できます。" : "予定・課題・時間割をまとめて検索できます。"
    }</li>`;
    return;
  }
  const hit = (...a) => a.join(" ").toLowerCase().includes(q),
    out = [];
  if (isSchedMode()) {
    (S.schedules || []).forEach((sc) =>
      sc.items.forEach((it) => {
        if (hit(it.title, it.place, it.note, sc.name))
          out.push({
            scitem: sc.id + "|" + it.id,
            ds: it.date,
            d: it.date + " " + it.start,
            h: html`${it.color ? html`<i class="dot" style="--c:${it.color}"></i>` : ""}<span class="tag">${sc.name}</span>${it.title}`,
            m: [jd(it.date) + " " + it.start + "〜" + schedEnd(it), it.place, it.note].filter(Boolean).join("・"),
          });
      }),
    );
    out.sort((a, b) => a.d.localeCompare(b.d));
    box.innerHTML = out.length
      ? html`${out
          .slice(0, 60)
          .map(
            (x) =>
              html`<li tabindex="0" role="button" data-scitem="${x.scitem}" data-ds="${x.ds}"><div class="ti">${x.h}</div><div class="meta">${x.m}</div></li>`,
          )}${
          out.length > 60
            ? html`<li class="meta note">ほか ${out.length - 60}件。言葉を足して絞ってください。</li>`
            : ""
        }`
      : html`<li class="meta note">見つかりませんでした。</li>`;
    return;
  }
  S.tasks.forEach((t) => {
    if (hit(t.title, t.course, t.note))
      out.push({
        k: "task",
        id: t.id,
        d: t.due,
        h: html`<span class="tag due">課題</span>${t.title}`,
        m: jd(t.due) + " " + (t.time || "") + (t.course ? "・" + t.course : "") + (t.done ? "・完了" : ""),
      });
  });
  S.events.forEach((e) => {
    if (hit(e.title, e.note))
      out.push({
        k: "event",
        id: e.id,
        d: e.date,
        h: html`<span class="tag">${e.repeat ? REP[e.repeat] : "予定"}</span>${e.title}`,
        m: jd(e.date) + (e.start ? " " + e.start : "") + (e.note ? "・" + e.note : ""),
      });
  });
  S.terms.forEach((t) =>
    Object.entries(t.classes).forEach(([k, c]) => {
      if (c && c.name && hit(c.name, c.room, c.teacher, c.memo)) {
        const [d, pp] = k.split("-");
        out.push({
          cell: t.id + "|" + k,
          d: "9-" + t.start,
          h: html`<span class="tag cls" style="--c:${c.color || "#888"}">授業</span>${c.name}`,
          m: [t.name + " " + DJ[DAYS.indexOf(d)] + "曜" + pp + "限", c.room, c.teacher, c.memo]
            .filter(Boolean)
            .join("・"),
        });
      }
    }),
  );
  out.sort((a, b) => b.d.localeCompare(a.d));
  box.innerHTML = out.length
    ? html`${out
        .slice(0, 60)
        .map(
          (x) =>
            html`<li tabindex="0" role="button" ${x.cell ? html`data-cell="${x.cell}"` : html`data-k="${x.k}" data-id="${x.id}"`}><div class="ti">${x.h}</div><div class="meta">${x.m}</div></li>`,
        )}${
        out.length > 60
          ? html`<li class="meta note">ほか ${out.length - 60}件。言葉を足して絞ってください。</li>`
          : ""
      }`
    : html`<li class="meta note">見つかりませんでした。</li>`;
}
$("#md").addEventListener("input", (e) => {
  if (e.target.id === "sq") srch();
});
/* 検索：↓↑で入力欄と候補のあいだを移り、Enter で開く（Enter は全体のキー操作が受け持つ） */
$("#md").addEventListener("keydown", (e) => {
  if (!dlg.cur || dlg.cur.kind !== "search" || (e.key !== "ArrowDown" && e.key !== "ArrowUp")) return;
  const items = $$("#sr li[tabindex]"),
    i = items.indexOf(document.activeElement);
  if (!items.length) return;
  e.preventDefault();
  if (e.key === "ArrowDown") (items[i + 1] || items[i < 0 ? 0 : i]).focus();
  else if (i <= 0) $("#sq").focus();
  else items[i - 1].focus();
});
$("#srch").onclick = openSearch;
/* キーボード操作の一覧 */
function keyHelp() {
  if (!dlg.cur) dlg.lastF = document.activeElement;
  document.body.classList.add("mdopen");
  dlg.cur = { kind: "info" };
  const K = isSchedMode()
    ? [
        ["e", "項目を追加"],
        ["1〜4", "画面を切り替え"],
        ["← →", "前後の日・週へ"],
        ["Ctrl+K", "検索"],
        ["Esc", "閉じる"],
        ["?", "この一覧"],
      ]
    : [
        ["e", "予定を追加"],
        ["t", "課題を追加"],
        ["1〜5", "画面を切り替え"],
        ["← →", "前後の日・週・月へ"],
        ["Ctrl+K", "検索"],
        ["Esc", "閉じる"],
        ["?", "この一覧"],
      ];
  $("#md").innerHTML = html`<h3 id="md-h">キーボード操作</h3><div class="kb">${K.map(
    ([k, d]) => html`<kbd>${k}</kbd><span>${d}</span>`,
  )}</div><div class="acts"><span class="sp"></span><button class="pri" type="button" id="f-x">閉じる</button></div>`;
  showOv();
  setTimeout(() => $("#f-x").focus(), 30);
}
$("#kbh").onclick = keyHelp;
$("#tt-edit").addEventListener("click", () => {
  view.ttEdit = !view.ttEdit;
  keepFocus(rTT);
});
$("#tt").addEventListener("click", (e) => {
  if (e.target.id === "tt-go-edit") {
    view.ttEdit = true;
    keepFocus(rTT);
  }
});
