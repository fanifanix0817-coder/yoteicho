/* Gist同期 */
const GK = LK + "-gist";
const gget = () => {
  try {
    return JSON.parse(localStorage.getItem(GK) || "{}") || {};
  } catch (e) {
    return {};
  }
};
const gset = (o) => {
  try {
    localStorage.setItem(GK, JSON.stringify(Object.assign(gget(), o)));
  } catch (e) {}
};
const gst = (t, syncAlso, isErr) => {
  const el = $("#g-st");
  if (el) el.textContent = t;
  if (syncAlso && (gget().auto || isErr))
    setSync("同期：" + t, isErr ? "err" : /中…/.test(t) ? "busy" : "ok");
};
let gT = null,
  gBusy = false,
  gDirty = false,
  gLastPull = 0;
const gDefaultPeriods = () =>
  S.periods.length === P0.length && S.periods.every((p, i) => p.s === P0[i][0] && p.e === P0[i][1]);
const gDefaultTerms = () => {
  const def = preset().terms;
  return (
    S.terms.length === def.length &&
    S.terms.every(
      (t, i) =>
        t.id === def[i].id &&
        t.name === def[i].name &&
        t.start === def[i].start &&
        t.end === def[i].end &&
        !Object.keys(t.classes || {}).length,
    )
  );
};
const gLocalEmpty = () =>
  !S.events.length &&
  !(S.schedules && S.schedules.length) &&
  !Object.keys(S.off || {}).length &&
  !(S.exam && S.exam.length) &&
  !Object.keys(S.swap || {}).length &&
  !Object.keys(S.ovr || {}).length &&
  !Object.keys(S.cfg || {}).length &&
  gDefaultPeriods() &&
  gDefaultTerms();
