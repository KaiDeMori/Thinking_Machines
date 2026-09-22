import { describe, it, expect } from "vitest";
describe("debug", () => {
  it("prints import.meta.url", () => {
    console.log("URL:", import.meta.url);
    expect(true).toBe(true);
  });
});
