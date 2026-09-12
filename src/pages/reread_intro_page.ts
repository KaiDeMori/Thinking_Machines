import { build_welcome_content } from "./onboarding/welcome_step";

export function render_reread_intro_page(mount_point: HTMLElement): void {
  mount_point.replaceChildren();
  void initialize_reread_intro_page(mount_point);
}

async function initialize_reread_intro_page(mount_point: HTMLElement): Promise<void> {
  mount_point.append(await build_welcome_content());
}
