export function redirectSystemPath({
  path,
}: {
  path: string;
  initial: boolean;
}) {
  try {
    if (new URL(path, "littleplace:///").hostname === "expo-sharing")
      return `/handle-share?incoming=${Date.now()}`;
    return path;
  } catch {
    return "/";
  }
}
