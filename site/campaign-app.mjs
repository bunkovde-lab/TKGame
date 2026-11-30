import { MW, MH } from "./city.mjs";
import { icon } from "./icons.mjs";
import { places, people, rooms, venueLabel } from "./campaign-world.mjs";
import { actions, evidence, jobs, modules, outcomes, packages, quests, scenes } from "./campaign-data.mjs";
import {
  act, day, drive, evaluation, hypotheses, initial, meets, moduleAvailable, openPlace, presentable, reachableRooms,
  restore, roomId, sceneListed, sceneStatus, time, visiblePlace,
} from "./campaign-engine.mjs";
import { asset, escape as esc, image, loadAssets } from "./campaign-assets.mjs";
import { cityMap } from "./campaign-map.mjs";
import { cityDistance } from "./campaign-atlas.mjs";
import { handsetView, liveCall, pendingCall, unreadCount } from "./campaign-phone.mjs";
import { sceneArt } from "./campaign-scene.mjs";
import { caseTracker, locationDock } from "./campaign-location.mjs";

const $ = id => document.getElementById(id);
const storageKey = "tk-campaign-01-v1";
const viewIcons = { map: "pin", scene: "home", case: "brief", team: "users", board: "analysis", lab: "forensics", journal: "log" };
const relationLabels = { supports: "Поддерживает", contradicts: "Противоречит", context: "Общий контекст" };
const statusLabels = { registered: "Зарегистрировано", reviewed: "Изучено", restricted: "Личный материал", inadmissible: "Исключено" };
const choiceLabels = { lena: "Насильственная смерть и проверяемые контакты", iris: "Исключить Ноа по убийству, продолжить проверку", nora: "Назначить пересмотр обстоятельств" };
const menuArt = { scene: "workspace", case: "case", team: "workspace", archive: "files",
  evidence: "files", board: "files", packages: "case", lab: "workspace", journal: "files" };
const personalLabels = { distance: "Дистанция", friends: "Дружба", mutual: "Осторожная попытка после дела" };
const named = id => people[id]?.name || "Дежурный канал";
const clock = minute => `День ${day({ minute })} · ${time({ minute })}`;
const button = (label, action, id = "", attrs = "") =>
  `<button data-action="${action}" data-id="${esc(id)}" ${attrs}>${esc(label)}</button>`;
const link = (label, view) => button(label, "view", view);
const panel = (heading, body) => `<section class="panel content-panel"><h2>${esc(heading)}</h2>${body}</section>`;
const artIcons = { pin: "map_pin", clock: "clock", book: "journal", evidence: "evidence", users: "person",
  map: "location", board: "hypothesis", folder: "task", phone: "request", call: "call", bed: "fatigue", door: "lock" };
const gameIcon = id => image("UI_" + artIcons[id], "", "icon") || icon(id);
const ambiance = new Audio();
ambiance.loop = true;
ambiance.volume = .23;
const modal = $("modal");
const handset = $("handset");
let state = initial();
let view = "scene";
let selected = "home";
let query = "";
let zoom = 1;
let center = null;
let showRoute = true;
let phonePages = [{ app: "home" }];
let callTicker = null;
let clockTicker = null;
let noticeTicker = null;
let mapRatio = 1.33;
let currentModule = null;
let drag = null;
let dragged = false;
const filters = new Set(["home", "social", "public", "marks"]);

function setNotice(message) {
  if (!message) return;
  $("notice").textContent = message;
  clearTimeout(noticeTicker);
  noticeTicker = setTimeout(() => { $("notice").textContent = ""; }, 4200);
}

function update(action, renderNow = true) {
  try {
    const result = act(state, action);
    const hasNewMessage = result.state.messages.length > state.messages.length;
    state = result.state;
    if (hasNewMessage) playSignal("notification");
    setNotice(result.message);
    if (result.next?.startsWith("M")) {
      currentModule = result.next;
      view = "lab";
    } else if (result.next && !result.next.startsWith("S") && !["phone", "contacts"].includes(result.next)) view = result.next;
    if (renderNow) render();
    return result;
  } catch (error) {
    setNotice(error.message);
    if (modal.open && $("modal-error")) $("modal-error").textContent = error.message;
    else if (handset.open && handset.querySelector(".phone-error")) handset.querySelector(".phone-error").textContent = error.message;
    return null;
  }
}

function portrait(id) {
  const scene = rooms[roomId(state)];
  const version = scene?.id.startsWith("L14") ? "interview_neutral" :
    scene?.place === "home" ? "home_neutral" : "work_neutral";
  return `<span class="avatar"><span>${esc(named(id).split(" ").map(part => part[0]).join(""))}</span>${image("PR_" + id + "_" + version) || image("PR_" + id + "_work_neutral") || image("PR_" + id + "_alive")}</span>`;
}

function viewBox() {
  const p = center || { x: MW / 2, y: MH / 2 };
  const width = Math.min(MW, MH * mapRatio) / zoom;
  const height = width / mapRatio;
  return [Math.max(0, Math.min(MW - width, p.x - width / 2)),
    Math.max(0, Math.min(MH - height, p.y - height / 2)), width, height];
}
const kilometers = units => new Intl.NumberFormat("ru", { maximumFractionDigits: 1 }).format(units * cityDistance) + " км";
const routeLength = trip => trip.points.slice(1).reduce((length, point, index) =>
  length + Math.hypot(point.x - trip.points[index].x, point.y - trip.points[index].y), 0);
const placeContacts = { b0: "P02", bakery: "P27", help: "P26", program: "P08", contracts: "P11", press: "P24",
  kevin: "P20", tess: "P21", robert: "P22", lawyer: "P30", prosecutor: "P16" };
const normalizeAddress = value => value.toLocaleLowerCase("ru").replaceAll("ё", "е").replace(/[^а-яa-z0-9]+/g, " ").trim();
function matchPlace(place, query) {
  const person = placeContacts[place.id];
  const contact = state.known.includes(person) ? named(person) : "";
  const haystack = normalizeAddress([place.name, place.district, venueLabel(place), contact].join(" "));
  return normalizeAddress(query).split(" ").every(part => haystack.includes(part));
}

