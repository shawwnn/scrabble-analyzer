import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { HintStrip } from "./HintNotice";

it("keeps all three parts of a Check result separate from dictionary badges", () => {
  const text = "REJOINS · 94 pts · Top 3 ✓";
  const html = renderToStaticMarkup(<HintStrip notice={{ tone: "success", text }} height="h-7" />);
  expect(html).toContain(text);
  expect(html).not.toContain("<small");
});
