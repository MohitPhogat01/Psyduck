import { readFile, writeFile, mkdir, copyFile, rm } from "node:fs/promises";
import { resolve, dirname } from "node:path";

// Deploy the API only. Never publish the private-circle app bundle/token as a website.
const source = resolve("dist-api-source/server");
const target = resolve("dist-ai");
const manifest = JSON.parse(
  await readFile(`${source}/_expo/routes.json`, "utf8"),
);
const route = manifest.apiRoutes.find((entry) => entry.page === "/api/chat");
if (
  !route ||
  !route.file.startsWith("_expo/functions/") ||
  route.file.includes("..")
)
  throw new Error("Export the web app before preparing the AI backend.");
await rm(target, { recursive: true, force: true });
await mkdir(dirname(`${target}/server/${route.file}`), { recursive: true });
await mkdir(`${target}/client`, { recursive: true });
await copyFile(`${source}/${route.file}`, `${target}/server/${route.file}`);
await writeFile(
  `${target}/server/_expo/routes.json`,
  JSON.stringify({
    apiRoutes: [route],
    htmlRoutes: [],
    notFoundRoutes: [],
    redirects: [],
    rewrites: [],
  }),
);
await writeFile(
  `${target}/client/index.html`,
  '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="robots" content="noindex"><title>Psyduck</title><p>Psyduck chat service. Open the Psyduck app to chat.</p></html>',
);
console.log(
  "Prepared API-only deployment in dist-ai; no app bundle or access token published.",
);