function syncMap() {
  const svg = $("screen").querySelector(".map");
  if (!svg) return;
  const { width, height } = svg.getBoundingClientRect();
  if (!width || !height) return;
  mapRatio = width / height;
  const box = viewBox();
  const unit = box[2] / width;
  svg.setAttribute("viewBox", box.join(" "));
  svg.querySelectorAll("[data-map-point]").forEach(pin => {
    pin.setAttribute("transform", `translate(${pin.dataset.mapPoint}) scale(${unit}) translate(0 ${pin.dataset.mapOffset})`);
  });
  const scale = [500, 200, 100, 50, 20, 10].find(length => length / unit <= 105) || 10;
  const bar = $("map-scale");
  bar.style.setProperty("--scale-width", scale / unit + "px");
  bar.textContent = kilometers(scale);
}

function mapView() {
  const target = places[selected];
  const visible = Object.values(places).filter(place => visiblePlace(state, place));
  const term = query.toLocaleLowerCase("ru").trim();
  const matches = term ? visible.filter(place => matchPlace(place, term)) :
    [...visible].sort((a, b) => Number(b.id === selected) - Number(a.id === selected) ||
      Number(b.id === "harbor") - Number(a.id === "harbor"));
  const shortlist = new Map(visible.map(place => [place.id, drive(state, place.id)]));
  const preview = image("BG_" + (target.entrance ?? target.rooms[0]) + "_preview", "", "place-preview-image");
  const status = target.privateAddress ? "По записи" : openPlace(state, target) ? "Доступно" : "Закрыто";
  const trip = shortlist.get(target.id);
  const isHere = target.id === state.place;
  const entrance = places[state.place].entrance;
  const canWalkToCar = !isHere && entrance && state.car.place === state.place && reachableRooms(state).includes(entrance);
  const primary = state.car.inside && !isHere ? button("Поехать", "travel", target.id, 'class="primary"') :
    canWalkToCar ? button("К автомобилю", "walk", entrance, 'class="primary"') :
      button(isHere ? "К локации" : "К автомобилю", "view", "scene", 'class="primary"');
  const contact = placeContacts[target.id];
  return `<div class="map-layout">
    <section class="search-pane">
      <h1>Карта города</h1>
      <form class="searchbox" id="search-form">${gameIcon("search")}
        <input id="search" aria-label="Поиск адреса" placeholder="Адрес, район или место" value="${esc(query)}">
        <button>Найти</button>${query ? button("×", "clear-search", "", 'aria-label="Очистить поиск"') : ""}
      </form>
      <div class="eyebrow">${term ? "Результаты поиска (" + matches.length + ")" : "Места и встречи"}</div>
      <div class="results">${matches.map(place => `<button class="search-result ${place.id === selected ? "selected" : ""}" data-action="select" data-id="${place.id}">
        ${gameIcon(place.icon)}<span><strong>${esc(place.name)}</strong><small>${esc(venueLabel(place))}</small></span>
        <small>${shortlist.get(place.id).minutes} мин</small></button>`).join("") || '<p class="muted">Мест по этому запросу нет.</p>'}</div>
    </section>
    <section class="map-pane" aria-label="Навигатор">
      ${cityMap(state, target, viewBox(), 1, zoom, filters, trip, showRoute)}
      <div class="map-controls">
        <div class="map-filters">${[["home", "Дом"], ["social", "Заведения"], ["public", "Учреждения"], ["marks", "Отметки"]].map(([id, label]) =>
          button(label, "filter", id, `aria-pressed="${filters.has(id)}"`)).join("")}</div>
        <div class="map-tools">${button("+", "zoom", "in", 'aria-label="Приблизить"')}${button("−", "zoom", "out", 'aria-label="Отдалить"')}${button("⌖", "locate", "", 'aria-label="Моё положение" title="Моё положение"')}</div>
      </div>
      <div class="map-compass" aria-label="Север"><span>С</span><i aria-hidden="true"></i></div>
      ${showRoute && trip.minutes ? `<div class="route-summary">${gameIcon("car")}<div><strong>${trip.minutes} мин</strong><small>${kilometers(routeLength(trip))} · на автомобиле</small></div></div>` : ""}
      <div id="map-scale" class="map-scale" aria-hidden="true"></div>
    </section>
    <aside class="destination stack">
      <div class="destination-preview">${gameIcon(target.icon)}${preview}${target.id === "harbor" ? '<span class="place-category">По делу</span>' : ""}</div>
      <div class="destination-title">${gameIcon(target.icon)}<div><h2>${esc(target.name)}</h2><p>${esc(venueLabel(target))}</p></div></div>
      <div class="detail-row">${gameIcon("map")}<span>Район</span><strong>${esc(target.district)}</strong></div>
      <div class="detail-row">${gameIcon("car")}<span>Время в пути</span><strong>${trip.minutes ? trip.minutes + " мин · " + kilometers(routeLength(trip)) : "Вы здесь"}</strong></div>
      <div class="detail-row">${gameIcon("clock")}<span>Доступ</span><strong class="venue-status ${openPlace(state, target) ? "is-open" : ""}">${status}</strong></div>
      <div class="destination-actions">${primary}${contact && state.known.includes(contact) ? button("Позвонить", "call", contact) : ""}
      ${button(state.marks.includes(target.id) ? "Снять отметку" : "Отметить", "mark", target.id)}
      ${button(showRoute ? "Скрыть маршрут" : "Построить маршрут", "route")}</div>
      ${!state.car.inside && !isHere ? '<p class="muted">Чтобы поехать, сядьте в автомобиль.</p>' : ""}
    </aside></div>`;
}

function specialAt(room) {
  if (room.id === "L08b" && meets(state, ["E03", "labAccess"]) && !state.jobs.comparison) {
    return button(actions.comparison[0], "contact", "comparison");
  }
  if (room.id === "L13" && (state.flags.packages || day(state) >= 12 && state.flags.briefed)) return link("Проверка и передача дела", "packages");
  return "";
}

