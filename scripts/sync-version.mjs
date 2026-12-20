#!/usr/bin/env node
// Syncs version across package.json, src-tauri/tauri.conf.json, src-tauri/Cargo.toml,
// and Casks/wanwanchan.rb using package.json as the single source of truth.
// usage: node scripts/sync-version.mjs [new-version]
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const pkgPath = resolve(root, "package.json");
const tauriPath = resolve(root, "src-tauri/tauri.conf.json");
const cargoPath = resolve(root, "src-tauri/Cargo.toml");
const caskPath = resolve(root, "Casks/wanwanchan.rb");

const pkgRaw = readFileSync(pkgPath, "utf8");
const pkg = JSON.parse(pkgRaw);
const version = (process.argv[2] ?? pkg.version ?? "").trim();

if (!/^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/.test(version)) {
  console.error(`error: invalid semver version "${version}"`);
  process.exit(1);
}

const updated = [];

function writeIfChanged(path, label, next, prev) {
  if (next !== prev) {
    writeFileSync(path, next);
    updated.push(label);
  }
}

// 1. package.json (only when an explicit version argument differs)
if (pkg.version !== version) {
  const nextPkg = pkgRaw.replace(
    /("version"\s*:\s*")[^"]+(")/,
    `$1${version}$2`,
  );
  writeIfChanged(pkgPath, "package.json", nextPkg, pkgRaw);
}

// 2. src-tauri/tauri.conf.json
const tauriRaw = readFileSync(tauriPath, "utf8");
const nextTauri = tauriRaw.replace(
  /("version"\s*:\s*")[^"]+(")/,
  `$1${version}$2`,
);
writeIfChanged(tauriPath, "src-tauri/tauri.conf.json", nextTauri, tauriRaw);

// 3. src-tauri/Cargo.toml (only inside [package] section)
const cargoRaw = readFileSync(cargoPath, "utf8");
const nextCargo = cargoRaw.replace(
  /(\[package\][\s\S]*?^version\s*=\s*")[^"]+(")/m,
  `$1${version}$2`,
);
writeIfChanged(cargoPath, "src-tauri/Cargo.toml", nextCargo, cargoRaw);

// 4. Casks/wanwanchan.rb (if present)
if (existsSync(caskPath)) {
  const caskRaw = readFileSync(caskPath, "utf8");
  const nextCask = caskRaw.replace(
    /^([ \t]*version ")[^"]+(")/m,
    `$1${version}$2`,
  );
  writeIfChanged(caskPath, "Casks/wanwanchan.rb", nextCask, caskRaw);
}

if (updated.length > 0) {
  console.log(`Synced version ${version} -> ${updated.join(", ")}`);
} else {
  console.log(`All files already at version ${version}`);
}
