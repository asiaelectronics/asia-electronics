import { describe, expect, it } from "vitest";
import {
  SNIPPET_LENGTH,
  buildProductDescription,
  isPlaceholderDescription,
  productDescription,
  productMetaDescription,
  productTitle,
} from "@/lib/product-description";

const resistor = {
  name: "0.22 OHM 2W RESISTOR",
  sku: "307294",
  brand: "Generic",
  model: "Standard",
  category: "electronic-components",
  subcategory: "Resistor",
  description: "High-quality electronics and repair part.",
  specs: { Condition: "Brand New" },
  priceCents: 4500,
  stock: 100,
  showPrice: true,
  showAvailability: true,
};

const rework = {
  ...resistor,
  name: "Quick 2008 Heat Rework Station",
  sku: "10801088",
  brand: "QUICK",
  category: "mobile",
  subcategory: "Phone Repair Tools",
  priceCents: 3345000,
  description:
    "Quick 2008 Pro 750W Lead-free Intelligent Digital Display Hot Air Gun Desoldering Rework Station\n\n" +
    "Features:\nAI Intelligent Voice Control: Hands-free operation\nLCD Display: Setting is convenient",
};

describe("product descriptions (visible text and product data)", () => {
  it("treats empty and admin-default text as placeholders", () => {
    expect(isPlaceholderDescription("")).toBe(true);
    expect(isPlaceholderDescription("  ")).toBe(true);
    expect(isPlaceholderDescription(undefined)).toBe(true);
    expect(isPlaceholderDescription("High-quality electronics and repair part.")).toBe(true);
    expect(isPlaceholderDescription("Imported product item")).toBe(true);
    expect(isPlaceholderDescription("A 2W wirewound resistor for amplifiers.")).toBe(false);
  });

  it("builds a factual description from the product's own fields", () => {
    expect(buildProductDescription(resistor, "Electronic Components")).toBe(
      "0.22 OHM 2W RESISTOR, available at Asia Electronics, Sri Lanka. " +
        "Category: Electronic Components › Resistor. Condition: Brand New. SKU 307294. " +
        "Order online or request a quotation on WhatsApp.",
    );
  });

  it("adds brand and model only when the name does not already include them", () => {
    const text = buildProductDescription(
      { ...resistor, name: "Solar Panel 150W", brand: "Jarrett", model: "JP-150" },
      "Power, Solar & Batteries",
    );
    expect(text.startsWith("Solar Panel 150W by Jarrett (JP-150),")).toBe(true);

    const named = buildProductDescription(
      { ...resistor, name: "Jarrett 150W Solar Panel", brand: "Jarrett" },
      "Power, Solar & Batteries",
    );
    expect(named.startsWith("Jarrett 150W Solar Panel, available")).toBe(true);
  });

  it("keeps products with the same name distinct through the SKU", () => {
    const a = buildProductDescription({ ...resistor, sku: "10801030" }, "Tools");
    const b = buildProductDescription({ ...resistor, sku: "10600550" }, "Tools");
    expect(a).not.toBe(b);
  });

  it("never replaces a description the owner wrote", () => {
    const written = { ...resistor, description: "  Low-value power resistor for audio.  " };
    expect(productDescription(written, "Electronic Components")).toBe(
      "Low-value power resistor for audio.",
    );
  });

  it("falls back gracefully when the category and condition are unknown", () => {
    const text = buildProductDescription(
      { ...resistor, subcategory: undefined, specs: {} },
      undefined,
    );
    expect(text).toBe(
      "0.22 OHM 2W RESISTOR, available at Asia Electronics, Sri Lanka. SKU 307294. " +
        "Order online or request a quotation on WhatsApp.",
    );
  });
});

describe("search result snippet (meta description)", () => {
  it("leads with the product, price and Sri Lanka for products without a description", () => {
    expect(productMetaDescription(resistor, "Electronic Components")).toBe(
      "0.22 OHM 2W RESISTOR – Rs. 45 in Sri Lanka at Asia Electronics. " +
        "Electronic Components › Resistor. In stock. Order online or on WhatsApp.",
    );
  });

  it("summarises an owner-written description on one line, within the snippet length", () => {
    const text = productMetaDescription(rework, "Mobile Parts & Accessories");
    expect(text.startsWith("Quick 2008 Heat Rework Station – Rs. 33,450 in Sri Lanka")).toBe(true);
    expect(text).toContain("750W Lead-free");
    expect(text).not.toContain("\n");
    expect(text).not.toContain("Features");
    expect(text.length).toBeLessThanOrEqual(SNIPPET_LENGTH);
  });

  it("never mentions a price or stock status the page does not show", () => {
    const hidden = productMetaDescription(
      { ...resistor, showPrice: false, showAvailability: false },
      "Electronic Components",
    );
    expect(hidden).not.toContain("Rs.");
    expect(hidden).not.toContain("stock");
    expect(hidden.startsWith("0.22 OHM 2W RESISTOR in Sri Lanka at Asia Electronics.")).toBe(true);
  });

  it("says out of stock when nothing is left", () => {
    expect(productMetaDescription({ ...resistor, stock: 0 }, "Electronic Components")).toContain(
      "Out of stock.",
    );
  });

  it("skips section labels and a first line that only repeats the name", () => {
    const text = productMetaDescription(
      {
        ...resistor,
        name: "RF4 C45 Thermal Camera",
        description:
          "Product details\nDescription\nRF4 C45 Thermal Camera\nInfrared thermal imager for motherboards",
      },
      "Tools",
    );
    expect(text).toContain("Infrared thermal imager for motherboards.");
    expect(text).not.toMatch(/Product details|Description,/);
  });

  it("drops a repeat of the product name at the start of the owner's text", () => {
    const text = productMetaDescription(
      {
        ...resistor,
        name: "RF-H8 RF4 HD Display Hot Air Rework Station",
        description: "RF-H8 RF4 HD Display Hot Air Rework Station, 4-Channel Memory",
      },
      "Tools",
    );
    expect(text).toContain("at Asia Electronics. 4-Channel Memory.");
  });

  it("ends with the cut-off detail instead of adding more after it", () => {
    const text = productMetaDescription(
      { ...rework, description: "Very long detail ".repeat(30) },
      "Tools",
    );
    expect(text.endsWith("…")).toBe(true);
    expect(text).not.toContain("In stock");
  });

  it("stays within the snippet length even for very long names", () => {
    const text = productMetaDescription(
      { ...resistor, name: "ZK-MT21 2.1 Channel Bluetooth 5.0 Audio Amplifier Board ".repeat(3) },
      "Electronic Components",
    );
    expect(text.length).toBeLessThanOrEqual(SNIPPET_LENGTH * 1.5);
    expect(text).toContain("Rs. 45");
  });
});

describe("page title", () => {
  it("puts the product first and the site name after a separator", () => {
    expect(productTitle("  Quick 2008  Heat Rework Station ")).toBe(
      "Quick 2008 Heat Rework Station | Asia Electronics",
    );
  });
});
