import { route } from "./city.mjs";
import { atlasEdges } from "./campaign-atlas.mjs";
import { places, rooms, people, schedules } from "./campaign-world.mjs";
import { actions, evidence, jobs, modules, outcomes, packages, scenes } from "./campaign-data.mjs";

export const version = 1;
const clamp = (value, low = 0, high = 100) => Math.max(low, Math.min(high, value));
const has = (object, key) => Object.hasOwn(object, key);
const record = (state, text) => state.log.push({ minute: state.minute, text });
export const day = state => Math.floor(state.minute / 1440) + 1;
export const time = state => [Math.floor(state.minute % 1440 / 60), state.minute % 60]
  .map(value => String(value).padStart(2, "0")).join(":");
export const hour = state => Math.floor(state.minute % 1440 / 60);
export const phase = state => hour(state) < 6 || hour(state) >= 23 ? "night" : "day";
export const roomId = state => state.car.inside ? "L03" : state.room;
export const drive = (state, id) => route(places[state.place].address, places[id].address, atlasEdges);
export const presentable = (state, id) => {
  const status = state.evidence[id]?.status;
  return status === "registered" || status === "reviewed";
};

export function initial() {
  return {
    version, minute: 440, fatigue: 12, stress: 18, money: 260,
    place: "home", room: "L01a", car: { place: "home", inside: false },
    known: ["P01", "P02", "P27"], team: ["P01"], flags: {}, visits: { L01a: true }, seen: {},
    evidence: {}, jobs: {}, results: {}, drafts: {}, links: [], marks: [],
    selection: { lena: [], iris: [], nora: [] }, findings: {},
    workTrust: 0, closeness: 0, violations: [], decision: null, personal: null,
    settings: { gentle: true, audio: false },
    messages: [
      { from: "P12", text: "Смена начинается в 09:00.", minute: 440 },
      { from: "P27", text: "Заедь как-нибудь. Хлеб остынет.", minute: 440 },
      { from: "P02", text: "Ты сейчас где? Перезвони, когда сможешь.", minute: 440 },
    ],
    phone: { readBefore: {}, calls: [] },
    log: [{ minute: 440, text: "9 ноября. Утро дома." }],
  };
}

const predicates = {
  day4: state => day(state) >= 4, day5: state => day(state) >= 5,
  day8: state => day(state) >= 8, day12: state => day(state) >= 12,
  providerEvidence: state => meets(state, ["E34", "E06", "E13", "dataVerified"]) &&
    (meets(state, ["E08"]) || meets(state, ["E30"])),
  alternateChecked: state => meets(state, ["noaExcluded"]) || meets(state, ["E17"]),
  decision: state => Boolean(state.decision),
  lenaMin: state => state.evidence.E03?.final && packages.lena.ids.every(id => presentable(state, id)),
  mutualReady: state => state.flags.personalTalk && !state.flags.boundary &&
    (!state.flags.conflict || state.flags.conflictResolved) && state.closeness >= 2,
  serviceOutcome: state => state.flags.serviceReferral || state.flags.serviceBoundary,
};

export function meets(state, conditions = []) {
  return conditions.every(id => has(predicates, id) ? predicates[id](state) :
    has(evidence, id) ? presentable(state, id) : Boolean(state.flags[id]));
}

export const visiblePlace = (state, place) => place.access === "public" || meets(state, [place.access]);
export const openPlace = (state, place) => visiblePlace(state, place) &&
  (!place.hours || (hour(state) >= place.hours[0] && hour(state) < place.hours[1]));

export function speakerAvailable(state, id) {
  const schedule = schedules[id];
  if (!schedule) return true;
  const [start, end, days] = schedule;
  const weekday = (day(state) - 1) % 7;
  if (days === "service" && weekday === 6) return false;
  if (["work", "school"].includes(days) && weekday > 4) return false;
  const adjustedEnd = days === "school" && [1, 3].includes(weekday) ? end - 60 : end;
  return state.minute % 1440 >= start && state.minute % 1440 < adjustedEnd;
}

export function sceneListed(state, scene) {
  return (!state.seen[scene.id] || scene.repeat) && meets(state, scene.need) &&
    (scene.after === undefined || state.minute % 1440 >= scene.after);
}

