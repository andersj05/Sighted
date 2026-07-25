import { readdir, stat } from "node:fs/promises";
import path from "node:path";

const CLIENT_ASSET_DIRECTORY = path.resolve("dist/client/assets");
const SOCIAL_IMAGE = path.resolve("public/og-editorial.webp");
const MAX_APP_CHUNK_BYTES = 650_000;
const MAX_MAP_CHUNK_BYTES = 1_100_000;
const MAX_SOCIAL_IMAGE_BYTES = 400_000;

const files = await readdir(CLIENT_ASSET_DIRECTORY, {
  recursive: true,
  withFileTypes: true,
});
const javascript = [];

for (const entry of files) {
  if (!entry.isFile() || !entry.name.endsWith(".js")) continue;
  const filePath = path.join(entry.parentPath, entry.name);
  javascript.push({
    name: path.relative(CLIENT_ASSET_DIRECTORY, filePath),
    bytes: (await stat(filePath)).size,
  });
}

if (javascript.length === 0) {
  throw new Error("No built client JavaScript was found for budget checks.");
}

const oversized = javascript.filter(({ name, bytes }) => {
  const budget = name.toLowerCase().includes("maplibre")
    ? MAX_MAP_CHUNK_BYTES
    : MAX_APP_CHUNK_BYTES;
  return bytes > budget;
});
if (oversized.length > 0) {
  throw new Error(
    `Client bundle budget exceeded: ${oversized
      .map(({ name, bytes }) => `${name} (${bytes.toLocaleString()} bytes)`)
      .join(", ")}`,
  );
}

const socialImageBytes = (await stat(SOCIAL_IMAGE)).size;
if (socialImageBytes > MAX_SOCIAL_IMAGE_BYTES) {
  throw new Error(
    `Social image budget exceeded: ${socialImageBytes.toLocaleString()} bytes.`,
  );
}

const summary = javascript
  .sort((left, right) => right.bytes - left.bytes)
  .slice(0, 5)
  .map(({ name, bytes }) => `${name}: ${(bytes / 1024).toFixed(1)} KB`)
  .join("\n");

console.log(`Performance budgets passed.\n${summary}`);
console.log(`og-editorial.webp: ${(socialImageBytes / 1024).toFixed(1)} KB`);
