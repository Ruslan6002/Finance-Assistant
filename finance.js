import { types, check, safe, money, balance, posted } from "./core.js";
export function parts(r) {
  if (!r.split) return [[r.owner?.trim() || "", r.amount]];
  let rows = r.split.split(";").map((s) => {
    let [owner, a] = s.split("=");
    check(owner.trim() && money(a) > 0, "Доли: Я=100;Анна=50");
    return [owner.trim(), Math.sign(r.amount) * money(a)];
  });
  check(
    rows.reduce((s, [, a]) => safe(s + a), 0) === r.amount,
    "Сумма долей не совпадает",
  );
  return rows;
}
export function audit(d) {
  for (let r of d.rows) {
    let i = types.indexOf(r.type);
    if ([5, 6].includes(i))
      check(
        parts(r).every(([o]) => o && o !== "Я"),
        "Укажите чужого владельца",
      );
    else parts(r);
    if (r.link) {
      let b = d.rows.find((x) => x.id === r.link);
      check(
        b?.link === r.id &&
          b.account !== r.account &&
          b.amount + r.amount + (b.linkFee || 0) + (r.linkFee || 0) === 0 &&
          posted(b) &&
          posted(r) &&
          !b.to &&
          !r.to,
        "Сначала отмените связь",
      );
    }
  }
  return d;
}
export function report(rows) {
  let z = {
    income: 0,
    expense: 0,
    business: 0,
    cost: 0,
    tax: 0,
    fees: 0,
    owed: 0,
    lent: 0,
    savings: 0,
    reserve: 0,
    interest: 0,
    cashback: 0,
    foreign: 0,
    unassigned: 0,
    unknown: 0,
    pending: 0,
    flow: 0,
    owners: new Map(),
    cats: new Map(),
  };
  for (let r of rows) {
    if (!posted(r)) {
      z.pending += r.amount;
      continue;
    }
    if (r.link) {
      if (r.linkFee) {
        z.fees += r.linkFee;
        z.expense += r.linkFee;
        z.flow -= r.linkFee;
        z.cats.set("Комиссия", (z.cats.get("Комиссия") || 0) + r.linkFee);
      }
      continue;
    }
    if (r.type === types[2]) continue;
    let i = types.indexOf(r.type);
    for (let [o, a] of parts(r)) {
      if (!r.to) z.flow += a;
      if (!o) {
        z.unknown += a;
        if (a > 0) z.unassigned += a;
        continue;
      }
      if (o !== "Я") {
        z.foreign += a;
        z.owners.set(o, safe((z.owners.get(o) || 0) + a));
        continue;
      }
      if ([0, 17, 18].includes(i)) z.income += a;
      if (i === 17) z.interest += a;
      if (i === 18) z.cashback += a;
      if (i === 3) z.business += a;
      if (i === 4) z.cost -= a;
      if ([7, 9, 11].includes(i)) z.owed += a;
      if ([8, 10].includes(i)) z.lent -= a;
      if ([12, 13].includes(i)) z.savings -= a;
      if (i === 14) z.reserve -= a;
      if (i === 15) z.reserve += a;
      if ([15, 20].includes(i)) z.tax -= a;
      if (i === 16) z.fees -= a;
      if ([1, 4, 15, 16, 20].includes(i)) {
        if (i !== 4) z.expense -= a;
        let k = r.category || r.type;
        z.cats.set(k, safe((z.cats.get(k) || 0) - a));
      }
    }
  }
  Object.values(z)
    .filter((x) => typeof x === "number")
    .forEach(safe);
  return z;
}
export function totals(d) {
  let z = report(d.rows),
    assets = d.accounts.reduce((s, a) => safe(s + balance(d, a)), 0);
  const reserved = (kind, legacy, typesForKind) => {
    const typed = d.accounts.filter(a => a.kind === kind);
    const covered = typed.reduce((sum,a) => sum + d.rows.filter(r => posted(r) && typesForKind.includes(r.type)).reduce((v,r) => v + (r.to === a.id ? -r.amount : r.account === a.id ? r.amount : 0),0),0);
    return safe(Math.max(0,legacy-covered) + typed.reduce((sum,a)=>sum+Math.max(0,balance(d,a)),0));
  };
  const savings = reserved("savings",z.savings,[types[12],types[13]]);
  const reserve = reserved("tax",z.reserve,[types[14],types[15]]);
  return {
    ...z,
    savings, reserve,
    assets,
    free: safe(
      assets -
        [...z.owners.values()].reduce((s, n) => s + Math.max(0, n), 0) -
        z.unassigned -
        savings - reserve,
    ),
    net: safe(assets - z.foreign - z.unknown + z.lent - z.owed),
  };
}
export function matches(d, r) {
  return d.rows
    .filter(
      (b) =>
        !b.link &&
        !b.to &&
        posted(b) &&
        b.account !== r.account &&
        b.amount > 0 &&
        b.amount <= -r.amount &&
        (-r.amount - b.amount <= Math.abs(r.amount) * 0.05 ||
          Boolean(b.bankId && b.bankId === r.bankId)),
    )
    .sort((a, b) => score(b) - score(a));
  function score(b) {
    return (
      (b.amount === -r.amount ? 10 : 0) +
      (r.bankId && r.bankId === b.bankId ? 100 : 0) -
      Math.abs(Date.parse(b.date) - Date.parse(r.date)) / 86400000
    );
  }
}

