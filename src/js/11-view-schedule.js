/* タイムスケジュールモード：バーチカル時間軸、イベント管理、今日・週の専用描画 */
const schedEnd = (it) => {
  if (!it || !it.start) return "";
  if (it.end && (it.end === "24:00" || it.end > it.start)) return it.end;
  return fromM(Math.min(toM(it.start) + (+cf("evLen") || 60), 1440));
};
function curSched() {
  const list = S.schedules || [];
  if (!list.length) return null;
  const sid = cf("schedId");
  if (sid) {
    const hit = list.find((x) => x.id === sid);
    if (hit) return hit;
  }
  const td = today();
  return (
    list.find((x) => x.start <= td && td <= x.end) ||
    list.filter((x) => x.start > td).sort((a, b) => a.start.localeCompare(b.start))[0] ||
    list[list.length - 1]
  );
}
function schedDays(sc) {
  if (!sc) return [];
  const out = [];
  for (let d = sc.start, n = 0; d <= sc.end && n < 31; d = addD(d, 1), n++) out.push(d);
  return out;
}
function schedDayNum(sc, ds) {
  if (!sc || ds < sc.start || ds > sc.end) return 0;
  return daysDiff(sc.start, ds) + 1;
}
function schedItemsOn(ds, sc) {
  sc = sc || curSched();
  if (!sc) return [];
  return sc.items
    .filter((it) => it.date === ds)
    .slice()
    .sort(
      (a, b) =>
        a.start.localeCompare(b.start) ||
        schedEnd(b).localeCompare(schedEnd(a)) ||
        String(a.title).localeCompare(String(b.title), "ja"),
    );
}
/* 次の項目の既定の開始・終了時刻（その日の最後の項目の直後、なければ 09:00〜10:00。23:59以降に空きがなければ空欄） */
function nextSchedSlot(sc, ds) {
  const its = schedItemsOn(ds, sc);
  if (!its.length) return { start: "09:00", end: "10:00" };
  let lastM = 0;
  its.forEach((it) => {
    const em = toM(schedEnd(it));
    if (em > lastM) lastM = em;
  });
  if (lastM >= 23 * 60 + 59) return { start: "", end: "" };
  const sM = lastM,
    eM = Math.min(sM + (+cf("evLen") || 60), 23 * 60 + 59);
  return { start: fromM(sM), end: fromM(eM) };
}
/* 重なる時間ブロックを横並びに配置する */
function layoutDayBlocks(items) {
  const blocks = items.map((it) => {
    const end = schedEnd(it),
      sM = toM(it.start),
      eM = Math.max(sM + 15, toM(end));
    return { it, end, sM, eM, col: 0, cols: 1 };
  });
  const finish = (cl) => {
    const ends = [];
    cl.forEach((b) => {
      let c = ends.findIndex((e) => e <= b.sM);
      if (c < 0) {
        c = ends.length;
        ends.push(b.eM);
      } else ends[c] = b.eM;
      b.col = c;
    });
    const total = ends.length || 1;
    cl.forEach((b) => (b.cols = total));
  };
  let cl = [],
    maxEnd = -1;
  blocks.forEach((b) => {
    if (cl.length && b.sM >= maxEnd) {
      finish(cl);
      cl = [];
      maxEnd = -1;
    }
    cl.push(b);
    if (b.eM > maxEnd) maxEnd = b.eM;
  });
  if (cl.length) finish(cl);
  return blocks;
}
function calcHourRange(items) {
  if (!items.length) return [8, 22];
  let lo = 24,
    hi = 0;
  items.forEach((it) => {
    const sH = Math.floor(toM(it.start) / 60),
      eH = Math.ceil(toM(schedEnd(it)) / 60);
    if (sH < lo) lo = sH;
    if (eH > hi) hi = eH;
  });
  lo = Math.max(0, lo - 1);
  hi = Math.min(24, hi + 1);
  if (hi - lo < 8) {
    hi = Math.min(24, lo + 8);
    if (hi - lo < 8) lo = Math.max(0, hi - 8);
  }
  return [lo, hi];
}
/* 共通バーチカル時間軸（今日=1列、週=7列、タイムスケジュール=イベント全日程） */
function vtimelineHTML(days, sc, opt) {
  opt = opt || {};
  const mode = opt.mode || "event",
    editable = !!opt.editable,
    showAdd = !!opt.showAdd,
    td = today(),
    now = nowHM(),
    nowM = toM(now),
    byDay = days.map((ds) => schedItemsOn(ds, sc)),
    all = byDay.flat(),
    [loH, hiH] = calcHourRange(all),
    hrs = hiH - loH,
    startM = loH * 60,
    totalM = hrs * 60,
    hourNums = [];
  for (let h = loH; h < hiH; h++) hourNums.push(h);
  const head =
    mode === "day"
      ? ""
      : html`<div class="vt-head"><div class="vt-corner" aria-hidden="true"></div>${days.map((ds) => {
          const g = pd(ds).getDay(),
            dn = schedDayNum(sc, ds),
            cls = (ds === td ? "wtd " : "") + (dn ? "in-ev" : "");
          return html`<div class="vt-dh ${cls}"><div class="vt-dh-t">${
            dn ? html`<span class="vt-dayn">${dn}日目</span>` : ""
          }<b class="${g === 0 || hol(ds) ? "sun" : g === 6 ? "sat" : ""}">${jd(ds)}</b>${
            ds === td ? html`<span class="vt-tdb">今日</span>` : ""
          }</div>${
            showAdd
              ? html`<button type="button" class="ghost wadd" data-new="sched-item" data-ds="${ds}" aria-label="${jd(ds)}に項目を追加">＋</button>`
              : ""
          }</div>`;
        })}</div>`;
  const axis = html`<div class="vt-axis" aria-hidden="true">${hourNums.map(
    (h) => html`<div class="vt-al"><span>${pad(h)}:00</span></div>`,
  )}<span class="vt-al-end">${pad(hiH)}:00</span></div>`;
  const cols = days.map((ds, idx) => {
    const isT = ds === td,
      blocks = layoutDayBlocks(byDay[idx]),
      dn = schedDayNum(sc, ds);
    const slots = hourNums.map((h) => {
      const hm = pad(h) + ":00";
      return editable
        ? html`<button type="button" class="vt-hr vt-slot" data-slot="${ds}|${hm}" aria-label="${jd(ds)} ${hm}に項目を追加"><span>＋ ${hm}</span></button>`
        : html`<div class="vt-hr" aria-hidden="true"></div>`;
    });
    const itemsH = blocks.map((b) => {
      const it = b.it,
        end = b.end,
        durM = Math.max(15, toM(end) - toM(it.start)),
        cur = isT && it.start <= now && now < end,
        past = isT && end <= now && !cur,
        short = durM < 35,
        topPct = ((b.sM - startM) / totalM) * 100,
        hPct = ((b.eM - b.sM) / totalM) * 100,
        lPct = (b.col / b.cols) * 100,
        wPct = 100 / b.cols,
        st = [
          `top:${topPct.toFixed(3)}%`,
          `height:${hPct.toFixed(3)}%`,
          `left:calc(${lPct.toFixed(3)}% + 2px)`,
          `width:calc(${wPct.toFixed(3)}% - 4px)`,
          it.color ? `--c:${it.color}` : "",
        ]
          .filter(Boolean)
          .join(";") + ";";
      return html`<button type="button" class="vtb${(it.color ? " col" : "") + (cur ? " now" : past ? " past" : "") + (short ? " short" : "")}" data-scitem="${sc.id}|${it.id}" data-ds="${ds}"${
        editable ? raw(' data-edit="1"') : ""
      } style="${st}" aria-label="${it.start}から${end} ${it.title}${it.place ? " " + it.place : ""}">${
        cur ? html`<span class="vt-bd">進行中</span>` : ""
      }<span class="vt-tm">${it.start}${short ? "" : "〜" + end}</span><span class="vt-ti">${it.title}</span>${
        it.place && durM >= 40 ? html`<span class="vt-pl">${it.place}</span>` : ""
      }</button>`;
    });
    const nowLine =
      isT && nowM >= startM && nowM <= hiH * 60
        ? html`<div class="vt-now" style="top:${(((nowM - startM) / totalM) * 100).toFixed(3)}%" aria-label="現在時刻 ${now}">${
            mode === "day" ? html`<span>いま ${now}</span>` : ""
          }</div>`
        : "";
    return html`<div class="vt-col${(isT ? " wtd" : "") + (dn ? " in-ev" : "")}">${slots}<div class="vt-items">${itemsH}${nowLine}</div></div>`;
  });
  return html`<div class="vt-wrap"><div class="vt vt-${mode}${editable ? " vt-ed" : ""}" style="--vt-cols:${days.length};--vt-hrs:${hrs}">${head}<div class="vt-body">${axis}<div class="vt-cols">${cols}</div></div></div></div>`;
}
/* タイムスケジュールモード：今日の画面 */
function rTodaySched(t) {
  const sc = curSched(),
    bar = $("#ag-sc-bar"),
    vt = $("#ag-vt"),
    side = $("#today-side-sc");
  if (!sc) {
    bar.hidden = true;
    bar.innerHTML = "";
    vt.innerHTML = html`<div class="empty-act"><span>タイムスケジュール（イベント）がまだありません。</span>${
      isEditOn()
        ? html`<button type="button" class="pri" data-new="sched-event">＋イベントを作成</button>`
        : html`<a class="empty-lk" href="#prefs">設定から読み込む・編集を有効にする</a>`
    }</div>`;
    side.innerHTML = html`<h2>イベント日程</h2><p class="empty">イベントを作成すると、日程ごとの概要がここに表示されます。</p>`;
    return;
  }
  const days = schedDays(sc),
    dayItems = schedItemsOn(t, sc);
  bar.hidden = false;
  bar.innerHTML = html`<div class="sc-bar-hd"><strong>${sc.name}</strong><span class="meta">${jd(sc.start)}${
    sc.end !== sc.start ? " 〜 " + jd(sc.end) : ""
  }（${days.length}日間）</span></div><div class="sc-pills">${days.map((ds, i) => {
    const active = ds === t;
    return html`<button type="button" class="sc-pill" data-jump="${ds}" aria-pressed="${String(active)}"><b>${i + 1}日目</b><span>${jd(ds)}</span></button>`;
  })}</div>`;
  if (!dayItems.length) {
    const inEv = t >= sc.start && t <= sc.end;
    vt.innerHTML = html`<div class="empty-act"><span>${
      inEv ? jd(t) + " の項目はまだありません。" : "この日は「" + sc.name + "」の期間外です。"
    }</span><span class="empty-btns">${
      !inEv ? html`<button type="button" class="pri" data-jump="${sc.start}">1日目（${jd(sc.start)}）を見る</button>` : ""
    }${isEditOn() ? html`<button type="button" data-new="sched-item" data-ds="${t}">＋この日に項目を追加</button>` : ""}</span></div>`;
  } else {
    vt.innerHTML = vtimelineHTML([t], sc, { mode: "day", editable: false, showAdd: false });
  }
  /* 右欄：イベント全日程の概要（1タップで日切替）＋ 次の日の予定 */
  const ovRows = days.map((ds, i) => {
    const its = schedItemsOn(ds, sc),
      maxEnd = its.reduce((m, it) => {
        const e = schedEnd(it);
        return e > m ? e : m;
      }, ""),
      span = its.length ? its[0].start + "〜" + maxEnd : "項目なし",
      cur = ds === t;
    return html`<li class="${cur ? "cur" : ""}"><button type="button" class="sc-ovb" data-jump="${ds}" aria-current="${
      cur ? "date" : "false"
    }"><span class="sc-ovd"><b>${i + 1}日目</b> ${jd(ds)}</span><span class="sc-ovm">${its.length ? its.length + "件・" + span : span}</span></button></li>`;
  });
  const tm = addD(t, 1),
    tmIts = schedItemsOn(tm, sc),
    tmBlock = html`<h2 class="h2s">${view.agOff ? "次の日 " : "明日 "}${jd(tm)}</h2><ul class="mini">${
      tmIts.length
        ? tmIts.map(
            (it) =>
              html`<li tabindex="0" role="button" data-scitem="${sc.id}|${it.id}" data-ds="${tm}"><span class="mt">${it.start}</span><span class="mn">${
                it.color ? html`<i class="dot" style="--c:${it.color}"></i>` : ""
              }${it.title}</span></li>`,
          )
        : html`<li class="none">予定なし</li>`
    }</ul>`;
  side.innerHTML = html`<h2>${sc.name} の日程</h2><ul class="sc-ov">${ovRows}</ul>${tmBlock}`;
}
/* タイムスケジュールモード：週の画面 */
function rWeekSched(w0, ds7) {
  const sc = curSched(),
    box = $("#wk-vt"),
    jb = $("#w-evjump");
  $("#wnote").innerHTML = "";
  if (!sc) {
    jb.hidden = true;
    box.innerHTML = html`<div class="empty-act"><span>タイムスケジュール（イベント）がまだありません。</span>${
      isEditOn()
        ? html`<button type="button" class="pri" data-new="sched-event">＋イベントを作成</button>`
        : html`<a class="empty-lk" href="#prefs">設定から読み込む・編集を有効にする</a>`
    }</div>`;
    return;
  }
  const inWeek = ds7.some((d) => d >= sc.start && d <= sc.end);
  jb.hidden = inWeek;
  jb.textContent = "「" + sc.name + "」の週へ";
  box.innerHTML = vtimelineHTML(ds7, sc, { mode: "week", editable: false, showAdd: isEditOn() });
}
/* タイムスケジュール画面（イベント全日程のバーチカル表示＋編集モード） */
function syncScEditBtn() {
  const b = $("#sc-edit"),
    p = $("#sc-edit-panel"),
    ab = $("#sc-add-item"),
    eb = $("#sc-ev-edit"),
    nb = $("#sc-new-ev"),
    has = !!(S.schedules && S.schedules.length),
    canEd = isEditOn(),
    ed = canEd && view.scEdit;
  if (nb) nb.hidden = !canEd;
  if (b) {
    b.hidden = !canEd || !has;
    b.textContent = ed ? "編集を終了" : "編集";
    b.setAttribute("aria-pressed", String(ed));
    b.classList.toggle("pri", ed);
  }
  if (ab) ab.hidden = !canEd || !has;
  if (eb) eb.hidden = !canEd || !has;
  if (p) p.hidden = !ed || !has;
}
function rSchedList(force) {
  const box = $("#sc-list");
  if (!box || (!force && box.contains(document.activeElement))) return;
  box.innerHTML = html`${(S.schedules || []).map(
    (sc) =>
      html`<div class="trow sc-erow" data-scid="${sc.id}"><input data-scf="name" value="${sc.name}" aria-label="イベント名"><input type="date" data-scf="start" value="${sc.start}" aria-label="開始日"><input type="date" data-scf="end" value="${sc.end}" aria-label="終了日"><button type="button" class="danger-btn" data-scdel aria-label="${sc.name}を削除">削除</button></div>`,
  )}`;
}
function rSched() {
  syncScEditBtn();
  const list = S.schedules || [],
    sc = curSched();
  $("#sc-seg").innerHTML = html`${list.map(
    (s) => html`<button type="button" data-sc="${s.id}" aria-pressed="${String(s === sc)}">${s.name}</button>`,
  )}`;
  if (!sc) {
    $("#sc-r").textContent = "合宿・旅行・学園祭など、数日間の特別イベント用タイムスケジュールを作成できます。";
    $("#sc-body").innerHTML = html`<div class="empty-act"><span>タイムスケジュール（イベント）がまだありません。</span>${
      isEditOn()
        ? html`<button type="button" class="pri" data-new="sched-event">＋イベントを作成</button>`
        : html`<a class="empty-lk" href="#prefs">設定から読み込む・編集を有効にする</a>`
    }</div>`;
    rSchedList();
    return;
  }
  const days = schedDays(sc),
    td = today(),
    live = sc.start <= td && td <= sc.end,
    canEd = isEditOn(),
    ed = canEd && view.scEdit;
  $("#sc-r").textContent =
    jd(sc.start) +
    (sc.end !== sc.start ? " 〜 " + jd(sc.end) : "") +
    "（" +
    days.length +
    "日間）・項目 " +
    sc.items.length +
    "件" +
    (live ? "（開催中）" : "") +
    (ed ? "　※時間帯を押すと項目を追加できます" : "");
  $("#sc-body").innerHTML = html`${vtimelineHTML(days, sc, {
    mode: "event",
    editable: ed,
    showAdd: canEd,
  })}${
    !ed && !sc.items.length
      ? html`<div class="empty-act"><span>まだ項目がありません。</span>${
          canEd
            ? html`<span class="empty-btns"><button type="button" class="pri" data-new="sched-item" data-ds="${sc.start}">＋項目を追加</button><button type="button" id="sc-go-edit">時間帯から追加する</button></span>`
            : ""
        }</div>`
      : ""
  }`;
  rSchedList();
}
/* タイムスケジュール画面の操作 */
$("#sc-edit").addEventListener("click", () => {
  if (!isEditOn()) return;
  view.scEdit = !view.scEdit;
  keepFocus(rSched);
});
$("#sc-ev-edit").addEventListener("click", () => {
  if (!isEditOn()) return;
  const sc = curSched();
  if (sc) openMd("sched-event", sc.id, null, { edit: true });
});
$("#sc-body").addEventListener("click", (e) => {
  if (!isEditOn()) return;
  if (e.target.id === "sc-go-edit") {
    view.scEdit = true;
    keepFocus(rSched);
    return;
  }
  const sl = e.target.closest("[data-slot]");
  if (sl) {
    const [ds, hm] = sl.dataset.slot.split("|"),
      sc = curSched();
    if (!sc) return;
    const endH = Math.min(toM(hm) + (+cf("evLen") || 60), 23 * 60 + 59);
    openMd("sched-item", null, ds, { scId: sc.id, start: hm, end: fromM(endH), edit: true });
  }
});
$("#w-evjump").addEventListener("click", () => {
  const sc = curSched();
  if (!sc) return;
  view.wk0 = wkOf(pd(sc.start));
  keepFocus(rWeek);
});
$("#add-sc").addEventListener("click", () => {
  if (!isEditOn()) return;
  openMd("sched-event", null);
});
$("#sc-list").addEventListener("change", (e) => {
  if (!isEditOn()) return;
  const t = e.target,
    f = t.dataset.scf,
    row = t.closest("[data-scid]");
  if (!f || !row) return;
  const sc = (S.schedules || []).find((x) => x.id === row.dataset.scid);
  if (!sc) return;
  const v = t.value.trim();
  if (f === "name" ? !v : !reD.test(v)) {
    t.value = sc[f];
    return;
  }
  if ((f === "start" && v > sc.end) || (f === "end" && v < sc.start)) {
    t.value = sc[f];
    toast("開始日は終了日以前にしてください", false);
    return;
  }
  const ns = f === "start" ? v : sc.start,
    ne = f === "end" ? v : sc.end,
    span = daysDiff(ns, ne) + 1;
  if (span > 31) {
    t.value = sc[f];
    toast("イベントの期間は31日以内にしてください", false);
    return;
  }
  const out = sc.items.filter((it) => it.date < ns || it.date > ne);
  if (out.length) {
    t.value = sc[f];
    toast("期間外になる項目が " + out.length + "件あります（例：" + jd(out[0].date) + "）。先に項目を移動または削除してください", false);
    return;
  }
  snap();
  sc[f] = v;
  S.schedules.sort((a, b) => a.start.localeCompare(b.start));
  save();
  toast("保存しました", true);
});
$("#sc-list").addEventListener("focusout", (e) => {
  if (!$("#sc-list").contains(e.relatedTarget)) setTimeout(rSchedList, 0);
});
$("#sc-list").addEventListener("click", (e) => {
  if (!isEditOn()) return;
  const d = e.target.closest("[data-scdel]");
  if (!d) return;
  const id = d.closest("[data-scid]").dataset.scid,
    sc = (S.schedules || []).find((x) => x.id === id);
  if (!sc) return;
  const go = () => {
    snap();
    S.schedules = S.schedules.filter((x) => x.id !== id);
    if (cf("schedId") === id) S.cfg = Object.assign({}, S.cfg, { schedId: "" });
    if (!S.schedules.length) view.scEdit = false;
    save();
    rSchedList(true);
    toast("「" + sc.name + "」を削除しました", true);
  };
  if (sc.items.length)
    ask(
      "「" + sc.name + "」を削除しますか？",
      "このイベントに含まれる " + sc.items.length + "件の項目もすべて削除されます。直後なら「元に戻す」で戻せます。",
      "削除する",
      go,
      null,
      { danger: true },
    );
  else go();
});
