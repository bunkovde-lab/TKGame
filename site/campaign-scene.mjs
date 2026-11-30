import { phase } from "./campaign-engine.mjs";
import { actorAssignments } from "./campaign-data.mjs";
import { people } from "./campaign-world.mjs";
import { asset, escape, svgImage } from "./campaign-assets.mjs";

// Fixed camera effects are clipped in the same 1920×1080 coordinate system as the art.
function homeRain(room, ready) {
  if (room.id !== "L01a" || !ready) return "";
  const drops = Array.from({ length: 38 }, (_, i) => {
    const x = 9 + i * 79 % 345, y = 17 + i * 139 % 840;
    return `<path d="M${x} ${y}l-1 15" style="animation-delay:-${(i % 13) * .21}s"/>`;
  }).join("");
  return `<defs><clipPath id="l01a-window"><path d="M0 73L211 130V313L0 270Z M275 65L349 75V837L275 858Z"/></clipPath>
    <radialGradient id="l01a-light"><stop stop-color="#ffc68a" stop-opacity=".09"/><stop offset="1" stop-color="#ffc68a" stop-opacity="0"/></radialGradient></defs>
    <g class="home-rain" clip-path="url(#l01a-window)" pointer-events="none">${drops}</g>
    <ellipse class="home-lamp" cx="468" cy="258" rx="100" ry="168" fill="url(#l01a-light)" pointer-events="none"/>`;
}
function artMarker(x, y, label, isDoor = false) {
  return `<g class="scene-marker" transform="translate(${x} ${y})" pointer-events="none">
    <path d="M0 -19L19 0L0 19L-19 0Z" class="scene-marker-body"/>
    ${isDoor ? '<path d="M-7 0H7M1 -6L7 0L1 6" class="scene-marker-symbol"/>' :
      '<circle cx="-2" cy="-2" r="6" class="scene-marker-symbol"/><path d="M3 3L9 9" class="scene-marker-symbol"/>'}
    <text y="43" text-anchor="middle">${escape(label)}</text></g>`;
}

export function sceneArt(room, cast, state) {
  const variant = room.sensitive && state.settings.gentle ? "_gentle" : "_" + phase(state);
  const bg = asset(room.background + variant) ? room.background + variant :
    room.sensitive && state.settings.gentle ? null : room.background + "_day";
  const ready = Boolean(bg && asset(bg));
  const layers = room.objects.map(object => {
    const { id, label, x, y, w, h, z } = object;
    return { z, html: `<g class="scene-target" data-action="object" data-id="${id}" role="button" tabindex="0" aria-label="${escape(label)}">
      <rect class="hotspot" x="${x}" y="${y}" width="${w}" height="${h}" rx="8"/>
      ${svgImage(object.asset, x, y, w, h)}
      ${ready ? artMarker(x + w / 2, y + h / 2, label, object.action === "door" || object.action === "exit") : `<text x="${x + w / 2}" y="${y + h / 2 + 6}" text-anchor="middle">${escape(label)}</text>`}</g>` };
  });
  cast.forEach(({ person, scene }) => {
    const slot = room.actorSlots[actorAssignments[room.id]?.indexOf(person)];
    if (!slot) return;
    const key = "ACT_" + person + "_" + room.id + "_neutral";
    const name = people[person].name;
    layers.push({ z: slot.z, html: `<g class="scene-target actor-target${asset(key) ? " has-actor" : ""}" data-action="dialogue" data-id="${scene}" role="button" tabindex="0" aria-label="${escape(name)}">
      <rect class="actor-slot" x="${slot.x}" y="${slot.y}" width="${slot.w}" height="${slot.h}" rx="16"/>
      ${svgImage(key, slot.x, slot.y, slot.w, slot.h)}
      ${ready && !asset(key) ? artMarker(slot.x + slot.w / 2, slot.y + slot.h - 45, name) : `<text x="${slot.x + slot.w / 2}" y="${slot.y + slot.h + 32}" text-anchor="middle">${escape(name)}</text>`}</g>` });
  });
  return `<svg class="scene campaign-scene${ready ? " scene-art-ready" : ""}" viewBox="0 0 1920 1080" preserveAspectRatio="xMidYMid meet" aria-label="${escape(room.label)}">
    <rect width="1920" height="1080" fill="#262b2c"/>
    <path d="M0 0H1920L1600 240H320ZM0 1080L320 740H1600L1920 1080Z" fill="#383633"/>
    <path d="M320 240H1600V740H320Z" fill="#303334" stroke="#645d4d" stroke-width="4"/>
    ${svgImage(bg, 0, 0, 1920, 1080)}
    ${layers.sort((a, b) => a.z - b.z).map(layer => layer.html).join("")}
    ${svgImage("FX_" + room.id + "_foreground", 0, 0, 1920, 1080)}
    ${homeRain(room, ready)}
  </svg>`;
}
