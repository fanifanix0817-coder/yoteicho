/* JSONのバックアップと読み込み、自動の控え、古いデータの整理 */
const backup = () =>
  JSON.stringify(Object.assign({ app: "yoteicho", exportedAt: new Date().toISOString() }, S), null, 1);
$("#js-dl").onclick = async () => {
  const st = await saveFile("yoteicho-backup-" + stampD() + ".json", backup(), "application/json");
  toast(
    st === "ok" ? "バックアップを書き出しました" : "保存できませんでした。「JSONをコピー」をお使いください",
    false,
  );
};
$("#js-cp").onclick = async () => {
  const t = backup();
  try {
    await navigator.clipboard.writeText(t);
    toast("JSONをコピーしました", false);
  } catch (e) {
    const ta = $("#js-paste"),
      det = ta.closest("details");
    if (det) det.open = true;
    ta.value = t;
    ta.focus();
    ta.select();
    toast("下の欄に出しました。全体を選択してコピーしてください", false);
  }
};
function importJSON(text) {
  let j;
  try {
    j = JSON.parse(text);
  } catch (e) {
    toast("JSONとして読めませんでした", false);
    return;
  }
  if (
    !j ||
    typeof j !== "object" ||
    !(Array.isArray(j.tasks) || Array.isArray(j.events) || Array.isArray(j.terms) || Array.isArray(j.schedules))
  ) {
    toast("予定帳のデータではないようです", false);
    return;
  }
  if ((+j.v || 0) > DATA_V) {
    toast("新しい形式のデータ（v" + j.v + "）のため読み込めません。ページを再読み込みしてください", false);
    return;
  }
  const n = norm(j);
  delete n.migrated;
  ask(
    "データを読み込みますか？",
    "読み込むデータ：予定 " +
      n.events.length +
      "件・課題 " +
      n.tasks.length +
      "件・クオーター " +
      n.terms.length +
      "件" +
      (n.schedules.length ? "・イベント " + n.schedules.length + "件" : "") +
      "。今のデータ（予定 " +
      S.events.length +
      "件・課題 " +
      S.tasks.length +
      "件）を置き換えるか、足し合わせるかを選んでください。足し合わせると、予定・課題・クオーター・タイムスケジュール・休業日・試験期間・振替・休講などのうち、今のデータにないものだけを加えます。",
    "置き換える",
    () => {
      snap();
      S = n;
      S.events.forEach(fixEv);
      view.ttSel = null;
      save();
      toast("読み込みました（置き換え）", true);
    },
    {
      label: "今のデータに足す",
      fn: () => {
        snap();
        const hasEv = new Set(S.events.map((e) => e.id)),
          hasTk = new Set(S.tasks.map((t) => t.id));
        let addEv = 0,
          addTk = 0,
          addTm = 0,
          addSc = 0,
          skip = 0;
        n.events.forEach((e) => {
          if (!hasEv.has(e.id)) {
            S.events.push(fixEv(e));
            hasEv.add(e.id);
            addEv++;
          } else skip++;
        });
        n.tasks.forEach((t) => {
          if (!hasTk.has(t.id)) {
            S.tasks.push(t);
            hasTk.add(t.id);
            addTk++;
          } else skip++;
        });
        Object.keys(n.ovr).forEach((k) => {
          if (!hasOwn(S.ovr, k)) S.ovr[k] = n.ovr[k];
        });
        Object.keys(n.att).forEach((k) => {
          if (!hasOwn(S.att, k)) S.att[k] = n.att[k];
        });
        /* クオーターは同じIDがなければ加える。既存の空クオーターと同じID（例: 初期の t1）なら取り込む側で置き換える */
        const byId = new Map(S.terms.map((t) => [t.id, t]));
        n.terms.forEach((t) => {
          const ex = byId.get(t.id);
          if (!ex) {
            S.terms.push(t);
            byId.set(t.id, t);
            addTm++;
          } else if (!Object.keys(ex.classes || {}).length && Object.keys(t.classes || {}).length) {
            Object.assign(ex, t);
            addTm++;
          } else skip++;
        });
        S.terms.sort((a, b) => a.start.localeCompare(b.start));
        Object.keys(n.off).forEach((k) => {
          if (!hasOwn(S.off, k)) S.off[k] = n.off[k];
        });
        Object.keys(n.swap).forEach((k) => {
          if (!hasOwn(S.swap, k)) S.swap[k] = n.swap[k];
        });
        S.exam = [...new Set(S.exam.concat(n.exam))].sort();
        S.applied = [...new Set(S.applied.concat(n.applied))];
        const scById = new Map((S.schedules || []).map((s) => [s.id, s]));
        (n.schedules || []).forEach((sc) => {
          const ex = scById.get(sc.id);
          if (!ex) {
            S.schedules.push(sc);
            scById.set(sc.id, sc);
            addSc += sc.items.length || 1;
          } else {
            const hasIt = new Set(ex.items.map((x) => x.id));
            sc.items.forEach((it) => {
              if (!hasIt.has(it.id)) {
                const ns = it.date < ex.start ? it.date : ex.start,
                  ne = it.date > ex.end ? it.date : ex.end;
                if (Math.round((pd(ne).getTime() - pd(ns).getTime()) / 864e5) + 1 > 31) {
                  skip++;
                  return;
                }
                ex.start = ns;
                ex.end = ne;
                ex.items.push(it);
                hasIt.add(it.id);
                addSc++;
              } else skip++;
            });
          }
        });
        S.schedules.sort((a, b) => a.start.localeCompare(b.start));
        save();
        const added = [
          addEv ? "予定 " + addEv + "件" : "",
          addTk ? "課題 " + addTk + "件" : "",
          addTm ? "クオーター " + addTm + "件" : "",
          addSc ? "タイムスケジュール " + addSc + "件" : "",
        ].filter(Boolean);
        toast(
          added.length
            ? added.join("・") + "を追加しました" + (skip ? "（同一ID " + skip + "件はスキップ）" : "")
            : "新しく追加する項目はありませんでした" + (skip ? "（同一ID " + skip + "件）" : ""),
          true,
        );
      },
    },
    { danger: true },
  );
}
$("#js-in-btn").onclick = () => $("#js-in").click();
$("#js-in").addEventListener("change", async (e) => {
  const f = e.target.files && e.target.files[0];
  if (!f) return;
  try {
    importJSON(await f.text());
  } catch (err) {
    toast("ファイルを読めませんでした", false);
  }
  e.target.value = "";
});
$("#js-pin").onclick = () => {
  const t = $("#js-paste").value.trim();
  if (t) importJSON(t);
};
/* 自動の控え：毎日最初に開いたときの状態を、この端末に7日分 */
const SK = LK + "-snaps";
const getSnaps = () => {
  try {
    const a = JSON.parse(localStorage.getItem(SK) || "[]");
    return Array.isArray(a) ? a : [];
  } catch (e) {
    return [];
  }
};
function dailySnap() {
  const td = today(),
    a = getSnaps();
  if (a[0] && a[0].d === td) return;
  if (gLocalEmpty()) return;
  a.unshift({ d: td, t: Date.now(), data: JSON.parse(JSON.stringify(S)) });
  try {
    localStorage.setItem(SK, JSON.stringify(a.slice(0, 7)));
  } catch (e) {}
}
function rSnaps() {
  const a = getSnaps();
  $("#snaps").innerHTML = a.length
    ? html`${a.map((x, i) => {
        const t = new Date(x.t),
          dd = x.data || {};
        return html`<li><span>${jd(x.d)} ${pad(t.getHours())}:${pad(t.getMinutes())} 時点・予定 ${(dd.events || []).length}件・課題 ${
          (dd.tasks || []).length
        }件${(dd.schedules || []).length ? "・イベント " + dd.schedules.length + "件" : ""}</span><button type="button" data-snap="${i}">この時点に戻す</button></li>`;
      })}`
    : html`<li class="meta">まだありません（毎日最初に開いたときに作ります）</li>`;
}