export function sceneStatus(state, scene) {
  if (!sceneListed(state, scene)) return "Сцена пока недоступна";
  if (scene.id === "S01" && !state.seen.S01 && !state.flags.briefed) return "";
  if (![scene.where].flat().includes(roomId(state))) return "Нужно приехать на место";
  if (scene.direct || speakerAvailable(state, scene.cast[0])) return "";
  if (["S32", "S39"].includes(scene.id)) return "Собеседник сейчас не на смене";
  return "Доступен запрос через дежурного";
}

function checkScene(state, scene, remote = false) {
  if (!scene) throw Error("Сцена отсутствует");
  const status = sceneStatus(state, scene);
  if (status && !(remote && status === "Доступен запрос через дежурного")) throw Error(status);
  if (state.fatigue >= 95 && scene.minutes >= 30 && ["S32", "S39"].includes(scene.id)) {
    throw Error("Нужно отдохнуть перед длительной встречей");
  }
}

function acquisition(state, id, final = false) {
  if (!has(evidence, id)) throw Error("Неизвестный материал");
  const previous = state.evidence[id];
  if (previous && (!final || previous.final)) return;
  const status = id === "E05" ? "restricted" : "registered";
  const entry = { status, minute: state.minute, history: [{ minute: state.minute, status, revision: final ? "final" : "initial" }] };
  if (final) {
    entry.final = true;
    if (previous) entry.history.unshift(...previous.history);
  }
  state.evidence[id] = entry;
  if (id === "E07") state.known = [...new Set([...state.known, "P04", "P10"])];
  if (id === "E04") state.known = [...new Set([...state.known, "P03"])];
  if (id === "E02") state.known = [...new Set([...state.known, "P05"])];
  if (id === "E15") state.known = [...new Set([...state.known, "P06"])];
  if (id === "E16") state.known = [...new Set([...state.known, "P07"])];
}

function applyEffects(state, effects) {
  for (const effect of effects) {
    const split = effect.indexOf(":");
    const type = effect.slice(0, split);
    const id = effect.slice(split + 1);
    switch (type) {
      case "e": acquisition(state, id); break;
      case "finalMedical": acquisition(state, id, true); break;
      case "flag": state.flags[id] = true; break;
      case "work": state.workTrust = clamp(state.workTrust + Number(id), -5, 5); break;
      case "close": state.closeness = clamp(state.closeness + Number(id), -5, 5); break;
      case "stress": state.stress = clamp(state.stress + Number(id)); break;
      case "known":
      case "team":
        if (!state.known.includes(id)) state.known.push(id);
        if (type === "team" && !state.team.includes(id)) state.team.push(id);
        break;
      case "job":
        state.jobs[id] ??= { requested: state.minute, due: state.minute + jobs[id][2], done: false };
        break;
      case "violation":
        state.flags.disclosed = false;
        state.violations.push({ minute: state.minute, text: id });
        record(state, "Нарушение зарегистрировано: " + id);
        break;
      case "personal": state.personal = id; break;
      case "module":
      case "view": break;
      default: throw Error("Неизвестное событие");
    }
  }
}

function advance(state, minutes, fatigue = minutes / 16) {
  const previous = state.minute;
  state.minute += minutes;
  state.fatigue = clamp(state.fatigue + fatigue);
  const events = [
    [4, "Комиссия по контракту опубликовала открытый протокол.", "P13"],
    [6, "Редакция готовит материал о городском контракте.", "P24"],
    [8, "Нужен промежуточный доклад. Зайдите в кабинет.", "P12"],
    [12, "Ресурсы пересмотрены. Можно продолжить проверку или передать материал с пробелами.", "P12"],
  ];
  for (const [when, text, from] of events) {
    const minute = (when - 1) * 1440 + 9 * 60;
    if (state.flags.briefed && previous < minute && minute <= state.minute) {
      state.messages.push({ from, text, minute });
      state.stress = clamp(state.stress + (when >= 8 ? 5 : 0));
    }
  }
  for (const [id, job] of Object.entries(state.jobs)) {
    if (job.done || job.due > state.minute) continue;
    job.done = true;
    const [label, from, , effects] = jobs[id];
    const now = state.minute;
    state.minute = job.due;
    applyEffects(state, effects);
    state.minute = now;
    state.messages.push({ from, text: "Готово: " + label, minute: job.due });
    state.log.push({ minute: job.due, text: "Результат зарегистрирован: " + label });
  }
}

