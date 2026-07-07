import { read_current_user_id } from "../storage/user_store";

// A stable id for the dev gallery, where no onboarded user exists — it keeps the whole
// save/update/delete loop testable there without writing against a real user.
const gallery_user_id = "custom-styles-gallery-user";

/** The user whose custom styles are in play: the onboarded current user, or the gallery stand-in
 *  when there is none. Shared by the cache load and the controller's writes so both agree on whose
 *  styles a save targets and the shelf shows. */
export function resolve_custom_style_user_id(): string {
  return read_current_user_id() ?? gallery_user_id;
}
