import { phase } from "./campaign-engine.mjs";
import { actorAssignments } from "./campaign-data.mjs";
import { people } from "./campaign-world.mjs";
import { asset, escape, svgImage } from "./campaign-assets.mjs";

export function sceneArt(room, cast, state) {
  const variant = room.sensitive && state.settings.gentle ? "_gentle" : "_" + phase(state);
  const bg = asset(room.background + variant) ? room.background + variant :
    room.sensitive && state.settings.gentle ? null : room.background + "_day";
  const layers = room.objects.map(object => {
    const { id, label, x, y, w, h, z } = object;
    return { z, html: `<g data-action="object" data-id="${id}" role="button" tabindex="0" aria-label="${escape(label)}">
      <rect class="hotspot" x="${x}" y="${y}" width="${w}" height="${h}" rx="8"/>
      ${svgImage(object.asset, x, y, w, h)}
      <text x="${x + w / 2}" y="${y + h / 2 + 6}" text-anchor="middle">${escape(label)}</text></g>` };
  });
  cast.forEach(({ person, scene }) => {
    const slot = room.actorSlots[actorAssignments[room.id]?.indexOf(person)];
    if (!slot) return;
    const key = "ACT_" + person + "_" + room.id + "_neutral";
    const name = people[person].name;
    layers.push({ z: slot.z, html: `<g data-action="dialogue" data-id="${scene}" role="button" tabindex="0" aria-label="${escape(name)}">
      <rect class="actor-slot" x="${slot.x}" y="${slot.y}" width="${slot.w}" height="${slot.h}" rx="16"/>
      ${svgImage(key, slot.x, slot.y, slot.w, slot.h)}
      <text x="${slot.x + slot.w / 2}" y="${slot.y + slot.h + 32}" text-anchor="middle">${escape(name)}</text></g>` });
  });
  return `<svg class="scene campaign-scene" viewBox="0 0 1920 1080" preserveAspectRatio="xMidYMid meet" aria-label="${escape(room.label)}">
    <rect width="1920" height="1080" fill="#262b2c"/>
    <path d="M0 0H1920L1600 240H320ZM0 1080L320 740H1600L1920 1080Z" fill="#383633"/>
    <path d="M320 240H1600V740H320Z" fill="#303334" stroke="#645d4d" stroke-width="4"/>
    ${svgImage(bg, 0, 0, 1920, 1080)}
    ${layers.sort((a, b) => a.z - b.z).map(layer => layer.html).join("")}
    ${svgImage("FX_" + room.id + "_foreground", 0, 0, 1920, 1080)}
  </svg>`;
}
