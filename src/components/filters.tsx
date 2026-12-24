import type { ReactNode } from "react";
import { Pressable, View } from "react-native";
import { colors as c, fonts as f } from "../theme";
import { SelectionLine } from "./motion";
import { Txt } from "./ui";

export function FilterTabs({
  options,
  value,
  onChange,
  label,
  trailing,
}: {
  options: readonly string[];
  value: string;
  onChange: (value: string) => void;
  label: string;
  trailing?: ReactNode;
}) {
  return (
    <View
      accessibilityLabel={label}
      style={{
        flexDirection: "row",
        flexWrap: "wrap",
        columnGap: 18,
        rowGap: 0,
        alignItems: "center",
      }}
    >
      {options.map((option) => (
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ selected: value === option }}
          aria-selected={value === option}
          key={option}
          onPress={() => onChange(option)}
          style={({ pressed }) => ({
            minHeight: 44,
            justifyContent: "center",
            gap: 5,
            maxWidth: "100%",
            opacity: pressed ? 0.6 : 1,
            paddingTop: 5,
          })}
        >
          <Txt
            style={{
              fontSize: 13,
              fontFamily: value === option ? f.bold : f.body,
              color: value === option ? c.accentInk : c.muted,
            }}
          >
            {option}
          </Txt>
          <SelectionLine selected={value === option} />
        </Pressable>
      ))}
      {trailing}
    </View>
  );
}

export function InlineOptions<T extends string>({
  options,
  value,
  onChange,
  label,
}: {
  options: readonly { value: T; label: string; accessibilityLabel?: string }[];
  value: T;
  onChange: (value: T) => void;
  label: string;
}) {
  return (
    <View
      accessibilityLabel={label}
      style={{
        flexDirection: "row",
        gap: 3,
        backgroundColor: c.inset,
        padding: 3,
        borderRadius: 9,
      }}
    >
      {options.map((option) => (
        <Pressable
          key={option.value}
          accessibilityLabel={option.accessibilityLabel || option.label}
          accessibilityRole="button"
          accessibilityState={{ selected: value === option.value }}
          aria-selected={value === option.value}
          onPress={() => onChange(option.value)}
          style={({ pressed }) => ({
            flex: 1,
            minHeight: 44,
            paddingHorizontal: 8,
            justifyContent: "center",
            alignItems: "center",
            borderRadius: 6,
            backgroundColor: value === option.value ? c.yellow : "transparent",
            opacity: pressed ? 0.6 : 1,
          })}
        >
          <Txt
            style={{
              fontSize: 12,
              color: value === option.value ? c.accentInk : c.muted,
              fontFamily: value === option.value ? f.bold : f.body,
            }}
          >
            {option.label}
          </Txt>
        </Pressable>
      ))}
    </View>
  );
}