function scenesAt(room) {
  return Object.values(scenes).filter(scene => scene.id !== "S01" &&
    [scene.where].flat().includes(room.id) && sceneListed(state, scene));
}

function locationActions(room, listed) {
  const meetingButtons = listed.map(scene => {
    const status = sceneStatus(state, scene);
    if (!status) return button(scene.label, "dialogue", scene.id, 'class="investigate"');
    if (status === "Доступен запрос через дежурного") return button(scene.label + " · через дежурного", "dialogue-remote", scene.id);
    return button(scene.label + " · вне смены", "dialogue", scene.id, "disabled");
  }).join("");
  const objects = room.objects.map(item => {
    const access = item.action === "door" && rooms[item.target].access;
    const locked = access && !meets(state, [access]) || item.action === "car" && state.car.place !== state.place;
    const unavailable = item.action === "scene" && sceneStatus(state, scenes[item.target]);
    return button(item.label + (locked ? " · доступ закрыт" : ""), "object", item.id, locked || unavailable ? "disabled" : "");
  }).join("");
  return `<div class="stack location-action-menu">
    ${room.id === "L03" ? link("Навигатор", "map") : ""}
    ${specialAt(room)}${meetingButtons}${objects}</div>`;
}

function sceneView() {
  const place = places[state.place];
  const room = rooms[roomId(state)];
  if (!room) return `<div class="location-stage street-stage">
    <div class="street-atlas" aria-hidden="true">${image("BG_MAP_city")}</div>
    <div class="street-actions">
      <h1>${esc(place.name)}</h1><p>Улица · ${esc(venueLabel(place))}</p>
      ${button(openPlace(state, place) ? "Войти" : "Вход закрыт", "enter", "", openPlace(state, place) ? 'class="primary"' : "disabled")}
      ${state.car.place === state.place ? button("Сесть в автомобиль", "car") : ""}
      ${link("На карту", "map")}
    </div>${caseTracker(state)}</div>`;
  const listed = scenesAt(room);
  const available = listed.filter(scene => scene.id !== "S31" && !sceneStatus(state, scene));
  const cast = [...new Map(available.flatMap(scene => scene.cast.slice(0, 2).map(person =>
    [person, { person, scene: scene.id }]))).values()];
  return `<div class="location-stage" data-room="${room.id}">
    ${sceneArt(room, cast, state)}
    <h1 class="location-name">${esc(room.label)}</h1>
    ${caseTracker(state)}
    ${specialAt(room) ? `<div class="scene-tools">${specialAt(room)}</div>` : ""}
  </div>`;
}

function questView() {
  const decision = state.decision;
  const ending = decision ? panel(outcomes[decision.id][0], `<p>${outcomes[decision.id][1]}</p>
    <ul class="status-list">
      <li>Лена · ${decision.id === "A" || decision.id === "B" ? "согласовано отдельное процессуальное действие" : "материалы на проверке"}</li>
      <li>Айрис · ${decision.id === "A" ? "согласовано продолжение проверки по эпизоду" : "дело открыто"}</li>
      <li>Нора · ${decision.id === "A" ? "основания для пересмотра приняты" : "прежний вывод подлежит дальнейшей проверке"}</li>
      <li>Пропавшие · ${decision.result.safe ? "безопасность Софи и Вероники подтверждена" : "есть незавершённые проверки"}</li>
      <li>Финансовые материалы · ${state.flags.financeReferred ? "переданы отдельной группе" : "сводка ожидает дальнейшей оценки"}</li>
    </ul>
    ${state.flags.epilogue ? '<p>Рабочий эпилог зафиксирован. Личный разговор доступен дома или в кафе.</p>' :
    '<p>Вернитесь в рабочую комнату, чтобы сообщить семьям о решении.</p>'}
    ${state.personal ? `<p>Алекс и Виктория · ${personalLabels[state.personal]}.</p>` : ""}
    ${decision.id === "C" && !state.flags.epilogue ? button("Вернуться к проверке в прокуратуре", "view", "packages") : ""}
    ${button("Отметить штаб на карте", "show-place", "b0")}`) : "";
  const list = quests.filter(([, , needs]) => meets(state, needs));
  return `<h1>Ни одна не исчезла</h1>${ending}
    <div class="campaign-toolbar">${button("Запросы и встречи", "requests")}${link("Доска", "board")}${link("Экспертизы", "lab")}
    ${state.flags.packages || day(state) >= 12 ? link("Пакеты прокурору", "packages") : ""}</div>
    <div class="quest-list">${list.map(([id, name, , goal, description, place]) => {
      const done = meets(state, goal);
      return `<section class="panel quest"><span class="quest-state ${done ? "done" : ""}">${done ? "Завершено" : "Открыто"}</span>
        <div><h2>${esc(name)}</h2><p>${esc(description)}</p></div>
        ${place && visiblePlace(state, places[place]) ? button("На карте", "show-place", place) : ""}</section>`;
    }).join("")}</div>`;
}

const labels = ids => ids.map(id => `<option value="${id}">${esc(id + " · " + evidence[id].label)}</option>`).join("");
const owned = () => Object.keys(state.evidence).sort((a, b) => a.localeCompare(b));
const card = id => `<button class="evidence-card" data-action="evidence" data-id="${id}">
  <span class="eyebrow">${id} · ${statusLabels[state.evidence[id].status]}</span><strong>${esc(evidence[id].label)}</strong>
  <small>${esc(evidence[id].source)}</small></button>`;

function evidenceView(archive = false) {
  const ids = owned().filter(id => !archive || ["E04", "E07", "E09", "E15", "E16", "E17", "E22"].includes(id));
  return `<h1>${archive ? "Архив" : "Улики и документы"}</h1>
    ${archive ? `<div class="campaign-toolbar">${button("Штаб на карте", "show-place", "b0")}${link("Все материалы", "evidence")}</div>` : ""}
    <div class="cards">${ids.map(card).join("") || "<p>Зарегистрированных материалов пока нет.</p>"}</div>`;
}