export function moduleAvailable(state, id) {
  const module = modules[id];
  return module && meets(state, module.need) && (id !== "M01" || Boolean(state.seen.S04));
}

const sortedPair = (first, second) => [first, second].sort();
export const hypotheses = state => [
  ["H01", "Связанные убийства", state.flags.commonProvider ? "Общая организация установлена. По каждому эпизоду нужна отдельная проверка." : "На проверке", ["E01", "E04", "E07"]],
  ["H02", "Ноа причастен к смерти Айрис", state.flags.noaExcluded ? "Исключён по убийству. Угрозы остаются отдельным эпизодом." : "На проверке", ["E07"]],
  ["H03", "Все исчезновения связаны", meets(state, ["E17", "E27"]) ? "Версия исключена по Софи и Веронике." : "На проверке", ["E15"]],
  ["H04", "Финансовая схема объясняет причастность всех участников", meets(state, ["E33"]) ? "Финансовые роли разделены. Они не доказывают соучастия в смертях." : "На проверке", ["E19"]],
  ["H05", "Смерть Норы не связана с жалобой", meets(state, ["E24", "E32"]) ? "Назначены основания пересмотра." : "На проверке", ["E04", "E06"]],
].filter(([, , , need]) => meets(state, need));

export function evaluation(state) {
  const included = (key, id) => state.selection[key].includes(id) && presentable(state, id);
  const missing = Object.fromEntries(Object.entries(packages).map(([key, pkg]) => [
    key, pkg.ids.filter(id => !included(key, id)),
  ]));
  const limits = key => state.findings[key] === "bounded";
  const lena = !missing.lena.length && limits("lena") && state.evidence.E03?.final;
  const eyewitness = lena && included("lena", "E37");
  const comparison = included("lena", "E35") && state.flags.comparisonReviewed;
  const iris = !missing.iris.length && limits("iris") && state.flags.noaExcluded;
  const nora = !missing.nora.length && limits("nora");
  const safe = meets(state, ["E17", "E27"]);
  const integrity = state.violations.length === 0 || state.flags.disclosed;
  const financial = meets(state, ["commonProvider", "reportConflict", "E14", "E19", "E20", "E21"]);
  const outcome = integrity && eyewitness && comparison && iris && nora && safe ? "A" :
    integrity && eyewitness ? "B" : null;
  return { missing, lena, eyewitness, comparison, iris, nora, safe, integrity, financial, outcome };
}

function output(state, message, next = null) {
  if (message) record(state, message);
  return { state, message, next };
}

const amenities = {
  sleep: [480, -100, -25, 0, "Вы отдохнули 8 часов."],
  shower: [15, -4, -5, 0, "Душ помог прийти в себя."],
  meal: [20, -8, -5, 0, "Вы позавтракали."],
  rest: [30, -12, -8, 0, "Короткий отдых."],
  coffee: [10, -4, -2, 0, "Кофе и несколько минут тишины."],
  cafe: [15, -5, -6, 5, "Кофе в кафе."],
  supper: [30, -9, -9, 12, "Вы поели."],
  bill: [8, 0, -3, 40, "Счёт оплачен."],
};

export function reachableRooms(state) {
  if (!state.room || state.car.inside) return [];
  const discovered = new Set([state.room]);
  const queue = [state.room];
  for (const id of queue) {
    for (const item of rooms[id].objects) {
      const next = item.action === "door" && rooms[item.target];
      if (!next || discovered.has(next.id) || next.place !== state.place ||
          next.access && !meets(state, [next.access])) continue;
      discovered.add(next.id);
      queue.push(next.id);
    }
  }
  return queue;
}

function enterRoom(state, id) {
  const entry = places[state.place].entrance;
  const crossing = entry && state.room && (state.room === entry) !== (id === entry);
  if (crossing) advance(state, 2);
  state.room = id;
  state.visits[id] = true;
  const message = crossing ? (id === entry ? "Вы спустились к подъезду." : "Вы поднялись в квартиру.") : rooms[id].label;
  return output(state, message, "scene");
}

