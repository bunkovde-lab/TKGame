export const escape = value => String(value).replace(/[&<>"']/g, character => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
})[character]);

export const assets = new Map();

export function validAsset(key, item) {
  return /^(BG|PR|ACT|OBJ|DOC|UI|AUD|FX)_[A-Za-z0-9_]+$/.test(key) &&
    /^(?:assets\/campaign\/)(?:[a-z0-9_-]+\/)*[a-z0-9_-]+\.(?:webp|png|ogg|mp3)$/.test(item?.path) &&
    (key.startsWith("AUD_") ? /\.(ogg|mp3)$/.test(item.path) :
      /\.(webp|png)$/.test(item.path) && Number.isInteger(item.width) && item.width > 0 &&
      Number.isInteger(item.height) && item.height > 0);
}

export async function loadAssets() {
  const read = async path => {
    const response = await fetch(path);
    if (!response.ok) throw Error("Asset pack unavailable");
    return response.json();
  };
  try {
    const index = await read("./assets/campaign/packs.json");
    for (const pack of index.packs) {
      if (!/^[a-z0-9_-]+\.json$/.test(pack)) continue;
      try {
        const manifest = await read("./assets/campaign/" + pack);
        for (const [key, item] of Object.entries(manifest.assets)) {
          if (validAsset(key, item) && !assets.has(key)) assets.set(key, item);
        }
      } catch {
        // Other packs and all interactions remain available.
      }
    }
  } catch {
    // The unillustrated game can load offline or from a minimal build.
  }
}

export const asset = key => assets.get(key)?.path;
export const image = (key, label = "", css = "") => asset(key)
  ? `<img src="${escape(asset(key))}" alt="${escape(label)}" class="${css}" data-art>` : "";
export const svgImage = (key, x, y, width, height) => asset(key)
  ? `<image href="${escape(asset(key))}" x="${x}" y="${y}" width="${width}" height="${height}" preserveAspectRatio="xMidYMid meet" pointer-events="none" data-art/>` : "";
