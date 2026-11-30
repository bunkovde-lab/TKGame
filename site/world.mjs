// Stable IDs: map and scene coordinates are independent of screen size.
import {blocks,node} from "./city.mjs";
const names=["Центр","Север","Речной","Запад","Вокзальный","Промышленный","Парковый","Южный","Старый город","Восток"];
const streets=[["Садовая","Кленовая","Почтовая","Липовая","Ратушная"],["Северная","Холмовая","Школьная","Сосновая","Озерная"],["Набережная","Мостовая","Речная","Лодочная","Ивовая"],["Западная","Ясеневая","Ремесленная","Пекарская","Тихая"],["Вокзальная","Транспортная","Путейская","Деповская","Платформенная"],["Заводская","Литейная","Складская","Цеховая","Грузовая"],["Парковая","Каштановая","Цветочная","Лесная","Аллейная"],["Южная","Полевая","Вишневая","Луговая","Солнечная"],["Староместная","Каменная","Рыночная","Гончарная","Башенная"],["Восточная","Гранитная","Тополиная","Рассветная","Дальняя"]];
export const districts=names.map((name,i)=>({id:"d"+i,name,c:i%5*4,r:Math.floor(i/5)*5}));
export const addresses=districts.flatMap((d,di)=>Array.from({length:100},(_,i)=>{const k=Math.floor(i/5),c=d.c+k%4,r=d.r+Math.floor(k/4),b=blocks[r*20+c],j=i%5;return {id:d.id+"-"+i,district:d.id,street:"улица "+streets[di][Math.floor(k/4)],number:(k%4)*5+j+1,x:b.river?b.corners[0].x+(b.corners[1].x-b.corners[0].x)*(j<3?.12:.88):b.center.x+[-22,0,22,-13,13][j],y:b.river?b.corners[0].y+(b.corners[3].y-b.corners[0].y)*(.22+(j%3)*.25):b.center.y+[-18,-18,-18,18,18][j],road:node(c+(b.river?(j>=3?1:0):(j===2?1:0)),r+(j>=3?1:0)),building:di===3&&i===42?"home":di===5&&i===32?"bar":i===0?"b"+di:null}}));
export const buildings=[...districts.map((d,i)=>({id:"b"+i,address:d.id+"-0",name:["Штаб","Кофейня «У моста»","Архив","Квартира","Вокзал","Склад","Клиника","Гостиница","Управление","Мастерская"][i],rooms:i===0?["b0.entry","b0.inner","b0.office","b0.briefing","b0.archive","b0.lab","b0.evidence","b0.rest","b0.garage"]:["b"+i+".entry","b"+i+".inner"]})),{id:"home",address:"d3-42",name:"Дом",rooms:["home.entry","home.inner"]},{id:"bar",address:"d5-32",name:"Бар «Последняя смена»",rooms:["bar.entry","bar.inner"]}];
const obj=(id,label,x,y,w,h,z,action,target=null)=>({id,label,x,y,w,h,z,action,target,asset:null});
const ordinary=buildings.filter(b=>!["b0","home","bar"].includes(b.id)).flatMap(b=>[
{id:b.rooms[0],building:b.id,label:b.name+" — вход",cameraId:b.rooms[0]+".cam1",background:null,objects:[obj("door","Внутренняя дверь",1430,290,230,500,20,"door",b.rooms[1]),obj("desk","Стол",280,560,640,240,30,"inspect"),obj("exit","Выход",60,360,160,430,20,"exit"),obj("note","Записка",480,570,150,65,40,"collect")]},
{id:b.rooms[1],building:b.id,label:b.name+" — помещение",cameraId:b.rooms[1]+".cam1",background:null,objects:[obj("door","Назад",140,290,230,500,20,"door",b.rooms[0]),obj("cabinet","Шкаф",1300,310,400,510,30,"inspect"),obj("folder","Папка",840,590,200,100,40,"collect")]}
]);
const room=(id,label,objects)=>({id:"b0."+id,building:"b0",label,cameraId:"b0."+id+".cam1",background:null,objects});
const door=(id,label,x,target)=>obj(id,label,x,320,190,460,20,"door","b0."+target);
const back=()=>door("back","Коридор",80,"inner");
const placeRoom=(id,building,label,objects)=>({id,building,label,cameraId:id+".cam1",background:null,objects});
const pdoor=(id,label,x,target)=>obj(id,label,x,300,220,490,20,"door",target);
export const rooms=[...ordinary,
placeRoom("home.entry","home","Дом — прихожая",[pdoor("door","Спальня",1450,"home.inner"),obj("exit","На улицу",80,350,180,430,20,"exit"),obj("table","Личные вещи",480,560,650,220,30,"inspect")]),
placeRoom("home.inner","home","Дом — спальня",[pdoor("back","Прихожая",80,"home.entry"),obj("bed","Спать 8 часов",700,430,900,400,30,"sleep")]),
placeRoom("bar.entry","bar","Бар — общий зал",[pdoor("door","Тихий уголок",1450,"bar.inner"),obj("exit","На улицу",80,350,180,430,20,"exit"),obj("counter","Отдохнуть 30 минут",500,560,700,220,30,"rest")]),
placeRoom("bar.inner","bar","Бар — тихий уголок",[pdoor("back","Общий зал",80,"bar.entry"),obj("seat","Отдохнуть 30 минут",650,520,700,250,30,"rest")]),
room("entry","Штаб — вестибюль",[door("door","Коридор",1450,"inner"),obj("exit","На улицу",60,350,180,420,20,"exit"),obj("desk","Стойка дежурного",490,560,640,220,30,"inspect")]),
room("inner","Штаб — коридор",[door("entry","Вестибюль",40,"entry"),...["office","briefing","archive","lab","evidence","rest","garage"].map((id,i)=>obj(id,["Кабинет","Брифинг","Архив","Лаборатория","Улики","Отдых","Гараж"][i],270+i%4*380, i<4?220:710,300, i<4?360:210,20,"door","b0."+id))]),
room("office","Штаб — кабинет руководителя",[back(),obj("desk","Рабочий стол",500,530,760,260,30,"inspect"),obj("note","Служебная записка",660,540,180,70,40,"collect")]),
room("briefing","Штаб — брифинг-зал",[back(),obj("brief","План работы",650,280,900,290,30,"inspect")]),
room("archive","Штаб — архив",[back(),obj("records","Архивные материалы",650,300,800,500,30,"inspect")]),
room("lab","Штаб — лаборатория",[back(),obj("sample","Учебный образец",700,520,400,170,30,"inspect")]),
room("evidence","Штаб — хранилище улик",[back(),obj("cabinet","Шкаф улик",1000,270,600,570,30,"inspect")]),
room("rest","Штаб — комната отдыха",[back(),obj("coffee","Кофемашина",1150,400,280,300,30,"inspect")]),
room("garage","Штаб — гараж",[back(),obj("exit","Выезд на улицу",1500,300,250,520,20,"exit"),obj("car","Служебный автомобиль",550,490,700,330,30,"car")])
];
export const introductions=[
{person:"npc0",object:"b0.briefing/brief",title:"Обсудить план работы"},
{person:"npc1",object:"b0.garage/car",title:"Проверить служебный автомобиль"},
{person:"npc2",object:"b0.archive/records",title:"Посмотреть архивные материалы"},
{person:"npc3",object:"b0.lab/sample",title:"Осмотреть учебный образец"}];
export const people=Array.from({length:16},(_,i)=>({id:"npc"+i,name:["Морган","Коул","Рид","Фостер","Харрис","Ли","Грант","Парк","Шоу","Браун","Уорд","Кларк","Кинг","Хилл","Грей","Брукс"][i],role:i<4?["Профайлер","Оперативник","Аналитик","Криминалист"][i]:"Житель",home:"b"+(i%10)+".inner",work:i<4?["b0.briefing","b0.garage","b0.archive","b0.lab"][i]:"b"+((i+2)%10)+".entry",evening:i%2===0?"b1.entry":"bar.entry",traits:{trust:30+(i*13)%60,resolve:35+(i*17)%60},sprite:null}));
export const byId=(list,id)=>list.find(x=>x.id===id);
export const addressLabel=a=>a.street+", "+a.number;
export const assets={}; // only validated relative asset paths may be registered
