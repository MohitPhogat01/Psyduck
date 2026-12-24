import { useState } from "react";
import { Keyboard, Platform, View } from "react-native";
import DateTimePicker from "@react-native-community/datetimepicker";
import { useCalendars, useLocales } from "expo-localization";
import { Button, Txt } from "./ui";
import { colors as c } from "../theme";
export type TimeFieldProps = {
  label: string;
  value: string;
  onChange: (value: string) => void;
};
export function useTimeLabel() {
  const calendars = useCalendars();
  const locales = useLocales();
  return (value: string) => {
    const [h, m] = value.split(":").map(Number);
    return new Date(2026, 0, 1, h, m).toLocaleTimeString(
      locales[0]?.languageTag,
      {
        hour: "2-digit",
        minute: "2-digit",
        hour12:
          calendars[0]?.uses24hourClock == null
            ? undefined
            : !calendars[0].uses24hourClock,
      },
    );
  };
}
export function TimeField({ label, value, onChange }: TimeFieldProps) {
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(value);
  const calendars = useCalendars();
  const format = useTimeLabel();
  const [h, m] = pending.split(":").map(Number);
  return (
    <View style={{ gap: 8 }}>
      <Txt style={{ fontSize: 13 }}>{label}</Txt>
      <View
        style={{
          backgroundColor: c.white,
          borderWidth: 1,
          borderColor: c.inputBorder,
          borderRadius: 10,
        }}
      >
        <Button
          label={`${label}: ${format(value)}`}
          variant="ghost"
          onPress={() => {
            Keyboard.dismiss();
            setPending(value);
            setOpen(!open);
          }}
        />
      </View>
      {open && (
        <View style={{ gap: 8 }}>
          <DateTimePicker
            accessibilityLabel={label}
            mode="time"
            display={Platform.OS === "ios" ? "spinner" : "default"}
            value={new Date(2026, 0, 1, h, m)}
            is24Hour={calendars[0]?.uses24hourClock ?? undefined}
            onChange={(event, date) => {
              if (Platform.OS === "android") setOpen(false);
              if (event.type !== "set" || !date) return;
              const time = `${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;
              setPending(time);
              if (Platform.OS === "android") onChange(time);
            }}
          />
          {Platform.OS === "ios" && (
            <View
              style={{
                flexDirection: "row",
                justifyContent: "flex-end",
                gap: 12,
              }}
            >
              <Button
                label="Cancel"
                variant="ghost"
                onPress={() => setOpen(false)}
              />
              <Button
                label="Set time"
                onPress={() => {
                  onChange(pending);
                  setOpen(false);
                }}
              />
            </View>
          )}
        </View>
      )}
    </View>
  );
}
