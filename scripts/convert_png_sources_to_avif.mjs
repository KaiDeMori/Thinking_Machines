// Converts the original PNG art into the AVIF the app actually serves. PNGs are the committed
// sources in the asset trees under assets/; the AVIFs are a generated, gitignored artifact
// under generated/, from where Vite emits them as content-hashed assets, so a changed image
// always arrives under a new URL. Each pair of trees mirrors the other: a source's path relative
// to its source root equals its AVIF's path relative to its generated root, with the extension
// swapped — which is exactly the key the runtime looks up.
//
// The conversion is incremental and runs before every dev and build (npm pre-hooks), so it stays
// cheap: only new or changed images are encoded, and AVIFs whose source has disappeared are
// pruned so a removed or renamed image never lingers in the build. Files (and folders) whose name
// begins with an underscore are sources-only — production references that must never ship — and
// are skipped wholesale.

import { mkdir, readdir, rm, stat } from "node:fs/promises";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";

import sharp from "sharp";

const project_root = fileURLToPath(new URL("..", import.meta.url));
const asset_tree_names = ["visual_representations", "thinking_visuals"];

const source_extension = ".png";
const output_extension = ".avif";

// AVIF encoding settings: quality is a visual-fidelity/size trade-off, effort trades encode time
// for a smaller file. These suit large, calm illustrations shown full-width.
const avif_quality = 55;
const avif_effort = 4;

function is_private_source_name(name) {
  return name.startsWith("_");
}

async function list_relative_files(root) {
  const found = [];
  async function walk(directory) {
    let entries;
    try {
      entries = await readdir(directory, { withFileTypes: true });
    } catch (error) {
      if (error.code === "ENOENT") return;
      throw error;
    }
    for (const entry of entries) {
      if (is_private_source_name(entry.name)) continue;
      const absolute = join(directory, entry.name);
      if (entry.isDirectory()) {
        await walk(absolute);
      } else if (entry.isFile()) {
        found.push(relative(root, absolute));
      }
    }
  }
  await walk(root);
  return found;
}

async function modified_time_or_zero(path) {
  try {
    return (await stat(path)).mtimeMs;
  } catch (error) {
    if (error.code === "ENOENT") return 0;
    throw error;
  }
}

function output_relative_for_source(source_relative) {
  return source_relative.slice(0, -source_extension.length) + output_extension;
}

// An output counts as present only under its exact name: a case-insensitive file system would otherwise report a differently cased leftover as this source's output, and the web server that finally serves the file does not do the same.
async function convert_changed_sources(source_root, output_root) {
  const source_relatives = (await list_relative_files(source_root)).filter((path) =>
    path.endsWith(source_extension),
  );
  const existing_outputs = new Set(await list_relative_files(output_root));

  let converted = 0;
  let skipped = 0;
  for (const source_relative of source_relatives) {
    const source_path = join(source_root, source_relative);
    const output_relative = output_relative_for_source(source_relative);
    const output_path = join(output_root, output_relative);

    const source_modified = await modified_time_or_zero(source_path);
    const output_modified = existing_outputs.has(output_relative)
      ? await modified_time_or_zero(output_path)
      : 0;
    if (output_modified >= source_modified) {
      skipped += 1;
      continue;
    }

    await mkdir(dirname(output_path), { recursive: true });
    await sharp(source_path).avif({ quality: avif_quality, effort: avif_effort }).toFile(output_path);
    converted += 1;
  }
  return { converted, skipped };
}

async function prune_orphaned_outputs(source_root, output_root) {
  const expected_outputs = new Set(
    (await list_relative_files(source_root))
      .filter((path) => path.endsWith(source_extension))
      .map(output_relative_for_source),
  );

  let pruned = 0;
  for (const output_relative of await list_relative_files(output_root)) {
    if (output_relative.endsWith(output_extension) && !expected_outputs.has(output_relative)) {
      await rm(join(output_root, output_relative));
      pruned += 1;
    }
  }
  return pruned;
}

let converted = 0;
let skipped = 0;
let pruned = 0;
// Pruning runs first: writing an output over a differently cased leftover would keep the leftover's name on a case-insensitive file system.
for (const tree_name of asset_tree_names) {
  const source_root = join(project_root, "assets", tree_name);
  const output_root = join(project_root, "generated", tree_name);
  pruned += await prune_orphaned_outputs(source_root, output_root);
  const counts = await convert_changed_sources(source_root, output_root);
  converted += counts.converted;
  skipped += counts.skipped;
}
console.log(`asset images: ${converted} converted, ${skipped} up to date, ${pruned} pruned.`);
