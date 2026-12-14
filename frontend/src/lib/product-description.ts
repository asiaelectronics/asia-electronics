import type { Product } from "@/lib/types";

/**
 * Text the admin tools save when a product is created without a description.
 * Showing these to Google makes hundreds of product pages look identical, so
 * they are treated the same as an empty description.
 */
const PLACEHOLDER_DESCRIPTIONS = new Set(
  [
    "High-quality electronics and repair part.",
    "Imported product item",
    "Quality electronic component backed by Asia Electronics warranty.",
  ].map((text) => text.toLowerCase()),
);

export function isPlaceholderDescription(description: string | null | undefined): boolean {
  const text = (description ?? "").trim();
  return text === "" || PLACEHOLDER_DESCRIPTIONS.has(text.toLowerCase());
}

function compact(value: string | null | undefined): string {
  return (value ?? "").toLowerCase().replace(/[^a-z0-9]/g, "");
}

type DescriptionSource = Pick<
  Product,
  "name" | "sku" | "brand" | "model" | "category" | "subcategory" | "description"
>;

/**
 * Builds a unique, factual description from the fields the owner already
 * enters (name, brand, model, category, subcategory, SKU). The most useful
 * words come first because Google shortens long descriptions.
 */
export function buildProductDescription(
  product: DescriptionSource,
  categoryName?: string | null,
): string {
  const name = product.name.trim();
  const brand = (product.brand ?? "").trim();
  const model = (product.model ?? "").trim();
  const category = (categoryName ?? "").trim();
  const subcategory = (product.subcategory ?? "").trim();

  let heading = name;
  if (brand && brand.toLowerCase() !== "generic" && !compact(name).includes(compact(brand))) {
    heading += ` by ${brand}`;
  }
  if (model && model.toLowerCase() !== "standard" && !compact(name).includes(compact(model))) {
    heading += ` (${model})`;
  }

  const sentences = [`${heading}, available at Asia Electronics, Sri Lanka.`];
  if (category && subcategory && compact(subcategory) !== compact(category)) {
    sentences.push(`Category: ${category} › ${subcategory}.`);
  } else if (category || subcategory) {
    sentences.push(`Category: ${category || subcategory}.`);
  }
  if (product.sku?.trim()) sentences.push(`SKU ${product.sku.trim()}.`);
  sentences.push("Request a quotation online or on WhatsApp.");

  return sentences.join(" ");
}

/** The owner's own description when there is one, otherwise a generated one. */
export function productDescription(
  product: DescriptionSource,
  categoryName?: string | null,
): string {
  return isPlaceholderDescription(product.description)
    ? buildProductDescription(product, categoryName)
    : product.description.trim();
}
