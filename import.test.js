import test from "node:test";
import assert from "node:assert/strict";
import { statement, csv, table, suggest, merge } from "./import.js";
for (let bank of [
  "Kaspi Gold",
  "Halyk",
  "Halyk ИП",
  "Halyk QORJIN",
  "Freedom",
  "Freedom Копилка",
])
  test(bank, () => {
    let x = statement(
      [bank, "01.01.2026 -2 500,00 Покупка", "02.01.2026 ошибочная строка"],
      "test",
    );
    assert.equal(x.meta.bank, bank);
    assert.equal(x.rows[0].amount, -250000);
    assert.equal(x.errors.length, 1);
  });
test("overlap, repeated payments, pending", () => {
  let rows = table(
    csv("Дата;Сумма;Описание\n01.02.2026;100;test\n01.02.2026;100;test"),
  ).rows;
  let d = { rows: [] };
  let run = (x) => merge(d, suggest(d.rows, x));
  run(rows);
  run(rows);
  run(rows.slice(1));
  assert.equal(d.rows.length, 2);
  d.rows[0].status = "Ожидает";
  run(rows);
  assert.equal(d.rows[0].status, "Проведено");
  assert.equal(d.rows.length, 2);
});
test("manual changes retain statement identity and balance metadata", () => {
  let x = statement(
    ["Kaspi Gold", "На начало 1 000,00 ₸", "01.01.2026 +500,00 Shop"],
    "synthetic",
  );
  assert.equal(x.meta.openingTiyn, 100000);
  let d = { rows: [] };
  merge(d, suggest([], x.rows));
  d.rows[0].purpose = "edited";
  merge(d, suggest(d.rows, x.rows));
  assert.equal(d.rows.length, 1);
});
