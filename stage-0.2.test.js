import test from "node:test";
import assert from "node:assert/strict";
import {initial,types,balance,validate} from "./core.js";
import {budget,totals,verify} from "./finance.js";
import {statement,suggest,merge} from "./import.js";
const date="2026-01-01";
function row(account,amount,extra={}){return {id:crypto.randomUUID(),account,date,amount,type:amount>0?types[0]:types[1],owner:"Я",status:"Проведено",...extra};}
test("dedicated fuel allocation does not reduce daily limit twice",()=>{
 const d=initial(),a=d.accounts[0];a.opening=10000000;
 d.settings={payday:"2026-01-11",budgetStart:date,fuelBudget:2000000,serviceBudget:1000000,emergency:1000000};
 const before=budget(d,d.rows,date);
 d.rows.push(row(a.id,-500000,{category:"Топливо"}));
 const after=budget(d,d.rows,date);
 assert.equal(after.left,before.left);assert.equal(after.buckets[0].left,1500000);
 d.rows.push(row(a.id,-100000,{category:"Продукты"}));
 assert.equal(budget(d,d.rows,date).left,before.left-100000);
});
test("typed reserve overlaps legacy transfer only once",()=>{
 const d=initial(),[a,b]=d.accounts;a.opening=1000000;b.kind="tax";
 d.rows.push(row(a.id,-300000,{type:types[14],to:b.id}));
 assert.equal(totals(d).free,700000);
 d.rows.push(row(b.id,-100000,{type:types[15]}));
 assert.equal(totals(d).free,700000);
});
test("balance correction is not income or expense",()=>{
 const d=initial(),a=d.accounts[0];a.opening=100000;
 d.rows.push(row(a.id,20000,{type:types[19],purpose:"Сверка"}));
 verify(validate(d));assert.equal(balance(d,a),120000);assert.equal(totals(d).income,0);assert.equal(totals(d).expense,0);
});
test("manual matches require explicit review and preserve metadata",()=>{
 const d=initial(),a=d.accounts[0],b=row(a.id,-10000,{category:"Продукты",comment:"manual"});
 d.rows.push(b);const r=row(a.id,-10000,{bankId:"synthetic",original:[date,-10000,"shop",""]});
 const [m]=suggest(d.rows,[r]);assert.equal(m.ambiguous,true);assert.equal(m.b.id,b.id);
 merge(d,[{...m,action:"Заменить"}]);assert.equal(d.rows.length,1);assert.equal(d.rows[0].category,"Продукты");assert.equal(d.rows[0].comment,"manual");
});
test("PDF metadata and empty text",()=>{
 const x=statement(["Kaspi Депозит","Период 01.01.2026 по 31.01.2026","На начало 1 000,00","На конец 900,00","01.01.2026 -100,00 Оплата"],"synthetic");
 assert.equal(x.meta.bank,"Kaspi Депозит");assert.equal(x.meta.from,date);assert.equal(x.meta.difference,0);
 assert.throws(()=>statement([],"scan"),/текстового слоя/);
});
