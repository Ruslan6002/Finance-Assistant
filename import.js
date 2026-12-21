import { types, uid, money, check } from "./core.js";
const profiles = [
  ["Kaspi Депозит", /kaspi|каспи/i, /депозит|вклад|deposit/i],
  ["Kaspi Gold", /kaspi\s*gold/i],
  ["Halyk QORJIN", /halyk|халык|народный банк/i, /qorjin|депозит|вклад/i],
  ["Halyk ИП", /halyk|халык|народный банк/i, /\bIP\b|ИП\s|бизнес|business/i],
  ["Halyk", /halyk|халык|народный банк/i],
  ["Freedom Копилка", /freedom|фридом/i, /копилка|депозит|вклад/i],
  ["Freedom", /freedom|фридом/i],
];
function date(s) {
  let a = String(s).trim().split(" ")[0].split(/[./-]/);
  if (a[0].length < 4) a.reverse();
  if (a[0].length === 2) a[0] = "20" + a[0];
  let v = a.join("-");
  check(
    /^\d{4}-\d\d-\d\d$/.test(v) && new Date(v).toISOString().startsWith(v),
    "Дата",
  );
  return v;
}
const value = (s) =>
  money(
    String(s)
      .replace(/₸|KZT|тг\.?/gi, "")
      .replace("−", "-"),
  );
export function csv(text) {
  let sep = [";", "\t", ","].find((c) => text.split("\n")[0].includes(c)),
    result = [],
    row = [],
    s = "",
    quoted = false;
  for (let i = 0; i < text.length; i++) {
    let c = text[i];
    if (c === '"') {
      if (quoted && text[i + 1] === '"') {
        s += c;
        i++;
      } else quoted = !quoted;
    } else if (!quoted && (c === sep || c === "\n")) {
      row.push(s.trim());
      s = "";
      if (c === "\n") {
        result.push(row);
        row = [];
      }
    } else s += c;
  }
  check(!quoted, "Незакрытая кавычка");
  if (s || row.length) result.push([...row, s.trim()]);
  return result;
}
export function table(data, meta = {}) {
  let h = data.shift()?.map((x) => String(x).toLowerCase().trim()) || [];
  check(
    h.includes("дата") && (h.includes("сумма") || h.includes("дебет")),
    "Ожидаются Дата и Сумма",
  );
  let rows = [],
    errors = [];
  data.forEach((cells, index) => {
    if (!cells.some(Boolean)) return;
    let get = (...keys) =>
      String(cells[h.findIndex((k) => keys.includes(k))] ?? "").trim();
    try {
      let amount = get("сумма")
        ? value(get("сумма"))
        : value(get("кредит") || 0) - Math.abs(value(get("дебет") || 0));
      check(amount, "Нулевая сумма");
      let status = get("статус");
      check(
        !status ||
          /^(проведено|исполнено|posted|ожидает|pending|в обработке)$/i.test(
            status,
          ),
        "Статус " + status,
      );
      let row = {
        date: date(get("дата")),
        amount,
        bankId: get("id", "номер документа"),
        party: get("контрагент", "детали"),
        purpose: get("назначение", "описание", "операция"),
        status: /ожидает|pending|обработке/i.test(status)
          ? "Ожидает"
          : "Проведено",
        source: meta.source,
        meta,
        type: amount > 0 ? types[0] : types[1],
        owner: "",
      };
      let fee = value(get("комиссия") || 0);
      rows.push(row);
      if (fee)
        rows.push({
          ...row,
          amount: -Math.abs(fee),
          type: types[16],
          purpose: "Комиссия",
          bankId: row.bankId ? row.bankId + "/fee" : "",
        });
    } catch (e) {
      errors.push(index + 2 + " · " + e.message + " · " + cells.join(" "));
    }
  });
  for (let row of rows)
    row.original = [row.date, row.amount, row.party, row.purpose];
  return { rows, errors, meta };
}
const amountPattern =
  /[+−-]?\s*\d(?:[\d \u00a0]*\d)?[.,]\d{2}(?:\s*(?:₸|KZT|тг))?/gi;
