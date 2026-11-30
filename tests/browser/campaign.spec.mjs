import { test, expect } from "@playwright/test";

const at = (page, action, id) => page.locator(`[data-action="${action}"][data-id="${id}"]`);
const main = page => page.locator("main");
const dock = page => page.locator("#room-strip");
const object = (page, id) => main(page).locator(`.scene [data-action="object"][data-id="${id}"] .hotspot`).click();
const options = page => button(page, "Действия в локации").click();
const settings = page => button(page, "Настройки").click();
const button = (page, name) => page.getByRole("button", { name, exact: true });
const heading = (page, name) => main(page).getByRole("heading", { name, exact: true });
const nav = (page, name) => page.locator("#nav").getByRole("button", { name, exact: true }).click();

async function scene(page, id, choice = 0) {
  await options(page);
  await page.locator("#modal").locator(`button[data-id="${id}"][data-action^="dialogue"]`).click();
  await page.locator("#modal").locator(`button[data-id="${id}:${choice}"]`).click();
  await button(page, "Продолжить").click();
}

async function fromCar(page, id) {
  await nav(page, "Карта города");
  await main(page).locator(`.results [data-id="${id}"]`).click();
  await button(page, "Поехать").click();
  await dock(page).getByRole("button", { name: "Выйти из машины" }).click();
  await main(page).getByRole("button", { name: "Войти", exact: true }).click();
}

test("prologue, city route, physical scene, interview and medical save", async ({ page }) => {
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  await page.goto("/");
  await expect(heading(page, "Дом Алекса · прихожая")).toBeVisible();
  await expect(page.locator("#clock")).toHaveAttribute("aria-label", "День 1, 07:20");
  await nav(page, "Карта города");
  await expect(main(page).getByText("Муниципальная территория", { exact: true })).toHaveCount(0);
  await button(page, "Виктория Рид · Ответить").click();
  const handset = page.locator("#handset");
  await handset.getByRole("button", { name: "Ответить", exact: true }).click();
  await expect(handset.locator(".is-speaking")).toContainText("Виктория Рид");
  await expect(handset.getByText("Привет. Ты уже встал?")).toBeVisible();
  await expect(handset.getByText("Алекс Мерсер")).toBeVisible();
  await expect(page.locator("#modal")).not.toBeVisible();
  await handset.getByRole("button", { name: "Далее" }).click();
  await expect(handset.locator(".is-speaking")).toContainText("Алекс Мерсер");
  await handset.getByRole("button", { name: "Далее" }).click();
  await handset.getByRole("button", { name: "Что случилось?" }).click();
  await expect(handset.locator(".phone-spoken")).toContainText("Что случилось?");
  await handset.getByRole("button", { name: "Далее" }).click();
  await expect(handset.getByText("Три дела, возможно связанных. Подробности в штабе.")).toBeVisible();
  await handset.getByRole("button", { name: "Завершить звонок" }).click();
  await expect(handset.getByText("Входящий · принят")).toBeVisible();
  await page.locator("#handset").getByRole("button", { name: "Убрать телефон" }).click();
  await nav(page, "Квартира");
  await dock(page).getByRole("button", { name: "Выход", exact: true }).click();
  await expect(heading(page, "Дом Алекса · у подъезда")).toBeVisible();
  await object(page, "car");
  await fromCar(page, "b0");
  await expect(heading(page, "Штаб · вестибюль")).toBeVisible();
  await object(page, "to_l04c");
  await object(page, "to_l05");
  // The existing prologue exercises the real scripted briefing.
  const briefing = page.locator('.campaign-scene');
  for (const person of ["P12", "P02"]) {
    const actor = briefing.locator('[data-person="' + person + '"].has-actor image');
    await expect(actor).toHaveCount(1);
    const href = await actor.getAttribute("href");
    expect(await page.evaluate(async src => { const img = new Image(); img.src = src; await img.decode(); return [img.naturalWidth, img.naturalHeight]; }, href)).toEqual([420,840]);
  }
  await page.screenshot({ path: "test-results/hq-briefing-actors.png", animations: "disabled" });
  await scene(page, "S02");
  await object(page, "to_l04c");
  await object(page, "to_l04d");
  await object(page, "car");
  await fromCar(page, "harbor");
  await scene(page, "S03", 2);
  await object(page, "bag");
  await at(page, "choose", "S05:0").click();
  await button(page, "Продолжить").click();
  await dock(page).getByRole("button", { name: "Выход", exact: true }).click();
  await main(page).getByRole("button", { name: "Сесть в автомобиль" }).click();
  await fromCar(page, "b6");
  await scene(page, "S06");
  await settings(page);
  await button(page, "Сохранить").click();
  await page.reload();
  await settings(page);
  await button(page, "Загрузить").click();
  await button(page, "Экспертизы").click();
  await expect(main(page).getByText("Окончательное заключение по Лене")).toBeVisible();
  await button(page, "Ждать").click();
  await button(page, "8 часов").click();
  await expect(main(page).locator(".job-row").filter({ hasText: "Окончательное заключение по Лене" }).getByText("Результат зарегистрирован")).toBeVisible();
  await button(page, "Улики").click();
  await at(page, "evidence", "E03").click();
  await expect(page.locator("#modal").getByText("Окончательное заключение зарегистрировано.")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.locator("#modal")).not.toBeVisible();
  expect(errors).toEqual([]);
});

