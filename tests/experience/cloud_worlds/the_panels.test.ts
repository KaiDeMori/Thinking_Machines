import {
  clean_up_after_the_test,
  control_rows_of,
  mount_cloud_world,
  panel_of,
  prepare_a_fresh_browser,
  press_key,
  unmount_cloud_world,
  type Mounted_world,
} from "./helpers";

beforeEach(prepare_a_fresh_browser);

afterEach(clean_up_after_the_test);

function hidden_control_count_of(mounted: Mounted_world): number {
  return (["meadow", "clouds"] as const).flatMap((panel_name) =>
    control_rows_of(panel_of(mounted, panel_name)).filter((row) => row.hidden),
  ).length;
}

describe("The panels", () => {
  test("The expert flag is stored per world in the preference `otis_dio_expert_world_ids`.", () => {
    const first_session = mount_cloud_world("clouds_in_the_sky");
    press_key("e");
    const stored_preference = window.localStorage.getItem("otis_dio_expert_world_ids");
    unmount_cloud_world(first_session);
    const other_world = mount_cloud_world("fractal_clouds");
    const same_world = mount_cloud_world("clouds_in_the_sky");

    expect({
      stored_preference,
      other_world_opens_friendly: hidden_control_count_of(other_world) > 0,
      same_world_opens_expert: hidden_control_count_of(same_world) === 0,
    }).toEqual({
      stored_preference: '["clouds_in_the_sky"]',
      other_world_opens_friendly: true,
      same_world_opens_expert: true,
    });
  });
});
