import test from "node:test";
import assert from "node:assert/strict";
import { initial, types, balance, validate } from "./core.js";
import { audit, report, totals, matches } from "./finance.js";
let d = initial(),
  [a, b] = d.accounts;
function add(i, n, x = {}) {
  let r = {
    account: a.id,
    type: types[i],
    amount: n * 100,
    date: "2026-01-01",
    status: "Проведено",
    owner: "Я",
    id: crypto.randomUUID(),
    ...x,
  };
  d.rows.push(r);
  return r;
}
test("split, fee, transfer, third-party, reserves", () => {
  add(0, 614123, { split: "Я=414123;А=200000" });
  add(0, 100000);
  add(0, 22000);
  add(2, -250000, { to: b.id });
  add(16, -250);
  add(5, 50000, { owner: "Б" });
  add(6, -50000, { owner: "Б" });
  let z = totals(d);
  assert.equal(z.income, 53612300);
  assert.equal(z.expense, 25000);
  assert.equal(z.owners.get("Б"), 0);
  add(14, -62000, { to: b.id });
  assert.equal(totals(d).assets, z.assets);
  assert.equal(totals(d).free, z.free - 6200000);
  add(15, -62000, { account: b.id });
  assert.equal(totals(d).free, z.free - 6200000);
  audit(validate(d));
});
test("pending, edit, reconcile and link", () => {
  d = initial();
  [a, b] = d.accounts;
  let r = add(1, -90, { status: "Ожидает" });
  assert.equal(balance(d, a), 0);
  r.status = "Проведено";
  r.amount = -8000;
  assert.equal(balance(d, a) - 1000, -9000);
  let t = add(0, 80, { account: b.id });
  assert.equal(matches(d, r)[0], t);
  r.link = t.id;
  t.link = r.id;
  audit(d);
  assert.equal(report(d.rows).income, 0);
  r.amount++;
  assert.throws(() => audit(d));
});
import { budget, vehicle } from "./finance.js";
test("daily, savings, mileage", () => {
  d = initial();
  [a, b] = d.accounts;
  add(0, 536123);
  d.settings.payday = "2026-01-11";
  let calc = () => budget(d, d.rows, "2026-01-01");
  assert.equal(calc().target, 5361230);
  assert.equal(calc().day, 5361230);
  for (let km of [100, 200, 300])
    add(1, -1000, { km, liters: 10, full: km !== 200, category: "Топливо" });
  assert.equal(calc().left, 5061230);
  assert.equal(vehicle(d.rows).rate, 10);
  d.settings.payday = "2025-12-31";
  assert.equal(calc().day, 0);
});
test("explicit transfer fee, removal and unassigned receipts", () => {
  d = initial();
  [a, b] = d.accounts;
  let r = add(1, -250250),
    t = add(0, 250000, { account: b.id });
  assert.equal(matches(d, r)[0], t);
  r.link = t.id;
  t.link = r.id;
  r.linkFee = 25000;
  audit(d);
  assert.equal(totals(d).fees, 25000);
  assert.equal(totals(d).expense, 25000);
  assert.equal(totals(d).income, 0);
  add(0, 300, { owner: "" });
  add(1, -20, { owner: "" });
  assert.equal(totals(d).free, -27000);
});
import { verify } from "./finance.js";
test("loans, distinct tax periods and damaged backup", () => {
  d = initial();
  [a, b] = d.accounts;
  add(7, 100);
  add(9, -50);
  add(8, -40);
  add(10, 15);
  add(20, -10, { taxPeriod: "01" });
  add(20, -10, { taxPeriod: "02" });
  let z = totals(verify(validate(d)));
  assert.equal(z.owed, 5000);
  assert.equal(z.lent, 2500);
  assert.equal(z.tax, 2000);
  assert.equal(z.income, 0);
  d.rows[0].date = "2026-02-30";
  assert.throws(() => verify(d));
});

import { homeAccounts } from "./finance.js";
test("home shows everyday balances; hiding accounts does not alter totals", () => {
  let ledger = initial();
  const [card, business, reserve, kaspi, deposit, freedom, savings, cash] = ledger.accounts;
  card.opening = 100000;
  business.opening = 50000;
  reserve.opening = 900000;
  kaspi.opening = 200000;
  freedom.opening = 500000;
  savings.opening = 50000;
  const before = totals(ledger).assets;
  assert.deepEqual(homeAccounts(ledger).map(a => a.name), [card.name, kaspi.name, freedom.name]);
  deposit.homeVisibility = "show";
  card.homeVisibility = "hide";
  freedom.archive = true;
  assert.deepEqual(homeAccounts(ledger).map(a => a.name), [kaspi.name, deposit.name]);
  assert.equal(totals(ledger).assets, before);
  assert.equal(ledger.accounts.length, 8);
});
test("custom reserve account hidden automatically, but can be shown explicitly", () => {
  const ledger = initial();
  const [card, destination] = ledger.accounts;
  card.opening = 200000;
  destination.name = "Другой счёт";
  ledger.rows.push({id:crypto.randomUUID(),account:card.id,to:destination.id,type:types[14],amount:-50000,date:"2026-01-01",status:"Проведено",owner:"Я"});
  assert.deepEqual(homeAccounts(ledger).map(a=>a.id),[card.id]);
  destination.homeVisibility="show";
  assert.equal(homeAccounts(ledger).length,2);
  assert.equal(totals(ledger).free,150000);
});
