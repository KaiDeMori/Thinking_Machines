import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("@src/thinking_visuals/custom_style_dialog", () => ({ open_custom_style_dialog: vi.fn() }));
vi.mock("@src/thinking_visuals/custom_style_user", () => ({ resolve_custom_style_user_id: () => "u1" }));
vi.mock("@src/thinking_visuals/custom_styles", async (import_original) => {
  const actual = await import_original<typeof import("@src/thinking_visuals/custom_styles")>();
  return {
    ...actual,
    all_custom_styles: vi.fn(),
    custom_styles_for_world: vi.fn(),
    delete_custom_style: vi.fn(),
    save_new_custom_style: vi.fn(),
    update_custom_style: vi.fn(),
  };
});

import { begin_edit, begin_save_new } from "@src/thinking_visuals/custom_style_controller";
import { open_custom_style_dialog, type Custom_style_dialog_result } from "@src/thinking_visuals/custom_style_dialog";
import {
  all_custom_styles,
  custom_styles_for_world,
  save_new_custom_style,
  update_custom_style,
  type Custom_style_entry,
} from "@src/thinking_visuals/custom_styles";

const dialog_mock = vi.mocked(open_custom_style_dialog);
const all_custom_styles_mock = vi.mocked(all_custom_styles);
const custom_styles_for_world_mock = vi.mocked(custom_styles_for_world);
const save_new_mock = vi.mocked(save_new_custom_style);
const update_mock = vi.mocked(update_custom_style);

const shipped_hotkey_owners: [string, string][] = [
  ["b", "Blank screen"],
  ["c", "Cartoon"],
  ["f", "Fluffy"],
  ["t", "Turbulent"],
  ["g", "Gooey"],
  ["n", "Natural"],
  ["w", "Natural (WebGL)"],
];
const image_blob = new Blob(["x"], { type: "image/webp" });

function entry(style_id: string, hotkey: string | undefined): Custom_style_entry {
  return {
    style_id,
    world_id: "clouds_in_the_sky",
    display_name: `Style ${style_id}`,
    hotkey,
    created_at: "2026-01-01T00:00:00.000Z",
    origin: "custom",
    image_url: "",
    settings: {},
  };
}

function save_result(hotkey: string | undefined): Custom_style_dialog_result {
  return { action: "save", display_name: "Cool", hotkey, image_blob };
}

const host = document.createElement("div");

beforeEach(() => {
  vi.clearAllMocks();
  const styles = [entry("s1", "x"), entry("s2", "y"), entry("s3", undefined)];
  all_custom_styles_mock.mockReturnValue(styles);
  custom_styles_for_world_mock.mockReturnValue(styles);
  save_new_mock.mockResolvedValue(entry("minted", undefined));
  update_mock.mockResolvedValue(undefined);
});

describe("custom_style_controller — begin_save_new", () => {
  it("opens the dialog with every shipped and custom hotkey mapped to its button's caption, and no initial hotkey", async () => {
    dialog_mock.mockResolvedValue({ action: "cancel" });
    await begin_save_new(host, "clouds_in_the_sky", {});
    const options = dialog_mock.mock.calls[0]![0];
    expect([...options.hotkey_owners]).toEqual([...shipped_hotkey_owners, ["x", "Style s1"], ["y", "Style s2"]]);
    expect(options.initial_hotkey).toBeUndefined();
  });

  it("maps a hotkey carried twice to the first button in shelf order", async () => {
    all_custom_styles_mock.mockReturnValue([entry("s4", "c")]);
    dialog_mock.mockResolvedValue({ action: "cancel" });
    await begin_save_new(host, "clouds_in_the_sky", {});
    expect(dialog_mock.mock.calls[0]![0].hotkey_owners.get("c")).toBe("Cartoon");
  });

  it("hands the dialog's hotkey to save_new_custom_style", async () => {
    dialog_mock.mockResolvedValue(save_result("q"));
    await begin_save_new(host, "clouds_in_the_sky", {});
    expect(save_new_mock.mock.calls[0]![0].hotkey).toBe("q");
  });

  it("hands an undefined hotkey to save_new_custom_style when the dialog returns none", async () => {
    dialog_mock.mockResolvedValue(save_result(undefined));
    await begin_save_new(host, "clouds_in_the_sky", {});
    const parts = save_new_mock.mock.calls[0]![0];
    expect(Object.hasOwn(parts, "hotkey")).toBe(true);
    expect(parts.hotkey).toBeUndefined();
  });
});

describe("custom_style_controller — begin_edit", () => {
  it("opens the dialog with the edited style's hotkey pre-filled and taken only by the other styles", async () => {
    dialog_mock.mockResolvedValue({ action: "cancel" });
    await begin_edit(host, "s1", "clouds_in_the_sky", {});
    const options = dialog_mock.mock.calls[0]![0];
    expect(options.initial_hotkey).toBe("x");
    expect(options.hotkey_owners.has("x")).toBe(false);
    expect([...options.hotkey_owners]).toEqual([...shipped_hotkey_owners, ["y", "Style s2"]]);
  });

  it("hands the dialog's hotkey to update_custom_style", async () => {
    dialog_mock.mockResolvedValue(save_result("q"));
    await begin_edit(host, "s1", "clouds_in_the_sky", {});
    expect(update_mock.mock.calls[0]![1].hotkey).toBe("q");
  });

  it("hands an undefined hotkey to update_custom_style when the dialog returns none", async () => {
    dialog_mock.mockResolvedValue(save_result(undefined));
    await begin_edit(host, "s1", "clouds_in_the_sky", {});
    const changes = update_mock.mock.calls[0]![1];
    expect(Object.hasOwn(changes, "hotkey")).toBe(true);
    expect(changes.hotkey).toBeUndefined();
  });
});