export function act(previous, action) {
  const state = structuredClone(previous);
  const { type, id } = action;
  switch (type) {
    case "wait":
      if (![15, 30, 60, 480].includes(action.minutes)) throw Error("Выберите доступный интервал");
      advance(state, action.minutes);
      return output(state, "Прошло " + action.minutes + " мин.");
    case "mark":
      if (!has(places, id) || !visiblePlace(state, places[id])) throw Error("Место недоступно");
      state.marks = state.marks.includes(id) ? state.marks.filter(mark => mark !== id) : [...state.marks, id];
      return output(state, "Отметки обновлены.");
    case "car":
      const entrance = places[state.place].entrance;
      if (state.car.inside || state.car.place !== state.place ||
          state.room && state.room !== "L04d" && state.room !== entrance) {
        throw Error("Сядьте в автомобиль с улицы или в гараже штаба");
      }
      state.car.inside = true;
      state.room = null;
      return output(state, "Вы в автомобиле.");
    case "exit":
      if (state.car.inside) {
        state.car.inside = false;
        const entrance = places[state.place].entrance;
        if (entrance) return enterRoom(state, entrance);
      } else if (state.room && rooms[state.room].objects.some(obj => obj.action === "exit")) state.room = null;
      else throw Error("В этом помещении нет выхода на улицу");
      return output(state, "Вы вышли на улицу.", "scene");
    case "travel":
      if (!state.car.inside) throw Error("Сначала сядьте в автомобиль");
      if (!has(places, id) || !visiblePlace(state, places[id])) throw Error("Поездка недоступна");
      advance(state, drive(state, id).minutes);
      state.place = id;
      state.car.place = id;
      return output(state, "Прибытие: " + places[id].name, "scene");
    case "enter":
      if (state.room || state.car.inside || !openPlace(state, places[state.place])) throw Error("Сейчас вход закрыт");
      const place = places[state.place];
      state.room = place.entrance ?? place.rooms[0];
      state.visits[state.room] = true;
      if (state.room === "L22") state.flags.marthaVisit = true;
      return output(state, "Вход: " + rooms[state.room].label, "scene");
    case "walk": {
      if (!reachableRooms(state).includes(id)) throw Error("Сюда сейчас нельзя пройти");
      if (state.room === id) return output(state, "", "scene");
      return enterRoom(state, id);
    }
    case "leave": {
      if (state.car.inside) return act(previous, { type: "exit" });
      const reachable = reachableRooms(state);
      const entrance = places[state.place].entrance;
      if (entrance && reachable.includes(entrance)) return enterRoom(state, entrance);
      if (!reachable.some(room => rooms[room].objects.some(item => item.action === "exit"))) throw Error("Выход недоступен");
      state.room = null;
      return output(state, "Вы вышли на улицу.", "scene");
    }
    case "object": {
      const room = rooms[roomId(state)];
      const object = room?.objects.find(item => item.id === id);
      if (!object) throw Error("Предмет недоступен");
      const target = object.target;
      if (object.action === "door") {
        const next = rooms[target];
        if (next.access && !meets(state, [next.access])) throw Error("Пока нет согласия или допуска");
        return enterRoom(state, target);
      }
      if (["car", "exit"].includes(object.action)) return act(previous, { type: object.action });
      if (object.action === "scene") {
        checkScene(state, scenes[target]);
        return output(state, "", target);
      }
      if (object.action === "view") return output(state, "", target);
      if (object.action === "inspect") {
        advance(state, 5);
        return output(state, target);
      }
      const [minutes, fatigue, stress, price, message] = amenities[target];
      if (state.money < price) throw Error("Недостаточно средств");
      if (target === "bill" && state.flags.billPaid) throw Error("Счёт уже оплачен");
      advance(state, minutes, fatigue);
      state.stress = clamp(state.stress + stress);
      state.money -= price;
      if (target === "bill") state.flags.billPaid = true;
      return output(state, message);
    }
    case "scene": {
      const scene = has(scenes, id) && scenes[id];
      checkScene(state, scene, action.remote);
      const choice = scene.choices[action.choice];
      if (!choice || !meets(state, choice.need)) throw Error("Для этой реплики пока нет оснований");
      const extra = action.remote ? 90 : 0;
      advance(state, scene.minutes + extra);
      for (const person of scene.cast) {
        if (!state.known.includes(person)) state.known.push(person);
      }
      state.seen[id] = { minute: state.minute, choice: action.choice, remote: Boolean(action.remote) };
      if (id === "S01") state.phone.calls.push({ id: "P02", minute: state.minute, result: "incoming" });
      applyEffects(state, choice.effects);
      const next = choice.effects.find(effect => /^(module|view):/.test(effect))?.split(":")[1];
      return output(state, scene.label + " · " + choice.label, next);
    }
    case "contact": {
      const contact = has(actions, id) && actions[id];
      if (id === "comparison" && state.room !== "L08b") throw Error("Подайте заявку в цифровой лаборатории");
      if (!contact || !meets(state, contact[1])) throw Error("Сначала получите основание для запроса");
      const completed = contact[2].some(effect => effect.startsWith("job:") ?
        has(state.jobs, effect.slice(4)) : effect.startsWith("flag:") && state.flags[effect.slice(5)]);
      if (completed) throw Error("Запрос уже оформлен");
      advance(state, 10);
      applyEffects(state, contact[2]);
      if (id === "invitation" && state.flags.boundary) {
        delete state.flags.victoriaInvite;
        state.flags.inviteDeclined = true;
        return output(state, "Виктория предлагает поговорить в кафе.");
      }
      return output(state, contact[0] + ".");
    }
    case "phoneRead":
      if (!state.messages.some(message => message.from === id)) return output(state, "");
      state.phone.readBefore[id] = state.messages.length;
      return output(state, "");
    case "call": {
      if (!state.known.includes(id) || id === "P01") throw Error("Контакт пока неизвестен");
      const connected = speakerAvailable(state, id);
      advance(state, 5);
      state.phone.calls.push({ id, minute: state.minute, result: connected ? "connected" : "missed" });
      return output(state, connected ? "Связь: " + people[id].name : people[id].name + " не отвечает.");
    }
    case "read":
      if (!has(state.evidence, id)) throw Error("Материал ещё не получен");
      if (state.evidence[id].status === "registered") state.evidence[id].status = "reviewed";
      return output(state, "");
    case "link": {
      if (id === action.other || ![id, action.other].every(key => has(state.evidence, key))) throw Error("Выберите два разных материала");
      const [first, second] = sortedPair(id, action.other);
      if (!["supports", "contradicts", "context"].includes(action.relation)) throw Error("Выберите тип связи");
      if (state.links.some(link => link.from === first && link.to === second && link.relation === action.relation)) throw Error("Связь уже существует");
      state.links.push({ from: first, to: second, relation: action.relation });
      return output(state, "Связь сохранена на доске.");
    }
    case "draft": {
      if (!moduleAvailable(state, id)) throw Error("Для модуля пока нет материалов");
      const options = modules[id].questions[action.index]?.[1];
      if (!options || !Number.isInteger(action.answer) || !options[action.answer]) throw Error("Недопустимый ответ");
      state.drafts[id] ??= {};
      state.drafts[id][action.index] = action.answer;
      return output(state, "");
    }
    case "solve": {
      if (!moduleAvailable(state, id)) throw Error("Для модуля пока нет материалов");
      if (state.results[id]?.done) return output(state, "");
      const module = modules[id];
      const draft = state.drafts[id] || {};
      const errors = module.questions.flatMap(([, , answer], index) => draft[index] === answer ? [] : [index]);
      if (!action.expert && Object.keys(draft).length !== module.questions.length) throw Error("Ответьте на все вопросы");
      advance(state, action.expert ? 90 : 15);
      const done = action.expert || !errors.length;
      state.results[id] = { done, errors: done ? [] : errors, expert: Boolean(action.expert) };
      if (done) applyEffects(state, module.effects);
      return output(state, done ? (action.expert ? "Специалист сверил выводы. Обоснование доступно в модуле." : "Вывод зарегистрирован.") : "Сверьте отмеченные ответы с источниками.");
    }
    case "selectEvidence": {
      if (state.decision || !state.flags.packages || !has(packages, id) || !presentable(state, action.evidence)) throw Error("Материал нельзя включить");
      const selected = state.selection[id];
      state.selection[id] = selected.includes(action.evidence) ? selected.filter(key => key !== action.evidence) : [...selected, action.evidence];
      return output(state, "");
    }
    case "finding":
      if (state.decision || !state.flags.packages || !has(packages, id) || !["bounded", "charge", "defer"].includes(action.value)) throw Error("Недопустимый вывод");
      state.findings[id] = action.value;
      return output(state, "");
    case "disclose":
      if (state.room !== "L13" || !state.violations.length || state.decision) throw Error("Раскрытие нарушений доступно при проверке пакета");
      state.flags.disclosed = true;
      if (state.evidence.E36) state.evidence.E36.status = "inadmissible";
      return output(state, "Нарушения раскрыты. Спорные материалы из разговора исключены.");
    case "present": {
      if (state.room !== "L13" || !state.flags.packages || state.decision) throw Error("Сначала подготовьте пакеты для Сары");
      const result = evaluation(state);
      const hasCharge = Object.values(state.findings).includes("charge");
      const insist = action.insist && hasCharge;
      if (hasCharge && !insist) {
        state.flags.returned = true;
        return output(state, "Сара просит отделить подтверждённые основания от выводов о виновности.");
      }
      if (insist || !result.integrity) state.decision = { id: "C", minute: state.minute, result };
      else if (result.outcome) state.decision = { id: result.outcome, minute: state.minute, result };
      else {
        state.flags.returned = true;
        return output(state, "Сара вернула пакет. Пробелы перечислены в проверке материалов.");
      }
      if (state.violations.length && has(state.evidence, "E36") && state.flags.disclosed) {
        state.evidence.E36.status = "inadmissible";
      }
      if (result.financial && state.decision.id !== "C") state.flags.financeReferred = true;
      advance(state, 30);
      return output(state, outcomes[state.decision.id][0], "case");
    }
    case "reconsider":
      if (state.decision?.id !== "C" || state.flags.epilogue || state.room !== "L13") throw Error("Пересмотр сейчас недоступен");
      state.decision = null;
      state.flags.familiesTold = false;
      delete state.seen.S27;
      return output(state, "Пакет возвращён на проверку. Нарушения остаются в журнале.");
    case "transfer": {
      if (state.room !== "L13" || !meets(state, ["day12", "briefed"]) || state.decision) throw Error("Передача доступна в прокуратуре с 12-го дня");
      const result = evaluation(state);
      state.decision = { id: "D", minute: state.minute, result };
      if (result.financial && result.integrity) state.flags.financeReferred = true;
      return output(state, outcomes.D[0], "case");
    }
    case "audio":
      state.settings.audio = !state.settings.audio;
      return output(state, "");
    case "gentle":
      state.settings.gentle = !state.settings.gentle;
      return output(state, "");
    default: throw Error("Действие недоступно");
  }
}

