import { people } from "./campaign-world.mjs";
import { actions } from "./campaign-data.mjs";
import { day, meets, speakerAvailable, time } from "./campaign-engine.mjs";
import { escape as esc, image } from "./campaign-assets.mjs";
import { icon } from "./icons.mjs";

const apps = {
  messages: ["Сообщения", "message"], contacts: ["Контакты", "users"],
  requests: ["Запросы", "folder"], calls: ["Вызовы", "call"], map: ["Карта", "map"],
};
const name = id => people[id]?.name || "Дежурный канал";
export const pendingCall = state => !state.seen.S01 && !state.flags.briefed;
const unread = (state, message, index) => index >= (state.phone.readBefore[message.from] ?? 0);
export const unreadCount = state => state.messages.filter((item, index) => unread(state, item, index)).length;
const clock = minute => `День ${day({ minute })} · ${time({ minute })}`;
const control = (label, action, id = "", style = "") =>
  `<button type="button" class="${style}" data-action="${action}" data-id="${esc(id)}">${esc(label)}</button>`;
const available = state => state.known.filter(id => id !== "P01" && !["P03", "P04", "P05", "P06", "P07"].includes(id));

function avatar(id) {
  const initials = name(id).split(" ").map(part => part[0]).join("");
  return `<span class="phone-avatar"><span aria-hidden="true">${esc(initials)}</span>${image("PR_" + id + "_work_neutral")}</span>`;
}

function appTile(id, badge = 0) {
  const [label, symbol] = apps[id];
  return `<button type="button" class="phone-app" aria-label="${esc(label)}" ${badge ? `aria-description="${badge} непрочитанных"` : ""} data-action="${id === "map" ? "phone-map" : "phone-open"}" data-id="${id}">
    <span class="phone-app-icon app-${id}">${icon(symbol)}${image("UI_handset_app_" + id)}
    ${badge ? `<span class="phone-badge" aria-hidden="true">${Math.min(badge, 99)}</span>` : ""}</span><span>${label}</span></button>`;
}

const rows = (state, filter = () => true) => state.messages.map((message, index) => ({ ...message, index }))
  .filter(filter).sort((a, b) => b.minute - a.minute || b.index - a.index);

const noItems = text => `<p class="phone-empty">${esc(text)}</p>`;
function inbox(state) {
  const latest = [...new Map(rows(state).reverse().map(message => [message.from, message])).values()]
    .sort((a, b) => b.minute - a.minute || b.index - a.index);
  return latest.map(item =>
    `<button class="phone-row phone-thread-row" data-action="phone-thread" data-id="${esc(item.from)}">
      ${avatar(item.from)}<span class="phone-row-copy"><strong>${esc(name(item.from))}</strong><small>${esc(item.text)}</small></span>
      <span class="phone-row-tail">${time(item)}${unread(state, item, item.index) ? '<span class="phone-unread" aria-label="Непрочитано"></span>' : ""}</span></button>`)
    .join("") || noItems("Новых сообщений пока нет.");
}

function thread(state, id) {
  const text = rows(state, message => message.from === id).reverse().map(item =>
    `<article class="phone-bubble"><small>${clock(item.minute)}</small><p>${esc(item.text)}</p></article>`).join("");
  const contact = available(state).includes(id) ? control("Позвонить", "call", id, "phone-cta") : "";
  return `<div class="phone-chat">${text || noItems("Переписка пока пуста.")}${contact}</div>`;
}

function contacts(state) {
  return available(state).sort((a, b) => name(a).localeCompare(name(b), "ru")).map(id =>
    `<button class="phone-row" data-action="phone-person" data-id="${id}">${avatar(id)}
      <span class="phone-row-copy"><strong>${esc(name(id))}</strong><small>${esc(people[id].role)}</small></span><span aria-hidden="true">›</span></button>`)
    .join("") || noItems("Контакты появляются по ходу дела.");
}

function contact(state, id) {
  return `<div class="phone-call-card">${avatar(id)}<h3>${esc(name(id))}</h3>
    <p>${speakerAvailable(state, id) ? "На связи" : "Вне смены"}</p>
    ${control("Позвонить", "call", id, "phone-cta")}
    ${control("Открыть переписку", "phone-thread", id, "phone-secondary")}</div>`;
}

