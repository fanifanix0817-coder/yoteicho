/* 締切の通知（ブラウザ Notification API） */
function urgent() {
  const d = Math.ceil((+cf("notifyH") || 24) / 24);
  return S.tasks.filter((t) => !t.done && daysLeft(t.due) <= d);
}
/* 通知済みの記録（この端末）から、消した課題・完了した課題の分を消す */
function pruneNotified() {
  try {
    const seen = JSON.parse(localStorage.getItem(LK + "-n") || "{}"),
      live = new Set(S.tasks.filter((t) => !t.done).map((t) => t.id));
    let ch = false;
    for (const id in seen)
      if (!live.has(id)) {
        delete seen[id];
        ch = true;
      }
    if (ch) localStorage.setItem(LK + "-n", JSON.stringify(seen));
  } catch (e) {}
}
let notifUnsupported = false;
const webNote = () => !notifUnsupported && typeof Notification !== "undefined" && Notification.permission === "granted";
async function showWebNote(body) {
  try {
    new Notification("予定帳", { body });
    return true;
  } catch (e) {
    try {
      const reg = navigator.serviceWorker && (await navigator.serviceWorker.getRegistration());
      if (reg && typeof reg.showNotification === "function") {
        await reg.showNotification("予定帳", { body });
        return true;
      }
    } catch (e2) {}
    notifUnsupported = true;
    const b = $("#notif");
    if (b) b.textContent = "締切通知：この環境では非対応";
    return false;
  }
}
async function notifyDue() {
  if (!webNote() || isSchedMode()) return;
  let seen = {};
  try {
    seen = JSON.parse(localStorage.getItem(LK + "-n") || "{}");
  } catch (e) {}
  const now = Date.now();
  for (const t of urgent()) {
    const due = pd(t.due);
    const [h, m] = (t.time || "23:59").split(":").map(Number);
    due.setHours(h, m);
    const left = due.getTime() - now,
      key = t.due + " " + (t.time || "23:59");
    if (left < 0 || left > (+cf("notifyH") || 24) * 36e5) continue;
    /* 旧形式（1）は通知済みとして今の締切に置き換える。締切を変えたときだけ再通知 */
    if (seen[t.id] === 1) {
      seen[t.id] = key;
      continue;
    }
    if (seen[t.id] === key) continue;
    const body = "締切が近い課題：" + t.title + "（" + jd(t.due) + " " + (t.time || "23:59") + "）";
    if (!(await showWebNote(body))) break;
    seen[t.id] = key;
  }
  try {
    localStorage.setItem(LK + "-n", JSON.stringify(seen));
  } catch (e) {}
}
function initWebNote() {
  const row = $("#notif-row"),
    b = $("#notif");
  if (typeof Notification === "undefined") {
    if (row) row.hidden = true;
    return;
  }
  const lab = () => {
    if (row) row.hidden = false;
    b.hidden = false;
    b.textContent = notifUnsupported
      ? "締切通知：この環境では非対応"
      : Notification.permission === "granted"
        ? "締切通知：オン"
        : Notification.permission === "denied"
          ? "締切通知：オフ"
          : "締切通知をオン";
  };
  lab();
  b.onclick = async () => {
    if (notifUnsupported) {
      toast("このブラウザでは直接通知できないため、下の .ics 書き出しからカレンダー通知をお使いください", false);
      return;
    }
    const prev = Notification.permission;
    if (prev === "default") {
      try {
        await Notification.requestPermission();
      } catch (e) {}
      if (Notification.permission === "granted") {
        const ok = await showWebNote("締切通知をオンにしました");
        if (!ok) {
          lab();
          toast("このブラウザでは直接通知できないため、下の .ics 書き出しからカレンダー通知をお使いください", false);
          return;
        }
      }
    } else {
      toast(
        prev === "granted"
          ? "締切の通知はオンです（オフにするにはブラウザのサイト設定から変更してください）"
          : "通知がブロックされています（ブラウザのサイト設定から許可してください）",
        false,
      );
    }
    lab();
    await notifyDue();
    if (notifUnsupported)
      toast("このブラウザでは直接通知できないため、下の .ics 書き出しからカレンダー通知をお使いください", false);
  };
  setInterval(notifyDue, 6e5);
  notifyDue();
}
/* 課題を足したり締切を変えたりした直後にも確かめる（10分ごとを待たない）。続けて保存しても1回にまとめる */
function notifySoon() {
  clearTimeout(store.ndT);
  store.ndT = setTimeout(() => notifyDue().catch(() => {}), 1500);
}