function boardView() {
  const ids = owned();
  return `<h1>Доска расследования</h1>
    <div class="cards">${hypotheses(state).map(([id, name, status]) =>
      `<section class="panel content-panel"><small>${id}</small><h2>${esc(name)}</h2><p>${esc(status)}</p></section>`).join("")}</div>
    ${panel("Связи материалов", ids.length < 2 ? "<p>Зарегистрируйте хотя бы два материала.</p>" : `
      <form id="link-form" class="board-form"><label>Первый материал<select id="link-a">${labels(ids)}</select></label>
      <label>Связь<select id="link-relation">${Object.entries(relationLabels).map(([id, label]) => `<option value="${id}">${label}</option>`).join("")}</select></label>
      <label>Второй материал<select id="link-b">${labels(ids.slice(1).concat(ids[0]))}</select></label><button>Связать</button></form>
      <ul class="status-list">${state.links.map(item => `<li>${esc(evidence[item.from].label)} · ${relationLabels[item.relation]} · ${esc(evidence[item.to].label)}</li>`).join("")}</ul>
      ${state.flags.packages ? link("Пакеты по эпизодам", "packages") : ""}`)}
    <div class="cards">${ids.map(card).join("")}</div>`;
}

function packagesView() {
  const result = evaluation(state);
  const atOffice = state.room === "L13";
  const ids = owned().filter(id => presentable(state, id));
  const checks = Object.entries(packages).map(([key, item]) => {
    const options = ids.filter(id => item.ids.includes(id) || item.extra.includes(id) || state.selection[key].includes(id));
    return `<section class="panel package"><h2>${esc(item.label)}</h2>
      <label>Заявленный вывод<select data-finding="${key}" ${state.decision ? "disabled" : ""}>
        ${[["", "Выберите вывод"], ["bounded", choiceLabels[key]], ["charge", "Настаивать на обвинении"], ["defer", "Вернуть на проверку"]].map(([id, label]) =>
          `<option value="${id}" ${state.findings[key] === id ? "selected" : ""} ${id ? "" : "disabled"}>${esc(label)}</option>`).join("")}
      </select></label>
      <fieldset><legend>Зарегистрированные материалы</legend>${options.map(id => `<label class="check"><input type="checkbox" data-package="${key}" value="${id}" ${state.selection[key].includes(id) ? "checked" : ""} ${state.decision ? "disabled" : ""}>${esc(id + " · " + evidence[id].label)}</label>`).join("") || "<p>Пока нет подходящих карточек.</p>"}</fieldset>
      ${state.flags.returned ? `<p class="review-note">${result.missing[key].length ? "Не хватает включённых материалов по этому эпизоду: " + result.missing[key].length +
        (result.missing[key].some(id => !presentable(state, id)) ? ". Часть ещё предстоит получить." : ".") :
        key === "lena" && !state.evidence.E03?.final ? "Ожидается окончательное медицинское заключение." :
        state.findings[key] !== "bounded" ? "Уточните границы заявленного вывода." :
        key === "lena" && !result.eyewitness ? "Нужно независимо подтверждённое основание по обстоятельствам нападения." : "Основные требования к составу выполнены."}</p>` : ""}
    </section>`;
  });
  return `<h1>Проверка пакета прокурором</h1>
    ${state.flags.packages ? '<div class="cards">' + checks.join("") + '</div>' : "<p>Обсудите с Викторией материалы по отдельным эпизодам.</p>"}
    ${panel("Решение", `<div class="campaign-toolbar">
      ${atOffice ? "" : button("Прокуратура на карте", "show-place", "prosecutor")}
      ${atOffice && !state.decision && state.flags.packages ? button("Представить пакеты", "present", "", 'class="primary"') : ""}
      ${atOffice && !state.decision && Object.values(state.findings).includes("charge") ? button("Настаивать на обвинении", "confirm-charge") : ""}
      ${atOffice && !state.decision && state.violations.length && !state.flags.disclosed ? button("Раскрыть нарушения", "disclose") : ""}
      ${atOffice && state.decision?.id === "C" && !state.flags.epilogue ? button("Исправить и представить заново", "reconsider") : ""}
      ${atOffice && day(state) >= 12 && !state.decision ? button("Передать материалы с пробелами", "confirm-transfer") : ""}
      ${state.decision ? link("Решение по делу", "case") : ""}</div>
      ${state.flags.returned ? "<p>Сара просит отдельно указать основания по Лене и ограничения по другим эпизодам. Дополнительные материалы можно принести позже.</p>" : ""}
      ${state.violations.length ? `<p>Записи о нарушениях: ${state.violations.length}. ${state.flags.disclosed ? "Переданы прокурору." : "Требуют раскрытия."}</p>` : ""}`)}`;
}

function syncCallTimer() {
  clearInterval(callTicker);
  callTicker = null;
  const field = handset.querySelector("[data-call-timer]");
  if (!field) return;
  const started = phonePages.at(-1).started;
  const tick = () => {
    const seconds = Math.floor((performance.now() - started) / 1000);
    field.textContent = [Math.floor(seconds / 60), seconds % 60].map(part => String(part).padStart(2, "0")).join(":");
  };
  tick();
  callTicker = setInterval(tick, 1000);
}

function focusCallLine() {
  const line = handset.querySelector(".phone-spoken");
  if (!line) return;
  handset.querySelector(".phone-content").scrollTop = 0;
  line.focus({ preventScroll: true });
}

function startCall(id, scene) {
  if (scene) phonePages.pop();
  openHandset({ ...liveCall(id, scene), started: performance.now() });
  focusCallLine();
}

function hangup() {
  const page = phonePages.at(-1);
  if (page.app !== "live") return;
  phonePages.pop();
  if (page.scene && page.choice !== undefined) phonePages.push({ app: "calls" });
  renderHandset();
  handset.querySelector(".phone-back, .phone-dismiss")?.focus();
}

function renderHandset() {
  const page = phonePages.at(-1);
  const old = handset.querySelector(".phone-content");
  const scroll = old?.dataset.phonePage === page.app && old.dataset.phoneId === (page.id || "") ? old.scrollTop : null;
  handset.innerHTML = handsetView(state, page);
  const content = handset.querySelector(".phone-content");
  if (scroll !== null) content.scrollTop = scroll;
  else if (page.app === "thread") content.scrollTop = content.scrollHeight;
  syncCallTimer();
}

