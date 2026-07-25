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
