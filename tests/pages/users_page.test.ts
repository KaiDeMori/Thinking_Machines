import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

vi.mock("@src/storage/user_database_deletion", () => ({
  delete_user_database_records: vi.fn().mockResolvedValue(undefined),
}));
vi.mock("@src/thinking_visuals/custom_styles", () => ({
  load_custom_styles_for_current_user: vi.fn().mockResolvedValue(undefined),
}));

import { UI_strings_english } from "@src/localisation/UI_strings_english";
import { render_users_page } from "@src/pages/users_page";
import { delete_user_database_records } from "@src/storage/user_database_deletion";
import { create_user, read_current_user_id, read_named_users, set_current_user } from "@src/storage/user_store";

const text = UI_strings_english.users;
const database_deletion_mock = vi.mocked(delete_user_database_records);

function render(navigate = vi.fn()): HTMLElement {
  const mount_point = document.createElement("main");
  render_users_page(mount_point, navigate);
  return mount_point;
}

function entry_named(mount_point: HTMLElement, name: string): HTMLButtonElement {
  return Array.from(mount_point.querySelectorAll<HTMLButtonElement>(".users-list__entry")).find(
    (entry) => entry.textContent === name,
  )!;
}

function delete_button_for(mount_point: HTMLElement, name: string): HTMLButtonElement {
  return entry_named(mount_point, name).closest(".users-list__row")!.querySelector(".users-list__delete")!;
}

describe("users_page — render_users_page", () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
    database_deletion_mock.mockClear();
    database_deletion_mock.mockResolvedValue(undefined);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("renders one row per named user with the name and a delete control, the current row selected", () => {
    const robin = create_user("Robin");
    create_user("Sam");
    set_current_user(robin.user_id);

    const mount_point = render();
    expect(mount_point.querySelectorAll(".users-list__row")).toHaveLength(2);

    const robin_entry = entry_named(mount_point, "Robin");
    const sam_entry = entry_named(mount_point, "Sam");
    expect(robin_entry.classList.contains("selected")).toBe(true);
    expect(sam_entry.classList.contains("selected")).toBe(false);

    const robin_delete = delete_button_for(mount_point, "Robin");
    expect(robin_delete.textContent).toBe("×");
    expect(robin_delete.title).toBe(text.delete_user);
  });

  it("clicking an entry sets it current and navigates Home", () => {
    const robin = create_user("Robin");
    create_user("Sam");
    const navigate = vi.fn();
    const mount_point = render(navigate);

    entry_named(mount_point, "Robin").click();

    expect(read_current_user_id()).toBe(robin.user_id);
    expect(navigate).toHaveBeenCalledWith({ name: "home" });
  });

  it("a declined confirm changes nothing", async () => {
    create_user("Robin");
    create_user("Sam");
    vi.spyOn(window, "confirm").mockReturnValue(false);
    const navigate = vi.fn();
    const mount_point = render(navigate);

    delete_button_for(mount_point, "Robin").click();
    await Promise.resolve();

    expect(database_deletion_mock).not.toHaveBeenCalled();
    expect(navigate).not.toHaveBeenCalled();
    expect(mount_point.querySelectorAll(".users-list__row")).toHaveLength(2);
  });

  it("an accepted confirm on a non-current user calls delete_user and re-renders without that row", async () => {
    const robin = create_user("Robin");
    create_user("Sam");
    vi.spyOn(window, "confirm").mockReturnValue(true);
    const navigate = vi.fn();
    const mount_point = render(navigate);

    delete_button_for(mount_point, "Robin").click();

    await vi.waitFor(() => expect(mount_point.querySelectorAll(".users-list__row")).toHaveLength(1));
    expect(database_deletion_mock).toHaveBeenCalledWith(robin.user_id);
    expect(navigate).not.toHaveBeenCalled();
    expect(read_named_users().map((user) => user.username)).toEqual(["Sam"]);
    expect(entry_named(mount_point, "Sam")).toBeTruthy();
  });

  it("deleting the current user navigates Home when another user remains", async () => {
    create_user("Robin");
    const sam = create_user("Sam");
    set_current_user(sam.user_id);
    vi.spyOn(window, "confirm").mockReturnValue(true);
    const navigate = vi.fn();
    const mount_point = render(navigate);

    delete_button_for(mount_point, "Sam").click();

    await vi.waitFor(() => expect(navigate).toHaveBeenCalledWith({ name: "home" }));
    expect(read_current_user_id()).not.toBe(sam.user_id);
  });

  it("deleting the last user navigates to the language step", async () => {
    const robin = create_user("Robin");
    set_current_user(robin.user_id);
    vi.spyOn(window, "confirm").mockReturnValue(true);
    const navigate = vi.fn();
    const mount_point = render(navigate);

    delete_button_for(mount_point, "Robin").click();

    await vi.waitFor(() => expect(navigate).toHaveBeenCalledWith({ name: "onboarding", step: "language" }));
    expect(read_current_user_id()).toBeNull();
  });
});
