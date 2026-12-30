/**
 * Avatar initials for a display name — "Aarav Mehta" -> "AM". Falls back to
 * the first two letters for single-word names, "C" for empty input.
 * Shared by the Header account pill and the account pages' sidebar.
 */
export function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'C';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}
