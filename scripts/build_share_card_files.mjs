// Publishes the link preview cards the messaging apps fetch, from the hand-tuned sources under assets/icons/_originals.
//
// The sources are already encoded at the target dimensions, so each card is copied byte for byte: a re-encode would stack
// generation loss on top of tuning that was done by eye. The script only asserts the format and the dimensions, so a
// replacement source of the wrong shape fails here rather than degrading a preview that nobody looks at during a build.
//
// This is a manual, opt-in task rather than a dev/build pre-hook: the cards change rarely, so re-checking them on every run
// would be wasted work. Outputs land in public/, which Vite copies verbatim to the build root, where the absolute URLs in
// the Open Graph properties expect them.

import { copyFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

import sharp from "sharp";

const project_root = fileURLToPath(new URL("..", import.meta.url));
const source_directory = join(project_root, "assets", "icons", "_originals");
const output_directory = join(project_root, "public");

const expected_format = "jpeg";

// The wide card is the primary Open Graph image: the messaging apps that render a full-width preview reach for it first.
// The square card follows as the fallback for a client that prefers a compact thumbnail.
const share_cards = [
  { source_name: "candle_on_a_stone_widescreen.jpg", output_name: "open_graph_card.jpg", width: 1200, height: 630 },
  { source_name: "candle_on_a_stone_square.jpg", output_name: "open_graph_card_square.jpg", width: 1200, height: 1200 },
];

for (const { source_name, output_name, width, height } of share_cards) {
  const source_path = join(source_directory, source_name);
  const { format, width: source_width, height: source_height, hasAlpha } = await sharp(source_path).metadata();

  if (format !== expected_format) {
    throw new Error(`${source_name} is ${format}, expected ${expected_format}`);
  }
  if (source_width !== width || source_height !== height) {
    throw new Error(`${source_name} is ${source_width}x${source_height}, expected ${width}x${height}`);
  }
  if (hasAlpha) {
    throw new Error(`${source_name} carries an alpha channel; a preview card renders over an unknown background`);
  }

  await copyFile(source_path, join(output_directory, output_name));
  console.log(`${output_name}: ${width}x${height} copied from ${source_name}.`);
}
