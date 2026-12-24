import { useEffect, useState } from "react";
import { AppState } from "react-native";
import { dayPhase } from "../lib/room";
import { dayKey } from "../lib/model";

export function useRoomTime() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    let timer: ReturnType<typeof setInterval> | undefined;
    const refresh = () => setNow(new Date());
    const start = () => {
      refresh();
      timer = setInterval(refresh, 30000);
    };
    start();
    const subscription = AppState.addEventListener("change", (state) => {
      clearInterval(timer);
      if (state === "active") start();
    });
    return () => {
      clearInterval(timer);
      subscription.remove();
    };
  }, []);
  return { phase: dayPhase(now.getHours()), day: dayKey(now) };
}
