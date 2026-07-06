// jsdom provides no ResizeObserver, and the visuals size themselves with it. With the stub,
// observed elements simply never receive a size — consistent with jsdom's zero-layout world.
class Resize_observer_stub {
  observe(): void {}
  unobserve(): void {}
  disconnect(): void {}
}

if (typeof globalThis.ResizeObserver === "undefined") {
  globalThis.ResizeObserver = Resize_observer_stub;
}
