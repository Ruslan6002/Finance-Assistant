import { verify, homeAccounts } from "./finance.js";
import { budget, vehicle } from "./finance.js";
import { importer, excel, download } from "./preview.js";
import { audit, totals, report, matches } from "./finance.js";
import { open, write, testMode } from "./db.js";
import {
  initial,
  types,
  uid,
  today,
  check,
  money,
  fmt,
  balance,
  validate,
  posted,
} from "./core.js";
const $ = (s) => document.querySelector(s),
  modal = $("dialog"),
  tabs = ["Главная", "Операции", "Счета", "Анализ", "Настройки"];
let d,
  page = 0,
  actions = [],
  filters = { from: today().slice(0, 7) + "01", until: today() },
  selected = new Set();
const esc = (v) =>
  String(v ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll('"', "&quot;");
const btn = (title, fn, c = "") =>
  `<button type=button class="${c}" data-i="${actions.push(fn) - 1}">${title}</button>`;
document.onclick = async (e) => {
  let b = e.target.closest("[data-i]");
  if (b)
    try {
      await actions[b.dataset.i]();
    } catch (e) {
      alert(e.message);
    }
};
const name = (id) => d.accounts.find((a) => a.id === id)?.name || "";
const accounts = () =>
  d.accounts.map((a) => [a.id, a.name + (a.archive ? " · архив" : "")]);
function field(k, title, v = "", type = "text") {
  let options = Array.isArray(type);
  return `<label>${title}${
    options
      ? `<select name="${k}">${type
          .map((o) => {
            let [id, t] = Array.isArray(o) ? o : [o, o];
            return `<option value="${esc(id)}" ${id === v ? "selected" : ""}>${esc(t)}</option>`;
          })
          .join("")}</select>`
      : `<input name="${k}" ${type === "sum" ? "inputmode=decimal" : `type="${type}"`} value="${esc(v)}" ${type === "checkbox" && v ? "checked" : ""}>`
  }</label>`;
}
function form(title, fields, save, extra = "") {
  modal.innerHTML = `<form><h2>${title}</h2>${fields}${btn("Отмена", () => modal.close())}<button class=primary>Сохранить</button>${extra}</form>`;
  modal.showModal();
  modal.scrollTop = 0;
  modal.querySelector("form").onsubmit = async (e) => {
    e.preventDefault();
    let f = e.target,
      b = f.querySelector(".primary");
    b.disabled = true;
    try {
      let x = Object.fromEntries(new FormData(f));
      for (let i of f.querySelectorAll("[type=checkbox]"))
        x[i.name] = i.checked;
      await save(x);
      modal.close();
      render();
    } catch (e) {
      alert(e.message);
    } finally {
      b.disabled = false;
    }
  };
}
async function change(fn) {
  let next = structuredClone(d);
  fn(next);
  d = await write(verify(validate(next)));
  selected.clear();
}
function editor(group, obj, title, fields, parse, allow = true) {
  form(
    title,
    fields,
    (x) =>
      change((n) => {
        let item = { ...obj, ...parse(x), id: obj.id || uid() };
        if (obj.id)
          n[group][n[group].findIndex((a) => a.id === item.id)] = item;
        else n[group].push(item);
      }),
    obj.id && allow
      ? btn("Удалить", async () => {
          if (confirm("Удалить запись?")) {
            await change(
              (n) => (n[group] = n[group].filter((a) => a.id !== obj.id)),
            );
            modal.close();
            render();
          }
        })
      : "",
  );
}
function account(a = { start: today(), opening: 0 }) {
  const date = today();
  const inferred = /qorjin|налоговый резерв/i.test(a.name || "") ? "tax" :
    /депозит|копилка|вклад|накоплен/i.test(a.name || "") ? "savings" :
    /(?:^|\\s)ип(?:$|\\s)/i.test(a.name || "") ? "business" :
    /наличные/i.test(a.name || "") ? "cash" : "card";
  form("Счёт", field("name", "Название", a.name) +
    field("current", "Текущий остаток, ₸", a.id ? balance(d,a,date)/100 : 0, "sum") +
    field("kind", "Тип счёта", a.kind || inferred, [["card","Карта"],["cash","Наличные"],["savings","Накопления"],["tax","Налоговый резерв"],["business","ИП"]]) +
    field("homeVisibility", "На главной", a.homeVisibility || "auto", [["auto","Автоматически"],["show","Показывать"],["hide","Скрыть"]]) +
    '<details class=wide><summary>Дополнительно</summary><div class=grid>' +
    field("archive", "В архиве", a.archive, "checkbox") +
    field("reason", "Причина изменения остатка", "Сверка остатка") +
    '</div></details>',
    x => change(n => {
      check(x.name.trim(), "Введите название");
      const current = money(x.current);
      const fields = {name:x.name.trim(), kind:x.kind, homeVisibility:x.homeVisibility, archive:x.archive};
      if (!a.id) { n.accounts.push({...fields,id:uid(),start:date,opening:current}); return; }
      const target = n.accounts.find(v=>v.id===a.id);
      const difference = current - balance(n,target,date);
      Object.assign(target,fields);
      if (difference) {
        check(date >= target.start, "Проверьте дату открытия счёта");
        check(x.reason.trim(), "Укажите причину");
        n.rows.push({id:uid(),account:a.id,date,type:types[19],amount:difference,status:"Проведено",owner:"Я",purpose:x.reason.trim(),source:"Вручную"});
      }
    }), a.id && !d.rows.some(r=>[r.account,r.to].includes(a.id)) ?
    btn("Удалить",async()=>{if(confirm("Удалить счёт?")){await change(n=>{n.accounts=n.accounts.filter(v=>v.id!==a.id)});modal.close();render();}}) : "");
}
const cat = () => ["", ...d.categories];
function categoryField(value = "") {
  const counts = new Map();
  for (const r of d.rows) if (r.category) counts.set(r.category,(counts.get(r.category)||0)+1);
  const sorted = [...new Set([...d.categories,...(value?[value]:[])])].sort((a,b)=>(counts.get(b)||0)-(counts.get(a)||0)||a.localeCompare(b,"ru"));
  return '<label>Категория<input name="category" list="category-options" autocomplete="off" placeholder="Поиск или новая категория" value="'+esc(value)+'"><datalist id="category-options">'+sorted.map(c=>'<option value="'+esc(c)+'"></option>').join("")+'</datalist></label>';
}
function manageCategories() {
  modal.innerHTML = '<h2>Категории</h2>'+btn("Добавить",()=>editCategory(""))+
    d.categories.map(c=>line(esc(c),btn("Изменить",()=>editCategory(c)))).join("")+
    btn("Закрыть",()=>modal.close());
  if (!modal.open) modal.showModal();
}
function editCategory(old) {
  if (modal.open) modal.close();
  form(old?"Изменить категорию":"Новая категория",field("category","Название",old),x=>change(n=>{
    const c=x.category.trim();
    check(c,"Введите название");
    check(!n.categories.some(v=>v!==old&&v.toLowerCase()===c.toLowerCase()),"Категория уже существует");
    if(old){n.categories=n.categories.map(v=>v===old?c:v);for(const r of n.rows)if(r.category===old)r.category=c;
      if(n.settings.rules)n.settings.rules=n.settings.rules.split("\\n").map(v=>{const i=v.indexOf("=");return i>=0&&v.slice(i+1).trim()===old?v.slice(0,i+1)+c:v}).join("\\n");
    }else n.categories.push(c);
  }),old?btn("Удалить",async()=>{
    if(d.rows.some(r=>r.category===old)|| (d.settings.rules||"").split("\\n").some(v=>v.slice(v.indexOf("=")+1).trim()===old)){alert("Категория используется. Переименуйте её, чтобы сохранить историю.");return;}
    if(confirm("Удалить категорию?")){await change(n=>{n.categories=n.categories.filter(v=>v!==old)});modal.close();render();}
  }):"");
}
function quickEntry(type, preferred) {
  const date = today();
  const available = d.accounts.filter(a => !a.archive && a.start <= date);
  if (!available.length) { alert("Сначала добавьте активный счёт"); return; }
  const accountId = available.some(a => a.id === preferred) ? preferred : available[0].id;
  form(type, field("amount", "Сумма, ₸", "", "sum") +
    field("account", "Счёт", accountId, available.map(a => [a.id, a.name])) +
    categoryField() +
    '<details class=wide><summary>Дополнительно</summary><div class=grid>' +
    field("date", "Дата", date, "date") +
    field("owner", "Владелец", "Я") +
    field("comment", "Комментарий") +
    '</div></details>',
    x => change(n => {
      const amount = money(x.amount);
      check(amount > 0, "Введите сумму больше нуля");
      check(x.owner.trim(), "Укажите владельца");
      x.category=x.category.trim();
      if(x.category){const existing=n.categories.find(c=>c.toLowerCase()===x.category.toLowerCase());if(existing)x.category=existing;else n.categories.push(x.category);}
      n.rows.push({id: uid(), type, amount: type === types[0] ? amount : -amount,
        account: x.account, date: x.date, owner: x.owner.trim(), category: x.category,
        comment: x.comment, status: "Проведено", source: "Вручную"});
    }));
  modal.querySelector('[name="amount"]').focus();
}
function entry(r = { date: today(), type: types[1], owner: "Я" }) {
  editor(
    "rows",
    r,
    "Операция",
    field("type", "Тип", r.type, types) +
      field(
        "amount",
        "Сумма, ₸ (± для правок)",
        r.amount
          ? r.type === types[19]
            ? r.amount / 100
            : Math.abs(r.amount) / 100
          : "",
        "sum",
      ) +
      field(
        "account",
        "Счёт",
        r.account || d.accounts.find((a) => !a.archive)?.id,
        accounts(),
      ) +
      field("to", "Куда перевести", r.to, ["", ...accounts()]) +
      field("date", "Дата", r.date, "date") +
      field("status", "Статус", r.status, ["Проведено", "Ожидает"]) +
      field("owner", "Владелец (Я или имя)", r.owner) +
      field("category", "Категория", r.category, cat()) +
      field("party", "Контрагент", r.party) +
      field("purpose", "Назначение", r.purpose) +
      "<details class=wide><summary>Доли, налог, авто и комментарий</summary><div class=grid>" +
      field("split", "Доли · Я=100;Анна=50", r.split) +
      field("taxPeriod", "Период налога", r.taxPeriod) +
      field("km", "Пробег, км", r.km, "number") +
      field("liters", "Литры", r.liters, "sum") +
      field("price", "₸ / л", r.price, "sum") +
      field("full", "Полный бак", r.full, "checkbox") +
      field("comment", "Комментарий", r.comment) +
      `</div></details><small class=wide>${esc(r.source || "Вручную")} ${esc(r.id)}</small>`,
    (x) => {
      x.owner = x.owner.trim();
      x.liters = x.liters.replace(",", ".");
      check(!x.liters || Number(x.liters) > 0, "Литры");
      let i = types.indexOf(x.type),
        a = money(x.amount);
      check(!r.link || i === types.indexOf(r.type), "Сначала отмените связь");
      if ([2, 12, 13, 14].includes(i)) check(x.to, "Выберите получателя");
      if (![2, 12, 13, 14].includes(i)) x.to = "";
      return {
        ...x,
        source: r.source || "Вручную",
        amount:
          i === 19
            ? a
            : Math.abs(a) * ([0, 3, 5, 7, 10, 17, 18].includes(i) ? 1 : -1),
      };
    },
  );
}
const line = (k, v) =>
  `<div class=row><span>${k}</span><strong>${v}</strong></div>`;
const period = () =>
  d.rows.filter(
    (r) =>
      (!filters.from || r.date >= filters.from) &&
      (!filters.until || r.date <= filters.until),
  );
function links() {
  let items = d.rows.filter((r) => posted(r) && !r.to);
  return (
    "<details><summary>Связать переводы и проверить пары</summary>" +
    items
      .map((r) => {
        let title = esc(
          r.date +
            " " +
            name(r.account) +
            " " +
            fmt(r.amount) +
            " " +
            (r.party || ""),
        );
        if (r.link)
          return r.amount < 0
            ? line(
                title +
                  " → " +
                  esc(name(items.find((b) => b.id === r.link).account)),
                btn("Отвязать", async () => {
                  await change((n) =>
                    n.rows
                      .filter((b) => [r.id, r.link].includes(b.id))
                      .forEach((b) => {
                        delete b.link;
                        delete b.linkFee;
                      }),
                  );
                  render();
                }),
              )
            : "";
        if (r.amount > 0) return line(title, "Входящий");
        let choices = matches(d, r);
        return (
          "<details><summary>" +
          title +
          " · " +
          choices.length +
          "</summary>" +
          choices
            .map((b) =>
              btn(
                "Связать с " +
                  esc(
                    name(b.account) +
                      " " +
                      b.date +
                      " " +
                      (b.bankId || "") +
                      " · " +
                      fmt(b.amount) +
                      " · комиссия " +
                      fmt(-r.amount - b.amount),
                  ),
                async () => {
                  if (
                    confirm(
                      "Подтвердить перевод и учесть разницу как комиссию " +
                        fmt(-r.amount - b.amount) +
                        "?",
                    )
                  ) {
                    await change((n) => {
                      Object.assign(
                        n.rows.find((x) => x.id === r.id),
                        { link: b.id, linkFee: -r.amount - b.amount },
                      );
                      n.rows.find((x) => x.id === b.id).link = r.id;
                    });
                    render();
                  }
                },
              ),
            )
            .join("") +
          "</details>"
        );
      })
      .join("") +
    "</details>"
  );
}
function journal() {
  let rows = period()
    .filter(
      (r) =>
        (!filters.account || [r.account, r.to].includes(filters.account)) &&
        (!filters.type || filters.type === r.type) &&
        JSON.stringify(r)
          .toLowerCase()
          .includes((filters.q || "").toLowerCase()),
    )
    .sort((a, b) =>
      filters.sort === "Сумма"
        ? b.amount - a.amount
        : b.date.localeCompare(a.date),
    );
  return (
    `<div class=grid>${btn("＋ Операция", () => entry(), "primary")}${btn("⇄ Перевод", () => entry({type: types[2], date: today(), owner: "Я"}))}${btn("⇩ Импорт", loadFile)}</div>` +
    `<section>${links()}</section><section><form id=filters>${dates()}${field("account", "Счёт", filters.account, ["", ...accounts()])}${field("type", "Тип", filters.type, ["", ...types])}${field("q", "Поиск", filters.q)}${field("sort", "Сортировка", filters.sort, ["Дата", "Сумма"])}<button>Применить</button>${btn(
      "Изменить выбор",
      () => {
        check(selected.size, "Выберите операции");
        form(
          "Для выбранных",
          field("category", "Категория", "", cat()) +
            field("owner", "Владелец"),
          (x) =>
            change((n) =>
              n.rows
                .filter((r) => selected.has(r.id))
                .forEach((r) => {
                  if (x.category) r.category = x.category;
                  if (x.owner) {
                    r.owner = x.owner;
                    r.split = "";
                  }
                }),
            ),
        );
      },
    )}</form></section><section>${rows.map((r) => `<div class=row><input type=checkbox data-id="${esc(r.id)}">${btn(esc(r.party || r.type) + `<small>${esc(r.date)} · ${esc(name(r.account))} · ${esc(r.owner || "Уточнить")} · ${esc(r.status)}</small>`, () => entry(r))}<strong>${fmt(r.amount)}</strong></div>`).join("") || "Нет операций за период"}</section>`
  );
}
const dates = () =>
  field("from", "С", filters.from, "date") +
  field("until", "По", filters.until, "date");
const loadFile = () =>
  importer({ form, field, esc, d, accounts, change, btn, modal, render });
function home() {
  const z = totals(d), b = budget(d, period(), today()), visible = homeAccounts(d);
  const preferred = [...visible].sort((a, b) => balance(d, b) - balance(d, a))[0];
  const openEntry = type => quickEntry(type, preferred?.id);
  const cardRows = visible.map(a => line(btn(esc(a.name), () => account(a)), fmt(balance(d, a)))).join("");
  const uncertain = z.unassigned > 0 || d.accounts.some(a => a.actual != null && a.end === today() && a.actual !== balance(d,a,today()));
  return (
    `<section class="hero home-balance"><small>Свободные личные деньги</small><h1>${fmt(z.free)}</h1><small>Без накоплений и налогового резерва</small>${uncertain ? "<small>Есть суммы, требующие сверки. Подробности в анализе.</small>" : ""}</section>` +
    `<div class="grid home-actions">${btn("＋ Доход", () => openEntry(types[0]), "primary")}${btn("− Расход", () => openEntry(types[1]), "expense-action")}</div>` +
    `<section class="home-limit"><small>Можно потратить сегодня</small>${b.days ? `<h1>${fmt(Math.max(0,b.left))}</h1><small>${b.left < 0 ? "Лимит превышен на " + fmt(-b.left) + " · " : ""}До зарплаты: ${b.days} дн.</small>` : "<p>Укажи дату следующей зарплаты</p>"}${btn(b.days ? "Настроить бюджет" : "Задать дату", preferences, "subtle")}</section>` +
    (b.buckets.some(v=>v.limit) ? block("Отдельные бюджеты",b.buckets.filter(v=>v.limit).map(v=>line(esc(v.name),fmt(v.left)+" / "+fmt(v.limit))).join("")) : "") +
    block("Мои карты и деньги", cardRows || "<small>Нет видимых счетов с остатком</small>") +
    btn("Все счета", () => { page = 2; render(); scrollTo(0, 0); }, "all-accounts")
  );
}
const block = (t, body) => `<section><h2>${t}</h2>${body}</section>`;
const stats = (items) =>
  Object.entries(items)
    .map(([k, v]) => line(esc(k), typeof v === "number" ? fmt(v) : esc(v)))
    .join("");
const range = () =>
  `<form id=filters>${dates()}<button class=wide>Применить период</button></form>`;
function budgetDetails() {
  let z = totals(d),
    p = report(period()),
    b = budget(d, period(), today());
  return (
    block(
      "Свободно · " + fmt(z.free),
      stats({
        "Дней до зарплаты": String(b.days),
        "Лимит в день": b.days ? b.day : "Задайте дату",
        "Осталось сегодня": b.left,
        "До 7 дней": b.week,
        "После обязательств": b.pot,
      }) + btn("Настроить бюджет", preferences),
    ) +
    block(
      "За период",
      stats({
          "Личный доход": p.income,
          Расходы: p.expense,
          "Цель накоплений": b.target,
          "Не хватает": b.gap,
        }),
    ) +
    block(
      "Остатки",
      stats({
        Накопления: z.savings,
        "Налоговый резерв": z.reserve,
        "Чужие средства": z.foreign,
        "Не распределено": z.unknown,
        "Ожидает (нетто)": z.pending,
      }) +
        d.rows
          .filter((r) => !r.owner && !r.split && !r.link)
          .map((r) =>
            line(
              btn(esc(name(r.account) + " · " + r.date + " " + r.party), () =>
                entry(r),
              ),
              fmt(r.amount),
            ),
          )
          .join(""),
    )
  );
}
function preferences() {
  let s = d.settings;
  form(
    "План и категории",
    field("payday", "Следующая зарплата", s.payday, "date") +
      field("budgetStart", "Начало периода бюджета", s.budgetStart || today().slice(0,7)+"-01", "date") +
      field("fuelBudget", "Бюджет топлива, ₸", (s.fuelBudget||0)/100, "sum") +
      field("serviceBudget", "Бюджет обслуживания авто, ₸", (s.serviceBudget||0)/100, "sum") +
      field("rate", "В накопления, %", (s.rate ?? 1000) / 100, "sum") +
      field("emergency", "Непокрытый резерв", (s.emergency || 0) / 100, "sum") +
      field(
        "obligations",
        "Ещё не оплачено и не отложено",
        (s.obligations || 0) / 100,
        "sum",
      ) +
      field("annual", "Налоги за год, план", (s.annual || 0) / 100, "sum") +
      field("due", "Следующее ТО, км", s.due, "number") +
      field("oil", "Масло, км", s.oil, "number") +
      field("custom", "Новая категория") +
      `<label class=wide>Правила импорта · текст=категория, по одному на строку<textarea name=rules>${esc(s.rules)}</textarea></label><small class=wide>Обновляйте непокрытые суммы после оплаты. Для своих денег укажите «Я». Для перевода в резерв выберите отдельный счёт.</small>`,
    (x) =>
      change((n) => {
        for (let k of ["rate", "obligations", "emergency", "annual", "fuelBudget", "serviceBudget"]) {
          x[k] = money(x[k]);
          check(x[k] >= 0);
        }
        check(x.rate <= 10000);
        if (x.custom && !n.categories.includes(x.custom))
          n.categories.push(x.custom);
        n.settings = x;
      }),
  );
}
async function restoreData(text) {
    let data;
    try { data = JSON.parse(text.replace(/^\uFEFF/, "")); } catch { throw Error("Не удалось прочитать JSON резервной копии"); }
    check(Array.isArray(data.rows));
    let byId = new Map();
    for (let row of data.rows) {
      check(
        !byId.has(row.id) ||
          JSON.stringify(row) === JSON.stringify(byId.get(row.id)),
        "Конфликт ID",
      );
      byId.set(row.id, row);
    }
    data.rows = [...byId.values()];
    verify(validate(data));
    if (
      !confirm(
        `Счетов: ${data.accounts.length}, операций: ${data.rows.length}, остаток: ${fmt(totals(data).assets)}. Заменить текущие данные?`,
      )
    )
      return;
    d = await write({ ...data, rev: d.rev });
}
function restore() {
  form("Восстановить копию", field("backup", "JSON", "", "file"), async (x) => {
    check(x.backup?.size, "Выберите JSON-файл");
    await restoreData(await x.backup.text());
  });
}
function restoreBase64() {
  form("Восстановить Base64", '<label class=wide>Вставьте код резервной копии<textarea name="encoded" rows="7" placeholder="Base64"></textarea></label><small class=wide>Данные обрабатываются только на устройстве. Восстановление заменяет текущую базу после подтверждения.</small>', async (x) => {
    let text = x.encoded.trim().replace(/^data:[^,]*;base64,/i, "").replace(/\s/g, "").replace(/-/g, "+").replace(/_/g, "/");
    check(text && /^[A-Za-z0-9+/]+={0,2}$/.test(text) && text.length % 4 !== 1, "Некорректный Base64");
    let decoded;
    try { decoded = new TextDecoder("utf-8", {fatal:true}).decode(Uint8Array.from(atob(text), c => c.charCodeAt(0))); }
    catch { throw Error("Не удалось декодировать Base64"); }
    await restoreData(decoded);
  });
}
async function exportBase64() {
  let bytes = new TextEncoder().encode(JSON.stringify(d)), binary = "";
  for (let i = 0; i < bytes.length; i += 8192) binary += String.fromCharCode(...bytes.subarray(i,i+8192));
  let encoded = btoa(binary);
  form("Резервная копия Base64", '<label class=wide>Код резервной копии<textarea name="encoded" rows="7" readonly>'+encoded+'</textarea></label>', async () => {
    await navigator.clipboard.writeText(encoded);
    alert("Код скопирован");
  });
  modal.querySelector(".primary").textContent = "Копировать";
  modal.querySelector("textarea").onclick = e => e.target.select();
}
function switchMode() {
  if (modal.open) return;
  const url = new URL(location.href);
  if (testMode) url.searchParams.delete("mode");
  else url.searchParams.set("mode", "test");
  location.assign(url.href);
}
async function resetSandbox() {
  check(testMode, "Сброс доступен только в тестовом режиме");
  if (!confirm("Удалить только тестовые данные?")) return;
  await change(n => { const fresh = initial(); fresh.rev = n.rev; for (const k of Object.keys(n)) delete n[k]; Object.assign(n, fresh); });
  render();
}
function settings() {
  return (
    block("Тестовый режим", btn(testMode ? "Вернуться к реальным данным" : "Включить тестовый режим", switchMode) + (testMode ? btn("Сбросить тестовые данные", resetSandbox) : "") + "<small>Отдельная база. Для копирования реальных данных экспортируйте JSON и восстановите его в тестовом режиме.</small>") +
    block("Планирование", btn("Бюджет и авто", preferences) + btn("Категории", manageCategories)) +
    block(
      "Данные",
      btn("Импорт", loadFile) +
        btn("Экспорт XLSX", () => excel(d)) +
        btn("Скачать JSON", () =>
          download(JSON.stringify(d), "finance.backup.json"),
        ) +
        btn("Восстановить JSON", restore) +
        btn("Восстановить Base64", restoreBase64) +
        btn("Скопировать Base64", exportBase64),
    ) +
    block("Обновления", btn("Проверить доступные обновления", () => checkUpdates(true)) + "<small>Новые версии устанавливаются после подтверждения. Данные сохраняются.</small>") + "<small>0.2.0-preview.2 · Только на устройстве</small>"
  );
}
function analysis() {
  let rows = period(),
    z = totals(d),
    p = report(rows),
    s = d.settings,
    v = vehicle(d.rows);
  let km = Math.max(0, ...d.rows.filter(posted).map((r) => +r.km || 0));
  let month = today().slice(0, 7),
    fuel = d.rows
      .filter(
        (r) =>
          posted(r) && r.category === "Топливо" && r.date.startsWith(month),
      )
      .reduce((a, r) => a - r.amount, 0);
  let history = rows
    .filter(posted)
    .sort((a, b) => b.date.localeCompare(a.date));
  let taxes = report(
    d.rows.filter((r) => r.date.slice(0, 4) === today().slice(0, 4)),
  ).tax;
  return (
    block(
      "Движение денег",
      range() +
        stats({
          Доход: p.income,
          Расход: p.expense,
          "Поток нетто": p.flow,
          Проценты: p.interest,
          Кешбэк: p.cashback,
          Комиссии: p.fees,
          Ожидают: p.pending,
        }),
    ) +
    block("Расходы по категориям", stats(Object.fromEntries(p.cats))) +
    block(
      "Доходы и налоги ИП",
      stats({
        Выручка: p.business,
        "Расходы ИП": p.cost,
        "Налоги и взносы": p.tax,
        "Отложить за год ещё": Math.max(0, (s.annual || 0) - taxes - z.reserve),
      }) +
        history
          .filter((r) => [types[15], types[20]].includes(r.type))
          .map((r) =>
            line(
              esc(r.taxPeriod || r.date) + " " + esc(r.category),
              fmt(-r.amount),
            ),
          )
          .join(""),
    ) +
    block(
      "Капитал сейчас",
      stats({
        "Личные чистые активы": z.net,
        "Взято за вычетом выплат": z.owed,
        "Выдано за вычетом возвратов": z.lent,
      }) + stats(Object.fromEntries(z.owners)),
    ) +
    block(
      "Автомобиль",
      stats({
        "Топливо за месяц": fuel,
        "Прогноз на месяц": Math.round(
          (fuel / new Date().getDate()) *
            new Date(
              new Date().getFullYear(),
              new Date().getMonth() + 1,
              0,
            ).getDate(),
        ),
        "До ТО": s.due ? s.due - km + " км" : "—",
        "До масла": s.oil ? s.oil - km + " км" : "—",
        ...(v
          ? {
              "л / 100 км": v.rate.toFixed(2),
              "₸ / км": v.price.toFixed(2),
              "км / день": v.daily?.toFixed(1) || "—",
            }
          : {}),
      }) + (v ? "" : "Нужны две заправки до полного бака."),
    ) +
    block(
      "Активы на конец дня",
      [...new Set(history.map((r) => r.date))]
        .map((date) =>
          line(
            esc(date),
            fmt(
              d.accounts.reduce(
                (sum, a) => sum + (a.start <= date ? balance(d, a, date) : 0),
                0,
              ),
            ),
          ),
        )
        .join(""),
    ) +
    block(
      "Накопления и переводы",
      "<small>Показаны подтверждённые связи. Источник смешанных средств неизвестен.</small>" +
        history
          .filter((r) => r.to || r.link || r.type === types[17])
          .map((r) =>
            line(
              btn(
                esc(
                  r.date +
                    " " +
                    name(r.account) +
                    " → " +
                    name(r.to || d.rows.find((b) => b.id === r.link)?.account),
                ),
                () => entry(r),
              ),
              fmt(r.amount),
            ),
          )
          .join(""),
     ) + "<details><summary>Подробности бюджета и сверки</summary>" + budgetDetails() + "</details>"
  );
}

function render() {
  actions = [];
  selected.clear();
  $("nav").innerHTML = tabs
    .map((t, i) =>
      btn(
        `<b>${["⌂", "⇅", "▤", "◴", "⚙"][i]}</b>${t}`,
        () => {
          page = i;
          render();
          scrollTo(0, 0);
        },
        page === i ? "active" : "",
      ),
    )
    .join("");
  $("main").innerHTML =
    `<small>FINANCE ASSISTANT</small>${testMode ? `<section style="border:2px solid #d97706"><strong>ТЕСТОВЫЙ РЕЖИМ</strong><small>Реальные данные не изменяются.</small>${btn("Выйти из тестового режима", switchMode)}</section>` : ""}<h1>${tabs[page]}</h1>` +
    [
      home,
      journal,
      () =>
        btn("＋ Счёт", () => account(), "primary") +
        "<section>" +
        d.accounts
          .map((a) =>
            line(
              btn(esc(a.name) + (a.archive ? " · архив" : ""), () =>
                account(a),
              ),
              fmt(balance(d, a)) +
                (a.actual == null
                  ? ""
                  : "<small>Факт − расчёт " +
                    fmt(a.actual - balance(d, a, a.end || today())) +
                    "</small>"),
            ),
          )
          .join("") +
        "</section>",
      analysis,
      settings,
    ][page]();
  if ($("#filters"))
    $("#filters").onsubmit = (e) => {
      e.preventDefault();
      filters = Object.fromEntries(new FormData(e.target));
      render();
    };
}
document.onchange = (e) => {
  let id = e.target.dataset.id;
  if (id) e.target.checked ? selected.add(id) : selected.delete(id);
};
try {
  d = verify(await open());
  render();
} catch (e) {
  $("main").textContent = e.message;
}

// Service-worker updates are opt-in. Do not interrupt an open editor.
let updateRegistration, checkingUpdate, offeredWorker, updateAccepted = false;
function offerUpdate(manual = false) {
  const worker = updateRegistration?.waiting;
  if (!worker || !navigator.serviceWorker.controller) return false;
  if (modal.open) return false;
  if (!manual && offeredWorker === worker) return true;
  offeredWorker = worker;
  if (confirm("Доступно обновление Finance Assistant. Установить сейчас? Сохранённые данные останутся на устройстве.")) {
    updateAccepted = true;
    worker.postMessage({ type: "SKIP_WAITING" });
  }
  return true;
}
function watchWorker(worker) {
  if (!worker) return;
  const inspect = () => {
    if (worker.state === "installed") offerUpdate();
  };
  worker.addEventListener("statechange", inspect);
  inspect();
}
async function checkUpdates(manual = false) {
  if (!("serviceWorker" in navigator)) {
    if (manual) alert("Обновления недоступны в этом браузере");
    return;
  }
  if (checkingUpdate) {
    if (manual) alert("Проверка обновлений уже выполняется");
    return;
  }
  checkingUpdate = true;
  try {
    const reg = updateRegistration || await workerReady;
    if (!reg) throw Error("Не удалось подключить обновления");
    if (offerUpdate(manual)) return;
    await reg.update();
    const worker = reg.installing;
    if (worker) {
      if (manual) alert("Новая версия загружается. После загрузки появится предложение обновиться.");
      return;
    }
    if (!offerUpdate(manual) && manual) alert("Установлена актуальная версия");
  } catch (e) {
    if (manual) alert("Не удалось проверить обновления. Проверьте интернет и повторите попытку.");
  } finally {
    checkingUpdate = false;
  }
}
const workerReady = "serviceWorker" in navigator
  ? navigator.serviceWorker.register("./sw.js", { updateViaCache: "none" }).then(reg => {
      updateRegistration = reg;
      reg.addEventListener("updatefound", () => watchWorker(reg.installing));
      watchWorker(reg.installing);
      offerUpdate();
      return reg;
    }).catch(() => null)
  : Promise.resolve(null);
if ("serviceWorker" in navigator) {
  navigator.serviceWorker.addEventListener("controllerchange", () => {
    if (updateAccepted) {
      updateAccepted = false;
      location.reload();
    }
  });
  modal.addEventListener("close", () => offerUpdate());
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") checkUpdates();
  });
  window.addEventListener("online", () => checkUpdates());
  workerReady.then(reg => { if (reg) checkUpdates(); });
  setInterval(() => { if (document.visibilityState === "visible") checkUpdates(); }, 15 * 60 * 1000);
}
