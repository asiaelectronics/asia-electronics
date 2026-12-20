import { Await } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { rememberProducts } from "@/services/catalog";
import type { Product } from "@/lib/types";

/**
 * Shows products sent with the page until the browser has the full catalogue.
 * The rest of the page never waits for them.
 */
export function FirstProducts<T>({
  promise,
  getProducts,
  fallback,
  children,
}: {
  promise: Promise<T | null> | undefined;
  getProducts: (value: T) => Product[];
  fallback: ReactNode;
  children: (value: T) => ReactNode;
}) {
  if (!promise) return <>{fallback}</>;
  return (
    <Await promise={promise} fallback={fallback || <span hidden />}>
      {(value) => {
        if (!value) return <>{fallback}</>;
        // The cart looks products up by id, so they must be known before they're shown.
        rememberProducts(getProducts(value));
        return <>{children(value)}</>;
      }}
    </Await>
  );
}
