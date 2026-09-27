import { describe, it, expect, beforeEach, vi } from "vitest";

const { log_mock } = vi.hoisted(() => ({ log_mock: vi.fn() }));

vi.mock("@src/diagnostics/file_log", async (import_original) => {
  const actual = await import_original<typeof import("@src/diagnostics/file_log")>();
  return { ...actual, log_unrecognised_preference: log_mock };
});

type Preference_store_module = typeof import("@src/storage/preference_store");
type Storage_failure_class = typeof import("@src/storage/seam/storage_failure").Storage_failure;
type Storage_failure_instance = InstanceType<Storage_failure_class>;

// Every test gets a fresh module instance, because the module memoises which unrecognised keys it has already logged, and that memo must not leak between tests. Storage_failure is re-imported from the same fresh generation, because vi.resetModules() gives the seam its own class too, and an error thrown by the fresh preference_store is only instanceof the class from that same generation.
let preference_store: Preference_store_module;
let Storage_failure: Storage_failure_class;

beforeEach(async () => {
  window.localStorage.clear();
  log_mock.mockClear();
  vi.resetModules();
  preference_store = await import("@src/storage/preference_store");
  ({ Storage_failure } = await import("@src/storage/seam/storage_failure"));
});

describe("preference_store — theme", () => {
  it('with the entry absent, read_theme() answers "light", the entry stays absent, and nothing logs', () => {
    expect(preference_store.read_theme()).toBe("light");
    expect(window.localStorage.getItem("otis_dio_theme")).toBeNull();
    expect(log_mock).not.toHaveBeenCalled();
  });

  it('write_theme("dark") stores the string "dark", and read_theme() answers it', () => {
    preference_store.write_theme("dark");
    expect(window.localStorage.getItem("otis_dio_theme")).toBe("dark");
    expect(preference_store.read_theme()).toBe("dark");
  });

  it('with the entry holding "pastel", read_theme() answers "light", the entry still holds "pastel", and log_unrecognised_preference is called once with the key, the stored value, and the default', () => {
    window.localStorage.setItem("otis_dio_theme", "pastel");
    expect(preference_store.read_theme()).toBe("light");
    expect(window.localStorage.getItem("otis_dio_theme")).toBe("pastel");
    expect(log_mock).toHaveBeenCalledTimes(1);
    expect(log_mock).toHaveBeenCalledWith({
      key: "otis_dio_theme",
      stored_value: "pastel",
      default_value: "light",
    });
  });

  it('with the entry holding "pastel", two calls of read_theme() in one module instance call log_unrecognised_preference once', () => {
    window.localStorage.setItem("otis_dio_theme", "pastel");
    preference_store.read_theme();
    preference_store.read_theme();
    expect(log_mock).toHaveBeenCalledTimes(1);
  });

  it('with the entry holding "pastel", a call of read_theme() after vi.resetModules() and a fresh import calls log_unrecognised_preference again', async () => {
    window.localStorage.setItem("otis_dio_theme", "pastel");
    preference_store.read_theme();
    expect(log_mock).toHaveBeenCalledTimes(1);

    vi.resetModules();
    const fresh_preference_store = await import("@src/storage/preference_store");
    fresh_preference_store.read_theme();
    expect(log_mock).toHaveBeenCalledTimes(2);
  });

  it('with the theme entry holding "pastel" and the font size entry holding "huge", read_theme() and read_font_size() each call log_unrecognised_preference once, with their own key', () => {
    window.localStorage.setItem("otis_dio_theme", "pastel");
    window.localStorage.setItem("otis_dio_font_size", "huge");
    preference_store.read_theme();
    preference_store.read_font_size();
    expect(log_mock).toHaveBeenCalledTimes(2);
    expect(log_mock).toHaveBeenNthCalledWith(1, {
      key: "otis_dio_theme",
      stored_value: "pastel",
      default_value: "light",
    });
    expect(log_mock).toHaveBeenNthCalledWith(2, {
      key: "otis_dio_font_size",
      stored_value: "huge",
      default_value: "medium",
    });
  });
});

describe("preference_store — language", () => {
  it('with the entry absent, read_language() answers "english"', () => {
    expect(preference_store.read_language()).toBe("english");
  });

  it('with the entry holding "deutsch", read_language() answers "deutsch"', () => {
    window.localStorage.setItem("otis_dio_language", "deutsch");
    expect(preference_store.read_language()).toBe("deutsch");
  });

  it('with the entry holding " Deutsch ", read_language() answers "deutsch" and nothing logs', () => {
    window.localStorage.setItem("otis_dio_language", " Deutsch ");
    expect(preference_store.read_language()).toBe("deutsch");
    expect(log_mock).not.toHaveBeenCalled();
  });

  it('with the entry holding "klingon", read_language() answers "english" and logs with default_value "english"', () => {
    window.localStorage.setItem("otis_dio_language", "klingon");
    expect(preference_store.read_language()).toBe("english");
    expect(log_mock).toHaveBeenCalledTimes(1);
    expect(log_mock).toHaveBeenCalledWith({
      key: "otis_dio_language",
      stored_value: "klingon",
      default_value: "english",
    });
  });
});

