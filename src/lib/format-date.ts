// Writes a post's date for people to read: "2026-04-24" becomes "April 24, 2026".
//
// A post's date is a calendar day with no time of day. The computer stores it
// as midnight in the UTC time zone (the one clocks are set from, roughly
// London's winter time). If it were then shown in a time zone west of there,
// such as anywhere in the Americas, midnight would become the evening before,
// and the post would appear to be a day older. Asking for UTC here keeps the
// day as it was written.
export function formatDate(date: string): string {
  return new Date(date).toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
    timeZone: "UTC",
  });
}
