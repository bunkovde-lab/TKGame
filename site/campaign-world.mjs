import { addresses as atlas, districts as atlasDistricts } from "./world.mjs";

export const title = "Ни одна не исчезла";
export const mapDistricts = atlasDistricts.map((district, index) => ({
  ...district,
  name: ["Северо-Запад", "Норт-Хилл", "Центр", "Истбанкс", "Восточный берег",
    "Уэст-Милл", "Медиа-квартал", "Саут-Харбор", "Порт", "Риверсайд"][index],
}));

// The city atlas, its roads and routes share one coordinate system.
const used = new Set();
function addressNear(x, y) {
  const available = atlas.filter(a => (a.x < 775 || a.x > 960) && !used.has(a.id));
  const distance = a => Math.hypot(a.x - x * 18, a.y - y * 11);
  const address = available.reduce((best, a) => distance(a) < distance(best) ? a : best);
  used.add(address.id);
  return address;
}

const sites = [
  ["home", "Дом Алекса", "Истбанкс", 76, 38, "home", "public"],
  ["b0", "Штаб BPD", "Центр", 48, 43, "shield", "public"],
  ["b6", "Бюро экспертиз", "Риверсайд", 86, 64, "clinic", "public"],
  ["harbor", "Муниципальная территория", "Саут-Харбор", 54, 80, "evidence", "briefed"],
  ["kevin", "Встреча с Кевином Беллом", "Норт-Хилл", 35, 19, "users", "kevinMeeting", true],
  ["tess", "Салон Тесс", "Истбанкс", 73, 43, "users", "briefed"],
  ["lena", "Квартира Лены", "Уэст-Милл", 19, 51, "home", "lenaConsent", true],
  ["robert", "Встреча с Робертом Бруксом", "Уэст-Милл", 20, 60, "users", "robertMeeting", true],
  ["garage", "Автосервис", "Саут-Харбор", 58, 75, "car", "E07"],
  ["prosecutor", "Прокуратура", "Центр", 51, 38, "folder", "briefed"],
  ["lawyer", "Переговорная адвоката", "Риверсайд", 88, 60, "users", "lawyerMeeting", true],
  ["help", "Центр помощи", "Уэст-Милл", 17, 53, "clinic", "E34"],
  ["program", "Администрация «Линии гавани»", "Уэст-Милл", 22, 55, "folder", "E34"],
  ["contracts", "Отдел городских контрактов", "Уэст-Милл", 26, 56, "archive", "E34"],
  ["press", "Редакция газеты", "Медиа-квартал", 33, 48, "book", "E34"],
  ["bar", "Бар «Синий час»", "Истбанкс", 78, 42, "bar", "public"],
  ["b1", "Кафе", "Центр", 46, 39, "coffee", "public"],
  ["bakery", "Пекарня Марты", "Северо-Запад", 14, 23, "coffee", "public"],
  ["victoria", "В гостях у Виктории", "Норт-Хилл", 37, 22, "home", "victoriaInvite", true],
];

export const places = Object.fromEntries(sites.map(([id, name, district, x, y, icon, access, privateAddress]) => {
  const roadAddress = addressNear(x, y);
  const address = {
    ...roadAddress, building: id,
    street: id === "harbor" ? "Набережная" : roadAddress.street,
    number: id === "harbor" ? 17 : roadAddress.number,
  };
  return [id, { id, name, district, icon, access, privateAddress, address,
    ...(id === "home" ? { entrance: "L01g" } : {}),
    category: id === "home" ? "home" : ["bar", "b1", "bakery"].includes(id) ? "social" : "public",
    hours: { bar: [17, 23], b1: [7, 19], bakery: [7, 15] }[id] }];
}));

