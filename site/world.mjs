// Stable IDs: map and scene coordinates are independent of screen size.
export const districts=Array.from({length:10},(_,i)=>({id:"d"+i,name:["Центр","Север","Речной","Запад","Вокзальный","Промышленный","Парковый","Южный","Старый город","Восток"][i],x:(i%5)*240,y:Math.floor(i/5)*350}));
export const addresses=districts.flatMap(d=>Array.from({length:100},(_,i)=>({id:d.id+"-"+i,district:d.id,street:"улица "+d.name+"-"+(Math.floor(i/10)+1),number:i%10+1,x:d.x+20+(i%10)*21,y:d.y+45+Math.floor(i/10)*28,building:i===0?"b"+d.id.slice(1):null})));
export const buildings=districts.map((d,i)=>({id:"b"+i,address:d.id+"-0",name:["Штаб","Кафе","Архив","Квартира","Вокзал","Склад","Клиника","Гостиница","Управление","Мастерская"][i],rooms:["b"+i+".entry","b"+i+".inner"]}));
const obj=(id,label,x,y,w,h,z,action,target=null)=>({id,label,x,y,w,h,z,action,target,asset:null});
export const rooms=buildings.flatMap(b=>[
{id:b.rooms[0],building:b.id,label:b.name+" — вход",cameraId:b.rooms[0]+".cam1",background:null,objects:[obj("door","Внутренняя дверь",1430,290,230,500,20,"door",b.rooms[1]),obj("desk","Стол",280,560,640,240,30,"inspect"),obj("exit","Выход",60,360,160,430,20,"exit"),obj("note","Записка",480,570,150,65,40,"collect")]},
{id:b.rooms[1],building:b.id,label:b.name+" — помещение",cameraId:b.rooms[1]+".cam1",background:null,objects:[obj("door","Назад",140,290,230,500,20,"door",b.rooms[0]),obj("cabinet","Шкаф",1300,310,400,510,30,"inspect"),obj("folder","Папка",840,590,200,100,40,"collect")]}
]);
export const people=Array.from({length:16},(_,i)=>({id:"npc"+i,name:["Морган","Коул","Рид","Фостер","Харрис","Ли","Грант","Парк","Шоу","Браун","Уорд","Кларк","Кинг","Хилл","Грей","Брукс"][i],role:i<4?["Профайлер","Оперативник","Аналитик","Криминалист"][i]:"Житель",home:"b"+(i%10)+".inner",work:"b"+(i<4?0:(i+2)%10)+".entry",evening:"b1.entry",traits:{trust:30+(i*13)%60,resolve:35+(i*17)%60},sprite:null}));
export const byId=(list,id)=>list.find(x=>x.id===id);
export const addressLabel=a=>a.street+", "+a.number;
export const assets={}; // only validated relative asset paths may be registered
