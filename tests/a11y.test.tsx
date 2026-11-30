import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import axe from "axe-core";
import { describe, expect, it } from "vitest";
import Dashboard from "@/components/Dashboard";
import { buildSampleStores } from "@/lib/sample-data";

const TODAY = "2026-11-29";

async function expectNoViolations(container: HTMLElement) {
  const results = await axe.run(container, {
    runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"] },
    rules: {
      // jsdom has no layout engine, so contrast must be checked visually.
      "color-contrast": { enabled: false },
    },
  });

  const summary = results.violations.map((violation) => ({
    id: violation.id,
    help: violation.help,
    nodes: violation.nodes.map((node) => node.target.join(" ")),
  }));
  expect(summary).toEqual([]);
}

describe("accessibility", () => {
  it("dashboard has no detectable WCAG A/AA violations", async () => {
    const user = userEvent.setup();
    const { container } = render(
      <Dashboard initialStores={buildSampleStores(TODAY)} today={TODAY} />,
    );
    await expectNoViolations(container);

    await user.click(screen.getByRole("button", { name: "In-store poster" }));
    await expectNoViolations(container);

    await user.click(screen.getByRole("button", { name: "Import CSV" }));
    await user.click(screen.getByRole("button", { name: "Paste bill" }));
    await expectNoViolations(container);
  });
});
