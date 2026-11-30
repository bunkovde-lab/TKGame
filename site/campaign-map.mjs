import { blocks, edges, MH, MW, nodes, riverRows } from "./city.mjs";
import { mapDistricts, places } from "./campaign-world.mjs";
import { escape, svgImage } from "./campaign-assets.mjs";
import { iconPath } from "./icons.mjs";
import { drive, visiblePlace } from "./campaign-engine.mjs";

const points = positions => positions.map(point => point.x + "," + point.y).join(" ");
const river = points([...riverRows.map(pair => pair.left), ...riverRows.slice().reverse().map(pair => pair.right)]);
const roads = (major, width, color) => {
  const path = edges.filter(edge => edge.major === major).map(({ a, b }) =>
    `M${nodes[a].x} ${nodes[a].y}L${nodes[b].x} ${nodes[b].y}`).join("");
  return `<path d="${path}" fill="none" stroke="${color}" stroke-width="${width}"/>`;
};
function blocksLayer() {
  return blocks.filter(block => !block.river).map(block => {
    const fill = block.park ? "#394739" : ["#353a36", "#3d403a", "#454139", "#393d38"][(block.c * 13 + block.r * 7) % 4];
    const corners = block.corners.map(point => ({
      x: point.x * .9 + block.center.x * .1, y: point.y * .9 + block.center.y * .1,
    }));
    const houses = block.park ? "" : Array.from({ length: 6 }, (_, index) => {
      const x = block.center.x + index % 3 * 19 - 28;
      const y = block.center.y + Math.floor(index / 3) * 23 - 20;
      const lightness = 29 + ((index * 7 + block.c * 11 + block.r * 13) % 13);
      return `<rect x="${x}" y="${y}" width="${13 + index % 3}" height="${12 + index % 4}" rx="1" fill="hsl(38 9% ${lightness}%)"/>`;
    }).join("");
    return `<polygon points="${points(corners)}" fill="${fill}"/>${houses}`;
  }).join("");
}
const base = `<rect width="${MW}" height="${MH}" fill="#2c3430"/>${blocksLayer()}
  <polygon points="${river}" fill="#22353c" stroke="#57716e" stroke-width="2"/>
  ${roads(false, 9, "#2c322d")}${roads(true, 15, "#312f28")}
  ${roads(false, 3.5, "#747364")}${roads(true, 8, "#a39372")}`;

const districts = [[14, 16, 0], [35, 12, 1], [43, 46, 2], [73, 34, 3], [91, 22, 4],
  [21, 65, 5], [31, 42, 6], [59, 87, 7], [42, 90, 8], [85, 71, 9]];
const districtLayer = districts.map(([x, y, index]) =>
  `<text x="${x * 18}" y="${y * 11}" class="district-name">${escape(mapDistricts[index].name.toUpperCase())}</text>`).join("");

function pin(place, label, symbol, color, scale, clickable = false, align = place.address.x > MW * .67) {
  const { x, y } = place.address;
  const width = Math.min(265, Math.max(51, label.length * 8.6 + 15));
  return `<g class="city-pin" transform="translate(${x},${y}) scale(${scale})" style="--pin:${color}"
    ${clickable ? `data-action="select" data-id="${place.id}" role="button" tabindex="0" aria-label="${escape(label)}"` : 'pointer-events="none"'}>
    <circle r="17"/><g transform="translate(-10 -10) scale(.83)" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${iconPath(symbol)}</g>
    <rect x="${align ? -22 - width : 22}" y="-13" width="${width}" height="26" rx="4"/><text x="${align ? -29 : 29}" y="5" text-anchor="${align ? "end" : "start"}">${escape(label)}</text>
  </g>`;
}

export function cityMap(state, selected, box, zoom, filters, showRoute) {
  const travel = drive(state, selected.id);
  const scale = 1 / Math.max(1, zoom * .83);
  const short = { home: "Дом", b0: "Штаб", b6: "Бюро экспертиз", harbor: "Место обнаружения", b1: "Кафе", bar: "Бар", kevin: "Кевин", robert: "Роберт", program: "Линия гавани", prosecutor: "Прокуратура", contracts: "Контракты", lawyer: "Переговорная", help: "Центр помощи" };
  const visible = Object.values(places).filter(p => visiblePlace(state, p) && p.id !== selected.id &&
    (filters.has(p.category) || filters.has("marks") && state.marks.includes(p.id)));
  const carPlace = places[state.car.place];
  const route = showRoute && travel.minutes ? `<polyline class="route-shadow" points="${points(travel.points)}"/><polyline class="route-line" points="${points(travel.points)}"/>` : "";
  return `<svg class="map" viewBox="${box.join(" ")}" aria-label="Карта Брейвенпорта" preserveAspectRatio="xMidYMid meet">
    ${base}${svgImage("BG_MAP_city", 0, 0, MW, MH)}${districtLayer}${route}
    ${visible.map(p => pin(p, short[p.id] || p.name, p.icon, p.id === "harbor" ? "#e79683" : "#dbbf8e", scale, true)).join("")}
    ${pin(selected, short[selected.id] || selected.name, selected.icon, selected.id === "harbor" ? "#ec846c" : "#f4d18a", scale, true)}
    ${pin(carPlace, "Автомобиль", "car", "#f5ce6c", scale, false, carPlace.id === selected.id ? !(carPlace.address.x > MW * .67) : undefined)}
  </svg>`;
}
