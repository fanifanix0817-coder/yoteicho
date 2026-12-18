# 別端末への移植用・変更履歴メモ（2026-12-18）

ベースビルド：`ee17e12`（`Deploy yoteicho public build`）  
対象コミット：`6bfd8b1`, `7a6bfbf`

> [!NOTE]
> 別端末の分割ソース構成（`src/js/*.js` + `style.css`）へそのまま反映できるよう、変更内容を元ファイル単位に整理しています。別端末側で反映したあと、そちらのビルドスクリプトで `app.js` / `index.html` のキャッシュハッシュを再生成してください。

---

## 変更 1：時間割モードで当日の予定終了後に「明日の最初の予定」までの開始カウントダウンを表示（`6bfd8b1`）

### 仕様
- **対象**：時間割モード（`!isSchedMode()`）限定。タイムスケジュールモードには影響しない。
- **表示条件**：
  1. 「今日」タブで現在の日付（`ds === today()`）を表示しているとき（前日・翌日へ移動中やカレンダー画面では出さない）。
  2. 当日の進行中・これから始まる時間付きの授業／予定がもうないとき（終日予定は除外）。
  3. 翌日（`addD(ds, 1)`）に時間付きの授業／予定（`firstOf`）があるとき。
- **表示内容**：
  - 今日の予定一覧（`#ag`）の**最下部**に、破線区切りの控えめな行（`.agenda li.nextday`）を追加。
  - 左欄に `明日 / HH:MMから`、右欄に予定名と `開始まで○時間○分`（毎分の `tick()` で自動更新、タップで閲覧モーダルが開く）。
  - 既存の別タブ用上部バー（`#nowbar`）の「明日」カードにも、同じく `・開始まで○時間○分` を追加。

### 反映先と差分

#### 1) `src/js/08-items.js`
```diff
 const isNow = (ds, s, e) => !!s && ds === today() && s <= nowHM() && nowHM() < endOf(s, e);
 const minsTo = (t) => toM(t) - toM(nowHM());
+const minsToNextDay = (t) => 1440 - toM(nowHM()) + toM(t);
 const leftEndM = (x) => (x.ov ? 1440 - toM(nowHM()) + toM(x.e) : minsTo(endOf(x.s, x.e)));
 const endLabel = (x) => (x.ov ? "翌" + x.e : endOf(x.s, x.e));
 const dur = (m) => (m >= 60 ? Math.floor(m / 60) + "時間" + (m % 60 ? (m % 60) + "分" : "") : m + "分");
-const firstOf = (ds) =>
-  itemsOn(ds).filter((x) => x.kind !== "task" && !x.cancelled && x.s && !x.allday && !(x.lst && x.s === "00:00"))[0];
+const firstOf = (ds, ix) =>
+  itemsOn(ds, ix).filter((x) => x.kind !== "task" && !x.cancelled && x.s && !x.allday && !(x.lst && x.s === "00:00"))[0];
```

`rNow()` 内（`else if (!cur.length && curView() !== "today")`）：
```diff
     if (f)
       parts.push(
-        html`<a href="#today" class="nb tmr"><b>明日</b><span class="nt">${f.title}</span><span class="nm">${jd(tm)} ${f.s}から</span></a>`,
+        html`<a href="#today" class="nb tmr"><b>明日</b><span class="nt">${f.title}</span><span class="nm">${jd(tm)} ${f.s}から・開始まで${dur(minsToNextDay(f.s))}</span></a>`,
       );
```

#### 2) `src/js/09-parts.js`（`agendaHTML` 内）
```diff
     nt = opt.noClass ? "" : dayNote(ds, ix && ix.ex, ix && ix.exam),
     nh = nt ? html`<p class="dnote">${nt}</p>` : "";
-  if (!it.length) return html`${nh}<div class="empty">予定はありません。</div>`;
+  const nextDayRow = () => {
+    if (!(opt.gaps && isT)) return "";
+    const hasCur = it.some((x) => x.kind !== "task" && !x.cancelled && !x.allday && isNow(ds, x.s, x.e)),
+      hasNext = it.some((x) => x.kind !== "task" && !x.cancelled && x.s && !x.allday && x.s > n);
+    if (hasCur || hasNext) return "";
+    const tm = addD(ds, 1),
+      f = firstOf(tm, ix);
+    if (!f) return "";
+    return html`<li class="nextday" tabindex="0" role="button" data-k="${f.kind}" data-id="${f.id || f.key}" data-ds="${tm}"><div class="t">明日<small>${f.s}から</small></div><div><div class="ti">${tagOf(f)}${f.title}</div><div class="meta">開始まで${dur(minsToNextDay(f.s))}</div></div></li>`;
+  };
+  const ndRow = nextDayRow();
+  if (!it.length) return html`${nh}<div class="empty">予定はありません。</div>${ndRow}`;
```

`agendaHTML` 末尾の `return`：
```diff
       x.meta ? html`<div class="meta">${lk(x.meta)}</div>` : ""
     }</div></li>`;
