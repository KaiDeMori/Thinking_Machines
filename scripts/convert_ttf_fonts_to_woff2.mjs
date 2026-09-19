// Fills each font family's woff2/ folder from its sibling ttf/ folder, for every family under
// assets/fonts. WOFF2 is the same outline data wrapped in Brotli compression, so the conversion is
// lossless: each woff2 file is just the smaller, web-preferred twin of the ttf a browser would
// otherwise download.
//
// This is a manual, opt-in task rather than a dev/build pre-hook: fonts change rarely, so re-encoding
// on every run would be wasted work. The gate is per family and deliberate — a woff2/ folder that
// already holds any .woff2 file is left untouched, so the task is cheap and safe to re-run. To
// regenerate a family, delete its woff2 files first; an empty woff2/ folder (a lone keep-file is
// ignored) is the signal to convert.

import { mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

import { convertTTFToWOFF2 } from "@napi-rs/ttf2woff2";

const project_root = fileURLToPath(new URL("..", import.meta.url));
const fonts_root = join(project_root, "assets", "fonts");

const ttf_directory_name = "ttf";
const woff2_directory_name = "woff2";
const ttf_extension = ".ttf";
const woff2_extension = ".woff2";

async function read_directory_entries(directory) {
  try {
    return await readdir(directory, { withFileTypes: true });
  } catch (error) {
    if (error.code === "ENOENT") return [];
    throw error;
  }
}

async function list_font_family_names() {
  const entries = await read_directory_entries(fonts_root);
  return entries.filter((entry) => entry.isDirectory()).map((entry) => entry.name);
}

async function list_ttf_file_names(ttf_directory) {
  const entries = await read_directory_entries(ttf_directory);
  return entries
    .filter((entry) => entry.isFile() && entry.name.toLowerCase().endsWith(ttf_extension))
    .map((entry) => entry.name);
}

async function woff2_directory_already_populated(woff2_directory) {
  const entries = await read_directory_entries(woff2_directory);
  return entries.some(
    (entry) => entry.isFile() && entry.name.toLowerCase().endsWith(woff2_extension),
  );
}

function woff2_name_for_ttf(ttf_name) {
  return ttf_name.slice(0, -ttf_extension.length) + woff2_extension;
}

async function convert_family(family_name) {
  const ttf_directory = join(fonts_root, family_name, ttf_directory_name);
  const woff2_directory = join(fonts_root, family_name, woff2_directory_name);

  const ttf_names = await list_ttf_file_names(ttf_directory);
  if (ttf_names.length === 0) return { family_name, status: "no_ttf", converted: 0 };
  if (await woff2_directory_already_populated(woff2_directory)) {
    return { family_name, status: "already_populated", converted: 0 };
  }

  await mkdir(woff2_directory, { recursive: true });
  for (const ttf_name of ttf_names) {
    const ttf_buffer = await readFile(join(ttf_directory, ttf_name));
    const woff2_buffer = convertTTFToWOFF2(ttf_buffer);
    await writeFile(join(woff2_directory, woff2_name_for_ttf(ttf_name)), woff2_buffer);
  }
  return { family_name, status: "converted", converted: ttf_names.length };
}

const results = [];
for (const family_name of await list_font_family_names()) {
  results.push(await convert_family(family_name));
}

for (const result of results) {
  if (result.status === "converted") {
    console.log(`  ${result.family_name}: converted ${result.converted} ttf → woff2.`);
  } else if (result.status === "already_populated") {
    console.log(`  ${result.family_name}: left untouched (woff2 folder already populated).`);
  } else {
    console.log(`  ${result.family_name}: skipped (no ttf files found).`);
  }
}

const converted_families = results.filter((result) => result.status === "converted");
const total_converted_files = converted_families.reduce((sum, result) => sum + result.converted, 0);
console.log(
  `fonts: ${converted_families.length} families converted, ${total_converted_files} woff2 files written.`,
);
