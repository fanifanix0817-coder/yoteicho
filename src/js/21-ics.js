/* iPhoneのカレンダー用 .ics の書き出し */
function icsText(opt) {
  const L = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//yoteicho//JA",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "X-WR-CALNAME:予定帳",
    "X-WR-TIMEZONE:Asia/Tokyo",
    "BEGIN:VTIMEZONE",
    "TZID:Asia/Tokyo",
    "BEGIN:STANDARD",
    "DTSTART:19700101T000000",
    "TZOFFSETFROM:+0900",
    "TZOFFSETTO:+0900",
    "TZNAME:JST",
    "END:STANDARD",
    "END:VTIMEZONE",
  ];
  const stamp = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d+/, ""),
    cnt = { ev: 0, tk: 0, cl: 0, sc: 0 };
  const tx = (s) =>
    String(s || "")
      .replace(/\\/g, "\\\\")
      .replace(/;/g, "\\;")
      .replace(/,/g, "\\,")
      .replace(/\r\n|\r|\n/g, "\\n");
  const uidHash = (s) => {
    let h = 2166136261;
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return (h >>> 0).toString(16).padStart(8, "0");
  };
  const uidSafe = (s) => {
    const rawS = String(s || ""),
      clean = rawS.replace(/[^A-Za-z0-9._-]/g, "");
    return clean && clean === rawS ? clean : (clean ? clean + "-" : "u-") + uidHash(rawS);
  };
  const reTrig = /^-P(?:T\d+[HMS]|\d+D)$/;
  const dd = (ds) => ds.replace(/-/g, ""),
    dt = (ds, hm) =>
      hm === "24:00"
        ? "TZID=Asia/Tokyo:" + dd(addD(ds, 1)) + "T000000"
        : "TZID=Asia/Tokyo:" + dd(ds) + "T" + hm.replace(":", "") + "00";
  /* 終わりの日時。終了が開始より前なら翌日に終わる予定、同じ時刻ならRFC 5545準拠のため1分後 */
  const endDT = (ds, s, e) =>
    e && e < s ? dt(addD(ds, 1), e) : e && e === s ? dt(ds, fromM(toM(s) + 1)) : dt(ds, endOf(s, e));
  const ve = (u, sum, lines) => {
    L.push(
      "BEGIN:VEVENT",
      "UID:" + uidSafe(u) + "@yoteicho",
      "DTSTAMP:" + stamp,
      "SUMMARY:" + tx(sum),
      ...lines,
      "END:VEVENT",
    );
  };
  /* 予定（単発・複数日・くり返し） */
  if (opt.ev)
    S.events.forEach((e) => {
      const ln = [];
      if (e.note) ln.push("DESCRIPTION:" + tx(e.note));
      if (e.repeat) {
        const iv = e.repeat === "biweekly" ? ";INTERVAL=2" : "";
        if (e.start) {
          ln.push(
            "DTSTART;" + dt(e.date, e.start),
            "DTEND;" + endDT(e.date, e.start, e.end),
            "RRULE:FREQ=WEEKLY" + iv + (e.until ? ";UNTIL=" + dd(e.until) + "T145959Z" : ""),
          );
          (e.skip || []).forEach((d) => ln.push("EXDATE;" + dt(d, e.start)));
        } else {
          ln.push(
            "DTSTART;VALUE=DATE:" + dd(e.date),
            "DTEND;VALUE=DATE:" + dd(addD(e.date, 1)),
            "RRULE:FREQ=WEEKLY" + iv + (e.until ? ";UNTIL=" + dd(e.until) : ""),
          );
          (e.skip || []).forEach((d) => ln.push("EXDATE;VALUE=DATE:" + dd(d)));
        }
      } else if (e.endDate > e.date) {
        if (e.start || e.end)
          ln.push("DTSTART;" + dt(e.date, e.start || "00:00"), "DTEND;" + dt(e.endDate, e.end || "24:00"));
        else ln.push("DTSTART;VALUE=DATE:" + dd(e.date), "DTEND;VALUE=DATE:" + dd(addD(e.endDate, 1)));
      } else if (e.start) {
        ln.push("DTSTART;" + dt(e.date, e.start), "DTEND;" + endDT(e.date, e.start, e.end));
      } else ln.push("DTSTART;VALUE=DATE:" + dd(e.date), "DTEND;VALUE=DATE:" + dd(addD(e.date, 1)));
      ve("e-" + e.id, e.title, ln);
      cnt.ev++;
    });
  /* 課題の締切（未完了のみ・アラーム付き） */
  if (opt.tk)
    S.tasks
      .filter((t) => !t.done)
      .forEach((t) => {
        const tm = t.time || "23:59",
          endTm = fromM(toM(tm) + 1),
          ln = ["DTSTART;" + dt(t.due, tm), "DTEND;" + dt(t.due, endTm)];
        const d = [t.course, t.note].filter(Boolean).join("\n");
        if (d) ln.push("DESCRIPTION:" + tx(d));
        [cf("al1"), cf("al2")]
          .filter((g, i, a) => g && reTrig.test(g) && a.indexOf(g) === i)
          .forEach((g) =>
            ln.push(
              "BEGIN:VALARM",
              "ACTION:DISPLAY",
              "DESCRIPTION:" + tx("締切：" + t.title),
              "TRIGGER:" + g,
              "END:VALARM",
            ),
          );
        ve("t-" + t.id, "締切：" + t.title, ln);
        cnt.tk++;
      });
  /* 授業（今日から最終クオーター終了まで） */
  if (opt.cl) {
    const td = today(),
      last = S.terms.reduce((m, t) => (t.end > m ? t.end : m), td),
      ex = exDays(),
      examSet = new Set(S.exam);
    for (let ds = td, n = 0; ds <= last && n < 800; ds = addD(ds, 1), n++) {
      const cd = classDay(ds, ex, examSet);
      if (!cd.term || !cd.k) continue;
      S.periods.forEach((p, i) => {
        const ck = cd.k + "-" + (i + 1),
          c = cd.term.classes[ck];
        if (!c || !c.name) return;
        const ov = S.ovr[ovk(ds, ck)] || {};
        if (ov.cancel) return;
        const ln = ["DTSTART;" + dt(ds, p.s), "DTEND;" + endDT(ds, p.s, p.e)];
        if (ov.room || c.room) ln.push("LOCATION:" + tx(ov.room || c.room));
        ln.push("DESCRIPTION:" + tx(i + 1 + "限" + (c.teacher ? " " + c.teacher : "")));
        ve("c-" + dd(ds) + "-" + ck, c.name, ln);
        cnt.cl++;
      });
    }
  }
  /* タイムスケジュール（イベント日程） */
  if (opt.sc)
    (S.schedules || []).forEach((sc) =>
      sc.items.forEach((it) => {
        const end = schedEnd(it),
          ln = ["DTSTART;" + dt(it.date, it.start), "DTEND;" + dt(it.date, end)];
        if (it.place) ln.push("LOCATION:" + tx(it.place));
        const desc = [sc.name, it.note].filter(Boolean).join("\n");
        if (desc) ln.push("DESCRIPTION:" + tx(desc));
        ve("sc-" + sc.id + "-" + it.id, it.title, ln);
        cnt.sc++;
      }),
    );
  L.push("END:VCALENDAR");
  /* 1行は75バイトまで。超える分は空白で始まる次の行へ折り返す */
  const enc = new TextEncoder(),
    fold = (l) => {
      let out = "",
        buf = "",
        n = 0;
      for (const ch of l) {
        const b = enc.encode(ch).length;
        if (n + b > 74) {
          out += buf + "\r\n ";
          buf = "";
          n = 1;
        }
        buf += ch;
        n += b;
      }
      return out + buf;
    };
  return { text: L.map(fold).join("\r\n") + "\r\n", cnt };
}
$("#ics-dl").onclick = async () => {
  const opt = {
    ev: $("#ix-ev").checked,
    tk: $("#ix-tk").checked,
    cl: $("#ix-cl").checked,
    sc: !!$("#ix-sc")?.checked,
  };
  if (!opt.ev && !opt.tk && !opt.cl && !opt.sc) {
    toast("書き出すものを選んでください", false);
    return;
  }
  const r = icsText(opt),
    n = r.cnt.ev + r.cnt.tk + r.cnt.cl + r.cnt.sc;
  if (!n) {
    toast("書き出す予定がありません", false);
    return;
  }
  const st = await saveFile("yoteicho-" + stampD() + ".ics", r.text, "text/calendar");
  const parts = [
    r.cnt.ev ? "予定" + r.cnt.ev : "",
    r.cnt.tk ? "課題" + r.cnt.tk : "",
    r.cnt.cl ? "授業" + r.cnt.cl : "",
    r.cnt.sc ? "タイムスケジュール" + r.cnt.sc : "",
  ].filter(Boolean);
  toast(
    st === "ok" ? "書き出しました（" + parts.join("・") + "）" : "この画面ではファイルを保存できませんでした",
    false,
  );
};

