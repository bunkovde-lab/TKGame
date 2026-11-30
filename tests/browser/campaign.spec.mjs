import { test, expect } from "@playwright/test";

const at = (page, action, id) => page.locator(`[data-action="${action}"][data-id="${id}"]`);
const main = page => page.locator("main");
const object = (page, id) => main(page).locator(`aside button[data-action="object"][data-id="${id}"]`).click();
const button = (page, name) => page.getByRole("button", { name, exact: true });
const heading = (page, name) => main(page).getByRole("heading", { name, exact: true });
const nav = (page, name) => page.locator("#nav").getByRole("button", { name, exact: true }).click();

async function scene(page, id, choice = 0) {
  await main(page).locator(`aside button[data-id="${id}"][data-action^="dialogue"]`).click();
  await page.locator("dialog").locator(`button[data-id="${id}:${choice}"]`).click();
  await button(page, "Продолжить").click();
}

async function fromCar(page, id) {
  await nav(page, "Карта города");
  await main(page).locator(`.results [data-id="${id}"]`).click();
  await button(page, "Поехать").click();
  await object(page, "exit");
  await button(page, "Войти").click();
}

test("prologue, city route, physical scene, interview and medical save", async ({ page }) => {
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  await page.goto("/");
  await expect(page.locator(".map")).toBeVisible();
  await expect(page.getByText("День 1", { exact: false }).first()).toBeVisible();
  await expect(main(page).getByText("Муниципальная территория", { exact: true })).toHaveCount(0);
  await button(page, "Виктория Рид · Ответить").click();
  await at(page, "choose", "S01:0").click();
  await button(page, "Продолжить").click();
  await nav(page, "Локация");
  await object(page, "to_l01a");
  await object(page, "exit");
  await button(page, "Сесть в автомобиль").click();
  await fromCar(page, "b0");
  await expect(heading(page, "Штаб · вестибюль")).toBeVisible();
  await object(page, "to_l04c");
  await object(page, "to_l05");
  await scene(page, "S02");
  await object(page, "to_l04c");
  await object(page, "to_l04d");
  await object(page, "car");
  await fromCar(page, "harbor");
  await scene(page, "S03", 2);
  await object(page, "bag");
  await at(page, "choose", "S05:0").click();
  await button(page, "Продолжить").click();
  await object(page, "exit");
  await button(page, "Сесть в автомобиль").click();
  await fromCar(page, "b6");
  await scene(page, "S06");
  await button(page, "Сохранить").click();
  await page.reload();
  await button(page, "Загрузить").click();
  await button(page, "Экспертизы").click();
  await expect(main(page).getByText("Окончательное заключение по Лене")).toBeVisible();
  await button(page, "Ждать").click();
  await button(page, "8 часов").click();
  await expect(main(page).locator(".job-row").filter({ hasText: "Окончательное заключение по Лене" }).getByText("Результат зарегистрирован")).toBeVisible();
  await button(page, "Улики").click();
  await at(page, "evidence", "E03").click();
  await expect(page.locator("dialog").getByText("Окончательное заключение зарегистрировано.")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.locator("dialog")).not.toBeVisible();
  expect(errors).toEqual([]);
});

test("responsive map, route controls and dialog keyboard access", async ({ page }) => {
  await page.goto("/");
  for (const [width, height] of [[1920, 1080], [1536, 864], [1280, 800], [800, 600], [390, 844]]) {
    await page.setViewportSize({ width, height });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  }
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
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).not.toBeVisible();
});
