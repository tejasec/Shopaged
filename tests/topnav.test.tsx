import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AppShellChrome } from "@/components/AppShellChrome";
import { ShopProvider } from "@/components/ShopProvider";
import {
  InventoryView,
  OverviewView,
  PromoView,
  ReportsView,
  SettingsView,
  TriageView,
} from "@/components/WorkspaceViews";
import { buildSampleStores } from "@/lib/sample-data";
import { assessStore } from "@/lib/triage";

let mockPathname = "/";

vi.mock("next/navigation", () => ({
  usePathname: () => mockPathname,
}));

const TODAY = "2026-11-29";

function renderRoute(pathname: string, node: React.ReactNode) {
  mockPathname = pathname;
  const stores = buildSampleStores(TODAY);
  const user = userEvent.setup();
  render(
    <ShopProvider initialStores={stores} today={TODAY}>
      <AppShellChrome>{node}</AppShellChrome>
    </ShopProvider>,
  );
  return { user, stores };
}

describe("TopNav & multi-route navigation", () => {
  beforeEach(() => {
    window.localStorage.clear();
    document.documentElement.lang = "en";
    document.documentElement.dataset.theme = "light";
  });

  it("renders all 6 nav links with aria-current on the active route and live AI Triage badge", () => {
    const { stores } = renderRoute("/triage", <TriageView />);
    const nav = screen.getByRole("navigation", { name: "Primary navigation" });

    const expected = [
      ["Overview", "/"],
      ["Inventory", "/inventory"],
      ["AI Triage", "/triage"],
      ["Promo Studio", "/promo"],
      ["Reports", "/reports"],
      ["Settings", "/settings"],
    ] as const;

    for (const [label, href] of expected) {
      const link = within(nav).getByRole("link", { name: new RegExp(`^${label}`) });
      expect(link).toHaveAttribute("href", href);
    }

    const triageLink = within(nav).getByRole("link", { name: /AI Triage/ });
    expect(triageLink).toHaveAttribute("aria-current", "page");

    const assessment = assessStore(stores[0], TODAY);
    const liveUrgent =
      assessment.counts.expired +
      assessment.counts.expiring +
      assessment.counts.deadStock +
      assessment.counts.lowStock;
    expect(within(triageLink).getByText(String(liveUrgent))).toBeInTheDocument();
  });

  it("supports keyboard ArrowRight and End navigation across nav links", async () => {
    const { user } = renderRoute("/", <OverviewView />);
    const nav = screen.getByRole("navigation", { name: "Primary navigation" });
    const overviewLink = within(nav).getByRole("link", { name: "Overview" });
    overviewLink.focus();

    await user.keyboard("{ArrowRight}");
    expect(within(nav).getByRole("link", { name: "Inventory" })).toHaveFocus();

    await user.keyboard("{End}");
    expect(within(nav).getByRole("link", { name: "Settings" })).toHaveFocus();
  });

  it("switches languages (EN / HI / MR) and persists choice in localStorage", async () => {
    const { user } = renderRoute("/", <OverviewView />);
    await user.click(screen.getByRole("button", { name: /Hindi/ }));

    expect(window.localStorage.getItem("shopaged-lang")).toBe("hi");
    expect(document.documentElement.lang).toBe("hi");
    expect(screen.getByRole("link", { name: "सारांश" })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /Marathi/ }));
    expect(window.localStorage.getItem("shopaged-lang")).toBe("mr");
    expect(screen.getByRole("link", { name: "आढावा" })).toBeInTheDocument();
  });

  it("switches between Demo and My Shop, persisting mode and hiding the 0 badge", async () => {
    const { user } = renderRoute("/", <OverviewView />);
    const nav = screen.getByRole("navigation", { name: "Primary navigation" });

    expect(within(nav).getByText("10")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "My Shop" }));
    expect(window.localStorage.getItem("shopaged-mode")).toBe("myshop");
    expect(screen.getByText("Your live shop ledger is empty")).toBeInTheDocument();
    expect(nav.querySelector(".nav-count-badge")).toBeNull();
  });

  it("persists dark/light theme selection across toggles", async () => {
    const { user } = renderRoute("/", <OverviewView />);
    await user.click(screen.getByRole("button", { name: "Switch to dark mode" }));
    expect(window.localStorage.getItem("shopaged-theme")).toBe("dark");
    expect(document.documentElement.dataset.theme).toBe("dark");
  });

  it("renders dedicated Inventory, Promo, Reports, and Settings route views", () => {
    renderRoute("/inventory", <InventoryView />);
    expect(
      screen.getByRole("heading", { level: 1, name: "Inventory management" }),
    ).toBeInTheDocument();

    renderRoute("/promo", <PromoView />);
    expect(screen.getByRole("heading", { level: 1, name: "Promo Studio" })).toBeInTheDocument();

    renderRoute("/reports", <ReportsView />);
    expect(
      screen.getByRole("heading", { level: 1, name: "Stock & risk reports" }),
    ).toBeInTheDocument();

    renderRoute("/settings", <SettingsView />);
    expect(screen.getByRole("heading", { level: 1, name: "Shop settings" })).toBeInTheDocument();
  });
});