function calls(state) {
  return [...state.phone.calls].reverse().map(item =>
    `<button class="phone-row" data-action="${available(state).includes(item.id) ? "phone-person" : "phone-thread"}" data-id="${item.id}">
      ${avatar(item.id)}<span class="phone-row-copy"><strong>${esc(name(item.id))}</strong>
      <small>${{ connected: "Исходящий · ответил", missed: "Исходящий · без ответа", incoming: "Входящий · принят" }[item.result]}</small></span>
      <span class="phone-row-tail">${time(item)}</span></button>`).join("") || noItems("Журнал вызовов пуст.");
}

function requests(state) {
  const list = Object.entries(actions).filter(([id, [, need, effects]]) =>
    id !== "comparison" && meets(state, need) && !effects.some(effect =>
      effect.startsWith("flag:") && state.flags[effect.slice(5)] ||
      effect.startsWith("job:") && state.jobs[effect.slice(4)]) && !(id === "invitation" && state.flags.inviteDeclined));
  return list.map(([id, [label]]) => `<button class="phone-row" data-action="contact" data-id="${id}">
    ${icon("folder")}<span class="phone-row-copy"><strong>${esc(label)}</strong></span><span aria-hidden="true">›</span></button>`).join("") ||
    noItems("Новых запросов и встреч пока нет.");
}

function home(state) {
  return `<div class="phone-home">
    <div class="phone-home-time"><strong>${time(state)}</strong><span>Брейвенпорт · день ${day(state)}</span></div>
    ${pendingCall(state) ? `<button class="phone-notification" data-action="phone-incoming">${avatar("P02")}
      <span><strong>${name("P02")}</strong><small>Входящий вызов</small></span>${icon("call")}</button>` : ""}
    <div class="phone-grid">${Object.keys(apps).map(id => appTile(id, id === "messages" ? unreadCount(state) : 0)).join("")}</div>
  </div>`;
}

function callScreen(state, page) {
  const incoming = page.app === "incoming";
  const result = page.result === "missed" ? "Абонент не ответил" : "Вызов завершён";
  return `<div class="phone-call-card phone-voice" aria-live="polite">
    ${avatar(page.id)}<p class="phone-call-status">${incoming ? "Входящий звонок" : result}</p>
    <h3>${esc(name(page.id))}</h3>
    <div class="phone-call-controls">
      ${incoming ? control("Ответить", "phone-answer", "", "phone-cta") + control("Позже", "phone-back", "", "phone-secondary") :
        control("Готово", "phone-back", "", "phone-secondary")}
    </div></div>`;
}

export function handsetView(state, page) {
  const title = page.app === "home" ? "Телефон" : page.app === "requests" ? "Запросы и встречи" :
    (["person", "thread"].includes(page.app) ? name(page.id) : apps[page.app]?.[0] || "Вызов");
  const contents = {
    home: () => home(state), messages: () => inbox(state), thread: () => thread(state, page.id),
    contacts: () => contacts(state), person: () => contact(state, page.id), requests: () => requests(state),
    calls: () => calls(state), incoming: () => callScreen(state, page), result: () => callScreen(state, page),
  }[page.app]();
  const wallpaper = image("BG_handset_wallpaper", "", "handset-wallpaper");
  return `<div class="handset-case">
    <div class="handset-display">
      ${wallpaper}<div class="phone-status"><time>${time(state)}</time><span aria-hidden="true" class="phone-notch"></span>
        <span class="phone-indicators" aria-label="Сеть и заряд"><i class="phone-signal"></i><i class="phone-battery"></i></span></div>
      <header class="phone-header">
        <div class="phone-heading">${page.app !== "home" ? '<button type="button" class="phone-back" data-action="phone-back" aria-label="Назад"><span aria-hidden="true">‹</span></button>' : ""}
        <h2 id="handset-title">${esc(title)}</h2></div><button type="button" class="phone-dismiss" data-action="phone-close" aria-label="Убрать телефон">×</button>
      </header>
      <div class="phone-content" data-phone-page="${page.app}" data-phone-id="${esc(page.id || "")}">${contents}</div>
      <p class="phone-error" role="status"></p><div class="phone-bottom"><button class="phone-home-button" data-action="phone-home" aria-label="Домой на телефоне"><span></span></button></div>
    </div>
    ${image("UI_handset_frame", "", "handset-frame")}
  </div>`;
}
