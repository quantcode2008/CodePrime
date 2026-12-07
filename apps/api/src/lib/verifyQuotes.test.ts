import { describe, expect, it } from "vitest";
import type { BriefItem } from "@briefready/shared";
import { verifyBriefItemQuotes } from "@/lib/verifyQuotes.js";

describe("verifyBriefItemQuotes", () => {
  it("keeps exact substring matches intact with zero demotions", () => {
    const original = "We need a bakery website with online ordering by May 10.";
    const items: BriefItem[] = [
      {
        id: "item-1",
        category: "deliverable",
        label: "Bakery website",
        value: "Website for a bakery",
        status: "confirmed",
        quote: "bakery website",
        note: null,
      },
      {
        id: "item-2",
        category: "feature",
        label: "Online ordering",
        value: "Customers can order online",
        status: "unclear",
        quote: "online ordering",
        note: "Payment method is not specified.",
      },
    ];

    const result = verifyBriefItemQuotes(original, items);
    expect(result.demotedCount).toBe(0);
    expect(result.items).toHaveLength(2);
    expect(result.items[0]?.status).toBe("confirmed");
    expect(result.items[1]?.status).toBe("unclear");
  });

  it("matches quotes across whitespace and case differences", () => {
    const original = "We need a\n  booking   portal\tfor our dental clinic.";
    const items: BriefItem[] = [
      {
        id: "item-1",
        category: "deliverable",
        label: "Booking portal",
        value: "Dental clinic booking portal",
        status: "confirmed",
        quote: "BOOKING PORTAL FOR OUR DENTAL CLINIC",
        note: null,
      },
    ];

    const result = verifyBriefItemQuotes(original, items);
    expect(result.demotedCount).toBe(0);
    expect(result.items).toHaveLength(1);
    expect(result.items[0]?.status).toBe("confirmed");
  });

  it("demotes a fabricated quote on a confirmed item when keyword support exists, and drops unsupported fabricated items", () => {
    const original = "We need a bakery website with online ordering.";
    const items: BriefItem[] = [
      {
        id: "item-1",
        category: "feature",
        label: "Online ordering",
        value: "Customers place bakery orders online",
        status: "confirmed",
        quote: "Stripe one-click checkout flow", // fabricated quote, but 'online'/'ordering' supported
        note: null,
      },
      {
        id: "item-2",
        category: "constraint",
        label: "SAP ERP integration",
        value: "Connect to SAP ERP",
        status: "confirmed",
        quote: "integrate with SAP ERP", // completely unsupported fabrication
        note: null,
      },
    ];

    const result = verifyBriefItemQuotes(original, items);
    expect(result.demotedCount).toBe(2);
    expect(result.items).toHaveLength(1);
    expect(result.items[0]?.id).toBe("item-1");
    expect(result.items[0]?.status).toBe("unclear");
    expect(result.items[0]?.quote).toBe(
      "We need a bakery website with online ordering.",
    );
    expect(result.items[0]?.note).toContain("Demoted from confirmed");
  });

  it("drops confirmed and unclear items that have a missing or blank quote", () => {
    const original = "We need a bakery website with online ordering.";
    const items: BriefItem[] = [
      {
        id: "item-1",
        category: "deliverable",
        label: "Bakery website",
        value: "Website for a bakery",
        status: "confirmed",
        quote: null,
        note: null,
      },
      {
        id: "item-2",
        category: "feature",
        label: "Online ordering",
        value: "Order online",
        status: "unclear",
        quote: "   ",
        note: "Blank quote",
      },
      {
        id: "item-3",
        category: "budget",
        label: "Budget",
        value: "To be confirmed",
        status: "missing",
        quote: "should be stripped",
        note: "Not stated.",
      },
    ];

    const result = verifyBriefItemQuotes(original, items);
    expect(result.demotedCount).toBe(2);
    expect(result.items).toHaveLength(1);
    expect(result.items[0]).toEqual({
      id: "item-3",
      category: "budget",
      label: "Budget",
      value: "To be confirmed",
      status: "missing",
      quote: null,
      note: "Not stated.",
    });
  });
});
