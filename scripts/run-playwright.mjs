import { spawn, spawnSync } from "node:child_process";
import { resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");
const node = process.execPath;
const serverEntry = resolve(root, "node_modules/vinext/dist/cli.js");
const playwrightEntry = resolve(root, "node_modules/@playwright/test/cli.js");
const server = spawn(node, [serverEntry, "dev"], {
  cwd: root,
  env: process.env,
  stdio: "inherit",
  windowsHide: true,
  detached: process.platform !== "win32",
});

const waitForServer = async () => {
  const deadline = Date.now() + 90_000;
  while (Date.now() < deadline) {
    try {
      const response = await fetch("http://localhost:3000");
      if (response.ok) return;
    } catch {
      // Vinext is still starting.
    }
    await new Promise((resolveDelay) => setTimeout(resolveDelay, 250));
  }
  throw new Error("Vinext did not become ready within 90 seconds.");
};

const stopServer = () => {
  if (!server.pid) return;
  if (process.platform === "win32") {
    spawnSync("taskkill", ["/pid", String(server.pid), "/T", "/F"], {
      stdio: "ignore",
      windowsHide: true,
      timeout: 5_000,
    });
    return;
  }
  try {
    process.kill(-server.pid, "SIGTERM");
  } catch {
    // The server already stopped.
  }
};

let exitCode = 1;
try {
  await waitForServer();
  exitCode = await new Promise((resolveExit) => {
    const tests = spawn(node, [playwrightEntry, "test", ...process.argv.slice(2)], {
      cwd: root,
      env: { ...process.env, PLAYWRIGHT_EXTERNAL_SERVER: "1" },
      stdio: "inherit",
      windowsHide: true,
    });
    tests.once("exit", (code) => resolveExit(code ?? 1));
    tests.once("error", () => resolveExit(1));
  });
} finally {
  stopServer();
}

process.exit(exitCode);
