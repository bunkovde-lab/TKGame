import { MH, MW, nodes, node } from "./city.mjs";
import { atlasBackground, points } from "./campaign-atlas.mjs";
import { mapDistricts, places } from "./campaign-world.mjs";
import { escape, svgImage } from "./campaign-assets.mjs";
import { iconPath } from "./icons.mjs";
import { drive, visiblePlace } from "./campaign-engine.mjs";

const districts = [[14, 16, 0], [35, 12, 1], [43, 46, 2], [73, 33, 3], [91, 22, 4],
  [21, 67, 5], [31, 42, 6], [59, 87, 7], [42, 90, 8], [86, 73, 9]];
const districtLayer = districts.map(([x, y, index]) =>
  `<text x="${x * 18}" y="${y * 11}" class="district-name">${escape(mapDistricts[index].name.toUpperCase())}</text>`).join("");

const streetLabels = [
  [1, 2, "Пекарская"], [4, 3, "Холмовая"], [2, 5, "Кольцевая"], [5, 4, "Каштановая"],
  [3, 6, "Литейная"], [6, 7, "Цветочная"], [7, 4, "Мостовая"], [8, 8, "Набережная"],
  [11, 6, "Грузовая"], [12, 8, "Портовая"], [13, 3, "Тихая"], [16, 2, "Транспортная"],
  [15, 6, "Гранитная"], [17, 7, "Тополиная"], [18, 4, "Восточная"],
];
const streets = streetLabels.map(([col, row, name]) => {
  const a = nodes[node(col, row)], b = nodes[node(col + 1, row)];
  const x = (a.x + b.x) / 2, y = (a.y + b.y) / 2 - 10;
  const angle = Math.atan2(b.y - a.y, b.x - a.x) * 180 / Math.PI;
  return `<text class="street-name" x="${x}" y="${y}" transform="rotate(${angle} ${x} ${y})">${name}</text>`;
}).join("");

function pin(place, label, symbol, tone, scale, { active = false, clickable = true, tag = true, align = false, offset = 0 } = {}) {
  const { x, y } = place.address;
  const width = Math.min(215, label.length * 7.5 + 16);
  const marker = `<g transform="translate(-9 -11) scale(.75)" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round">${iconPath(symbol)}</g>`;
  return `<g class="city-pin pin-${tone}${active ? " pin-active" : ""}" data-map-point="${x},${y}" data-map-offset="${offset}" transform="translate(${x},${y}) scale(${scale})"
    ${clickable ? `data-action="select" data-id="${place.id}" role="button" tabindex="0" aria-label="${escape(place.name)}"` : 'pointer-events="none"'}>
    <path class="pin-body" d="M0 14C-5 8-14 3-14-4a14 14 0 0 1 28 0c0 7-9 12-14 18Z"/>${marker}
    ${tag ? `<rect class="pin-label" x="${align ? -19 - width : 19}" y="-16" width="${width}" height="25" rx="5"/>
      <text x="${align ? -27 : 27}" y="1" text-anchor="${align ? "end" : "start"}">${escape(label)}</text>` : ""}
    <title>${escape(label)}</title></g>`;
}

const shortNames = { home: "Дом", b0: "Штаб", b6: "Экспертизы", harbor: "Место обнаружения",
  b1: "Кафе", bar: "Бар", kevin: "Кевин", robert: "Роберт", program: "Линия гавани",
  prosecutor: "Прокуратура", contracts: "Контракты", lawyer: "Переговорная", help: "Центр помощи" };
const featured = new Set(["b0", "b6", "home", "harbor", "b1"]);
const tone = place => place.id === "harbor" ? "case" : place.category === "social" ? "social" : "public";

export function cityMap(state, selected, box, pinScale, zoom, filters, trip, showRoute) {
  const carPlace = places[state.car.place];
  const visible = Object.values(places).filter(place => visiblePlace(state, place) && place.id !== selected.id &&
    (filters.has(place.category) || filters.has("marks") && state.marks.includes(place.id)));
  const route = showRoute && trip.minutes ? `<polyline class="route-shadow" points="${points(trip.points)}"/><polyline class="route-line" points="${points(trip.points)}"/>` : "";
  const label = p => shortNames[p.id] || p.name;
  const marker = (p, primary) => pin(p, label(p), p.icon, tone(p), pinScale, {
    active: primary, tag: primary || (zoom >= 1.35 ? !p.privateAddress || state.marks.includes(p.id) : featured.has(p.id)),
    align: p.address.x > box[0] + box[2] * .69,
  });
  return `<svg class="map" viewBox="${box.join(" ")}" aria-label="Карта Брейвенпорта" tabindex="0" preserveAspectRatio="none">
    <g class="atlas-base" aria-hidden="true">${atlasBackground}${svgImage("BG_MAP_city", 0, 0, MW, MH)}</g>
    <g class="atlas-labels ${zoom >= 1.8 ? "show-streets" : ""}" aria-hidden="true">${districtLayer}<g class="street-labels">${streets}</g></g>${route}
    ${visible.map(p => marker(p, false)).join("")}
    ${state.place !== carPlace.id ? pin(places[state.place], "Вы здесь", "pin", "public", pinScale, { clickable: false }) : ""}
    ${pin(carPlace, "Автомобиль", "car", "car", pinScale, { clickable: false,
      offset: selected.id === carPlace.id || visible.some(p => p.id === carPlace.id) ? 32 : 0,
      align: carPlace.address.x > box[0] + box[2] * .69 })}
    ${marker(selected, true)}
  </svg>`;
}