export function restore(raw) {
  const state = JSON.parse(raw);
  if (!state || state.version !== version || !Number.isSafeInteger(state.minute) || state.minute < 440 ||
    !has(places, state.place) || !state.car || !has(places, state.car.place) ||
    typeof state.car.inside !== "boolean" || (state.room !== null && rooms[state.room]?.place !== state.place) ||
    (state.car.inside && (state.room !== null || state.car.place !== state.place))) throw Error("Сохранение несовместимо");
  const maps = ["flags", "visits", "seen", "evidence", "jobs", "results", "drafts", "selection", "findings", "settings"];
  const lists = ["known", "team", "links", "marks", "violations", "messages", "log"];
  if (!maps.every(key => state[key] && typeof state[key] === "object" && !Array.isArray(state[key])) ||
    !lists.every(key => Array.isArray(state[key])) ||
    !["fatigue", "stress", "money", "workTrust", "closeness"].every(key => Number.isFinite(state[key])) ||
    !Object.keys(state.evidence).every(key => has(evidence, key) && Array.isArray(state.evidence[key]?.history)) ||
    !Object.keys(state.jobs).every(key => has(jobs, key) && Number.isSafeInteger(state.jobs[key]?.due)) ||
    !Object.keys(packages).every(key => Array.isArray(state.selection[key])) ||
    ![...state.known, ...state.team].every(key => has(people, key)) ||
    !state.marks.every(key => has(places, key)) ||
    (state.decision && !has(outcomes, state.decision.id))) throw Error("Сохранение повреждено");
  state.phone ??= { readBefore: {}, calls: [] };
  if (!state.phone.readBefore || typeof state.phone.readBefore !== "object" ||
    Object.entries(state.phone.readBefore).some(([id, value]) => !id || !Number.isSafeInteger(value) || value < 0 || value > state.messages.length) ||
    !Array.isArray(state.phone.calls) || state.phone.calls.some(call => !call || !has(people, call.id) ||
      !Number.isSafeInteger(call.minute) || !["incoming", "connected", "missed"].includes(call.result))) {
    throw Error("Сохранение телефона повреждено");
  }
  return state;
}