test("responsive map, route controls and dialog keyboard access", async ({ page }) => {
  await page.goto("/");
  for (const [width, height] of [[1920, 1080], [1536, 864], [1280, 800], [800, 600], [390, 844]]) {
    await page.setViewportSize({ width, height });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  }
  await nav(page, "Карта города");
  await page.getByRole("textbox", { name: "Поиск адреса" }).fill("Бюро");
  await button(page, "Найти").click();
  await expect(page.locator(".destination").getByRole("heading", { name: "Бюро экспертиз" })).toBeVisible();
  await expect(page.locator(".route-line")).toBeVisible();
  await button(page, "Скрыть маршрут").click();
  await expect(page.locator(".route-line")).toHaveCount(0);
  const before = await page.locator(".map").getAttribute("viewBox");
  await button(page, "Приблизить").click();
  await expect(page.locator(".map")).not.toHaveAttribute("viewBox", before);
  await button(page, "Виктория Рид · Ответить").focus();
  await page.keyboard.press("Enter");
  await expect(page.locator("#handset")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.locator("#handset")).not.toBeVisible();
});

test("phone preserves the current map and stores read messages and calls", async ({ page }) => {
  const handset = page.locator("#handset");
  await page.goto("/");
  await nav(page, "Карта города");
  await page.getByRole("textbox", { name: "Поиск адреса" }).fill("Бюро");
  await button(page, "Найти").click();
  await button(page, "Приблизить").click();
  const mapWindow = await page.locator(".map").getAttribute("viewBox");
  const phone = button(page, "Телефон");
  await expect(phone).toHaveAttribute("data-unread", "3");
  await phone.click();
  await handset.getByRole("button", { name: /^Сообщения/ }).click();
  await handset.locator('[data-action="phone-thread"][data-id="P27"]').click();
  await expect(handset.getByText("Заедь как-нибудь. Хлеб остынет.")).toBeVisible();
  await handset.getByRole("button", { name: "Позвонить" }).click();
  await expect(handset.getByText("На линии")).toBeVisible();
  await expect(handset.locator(".phone-bubble")).toHaveCount(0);
  await handset.getByRole("button", { name: "Далее" }).click();
  await expect(handset.locator(".is-speaking")).toContainText("Марта Мерсер");
  await handset.getByRole("button", { name: "Завершить звонок" }).click();
  await expect(handset.locator(".phone-bubble")).toHaveCount(1);
  await handset.getByRole("button", { name: "Домой на телефоне" }).click();
  await handset.getByRole("button", { name: "Вызовы" }).click();
  await expect(handset.getByText("Исходящий · ответил")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(handset).not.toBeVisible();
  await expect(page.locator(".map")).toHaveAttribute("viewBox", mapWindow);
  await expect(page.locator(".destination").getByRole("heading", { name: "Бюро экспертиз" })).toBeVisible();
  await settings(page);
  await button(page, "Сохранить").click();
  await page.reload();
  await settings(page);
  await button(page, "Загрузить").click();
  await phone.click();
  await handset.getByRole("button", { name: "Вызовы" }).click();
  await expect(handset.getByText("Марта Мерсер")).toBeVisible();
  await page.setViewportSize({ width: 390, height: 640 });
  const box = await handset.boundingBox();
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.y).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(390);
  expect(box.y + box.height).toBeLessThanOrEqual(640);
});

