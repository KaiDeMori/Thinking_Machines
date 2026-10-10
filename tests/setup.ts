// jsdom provides no ResizeObserver, and the visuals size themselves with it. With the stub, observed elements simply never receive a size — consistent with jsdom's zero-layout world.
class Resize_observer_stub {
  observe(): void {}
  unobserve(): void {}
  disconnect(): void {}
}

if (typeof globalThis.ResizeObserver === "undefined") {
  globalThis.ResizeObserver = Resize_observer_stub;
}

// jsdom's canvas backend is unimplemented and logs on every call; callers already handle a null context, so stub it here instead of installing the canvas package.
HTMLCanvasElement.prototype.getContext = (() => null) as typeof HTMLCanvasElement.prototype.getContext;

// jsdom reflects <dialog>'s open attribute but implements neither showModal nor close; both are stubbed here as the plain attribute toggle a real browser's modal behavior reduces to for a test that never checks focus trapping or the top layer.
if (typeof HTMLDialogElement.prototype.showModal !== "function") {
  HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement): void {
    this.setAttribute("open", "");
  };
}
if (typeof HTMLDialogElement.prototype.close !== "function") {
  HTMLDialogElement.prototype.close = function (this: HTMLDialogElement): void {
    this.removeAttribute("open");
    this.dispatchEvent(new Event("close"));
  };
}

// jsdom implements neither alert nor confirm; a test that asks a question answers it with vi.stubGlobal, and the default answer refuses, so nothing destructive happens unasked.
window.alert = (): void => {};
window.confirm = (): boolean => false;

// jsdom has no object URLs and no clipboard, and the log export and the Backup page need both; the stubs make the calls succeed, and a test that wants the handed-over value replaces them.
let object_URL_count = 0;
URL.createObjectURL = (): string => {
  object_URL_count += 1;
  return `blob:test-${object_URL_count}`;
};
URL.revokeObjectURL = (): void => {};
Object.defineProperty(navigator, "clipboard", {
  value: { writeText: async (): Promise<void> => {} },
  configurable: true,
  writable: true,
});
