const paths={
message:'<path d="M4 4h16a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H9l-5 4v-4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zM6 9h12m-12 4h8"/>',
map:'<path d="m3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3zM9 3v15m6-12v15"/>',
pin:'<path d="M20 10c0 6-8 11-8 11S4 16 4 10a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/>',
home:'<path d="m3 11 9-8 9 8M5 10v11h14V10M10 21v-7h4v7"/>',
coffee:'<path d="M4 8h13v5a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5zM17 9h2a3 3 0 0 1 0 6h-2M3 21h17M8 3v2m5-2v2"/>',
bar:'<path d="M4 3h16l-8 10zM12 13v8M7 21h10"/>',
shield:'<path d="m12 3 8 3v6c0 5-8 9-8 9s-8-4-8-9V6zM12 8v7m-3-3h6"/>',
archive:'<rect x="3" y="3" width="18" height="5" rx="1"/><path d="M5 8v13h14V8M9 12h6"/>',
car:'<path d="m5 9 2-5h10l2 5M3 10l2-1h14l2 1v8H3zM5 18v2m14-2v2M6 13h2m8 0h2"/>',
phone:'<rect x="7" y="2" width="10" height="20" rx="2"/><path d="M10 18h4"/>',
call:'<path d="M6 3 3 6c0 8 7 15 15 15l3-3-5-4-3 3a12 12 0 0 1-6-6l3-3z"/>',
board:'<rect x="3" y="4" width="18" height="16" rx="1"/><path d="M7 8h5v5H7zm8 5h3v3h-3M12 10l4 4"/>',
evidence:'<path d="M7 19c-2-3-3-6-2-9a7 7 0 0 1 14 1c0 4-1 7-3 10M8 13a4 4 0 0 1 8-1c0 4-1 7-2 9M11 12c1 4 0 7-1 9M3 14l1 4"/>',
users:'<circle cx="9" cy="8" r="3"/><circle cx="17" cy="9" r="2.5"/><path d="M3 21v-3a6 6 0 0 1 12 0v3M16 15a5 5 0 0 1 5 5"/>',
book:'<path d="M3 4h7l2 2 2-2h7v16h-7l-2 2-2-2H3zM12 6v16"/>',
folder:'<path d="M3 6h7l2 2h9v12H3zM3 6V4h7"/>',
clock:'<circle cx="12" cy="12" r="9"/><path d="M12 6v6l4 2"/>',
bed:'<path d="M3 20V7m0 9h18v4M3 11h5v5m0-7h10a3 3 0 0 1 3 3v4"/>',
search:'<circle cx="10" cy="10" r="6"/><path d="m15 15 6 6"/>',
star:'<path d="m12 3 3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1z"/>',
route:'<circle cx="5" cy="19" r="2"/><circle cx="19" cy="5" r="2"/><path d="M5 17V9a4 4 0 0 1 4-4h8"/>',
door:'<path d="M5 21V3h14v18M3 21h18M15 12h1"/>',
clinic:'<path d="M9 3h6v6h6v6h-6v6H9v-6H3V9h6z"/>',
train:'<rect x="5" y="3" width="14" height="15" rx="3"/><path d="M5 11h14M8 18l-3 3m11-3 3 3M9 15h1m4 0h1"/>',
gear:'<circle cx="12" cy="12" r="4"/><path d="M12 2v4m0 12v4M2 12h4m12 0h4M5 5l3 3m8 8 3 3M5 19l3-3m8-8 3-3"/>'
};
export const icon=(name)=>'<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+(paths[name]||paths.pin)+'</svg>';
export const iconPath=name=>paths[name]||paths.pin;
export const buildingIcon=id=>({b0:"shield",b1:"coffee",b2:"archive",b4:"train",b6:"clinic",home:"home",bar:"bar"})[id]||"pin";