-  })}`;
+  })}${ndRow}`;
```

#### 3) `style.css`（`.agenda li.nowl` の直後）
```css
.agenda li.nextday {
  padding: 9px 4px;
  border-bottom: 1px dashed var(--line);
}
.agenda .empty + li.nextday {
  border-top: 1px dashed var(--line);
}
.agenda li.nextday .t {
  font-size: 0.82rem;
  font-weight: 700;
  color: var(--sub);
  line-height: 1.3;
  letter-spacing: 0.04em;
  align-self: center;
}
.agenda li.nextday .ti {
  font-size: 0.9rem;
}
```

---

## 変更 2：カレンダーの連続期間（冬季休業・試験期間など）を切れ目のない横帯で表示（`7a6bfbf`）

### 仕様
- 2日以上連続する `calTag`（`冬季休業` などの休業期間、`試験期間` など）について、初日だけ文字を置くのではなく、**開始日から終了日まで日付マスをまたぐ連続横帯（`.dl2.zband`）** として描画。
- 開始日に左端縦線（`.zbs`）、終了日に右端縦線（`.zbe`）、週をまたぐ場合は行頭でラベルを再表示（`.zrs` / `.zre`）。
- 祝日（例：`元日`）と重なっても期間帯が常に一番上に揃う順序とし、月をまたいだ翌月セル（`.day.o`）上でも連続性が途切れないようにする。
- 複数日予定（`.chip.band.be`）にも終了端の縦線を追加。スマホ幅（`max-width: 600px`）対応済み。

### 反映先と差分

#### 1) `src/js/13-view-calendar.js`（`rCal` 内）
```diff
-    const tg = calTag(ds),
-      pv = tg && i % 7 !== 0 ? calTag(addD(ds, -1)) : null,
-      cont = !!(tg && pv && pv.k === tg.k && pv.t === tg.t);
-    if (tg && !cont) ch.unshift(html`<span class="dl2">${tg.t}</span>`);
-    const hn = hol(ds);
+    const hn = hol(ds),
+      tg = calTag(ds),
+      p1 = tg ? calTag(addD(ds, -1)) : null,
+      n1 = tg ? calTag(addD(ds, 1)) : null,
+      prevSame = !!(tg && p1 && p1.k === tg.k && p1.t === tg.t),
+      nextSame = !!(tg && n1 && n1.k === tg.k && n1.t === tg.t),
+      isSpan = prevSame || nextSame,
+      rowStart = i % 7 === 0,
+      rowEnd = i % 7 === 6;
     if (hn && (!tg || tg.t !== hn)) ch.unshift(html`<span class="dl2 sun">${hn}</span>`);
+    if (tg) {
+      if (isSpan) {
+        const zc =
+          "dl2 zband z-" +
+          tg.k +
+          (!prevSame ? " zbs" : rowStart ? " zrs" : "") +
+          (!nextSame ? " zbe" : rowEnd ? " zre" : "");
+        ch.unshift(html`<span class="${zc}">${!prevSame || rowStart ? tg.t : raw("&nbsp;")}</span>`);
+      } else ch.unshift(html`<span class="dl2">${tg.t}</span>`);
+    }
```

#### 2) `style.css`（通常表示：`.chip.band.be` / `.dl2` 付近）
```diff
 .chip.band.be {
   margin-right: 0;
+  border-right: 2px solid var(--ink);
 }
 .dl2 {
   font-size: 0.68rem;
   color: var(--sub);
   white-space: nowrap;
   overflow: hidden;
   text-overflow: ellipsis;
 }
+.dl2.zband {
+  position: relative;
+  z-index: 1;
+  box-sizing: border-box;
+  background: color-mix(in srgb, var(--ink) 10%, var(--bg));
+  color: var(--ink);
+  font-weight: 500;
+  line-height: 1.45;
+  padding: 1px 6px;
+  margin: 0 -7px 1px -6px;
+  border-top: 1px solid color-mix(in srgb, var(--ink) 20%, transparent);
+  border-bottom: 1px solid color-mix(in srgb, var(--ink) 20%, transparent);
+}
+.dl2.zband.z-ep {
+  background: var(--shu-bg);
+  color: var(--shu);
+  border-top-color: color-mix(in srgb, var(--shu) 35%, transparent);
+  border-bottom-color: color-mix(in srgb, var(--shu) 35%, transparent);
+}
+.dl2.zband.zbs {
+  margin-left: 0;
+  padding-left: 5px;
+  border-left: 2px solid var(--sub);
+}
+.dl2.zband.z-ep.zbs {
+  border-left-color: var(--shu);
+}
+.dl2.zband.zbe {
+  margin-right: 0;
+  border-right: 2px solid var(--sub);
+}
+.dl2.zband.z-ep.zbe {
+  border-right-color: var(--shu);
+}
+.dl2.zband.zrs {
+  margin-left: -6px;
+}
+.dl2.zband.zre {
+  margin-right: -6px;
+}
```

#### 3) `style.css`（`@media (max-width: 600px)` 内）
```diff
   .chip.band.be {
     margin-right: 0;
+    border-right: 2px solid var(--ink);
   }
   .dl2 {
     font-size: 0.56rem;
     line-height: 1.22;
     text-overflow: clip;
   }
+  .dl2.zband {
+    line-height: 1.35;
+    padding: 1px 3px;
+    margin: 0 -3px 1px -2px;
+  }
+  .dl2.zband.zbs {
+    margin-left: 0;
+    padding-left: 3px;
+  }
+  .dl2.zband.zbe {
+    margin-right: 0;
+  }
+  .dl2.zband.zrs {
+    margin-left: -2px;
+  }
+  .dl2.zband.zre {
+    margin-right: -2px;
+  }
```
