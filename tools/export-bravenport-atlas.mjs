import { atlasBackground } from "../site/campaign-atlas.mjs";
import { MH, MW } from "../site/city.mjs";

process.stdout.write(`<svg xmlns="http://www.w3.org/2000/svg" width="${MW}" height="${MH}" viewBox="0 0 ${MW} ${MH}">
  <title>Брейвенпорт · геометрия игровой карты</title>
  ${atlasBackground}
</svg>\n`);