test("map scales from its viewport and supports pointer and keyboard movement", async ({ page }) => {
  await page.setViewportSize({ width: 1536, height: 864 });
  await page.goto("/");
  await nav(page, "Карта города");
  const map = page.locator(".map");
  const viewport = await map.boundingBox();
  const initial = (await map.getAttribute("viewBox")).split(" ").map(Number);
  expect(initial[2] / initial[3]).toBeCloseTo(viewport.width / viewport.height, 3);
  await button(page, "Приблизить").click();
  const zoomed = await map.getAttribute("viewBox");
  await map.focus();
  await page.keyboard.press("ArrowRight");
  await expect(map).not.toHaveAttribute("viewBox", zoomed);
  const shifted = await map.getAttribute("viewBox");
  await page.mouse.move(viewport.x + viewport.width * .5, viewport.y + viewport.height * .47);
  await page.mouse.down();
  await page.mouse.move(viewport.x + viewport.width * .32, viewport.y + viewport.height * .35, { steps: 5 });
  await page.mouse.up();
  await expect(map).not.toHaveAttribute("viewBox", shifted);
  await expect(page.locator("#map-scale")).toContainText("км");
});

test("interface art hooks render published layers and retain controls on a missing image", async ({ page }) => {
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32"><rect width="32" height="32" fill="none"/></svg>';
  const fixture = (path, width, height) => ({ path: "assets/campaign/" + path, width, height });
  await page.route("**/assets/campaign/packs.json", route => route.fulfill({ json: { packs: ["interface-test.json"] } }));
  await page.route("**/assets/campaign/interface-test.json", route => route.fulfill({ json: { assets: {
    BG_MAP_city: fixture("map/city.webp", 1800, 1100),
    UI_handset_frame: fixture("interface/handset/frame.webp", 880, 1600),
    UI_handset_app_calls: fixture("interface/handset/calls.webp", 192, 192),
    BG_menu_case: fixture("interface/menus/case.webp", 1600, 440),
  } } }));
  await page.route("**/assets/campaign/**/*.webp", route => route.request().url().endsWith("calls.webp") ?
    route.fulfill({ status: 404 }) : route.fulfill({ contentType: "image/svg+xml", body: svg }));
  await page.goto("/");
  await nav(page, "Карта города");
  await expect(page.locator(".atlas-base image")).toHaveAttribute("href", "assets/campaign/map/city.webp");
  await button(page, "Телефон").click();
  await expect(page.locator(".handset-frame")).toBeVisible();
  await page.locator("#handset").getByRole("button", { name: "Вызовы" }).click();
  await expect(page.locator("#handset").getByText("Журнал вызовов пуст.")).toBeVisible();
  await page.keyboard.press("Escape");
  await nav(page, "Дело");
  await expect(page.locator(".menu-art img")).toHaveAttribute("src", "assets/campaign/interface/menus/case.webp");
});

test("ending the introductory call early leaves it available without advancing the story", async ({ page }) => {
  await page.goto("/");
  const handset = page.locator("#handset");
  await button(page, "Виктория Рид · Ответить").click();
  await handset.getByRole("button", { name: "Ответить", exact: true }).click();
  await expect(handset.getByText("На линии")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(handset.getByText("Входящий вызов")).toBeVisible();
  await expect(page.locator("#clock")).toContainText("07:20");
  await handset.getByRole("button", { name: "Вызовы", exact: true }).click();
  await expect(handset.getByText("Журнал вызовов пуст.")).toBeVisible();
  await handset.getByRole("button", { name: "Домой на телефоне" }).click();
  await handset.getByRole("button", { name: /Входящий вызов/ }).click();
  await expect(handset.getByRole("button", { name: "Ответить", exact: true })).toBeVisible();
});


test("illustrated foyer: published art, calibrated interaction and capture", async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.goto("/");
  await expect(heading(page, "Дом Алекса · прихожая")).toBeVisible();
  const camera = page.locator(".campaign-scene");
  await expect(camera).toHaveClass(/scene-art-ready/);
  await expect(camera.locator('image[href$="/l01a/bg_night.webp"]')).toHaveCount(1);
  await expect(camera.locator('image[href$="/l01a/props/keys.webp"]')).toHaveCount(1);
  for (const href of await camera.locator("image").evaluateAll(images => images.map(i => i.getAttribute("href")))) {
    const size = await page.evaluate(async src => { const img = new Image(); img.src = src; await img.decode(); return [img.naturalWidth, img.naturalHeight]; }, href);
    expect(size[0]).toBeGreaterThan(0);
  }
  await page.screenshot({ path: testInfo.outputPath("foyer-1920x1080.png"), animations: "disabled" });
  await camera.locator('[data-id="keys"]').click();
  await expect(page.locator("#notice")).toContainText("ключи и жетон");
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.screenshot({ path: testInfo.outputPath("foyer-1280x800.png"), animations: "disabled" });
  await camera.locator('[data-id="to_l01b"]').click();
  await expect(heading(page, "Дом Алекса · кухня")).toBeVisible();
});

