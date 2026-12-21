import { Suspense, use, type ReactNode } from "react";

type Props<T> = {
  /** The browser's own up-to-date value, once it has it. */
  live: T | undefined;
  /** The value the server sent with the page; only read while `live` is missing. */
  promise: Promise<T | null> | undefined;
  /** Same size as the finished content, so nothing moves when it arrives. */
  fallback: ReactNode;
  children: (value: T) => ReactNode;
};

/**
 * Shows what the server sent with the page, then the browser's own value, from
 * the same component, so the switch never rebuilds or moves that part of the page.
 */
export function Streamed<T>(props: Props<T>) {
  return (
    <Suspense fallback={props.fallback}>
      <StreamedValue {...props} />
    </Suspense>
  );
}

function StreamedValue<T>({ live, promise, fallback, children }: Props<T>) {
  // `use` may be called conditionally, unlike other hooks.
  const value = live !== undefined ? live : promise ? use(promise) : null;
  return <>{value === null ? fallback : children(value)}</>;
}
