export const types = [
  "Доход",
  "Расход",
  "Перевод",
  "Доход ИП",
  "Расход ИП",
  "Чужие +",
  "Чужие −",
  "Взял в долг",
  "Выдал заём",
  "Вернул долг",
  "Возврат займа",
  "Погашение кредита",
  "В накопления",
  "Из накоплений",
  "В резерв налогов",
  "Налог из резерва",
  "Комиссия",
  "Проценты",
  "Кешбэк",
  "Корректировка",
  "Налог",
];
export const categories =
  "Прочее Продукты Дом Топливо Запчасти Сервис Телефон Интернет Подписки Кредиты Налоги Здоровье Личное Досуг Пенсионные Социальные".split(
    " ",
  );
export const uid = () => crypto.randomUUID(),
  today = () =>
    new Date(Date.now() - new Date().getTimezoneOffset() * 60000)
      .toISOString()
      .slice(0, 10);
export const check = (v, m = "Некорректные данные") => {
  if (!v) throw Error(m);
};
export function safe(n) {
  check(Number.isSafeInteger(n), "Сумма вне диапазона");
  return n;
}
export function money(s) {
  s = String(s).replace(/\s/g, "").replace(",", ".");
  check(/^[+-]?\d+(\.\d{1,2})?$/.test(s), "Проверьте сумму");
  let [a, b = ""] = s.split(".");
  return safe(Number(a + b.padEnd(2, "0")));
}
export const fmt = (n) =>
  (safe(n) / 100).toLocaleString("ru-RU", { maximumFractionDigits: 2 }) + " ₸";
export function initial() {
  return {
    version: 1,
    rev: 0,
    accounts: [
      "Halyk",
      "Halyk ИП",
      "Halyk QORJIN",
      "Kaspi Gold",
      "Kaspi Депозит",
      "Freedom",
      "Freedom Копилка",
      "Наличные",
    ].map((name) => ({ id: uid(), name, start: "2000-01-01", opening: 0 })),
    rows: [],
    settings: {},
    categories,
  };
}
export const posted = (r) => r.status === "Проведено";
export const delta = (r, id) =>
  r.account === id ? r.amount : r.to === id ? -r.amount : 0;
export const balance = (d, a, end = "9999-12-31") =>
  d.rows
    .filter((r) => posted(r) && r.date >= a.start && r.date <= end)
    .reduce((s, r) => safe(s + delta(r, a.id)), a.opening);
export function validate(d) {
  check(
    d.version === 1 &&
      d.accounts.length &&
      Array.isArray(d.rows) &&
      Array.isArray(d.categories) &&
      d.settings,
  );
  let ids = new Set();
  for (let x of [...d.accounts, ...d.rows]) {
    check(x.id && !ids.has(x.id));
    ids.add(x.id);
  }
  for (let a of d.accounts) {
    check(a.name.trim() && a.start);
    safe(a.opening);
    balance(d, a);
  }
  for (let r of d.rows) {
    check(
      types.includes(r.type) &&
        r.date &&
        safe(r.amount) &&
        ["Проведено", "Ожидает"].includes(r.status),
    );
    for (let id of [r.account, ...(r.to ? [r.to] : [])])
      check(
        d.accounts.some((a) => a.id === id && a.start <= r.date),
        "Проверьте счёт и дату открытия",
      );
    check(r.account !== r.to);
    if (r.type === "Корректировка") check(r.purpose.trim(), "Укажите причину");
  }
  return d;
}