const parseGistId = (s) =>
  String(s || "")
    .trim()
    .replace(/[?#].*$/, "")
    .replace(/\/+$/, "")
    .replace(/^.*\//, "");
const gSaveInputs = () => {
  const prev = gget(),
    id = parseGistId($("#g-id").value),
    upd = { tok: $("#g-tok").value.trim(), id };
  if (id !== (prev.id || "")) {
    upd.base = 0;
    upd.baseSrv = "";
  }
  gset(upd);
};
function gSetBusy(on, label) {
  gBusy = on;
  ["#g-push", "#g-pull"].forEach((s) => {
    const b = $(s);
    if (b) {
      b.disabled = on;
      if (on) b.setAttribute("aria-busy", "true");
      else b.removeAttribute("aria-busy");
    }
  });
  if (on && label) gst(label, true);
}
function rGist() {
  const g = gget();
  ["#g-push", "#g-pull"].forEach((s) => ($(s).disabled = gBusy));
  if (document.activeElement !== $("#g-tok")) $("#g-tok").value = g.tok || "";
  if (document.activeElement !== $("#g-id")) $("#g-id").value = g.id || "";
  $("#g-auto").checked = !!g.auto;
}
async function gapi(method, path, body) {
  const g = gget(),
    bodyStr = body ? JSON.stringify(body) : undefined;
  const r = await fetch("https://api.github.com" + path, {
    method,
    cache: "no-store",
    headers: Object.assign(
      { Accept: "application/vnd.github+json", Authorization: "Bearer " + g.tok },
      bodyStr ? { "Content-Type": "application/json" } : {},
    ),
    body: bodyStr,
    /* タブを閉じる直前に送るときも途中で切られないように（ブラウザの上限64KBまで。UTF-8バイト数で判定） */
    keepalive: !!bodyStr && byteLen(bodyStr) < 60000,
  });
  if (!r.ok)
    throw new Error(
      r.status === 401
        ? "トークンが正しくありません"
        : r.status === 404
          ? "Gistが見つかりません（IDかトークンの権限を確認）"
          : "HTTP " + r.status,
    );
  return r.json();
}
async function gRemote() {
  const g = gget(),
    r = await gapi("GET", "/gists/" + encodeURIComponent(g.id)),
    f = r.files && r.files["yoteicho.json"];
  if (!f) throw new Error("Gistに yoteicho.json がありません");
  let d;
  if (f.truncated && f.raw_url) {
    /* 大きいファイルは本文が省かれて届くので、元の場所から取り直す */
    const r2 = await fetch(f.raw_url, { cache: "no-store" });
    if (!r2.ok) throw new Error("Gistの本文を取れませんでした（HTTP " + r2.status + "）");
    d = JSON.parse(await r2.text());
  } else d = JSON.parse(f.content);
  if (!isObj(d) || !(Array.isArray(d.events) || Array.isArray(d.terms) || Array.isArray(d.schedules)))
    throw new Error("Gistの yoteicho.json が予定帳のデータではありません");
  if ((+d.v || 0) > DATA_V)
    throw new Error("新しい形式のデータ（v" + d.v + "）のためこの版では扱えません。ページを再読み込みしてください");
  Object.defineProperty(d, "_srvAt", { value: String(r.updated_at || ""), enumerable: false });
  return d;
}
const isOffline = () => typeof navigator !== "undefined" && navigator.onLine === false;
/* 送る：自動または確認付き（!force）のときは、ほかの端末が後から送った内容を上書きしない */
async function gPush(force, askConflict) {
  const g = gget();
  if (!g.tok) return;
  if (store.futureLock || (+S.v || 0) > DATA_V) {
    gst("新しい形式のデータのため送信できません。ページを再読み込みしてください", true, true);
    return;
  }
  if (gT) {
    clearTimeout(gT);
    gT = null;
  }
  if (isOffline()) {
    if (force || askConflict) gst("オフラインのため送れませんでした（この端末には保存済みです）", true, true);
    else gst("オフラインのため待機中（オンライン時に同期します）", false, false);
    return;
  }
  if (gBusy) {
    gDirty = true;
    return;
  }
  gSetBusy(true, "送信中…");
  gDirty = false;
  let ok = false,
    conflict = false;
  try {
    if (!S.updatedAt) {
      S.updatedAt = Math.max(Date.now(), 1);
      localSave();
    }
    const sentAt = S.updatedAt,
      files = { "yoteicho.json": { content: JSON.stringify(S) } };
    let res;
    if (g.id) {
      if (!force) {
        const d = await gRemote();
        const remNew =
          (+d.updatedAt || 0) > (g.base || 0) || (!!g.baseSrv && !!d._srvAt && d._srvAt !== g.baseSrv);
        if (remNew) {
          gDirty = false;
          conflict = true;
          gst("ほかの端末で新しく更新されています。「取り込む」か「送る」（上書き）を選んでください。", true, true);
          return;
        }
      }
      res = await gapi("PATCH", "/gists/" + encodeURIComponent(g.id), { files });
    } else {
      res = await gapi("POST", "/gists", { description: "予定帳のデータ", public: false, files });
      gset({ id: res.id });
      $("#g-id").value = res.id;
    }
    const upd = { base: sentAt, baseSrv: String((res && res.updated_at) || "") };
    if (g.auto === undefined) {
      upd.auto = true;
      $("#g-auto").checked = true;
    }
    gset(upd);
    ok = true;
    gst("送りました（" + nowHM() + "）", true);
  } catch (e) {
    gst("送れませんでした：" + e.message, true, true);
  } finally {
    gSetBusy(false);
    if (conflict && askConflict) {
      ask(
        "ほかの端末で新しく更新されています",
        "Gist上に、この端末が最後に取り込んだ後で更新されたデータがあります。この端末の内容で上書きするか、Gistから取り込むかを選んでください。",
        "この端末の内容で上書き",
        () => gPush(true),
        { label: "Gistから取り込む", fn: () => gPull(false) },
        { danger: true },
      );
    } else if (gDirty && ok) {
      gDirty = false;
      gPush(false);
    }
  }
}
async function gPull(auto, ignoreSel) {
  const g = gget();
  if (!g.tok || !g.id || gBusy) return;
  if (isOffline()) {
    if (!auto) gst("オフラインのため取り込めませんでした", true, true);
    return;
  }
  gSetBusy(true, auto ? "" : "取り込み中…");
  gLastPull = Date.now();
  try {
    const d = await gRemote();
    /* 自動取り込みの待ち時間中にローカル編集・入力中・ダイアログ表示が起きたら上書きしない */
    if (auto && (gT || gDirty || dlg.cur || isEditingNow(ignoreSel))) return;
    const firstEmpty = !g.base && !g.baseSrv && gLocalEmpty(),
      remAt = +d.updatedAt || 0,
      locAt = S.updatedAt || 0,
      base = g.base || 0,
      srvAt = d._srvAt || "",
      baseSrv = g.baseSrv || "",
      srvChanged = !!(baseSrv && srvAt && srvAt !== baseSrv);
    /* 1. 競合・未送信変更の確認（自動取り込み時） */
    if (auto && !firstEmpty) {
      if (base === 0 && !baseSrv) {
        gst("この端末とGistの両方にデータがあります。設定のGist同期から「取り込む」か「送る」を選んでください。", true, true);
        return;
      }
      if (locAt > base) {
        if (remAt > base || srvChanged) {
          gst("ほかの端末でも更新されています。「取り込む」か「送る」（上書き）を選んでください。", true, true);
          return;
        }
        /* タブ終了直前の送信漏れなど、ローカルにだけ未送信の変更が残っていれば自動で送る */
        gDirty = true;
        return;
      }
      if (remAt <= locAt && !srvChanged) {
        gset({ base: Math.max(base, remAt), baseSrv: srvAt || baseSrv });
        gst("最新です（" + nowHM() + "）", true);
        return;
      }
    }
    /* 2. データの反映・移行・ローカル保存 */
    if (!firstEmpty) snap();
    else {
      store.undoBuf = null;
      $("#undo").hidden = true;
    }
    S = norm(d);
    store.futureLock = !!S.futureV;
    localSave();
    const upd = { base: +d.updatedAt || 0, baseSrv: srvAt };
    if (!auto && g.auto === undefined) {
      upd.auto = true;
      $("#g-auto").checked = true;
    }
    gset(upd);
    render();
    gst("取り込みました（" + nowHM() + "）", true);
    if (!auto) toast("Gistから取り込みました", !!store.undoBuf);
    else if (!firstEmpty) toast("Gistから最新のデータを取り込みました", !!store.undoBuf);
  } catch (e) {
    gst("取り込めませんでした：" + e.message, true, true);
  } finally {
    gSetBusy(false);
    if (gDirty) {
      const need = (S.updatedAt || 0) > (gget().base || 0);
      gDirty = false;
      if (need) gPush(false);
    }
  }
}
function gAutoPull(minGap, ignoreSel) {
  const g = gget();
  if (isOffline()) return;
  if (!g.auto || !g.tok || !g.id || gBusy || gT || dlg.cur || isEditingNow(ignoreSel)) return;
  if (minGap && Date.now() - gLastPull < minGap) return;
  gPull(true, ignoreSel);
}
["#g-tok", "#g-id"].forEach((sel) => {
  $(sel).addEventListener("input", gSaveInputs);
  $(sel).addEventListener("change", () => {
    gSaveInputs();
    if (sel === "#g-id") $("#g-id").value = gget().id || "";
    gAutoPull(0, "#g-tok, #g-id");
  });
});
$("#g-auto").addEventListener("change", (e) => {
  gSaveInputs();
  gset({ auto: e.target.checked });
  if (e.target.checked) gAutoPull(0);
});
$("#g-push").onclick = () => {
  gSaveInputs();
  if (!gget().tok) {
    gst("GitHubのトークンを入れてください");
    return;
  }
  gPush(false, true);
};
$("#g-pull").onclick = () => {
  gSaveInputs();
  if (!gget().tok) {
    gst("GitHubのトークンを入れてください");
    return;
  }
  if (!gget().id) {
    gst("GistのIDを入れてください");
    return;
  }
  gPull(false);
};
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) gAutoPull(5000);
});
addEventListener("focus", () => gAutoPull(5000));
addEventListener("pageshow", () => gAutoPull(5000));
addEventListener("online", () => {
  const g = gget();
  if (g.auto && g.tok && !g.id && (S.updatedAt || 0) > (g.base || 0)) gPush(false);
  else gAutoPull(0);
});
