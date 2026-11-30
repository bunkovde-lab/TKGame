import test from "node:test";
import assert from "node:assert/strict";
import { act, evaluation, initial, reachableRooms, restore, sceneStatus, visiblePlace } from "../site/campaign-engine.mjs";
import { places, rooms } from "../site/campaign-world.mjs";
import { modules, packages, scenes } from "../site/campaign-data.mjs";

const run = (state, type, options = {}) => act(state, { type, ...options }).state;
const object = (state, id) => run(state, "object", { id });
const wait = (state, minutes) => run(state, "wait", { minutes });

function go(state, destination) {
  if (state.place === destination && state.room) return state;
  if (state.room) state = run(state, "leave");
  if (state.place !== destination) {
    if (!state.car.inside) state = run(state, "car");
    state = run(state, "travel", { id: destination });
  }
  if (state.car.inside) state = run(state, "exit");
  return state.room ? state : run(state, "enter");
}

function scene(state, id, choice = 0, location) {
  const data = scenes[id];
  const where = location || [data.where].flat()[0];
  const place = rooms[where].place;
  if (place) {
    state = go(state, place);
    const queue = [[state.room, []]];
    const visited = new Set();
    while (queue.length) {
      const [candidate, path] = queue.shift();
      if (candidate === where) {
        for (const step of path) state = object(state, step);
        break;
      }
      if (visited.has(candidate)) continue;
      visited.add(candidate);
      for (const door of rooms[candidate].objects.filter(item => item.action === "door")) {
        queue.push([door.target, [...path, door.id]]);
      }
    }
  }
  return run(state, "scene", { id, choice, remote: Boolean(sceneStatus(state, data)) });
}

const contact = (state, id) => run(state, "contact", { id });
const expert = (state, id) => run(state, "solve", { id, expert: true });

function investigate({ comparison = true, violation = false } = {}) {
  let state = scene(scene(initial(), "S01"), "S02");
  state = scene(state, "S03", 2);
  state = contact(state, "fordMeeting");
  state = scene(state, "S23b");
  state = scene(state, "S05");
  state = scene(state, "S06");
  assert.equal(state.evidence.E03.final, undefined);
  state = restore(JSON.stringify(state));
  state = scene(state, "S09");
  state = scene(state, "S04");
  state = expert(state, "M01");
  state = contact(state, "kevinMeeting");
  state = scene(state, "S07", 2);
  state = scene(state, "S08");
  state = contact(state, "robertMeeting");
  state = scene(state, "S10");
  state = scene(state, "S10b");
  state = wait(state, 480);
  state = expert(state, "M04");
  state = scene(state, "S11");
  state = scene(state, "S14", 2);
  state = scene(state, "S14b");
  state = expert(state, "M05");
  state = scene(state, "S15");
  state = contact(state, "writtenVeronica");
  state = scene(state, "S17");
  state = scene(state, "S18", 1);
  state = scene(state, "S13", 1);
  state = scene(state, "S19");
  state = scene(state, "S20");
  state = scene(state, "S19", 1);
  state = expert(state, "M02");
  state = scene(state, "S22");
  if (comparison) {
    state = object(state, "to_l08b");
    state = contact(state, "comparison");
  }
  state = scene(state, "S23");
  state = expert(state, "M06");
  state = scene(state, "S24");
  state = wait(state, 480);
  if (comparison) state = expert(state, "M07");
  state = scene(state, "S25", violation ? 2 : comparison ? 1 : 3);
  state = scene(state, "S26");
  return state;
}

function fill(state) {
  for (const [key, pkg] of Object.entries(packages)) {
    for (const evidence of [...pkg.ids, ...pkg.extra].filter(id => state.evidence[id])) {
      state = run(state, "selectEvidence", { id: key, evidence });
    }
    state = run(state, "finding", { id: key, value: "bounded" });
  }
  return state;
}

