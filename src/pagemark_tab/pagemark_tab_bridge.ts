// The channel name is shared across the pages of one HTTP origin, which serves more than this app, so it carries the storage prefix.
const pagemark_tab_channel_name = "otis_dio_pagemark_tab";

export type Pagemark_tab_message =
  | { kind: "pagemarks_changed" }
  | { kind: "open_page"; conversation_id: string; page: number };

export function post_pagemark_tab_message(message: Pagemark_tab_message): void {
  if (typeof BroadcastChannel === "undefined") return;
  const channel = new BroadcastChannel(pagemark_tab_channel_name);
  channel.postMessage(message);
  channel.close();
}

export function listen_to_pagemark_tab(receive: (message: Pagemark_tab_message) => void): void {
  if (typeof BroadcastChannel === "undefined") return;
  const channel = new BroadcastChannel(pagemark_tab_channel_name);
  channel.onmessage = (event: MessageEvent<Pagemark_tab_message>) => receive(event.data);
}