function openHandset(page, reset = false) {
  const home = { app: "home" };
  if (!handset.open || reset) phonePages = [home];
  if (page && page.app !== "home") phonePages.push(page);
  renderHandset();
  if (!handset.open) handset.showModal();
  else handset.querySelector(".phone-back, .phone-dismiss")?.focus();
}

function teamView() {
  const visible = [...new Set([...state.team, ...state.known.filter(id => ["P12", "P14", "P15", "P16", "P17", "P18", "P19"].includes(id))])];
  return `<h1>Команда и специалисты</h1><div class="cards">${visible.map(id => `<section class="panel contact-row">
    ${portrait(id)}<div><strong>${esc(named(id))}</strong><small>${esc(people[id].role)}</small></div>
    ${id !== "P01" ? button("Позвонить", "call", id) : ""}</section>`).join("")}</div>`;
}

function labView() {
  const reports = Object.entries(state.jobs).map(([id, job]) =>
    `<div class="job-row"><strong>${esc(jobs[id][0])}</strong><small>${job.done ? "Результат зарегистрирован" : "К " + clock(job.due)}</small></div>`).join("");
  const available = Object.values(modules).filter(module => moduleAvailable(state, module.id));
  const module = currentModule && available.find(item => item.id === currentModule);
  const result = module && state.results[module.id];
  return `<h1>Экспертизы и аналитика</h1>
    ${panel("Заявки", reports || "<p>Заявок пока нет. Обратитесь к специалисту по ходу дела.</p>")}
    ${panel("Рабочие модули", `<div class="campaign-toolbar">${available.map(item => button(item.label + (state.results[item.id]?.done ? " ✓" : ""),
      "module", item.id, `aria-pressed="${currentModule === item.id}"`)).join("") || "<p>Модули появятся после регистрации исходных материалов.</p>"}</div>`)}
    ${module ? panel(module.label, `<div class="campaign-toolbar">${module.need.filter(id => state.evidence[id]).map(id => button(id, "evidence", id)).join("")}</div>
      ${module.questions.map(([prompt, options, correct], index) => `<fieldset class="module-question ${result?.errors.includes(index) ? "needs-review" : ""}">
        <legend>${esc(prompt)}</legend>
        ${options.map((option, answer) => `<label class="check"><input type="radio" name="q${index}" data-module="${module.id}" data-index="${index}" value="${answer}"
          ${(result?.done ? correct : state.drafts[module.id]?.[index]) === answer ? "checked" : ""} ${result?.done ? "disabled" : ""}>${esc(option)}</label>`).join("")}</fieldset>`).join("")}
      ${result?.done ? '<p class="review-note">Вывод зарегистрирован. Выше отмечены формулировки, которые подтверждаются источниками.</p>' :
        `<div class="campaign-toolbar">${button("Проверить вывод", "solve", module.id, 'class="primary"')}${button("Передать специалисту · 90 мин", "expert", module.id)}</div>`}`) : ""}`;
}

function journalView() {
  return `<h1>Журнал</h1><section class="panel content-panel">
    ${[...state.log].sort((a, b) => b.minute - a.minute).map(entry =>
      `<p><small>${clock(entry.minute)}</small> · ${esc(entry.text)}</p>`).join("")}</section>`;
}

const views = { map: mapView, scene: sceneView, case: questView, team: teamView, archive: () => evidenceView(true), evidence: evidenceView, board: boardView,
  packages: packagesView, lab: labView, journal: journalView };

function updateAmbiance() {
  const room = roomId(state);
  const key = view === "map" ? "traffic" : room === "L03" ? "car" : state.place === "b6" ? "lab" :
    state.place === "b1" ? "cafe" : state.place === "bar" ? "bar" : state.place === "b0" ? "office" : "rain";
  const path = state.settings.audio && asset("AUD_" + key);
  if (!path) { ambiance.pause(); return; }
  if (ambiance.getAttribute("src") !== path) ambiance.src = path;
  if (ambiance.paused) ambiance.play().catch(() => {});
}

function playSignal(key) {
  const path = state.settings.audio && asset("AUD_" + key);
  if (!path) return;
  const signal = new Audio(path);
  signal.volume = .35;
  signal.play().catch(() => {});
}

function renderPhoneBadge() {
  const badge = document.querySelector('.phone-control');
  const unread = unreadCount(state);
  badge.dataset.unread = unread ? String(Math.min(unread, 99)) : "";
  if (unread) badge.setAttribute("aria-describedby", "phone-unread-label");
  else badge.removeAttribute("aria-describedby");
  $("phone-unread-label").textContent = unread ? "Непрочитанных сообщений: " + unread : "";
}

const calendar = new Intl.DateTimeFormat("ru", {
  weekday: "short", day: "numeric", month: "short", timeZone: "UTC",
});

