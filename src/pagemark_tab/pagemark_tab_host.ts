import type { Navigate } from "../app_router";
import { set_active_conversation_id } from "../storage/active_conversation_id_store";
import { listen_to_pagemark_tab, post_pagemark_tab_message } from "./pagemark_tab_bridge";

// One window name, so a second opening brings the open pagemarks tab to the front instead of opening another.
const pagemark_tab_window_name = "otis_dio_pagemark_tab";

export function install_pagemark_tab_host(navigate: Navigate): void {
  listen_to_pagemark_tab((message) => {
    if (message.kind !== "open_page") return;
    set_active_conversation_id(message.conversation_id);
    navigate({ name: "conversation", page: message.page });
  });
}

export function open_pagemark_tab(): void {
  window.open("pagemark_tab.html", pagemark_tab_window_name);
}

export function notify_pagemarks_changed(): void {
  post_pagemark_tab_message({ kind: "pagemarks_changed" });
}
