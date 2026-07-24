import assert from "node:assert/strict";
import { access, readFile, stat } from "node:fs/promises";
import test from "node:test";

const root = new URL("../", import.meta.url);

async function render() {
  const workerUrl = new URL("../dist/server/index.js", import.meta.url);
  workerUrl.searchParams.set("test", `${process.pid}-${Date.now()}`);
  const { default: worker } = await import(workerUrl.href);

  return worker.fetch(
    new Request("http://localhost/", {
      headers: { accept: "text/html" },
    }),
    {
      ASSETS: {
        fetch: async () => new Response("Not found", { status: 404 }),
      },
    },
    {
      waitUntil() {},
      passThroughOnException() {},
    },
  );
}

test("server-renders the Sighted application shell", async () => {
  const response = await render();
  assert.equal(response.status, 200);
  assert.match(response.headers.get("content-type") ?? "", /^text\/html\b/i);

  const html = await response.text();
  assert.match(html, /<title>Sighted — Find your place in the light<\/title>/i);
  assert.match(html, /Preparing Manhattan in the light/);
  assert.doesNotMatch(html, /codex-preview|Your site is taking shape/);
});

test("ships a Manhattan vector-tile manifest", async () => {
  const manifestUrl = new URL(
    "../public/data/manhattan-buildings/manifest.json",
    import.meta.url,
  );
  const manifest = JSON.parse(await readFile(manifestUrl, "utf8"));

  assert.ok(manifest.featureCount > 40_000);
  assert.ok(manifest.tileCount > 1_000);
  assert.ok(manifest.tileBytes > 10_000_000);
  assert.deepEqual(manifest.bounds, [-74.0479, 40.6829, -73.9067, 40.882]);

  const sampleTile = new URL(
    `../public/data/manhattan-buildings/11/603/768.pbf`,
    import.meta.url,
  );
  const tile = await stat(sampleTile);
  assert.ok(tile.size >= 0);
});

test("removes disposable starter assets and metadata", async () => {
  const [page, layout, packageJson] = await Promise.all([
    readFile(new URL("../app/page.tsx", import.meta.url), "utf8"),
    readFile(new URL("../app/layout.tsx", import.meta.url), "utf8"),
    readFile(new URL("../package.json", import.meta.url), "utf8"),
  ]);

  assert.match(page, /ExperienceLoader/);
  assert.match(layout, /Sighted/);
  assert.doesNotMatch(layout, /Starter Project|codex-preview/);
  assert.doesNotMatch(packageJson, /react-loading-skeleton/);
  await assert.rejects(access(new URL("app/_sites-preview", root)));
});
