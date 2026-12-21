import { parse, suggest, merge } from "./import.js";
import { money, types, check, fmt } from "./core.js";
export function importer({
  form,
  field,
  esc,
  d,
  accounts,
  change,
  btn,
  modal,
  render,
}) {
  let pending;
  form(
    "Импорт",
    field("account", "Счёт", "", accounts()) +
      field("file", "PDF, CSV или XLSX", "", "file") +
      "<small class=wide>Дата, Сумма со знаком, Описание, Контрагент, ID, Статус, Комиссия (отдельно). Проверьте совпадения и направление платежей.</small>",
    async (x) => {
      check(x.file.size, "Выберите файл");
      let result = await parse(x.file);
      check(
        result.rows.length,
        result.errors.slice(0, 4).join("\n") || "Нет читаемых операций",
      );
      const detected = d.accounts.filter(a=>!a.archive && a.name.toLowerCase()===result.meta.bank?.toLowerCase());
      if(detected.length===1 && detected[0].id!==x.account && confirm("Выписка определена как "+detected[0].name+". Использовать этот счёт?")) x.account=detected[0].id;
      if(result.errors.length && !confirm("Не распознано строк: "+result.errors.length+". Продолжить с частичной выпиской?")) throw Error("Импорт отменён");
      for (let r of result.rows) {
        r.account = x.account;
        r.category =
          d.settings.rules
            ?.split("\n")
            .map((l) => l.split("="))
            .find(
              ([k, v]) =>
                k &&
                v &&
                (r.party + " " + r.purpose)
                  .toLowerCase()
                  .includes(k.toLowerCase()),
            )?.[1] || "";
      }
      pending = suggest(d.rows, result.rows);
      const ambiguous = pending.filter(
        ({ ambiguous }) => ambiguous,
      );

      setTimeout(
        () =>
          form(
            "Проверка · " + pending.length,
            `<section class=wide><b>Сверка выписки</b><p>Новых: ${pending.filter(v=>!v.b).length} · Совпадений: ${pending.filter(v=>v.b).length}</p><p>Начальный остаток: ${result.meta.openingTiyn==null?"Не определён":fmt(result.meta.openingTiyn)}<br>Конечный остаток: ${result.meta.closingTiyn==null?"Не определён":fmt(result.meta.closingTiyn)}<br>Расхождение: ${result.meta.difference==null?"Не определено":fmt(result.meta.difference)}</p></section>` + `<small class=wide>${esc(
              Object.values(result.meta)
                .filter((v) => v && typeof v === "string")
                .join(" · "),
            )} → ${esc(d.accounts.find((a) => a.id === x.account).name)}<br>Ошибки (${result.errors.length}) · ${esc(result.errors.join(" / "))}</small>` +
              pending
                .map(
                  ({ r, b, action, ambiguous }, i) =>
                    `<section class="wide grid"><b class=wide>${i + 1} · ${esc(r.bankId)} ${b ? (ambiguous ? "Требует проверки · " : "Совпадение · ") + esc(b.status) + " · " + esc(b.party || b.comment || b.purpose || b.category || "") : ""}</b>${field("a" + i, "Действие", ambiguous ? "Проверить" : action, b ? [...(ambiguous?["Проверить"]:[]),"Пропустить", "Заменить", "Добавить"] : ["Добавить", "Пропустить"])}${field("d" + i, "Дата", r.date, "date")}${field("m" + i, "Сумма ±", r.amount / 100, "sum")}${field(
                      "t" + i,
                      "Тип",
                      b?.type || r.type,
                      types.filter((_, i) => ![2, 12, 13, 14].includes(i)),
                    )}${field("p" + i, "Назначение", r.purpose)}${field("c" + i, "Контрагент", r.party)}${field("o" + i, "Владелец", b?.owner || r.owner)}${field("s" + i, "Статус", r.status, ["Проведено", "Ожидает"])}</section>`,
                )
                .join(""),
            (y) => {
              check(!pending.some((_,i)=>y["a"+i]==="Проверить"),"Выберите действие для каждого спорного совпадения");
              return !ambiguous.length ||
              confirm(
                "Неоднозначных совпадений: " +
                  ambiguous.length +
                  ". Проверили выбранные действия?",
              )
                ? change((n) =>
                    merge(
                      n,
                      pending.map(({ r, b }, i) => ({
                        b,
                        action: y["a" + i],
                        r: {
                          ...r,
                          date: y["d" + i],
                          amount:
                            y["a" + i] === "Пропустить"
                              ? r.amount
                              : money(y["m" + i]),
                          type: y["t" + i],
                          purpose: y["p" + i],
                          party: y["c" + i],
                          owner: y["o" + i],
                          status: y["s" + i],
                        },
                      })),
                    ),
                  )
                : Promise.reject(new Error("Проверьте совпадения"));
            },
          ),
        0,
      );
    },
  );
}
export function download(data, name) {
  let a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([data]));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
export async function excel(d) {
  let w = new ExcelJS.Workbook(),
    s = w.addWorksheet("Журнал");
  s.addRow([
    "Дата",
    "Сумма",
    "Описание",
    "Контрагент",
    "ID",
    "Статус",
    "Счёт",
    "Куда",
    "Тип",
    "Категория",
    "Владелец",
    "Комментарий",
  ]);
  let name = (id) => d.accounts.find((a) => a.id === id)?.name;
  for (let r of d.rows)
    s.addRow([
      r.date,
      r.amount / 100,
      r.purpose,
      r.party,
      r.bankId,
      r.status,
      name(r.account),
      name(r.to),
      r.type,
      r.category,
      r.split || r.owner,
      r.comment,
    ]);
  download(await w.xlsx.writeBuffer(), "finance.xlsx");
}