export const people = Object.fromEntries([
  ["Алекс Мерсер", "Оперативный детектив"], ["Виктория Рид", "Ведущая по делу"],
  ["Нора Белл", "Архивное дело"], ["Айрис Шоу", "Архивное дело"], ["Лена Брукс", "Первичное дело"],
  ["Вероника Лейн", "Администратор клиники"], ["Софи Грант", "Отдельная проверка"],
  ["Дэниел Кросс", "Руководитель сопровождения"], ["Мэриан Вейл", "Финансовый директор"],
  ["Ноа Коул", "Механик"], ["Оуэн Харт", "Куратор контракта"], ["Марк Эллис", "Капитан"],
  ["Эмма Стоун", "Аналитик"], ["Мира Кент", "Судебный медик"], ["Райан Парк", "Цифровой эксперт"],
  ["Сара Митчелл", "Прокурор"], ["Джей Лоусон", "Патрульный"], ["Аманда Чен", "Связь с семьями"],
  ["Томас Рэй", "Архивист"], ["Кевин Белл", "Брат Норы"], ["Тесс Миллер", "Подруга Айрис"],
  ["Роберт Брукс", "Отец Лены"], ["Рут Лейн", "Сестра Вероники"], ["Лаура Фокс", "Журналист"],
  ["Пол Нэш", "Начальник смены"], ["Элли Грей", "Сотрудница центра"], ["Марта Мерсер", "Мать Алекса"],
  ["Бен Уолш", "Владелец бара"], ["Нина Росс", "Бариста"], ["Джоан Ривз", "Адвокат Вероники"],
  ["Льюис Кларк", "Адвокат"], ["Эрик Форд", "Муниципальный техник"],
].map(([name, role], index) => {
  const id = "P" + String(index + 1).padStart(2, "0");
  return [id, { id, name, role, portrait: "PR_" + id }];
}));

const object = (id, label, action, target) => ({ id, label, action, target });
const door = (id, label) => object("to_" + id.toLowerCase(), label, "door", id);
const prop = (id, label, description) => object(id, label, "inspect", description);
const amenity = (id, label) => object(id, label, "amenity", id);
const exit = object("exit", "На улицу", "exit");
const back = door("L04c", "Коридор");
const car = object("car", "Служебный автомобиль", "car");

function room(id, place, label, objects, options = {}) {
  const { objectSlots = {}, ...roomOptions } = options;
  const doors = objects.filter(o => ["door", "exit"].includes(o.action));
  const props = objects.filter(o => !doors.includes(o));
  return [id, { id, place, label, cameraId: id + ".cam1", background: "BG_" + id,
    actorSlots: [
      { x: 960, y: 390, w: 145, h: 420, z: 50 },
      { x: 1130, y: 380, w: 145, h: 420, z: 51 },
      { x: 1300, y: 370, w: 145, h: 420, z: 52 },
      { x: 1470, y: 360, w: 145, h: 420, z: 53 },
    ],
    objects: [
      ...doors.map((o, index) => ({
        ...o, x: 58 + index % 5 * 365, y: index < 5 ? 85 : 805, w: 273,
        h: index < 5 ? 205 : 165, z: 20, asset: "OBJ_" + id + "_" + o.id, ...objectSlots[o.id],
      })),
      ...props.map((o, index) => ({
        ...o, x: 80 + index % 3 * 278, y: index < 3 ? 430 : 620, w: 256,
        h: 145, z: 30, asset: "OBJ_" + id + "_" + o.id, ...objectSlots[o.id],
      })),
    ], ...roomOptions }];
}

