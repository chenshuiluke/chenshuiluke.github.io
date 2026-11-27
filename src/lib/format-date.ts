// Post dates are calendar days stored as UTC midnight: format them in UTC so they
// don't slip to the previous day when built or viewed west of Greenwich.
export function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
    timeZone: "UTC",
  });
}
