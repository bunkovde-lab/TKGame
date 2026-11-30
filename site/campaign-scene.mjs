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

// Screen-space art calibration. Heights are provisional art direction, not story facts.
// Each standing slot is anchored to the floor; waist poses end at the furniture edge.
const heights = { P01: 185, P02: 172, P12: 182, P13: 168, P14: 170, P15: 178 };
const actorPositions = {
  L05: {
    P12: { cx: 1510, bottom: 775, h: 370, pose: "gesture" },
    P02: { cx: 445, bottom: 780, h: 400, pose: "front" },
    P13: { cx: 361, bottom: 567, h: 193, pose: "waist_front" },
  },
  L04b: { P12: { cx: 1112, bottom: 555, h: 230, pose: "waist_front" } },
  L08a: { P14: { cx: 1055, bottom: 800, h: 420, pose: "relaxed" } },
  L08b: { P15: { cx: 1055, bottom: 800, h: 420, pose: "gesture" } },
  L20: { P15: { cx: 710, bottom: 875, h: 440, pose: "relaxed" } },
  L03: { P02: { cx: 1450, bottom: 1010, h: 330, pose: "waist_turn" } },
  L01b: { P02: { cx: 425, bottom: 820, h: 400, pose: "relaxed" } },
  L21: { P02: { cx: 1100, bottom: 810, h: 410, pose: "relaxed" } },
};
function actorFrame(room, person, slot) {
  const local = "ACT_" + person + "_" + room.id + "_neutral";
  if (asset(local)) return { ...slot, key: local, standing: true };
  const setting = actorPositions[room.id]?.[person];
  const pose = setting?.pose || "front";
  const key = "ACT_" + person + "_" + pose;
  if (!asset(key)) return { ...slot, key: local, standing: false };
  const waist = pose.startsWith("waist_");
  const h = setting?.h ?? Math.round(slot.h * (heights[person] || 178) / 178);
  const w = Math.round(h * (waist ? 360/480 : 420/840));
  const bottom = setting?.bottom ?? slot.y + slot.h;
  const cx = setting?.cx ?? slot.x + slot.w/2;
  return { x: Math.max(0, Math.min(1920-w, cx-w/2)), y: Math.max(0,bottom-h), w, h, z: slot.z, key, standing: !waist };
}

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
    const frame = actorFrame(room, person, slot);
    const { key, x, y, w, h, standing } = frame;
    const name = people[person].name;
    const illustrated = Boolean(asset(key));
    // Keep the actor target narrow; avoid covering neighboring object hitboxes.
    const hitX = illustrated ? x + w*.20 : x;
    const hitW = illustrated ? w*.60 : w;
    layers.push({ z: frame.z, html: `<g class="scene-target actor-target${illustrated ? " has-actor" : ""}" data-action="dialogue" data-id="${scene}" data-person="${person}" role="button" tabindex="0" aria-label="${escape(name)}">
      <title>${escape(name)}</title>
      ${illustrated && standing ? '<ellipse cx="' + (x+w/2) + '" cy="' + (y+h*.984) + '" rx="' + (w*.27) + '" ry="' + (h*.016) + '" fill="#000" opacity=".38" pointer-events="none"/>' : ""}
      <rect class="actor-slot" x="${hitX}" y="${y}" width="${hitW}" height="${h}" rx="16"/>
      ${svgImage(key, x, y, w, h)}
      ${!illustrated ? artMarker(x+w/2, y+h-45, name, "message") : `<text x="${x+w/2}" y="${Math.min(1045,y+h+25)}" text-anchor="middle" pointer-events="none">${escape(name)}</text>`}</g>` });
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