function render() {
  updateAmbiance();
  const when = new Date(Date.UTC(2026, 10, 8 + day(state)));
  $("clock").innerHTML = icon("clock") + `<span>${esc(calendar.format(when))}</span><strong>${time(state)}</strong>`;
  $("clock").setAttribute("aria-label", "День " + day(state) + ", " + time(state));
  $("player-place").textContent = "Оперативник · " + places[state.place].district;
  $("player-face").innerHTML = portrait("P01");
  const energy = 100 - Math.round(state.fatigue);
  $("fatigue").textContent = energy + "%";
  $("fatiguebar").value = energy;
  $("fatiguebar").classList.toggle("high", state.fatigue >= 70);
  $("stress").textContent = Math.round(state.stress) + "%";
  $("stressbar").value = state.stress;
  $("scene-tab-name").textContent = state.place === "home" && !state.car.inside ? "Квартира" : "Локация";
  $("notice-link").hidden = !pendingCall(state);
  renderPhoneBadge();
  const screen = $("screen");
  screen.classList.toggle("map-screen", view === "map");
  screen.classList.toggle("location-screen", view === "scene");
  screen.dataset.screen = view;
  const previousScroll = screen.dataset.rendered === view ? screen.scrollTop : 0;
  screen.innerHTML = view === "map" ? mapView() : view === "scene" ? sceneView() :
    `<div class="game-screen"><span class="menu-art" aria-hidden="true">${image("BG_menu_" + menuArt[view])}</span>${views[view]()}</div>`;
  screen.dataset.rendered = view;
  screen.scrollTop = previousScroll;
  const strip = $("room-strip");
  const scroll = strip.scrollLeft;
  strip.innerHTML = locationDock(state, view);
  strip.scrollLeft = scroll;
  const activeTile = strip.querySelector('[aria-current="location"]');
  if (activeTile && (activeTile.offsetLeft < strip.scrollLeft || activeTile.offsetLeft + activeTile.offsetWidth > strip.scrollLeft + strip.clientWidth)) {
    strip.scrollLeft = activeTile.offsetLeft - (strip.clientWidth - activeTile.offsetWidth) / 2;
  }
  syncMap();
  if (handset.open) renderHandset();
  for (const item of document.querySelectorAll("#nav [data-view]")) {
    item.setAttribute("aria-current", String(item.dataset.view === view));
  }
}

function setClockRunning(on) {
  clearInterval(clockTicker);
  clockTicker = null;
  if (on) clockTicker = setInterval(() => {
    if (view !== "scene" || document.hidden || modal.open || handset.open) return;
    update({ type: "wait", minutes: 15 });
  }, 15000);
  document.querySelector('[data-action="time-play"]').setAttribute("aria-pressed", String(on));
  document.querySelector('[data-action="time-pause"]').setAttribute("aria-pressed", String(!on));
}

function openModal(title, content, eyebrow = "") {
  delete modal.dataset.locationActions;
  modal.innerHTML = `<span class="dialog-art" aria-hidden="true">${image("UI_sheet_header")}</span><div class="dialog-head"><div>${eyebrow ? `<div class="eyebrow">${esc(eyebrow)}</div>` : ""}
    <h2 id="modal-title">${esc(title)}</h2></div>${button("Закрыть", "close")}</div>
    <div class="dialog-content">${content}<p id="modal-error" role="status"></p></div>`;
  if (!modal.open) modal.showModal();
  else modal.querySelector(".dialog-head button")?.focus();
}

function showDialogue(id, remote = false) {
  const scene = scenes[id];
  const status = scene && sceneStatus(state, scene);
  if (!scene || status && !(remote && status === "Доступен запрос через дежурного")) {
    setNotice(status || "Сцена недоступна.");
    return;
  }
  const recently = state.seen[id];
  const speech = recently ? "Мы уже говорили об этом. Что именно нужно уточнить?" : scene.line;
  openModal(scene.label, `
    ${remote ? '<p class="review-note">Дежурный передаст запрос. Дополнительное время · 90 мин.</p>' : ""}
    <div class="dialog-speaker">${portrait(scene.cast[0])}<div><strong>${esc(named(scene.cast[0]))}</strong><p>${esc(speech)}</p></div></div>
    ${scene.mode === "interview" ? '<p class="review-note">Беседа фиксируется. Собеседник может завершить её или отказаться отвечать.</p>' : ""}
    <div class="dialog-choices">${scene.choices.map((choice, index) =>
      button(choice.label, remote ? "choose-remote" : "choose", id + ":" + index,
        meets(state, choice.need) ? "" : 'disabled title="Требуется зарегистрированное основание"')).join("")}</div>`,
    scene.mode === "interview" ? "Интервью" : "Диалог");
}

function readEvidence(id) {
  if (!state.evidence[id]) return;
  update({ type: "read", id }, false);
  const item = evidence[id], entry = state.evidence[id];
  openModal(item.label, `${image("DOC_" + id, "", "document-art")}
    <p class="muted">${esc(item.source)} · ${statusLabels[entry.status]}</p><p>${esc(item.text)}</p>
    <p class="review-note">${esc(item.limit)}</p>
    ${id === "E03" ? `<p>${entry.final ? "Окончательное заключение зарегистрировано." : "Предварительное заключение. Окончательный отчёт в обработке."}</p>` : ""}
    <h3>Происхождение и версии</h3><ul class="status-list">${entry.history.map(version =>
      `<li>${clock(version.minute)} · ${version.revision === "final" ? "Окончательная редакция" : "Первичная запись"} · ${statusLabels[version.status]}</li>`).join("")}</ul>`, id);
}

function setView(id) {
  if (modal.open) modal.close();
  if (id === "phone" || id === "contacts") return openHandset({ app: id === "phone" ? "home" : "contacts" }, true);
  if (!views[id]) return;
  view = id;
  render();
}

function selectPlace(id, clear = false) {
  if (!places[id] || !visiblePlace(state, places[id])) return;
  selected = id;
  const [x, y, width, height] = viewBox();
  const point = places[id].address;
  if (zoom > 1 || point.x < x + width * .12 || point.x > x + width * .88 ||
      point.y < y + height * .12 || point.y > y + height * .88) center = point;
  if (clear) query = "";
  view = "map";
  render();
}

