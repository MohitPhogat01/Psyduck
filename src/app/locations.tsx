import { useState } from "react";
import { Pressable, View } from "react-native";
import { router } from "expo-router";
import { Workflow } from "../components/workflows";
import { Button, Empty, Field, Txt, s } from "../components/ui";
import { useStore } from "../lib/store";
import { formatLocation, renameLocationPath } from "../lib/locations";
import { MapPin, ChevronRight, ChevronDown } from "../components/icons";
import { colors as c, fonts as f } from "../theme";
import { useUI } from "../components/shell";
export default function Locations() {
  const store = useStore();
  const ui = useUI();
  const [from, setFrom] = useState("");
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const paths = [
    ...new Set(
      store.data.entries
        .filter((e) => e.kind === "thing" && e.location)
        .flatMap((e) => {
          const levels = formatLocation(e.location).split(" → ");
          return levels.map((_, i) => levels.slice(0, i + 1).join(" → "));
        }),
    ),
  ].sort();
  const prefix = from.split(" → ").slice(0, -1);
  const to = [...prefix, name.trim()].join(" → ");
  const count = store.data.entries.filter(
    (e) =>
      e.kind === "thing" &&
      renameLocationPath(e.location, from, to) !== e.location,
  ).length;
  return (
    <Workflow
      title="Saved places"
      back={() =>
        router.canGoBack() ? router.back() : router.replace("/things")
      }
    >
      <View style={{ gap: 4 }}>
        <Txt style={{ fontFamily: f.medium, fontSize: 16 }}>Your locations</Txt>
        <Txt style={{ color: c.muted, fontSize: 13 }}>
          Tap a place to rename it across your items.
        </Txt>
      </View>
      {!paths.length && (
        <Empty
          title="No places yet"
          detail="Add a location when you save your first item."
        />
      )}
      {[...new Set(paths.map((path) => path.split(" → ")[0]))].map((root) => (
        <View key={root} style={[s.card, { padding: 0, overflow: "hidden" }]}>
          {paths
            .filter((path) => path.split(" → ")[0] === root)
            .map((path, index) => {
              const levels = path.split(" → ");
              const selected = from === path;
              const itemCount = store.data.entries.filter(
                (entry) =>
                  entry.kind === "thing" &&
                  (formatLocation(entry.location) === path ||
                    formatLocation(entry.location).startsWith(`${path} → `)),
              ).length;
              const Arrow = selected ? ChevronDown : ChevronRight;
              return (
                <View key={path}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={path}
                    accessibilityState={{ expanded: selected }}
                    onPress={() => {
                      setFrom(selected ? "" : path);
                      setName(levels.at(-1)!);
                      setError("");
                    }}
                    style={({ pressed }) => [
                      s.row,
                      {
                        minHeight: 60,
                        paddingVertical: 12,
                        paddingRight: 14,
                        paddingLeft: 14 + Math.min(levels.length - 1, 3) * 10,
                        borderTopWidth: index ? 1 : 0,
                        borderColor: c.line,
                        backgroundColor: selected
                          ? c.sage
                          : pressed
                            ? c.inset
                            : c.card,
                      },
                    ]}
                  >
                    <MapPin size={17} color={c.green} />
                    <View style={{ flex: 1, gap: 2 }}>
                      <Txt style={{ fontFamily: f.medium, fontSize: 14 }}>
                        {levels.at(-1)}
                      </Txt>
                      <Txt style={{ color: c.muted, fontSize: 11 }}>
                        {itemCount} {itemCount === 1 ? "item" : "items"}
                        {levels.length > 1 ? ` · In ${levels.at(-2)}` : ""}
                      </Txt>
                    </View>
                    <Arrow size={16} color={c.muted} />
                  </Pressable>
                  {selected && (
                    <View
                      style={{ padding: 14, gap: 12, backgroundColor: c.inset }}
                    >
                      <Txt style={{ fontSize: 11, color: c.muted }}>{from}</Txt>
                      <Field
                        label="New place name"
                        value={name}
                        maxLength={80}
                        onChangeText={setName}
                      />
                      <Txt>
                        {count} {count === 1 ? "item" : "items"} will be
                        updated.
                      </Txt>
                      {!!error && <Txt accessibilityRole="alert">{error}</Txt>}
                      <View style={s.wrap}>
                        <Button
                          label="Rename place"
                          disabled={!name.trim() || !count}
                          onPress={() => {
                            if (/[→>,\n]|->/.test(name)) {
                              setError(
                                "Use one place name without separators.",
                              );
                              return;
                            }
                            if (
                              store.data.entries.some(
                                (e) =>
                                  renameLocationPath(e.location, from, to)
                                    .length > 300,
                              )
                            ) {
                              setError(
                                "This would make a location too long. Use a shorter name.",
                              );
                              return;
                            }
                            store.renameLocation(from, to);
                            setFrom("");
                            ui.notify("Location updated across its items.");
                          }}
                        />
                        <Button
                          label="Cancel"
                          variant="ghost"
                          small
                          onPress={() => setFrom("")}
                        />
                      </View>
                    </View>
                  )}
                </View>
              );
            })}
        </View>
      ))}
    </Workflow>
  );
}