test("apartment cards move the player and keep the call and save connected to the room", async ({ page }) => {
  await page.goto("/");
  await expect(dock(page).getByRole("button", { name: "Прихожая" })).toHaveAttribute("aria-current", "location");
  await dock(page).getByRole("button", { name: "Гостиная" }).click();
  await expect(heading(page, "Дом Алекса · гостиная")).toBeVisible();
  await expect(main(page).locator('.scene-art-ready image[href$="/l01d/bg_night.webp"]')).toHaveCount(1);
  await expect(main(page).locator('[data-id="phone"]')).toBeVisible();
  await object(page, "phone");
  await expect(page.locator("#handset")).toBeVisible();
  await page.keyboard.press("Escape");
  await dock(page).getByRole("button", { name: "Ванная" }).click();
  await expect(heading(page, "Дом Алекса · ванная")).toBeVisible();
  await expect(main(page).locator('.scene-art-ready image[href$="/l01f/bg_night.webp"]')).toHaveCount(1);
  await object(page, "shower");
  await expect(page.locator("#notice")).toContainText("Душ помог");
  await settings(page);
  await button(page, "Сохранить").click();
  await page.reload();
  await settings(page);
  await button(page, "Загрузить").click();
  await expect(heading(page, "Дом Алекса · ванная")).toBeVisible();
  await dock(page).getByRole("button", { name: "Выход" }).click();
  await expect(heading(page, "Дом Алекса · у подъезда")).toBeVisible();
  await expect(main(page).locator('image[href$="/l01g/bg_night.webp"]')).toHaveCount(1);
  await expect(dock(page).getByRole("button", { name: "Выход" })).toHaveAttribute("aria-current", "location");
  await object(page, "car");
  await dock(page).getByRole("button", { name: "Выйти из машины" }).click();
  await expect(heading(page, "Дом Алекса · у подъезда")).toBeVisible();
  await object(page, "to_l01a");
  await expect(heading(page, "Дом Алекса · прихожая")).toBeVisible();
});


test("bar: map preview, evening travel, illustrated room and amenities", async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.goto("/");
  await button(page, "Ждать").click();
  await button(page, "8 часов").click();
  for (let i = 0; i < 2; i++) {
    await button(page, "Ждать").click();
    await button(page, "60 мин").click();
  }
  await dock(page).getByRole("button", { name: "Выход", exact: true }).click();
  await object(page, "car");
  await nav(page, "Карта города");
  await main(page).locator('.results [data-id="bar"]').click();
  await expect(page.locator(".destination .place-preview-image")).toHaveAttribute("src", /l20\/preview\.webp$/);
  await page.screenshot({ path: testInfo.outputPath("bar-map.png"), animations: "disabled" });
  await button(page, "Поехать").click();
  await dock(page).getByRole("button", { name: "Выйти из машины" }).click();
  await main(page).getByRole("button", { name: "Войти", exact: true }).click();
  await expect(heading(page, "Бар «Синий час»")).toBeVisible();
  const camera = page.locator(".campaign-scene");
  await expect(camera).toHaveClass(/scene-art-ready/);
  const href = await camera.locator('image[href$="/l20/bg_night.webp"]').getAttribute("href");
  expect(await page.evaluate(async src => { const img = new Image(); img.src = src; await img.decode(); return [img.naturalWidth, img.naturalHeight]; }, href)).toEqual([1920, 1080]);
  await page.screenshot({ path: testInfo.outputPath("bar-room-1920x1080.png"), animations: "disabled" });
  await object(page, "rest");
  await expect(page.locator("#notice")).toContainText("Короткий отдых");
  await object(page, "supper");
  await expect(page.locator("#notice")).toContainText("Вы поели");
  await object(page, "exit");
  await expect(main(page).getByRole("button", { name: "Войти", exact: true })).toBeVisible();
});


