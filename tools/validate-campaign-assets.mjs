import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { validAsset } from "../site/campaign-assets.mjs";
import { actorAssignments, evidence, scenes } from "../site/campaign-data.mjs";
import { people, places, rooms } from "../site/campaign-world.mjs";
import { catalog } from "./campaign-art.mjs";

const path = new URL("../site/assets/campaign/", import.meta.url);
const decodeSize = buffer => {
  if (buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) {
    const color = buffer[25];
    return [buffer.readUInt32BE(16), buffer.readUInt32BE(20), [4, 6].includes(color) || buffer.includes("tRNS")];
  }
  if (buffer.toString("ascii", 0, 4) !== "RIFF" || buffer.toString("ascii", 8, 12) !== "WEBP") return [];
  const chunk = buffer.toString("ascii", 12, 16);
  if (chunk === "VP8X") return [1 + buffer.readUIntLE(24, 3), 1 + buffer.readUIntLE(27, 3), Boolean(buffer[20] & 16)];
  if (chunk === "VP8L") {
    const bits = buffer.readUInt32LE(21);
    return [1 + (bits & 16383), 1 + ((bits >>> 14) & 16383), Boolean(bits & 0x10000000)];
  }
  if (chunk === "VP8 ") return [buffer.readUInt16LE(26) & 16383, buffer.readUInt16LE(28) & 16383, false];
  return [];
};

const published = JSON.parse(await readFile(new URL("packs.json", path)));
assert(Array.isArray(published.packs), "Нужен массив packs");
const keys = new Set();
for (const pack of published.packs) {
  assert.match(pack, /^[a-z0-9_-]+\.json$/);
  const { assets } = JSON.parse(await readFile(new URL(pack, path)));
  assert(assets && typeof assets === "object" && !Array.isArray(assets), pack);
  for (const [id, actual] of Object.entries(assets)) {
    assert(validAsset(id, actual), "Некорректная запись " + id);
    assert(!keys.has(id), "Повтор ассета " + id);
    keys.add(id);
    const spec = catalog[id];
    assert(spec && spec.path === actual.path, "Неверный путь или ключ " + id);
    const buffer = await readFile(new URL(actual.path, new URL("../site/", import.meta.url)));
    if (id.startsWith("AUD_")) {
      assert.equal(buffer.toString("ascii", 0, 4), "OggS", id);
      continue;
    }
    const [width, height, alpha] = decodeSize(buffer);
    assert.equal(width, spec.width, id);
    assert.equal(height, spec.height, id);
    assert.equal(actual.width, width, id);
    assert.equal(actual.height, height, id);
    if (/^(ACT|OBJ|UI|FX)_/.test(id)) assert(alpha, "Нужен альфа-канал " + id);
  }
}
const known = JSON.parse(await readFile(new URL("../docs/CAMPAIGN_ASSET_CATALOG.json", import.meta.url)));
assert.deepEqual(known.assets, catalog, "Пересоберите каталог node tools/campaign-art.mjs --write");
for (const [id, room] of Object.entries(rooms)) {
  assert((actorAssignments[id]?.length || 0) <= room.actorSlots.length, id + " · нет слота актёра");
  if (room.place) assert(places[room.place].rooms.includes(id), id);
  for (const item of room.objects) {
    if (item.action === "door") assert.equal(rooms[item.target]?.place, room.place, item.id);
    if (item.action === "scene") assert(scenes[item.target], item.id);
  }
  for (const item of [...room.objects, ...room.actorSlots]) {
    assert(item.x >= 0 && item.y >= 0 && item.w > 0 && item.h > 0 && item.x + item.w <= 1920 && item.y + item.h <= 1080,
      room.id + " · объект вне камеры");
  }
}
for (const scene of Object.values(scenes)) {
  assert([scene.where].flat().every(id => rooms[id]), scene.id);
  assert(scene.cast.every(id => people[id]), scene.id);
}
assert.equal(Object.keys(evidence).length, 38);
console.log("Campaign asset contracts validated:", Object.keys(rooms).length, "cameras;", Object.keys(catalog).length, "slots;", keys.size, "published files");
