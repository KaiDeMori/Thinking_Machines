import "fake-indexeddb/auto";
import { all_custom_styles } from "@src/thinking_visuals/custom_styles";
import {
  capture_emblems,
  clean_up_after_the_test,
  click_panel_button,
  cloud_world_kinds,
  delete_quiet_milliseconds,
  dialog_of,
  dialog_part,
  fake_the_timeouts,
  mount_cloud_world,
  number_input_for,
  panel_button,
  prepare_a_fresh_browser,
  press_key,
  save_through_the_open_dialog,
  set_slider,
  start_world_from_the_shelf_button,
} from "./helpers";

beforeEach(prepare_a_fresh_browser);

afterEach(clean_up_after_the_test);

describe("The panels", () => {
  test.each(cloud_world_kinds)(
    "In the cloud world $world_id, New saves the current Settings as a new custom style, Update shows while the world runs it, Update saves the changes to it, and when the dialog of Update deletes it, Update hides again.",
    async (kind) => {
      capture_emblems();
      let world = mount_cloud_world(kind);
      const update_is_hidden = () => panel_button(world, "actions", "Update").hidden;
      expect(update_is_hidden()).toBe(true);
      press_key("m");
      press_key("c");
      let cloud_count = number_input_for(world, kind.world_id, "target_cloud_count");
      set_slider(cloud_count, Number(cloud_count.max));
      click_panel_button(world, "actions", "New");
      await save_through_the_open_dialog(world, { name: "Evening" });
      await vi.waitFor(() => expect(update_is_hidden()).toBe(false));
      expect(world.read_settings()).toMatchObject({ target_cloud_count: Number(cloud_count.max) });
      expect(all_custom_styles()).toEqual([expect.objectContaining({ world_id: kind.world_id, display_name: "Evening", settings: world.read_settings() })]);
      const [{ style_id }] = all_custom_styles();

      world.dispose();
      world = start_world_from_the_shelf_button("Evening");
      expect(update_is_hidden()).toBe(false);
      press_key("m");
      press_key("c");
      cloud_count = number_input_for(world, kind.world_id, "target_cloud_count");
      set_slider(cloud_count, Number(cloud_count.min));
      click_panel_button(world, "actions", "Update");
      await save_through_the_open_dialog(world, {});
      await vi.waitFor(() => expect(all_custom_styles()).toEqual([expect.objectContaining({ style_id, settings: world.read_settings() })]));
      expect(world.read_settings()).toMatchObject({ target_cloud_count: Number(cloud_count.min) });

      click_panel_button(world, "actions", "Update");
      const delete_button = dialog_part<HTMLButtonElement>(dialog_of(world)!, "delete");
      fake_the_timeouts();
      delete_button.click();
      vi.advanceTimersByTime(delete_quiet_milliseconds);
      delete_button.click();
      await vi.waitFor(() => expect(update_is_hidden()).toBe(true));
      expect(all_custom_styles()).toHaveLength(0);
    },
  );
});
