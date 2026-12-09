// Carte de France HD : chaque région illustrée (carte-4k.webp) posée dans son tracé vectoriel, puis les frontières.
// Usage, depuis la racine du projet : node scripts/carte-france.mjs <poses.json>
// Les poses écrites dans le JSON vont dans posesFrance (src/data/france.ts).
import fs from "node:fs";
import sharp from "sharp";
const K = 4, OX = -19, OY = -5, IW = 1941, IH = 1092;
const W = IW * K, H = IH * K;
const src = fs.readFileSync("src/data/regions.ts", "utf8");
const regions = [...src.matchAll(/slug: "([^"]+)",[\s\S]*?\n    x: ([\d.]+),\n    y: ([\d.]+),[\s\S]*?d: "([^"]+)"/g)].map((m) => ({ slug: m[1], x: +m[2], y: +m[3], d: m[4] }));
if (regions.length !== 13) throw new Error("régions lues : " + regions.length);
const px = (u, o) => (u - o) * K;

async function bbox(r) {
  // tracé rendu à 4 px par unité dans le repère de l'image, rogné au contenu
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><path d="${r.d}" fill="#fff" transform="translate(${px(r.x, OX)} ${px(r.y, OY)}) scale(${K})"/></svg>`;
  const { info } = await sharp(Buffer.from(svg)).trim({ threshold: 1, background: "#00000000" }).toBuffer({ resolveWithObject: true });
  return { x: -info.trimOffsetLeft, y: -info.trimOffsetTop, w: info.width, h: info.height, svg };
}

async function terre(slug) {
  const f = `public/figma/map/${slug}/carte-4k.webp`;
  const { data, info } = await sharp(f).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const w = info.width, h = info.height;
  let acc = [0, 0, 0], n = 0;
  for (let y = 0; y < h; y += 7) for (const x of [10, 30, w - 11, w - 31]) { const i = (y * w + x) * 3; acc[0] += data[i]; acc[1] += data[i + 1]; acc[2] += data[i + 2]; n++; }
  const fd = acc.map((a) => a / n);
  const m = Buffer.alloc(w * h);
  let x0 = w, y0 = h, x1 = 0, y1 = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 3;
    if (Math.abs(data[i] - fd[0]) + Math.abs(data[i + 1] - fd[1]) + Math.abs(data[i + 2] - fd[2]) > 45) {
      m[y * w + x] = 255;
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
    }
  }
  const masque = m;
  return { f, w, h, masque, b: { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 } };
}

await (async () => {
  const sortieJson = process.argv[2];
  const morceaux = [], poses = {};
  for (const r of regions) {
    const P = await bbox(r), T = await terre(r.slug);
    const s = Math.sqrt((P.w / T.b.w) * (P.h / T.b.h));
    const cw = Math.round(T.b.w * s), ch = Math.round(T.b.h * s);
    const left = Math.round(P.x + P.w / 2 - cw / 2), top = Math.round(P.y + P.h / 2 - ch / 2);
    const rgb = await sharp(T.f).removeAlpha().extract({ left: T.b.x, top: T.b.y, width: T.b.w, height: T.b.h }).resize(cw, ch, { kernel: "lanczos3" }).raw().toBuffer();
    const mt = await sharp(T.masque, { raw: { width: T.w, height: T.h, channels: 1 } }).extract({ left: T.b.x, top: T.b.y, width: T.b.w, height: T.b.h }).resize(cw, ch).extractChannel(0).raw().toBuffer();
    // masque du tracé dans le même cadre que le morceau
    const mp = await sharp(Buffer.from(P.svg)).extractChannel(3).extract({ left: Math.max(0, left), top: Math.max(0, top), width: cw, height: ch }).raw().toBuffer();
    const rgba = Buffer.alloc(cw * ch * 4);
    for (let i = 0; i < cw * ch; i++) {
      rgba[i * 4] = rgb[i * 3]; rgba[i * 4 + 1] = rgb[i * 3 + 1]; rgba[i * 4 + 2] = rgb[i * 3 + 2];
      rgba[i * 4 + 3] = Math.round((mt[i] * mp[i]) / 255);
    }
    morceaux.push({ input: await sharp(rgba, { raw: { width: cw, height: ch, channels: 4 } }).png().toBuffer(), left, top });
    // repère : un point (px, py) de la carte régionale 4K tombe en France (unités 1920) à x + (px - rx) * echelle
    poses[r.slug] = {
      x: +((left + cw / 2) / K + OX).toFixed(2), y: +((top + ch / 2) / K + OY).toFixed(2),
      rx: T.b.x + T.b.w / 2, ry: T.b.y + T.b.h / 2, echelle: +(s / K).toFixed(5),
    };
    console.log(r.slug, "trace", P.w, "x", P.h, "terre", T.b.w, "x", T.b.h, "échelle", s.toFixed(3));
  }
  const traits = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">${regions
    .map((r) => `<path d="${r.d}" fill="none" stroke="#f6f1e4" stroke-opacity="0.85" stroke-width="2" stroke-linejoin="round" vector-effect="none" transform="translate(${px(r.x, OX)} ${px(r.y, OY)}) scale(${K})"/>`)
    .join("")}</svg>`;
  const fond = await sharp("public/figma/map/carte-france.webp").resize(W, H, { kernel: "lanczos3" }).png().toBuffer();
  const plein = await sharp(fond).composite([...morceaux, { input: Buffer.from(traits), left: 0, top: 0 }]).png().toBuffer();
  const d = "public/figma/map/france";
  await sharp(plein).webp({ quality: 80, effort: 5 }).toFile(`${d}/france-8k.webp`);
  await sharp(plein).resize(Math.round(W / 2)).webp({ quality: 82, effort: 5 }).toFile(`${d}/france-4k.webp`);
  await sharp(plein).resize(1920).webp({ quality: 82, effort: 5 }).toFile(`${d}/france-1920.webp`);
  await sharp(plein).resize(400).webp({ quality: 80 }).toFile(`${d}/france-mini.webp`);
  fs.writeFileSync(sortieJson, JSON.stringify(poses, null, 1));
  for (const f of fs.readdirSync(d)) console.log(f, Math.round(fs.statSync(`${d}/${f}`).size / 1024), "Ko");
})();
