// Fictional street atlas. Shared road geometry is used by both map and routing.
export const MW=1800,MH=1100,COLS=20,ROWS=10;
const xs=[35,112,203,292,370,465,550,630,710,765,970,1040,1110,1180,1245,1333,1420,1515,1590,1680,1765];
const ys=[35,135,242,340,450,550,660,760,865,965,1065];
export const node=(c,r)=>r*(COLS+1)+c;
export const nodes=ys.flatMap((y,r)=>xs.map((x,c)=>({x:x+(c===0||c===COLS?0:Math.round(13*Math.sin(c*1.2+r*.9)+(c===9||c===10?28*Math.sin(r*.8):0))),y:y+(r===0||r===ROWS?0:Math.round(15*Math.cos(r*.8+c*.7)))})));
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
export const edges=[];for(let r=0;r<=ROWS;r++)for(let c=0;c<=COLS;c++){if(c<COLS&&(c!==9||[1,3,5,8,10].includes(r)))edges.push({a:node(c,r),b:node(c+1,r),major:r%5===0||r===2||r===8});if(r<ROWS)edges.push({a:node(c,r),b:node(c,r+1),major:c%4===0||c===10})}
export const blocks=Array.from({length:COLS*ROWS},(_,i)=>{const c=i%COLS,r=Math.floor(i/COLS),corners=[nodes[node(c,r)],nodes[node(c+1,r)],nodes[node(c+1,r+1)],nodes[node(c,r+1)]],center={x:corners.reduce((s,p)=>s+p.x,0)/4,y:corners.reduce((s,p)=>s+p.y,0)/4};return {c,r,corners,center,river:c===9,park:c!==9&&(c*7+r*13)%19===5}});
export function shortest(a,b,roads=edges){const best=new Map([[a,0]]),prev=new Map(),pending=new Set(nodes.map((_,i)=>i));while(pending.size){let u=-1,min=Infinity;for(const n of pending){const d=best.get(n)??Infinity;if(d<min){min=d;u=n}}if(u<0)break;pending.delete(u);if(u===b)break;for(const e of roads){const v=e.a===u?e.b:e.b===u?e.a:-1;if(!pending.has(v))continue;const d=min+dist(nodes[u],nodes[v])/(e.major?1.35:1);if(d<(best.get(v)??Infinity)){best.set(v,d);prev.set(v,u)}}}const path=[b];while(path[0]!==a){const p=prev.get(path[0]);if(p===undefined)throw Error("Нет маршрута");path.unshift(p)}return {points:path.map(i=>nodes[i]),cost:best.get(b)}}
export function route(a,b,roads=edges){const r=shortest(a.road,b.road,roads);return {points:[a,...r.points,b],minutes:a.id===b.id?0:Math.max(3,Math.ceil((r.cost+dist(a,nodes[a.road])+dist(b,nodes[b.road]))/42))}}

export const riverRows=ys.map((_,r)=>{const a=nodes[node(9,r)],b=nodes[node(10,r)];return {left:{x:a.x+(b.x-a.x)*.24,y:(a.y+b.y)/2},right:{x:a.x+(b.x-a.x)*.76,y:(a.y+b.y)/2}}});
