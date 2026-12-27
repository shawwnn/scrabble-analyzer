import { describe, expect, it, vi } from "vitest";
import { saveScreenshotReference, screenshotReferenceData, screenshotReferenceId } from "./screenshot-reference";

const data = screenshotReferenceData({
  board: { H8: "A", I8: "T" }, rack: "NESEAIU", wildcards: { I8: "T" },
}, " NESEAIU ");

describe("screenshot references", () => {
  it("converts the reviewed board, rack and wildcards to fixture data", () => {
    expect(data).toEqual({
      title: "NESEAIU", occupied_tiles: { H8: "A", I8: { letter: "T", blank: true } },
      rack: ["N", "E", "S", "E", "A", "I", "U"],
    });
    expect(screenshotReferenceId("My position", "abc")).toBe("my-position-abc");
  });

  it("creates a reference through the authenticated endpoint", async () => {
    const request = vi.fn(async () => Response.json({ name: "position-abc" }, { status: 201 }));
    await saveScreenshotReference("position-abc", data, request);
    expect(request).toHaveBeenCalledWith("/api/fixtures", {
      method: "POST", body: JSON.stringify({ id: "position-abc", ...data }),
    });
  });

  it("recognizes a successful earlier save after a lost response", async () => {
    const request = vi.fn(async () => Response.json({}, { status: 409 }));
    const read = vi.fn(async () => Response.json({ fixture: { ...data, reviewed: false } }));
    await expect(saveScreenshotReference("position-abc", data, request, read)).resolves.toBeUndefined();
    expect(read).toHaveBeenCalledWith("/api/fixtures/position-abc");
  });

  it("never treats a different existing reference as a successful save", async () => {
    const request = vi.fn(async () => Response.json({}, { status: 409 }));
    const read = vi.fn(async () => Response.json({ fixture: { ...data, rack: ["A"] } }));
    await expect(saveScreenshotReference("position-abc", data, request, read)).rejects.toThrow(/already exists/);
  });

  it("keeps a failed duplicate read retryable", async () => {
    const request = vi.fn(async () => Response.json({}, { status: 409 }));
    const read = vi.fn(async () => Response.json({}, { status: 500 }));
    await expect(saveScreenshotReference("position-abc", data, request, read)).rejects.toThrow(/retry to check the same reference/i);
  });

  it("reports rejected saves", async () => {
    const request = vi.fn(async () => Response.json({ error: "Owner required." }, { status: 403 }));
    await expect(saveScreenshotReference("position-abc", data, request)).rejects.toThrow("Owner required.");
  });
});