$("#snaps").addEventListener("click", (e) => {
  const b = e.target.closest("[data-snap]");
  if (!b) return;
  const x = getSnaps()[+b.dataset.snap];
  if (!x) return;
  ask(
    "この時点に戻しますか？",
    jd(x.d) + "の控えの内容で、今のデータを置き換えます。直後なら「元に戻す」で取り消せます。",
    "この時点に戻す",
    () => {
      snap();
      S = norm(x.data);
      delete S.migrated;
      view.ttSel = null;
      save();
      toast(jd(x.d) + "の時点に戻しました", true);
    },
    null,
    { danger: true },
  );
});
/* 古いデータの整理 */
$("#cl-d").value = addD(today(), -180);
$("#cl-go").onclick = () => {
  const d = $("#cl-d").value;
  if (!reD.test(d)) return;
  const oe = (e) => (e.repeat ? e.until && e.until < d : evEnd(e) < d),
    ot = (t) => t.done && t.due < d,
    /* 日ごとの変更（休講・教室）は、その日が過ぎたもの */
    oo = (k) => k.split("|")[0] < d,
    ne = S.events.filter(oe).length,
    nt = S.tasks.filter(ot).length,
    no = Object.keys(S.ovr).filter(oo).length,
    na = orphanAtt().length;
  if (!ne && !nt && !no && !na) {
    toast(jd(d) + "より前に終わったものはありません", false);
    return;
  }
  ask(
    "古いデータを削除しますか？",
    jd(d) +
      "より前に終わった予定 " +
      ne +
      "件と、完了済みの課題 " +
      nt +
      "件、過ぎた日の休講・教室の変更 " +
      no +
      "件を削除します。" +
      (na ? "時間割にもうない科目の出欠の記録 " + na + "件も消します。" : ""),
    "削除する",
    () => {
      snap();
      S.events = S.events.filter((e) => !oe(e));
      S.tasks = S.tasks.filter((t) => !ot(t));
      for (const k in S.ovr) if (oo(k)) delete S.ovr[k];
      pruneOvr();
      orphanAtt().forEach((k) => delete S.att[k]);
      save();
      pruneNotified();
      toast("予定" + ne + "件・課題" + nt + "件などを削除しました", true);
    },
    null,
    { danger: true },
  );
};
