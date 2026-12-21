import { initial, validate, check } from "./core.js";
let db;
export const testMode = new URLSearchParams(globalThis.location?.search || "").get("mode") === "test";
export const databaseName = testMode ? "finance-assistant-sandbox" : "finance-assistant";
export function open() {
  return new Promise((resolve, reject) => {
    let q = indexedDB.open(databaseName, 1);
    q.onupgradeneeded = () =>
      q.result.createObjectStore("ledger").put(initial(), 1);
    q.onerror = () => reject(q.error);
    q.onsuccess = () => {
      db = q.result;
      let read = db.transaction("ledger").objectStore("ledger").get(1);
      read.onerror = () => reject(read.error);
      read.onsuccess = () => resolve(read.result);
    };
  }).then(validate);
}
export async function write(d) {
  validate(d);
  return new Promise((resolve, reject) => {
    let tx = db.transaction("ledger", "readwrite"),
      s = tx.objectStore("ledger"),
      q = s.get(1),
      error;
    tx.onabort = () => reject(error || tx.error || Error("Запись отменена"));
    tx.oncomplete = () => resolve(d);
    q.onsuccess = () => {
      try {
        check(q.result.rev === d.rev, "Данные изменились. Обновите страницу");
        d.rev++;
        s.put(d, 1);
        let read = s.get(1);
        read.onsuccess = () => {
          if (JSON.stringify(read.result) !== JSON.stringify(d)) tx.abort();
        };
      } catch (e) {
        error = e;
        tx.abort();
      }
    };
  });
}
