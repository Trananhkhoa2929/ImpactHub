import type { Campaign } from "@/lib/data";
export const artwork = (c: Pick<Campaign, "title" | "category">) =>
  "/photos/" +
  (c.title.toLowerCase().includes("winter")
    ? "winter"
    : c.title.toLowerCase().includes("meals")
      ? "meals"
      : c.title.toLowerCase().includes("books")
        ? "books"
        : (
            {
              Environment: "environment",
              Education: "education",
              "Disaster relief": "disaster",
              Health: "health",
              Animals: "animals",
            } as Record<string, string>
          )[c.category] || "hero") +
  ".webp";
export const BLUR =
  "data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 8 8%22%3E%3Crect width=%228%22 height=%228%22 fill=%22%23e0eade%22/%3E%3C/svg%3E";
export const pct = (c: Pick<Campaign, "goal" | "raised">) => Math.floor((100 * c.raised) / Math.max(1, c.goal));
// UC-17 E2: without a valid goal and total there is no percentage to show.
export const hasProgress = (c: Pick<Campaign, "goal" | "raised">) =>
  Number.isFinite(c.goal) && c.goal > 0 && Number.isFinite(c.raised) && c.raised >= 0;
export const avatar = (name: string) =>
  name
    .split(" ")
    .slice(-2)
    .map((x) => x.charAt(0))
    .join("")
    .toUpperCase();

// A calendar date (YYYY-MM-DD) without a time zone shift.
export function formatDate(value: string) {
  const d = new Date(value + "T00:00:00Z");
  return Number.isNaN(d.getTime())
    ? value
    : new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeZone: "UTC" }).format(d);
}
export function formatDateTime(value: string) {
  const d = new Date(value);
  return Number.isNaN(d.getTime())
    ? value
    : new Intl.DateTimeFormat("en-GB", {
        dateStyle: "medium",
        timeStyle: "short",
        timeZone: "Asia/Ho_Chi_Minh",
      }).format(d);
}
// Short age of a post in a list: now, 5m, 3h, 2d; the date after a week.
export function timeAgo(value: string) {
  const d = new Date(value),
    minutes = Math.floor((Date.now() - d.getTime()) / 60000);
  if (Number.isNaN(minutes)) return value;
  return minutes < 1
    ? "now"
    : minutes < 60
      ? minutes + "m"
      : minutes < 1440
        ? Math.floor(minutes / 60) + "h"
        : minutes < 10080
          ? Math.floor(minutes / 1440) + "d"
          : formatDate(d.toISOString().slice(0, 10));
}
