import { cp, rm, readFile, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { matchDistinctions } from "./distinctions.mjs";
import { mergeCollections } from "../public/model.js";

try {
  process.loadEnvFile(".env");
} catch (error) {
  if (error.code !== "ENOENT") throw error;
}
const cartoKey = process.env.CARTO_BASEMAP_API_KEY;
if (!cartoKey) throw new Error("Set CARTO_BASEMAP_API_KEY in .env or the build environment.");

const data = JSON.parse(await readFile("public/data.json", "utf8"));
if (!Array.isArray(data.places) || !data.places.length)
  throw new Error("Run npm run sync to export your Beli list first.");
await rm("dist", { recursive: true, force: true });
await cp("public", "dist", { recursive: true });
const saved = JSON.parse(await readFile("public/google-maps.json", "utf8"));
const catalogue = JSON.parse(await readFile("data/distinctions.json", "utf8"));
const aliases = JSON.parse(await readFile("data/distinction-aliases.json", "utf8"));
// Preserve the public raw exports, but send only rankings on the default view.
// mergeCollections keeps all ranked entries first and appends unmatched saves.
const merged = mergeCollections(data.places, saved.places);
const distinctions = matchDistinctions(merged, catalogue, aliases);
const rankings = {
  updatedAt: data.updatedAt,
  total: merged.length,
  places: merged.slice(0, data.places.length),
  countries: new Set(merged.map(p => p.country).filter(Boolean)).size,
  cities: [...new Set(merged.map(p => p.city).filter(Boolean))],
  cuisines: [...new Set(merged.flatMap(p => p.cuisines))],
};
await writeFile("dist/rankings.json", JSON.stringify(rankings));
await writeFile("dist/saved.json", JSON.stringify(merged.slice(data.places.length)));
await writeFile("dist/distinctions.json", JSON.stringify(distinctions) + "\n");
await writeFile(
  "dist/map-config.js",
  `export const cartoKey = ${JSON.stringify(cartoKey)};\n`,
);
// The custom domain caches JS/CSS for four hours. Version the full module graph
// so fresh HTML never combines a new control with an older sorting module.
async function versionAsset(filename, contents) {
  const hash = createHash("sha256").update(contents).digest("hex").slice(0, 12);
  const versioned = filename.replace(/(\.[^.]+)$/, `.${hash}$1`);
  await writeFile(`dist/${versioned}`, contents);
  return versioned;
}
const modelFile = await versionAsset("model.js", await readFile("dist/model.js", "utf8"));
const configFile = await versionAsset("map-config.js", await readFile("dist/map-config.js", "utf8"));
const distinctionsFile = await versionAsset("distinctions.json", await readFile("dist/distinctions.json", "utf8"));
const app = (await readFile("dist/app.js", "utf8"))
  .replace('"./model.js"', `"./${modelFile}"`)
  .replace('"./map-config.js"', `"./${configFile}"`)
  .replace('"./distinctions.json"', `"./${distinctionsFile}"`);
const appFile = await versionAsset("app.js", app);
const stylesFile = await versionAsset("styles.css", await readFile("dist/styles.css", "utf8"));
const html = (await readFile("dist/index.html", "utf8"))
  .replace('"./app.js"', `"./${appFile}"`)
  .replace('"./styles.css"', `"./${stylesFile}"`);
await writeFile("dist/index.html", html);
console.log(
  `Built restaurant atlas with ${data.places.length} ranked places and ${Object.keys(distinctions.places).length} distinction matches.`,
);