test("campaign A, witness and lab support independent of confession and romance", () => {
  let state = investigate();
  assert.equal(state.evidence.E36, undefined);
  assert.equal(state.evidence.E03.history.length, 2);
  assert(state.evidence.E06);
  const returned = run(state, "present");
  assert(returned.flags.returned);
  assert.equal(returned.decision, null);
  state = fill(returned);
  assert.equal(evaluation(state).outcome, "A");
  state = run(state, "present");
  assert.equal(state.decision.id, "A");
  assert(state.flags.financeReferred);
  state = scene(state, "S27");
  state = scene(state, "S28");
  state = scene(state, "S36", 0, "L01b");
  assert.equal(state.personal, "distance");
  assert.deepEqual(restore(JSON.stringify(state)), state);
});

test("campaign B remains possible without the comparison report", () => {
  const state = run(fill(investigate({ comparison: false })), "present");
  assert.equal(state.decision.id, "B");
  assert.equal(state.evidence.E35, undefined);
});

test("campaign C preserves the violation and can be corrected before epilogue", () => {
  let state = run(fill(investigate({ violation: true })), "present");
  assert.equal(state.decision.id, "C");
  state = run(state, "reconsider");
  state = run(state, "disclose");
  state = run(state, "present");
  assert.equal(state.decision.id, "A");
  assert.equal(state.violations.length, 1);
  assert(state.log.some(entry => entry.text.includes("Нарушение зарегистрировано")));
});

test("campaign D has an explicit handoff, no hidden map locations at start", () => {
  let state = initial();
  assert(!visiblePlace(state, places.kevin));
  assert(!visiblePlace(state, places.harbor));
  assert.throws(() => run(state, "travel", { id: "lawyer" }));
  state = scene(state, "S02");
  state = scene(state, "S13");
  assert.throws(() => run(state, "transfer"));
  for (let i = 0; i < 34; i++) state = wait(state, 480);
  state = run(state, "transfer");
  assert.equal(state.decision.id, "D");
});

test("invalid choices are transactional and expert drafts survive reload", () => {
  const start = investigate();
  const module = modules.M03;
  let state = run(start, "draft", { id: module.id, index: 0, answer: 0 });
  state = restore(JSON.stringify(state));
  assert.equal(state.drafts.M03[0], 0);
  assert.throws(() => run(state, "solve", { id: module.id }));
  state = run(state, "draft", { id: module.id, index: 1, answer: 0 });
  state = run(state, "solve", { id: module.id });
  assert.deepEqual(state.results.M03.errors, [0]);
  assert(state.evidence.E03.final);
  assert.throws(() => run(state, "selectEvidence", { id: "lena", evidence: "E36" }));
  assert.equal(state.selection.lena.length, 0);
});

test("phone data migrates and keeps the result and time of calls", () => {
  const old = initial();
  delete old.phone;
  let state = restore(JSON.stringify(old));
  state = run(state, "phoneRead", { id: "P27" });
  assert.equal(state.phone.readBefore.P27, 3);
  state = run(state, "call", { id: "P27" });
  assert.equal(state.phone.calls[0].result, "connected");
  assert.equal(state.phone.calls[0].minute, 445);
  assert.equal(state.messages.length, 3);
  state = run(state, "scene", { id: "S01", choice: 0 });
  assert.equal(state.phone.calls[1].result, "incoming");
  assert.deepEqual(restore(JSON.stringify(state)), state);
});

test("location strip follows the room graph, preserves saves, and respects access", () => {
  const start = initial();
  assert.equal(start.room, "L01a");
  assert(reachableRooms(start).includes("L01f"));
  assert.throws(() => run(start, "walk", { id: "L05" }), /Сюда сейчас нельзя пройти/);
  const bath = run(start, "walk", { id: "L01f" });
  assert.equal(restore(JSON.stringify(bath)).room, "L01f");
  const outside = run(bath, "leave");
  assert.equal(outside.room, "L01g");
  assert.equal(outside.minute, bath.minute + 2);
  assert.throws(() => run(bath, "car"), /Сядьте/);
  const parked = run(outside, "car");
  const returned = run(parked, "exit");
  assert.equal(returned.room, "L01g");
  assert.equal(object(returned, "to_l01a").room, "L01a");
  assert.equal(object(returned, "to_l01a").minute, returned.minute + 2);
  const before = scene(start, "S02");
  assert.throws(() => run(before, "walk", { id: "L16b" }), /Сюда сейчас нельзя пройти/);
});
