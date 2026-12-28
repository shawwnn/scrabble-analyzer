import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";
import AnalyzerHome from "./AnalyzerHome";
import AnalyzerUpload from "./AnalyzerUpload";

describe("screenshot analysis access", () => {
  it("offers screenshot analysis on the home page without an auth provider", () => {
    const html = renderToStaticMarkup(<MemoryRouter><AnalyzerHome /></MemoryRouter>);

    expect(html).toContain('href="/analyzer/upload"');
    expect(html).toContain("without signing in");
  });

  it("renders the upload controls without an auth provider", () => {
    const html = renderToStaticMarkup(<MemoryRouter><AnalyzerUpload /></MemoryRouter>);

    expect(html).toContain("No sign-in is required.");
    expect(html).toContain("Select Image");
    expect(html).toContain('type="file"');
  });
});
