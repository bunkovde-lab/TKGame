import { writeFile } from "node:fs/promises";
import { places, people, rooms } from "../site/campaign-world.mjs";
import { actorAssignments, evidence } from "../site/campaign-data.mjs";
import { MH, MW } from "../site/city.mjs";

const root = "assets/campaign/";
const specs = {};

function entry(pack, id, path, width, height, description) {
  if (Object.hasOwn(specs, id)) throw Error("Повтор ассета " + id);
  specs[id] = { pack, path: root + path, ...(width ? { width, height } : {}), description };
}

entry("01-map", "BG_MAP_city", "map/city.webp", MW, MH,
  "Атлас Брейвенпорта, строго по силуэту и координатам движка. Без пинов, текста, маршрута и средств навигации.");
entry("01-map", "UI_noir_shell", "ui/noir_shell.webp", 1920, 1080, "Резерв под декоративную фактуру оболочки вне интерфейсных элементов.");

const interfacePack = "11-bravenport-interface";
entry(interfacePack, "UI_handset_frame", "interface/handset/frame.webp", 880, 1600,
  "RGBA, фронтальная рамка смартфона. Окно экрана x48, y44, w784, h1512 полностью прозрачное. Скругления окна 10% / 5%.");
entry(interfacePack, "BG_handset_wallpaper", "interface/handset/wallpaper.webp", 784, 1512,
  "Тёмные малоконтрастные обои, весь экран, без элементов ОС, цифр или букв.");
for (const [id, title] of Object.entries({
  messages: "Сообщения", contacts: "Контакты", requests: "Запросы",
  calls: "Вызовы", map: "Карта",
})) entry(interfacePack, "UI_handset_app_" + id, "interface/handset/" + id + ".webp", 192, 192,
  title + " · RGBA, скруглённая плитка с пиктограммой без подписи.");
for (const [id, width, height, title] of [
  ["shell_header", 2048, 160, "Верхняя строка, угольный металл, мягкая подсветка."],
  ["shell_sidebar", 288, 1536, "Левая панель, низкоконтрастная городская фактура ближе к нижней части."],
  ["shell_footer", 2048, 220, "Нижняя панель, спокойная матовая фактура."],
  ["sheet_header", 1440, 220, "Верх диалогов и настроек, матовая сталь и приглушённая латунь."],
]) entry(interfacePack, "UI_" + id, "interface/shell/" + id + ".webp", width, height, title + " RGBA, без текста и рамок кнопок.");
for (const [id, title] of Object.entries({
  case: "Дело и прокурорская проверка", files: "Доска, улики, архив и журнал", workspace: "Локация, команда и экспертизы",
})) entry(interfacePack, "BG_menu_" + id, "interface/menus/" + id + ".webp", 1600, 440,
  title + " · атмосферная панорама для верхней части экрана.");

// Reusable Alex vehicle sprites, common canvas and ground anchor.
for (const [angle, label] of [["front_3q","Спереди 3/4"],["rear_3q","Сзади 3/4"],["side","Сбоку"],["front","Спереди"],["rear","Сзади"]]) {
  entry("02-home-transport", "OBJ_car_alex_" + angle, "vehicles/alex/" + angle + ".webp", 1280, 768,
    "Автомобиль Алекса · " + label + ". RGBA, опорная точка 640/700. Без окружения.");
}

const packs = {
  home: "02-home-transport", victoria: "02-home-transport",
  b0: "03-police", harbor: "04-harbor-forensics", b6: "04-harbor-forensics",
  kevin: "05-families-witnesses", tess: "05-families-witnesses", lena: "05-families-witnesses",
  robert: "05-families-witnesses", garage: "05-families-witnesses", lawyer: "05-families-witnesses",
  prosecutor: "06-institutions", help: "06-institutions", program: "06-institutions",
  contracts: "06-institutions", press: "06-institutions",
  bar: "07-ordinary-life", b1: "07-ordinary-life", bakery: "07-ordinary-life",
};
for (const room of Object.values(rooms)) {
  const pack = room.place ? packs[room.place] : "02-home-transport";
  const base = "scenes/" + room.id.toLowerCase() + "/";
  const variants = ["day", "night", ...(room.exterior ? ["rain"] : []), ...(room.sensitive ? ["gentle"] : [])];
  for (const variant of variants) {
    const description = room.sensitive && variant === "gentle" ? "Закрытая зона без изображения погибшей." :
      room.sensitive ? "Сдержанный кадр. Осмотр визуально прикрыт, без натурализма." : "Чистый фон, без NPC, текста и интерактивных слоёв.";
    entry(pack, room.background + "_" + variant, base + "bg_" + variant + ".webp", 1920, 1080,
      room.label + ". Камера " + room.cameraId + ". " + description);
  }
  if (room.place && (places[room.place].entrance ?? places[room.place].rooms[0]) === room.id) {
    entry(pack, room.background + "_preview", base + "preview.webp", 768, 432,
      "Карточка места на карте. " + room.label + (room.sensitive ? ". Нейтральный экстерьер, без тела." : "."));
  }
  entry(pack, "FX_" + room.id + "_foreground", base + "foreground.webp", 1920, 1080,
    "Прозрачный передний план. " + room.cameraId + ".");
  for (const object of room.objects) {
    entry(pack, object.asset, base + "props/" + object.id + ".webp", object.w * 2, object.h * 2,
      object.label + ". RGBA, x/y/w/h " + [object.x, object.y, object.w, object.h].join("/") + ", z " + object.z + ".");
  }
}

