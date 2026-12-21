import {importer,excel,download} from "./preview.js"
import {audit,totals,report,matches} from './finance.js'
import {open,write} from './db.js'
import {types,uid,today,check,money,fmt,balance,validate,posted} from './core.js'
const $=s=>document.querySelector(s),modal=$('dialog'),tabs=['Главная','Операции','Счета','Анализ','Настройки']
let d,page=0,actions=[],filters={from:today().slice(0,7)+'01',until:today()},selected=new Set()
const esc=v=>String(v??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;')
const btn=(title,fn,c='')=>`<button type=button class="${c}" data-i="${actions.push(fn)-1}">${title}</button>`
document.onclick=async e=>{let b=e.target.closest('[data-i]');if(b)try{await actions[b.dataset.i]()}catch(e){alert(e.message)}}
const name=id=>d.accounts.find(a=>a.id===id)?.name||''
const accounts=()=>d.accounts.map(a=>[a.id,a.name+(a.archive?' · архив':'')])
function field(k,title,v='',type='text'){
let options=Array.isArray(type)
return `<label>${title}${options?`<select name="${k}">${type.map(o=>{let [id,t]=Array.isArray(o)?o:[o,o];return `<option value="${esc(id)}" ${id===v?'selected':''}>${esc(t)}</option>`}).join('')}</select>`:`<input name="${k}" ${type==='sum'?'inputmode=decimal':`type="${type}"`} value="${esc(v)}" ${type==='checkbox'&&v?'checked':''}>`}</label>`}
function form(title,fields,save,extra=''){
modal.innerHTML=`<form><h2>${title}</h2>${fields}${btn('Отмена',()=>modal.close())}<button class=primary>Сохранить</button>${extra}</form>`
modal.showModal();modal.scrollTop=0
modal.querySelector('form').onsubmit=async e=>{e.preventDefault();let f=e.target,b=f.querySelector('.primary');b.disabled=true
try{let x=Object.fromEntries(new FormData(f));for(let i of f.querySelectorAll('[type=checkbox]'))x[i.name]=i.checked
await save(x);modal.close();render()}catch(e){alert(e.message)}finally{b.disabled=false}}
}
async function change(fn){let next=structuredClone(d);fn(next);d=await write(audit(next));selected.clear()}
function editor(group,obj,title,fields,parse,allow=true){
form(title,fields,x=>change(n=>{let item={...obj,...parse(x),id:obj.id||uid()};if(obj.id)n[group][n[group].findIndex(a=>a.id===item.id)]=item;else n[group].push(item)}),obj.id&&allow?btn('Удалить',async()=>{if(confirm('Удалить запись?')){await change(n=>n[group]=n[group].filter(a=>a.id!==obj.id));modal.close();render()}}):'')}
function account(a={start:today(),opening:0}){
editor('accounts',a,'Счёт',field('name','Название',a.name)+field('start','Открыт',a.start,'date')+field('opening','Начало, ₸',a.opening/100,'sum')+field('end','Дата сверки',a.end,'date')+field('actual','Факт, ₸',a.actual==null?'':a.actual/100,'sum')+field('archive','В архиве',a.archive,'checkbox'),x=>({...x,opening:money(x.opening),actual:x.actual?money(x.actual):null}),!d.rows.some(r=>[r.account,r.to].includes(a.id)))}
const cat=()=>['',...d.categories]
function entry(r={date:today(),type:types[1],owner:'Я'}){
editor('rows',r,'Операция',field('type','Тип',r.type,types)+field('amount','Сумма, ₸ (± для правок)',r.amount? r.type===types[19]?r.amount/100:Math.abs(r.amount)/100:'','sum')+field('account','Счёт',r.account||d.accounts.find(a=>!a.archive)?.id,accounts())+field('to','Куда перевести',r.to,['',...accounts()])+field('date','Дата',r.date,'date')+field('status','Статус',r.status,['Проведено','Ожидает'])+field('owner','Владелец (Я или имя)',r.owner)+field('category','Категория',r.category,cat())+field('party','Контрагент',r.party)+field('purpose','Назначение',r.purpose)+field('split','Доли · Я=100;Анна=50',r.split)+field('comment','Комментарий',r.comment)+`<small class=wide>${esc(r.source||'Вручную')} ${esc(r.id)}</small>`,x=>{
let i=types.indexOf(x.type),a=money(x.amount)
if([2,12,13,14].includes(i))check(x.to,'Выберите получателя')
if(![2,12,13,14].includes(i))x.to=''
return {...x,source:r.source||'Вручную',amount:i===19?a:Math.abs(a)*([0,3,5,7,10,16+1,18].includes(i)?1:-1)}})}
const line=(k,v)=>`<div class=row><span>${k}</span><strong>${v}</strong></div>`
const period=()=>d.rows.filter(r=>(!filters.from||r.date>=filters.from)&&(!filters.until||r.date<=filters.until))
function links(){
let items=d.rows.filter(r=>posted(r)&&!r.to)
return '<details><summary>Связать переводы и проверить пары</summary>'+items.map(r=>{
let title=esc(r.date+' '+name(r.account)+' '+fmt(r.amount)+' '+(r.party||''))
if(r.link)return r.amount<0?line(title+' → '+esc(name(items.find(b=>b.id===r.link).account)),btn('Отвязать',async()=>{await change(n=>n.rows.filter(b=>[r.id,r.link].includes(b.id)).forEach(b=>delete b.link));render()})):''
if(r.amount>0)return ''
let choices=matches(d,r)
return '<details><summary>'+title+' · '+choices.length+'</summary>'+choices.map(b=>btn('Связать с '+esc(name(b.account)+' '+b.date+' '+(b.bankId||'')),async()=>{if(confirm('Подтвердить свой перевод? Комиссию учитывайте отдельно.')){await change(n=>{n.rows.find(x=>x.id===r.id).link=b.id;n.rows.find(x=>x.id===b.id).link=r.id});render()}})).join('')+'</details>'
}).join('')+'</details>'}
function journal(){
let rows=period().filter(r=>(!filters.account||[r.account,r.to].includes(filters.account))&&(!filters.type||filters.type===r.type)&&JSON.stringify(r).toLowerCase().includes((filters.q||'').toLowerCase())).sort((a,b)=>filters.sort==='Сумма'?b.amount-a.amount:b.date.localeCompare(a.date))
return btn('＋ Операция',()=>entry(),'primary')+`<section>${links()}</section><section><form id=filters>${dates()}${field('account','Счёт',filters.account,['',...accounts()])}${field('type','Тип',filters.type,['',...types])}${field('q','Поиск',filters.q)}${field('sort','Сортировка',filters.sort,['Дата','Сумма'])}<button>Применить</button>${btn('Изменить выбор',()=>{check(selected.size,'Выберите операции');form('Для выбранных',field('category','Категория','',cat())+field('owner','Владелец'),x=>change(n=>n.rows.filter(r=>selected.has(r.id)).forEach(r=>{if(x.category)r.category=x.category;if(x.owner){r.owner=x.owner;r.split=""}})))})}</form></section><section>${rows.map(r=>`<div class=row><input type=checkbox data-id="${esc(r.id)}">${btn(esc(r.party||r.type)+`<small>${esc(r.date)} · ${esc(name(r.account))} · ${esc(r.owner||'Уточнить')} · ${esc(r.status)}</small>`,()=>entry(r))}<strong>${fmt(r.amount)}</strong></div>`).join('')||'Нет операций за период'}</section>`}
const dates=()=>field('from','С',filters.from,'date')+field('until','По',filters.until,'date')
const loadFile=()=>importer({form,field,esc,d,accounts,change,btn,modal,render})
function home(){return `<section class=hero>На всех счетах<h1>${fmt(d.accounts.reduce((s,a)=>s+balance(d,a),0))}</h1></section><div class=grid>${btn('⇩ Импорт',loadFile)}${types.slice(0,3).map(type=>btn('＋ '+type,()=>entry({type,date:today(),owner:'Я'}))).join('')}</div>`}
function render(){
actions=[];selected.clear()
$('nav').innerHTML=tabs.map((t,i)=>btn(`<b>${['⌂','⇅','▤','◴','⚙'][i]}</b>${t}`,()=>{page=i;render();scrollTo(0,0)},page===i?'active':'')).join('')
$('main').innerHTML=`<small>FINANCE ASSISTANT</small><h1>${tabs[page]}</h1>`+[home,journal,()=>btn('＋ Счёт',()=>account(),'primary')+'<section>'+d.accounts.map(a=>line(btn(esc(a.name)+(a.archive?' · архив':''),()=>account(a)),fmt(balance(d,a))+(a.actual==null?"":"<small>Факт − расчёт "+fmt(a.actual-balance(d,a,a.end||today()))+"</small>"))).join('')+'</section>',()=>'',()=>''][page]()
if($('#filters'))$('#filters').onsubmit=e=>{e.preventDefault();filters=Object.fromEntries(new FormData(e.target));render()}
}
document.onchange=e=>{let id=e.target.dataset.id;if(id)e.target.checked?selected.add(id):selected.delete(id)}
try{d=audit(await open());render()}catch(e){$('main').textContent=e.message}