describe("preference_store — visual representation", () => {
  it('with the entry absent, read_visual_representation() answers "none"', () => {
    expect(preference_store.read_visual_representation()).toBe("none");
  });

  it('with the entry holding "none", read_visual_representation() answers "none" and nothing logs', () => {
    window.localStorage.setItem("otis_dio_visual_representation", "none");
    expect(preference_store.read_visual_representation()).toBe("none");
    expect(log_mock).not.toHaveBeenCalled();
  });

  it('with the entry holding "hypa", read_visual_representation() answers "hypa"', () => {
    window.localStorage.setItem("otis_dio_visual_representation", "hypa");
    expect(preference_store.read_visual_representation()).toBe("hypa");
  });

  it('with the entry holding "Soki", read_visual_representation() answers "soki" and nothing logs', () => {
    window.localStorage.setItem("otis_dio_visual_representation", "Soki");
    expect(preference_store.read_visual_representation()).toBe("soki");
    expect(log_mock).not.toHaveBeenCalled();
  });

  it('with the entry holding "bogus", read_visual_representation() answers "none" and logs', () => {
    window.localStorage.setItem("otis_dio_visual_representation", "bogus");
    expect(preference_store.read_visual_representation()).toBe("none");
    expect(log_mock).toHaveBeenCalledTimes(1);
  });
});

describe("preference_store — reading font", () => {
  it('with the entry absent, read_reading_font() answers "sans_default"', () => {
    expect(preference_store.read_reading_font()).toBe("sans_default");
  });

  it('with the entry holding "dejavu_serif", read_reading_font() answers "dejavu_serif"', () => {
    window.localStorage.setItem("otis_dio_reading_font", "dejavu_serif");
    expect(preference_store.read_reading_font()).toBe("dejavu_serif");
  });

  it('with the entry holding "comic", read_reading_font() answers "sans_default" and logs', () => {
    window.localStorage.setItem("otis_dio_reading_font", "comic");
    expect(preference_store.read_reading_font()).toBe("sans_default");
    expect(log_mock).toHaveBeenCalledTimes(1);
  });
});

describe("preference_store — code font", () => {
  it('with the entry absent, read_code_font() answers "mono_default"', () => {
    expect(preference_store.read_code_font()).toBe("mono_default");
  });

  it('with the entry holding "fira_code", read_code_font() answers "fira_code"', () => {
    window.localStorage.setItem("otis_dio_code_font", "fira_code");
    expect(preference_store.read_code_font()).toBe("fira_code");
  });
});

describe("preference_store — font size", () => {
  it('with the entry absent, read_font_size() answers "medium"', () => {
    expect(preference_store.read_font_size()).toBe("medium");
  });

  it('with the entry holding "jumbo", read_font_size() answers "jumbo"', () => {
    window.localStorage.setItem("otis_dio_font_size", "jumbo");
    expect(preference_store.read_font_size()).toBe("jumbo");
  });
});

describe("preference_store — blank screen color", () => {
  it('with the entry absent, read_blank_screen_color() answers "#000000"', () => {
    expect(preference_store.read_blank_screen_color()).toBe("#000000");
  });

  it('with the entry holding "#1a2b3c", read_blank_screen_color() answers "#1a2b3c"', () => {
    window.localStorage.setItem("otis_dio_blank_screen_color", "#1a2b3c");
    expect(preference_store.read_blank_screen_color()).toBe("#1a2b3c");
  });

  it('with the entry holding "#1A2B3C", read_blank_screen_color() answers "#000000" and logs', () => {
    window.localStorage.setItem("otis_dio_blank_screen_color", "#1A2B3C");
    expect(preference_store.read_blank_screen_color()).toBe("#000000");
    expect(log_mock).toHaveBeenCalledTimes(1);
  });

  it('with the entry holding "red", read_blank_screen_color() answers "#000000" and logs', () => {
    window.localStorage.setItem("otis_dio_blank_screen_color", "red");
    expect(preference_store.read_blank_screen_color()).toBe("#000000");
    expect(log_mock).toHaveBeenCalledTimes(1);
  });

  it('write_blank_screen_color("#336699") stores the string "#336699"', () => {
    preference_store.write_blank_screen_color("#336699");
    expect(window.localStorage.getItem("otis_dio_blank_screen_color")).toBe("#336699");
  });
});

