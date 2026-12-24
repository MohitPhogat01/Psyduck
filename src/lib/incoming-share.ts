import { Platform } from "react-native";
import * as Sharing from "expo-sharing";
export function incomingText() {
  return Platform.OS === "web"
    ? ""
    : Sharing.getSharedPayloads()
        .filter((p) => p.shareType === "url" || p.shareType === "text")
        .map((p) => p.value)
        .join("\n");
}
export function clearIncomingShare() {
  if (Platform.OS !== "web") Sharing.clearSharedPayloads();
}