export function statement(lines, source) {
  check(lines.some(l=>l.trim()), "PDF без текстового слоя. Загрузите электронную выписку банка.");
  let text = lines.join("\n"),
    profile = profiles.find(([, a, b]) => a.test(text) && (!b || b.test(text)));
  check(profile, "Неизвестный формат PDF");
  let extract = (re) => lines.find((l) => re.test(l)) || "";
  let meta = {
    source,
    bank: profile[0],
    account: text.match(/KZ[A-Z0-9]{18}/i)?.[0],
    period: extract(/период|с \d\d[./].*по/i),
    opening: extract(/начальн|входящ|на начало/i),
    closing: extract(/конечн|исходящ|на конец/i),
  };
  for (let key of ["opening", "closing"]) {
    let tokens = meta[key].match(amountPattern);
    if (tokens?.length === 1) meta[key + "Tiyn"] = value(tokens[0]);
  }
  const dates = meta.period.match(/\d{2}[./]\d{2}[./]\d{2,4}|\d{4}-\d\d-\d\d/g) || [];
  if(dates.length===2){try{meta.from=date(dates[0]);meta.until=date(dates[1]);}catch{delete meta.from;delete meta.until;}}
  let data = [
      ["Дата", "Сумма", "Описание", "Контрагент", "id", "Статус", "Комиссия"],
    ],
    errors = [];
  let debit = false;
  for (let l of lines) {
    if (/дебет.*кредит/i.test(l)) {
      debit = true;
      continue;
    }
    let m = l.match(/^(\d{2}[./]\d{2}[./]\d{2,4}|\d{4}-\d\d-\d\d)\s+(.*)$/);
    if (!m) {
      if (/^\d{1,2}[./]\d|^[+−-]\s*\d/.test(l)) errors.push(l);
      continue;
    }
    let s = m[2].replace(/^\d\d:\d\d(:\d\d)?\s*/, "");
    let id = s.match(/(?:ID|№)\s*:?\s*([\w-]+)/i)?.[1] || "",
      status =
        s.match(/ожидает|в обработке|pending|отменено|отклонено/i)?.[0] || "";
    let fee = s.match(/комиссия[: ]+([\d ]+[.,]\d\d)/i);
    if (fee) s = s.replace(fee[0], "");
    let amounts = s.match(amountPattern) || [],
      amt = amounts[0];
    if (debit && amounts.length === 2) {
      let [a, b] = amounts.map(value);
      if (a && b) {
        errors.push(l);
        continue;
      }
      amt = (b - Math.abs(a)) / 100;
    } else if (amounts.length !== 1) {
      errors.push(l);
      continue;
    } else if (!/[+−-]/.test(amt)) {
      if (/покупка|снятие|расход|списание|оплата/i.test(s)) amt = "-" + amt;
      else if (!/пополнение|зачисление|приход/i.test(s)) {
        errors.push(l);
        continue;
      }
    }
    data.push([
      m[1],
      amt,
      s.replace(amountPattern, "").trim(),
      s.match(/контрагент[: ]+([^|;]+)/i)?.[1] || "",
      id,
      status,
      fee?.[1] || "",
    ]);
  }
  let out = table(data, meta);
  out.errors.push(...errors);
  if(meta.openingTiyn != null && meta.closingTiyn != null){
    meta.difference = meta.closingTiyn-meta.openingTiyn-out.rows.filter(r=>r.status==="Проведено").reduce((sum,r)=>sum+r.amount,0);
  }
  return out;
}
export async function parse(file) {
  let source = file.name;
  if (/\.csv$/i.test(source)) return table(csv(await file.text()), { source });
  if (/\.xlsx$/i.test(source)) {
    let wb = new ExcelJS.Workbook();
    await wb.xlsx.load(await file.arrayBuffer());
    return table(
      wb.worksheets[0]
        .getSheetValues()
        .slice(1)
        .filter(Boolean)
        .map((row) =>
          row
            .slice(1)
            .map((v) => (v instanceof Date ? v.toISOString().slice(0, 10) : v)),
        ),
      { source },
    );
  }
  let pdf = await import("./vendor/pdf.min.mjs");
  pdf.GlobalWorkerOptions.workerSrc = "./vendor/pdf.worker.min.mjs";
  let doc = await pdf.getDocument({
    data: await file.arrayBuffer(),
    isEvalSupported: false,
  }).promise;
  let lines = [];
  try {
    for (let i = 1; i <= doc.numPages; i++) {
      let { items } = await (await doc.getPage(i)).getTextContent(),
        groups = [];
      for (let item of items) {
        if (!item.str?.trim()) continue;
        let y = item.transform[5],
          g = groups.find((g) => Math.abs(g.y - y) < 2);
        if (!g) groups.push((g = { y, items: [] }));
        g.items.push(item);
      }
      for (let g of groups.sort((a, b) => b.y - a.y))
        lines.push(
          g.items
            .sort((a, b) => a.transform[4] - b.transform[4])
            .map((i) => i.str.trim())
            .join(" "),
        );
    }
  } finally {
    await doc.destroy();
  }
  return statement(lines, source);
}
export function suggest(existing, rows) {
  const used = new Set();
  const fingerprint = r => JSON.stringify(r.original || [r.date,r.amount,r.party||"",r.purpose||""]);
  return rows.map(r => {
    const available = existing.filter(x=>!used.has(x.id)&&x.account===r.account);
    const exactId = r.bankId && available.find(x=>x.bankId===r.bankId);
    const exact = available.filter(x=>!(r.bankId&&x.bankId)&&fingerprint(x)===fingerprint(r));
    const manual = available.filter(x=>!x.bankId&&!x.original&&!x.link&&!x.to&&x.date===r.date&&x.amount===r.amount);
    const b = exactId || exact[0] || manual[0];
    const ambiguous = Boolean(b && (!exactId && (!b.original || exact.length>1 || manual.length>1) || exactId && (b.amount!==r.amount || b.date!==r.date)));
    if(b) used.add(b.id);
    const action = !b ? "Добавить" : b.status==="Ожидает"&&r.status==="Проведено" ? "Заменить" : "Пропустить";
    return {r,b,action,ambiguous};
  });
}
export function merge(d, items) {
  for (let { r, b, action } of items) {
    if (action === "Пропустить") continue;
    if (action === "Заменить") {
      check(b);
      let i = d.rows.findIndex((x) => x.id === b.id);
      check(i >= 0);
      check(!b.link && !b.to, "Сначала отмените связь перевода");
      d.rows[i] = {
        ...b,
        ...r,
        id: b.id,
        owner: b.owner || r.owner,
        category: b.category || r.category,
        comment: b.comment || r.comment,
        split: b.split || r.split,
        type: b.type || r.type,
      };
    } else {
      check(
        !r.bankId ||
          !d.rows.some((x) => x.account === r.account && x.bankId === r.bankId),
        "Повтор ID " + r.bankId,
      );
      d.rows.push({ ...r, id: uid() });
    }
  }
}
