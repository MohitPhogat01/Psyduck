export function proposedLink(text: string) {
  const match = text.match(/https?:\/\/[^\s<>"']+/i);
  if (!match) return null;
  try {
    const url = new URL(match[0]);
    if (
      !["http:", "https:"].includes(url.protocol) ||
      url.username ||
      url.password ||
      url.href.length > 2000
    )
      return null;
    const title =
      text.replace(match[0], "").trim().replace(/\s+/g, " ").slice(0, 160) ||
      url.hostname.replace(/^www\./, "");
    return { url: url.href, title };
  } catch {
    return null;
  }
}
