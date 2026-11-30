// Cartography and the road graph share the same fixed world coordinates.
import { blocks, COLS, edges, MH, MW, node, nodes, riverRows } from "./city.mjs";

export const cityDistance = .01; // fictional kilometres per map unit
export const points = positions => positions.map(point => point.x + "," + point.y).join(" ");
const roadPath = roads => roads.map(({ a, b }) =>
  `M${nodes[a].x} ${nodes[a].y}L${nodes[b].x} ${nodes[b].y}`).join("");
const riverBank = side => [{ x: riverRows[0][side].x, y: 0 }, ...riverRows.map(pair => pair[side]),
  { x: riverRows.at(-1)[side].x, y: MH }];
const leftBank = riverBank("left"), rightBank = riverBank("right");
const river = points([...leftBank, ...rightBank.toReversed()]);
const arterials = [
  [[0, 3], [1, 4], [2, 5], [3, 5], [4, 6], [5, 7], [6, 8]],
  [[2, 1], [3, 2], [4, 3], [5, 3], [6, 4], [7, 5]],
  [[12, 1], [13, 2], [14, 3], [15, 4], [16, 4], [17, 5], [18, 6]],
  [[10, 9], [11, 8], [12, 7], [13, 7], [14, 6], [15, 5], [16, 5]],
];
const diagonalBlocks = new Map();
const added = arterials.flatMap(arterial => arterial.slice(1).flatMap(([c, r], index) => {
  const [startC, startR] = arterial[index];
  if (c === startC || r === startR) return [];
  diagonalBlocks.set(`${Math.min(c, startC)},${Math.min(r, startR)}`, Math.sign(r - startR));
  return [{ a: node(startC, startR), b: node(c, r), major: true }];
}));
export const atlasEdges = [...edges, ...added];
const streets = roadPath(edges.filter(edge => !edge.major));
const main = roadPath(atlasEdges.filter(edge => edge.major));
const bridges = roadPath(edges.filter(edge => edge.b === edge.a + 1 && edge.a % (COLS + 1) === 9));
const rail = "M-12 816Q170 875 330 959T720 1055L771 1084M-5 838Q163 890 321 976T646 1080";
const promenades = [leftBank, rightBank].map(bank => `<polyline points="${points(bank)}" fill="none" stroke="#6b7875" stroke-width="2"/>`).join("");

function sample([a, b, c, d], x, y) {
  return {
    x: Math.round((a.x * (1 - x) + b.x * x) * (1 - y) + (d.x * (1 - x) + c.x * x) * y),
    y: Math.round((a.y * (1 - x) + b.y * x) * (1 - y) + (d.y * (1 - x) + c.y * x) * y),
  };
}
const shape = (corners, coords) => points(coords.map(([x, y]) => sample(corners, x, y)));
const fillParcel = (corners, x, y, w, h, fill) =>
  `<polygon points="${shape(corners, [[x, y], [x + w, y], [x + w, y + h], [x, y + h]])}" fill="${fill}"/>`;

function drawBlock({ c, r, corners, park }) {
  const seed = c * 59 + r * 31;
  const diagonal = diagonalBlocks.get(`${c},${r}`);
  const industrial = r >= 6 && c >= 10 && c < 15;
  const court = !park && !industrial && seed % 7 === 0;
  const land = park ? "#344940" : industrial ? "#414443" : ["#3c423d", "#40453e", "#39433f"][seed % 3];
  const ground = fillParcel(corners, .08, .08, .84, .84, land);
  if (park) {
    const pond = seed % 5 === 0;
    const paths = [[.12, .75], [.35, .58], [.64, .58], [.83, .27]];
    return ground + `<polyline points="${shape(corners, paths)}" fill="none" stroke="#687163" stroke-width="1.6"/>` +
      fillParcel(corners, .31, .18, .34, .2, pond ? "#30494e" : "#456053");
  }
  if (industrial && !diagonal) return ground + fillParcel(corners, .16, .18, .57, .23, "#63645e") +
    fillParcel(corners, .23, .59, .48, .19, "#595c59") + fillParcel(corners, .75, .42, .1, .34, "#4d514d");
  const count = 3 + seed % 4;
  const roofs = ["#596059", "#555950", "#636158", "#49524d"];
  const buildings = Array.from({ length: count }, (_, index) => {
    const fraction = (seed * (index + 13)) % 16 / 140;
    const x = .16 + index % 3 * .245 + fraction / 2;
    const y = .18 + Math.floor(index / 3) * .43 + fraction;
    const color = roofs[(seed + index * 3) % roofs.length];
    const xCenter = x + .06, yCenter = y + .1;
    if (diagonal && Math.abs(diagonal > 0 ? xCenter - yCenter : xCenter + yCenter - 1) < .24) return "";
    return fillParcel(corners, x, y, .105 + fraction / 2, .15 + (index % 3) * .047, color);
  }).join("");
  const yards = court ? fillParcel(corners, .37, .40, .24, .18, "#3b5148") :
    `<polyline points="${shape(corners, [[.08, .51], [.45, .51], [.82, .46]])}" stroke="#535751" stroke-width="1.5" fill="none"/>`;
  return ground + yards + buildings;
}
const land = blocks.filter(block => !block.river).map(drawBlock).join("");
const stroke = (path, color, width, extra = "") =>
  `<path d="${path}" stroke="${color}" stroke-width="${width}" fill="none" stroke-linejoin="round" ${extra}/>`;

export const atlasBackground = `<rect width="${MW}" height="${MH}" fill="#313b39"/>
  ${land}<polygon points="${river}" fill="#223843"/>${promenades}
  ${stroke(rail, "#282f2e", 10)}${stroke(rail, "#6e7470", 2, 'stroke-dasharray="4 5"')}
  ${stroke(streets, "#2c3432", 8)}${stroke(main, "#30332d", 17)}
  ${stroke(streets, "#6a716b", 3.3)}${stroke(main, "#ac9b78", 7.1)}
  ${stroke(bridges, "#b4a283", 6.5)}`;
