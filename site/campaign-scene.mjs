import { meets, phase } from "./campaign-engine.mjs";
import { actorAssignments } from "./campaign-data.mjs";
import { people, rooms } from "./campaign-world.mjs";
import { iconPath } from "./icons.mjs";
import { asset, escape, svgImage } from "./campaign-assets.mjs";

function artMarker(x, y, label, symbol) {
  return `<g class="scene-marker" transform="translate(${x} ${y})" pointer-events="none">
    <circle r="25" class="scene-hit-area"/><circle r="23" class="scene-marker-body"/>
    <g transform="translate(-12 -12)" class="scene-marker-symbol">${iconPath(symbol)}</g>
    <text y="43" text-anchor="middle">${escape(label)}</text></g>`;
}
const glyph = object => object.marker || ({
  door: "door", exit: "exit", car: "car", scene: "evidence",
  view: { phone: "phone", evidence: "evidence", board: "monitor", journal: "log" }[object.target],
  amenity: { sleep: "bed", rest: "sofa", coffee: "coffee", cafe: "coffee", shower: "bath", meal: "coffee", bill: "brief" }[object.target],
})[object.action] || "search";

export function sceneArt(room, cast, state) {
  const variant = room.sensitive && state.settings.gentle ? "_gentle" : "_" + phase(state);
  const bg = (room.sensitive && state.settings.gentle ? [room.background + "_gentle"] :
    [room.background + variant, room.background + "_day", room.background + "_night"]).find(asset);
  const ready = Boolean(bg && asset(bg));
  const layers = room.objects.map(object => {
    const { id, label, x, y, w, h, z } = object;
    const access = object.action === "door" && rooms[object.target].access;
    const locked = access && !meets(state, [access]) || object.action === "car" && state.car.place !== state.place;
    return { z, html: `<g class="scene-target${locked ? " scene-target-locked" : ""}" data-action="object" data-id="${id}" role="button"
      tabindex="0" aria-label="${escape(label)}" ${locked ? 'aria-disabled="true"' : ""}>
      <title>${escape(label)}</title>
      <rect class="hotspot" x="${x}" y="${y}" width="${w}" height="${h}" rx="8"/>
      ${room.id === "L04d" && id === "car" ? (locked ? "" : '<ellipse cx="' + (x+w/2) + '" cy="' + (y+h*.91) + '" rx="' + (w*.40) + '" ry="' + (h*.075) + '" fill="#000" opacity=".45" pointer-events="none"/>' + svgImage("OBJ_car_alex_front_3q", x, y, w, h)) : svgImage(object.asset, x, y, w, h)}
      ${artMarker(x + w / 2, y + h / 2, label, glyph(object))}</g>` };
  });
  cast.forEach(({ person, scene }) => {
    const slot = room.actorSlots[actorAssignments[room.id]?.indexOf(person)];
    if (!slot) return;
    const key = "ACT_" + person + "_" + room.id + "_neutral";
    const name = people[person].name;
    layers.push({ z: slot.z, html: `<g class="scene-target actor-target${asset(key) ? " has-actor" : ""}" data-action="dialogue" data-id="${scene}" role="button" tabindex="0" aria-label="${escape(name)}">
      <rect class="actor-slot" x="${slot.x}" y="${slot.y}" width="${slot.w}" height="${slot.h}" rx="16"/>
      ${svgImage(key, slot.x, slot.y, slot.w, slot.h)}
      ${!asset(key) ? artMarker(slot.x + slot.w / 2, slot.y + slot.h - 45, name, "message") : `<text x="${slot.x + slot.w / 2}" y="${slot.y + slot.h + 32}" text-anchor="middle">${escape(name)}</text>`}</g>` });
  });
  return `<svg class="scene campaign-scene${ready ? " scene-art-ready" : ""}" viewBox="0 0 1920 1080" preserveAspectRatio="xMidYMid slice" aria-label="${escape(room.label)}">
    <rect width="1920" height="1080" fill="#262b2c"/>
    <path d="M0 0H1920L1600 240H320ZM0 1080L320 740H1600L1920 1080Z" fill="#383633"/>
    <path d="M320 240H1600V740H320Z" fill="#303334" stroke="#645d4d" stroke-width="4"/>
    ${svgImage(bg, 0, 0, 1920, 1080)}
    ${layers.sort((a, b) => a.z - b.z).map(layer => layer.html).join("")}
    ${svgImage("FX_" + room.id + "_foreground", 0, 0, 1920, 1080)}
  </svg>`;
}
