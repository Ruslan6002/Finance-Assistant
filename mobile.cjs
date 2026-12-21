const chromium = require("playwright")[process.env.ENGINE || "chromium"],
  assert = require("node:assert");
(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROME });
  try {
    const p = await browser.newPage({ viewport: { width: 375, height: 812 } });
    p.setDefaultTimeout(3000);
    p.on("pageerror", console.error);
    p.on("dialog", async (x) => {
      console.log(x.message());
      await x.accept();
    });
    await p.goto("http://localhost:8080/dist/");
    const click = (t) => p.getByRole("button", { name: t }).first().click();
    await click("＋ Доход");
    await p.fill("[name=amount]", "123,45");
    await click("Сохранить");
    await p.waitForSelector("dialog:not([open])", { state: "attached" });
    await p.reload();
    await p
      .getByText(/123,45/)
      .first()
      .waitFor();
    for (let t of ["Операции", "Счета", "Анализ", "Настройки", "Главная"]) {
      await click(t);
      assert(
        await p.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        t,
      );
    }
    await click("Настройки");
    let [backup] = await Promise.all([
      p.waitForEvent("download"),
      click("Скачать JSON"),
    ]);
    let path = await backup.path();
    await click("Импорт");
    await p.setInputFiles("input[type=file]", {
      name: "test.csv",
      mimeType: "text/csv",
      buffer: Buffer.from("Дата;Сумма;Описание\n2026-01-01;200;test"),
    });
    await click("Сохранить");
    await p.getByText("Проверка · 1").waitFor();
    await click("Сохранить");
    await p.waitForSelector("dialog", { state: "hidden" });
    const count = () =>
      p.evaluate(
        async () => (await (await import("./db.js")).open()).rows.length,
      );
    assert.equal(await count(), 2);
    await click("Восстановить JSON");
    await p.setInputFiles("input[type=file]", path);
    await click("Сохранить");
    await p.waitForSelector("dialog", { state: "hidden" });
    assert.equal(await count(), 1);
    let results = await p.evaluate(async () => {
      let { parse, statement } = await import("./import.js");
      let w = new ExcelJS.Workbook(),
        s = w.addWorksheet("test");
      s.addRow(["Дата", "Сумма"]);
      s.addRow(["2026-12-01", -55]);
      let test = await parse(
        new File([await w.xlsx.writeBuffer()], "test.xlsx"),
      );
      return test.rows[0].amount;
    });
    assert.equal(results, -5500);
    if (process.env.TEST_PDF) {
      await click("Настройки");
      await click("Импорт");
      await p.setInputFiles("input[type=file]", process.env.TEST_PDF);
      await click("Сохранить");
      await p.getByText("Проверка · 1").waitFor();
      assert.equal(await p.inputValue("[name=m0]"), "-2500");
      await click("Отмена");
    }
    assert(
      await p.evaluate(async () => {
        const { open, write } = await import("./db.js");
        let bad = await open();
        bad.rows.push({ ...bad.rows[0], amount: 0, id: "bad" });
        try {
          await write(bad);
          return false;
        } catch {
          return (await open()).rows.length === 1;
        }
      }),
    );
    await click("Главная");
    await p.evaluate(() => navigator.serviceWorker.ready.then(() => true));
    if (process.env.TEST_SERVER_PID)
      process.kill(Number(process.env.TEST_SERVER_PID));
    else await p.context().setOffline(true);
    await p.reload();
    await p
      .getByText(/123,45/)
      .first()
      .waitFor();
    console.log("mobile offline OK");
  } finally {
    await browser.close();
  }
})();
