#!/usr/bin/env node
/**
 * Runs the Next.js CLI. On machines where the native SWC binary cannot load (for example Windows
 * with Smart App Control on, which blocks the unsigned next-swc .node file), it falls back to the
 * WebAssembly build of SWC and the webpack bundler. Turbopack needs the native binary.
 * Usage: node scripts/run-next.mjs <next args...>
 */
import { spawn } from "node:child_process";
import { rmSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const appDir = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const args = process.argv.slice(2);
const env = { ...process.env };

function nativeLoads() {
  const pkg = `@next/swc-${process.platform}-${process.arch}${process.platform === "win32" ? "-msvc" : ""}`;
  try {
    require(pkg);
    return true;
  } catch {
    return false;
  }
}

if (!nativeLoads()) {
  const wasmDir = path.dirname(require.resolve("@next/swc-wasm-nodejs/package.json"));
  env.NEXT_TEST_WASM = "1"; // documented only as a test hook; the stable flag is ignored on win32/x64
  env.NEXT_TEST_WASM_DIR = wasmDir;
  if (["dev", "build"].includes(args[0]) && !args.includes("--webpack")) args.push("--webpack");
  console.warn("[run-next] native SWC is blocked on this machine: using SWC WebAssembly + webpack");
}

// every build must read the API as it is now (seed and photos change between builds)
if (args[0] === "build") rmSync(path.join(appDir, ".next", "cache", "fetch-cache"), { recursive: true, force: true });

const nextBin = require.resolve("next/dist/bin/next");
const child = spawn(process.execPath, [nextBin, ...args], { stdio: "inherit", env, cwd: appDir });
child.on("exit", (code, signal) => process.exit(signal ? 1 : (code ?? 0)));
