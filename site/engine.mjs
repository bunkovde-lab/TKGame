import {addresses,buildings,rooms,people,byId,addressLabel} from "./world.mjs";
export const VERSION=1;
export const initial=()=>({version:VERSION,minute:8*60, address:"d0-0",room:"b0.entry",inventory:[],team:[],tasks:[],messages:[],log:[],links:[]});
export const timeText=s=>"День "+(Math.floor(s.minute/1440)+1)+" · "+String(Math.floor(s.minute%1440/60)).padStart(2,"0")+":"+String(s.minute%60).padStart(2,"0");
export const phase=s=>{const h=Math.floor(s.minute%1440/60);return h<6?"ночь":h<12?"утро":h<18?"день":h<22?"вечер":"ночь"};
export const npcRoom=(s,n)=>{const h=Math.floor(s.minute%1440/60);return h>=9&&h<18?n.work:h>=18&&h<22?n.evening:n.home};
export const search=q=>{q=q.trim().toLowerCase();return addresses.filter(a=>(addressLabel(a)+" "+(byId(buildings,a.building)?.name||"")+" "+a.id).toLowerCase().includes(q))};
export const duration=(s,id)=>{const a=byId(addresses,s.address),b=byId(addresses,id);if(!b)return null;return a.id===b.id?0:Math.max(5,Math.ceil((Math.abs(a.x-b.x)+Math.abs(a.y-b.y))/35))};
export function advance(s,n){if(!Number.isSafeInteger(n)||n<0||n>10080)throw Error("Недопустимое время");s.minute+=n;for(const t of s.tasks){if(!t.done&&t.due<=s.minute){t.done=true;s.messages.push({from:t.person,text:"Поручение завершено: "+t.label,minute:t.due})}}return s}
export function act(s,a){s=structuredClone(s);let msg="";
switch(a.type){
case "wait":advance(s,a.minutes);msg="Время прошло";break;
case "travel":{const x=byId(addresses,a.id);if(!x)throw Error("Адрес не найден");advance(s,duration(s,x.id));s.address=x.id;s.room=byId(buildings,x.building)?.rooms[0]||null;msg="Прибытие: "+addressLabel(x);break}
case "object":{const r=byId(rooms,s.room),o=r?.objects.find(x=>x.id===a.id);if(!o)throw Error("Предмет недоступен");if(o.action==="door"){s.room=o.target;msg="Переход";}else if(o.action==="exit"){s.room=null;msg="Выход на улицу";}else if(o.action==="collect"){const id=r.id+"/"+o.id;if(s.inventory.some(x=>x.id===id))throw Error("Уже собрано");s.inventory.push({id,label:o.label,room:r.id,minute:s.minute});advance(s,5);msg="Получено: "+o.label;}else{advance(s,5);msg="Осмотр: "+o.label}break}
case "enter":{const b=byId(buildings,byId(addresses,s.address)?.building);if(!b||s.room)throw Error("Вход недоступен");s.room=b.rooms[0];msg="Вход";break}
case "talk":{const n=byId(people,a.id);if(!n||!s.room||npcRoom(s,n)!==s.room)throw Error("NPC отсутствует");advance(s,10);msg=n.name+": тестовый разговор";break}
case "hire":{const n=byId(people,a.id);if(!n||s.team.includes(n.id)||!n.role||n.role==="Житель")throw Error("Кандидат недоступен");s.team.push(n.id);msg="Принят: "+n.name;break}
case "task":{if(!s.team.includes(a.id)||s.tasks.some(t=>t.person===a.id&&!t.done))throw Error("Сотрудник занят или не нанят");s.tasks.push({id:"task"+s.tasks.length,person:a.id,label:"Проверка тестового адреса",due:s.minute+60,done:false});msg="Поручение назначено";break}
case "call":{const n=byId(people,a.id);if(!n)throw Error("Нет контакта");advance(s,5);s.messages.push({from:n.id,text:"Тестовый звонок состоялся",minute:s.minute});msg="Связь: "+n.name;break}
case "link":{if(a.a===a.b||![a.a,a.b].every(id=>s.inventory.some(x=>x.id===id)))throw Error("Нужны две разные улики");const ids=[a.a,a.b].sort();if(s.links.some(l=>l[0]===ids[0]&&l[1]===ids[1]))throw Error("Связь уже существует");s.links.push(ids);msg="Гипотеза сохранена";break}
default:throw Error("Неизвестное действие");
} s.log.push({minute:s.minute,text:msg});return {state:s,message:msg}}
export function restore(raw){const s=JSON.parse(raw);if(s?.version!==VERSION||!Number.isSafeInteger(s.minute)||s.minute<0||!byId(addresses,s.address)||!["inventory","team","tasks","messages","log","links"].every(k=>Array.isArray(s[k])))throw Error("Несовместимое сохранение");if(s.room!==null&&byId(rooms,s.room)?.building!==byId(addresses,s.address)?.building)throw Error("Несогласованная локация");if(s.room!==null&&!byId(rooms,s.room))throw Error("Неизвестное помещение");if(s.team.some(id=>!byId(people,id)))throw Error("Неизвестный NPC");return s}
