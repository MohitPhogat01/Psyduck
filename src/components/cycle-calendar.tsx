import { Pressable, View } from "react-native";
import { colors as c, fonts as f } from "../theme";
import { dayKey } from "../lib/model";
import { phaseOn, phaseStyles, type CycleData } from "../lib/cycle/model";
import { ChevronLeft, ChevronRight } from "./icons";
import { IconButton, Txt, s } from "./ui";

export function CycleCalendar({
  data,
  month,
  setMonth,
  selected,
  select,
  today,
}: {
  data: CycleData;
  month: string;
  setMonth: (value: string) => void;
  selected: string;
  select: (value: string) => void;
  today: string;
}) {
  const [year, m] = month.split("-").map(Number);
  const first = (new Date(year, m - 1, 1, 12).getDay() + 6) % 7;
  const count = new Date(year, m, 0).getDate();
  const dates = Array.from(
    { length: Math.ceil((first + count) / 7) * 7 },
    (_, i) =>
      i < first || i >= first + count
        ? null
        : dayKey(new Date(year, m - 1, i - first + 1, 12)),
  );
  const signature = (date: string | null) => {
    const p = date ? phaseOn(date, data) : null;
    return p ? `${p.phase}-${p.estimated}` : "none";
  };
  return (
    <View testID="cycle-calendar" style={[s.card, { padding: 12, gap: 8 }]}>
      <View style={[s.row, { justifyContent: "space-between" }]}>
        <IconButton
          label="Previous cycle month"
          icon={ChevronLeft}
          onPress={() =>
            setMonth(dayKey(new Date(year, m - 2, 1, 12)).slice(0, 7))
          }
        />
        <Txt
          accessibilityRole="header"
          style={{ fontFamily: f.medium, fontSize: 16 }}
        >
          {new Date(year, m - 1, 1, 12).toLocaleDateString(undefined, {
            month: "long",
            year: "numeric",
          })}
        </Txt>
        <IconButton
          label="Next cycle month"
          icon={ChevronRight}
          onPress={() => setMonth(dayKey(new Date(year, m, 1, 12)).slice(0, 7))}
        />
      </View>
      <View style={{ flexDirection: "row" }}>
        {["M", "T", "W", "T", "F", "S", "S"].map((d, i) => (
          <Txt
            key={i}
            style={{
              width: `${100 / 7}%`,
              textAlign: "center",
              fontSize: 11,
              color: c.muted,
              paddingVertical: 8,
            }}
          >
            {d}
          </Txt>
        ))}
      </View>
      <View style={{ gap: 4 }}>
        {Array.from({ length: dates.length / 7 }, (_, row) => (
          <View key={row} style={{ flexDirection: "row" }}>
            {dates.slice(row * 7, row * 7 + 7).map((date, col) => {
              const index = row * 7 + col;
              const phase = date ? phaseOn(date, data) : null;
              const tone = phase ? phaseStyles[phase.phase] : null;
              const left =
                col === 0 || signature(dates[index - 1]) !== signature(date);
              const right =
                col === 6 || signature(dates[index + 1]) !== signature(date);
              const logged = date && data.logs.some((l) => l.date === date);
              return (
                <View key={col} style={{ width: `${100 / 7}%` }}>
                  {date ? (
                    <Pressable
                      testID={`cycle-day-${date}`}
                      accessibilityRole="button"
                      accessibilityLabel={`${date}${date === today ? ", today" : ""}${tone ? `, ${tone.title}, ${phase?.estimated ? "estimated" : "recorded"}` : ""}${logged ? ", daily log" : ""}`}
                      accessibilityState={{ selected: date === selected }}
                      onPress={() => select(date)}
                      style={{
                        minHeight: 44,
                        justifyContent: "center",
                        alignItems: "center",
                        backgroundColor: tone?.color ?? "transparent",
                        borderTopLeftRadius: left ? 12 : 0,
                        borderBottomLeftRadius: left ? 12 : 0,
                        borderTopRightRadius: right ? 12 : 0,
                        borderBottomRightRadius: right ? 12 : 0,
                        borderTopWidth: phase?.estimated ? 1 : 0,
                        borderBottomWidth: phase?.estimated ? 1 : 0,
                        borderStyle: "dashed",
                        borderColor: phase?.estimated
                          ? `${tone?.ink}88`
                          : "transparent",
                      }}
                    >
                      <View
                        style={{
                          width: 30,
                          minHeight: 32,
                          borderRadius: 10,
                          borderWidth: date === selected ? 1.5 : 0,
                          borderColor: tone?.ink ?? c.ink,
                          alignItems: "center",
                          justifyContent: "center",
                        }}
                      >
                        <Txt
                          style={{
                            fontSize: 13,
                            fontFamily:
                              date === today || date === selected
                                ? f.bold
                                : f.body,
                            color: tone?.ink ?? c.ink,
                          }}
                        >
                          {Number(date.slice(-2))}
                        </Txt>
                      </View>
                      <View
                        style={{
                          height: 4,
                          width: 4,
                          borderRadius: 2,
                          backgroundColor: logged
                            ? (tone?.ink ?? c.green)
                            : "transparent",
                        }}
                      />
                    </Pressable>
                  ) : (
                    <View style={{ height: 44 }} />
                  )}
                </View>
              );
            })}
          </View>
        ))}
      </View>
      <View
        style={{
          borderTopWidth: 1,
          borderColor: c.line,
          paddingTop: 12,
          marginTop: 6,
          gap: 10,
        }}
      >
        <View style={{ flexDirection: "row", flexWrap: "wrap", rowGap: 10 }}>
          {Object.entries(phaseStyles).map(([key, tone]) => (
            <View
              key={key}
              style={[s.row, { gap: 7, width: "50%", paddingRight: 8 }]}
            >
              <View
                style={{
                  width: 10,
                  height: 10,
                  borderRadius: 3,
                  backgroundColor: tone.color,
                  borderColor: tone.ink,
                  borderWidth: 1,
                }}
              />
              <Txt style={{ fontSize: 12, color: c.muted, flexShrink: 1 }}>
                {tone.title}
              </Txt>
            </View>
          ))}
        </View>
      </View>
    </View>
  );
}