// Shared character poses independent of location cameras.
for (const person of ["P01","P02","P12","P13","P14","P15"]) {
  for (const pose of ["front","relaxed","side","back","back_3q","gesture","waist_front","waist_back","waist_lean","waist_turn","waist_gesture"]) {
    const waist = pose.startsWith("waist_");
    entry("08-characters", "ACT_" + person + "_" + pose,
      "actors/" + person.toLowerCase() + "/" + pose + ".webp", waist ? 360 : 420, waist ? 480 : 840,
      "Универсальный спрайт " + pose + ". RGBA; " + (waist ? "нижняя привязка к краю стола" : "нижняя привязка к центру стоп") + ".");
  }
}

for (const [room, cast] of Object.entries(actorAssignments)) {
  for (const person of cast) {
    entry("08-characters", "ACT_" + person + "_" + room + "_neutral",
      "actors/" + person.toLowerCase() + "/" + room.toLowerCase() + "_neutral.png", 290, 840,
      people[person].name + ". Вертикальный RGBA. Привязка к центру стоп, надписи отсутствуют. Камера " + rooms[room].cameraId + ".");
  }
}
for (const person of Object.values(people)) {
  const variants = ["P03", "P04", "P05", "P07"].includes(person.id) ? ["alive"] :
    ["P01", "P02"].includes(person.id) ? ["work_neutral", "home_neutral", "rain_neutral", "archive", "work_attentive", "work_tired", "work_restrained_smile"] :
    ["P08", "P09", "P10"].includes(person.id) ? ["work_neutral", "interview_neutral", "casual_neutral", "work_concerned"] :
    ["work_neutral", "casual_neutral"];
  for (const variant of variants) {
    entry("08-characters", person.portrait + "_" + variant,
      "portraits/" + person.id.toLowerCase() + "_" + variant + ".webp", 512, 640, person.name + " · " + person.role + ".");
  }
}

for (const item of Object.values(evidence)) {
  entry("09-documents", "DOC_" + item.id, "documents/" + item.id.toLowerCase() + ".webp", 1200, 900,
    item.label + ". Иллюстрация, бланк или фактура. Текст, статусы и даты выводит движок.");
}
for (const [id, description] of Object.entries({
  E02_bag: "Опечатанная серо-синяя сумка", E02_pass: "Пропуск Harbor Line", E05_photo: "Нора, брат и Мисо на подоконнике",
  P04_sketchbook: "Блокнот Айрис с эскизами причёсок", P05_mug: "Кружка Лены", P05_plant: "Растение Лены у окна",
  P01_badge: "Жетон Алекса", P01_keys: "Ключи Алекса", P01_photo: "Фотография Алекса и Виктории", P01_phone: "Телефон Алекса",
  P02_watch: "Часы Виктории", P02_notebook: "Блокнот Виктории", P02_mug: "Кружка Виктории",
  KIT_flashlight: "Фонарь", KIT_gloves: "Перчатки", KIT_bag: "Пакет улик", KIT_seal: "Служебная печать",
})) entry("09-documents", "OBJ_" + id, "objects/" + id.toLowerCase() + ".webp", 768, 768, description + ". RGBA.");

for (const name of ["map_pin", "clock", "journal", "evidence", "person", "location", "hypothesis", "task", "request", "call", "fatigue", "consent", "lock", "warning", "review"]) {
  entry("10-ui-audio", "UI_" + name, "ui/" + name + ".webp", 128, 128, "Прозрачная монохромная иконка.");
}
for (const name of ["rain", "traffic", "steps", "office", "lab", "cafe", "call", "notification", "bar", "music", "car"]) {
  entry("10-ui-audio", "AUD_" + name, "audio/" + name + ".ogg", null, null, "Фоновая петля или короткий звуковой сигнал, без скачков громкости.");
}

export const catalog = specs;

if (process.argv.includes("--write")) {
  const output = { campaign: "01", canvas: [1920, 1080], map: [MW, MH],
    roomCameras: Object.fromEntries(Object.values(rooms).map(room =>
      [room.id, { cameraId: room.cameraId, label: room.label, actorSlots: Object.fromEntries((actorAssignments[room.id] || []).map((id, index) => [id, room.actorSlots[index]])) }])),
    assets: specs };
  await writeFile(new URL("../docs/CAMPAIGN_ASSET_CATALOG.json", import.meta.url), JSON.stringify(output, null, 2) + "\n");
}
