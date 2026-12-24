import AsyncStorage from "@react-native-async-storage/async-storage";
const KEY = "psyduck:cycle-shortcut";
export const getCycleShortcut = async () =>
  (await AsyncStorage.getItem(KEY)) === "true";
export const setCycleShortcut = async (value: boolean) => {
  if (value) await AsyncStorage.setItem(KEY, "true");
  else await AsyncStorage.removeItem(KEY);
};
