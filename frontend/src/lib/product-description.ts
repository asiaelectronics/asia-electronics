import type { Product } from "@/lib/types";
import { formatLKR } from "@/lib/format";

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

/** Google shortens search-result snippets to roughly this many characters. */
export const SNIPPET_LENGTH = 160;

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
> &
  Partial<Pick<Product, "specs">>;

type SnippetSource = DescriptionSource &
  Partial<Pick<Product, "priceCents" | "stock" | "showPrice" | "showAvailability">>;

/** Product name, plus brand and model when the name doesn't already say them. */
function productHeading(product: DescriptionSource): string {
  const name = product.name.trim().replace(/\s+/g, " ");
  const brand = (product.brand ?? "").trim();
  const model = (product.model ?? "").trim();
  let heading = name;
  if (brand && brand.toLowerCase() !== "generic" && !compact(name).includes(compact(brand))) {
    heading += ` by ${brand}`;
  }
  if (model && model.toLowerCase() !== "standard" && !compact(name).includes(compact(model))) {
    heading += ` (${model})`;
  }
  return heading;
}

/** "Electronic Components › Resistor", or whichever of the two is known. */
function categoryPath(product: DescriptionSource, categoryName?: string | null): string {
  const category = (categoryName ?? "").trim();
  const subcategory = (product.subcategory ?? "").trim();
  if (category && subcategory && compact(subcategory) !== compact(category)) {
    return `${category} › ${subcategory}`;
  }
  return category || subcategory;
}

function ensurePeriod(text: string): string {
  return /[.!?…]$/.test(text) ? text : `${text}.`;
}

/**
 * Builds a unique, factual description from the fields the owner already
 * enters (name, brand, model, category, subcategory, SKU, condition). Used as
 * the visible text and the product data when no description was written.
 */
export function buildProductDescription(
  product: DescriptionSource,
  categoryName?: string | null,
): string {
  const sentences = [`${productHeading(product)}, available at Asia Electronics, Sri Lanka.`];
  const path = categoryPath(product, categoryName);
  if (path) sentences.push(`Category: ${path}.`);
  const condition = String(product.specs?.["Condition"] ?? "").trim();
  if (condition) sentences.push(`Condition: ${condition}.`);
  if (product.sku?.trim()) sentences.push(`SKU ${product.sku.trim()}.`);
  sentences.push("Order online or request a quotation on WhatsApp.");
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

/** Section labels in owner-written text that say nothing on their own. */
const HEADING_LINES = new Set([
  "description",
  "product details",
  "product description",
  "highlights",
  "features",
  "key features",
  "specification",
  "specifications",
  "overview",
]);

/**
 * Removes the product name from the start of a line, since the snippet
 * already begins with it ("RF-H8 … Station, 4-Channel Memory" → "4-Channel
 * Memory"). Letters, digits and spacing are compared loosely.
 */
function withoutLeadingName(line: string, name: string): string {
  const target = compact(name);
  if (!target) return line;
  let seen = "";
  for (let i = 0; i < line.length; i++) {
    seen += compact(line[i]);
    if (seen === target) return line.slice(i + 1).replace(/^[\s,;:.–-]+/, "");
    if (!target.startsWith(seen)) return line;
  }
  return line;
}

/**
 * The opening of an owner-written description as one plain line: line
 * breaks, numbering and section labels removed, and a leading repeat of the
 * product name dropped.
 */
function ownerSummary(description: string, name: string): string {
  const lines = description
    .split(/\r?\n/)
    .map((line) =>
      line
        .replace(/^\s*(?:[-•*]|\d+[.)])\s*/, "")
        .replace(/:\?/g, ":")
        .replace(/\s+([,;:.])/g, "$1")
        .replace(/\s+/g, " ")
        .trim(),
    )
    .filter((line) => line && !HEADING_LINES.has(line.toLowerCase().replace(/:$/, "")))
    .map((line) => withoutLeadingName(line, name))
    .filter(Boolean);
  return lines
    .map((line) => line.replace(/[.,;:]+$/, ""))
    .join(", ")
    .trim();
}

/** A cut-down detail shorter than this says too little to be worth showing. */
const MIN_DETAIL = 40;

/** Cuts text at a word boundary so it fits in `max` characters, adding "…". */
function fitTo(text: string, max: number): string {
  if (text.length <= max) return text;
  const cut = text.slice(0, max - 1);
  const lastSpace = cut.lastIndexOf(" ");
  return `${cut.slice(0, lastSpace > 0 ? lastSpace : cut.length).replace(/[\s,;:–-]+$/, "")}…`;
}

/**
 * The short text for Google's search result and link previews.
 *
 * Search Console shows people look for model numbers and "<product> price in
 * sri lanka", so the snippet leads with the product, its price and Sri Lanka,
 * then adds a page-specific detail and availability. Only facts the product
 * page itself shows are used: the price only when it is displayed, the stock
 * status only when availability is displayed.
 */
export function productMetaDescription(
  product: SnippetSource,
  categoryName?: string | null,
): string {
  const heading = productHeading(product);
  const showPrice = product.showPrice !== false && (product.priceCents ?? 0) > 0;
  const lead = showPrice
    ? `${heading} – ${formatLKR(product.priceCents ?? 0)} in Sri Lanka at Asia Electronics.`
    : `${heading} in Sri Lanka at Asia Electronics.`;

  const detail = isPlaceholderDescription(product.description)
    ? categoryPath(product, categoryName)
    : ownerSummary(product.description, product.name);

  const tailParts: string[] = [];
  if (product.showAvailability !== false && typeof product.stock === "number") {
    tailParts.push(product.stock > 0 ? "In stock." : "Out of stock.");
  }
  tailParts.push("Order online or on WhatsApp.");

  // Fill the snippet in order of usefulness: lead, detail, then the rest. A
  // detail that must be cut ends the snippet, so it never reads "…cut… In
  // stock."; one that would be cut to a scrap is left out instead.
  let text = lead;
  const roomForDetail = SNIPPET_LENGTH - text.length - 1;
  const fullDetail = detail ? ensurePeriod(detail) : "";
  if (fullDetail && fullDetail.length <= roomForDetail) {
    text += ` ${fullDetail}`;
  } else if (fullDetail && roomForDetail >= MIN_DETAIL) {
    return `${text} ${fitTo(fullDetail, roomForDetail)}`;
  }
  for (const part of tailParts) {
    if (text.length + 1 + part.length <= SNIPPET_LENGTH) text += ` ${part}`;
  }
  return text;
}

/** Page title: product name first, then the site name, as Google recommends. */
export function productTitle(name: string): string {
  return `${name.trim().replace(/\s+/g, " ")} | Asia Electronics`;
}
