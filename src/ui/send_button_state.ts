export function send_button_disabled(textarea_value: string, busy: boolean): boolean {
  return busy || textarea_value.trim() === "";
}
