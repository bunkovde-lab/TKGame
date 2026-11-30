import { quests } from "./campaign-data.mjs";
import { meets, openPlace, phase, reachableRooms, roomId, visiblePlace } from "./campaign-engine.mjs";
import { asset, escape, image } from "./campaign-assets.mjs";
import { places, rooms, title } from "./campaign-world.mjs";
import { icon } from "./icons.mjs";

const home = [
  ["L01a", "Прихожая", "door"], ["L01d", "Гостиная", "sofa"], ["L01b", "Кухня", "coffee"],
  ["L01e", "Рабочая зона", "monitor"], ["L01c", "Спальня", "bed"], ["L01f", "Ванная", "bath"],
  ["L01g", "Выход", "exit"],
];
const hqNames = {
  L04a: "Вестибюль", L04b: "Эллис", L04c: "Коридор", L04d: "Гараж", L04e: "Отдых",
  L05: "Рабочая комната", L06: "Архив", L06b: "Хранилище", L14a: "Интервью", L14b: "Наблюдение",
};

function tile({ label, iconId, key, action, id = "", active = false, locked = false }) {
  return `<button class="room-tile" type="button" data-action="${action}" data-id="${id}"
    ${active ? 'aria-current="location"' : ""} ${locked ? "disabled" : ""}>
    <span class="room-tile-art">${icon(iconId)}${image(key)}</span>
    <span class="room-tile-label">${escape(label)}</span>
  </button>`;
}

function roomImage(room, state) {
  if (room.sensitive) return [room.background + "_gentle", room.background + "_preview"].find(asset);
  return [room.background + "_" + phase(state), room.background + "_day", room.background + "_night", room.background + "_preview"].find(asset);
}

export function locationDock(state, view) {
  if (view !== "scene") return [
    tile({ label: "К локации", iconId: "door", action: "view", id: "scene" }),
    tile({ label: "Улики", iconId: "evidence", action: "view", id: "evidence" }),
    tile({ label: "Архив", iconId: "archive", action: "view", id: "archive" }),
  ].join("");
  const current = roomId(state);
  const place = places[state.place];
  if (state.car.inside) return [
    tile({ label: "Салон", iconId: "car", key: roomImage(rooms.L03, state), action: "view", id: "scene", active: true }),
    tile({ label: "Навигатор", iconId: "map", action: "view", id: "map" }),
    tile({ label: "Выйти из машины", iconId: "exit", action: "leave" }),
  ].join("");
  if (!current) return [
    tile({ label: openPlace(state, place) ? "Войти" : "Вход закрыт", iconId: "door", key: roomImage(rooms[place.entrance ?? place.rooms[0]], state), action: "enter", locked: !openPlace(state, place) }),
    ...(state.car.place === state.place ? [tile({ label: "Сесть в автомобиль", iconId: "car", key: "OBJ_car_alex_front_3q", action: "car" })] : []),
    tile({ label: "Карта города", iconId: "map", action: "view", id: "map" }),
  ].join("");
  const ready = new Set(reachableRooms(state));
  const list = place.id === "home" ? home : place.rooms.map(id => [id,
    hqNames[id] || rooms[id].label.split(" · ").at(-1), place.icon]);
  const exitRoom = [...ready].map(id => rooms[id]).find(room => room.objects.some(item => item.action === "exit"));
  const cards = list.map(([id, label, iconId]) => tile({
    label, iconId, key: roomImage(rooms[id], state), action: "walk",
    id, active: id === current, locked: !ready.has(id),
  }));
  if (exitRoom) cards.push(tile({ label: "Выход", iconId: "exit", key: exitRoom.background + "_preview", action: "leave" }));
  return cards.join("");
}

export function caseTracker(state) {
  const active = quests.filter(([, , needs, done]) => meets(state, needs) && !meets(state, done));
  const items = !state.flags.briefed ? [
    ["Ответить Виктории", "phone-incoming", "", Boolean(state.seen.S01)],
    ["Приехать на брифинг в штаб", "show-place", "b0", false],
  ] : active.slice(0, 3).map(([, label, , , , place]) => [
    label, place && visiblePlace(state, places[place]) ? "show-place" : "view",
    place && visiblePlace(state, places[place]) ? place : "case", false,
  ]);
  return `<aside class="location-case" aria-label="Текущее дело">
    <button class="location-case-heading" type="button" data-view="case">${icon("folder")}<span>Текущее дело</span></button>
    <strong class="location-case-title">${escape(title)}</strong>
    <ul>${items.map(([label, action, id, done]) => `<li><button type="button" title="${escape(label)}" data-action="${action}" data-id="${id}" ${done ? "disabled" : ""}>
      <span class="case-check">${done ? icon("check") : ""}</span><span>${escape(label)}</span></button></li>`).join("")}</ul>
  </aside>`;
}
