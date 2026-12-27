import { formatNumber } from "./i18n/format.ts";

const percent = (share: number) =>
  formatNumber(share, undefined, {
    style: "percent",
    maximumFractionDigits: 0,
  });

/**
 * A part of a whole, as a percentage to read at a glance. A part under one
 * percent says so rather than print as none of it, and one short of the whole
 * never prints as all of it.
 */
export function formatShare(part: number, whole: number): string {
  if (part === 0) return percent(0);
  if (part === whole) return percent(1);
  const share = part / whole;
  if (share < 0.01) return `<${percent(0.01)}`;
  if (share > 0.99) return `>${percent(0.99)}`;
  return percent(share);
}
