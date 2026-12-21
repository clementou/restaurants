// Run after npm ci when refreshing the two pinned map dependencies.
import { cp, mkdir } from "node:fs/promises";

await mkdir("public/vendor", { recursive: true });
for (const [source, target] of [
  ["leaflet/dist/leaflet.js", "leaflet.js"],
  ["leaflet/dist/leaflet.css", "leaflet.css"],
  ["leaflet/LICENSE", "leaflet-LICENSE.txt"],
  ["leaflet.markercluster/dist/leaflet.markercluster.js", "markercluster.js"],
  ["leaflet.markercluster/dist/MarkerCluster.css", "markercluster.css"],
  ["leaflet.markercluster/MIT-LICENCE.txt", "markercluster-LICENSE.txt"],
])
  await cp(`node_modules/${source}`, `public/vendor/${target}`);
await cp("node_modules/leaflet/dist/images", "public/vendor/images", {
  recursive: true,
});