test("car cabin: enter from home, decode art, use navigator and return", async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.goto("/");
  await dock(page).getByRole("button", { name: "Выход", exact: true }).click();
  await object(page, "car");
  const camera = page.locator('.location-stage[data-room="L03"] .campaign-scene');
  await expect(camera).toHaveClass(/scene-art-ready/);
  const href = await camera.locator('image[href$="/l03/bg_night.webp"]').getAttribute("href");
  expect(await page.evaluate(async src => { const img = new Image(); img.src = src; await img.decode(); return [img.naturalWidth, img.naturalHeight]; }, href)).toEqual([1920,1080]);
  for (const angle of ["front_3q","rear_3q","side","front","rear"]) {
    expect(await page.evaluate(async a => { const img = new Image(); img.src = "assets/campaign/vehicles/alex/" + a + ".webp"; await img.decode(); return [img.naturalWidth,img.naturalHeight]; }, angle)).toEqual([1280,768]);
  }
  await page.screenshot({ path: testInfo.outputPath("car-cabin-1920x1080.png"), animations: "disabled" });
  await object(page, "dashboard");
  await expect(page.locator("#notice")).toContainText("Двигатель выключен");
  await object(page, "radio");
  await expect(page.locator("#notice")).toContainText("Дежурный канал");
  await object(page, "glovebox");
  await expect(page.locator("#notice")).toContainText("Бланки");
  await object(page, "navigator");
  await expect(page.locator(".map")).toBeVisible();
  await dock(page).getByRole("button", { name: "К локации", exact: true }).click();
  await expect(camera).toBeVisible();
  await dock(page).getByRole("button", { name: "Выйти из машины", exact: true }).click();
  await expect(heading(page, "Дом Алекса · у подъезда")).toBeVisible();
});


test("HQ art: every room, calibrated doors, parked car and map", async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.goto("/");
  await dock(page).getByRole("button", { name: "Выход", exact: true }).click();
  await object(page, "car");
  await nav(page, "Карта города");
  await main(page).locator('.results [data-id="b0"]').click();
  await expect(page.locator(".destination .place-preview-image")).toHaveAttribute("src", /l04a\/preview\.webp$/);
  await button(page, "Поехать").click();
  await dock(page).getByRole("button", { name: "Выйти из машины" }).click();
  await main(page).getByRole("button", { name: "Войти", exact: true }).click();
  await expect(heading(page, "Штаб · вестибюль")).toBeVisible();
  await object(page, "to_l04c");
  await object(page, "to_l05");
  for (const id of ["L04a","L04b","L04c","L04d","L04e","L05","L06","L06b","L14a","L14b"]) {
    await dock(page).locator('[data-action="walk"][data-id="' + id + '"]').click();
    const camera = page.locator('.location-stage[data-room="' + id + '"] .scene-art-ready');
    const href = await camera.locator('image[href$="/' + id.toLowerCase() + '/bg_night.webp"]').getAttribute("href");
    expect(await page.evaluate(async src => { const img = new Image(); img.src = src; await img.decode(); return [img.naturalWidth,img.naturalHeight]; }, href)).toEqual([1920,1080]);
    if (id === "L04d") await expect(camera.locator('image[href$="/vehicles/alex/front_3q.webp"]')).toHaveCount(1);
    await page.screenshot({ path: testInfo.outputPath("hq-" + id + ".png"), animations: "disabled" });
  }
  await dock(page).locator('[data-action="walk"][data-id="L04e"]').click();
  await object(page, "rest");
  await expect(page.locator("#notice")).toContainText("Короткий отдых");
  await dock(page).locator('[data-action="walk"][data-id="L04d"]').click();
  await object(page, "car");
  await expect(page.locator('.location-stage[data-room="L03"]')).toBeVisible();
});