export function allocations(d, now) {
  const s=d.settings;
  const start=s.budgetStart || now.slice(0,7)+"-01";
  const buckets=[["fuelBudget","Топливо",["Топливо"]],["serviceBudget","Обслуживание авто",["Сервис","Замена масла","Запчасти"]]];
  return buckets.map(([key,name,categories])=>{
    const limit=s[key]||0;
    const spent=report(d.rows.filter(r=>r.date>=start&&r.date<=now&&categories.includes(r.category))).expense;
    const todaySpent=report(d.rows.filter(r=>r.date===now&&categories.includes(r.category))).expense;
    return {key,name,limit,spent,left:Math.max(0,limit-spent),coveredToday:Math.max(0,Math.min(todaySpent,limit-Math.max(0,spent-todaySpent)))};
  });
}
export function budget(d, rows, now) {
  let z = totals(d),
    s = d.settings;
  let days = Math.max(
    0,
    (Date.parse(s.payday) - Date.parse(now)) / 86400000 || 0,
  );
  const buckets = allocations(d,now);
  let spent = report(
    d.rows.filter((r) => r.date === now && r.type !== types[15]),
  ).expense;
  spent = Math.max(0,spent-buckets.reduce((sum,b)=>sum+b.coveredToday,0));
  let pot = safe(z.free - (s.obligations || 0) - (s.emergency || 0) - buckets.reduce((sum,b)=>sum+b.left,0));
  let day = days ? Math.floor(safe(pot + spent) / days) : 0;
  let target = safe(
    Number(
      (BigInt(Math.max(0, report(rows).income)) * BigInt(s.rate ?? 1000) +
        5000n) /
        10000n,
    ),
  );
  return {
    buckets,
    days,
    day,
    left: days ? day - spent : 0,
    week: days ? safe(day * Math.min(days, 7) - spent) : 0,
    pot,
    target,
    gap: Math.max(0, target - z.savings),
  };
}
export function vehicle(rows) {
  let fuel = rows
    .filter((r) => posted(r) && r.category === "Топливо" && r.km && r.liters)
    .sort((a, b) => a.km - b.km);
  let first = fuel.findIndex((r) => r.full),
    last = fuel.findLastIndex((r) => r.full);
  if (first < 0 || last <= first) return null;
  let distance = fuel[last].km - fuel[first].km,
    days =
      (Date.parse(fuel[last].date) - Date.parse(fuel[first].date)) / 86400000;
  if (distance <= 0 || days < 0) return null;
  let fills = fuel.slice(first + 1, last + 1);
  return {
    rate: (fills.reduce((s, r) => s + Number(r.liters), 0) * 100) / distance,
    price: fills.reduce((s, r) => s - r.amount, 0) / 100 / distance,
    daily: days ? distance / days : null,
  };
}
export function verify(d) {
  audit(d);
  check(d.settings && typeof d.settings === "object");
  let date = (v) =>
    typeof v === "string" &&
    /^\d{4}-\d\d-\d\d$/.test(v) &&
    new Date(v).toISOString().startsWith(v);
  check(
    d.categories.every((v) => typeof v === "string") &&
      typeof d.settings === "object" &&
      !Array.isArray(d.settings),
  );
  for (let a of d.accounts) {
    check(date(a.start) && (!a.end || date(a.end)));
    if (a.actual != null) safe(a.actual);
  }
  for (let r of d.rows) {
    if (r.linkFee) check(r.link && r.amount < 0 && safe(r.linkFee) > 0);
    check(date(r.date) && typeof r.id === "string");
    for (let key of [
      "party",
      "purpose",
      "comment",
      "owner",
      "category",
      "bankId",
      "split",
    ])
      check(r[key] == null || typeof r[key] === "string");
    check(Boolean(r.to) === [2, 12, 13, 14].includes(types.indexOf(r.type)));
    check(!r.km || Number.isFinite(+r.km));
    check(!r.liters || Number.isFinite(+r.liters));
  }
  let s = d.settings;
  for (let k of ["rate", "annual", "emergency", "obligations", "fuelBudget", "serviceBudget"])
    if (s[k] != null) check(safe(s[k]) >= 0);
  check(!s.payday || date(s.payday));
  check(!s.budgetStart || date(s.budgetStart));
  check(!s.rules || typeof s.rules === "string");
  budget(d, d.rows, new Date().toISOString().slice(0, 10));
  return d;
}

/** Account visibility is presentation only; never changes accounting totals. */
export function homeAccounts(d) {
  return d.accounts.filter(a => {
    if (a.archive || a.homeVisibility === "hide") return false;
    if (a.homeVisibility === "show") return true;
    if (a.kind) return ["card","cash"].includes(a.kind) && balance(d,a) !== 0;
    if (/депозит|копилка|qorjin|вклад|накоплен|резерв|deposit|savings|(?:^|[\s—-])ип(?:$|[\s—-])/i.test(a.name)) return false;
    if (d.rows.some(r => posted(r) && r.to === a.id && [types[12], types[14]].includes(r.type))) return false;
    return balance(d, a) !== 0;
  });
}