document.addEventListener("click", event => {
  const item = event.target.closest("[data-action], [data-view]");
  if (!item || item.getAttribute("aria-disabled") === "true" || dragged && item.closest(".map")) return;
  if (item.closest(".location-action-menu") && modal.dataset.locationActions) modal.close();
  if (item.dataset.view) return setView(item.dataset.view);
  const { action, id } = item.dataset;
  switch (action) {
    case "view": return setView(id);
    case "location-options": {
      if (view !== "scene") return setView("scene");
      const room = rooms[roomId(state)];
      if (!room) return selectPlace(state.place, true);
      openModal(room.label, locationActions(room, scenesAt(room)));
      modal.dataset.locationActions = "true";
      return;
    }
    case "time-pause": return setClockRunning(false);
    case "time-play": return setClockRunning(true);
    case "select": return selectPlace(id);
    case "show-place": return selectPlace(id, true);
    case "locate": center = places[state.place].address; return selectPlace(state.place, true);
    case "clear-search": query = ""; return render();
    case "zoom": return zoomMap(id === "in" ? 1.45 : 1 / 1.45);
    case "filter":
      if (filters.has(id)) filters.delete(id); else filters.add(id);
      return render();
    case "route": showRoute = !showRoute; return render();
    case "travel":
      if (update({ type: "travel", id }, false)) {
        selected = id;
        center = null;
        render();
      }
      return;
    case "requests": return openHandset({ app: "requests" }, true);
    case "phone-open": return openHandset({ app: id });
    case "phone-person": return openHandset({ app: "person", id });
    case "phone-thread":
      update({ type: "phoneRead", id }, false);
      openHandset({ app: "thread", id });
      return renderPhoneBadge();
    case "phone-incoming":
      if (!pendingCall(state)) return;
      playSignal("call");
      return openHandset({ app: "incoming", id: "P02" });
    case "phone-answer":
      if (phonePages.at(-1).app === "incoming" && pendingCall(state)) startCall("P02", "S01");
      return;
    case "phone-next": {
      const call = phonePages.at(-1);
      if (call.app !== "live" || call.beat >= call.lines.length - 1) return;
      call.beat++;
      renderHandset();
      return focusCallLine();
    }
    case "phone-choice": {
      const call = phonePages.at(-1);
      if (call.app !== "live" || !call.scene || call.choice !== undefined || call.beat !== call.lines.length - 1) return;
      const index = Number(id);
      const choice = scenes[call.scene].choices[index];
      if (!choice || !update({ type: "scene", id: call.scene, choice: index }, false)) return;
      call.choice = index;
      call.lines.push(["P01", choice.label], [call.id, choice.reply]);
      call.beat++;
      render();
      return focusCallLine();
    }
    case "phone-hangup": return hangup();
    case "phone-home":
      phonePages = [{ app: "home" }];
      return renderHandset();
    case "phone-back":
      if (phonePages.length > 1) phonePages.pop();
      renderHandset();
      handset.querySelector(".phone-back, .phone-dismiss")?.focus();
      return;
    case "phone-close": handset.close(); return;
    case "phone-map":
      handset.close();
      return setView("map");
    case "module": currentModule = id; return render();
    case "solve": return update({ type: "solve", id });
    case "expert": return update({ type: "solve", id, expert: true });
    case "object": {
      const result = update({ type: "object", id });
      if (result?.next?.startsWith("S")) showDialogue(result.next);
      if (["phone", "contacts"].includes(result?.next)) setView(result.next);
      return;
    }
    case "dialogue": return showDialogue(id);
    case "dialogue-remote": return showDialogue(id, true);
    case "choose":
    case "choose-remote": {
      const [scene, index] = id.split(":");
      if (update({ type: "scene", id: scene, choice: Number(index), remote: action === "choose-remote" })) {
        if (scene === "S02") { selected = "harbor"; center = null; }
        const current = scenes[scene];
        const speaker = ["S16", "S36"].includes(scene) && current.cast[1] ? current.cast[1] : current.cast[0];
        openModal(current.label, `<div class="dialog-speaker">${portrait(speaker)}
          <div><p>${esc(current.choices[index].reply)}</p></div></div>${button("Продолжить", "close", "", 'class="primary" autofocus')}`, "Ответ");
        modal.querySelector("[autofocus]")?.focus();
      }
      return;
    }
    case "close": modal.close(); return;
    case "evidence": return readEvidence(id);
    case "wait-menu":
      return openModal("Пропустить время", `<div class="campaign-toolbar">${[15, 30, 60, 480].map(minutes =>
        button(minutes === 480 ? "8 часов" : minutes + " мин", "wait", minutes)).join("")}</div>`);
    case "wait":
      if (update({ type: "wait", minutes: Number(id) })) modal.close();
      return;
    case "settings":
      return openModal("Настройки", `<p class="settings-budget">Наличные · $ ${state.money.toLocaleString("ru")}</p>
        <div class="stack">${button("Сохранить", "save")}${button("Загрузить", "load")}
        ${button(state.settings.gentle ? "Щадящая графика · включена" : "Щадящая графика · выключена", "gentle", "", `aria-pressed="${state.settings.gentle}"`)}
        ${button(state.settings.audio ? "Звук · включён" : "Звук · выключен", "audio", "", `aria-pressed="${Boolean(state.settings.audio)}"`)}
        ${link("Улики", "evidence")}${link("Архив", "archive")}${button("Начать новую игру", "new-confirm")}</div>`);
    case "audio":
    case "gentle":
      update({ type: action });
      return document.querySelector('[data-action="settings"]').click();
    case "confirm-charge":
      return openModal("Настаивать на обвинении?", '<p>Решение будет принято по материалам и записям о нарушениях.</p>' + button("Подтвердить", "insist"));
    case "insist":
      if (update({ type: "present", insist: true })) modal.close();
      return;
    case "confirm-transfer":
      return openModal("Передать дело?", '<p>В эпилоге останутся результаты проверок и открытые вопросы.</p>' + button("Передать", "transfer"));
    case "transfer":
      if (update({ type: "transfer" })) modal.close();
      return;
    case "new-confirm":
      return openModal("Начать новую игру?", "<p>Текущая сессия сбросится. Ручное сохранение доступно через «Загрузить».</p>" + button("Начать", "new"));
    case "new":
      modal.close();
      state = initial();
      setClockRunning(false);
      view = "scene"; selected = "home"; center = null; query = ""; zoom = 1; currentModule = null;
      phonePages = [{ app: "home" }];
      if (handset.open) handset.close();
      setNotice("Новый день. Виктория ждёт ответа.");
      return render();
    case "save":
      try { localStorage.setItem(storageKey, JSON.stringify(state)); if (modal.open) modal.close(); setNotice("Игра сохранена."); }
      catch (error) { setNotice("Сохранить игру не удалось: " + error.message); }
      return;
    case "load":
      try {
        state = restore(localStorage.getItem(storageKey));
        setClockRunning(false);
        selected = state.place; center = null; query = ""; currentModule = null;
        setNotice("Игра загружена.");
        setView("scene");
      } catch { setNotice("Нет совместимого сохранения кампании."); }
      return;
    case "call":
      if (id === "P02" && pendingCall(state)) return openHandset({ app: "incoming", id });
      if (!update({ type: "call", id })) return;
      if (state.phone.calls.at(-1).result === "connected") return startCall(id);
      return openHandset({ app: "result", id });
    default: return update({ type: action, id });
  }
});

