// Only explicit separators mark a new level; keep multi-word place names intact.
export function formatLocation(value: string) {
  return value
    .split(/\s*(?:→|->|>|,|\n)\s*/u)
    .map((part) => part.trim())
    .filter(Boolean)
    .join(" → ");
}
export function locationSuggestions(value: string, locations: string[]) {
  const parts = value.split(/\s*(?:→|->|>|,|\n)\s*/u).map((p) => p.trim());
  const prefix = parts.slice(0, -1);
  const query = (parts.at(-1) || "").toLowerCase();
  return [
    ...new Set(
      locations
        .map(formatLocation)
        .map((p) => p.split(" → "))
        .filter(
          (p) =>
            p.length > prefix.length &&
            prefix.every(
              (part, i) => p[i].toLowerCase() === part.toLowerCase(),
            ),
        )
        .map((p) => p[prefix.length])
        .filter((p) => p.toLowerCase().startsWith(query)),
    ),
  ]
    .sort()
    .slice(0, 6)
    .map((label) => ({ label, value: [...prefix, label].join(" → ") + " → " }));
}
export function renameLocationPath(value: string, from: string, to: string) {
  const path = formatLocation(value);
  const old = formatLocation(from);
  const next = formatLocation(to);
  if (!old || !next) return value;
  return path === old
    ? next
    : path.startsWith(`${old} → `)
      ? next + path.slice(old.length)
      : value;
}
