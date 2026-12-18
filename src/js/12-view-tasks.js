/* 画面：締切・課題 */
function rTasks() {
  const wasOpen = !!$("#tl details")?.open,
    open = S.tasks.filter((t) => !t.done).sort(byDue),
    done = S.tasks
      .filter((t) => t.done)
      .sort(byDue)
      .reverse(),
    n = nowHM(),
    isOver = (t) => {
      const d = daysLeft(t.due);
      return d < 0 || (d === 0 && (t.time || "23:59") <= n);
    };
  const g = [
    ["期限切れ", isOver],
    ["今日", (t) => daysLeft(t.due) === 0 && !isOver(t)],
    [
      "7日以内",
      (t) => {
        const d = daysLeft(t.due);
        return d > 0 && d <= 7;
      },
    ],
    ["それ以降", (t) => daysLeft(t.due) > 7],
  ];
  const groups = g.map(([n, f]) => {
    const a = open.filter(f);
    return a.length ? html`<div class="grp">${n}（${a.length}）</div><ul class="dl">${a.map(taskRow)}</ul>` : "";
  });
  const emptyMsg = done.length
    ? html`<div class="empty">未完了の課題はすべて完了しました。</div>`
    : html`<div class="empty-act"><span>課題はまだありません。</span><button type="button" data-new="task">＋課題を追加</button></div>`;
  $("#tl").innerHTML = html`${open.length ? groups : emptyMsg}${
    done.length
      ? html`<details${wasOpen ? raw(" open") : ""}><summary>完了した課題（${done.length}）</summary><ul class="dl">${done.map(
          taskRow,
        )}</ul><div class="bar"><button id="clr" class="danger-btn">完了済みをすべて削除</button></div></details>`
      : ""
  }`;
}