describe("preference_store — wide column", () => {
  it("with the entry absent, read_wide_column() answers false", () => {
    expect(preference_store.read_wide_column()).toBe(false);
  });

  it('write_wide_column(true) stores the string "true", and read_wide_column() answers true', () => {
    preference_store.write_wide_column(true);
    expect(window.localStorage.getItem("otis_dio_wide_column")).toBe("true");
    expect(preference_store.read_wide_column()).toBe(true);
  });

  it('write_wide_column(false) stores the string "false", and read_wide_column() answers false', () => {
    preference_store.write_wide_column(false);
    expect(window.localStorage.getItem("otis_dio_wide_column")).toBe("false");
    expect(preference_store.read_wide_column()).toBe(false);
  });

  it('with the entry holding "yes", read_wide_column() answers false and logs with default_value "false"', () => {
    window.localStorage.setItem("otis_dio_wide_column", "yes");
    expect(preference_store.read_wide_column()).toBe(false);
    expect(log_mock).toHaveBeenCalledTimes(1);
    expect(log_mock).toHaveBeenCalledWith({
      key: "otis_dio_wide_column",
      stored_value: "yes",
      default_value: "false",
    });
  });
});

describe("preference_store — prompt box maximized", () => {
  it("with the entry absent, read_prompt_box_maximized() answers false", () => {
    expect(preference_store.read_prompt_box_maximized()).toBe(false);
  });

  it('write_prompt_box_maximized(true) stores the string "true", and read_prompt_box_maximized() answers true', () => {
    preference_store.write_prompt_box_maximized(true);
    expect(window.localStorage.getItem("otis_dio_prompt_box_maximized")).toBe("true");
    expect(preference_store.read_prompt_box_maximized()).toBe(true);
  });
});

describe("preference_store — expert worlds", () => {
  it("with the entry absent, read_expert_world_ids() answers an empty array", () => {
    expect(preference_store.read_expert_world_ids()).toEqual([]);
  });

  it('write_expert_world_membership("fractal_clouds", true) on an absent entry stores the JSON text ["fractal_clouds"]', () => {
    preference_store.write_expert_world_membership("fractal_clouds", true);
    expect(window.localStorage.getItem("otis_dio_expert_world_ids")).toBe(JSON.stringify(["fractal_clouds"]));
  });

  it("write_expert_world_membership called twice for the same world leaves it the sole member", () => {
    preference_store.write_expert_world_membership("fractal_clouds", true);
    preference_store.write_expert_world_membership("fractal_clouds", true);
    expect(preference_store.read_expert_world_ids()).toEqual(["fractal_clouds"]);
  });

  it("adding two worlds and then removing the first leaves only the second", () => {
    preference_store.write_expert_world_membership("a", true);
    preference_store.write_expert_world_membership("b", true);
    preference_store.write_expert_world_membership("a", false);
    expect(preference_store.read_expert_world_ids()).toEqual(["b"]);
  });

  it("adding and then removing the only world leaves the entry absent", () => {
    preference_store.write_expert_world_membership("a", true);
    preference_store.write_expert_world_membership("a", false);
    expect(window.localStorage.getItem("otis_dio_expert_world_ids")).toBeNull();
  });

  it('write_expert_world_membership("a", false) on an absent entry leaves it absent', () => {
    preference_store.write_expert_world_membership("a", false);
    expect(window.localStorage.getItem("otis_dio_expert_world_ids")).toBeNull();
  });

  it('with the entry holding [""], read_expert_world_ids() throws Storage_failure at field "[0]"', () => {
    window.localStorage.setItem("otis_dio_expert_world_ids", JSON.stringify([""]));
    expect(() => preference_store.read_expert_world_ids()).toThrow(Storage_failure);
    try {
      preference_store.read_expert_world_ids();
      expect.unreachable("read_expert_world_ids must throw");
    } catch (error) {
      expect(error).toBeInstanceOf(Storage_failure);
      expect((error as Storage_failure_instance).location).toBe(
        'the storage entry "otis_dio_expert_world_ids", field "[0]"',
      );
    }
  });

  it('with the entry holding "not json", write_expert_world_membership("a", true) throws Storage_failure and leaves the entry unchanged', () => {
    window.localStorage.setItem("otis_dio_expert_world_ids", "not json");
    expect(() => preference_store.write_expert_world_membership("a", true)).toThrow(Storage_failure);
    expect(window.localStorage.getItem("otis_dio_expert_world_ids")).toBe("not json");
  });
});
