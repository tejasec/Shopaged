import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import Dashboard from "@/components/Dashboard";
import { addDaysISO } from "@/lib/date";
import { buildSampleStores } from "@/lib/sample-data";

const TODAY = "2026-11-29";

function setup() {
  const user = userEvent.setup();
  render(<Dashboard initialStores={buildSampleStores(TODAY)} today={TODAY} />);
  return { user };
}

const IMPORT_HEADER =
  "name,category,unit,stock,unit_cost,price,expiry_date,units_sold_30d,days_since_last_sale,lead_time_days,batch_code";

function importCsv(): string {
  return [
    IMPORT_HEADER,
    `Imported Milk,Dairy,packs,8,40,50,${addDaysISO(TODAY, 2)},60,0,2,IM-1`,
    `Imported Bread,Bakery,loaves,4,25,40,${addDaysISO(TODAY, 3)},30,0,2,IB-1`,
  ].join("\n");
}

describe("Shopaged dashboard", () => {
  it("renders the hero, KPIs, triage queue and promo studio", () => {
    setup();
    expect(
      screen.getByRole("heading", { level: 1, name: /Your shop, triaged before lunch/i }),
    ).toBeInTheDocument();
    expect(screen.getByText("Value at risk")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Today's triage" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Promo studio" })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: /All items/ })).toHaveAttribute(
      "aria-selected",
      "true",
    );
  });

  it("filters by tab and searches within the queue", async () => {
    const { user } = setup();
    await user.click(screen.getByRole("tab", { name: /Expiring/ }));
    expect(screen.getByRole("tab", { name: /Expiring/ })).toHaveAttribute(
      "aria-selected",
      "true",
    );

    const panel = screen.getByRole("tabpanel");
    expect(within(panel).getByText("Amul Taaza Toned Milk 1L")).toBeInTheDocument();
    expect(within(panel).queryByText("Fortune Sunflower Oil 1L")).not.toBeInTheDocument();

    await user.click(screen.getByRole("tab", { name: /All items/ }));
    await user.type(screen.getByLabelText(/Search products, categories or batches/i), "milk");
    expect(within(panel).getByText("Amul Taaza Toned Milk 1L")).toBeInTheDocument();
    expect(within(panel).queryByText("Fortune Sunflower Oil 1L")).not.toBeInTheDocument();
  });

  it("supports arrow-key tab navigation", async () => {
    const { user } = setup();
    const expiring = screen.getByRole("tab", { name: /Expiring/ });
    expiring.focus();
    await user.keyboard("{ArrowRight}");
    expect(screen.getByRole("tab", { name: /Dead stock/ })).toHaveAttribute(
      "aria-selected",
      "true",
    );
  });

  it("copies the WhatsApp message and announces it", async () => {
    const { user } = setup();
    const writeText = vi.spyOn(navigator.clipboard, "writeText").mockResolvedValue(undefined);

    await user.click(screen.getByRole("button", { name: "Copy message" }));

    expect(writeText).toHaveBeenCalledTimes(1);
    expect(String(writeText.mock.calls[0][0])).toContain("Anand Kirana & Fresh");
    expect(await screen.findByText(/Message copied/)).toBeInTheDocument();
  });

  it("switches to the print poster and calls print", async () => {
    const { user } = setup();
    await user.click(screen.getByRole("button", { name: "In-store poster" }));
    expect(screen.getByText(/A4 preview/i)).toBeInTheDocument();
    expect(
      screen.getByRole("img", { name: /QR code to reserve at Anand Kirana/i }),
    ).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Print poster" }));
    expect(window.print).toHaveBeenCalledTimes(1);
  });

  it("supports Hinglish tone, supplier restock WhatsApp order, and Quick Add paper slip", async () => {
    const { user } = setup();
    const writeText = vi.spyOn(navigator.clipboard, "writeText").mockResolvedValue(undefined);

    await user.selectOptions(screen.getByLabelText("Tone"), "hinglish");
    const waPreview = screen.getByRole("group", { name: "WhatsApp message preview" });
    expect(within(waPreview).getByText(/Aaj ki taaza neighborhood deal/)).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Copy order" }));
    expect(writeText).toHaveBeenCalled();
    expect(String(writeText.mock.calls.at(-1)?.[0])).toContain("Restock Order");

    await user.click(screen.getByRole("button", { name: "Import CSV" }));
    await user.click(screen.getByRole("button", { name: "Quick add" }));
    await user.type(screen.getByLabelText("Product name"), "Quick Paneer 200g");
    await user.click(screen.getByRole("button", { name: "Add to triage" }));

    expect(await screen.findByText(/Added Quick Paneer 200g/i)).toBeInTheDocument();
    expect(
      within(screen.getByRole("tabpanel")).getByText("Quick Paneer 200g"),
    ).toBeInTheDocument();
  });

  it("toggles dark mode from the top-right button", async () => {
    const { user } = setup();
    const toggle = screen.getByRole("button", { name: "Switch to dark theme" });
    expect(toggle).toHaveAttribute("aria-pressed", "false");

    await user.click(toggle);
    expect(document.documentElement.dataset.theme).toBe("dark");
    expect(screen.getByRole("button", { name: "Switch to light theme" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );

    await user.click(screen.getByRole("button", { name: "Switch to light theme" }));
    expect(document.documentElement.dataset.theme).toBe("light");
  });

  it("deletes any item from the triage queue via its delete button", async () => {
    const { user } = setup();
    const panel = screen.getByRole("tabpanel");
    expect(within(panel).getByText("Amul Taaza Toned Milk 1L")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Delete Amul Taaza Toned Milk 1L" }));
    expect(
      await screen.findByText("Removed Amul Taaza Toned Milk 1L from triage."),
    ).toBeInTheDocument();
    expect(within(panel).queryByText("Amul Taaza Toned Milk 1L")).not.toBeInTheDocument();
  });

  it("records quick sales (-1) and restocks (+5) directly from queue rows", async () => {
    const { user } = setup();
    await user.click(
      screen.getByRole("button", { name: "Record 1 sold for Amul Taaza Toned Milk 1L" }),
    );
    expect(await screen.findByText(/Sold 1 Amul Taaza Toned Milk 1L/i)).toBeInTheDocument();

    await user.click(
      screen.getByRole("button", { name: "Restock 5 units of Amul Taaza Toned Milk 1L" }),
    );
    expect(
      await screen.findByText(/Restocked \+5 Amul Taaza Toned Milk 1L/i),
    ).toBeInTheDocument();
  });

  it("supports margin protection, editable WhatsApp copy, PNG download, and paste bill import", async () => {
    const { user } = setup();
    expect(screen.getByText(/Shelf health/)).toBeInTheDocument();
    expect(screen.getByText(/Est\. recoverable/)).toBeInTheDocument();

    fireEvent.change(screen.getByRole("slider", { name: /Offer depth/i }), {
      target: { value: "40" },
    });
    const protectBtn = await screen.findByRole("button", { name: "Protect cost" });
    await user.click(protectBtn);
    expect(screen.getByRole("button", { name: "Allow deep cut" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );

    const editor = screen.getByLabelText("Edit WhatsApp promotion copy") as HTMLTextAreaElement;
    await user.type(editor, "\nCall before 8 PM!");
    expect(editor.value).toContain("Call before 8 PM!");
    await user.click(screen.getByRole("button", { name: "Use template instead" }));
    expect(editor.value).not.toContain("Call before 8 PM!");

    await user.click(screen.getByRole("button", { name: "In-store poster" }));
    await user.click(screen.getByRole("button", { name: "Download PNG poster" }));
    expect(await screen.findByText(/Poster PNG downloaded/i)).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Import CSV" }));
    await user.click(screen.getByRole("button", { name: "Paste bill" }));
    await user.type(
      screen.getByLabelText(/Paste WhatsApp stock list or CSV rows/i),
      "Fresh Paneer 200g, 10, 95\nCurd Cup 400g, 8, 40",
    );
    expect(await screen.findByText("2 products ready to triage.")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Apply 2 products" }));
    expect(
      await screen.findByText("2 products imported. Triage refreshed."),
    ).toBeInTheDocument();
  });

  it("switches demo shops and resets the queue", async () => {
    const { user } = setup();
    await user.selectOptions(screen.getByLabelText("Demo shop"), "bakery");
    expect(screen.getAllByText(/Small-batch bakes/).length).toBeGreaterThan(0);
    expect(screen.getByRole("tab", { name: /All items/ })).toHaveAttribute(
      "aria-selected",
      "true",
    );
  });

  it("opens the import dialog, applies a CSV and refreshes the triage", async () => {
    const { user } = setup();
    await user.click(screen.getByRole("button", { name: "Import CSV" }));
    const dialog = screen.getByRole("dialog") as HTMLDialogElement;
    expect(dialog.open).toBe(true);
    expect(
      within(dialog).getByRole("heading", { name: "Import today's stock" }),
    ).toBeInTheDocument();

    const input = screen.getByLabelText(/Choose a CSV file/i) as HTMLInputElement;
    fireEvent.change(input, {
      target: { files: [new File([importCsv()], "stock.csv", { type: "text/csv" })] },
    });

    expect(await screen.findByText("2 products ready to triage.")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Apply 2 products" }));
    expect(
      await screen.findByText("2 products imported. Triage refreshed."),
    ).toBeInTheDocument();
    expect(dialog.open).toBe(false);
  });

  it("exposes a skip link, live region and labelled tabs", () => {
    setup();
    expect(screen.getByRole("link", { name: "Skip to main content" })).toHaveAttribute(
      "href",
      "#main",
    );
    expect(screen.getByRole("main")).toBeInTheDocument();
    expect(document.querySelector(".toast-region")).toHaveAttribute("aria-live", "polite");
    expect(
      screen.getByRole("tablist", { name: "Filter inventory by triage status" }),
    ).toBeInTheDocument();
  });
});
