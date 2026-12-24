import { useState } from "react";
import { Pressable, View } from "react-native";
import { CalendarDays, ChevronDown, ChevronLeft, ChevronRight } from "./icons";
import { addDays, dateLabel, dayKey } from "../lib/model";
import { colors as c, fonts as f } from "../theme";
import { Enter } from "./motion";
import { IconButton, s, Txt } from "./ui";

export function DateField({
  value,
  onChange,
  today,
  label = "Date",
  shortcuts,
}: {
  value: string;
  onChange: (date: string) => void;
  today: string;
  label?: string;
  shortcuts?: [string, string][];
}) {
  const [open, setOpen] = useState(false);
  const [month, setMonth] = useState(() => (value || today).slice(0, 7));
  const [y, m] = month.split("-").map(Number);
  const start = new Date(y, m - 1, 1, 12);
  const first = (start.getDay() + 6) % 7;
  const days = new Date(y, m, 0).getDate();
  const choose = (date: string) => {
    onChange(date);
    setOpen(false);
  };
  return (
    <View style={{ gap: 10 }}>
      <View style={[s.row, { justifyContent: "space-between" }]}>
        <View style={s.row}>
          <CalendarDays size={16} color={c.muted} />
          <Txt style={{ fontFamily: f.medium, fontSize: 13 }}>{label}</Txt>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Choose ${label.toLowerCase()}`}
          accessibilityState={{ expanded: open }}
          onPress={() => {
            setMonth((value || today).slice(0, 7));
            setOpen(!open);
          }}
          style={[s.row, { minHeight: 44, paddingHorizontal: 4 }]}
        >
          <Txt style={{ color: c.green, fontSize: 13 }}>
            {dateLabel(value, today)}
          </Txt>
          <ChevronDown size={14} color={c.green} />
        </Pressable>
      </View>
      <View style={{ flexDirection: "row", gap: 7 }}>
        {(
          shortcuts ?? [
            ["Today", today],
            ["Tomorrow", addDays(today, 1)],
            ["No date", ""],
          ]
        ).map(([text, date]) => (
          <Pressable
            key={text}
            accessibilityRole="button"
            accessibilityLabel={text}
            aria-pressed={value === date}
            onPress={() => choose(date)}
            style={{
              minHeight: 44,
              justifyContent: "center",
            }}
          >
            <View
              style={{
                minHeight: 30,
                paddingHorizontal: 10,
                justifyContent: "center",
                borderRadius: 6,
                backgroundColor: value === date ? c.sage : c.paper,
              }}
            >
              <Txt
                style={{
                  fontSize: 12,
                  color: value === date ? c.green : c.muted,
                }}
              >
                {text}
              </Txt>
            </View>
          </Pressable>
        ))}
      </View>
      {open && (
        <Enter
          style={{ backgroundColor: c.paper, padding: 10, borderRadius: 12 }}
        >
          <View style={[s.row, { justifyContent: "space-between" }]}>
            <IconButton
              label="Previous month"
              icon={ChevronLeft}
              onPress={() =>
                setMonth(dayKey(new Date(y, m - 2, 1, 12)).slice(0, 7))
              }
            />
            <Txt style={{ fontFamily: f.medium }}>
              {start.toLocaleDateString(undefined, {
                month: "long",
                year: "numeric",
              })}
            </Txt>
            <IconButton
              label="Next month"
              icon={ChevronRight}
              onPress={() =>
                setMonth(dayKey(new Date(y, m, 1, 12)).slice(0, 7))
              }
            />
          </View>
          <View style={{ flexDirection: "row" }}>
            {["M", "T", "W", "T", "F", "S", "S"].map((d, i) => (
              <Txt
                key={i}
                style={{
                  width: `${100 / 7}%`,
                  textAlign: "center",
                  color: c.muted,
                  fontSize: 11,
                  paddingVertical: 8,
                }}
              >
                {d}
              </Txt>
            ))}
          </View>
          <View style={{ flexDirection: "row", flexWrap: "wrap" }}>
            {Array.from(
              { length: Math.ceil((first + days) / 7) * 7 },
              (_, i) => {
                const d = i - first + 1;
                const date = dayKey(new Date(y, m - 1, d, 12));
                return (
                  <View key={i} style={{ width: `${100 / 7}%`, padding: 2 }}>
                    {d < 1 || d > days ? (
                      <View style={{ height: 38 }} />
                    ) : (
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={date}
                        aria-pressed={value === date}
                        onPress={() => choose(date)}
                        style={{
                          height: 38,
                          justifyContent: "center",
                          alignItems: "center",
                          borderRadius: 8,
                          backgroundColor:
                            value === date
                              ? c.green
                              : date === today
                                ? c.sage
                                : "transparent",
                        }}
                      >
                        <Txt
                          style={{
                            fontSize: 13,
                            color: value === date ? c.white : c.ink,
                          }}
                        >
                          {d}
                        </Txt>
                      </Pressable>
                    )}
                  </View>
                );
              },
            )}
          </View>
        </Enter>
      )}
    </View>
  );
}
