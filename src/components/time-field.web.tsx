import React, { useState } from "react";
import { View } from "react-native";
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
  const format = useTimeLabel();
  const calendars = useCalendars();
  const use24 = calendars[0]?.uses24hourClock ?? true;
  const [h, m] = pending.split(":").map(Number);
  const set = (hour: number, minute: number) =>
    setPending(
      `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`,
    );
  const style: React.CSSProperties = {
    minHeight: 44,
    minWidth: 60,
    font: "inherit",
    color: c.ink,
    background: c.white,
    border: `1px solid ${c.inputBorder}`,
    borderRadius: 8,
    padding: 8,
  };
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
            setPending(value);
            setOpen(!open);
          }}
        />
      </View>
      {open && (
        <View
          accessibilityLabel={`Choose ${label.toLowerCase()}`}
          style={{ gap: 10 }}
        >
          <View style={{ flexDirection: "row", gap: 8, flexWrap: "wrap" }}>
            <select
              aria-label={`${label} hour`}
              style={style}
              value={use24 ? h : h % 12 || 12}
              onChange={(e) =>
                set(
                  use24
                    ? +e.target.value
                    : (+e.target.value % 12) + (h >= 12 ? 12 : 0),
                  m,
                )
              }
            >
              {Array.from({ length: use24 ? 24 : 12 }, (_, i) =>
                use24 ? i : i + 1,
              ).map((i) => (
                <option key={i} value={i}>
                  {String(i).padStart(2, "0")}
                </option>
              ))}
            </select>
            <select
              aria-label={`${label} minute`}
              style={style}
              value={m}
              onChange={(e) => set(h, +e.target.value)}
            >
              {Array.from({ length: 60 }, (_, i) => (
                <option key={i} value={i}>
                  {String(i).padStart(2, "0")}
                </option>
              ))}
            </select>
            {!use24 && (
              <select
                aria-label={`${label} period`}
                style={style}
                value={h >= 12 ? "PM" : "AM"}
                onChange={(e) =>
                  set((h % 12) + (e.target.value === "PM" ? 12 : 0), m)
                }
              >
                <option>AM</option>
                <option>PM</option>
              </select>
            )}
          </View>
          <View style={{ flexDirection: "row", gap: 8, flexWrap: "wrap" }}>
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
        </View>
      )}
    </View>
  );
}
