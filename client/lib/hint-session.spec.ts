import { expect, it, vi } from "vitest";
import { HintSession } from "./hint-session";
import { initialAnalysis } from "./initial-analysis";
import { requestAnalysis } from "./analyze-api";

vi.mock("./analyze-api", () => ({ requestAnalysis: vi.fn() }));
const position = { request: initialAnalysis([], ["A"]), tiles: [], turn: "one" };

it("drops old responses and errors across turns and unmount", async () => {
  const session = new HintSession();
  session.update(position);
  vi.mocked(requestAnalysis).mockRejectedValueOnce(Error("obsolete"));
  const old = session.analyze();
  session.update({ ...position, turn: "two" });
  session.update(position);
  expect(await old).toBeNull();
});
