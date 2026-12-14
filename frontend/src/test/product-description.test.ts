import { describe, expect, it } from "vitest";
import {
  buildProductDescription,
  isPlaceholderDescription,
  productDescription,
} from "@/lib/product-description";

const resistor = {
  name: "0.22 OHM 2W RESISTOR",
  sku: "307294",
  brand: "Generic",
  model: "Standard",
  category: "electronic-components",
  subcategory: "Resistor",
  description: "High-quality electronics and repair part.",
};

describe("product descriptions", () => {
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
        "Category: Electronic Components › Resistor. SKU 307294. " +
        "Request a quotation online or on WhatsApp.",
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
    const written = {
      ...resistor,
      description: "  Low-value power resistor for audio circuits.  ",
    };
    expect(productDescription(written, "Electronic Components")).toBe(
      "Low-value power resistor for audio circuits.",
    );
  });

  it("falls back gracefully when the category name is unknown", () => {
    const text = buildProductDescription({ ...resistor, subcategory: undefined }, undefined);
    expect(text).toBe(
      "0.22 OHM 2W RESISTOR, available at Asia Electronics, Sri Lanka. SKU 307294. " +
        "Request a quotation online or on WhatsApp.",
    );
  });
});
