// Builds the favicon files the browser downloads, from the icon sources under assets/icons/_originals.
//
// The sources are icon-editor exports and carry two traits that must not ship: an alpha channel sitting just below opaque across the whole image, and an icon file holding every size twice at a weight dominated by a single uncompressed large entry.
//
// This is a manual, opt-in task rather than a dev/build pre-hook: the icon changes rarely, so re-encoding on every run would be wasted work.
// Outputs land in public/, which Vite copies verbatim to the build root, so favicon.ico also answers the implicit request a browser makes when no link tag matches.

import { writeFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

import sharp from "sharp";

const project_root = fileURLToPath(new URL("..", import.meta.url));
const source_directory = join(project_root, "assets", "icons", "_originals");
const output_directory = join(project_root, "public");

const source_name_prefix = "candle_phat_maroonback_recropped";
const ico_sizes = [16, 32, 48];
const png_sizes = [16, 32, 48, 64];

const dib_header_size = 40;

function source_path_for_size(size) {
  return join(source_directory, `${source_name_prefix}_${size}.png`);
}

async function load_opaque_pixels(size) {
  const { data, info } = await sharp(source_path_for_size(size))
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  if (info.width !== size || info.height !== size) {
    throw new Error(`${source_path_for_size(size)} is ${info.width}x${info.height}, expected ${size}x${size}`);
  }
  return data;
}

// A 32-bit icon entry is a BITMAPINFOHEADER whose declared height spans both the bottom-up BGRA image and the 1-bit AND mask stored after it.
// The mask stays all zeros: the artwork is fully opaque, and the alpha byte already carries transparency for every consumer that reads 32-bit entries.
function build_icon_entry(rgb_pixels, size) {
  const colour_stride = size * 4;
  const mask_stride = Math.ceil(size / 32) * 4;
  const payload = Buffer.alloc(dib_header_size + colour_stride * size + mask_stride * size);

  payload.writeUInt32LE(dib_header_size, 0);
  payload.writeInt32LE(size, 4);
  payload.writeInt32LE(size * 2, 8);
  payload.writeUInt16LE(1, 12);
  payload.writeUInt16LE(32, 14);
  payload.writeUInt32LE(0, 16);
  payload.writeUInt32LE(colour_stride * size + mask_stride * size, 20);

  for (let y = 0; y < size; y++) {
    const target_row = dib_header_size + (size - 1 - y) * colour_stride;
    for (let x = 0; x < size; x++) {
      const source = (y * size + x) * 3;
      const target = target_row + x * 4;
      payload[target] = rgb_pixels[source + 2];
      payload[target + 1] = rgb_pixels[source + 1];
      payload[target + 2] = rgb_pixels[source];
      payload[target + 3] = 255;
    }
  }
  return payload;
}

function build_icon_file(entries) {
  const directory_size = 6 + entries.length * 16;
  const directory = Buffer.alloc(directory_size);
  directory.writeUInt16LE(0, 0);
  directory.writeUInt16LE(1, 2);
  directory.writeUInt16LE(entries.length, 4);

  let data_offset = directory_size;
  entries.forEach((entry, index) => {
    const at = 6 + index * 16;
    directory[at] = entry.size;
    directory[at + 1] = entry.size;
    directory[at + 2] = 0;
    directory[at + 3] = 0;
    directory.writeUInt16LE(1, at + 4);
    directory.writeUInt16LE(32, at + 6);
    directory.writeUInt32LE(entry.payload.length, at + 8);
    directory.writeUInt32LE(data_offset, at + 12);
    data_offset += entry.payload.length;
  });

  return Buffer.concat([directory, ...entries.map((entry) => entry.payload)]);
}

const icon_entries = [];
for (const size of ico_sizes) {
  icon_entries.push({ size, payload: build_icon_entry(await load_opaque_pixels(size), size) });
}
const icon_file = build_icon_file(icon_entries);
await writeFile(join(output_directory, "favicon.ico"), icon_file);
console.log(`favicon.ico: ${ico_sizes.join("/")} px entries, ${icon_file.length} bytes.`);

for (const size of png_sizes) {
  await sharp(source_path_for_size(size))
    .removeAlpha()
    .png({ compressionLevel: 9 })
    .toFile(join(output_directory, `favicon_${size}x${size}.png`));
  console.log(`favicon_${size}x${size}.png written.`);
}