document.addEventListener("submit", event => {
  event.preventDefault();
  if (event.target.id === "search-form") {
    query = $("search").value;
    const text = query.toLocaleLowerCase("ru").trim();
    const hit = text && Object.values(places).find(place => visiblePlace(state, place) &&
      matchPlace(place, text));
    if (hit) selectPlace(hit.id);
    else render();
  }
  if (event.target.id === "link-form") update({
    type: "link", id: $("link-a").value, other: $("link-b").value, relation: $("link-relation").value,
  });
});

document.addEventListener("change", event => {
  const item = event.target;
  if (item.dataset.module) update({ type: "draft", id: item.dataset.module, index: Number(item.dataset.index), answer: Number(item.value) }, false);
  if (item.dataset.package) update({ type: "selectEvidence", id: item.dataset.package, evidence: item.value }, Boolean(state.flags.returned));
  if (item.dataset.finding) update({ type: "finding", id: item.dataset.finding, value: item.value });
});

document.addEventListener("keydown", event => {
  if (["Enter", " "].includes(event.key) && event.target.matches("svg [role=button]")) {
    event.preventDefault();
    event.target.dispatchEvent(new MouseEvent("click", { bubbles: true }));
  } else if (event.target.matches(".map")) {
    const shifts = { ArrowLeft: [-.16, 0], ArrowRight: [.16, 0], ArrowUp: [0, -.16], ArrowDown: [0, .16] };
    if (event.key === "+" || event.key === "-") {
      event.preventDefault();
      zoomMap(event.key === "+" ? 1.45 : 1 / 1.45);
      $("screen").querySelector(".map")?.focus();
    } else if (shifts[event.key]) {
      event.preventDefault();
      const [x, y, w, h] = viewBox();
      const [dx, dy] = shifts[event.key];
      center = { x: x + w * (.5 + dx), y: y + h * (.5 + dy) };
      syncMap();
    }
  }
});

function zoomMap(multiplier, anchor) {
  const box = viewBox();
  const next = Math.min(6, Math.max(1, zoom * multiplier));
  if (next === zoom) return;
  const centerX = box[0] + box[2] / 2, centerY = box[1] + box[3] / 2;
  const factor = 1 - zoom / next;
  center = {
    x: centerX + (anchor ? (anchor.x - .5) * box[2] * factor : 0),
    y: centerY + (anchor ? (anchor.y - .5) * box[3] * factor : 0),
  };
  zoom = next;
  render();
}

$("screen").addEventListener("wheel", event => {
  const svg = event.target.closest(".map");
  if (!svg) return;
  event.preventDefault();
  const rect = svg.getBoundingClientRect();
  zoomMap(Math.exp(-Math.max(-145, Math.min(145, event.deltaY)) / 350), {
    x: (event.clientX - rect.left) / rect.width, y: (event.clientY - rect.top) / rect.height,
  });
}, { passive: false });

document.addEventListener("pointerdown", event => {
  const map = event.target.closest(".map");
  if (!map || event.button !== 0 || drag) return;
  const box = map.viewBox.baseVal;
  const rect = map.getBoundingClientRect();
  drag = { map, pointer: event.pointerId, x: event.clientX, y: event.clientY,
    center: { x: box.x + box.width / 2, y: box.y + box.height / 2 },
    scale: box.width / rect.width };
});
document.addEventListener("pointermove", event => {
  if (!drag || event.pointerId !== drag.pointer) return;
  const dx = event.clientX - drag.x, dy = event.clientY - drag.y;
  if (!dragged && Math.hypot(dx, dy) < 5) return;
  if (!dragged) drag.map.setPointerCapture?.(event.pointerId);
  dragged = true;
  center = { x: drag.center.x - dx * drag.scale, y: drag.center.y - dy * drag.scale };
  syncMap();
});
for (const type of ["pointerup", "pointercancel"]) document.addEventListener(type, event => {
  if (!drag || event.pointerId !== drag.pointer) return;
  drag = null;
  if (dragged) setTimeout(() => { dragged = false; }, 0);
});
new ResizeObserver(syncMap).observe($("screen"));
handset.addEventListener("cancel", event => {
  if (phonePages.at(-1).app !== "live") return;
  event.preventDefault();
  hangup();
});
handset.addEventListener("close", () => {
  clearInterval(callTicker);
  callTicker = null;
  if (document.activeElement === document.body) document.querySelector('.phone-control')?.focus();
});

document.addEventListener("error", event => {
  if (event.target.matches?.("[data-art]")) event.target.remove();
}, true);

function renderShellArt() {
  for (const [className, key] of [["hud-art", "UI_shell_header"], ["dock-art", "UI_shell_footer"]]) {
    const node = document.querySelector("." + className);
    node.innerHTML = image(key);
  }
}

function renderNavIcons() {
  for (const element of document.querySelectorAll("#nav [data-view]")) {
    element.querySelector(".icon")?.remove();
    element.insertAdjacentHTML("afterbegin", icon(viewIcons[element.dataset.view]));
  }
  for (const [selector, name] of [
    [".dock-control[data-action]", "controls"], [".phone-control", "phone"], [".settings-button", "gear"],
    ['[data-action="time-pause"]', "pause"], ['[data-action="time-play"]', "play"], ['.time-controls [data-action="wait-menu"]', "fast"],
    ["#energy-meter > span", "pulse"], ["#stress-meter > span", "pulse"],
  ]) document.querySelector(selector).innerHTML = icon(name);
}
renderNavIcons();
render();
loadAssets().then(() => {
  renderShellArt();
  renderNavIcons();
  if (!modal.open && !drag && !document.activeElement?.matches("#search, select, input")) render();
});