export const rooms = Object.fromEntries([
  room("L01a", "home", "Дом Алекса · прихожая", [
    door("L01g", "Спуститься к подъезду"), door("L01b", "Кухня"), door("L01c", "Спальня"),
    prop("keys", "Ключи и жетон", "Вы заберёте ключи и жетон при выходе."),
  ], { objectSlots: {
    to_l01g: { x: 813, y: 177, w: 333, h: 683, marker: "exit" },
    to_l01b: { x: 405, y: 176, w: 250, h: 675 },
    to_l01c: { x: 1414, y: 176, w: 284, h: 675 },
    keys: { x: 160, y: 691, w: 170, h: 49 },
  } }),
  room("L01b", "home", "Дом Алекса · кухня", [
    door("L01a", "Прихожая"), door("L01d", "Гостиная"),
    amenity("meal", "Позавтракать"), amenity("coffee", "Сварить кофе"),
    prop("photo", "Ящик с фотографией", "Снимок с Викторией лежит лицом вниз. Тогда вы ещё жили вместе."),
  ], { objectSlots: {
    to_l01a: { x: 78, y: 176, w: 230, h: 576 },
    to_l01d: { x: 1576, y: 733, w: 264, h: 180, marker: "sofa" },
    meal: { x: 590, y: 520, w: 243, h: 120 },
    coffee: { x: 1162, y: 405, w: 230, h: 175 },
    photo: { x: 884, y: 670, w: 180, h: 155 },
  } }),
  room("L01c", "home", "Дом Алекса · спальня", [
    door("L01a", "Прихожая"), door("L01f", "Ванная"),
    amenity("sleep", "Спать 8 часов"), amenity("shower", "Принять душ"),
  ], { objectSlots: {
    to_l01a: { x: 1668, y: 158, w: 235, h: 620 },
    to_l01f: { x: 1465, y: 343, w: 142, h: 210, marker: "bath" },
    sleep: { x: 310, y: 518, w: 760, h: 360 },
    shower: { x: 1210, y: 568, w: 160, h: 160 },
  } }),
  room("L01d", "home", "Дом Алекса · гостиная", [
    door("L01b", "Кухня"), door("L01e", "Рабочая зона"),
    amenity("rest", "Передохнуть 30 минут"), object("phone", "Телефон", "view", "phone"),
  ], { objectSlots: {
    to_l01b: { x: 35, y: 365, w: 325, h: 260, marker: "coffee" },
    to_l01e: { x: 1357, y: 344, w: 310, h: 270, marker: "monitor" },
    rest: { x: 435, y: 525, w: 372, h: 260 },
    phone: { x: 1030, y: 728, w: 128, h: 95 },
  } }),
  room("L01e", "home", "Дом Алекса · рабочая зона", [
    door("L01d", "Гостиная"), object("board", "Доска расследования", "view", "board"),
    object("files", "Материалы дела", "view", "evidence"), object("journal", "Журнал", "view", "journal"),
    prop("news", "Новости города", "Комиссия по социальным контрактам собирается 12 ноября."),
    amenity("bill", "Оплатить счёт"),
  ], { objectSlots: {
    to_l01d: { x: 45, y: 333, w: 210, h: 415, marker: "sofa" },
    board: { x: 1325, y: 137, w: 280, h: 260 },
    files: { x: 959, y: 365, w: 304, h: 184 },
    journal: { x: 1235, y: 569, w: 258, h: 145 },
    news: { x: 652, y: 725, w: 206, h: 142 },
    bill: { x: 1607, y: 604, w: 198, h: 138 },
  } }),
  room("L01f", "home", "Дом Алекса · ванная", [
    door("L01c", "Спальня"), amenity("shower", "Принять душ"),
  ], { objectSlots: {
    to_l01c: { x: 0, y: 140, w: 205, h: 701 },
    shower: { x: 1000, y: 254, w: 535, h: 574 },
  } }),
  room("L01g", "home", "Дом Алекса · у подъезда", [
    door("L01a", "Подняться в квартиру"),
    object("car", "Сесть в автомобиль", "car"),
  ], { exterior: true, objectSlots: {
    to_l01a: { x: 1348, y: 329, w: 240, h: 450 },
    car: { x: 100, y: 532, w: 746, h: 300 },
  } }),
  room("L02", "victoria", "Квартира Виктории", [exit, prop("shelf", "Книжный стеллаж", "На полке ещё лежат скобы и инструкция по сборке.")]),
  room("L03", null, "Служебный автомобиль", [
    exit, prop("dashboard", "Приборная панель", "Двигатель выключен. Навигатор доступен на карте."),
    prop("radio", "Радиостанция", "Дежурный канал Брейвенпорта."), prop("glovebox", "Бардачок", "Бланки, перчатки, запасной блокнот."),
    object("navigator", "Навигатор", "view", "map"),
  ], { objectSlots: {
    exit: { x: 110, y: 510, w: 172, h: 130 },
    dashboard: { x: 456, y: 426, w: 302, h: 135 },
    radio: { x: 885, y: 618, w: 283, h: 96 },
    glovebox: { x: 1280, y: 614, w: 300, h: 160 },
    navigator: { x: 875, y: 390, w: 307, h: 125, marker: "map" },
  } }),
  room("L04a", "b0", "Штаб · вестибюль", [exit, door("L04c", "Коридор"), prop("desk", "Стойка дежурного", "Дежурный регистрирует передачу документов.")], { objectSlots: {
    exit: { x: 270, y: 295, w: 285, h: 360 },
    to_l04c: { x: 1610, y: 315, w: 210, h: 300 },
    desk: { x: 805, y: 520, w: 345, h: 170 },
  } }),
  room("L04b", "b0", "Штаб · кабинет Эллиса", [back, prop("desk", "Стол капитана", "На столе сводка смен и запросы ресурсов.")], { objectSlots: {
    to_l04c: { x: 1730, y: 340, w: 145, h: 310 },
    desk: { x: 755, y: 535, w: 295, h: 100 },
  } }),
  room("L04c", "b0", "Штаб · коридор", [
    door("L04a", "Вестибюль"), door("L04b", "Кабинет Эллиса"), door("L05", "Рабочая комната"),
    door("L06", "Архив"), door("L14a", "Комната интервью"), door("L04d", "Гараж"),
    door("L04e", "Комната отдыха"), door("L06b", "Хранилище улик"),
  ], { objectSlots: {
    to_l04a: { x: 350, y: 780, w: 130, h: 100 },
    to_l04b: { x: 700, y: 390, w: 100, h: 205 },
    to_l05: { x: 1255, y: 400, w: 95, h: 145 },
    to_l06: { x: 1515, y: 390, w: 95, h: 185 },
    to_l14a: { x: 1645, y: 380, w: 110, h: 220 },
    to_l04d: { x: 1030, y: 430, w: 95, h: 155 },
    to_l04e: { x: 865, y: 425, w: 90, h: 170 },
    to_l06b: { x: 1390, y: 400, w: 95, h: 170 },
  } }),
  room("L04d", "b0", "Штаб · гараж", [back, exit, car], { objectSlots: {
    to_l04c: { x: 530, y: 420, w: 115, h: 160 },
    exit: { x: 1660, y: 440, w: 190, h: 140 },
    car: { x: 610, y: 590, w: 775, h: 465 },
  } }),
  room("L04e", "b0", "Штаб · комната отдыха", [back, amenity("rest", "Передохнуть 30 минут"), amenity("coffee", "Сделать кофе")], { objectSlots: {
    to_l04c: { x: 1750, y: 330, w: 135, h: 340 },
    rest: { x: 185, y: 640, w: 280, h: 150 },
    coffee: { x: 550, y: 430, w: 150, h: 110 },
  } }),
  room("L05", "b0", "Штаб · рабочая комната", [back,
    prop("desk", "Стол группы", "На столе три папки с разными категориями дела."),
    object("board", "Доска расследования", "view", "board"),
  ], { objectSlots: {
    to_l04c: { x: 1695, y: 340, w: 160, h: 310 },
    desk: { x: 800, y: 605, w: 300, h: 105 },
    board: { x: 1130, y: 270, w: 320, h: 150 },
  } }),
  room("L06", "b0", "Штаб · архив", [back, prop("terminal", "Терминал выдачи", "Архив хранит оригиналы и зарегистрированные дополнения отдельно.")], { objectSlots: {
    to_l04c: { x: 1430, y: 350, w: 180, h: 240 },
    terminal: { x: 1640, y: 525, w: 170, h: 130 },
  } }),
  room("L06b", "b0", "Штаб · хранилище улик", [back, prop("cabinet", "Шкаф материалов", "Вскрытие материалов требует записи о передаче.")], { objectSlots: {
    to_l04c: { x: 1350, y: 755, w: 135, h: 105 },
    cabinet: { x: 1420, y: 365, w: 235, h: 240 },
  } }),
  room("L07", "harbor", "Саут-Харбор · место обнаружения Лены", [
    exit, prop("plan", "Общий план", "Мокрый бетон, ограда и служебное освещение."),
    object("screen", "Закрытая зона", "inspect", "Осмотр ведёт судебный медик. Наблюдения фиксируются в протоколе."),
    object("bag", "Опечатанная сумка", "scene", "S05"),
  ], { exterior: true, sensitive: true }),
  room("L08a", "b6", "Бюро экспертиз · медицинский зал", [
    exit, door("L08b", "Цифровая лаборатория"), prop("report", "Медицинский стол", "Предварительные и окончательные заключения выдаются отдельно."),
  ], { sensitive: true }),
  room("L08b", "b6", "Бюро экспертиз · цифровая лаборатория", [
    door("L08a", "Медицинский зал"), prop("terminal", "Терминал экспертиз", "Здесь регистрируют происхождение файлов и принятые отчёты."),
  ]),
  room("L09", "kevin", "Квартира Кевина · гостиная", [exit, prop("cat", "Кошка Мисо", "Мисо устроилась на клетчатом пледе. Кевин забрал её после смерти Норы.")]),
  room("L10", "tess", "Салон Тесс · приватная зона", [exit, prop("sketchbook", "Эскизы Айрис", "У Айрис были эскизы причёсок и расчёт, сколько нужно накопить на собственное кресло.")]),
  room("L11", "lena", "Квартира Лены", [exit, prop("mug", "Кружка Лены", "Стёртая надпись на кружке. Рядом засыхает розмарин."), prop("plant", "Растение у окна", "На горшке записка с днями полива.")]),
  room("L11b", "robert", "Квартира Роберта · кухня", [exit, prop("kettle", "Чайник", "На календаре автобусных смен воскресенья отмечены карандашом.")]),
  room("L12a", "garage", "Автосервис · приёмка", [exit, prop("worklog", "Рабочий журнал", "Подлинность сменной записи нужно подтвердить отдельно.")]),
  room("L13", "prosecutor", "Прокуратура · кабинет Сары", [exit, prop("folders", "Папки запросов", "Для каждого запроса нужны предмет, источник и основание.")]),
  room("L14a", "b0", "Штаб · комната интервью", [back, door("L14b", "Комната наблюдения"), prop("recorder", "Регистратор записи", "Запись начинается после оформления беседы.")], { objectSlots: {
    to_l04c: { x: 1640, y: 350, w: 175, h: 350 },
    to_l14b: { x: 220, y: 320, w: 290, h: 220 },
    recorder: { x: 945, y: 610, w: 160, h: 85 },
  } }),
  room("L14b", "b0", "Штаб · комната наблюдения", [door("L14a", "Комната интервью"), prop("headphones", "Экран записи", "Воспроизведение доступно для зарегистрированного интервью.")], { objectSlots: {
    to_l14a: { x: 460, y: 320, w: 150, h: 300 },
    headphones: { x: 815, y: 520, w: 300, h: 105 },
  } }),
  room("L15a", "lawyer", "Нейтральная переговорная", [exit, prop("water", "Вода и стаканы", "О встрече договорились через защитника.")]),
  room("L16", "help", "Центр помощи · приёмная", [exit, door("L16b", "Служебная зона"), prop("drawings", "Детские рисунки", "Между объявлениями висят рисунки клиентов центра.")]),
  room("L16b", "help", "Центр помощи · служебная зона", [door("L16", "Приёмная"), prop("desk", "Стол диспетчера", "Папки с данными клиентов закрыты.")], { access: "helpConsent" }),
  room("L17", "program", "«Линия гавани» · коридор", [exit, door("L17a", "Кабинет Кросса"), door("L17b", "Кабинет Вейл")]),
  room("L17a", "program", "«Линия гавани» · кабинет Кросса", [door("L17", "Коридор"), prop("water", "Графин", "Кросс предложил воду прежде, чем спросил, что можно обсуждать.")]),
  room("L17b", "program", "«Линия гавани» · кабинет Вейл", [door("L17", "Коридор"), prop("files", "Папки отчётности", "Доступ ограничен предметом согласованного запроса.")], { access: "docAccess" }),
  room("L18", "contracts", "Отдел городских контрактов", [exit, door("L18b", "Зал комиссии"), prop("clock", "Часы в коридоре", "Секретарь ставит отметку о времени приёма.")]),
  room("L18b", "contracts", "Отдел контрактов · зал комиссии", [door("L18", "Кабинет Харта"), prop("minutes", "Открытые материалы", "Комиссия утверждает публичный протокол с четвёртого дня.")]),
  room("L19", "press", "Редакция газеты", [exit, prop("news", "Подшивка", "Вырезки о расходах города и доступности жилья.")]),
  room("L20", "bar", "Бар «Синий час»", [exit, amenity("rest", "Передохнуть 30 минут"), amenity("supper", "Заказать еду")], { objectSlots: {
    exit: { x: 1088, y: 260, w: 166, h: 336 },
    rest: { x: 325, y: 563, w: 280, h: 185 },
    supper: { x: 1450, y: 440, w: 260, h: 180, marker: "coffee" },
  } }),
  room("L21", "b1", "Кафе", [exit, amenity("cafe", "Заказать кофе"), amenity("rest", "Передохнуть 30 минут")]),
  room("L22", "bakery", "Пекарня Марты", [exit, amenity("supper", "Позавтракать"), prop("bread", "Хлеб", "Марта убирает буханку с витрины, как только замечает Алекса.")]),
]);

for (const place of Object.values(places)) {
  place.rooms = Object.values(rooms).filter(r => r.place === place.id).map(r => r.id);
}

export const schedules = {
  P02: [480, 1080, "work"], P08: [540, 1020, "work"], P09: [540, 1020, "work"],
  P11: [540, 1020, "work"], P12: [480, 1020, "work"], P13: [510, 990, "school"],
  P14: [540, 1020, "work"], P15: [540, 1020, "work"], P16: [540, 1020, "work"],
  P17: [480, 960, "work"], P18: [540, 1020, "work"], P19: [600, 1080, "work"],
  P10: [480, 1080, "service"], P21: [540, 1080, "service"], P24: [600, 1080, "work"], P25: [480, 1080, "service"],
  P26: [540, 1020, "work"], P27: [420, 900], P28: [1020, 1380], P29: [420, 1140],
};

export const venueLabel = place => place.privateAddress ? "По записи · адрес в путевом листе" :
  place.address.street + ", " + place.address.number;
