import { formatLocation } from "../lib/locations";
import { useState } from "react";
import { Pressable, View } from "react-native";
import {
  Archive,
  ArrowUpRight,
  BookOpen,
  Check,
  Heart,
  Search,
  Sprout,
  X,
} from "./icons";
import { Entry, matches } from "../lib/model";
import { useStore } from "../lib/store";
import { colors as c, fonts as f } from "../theme";
import { FilterTabs } from "./filters";
import { Eyebrow, IconButton, Input, s, Sheet, Txt } from "./ui";

const icons = {
  task: Check,
  thing: Archive,
  note: BookOpen,
  wish: Heart,
  goal: Sprout,
};
const filters = ["All", "Tasks", "Things", "Saved", "Goals"] as const;
export function SearchDialog({
  close,
  edit,
}: {
  close: () => void;
  edit: (entry: Entry) => void;
}) {
  const { data } = useStore();
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<string>("All");
  const filtered = data.entries
    .filter(
      (entry) =>
        matches(entry, query) &&
        (filter === "All" ||
          (filter === "Tasks" && entry.kind === "task") ||
          (filter === "Things" && entry.kind === "thing") ||
          (filter === "Saved" &&
            (entry.kind === "note" || entry.kind === "wish")) ||
          (filter === "Goals" && entry.kind === "goal")),
    )
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  const results = filtered.slice(0, query.trim() ? 30 : 4);
  return (
    <Sheet title="Search" onClose={close} placement="top" compact>
      <View
        style={[
          s.row,
          {
            borderWidth: 1,
            borderColor: c.sageMid,
            backgroundColor: c.paper,
            borderRadius: 13,
            paddingLeft: 14,
            paddingRight: 4,
          },
        ]}
      >
        <Search size={19} color={c.green} />
        <Input
          accessibilityLabel="Search your space"
          autoFocus
          value={query}
          onChangeText={setQuery}
          placeholder="Search anything…"
          placeholderTextColor={c.muted}
          style={{
            flex: 1,
            minWidth: 0,
            minHeight: 52,
            fontSize: 16,
            color: c.ink,
            fontFamily: f.body,
          }}
        />
        {!!query && (
          <IconButton
            label="Clear search"
            icon={X}
            onPress={() => setQuery("")}
          />
        )}
      </View>
      <FilterTabs
        label="Search filters"
        options={filters}
        value={filter}
        onChange={setFilter}
      />
      <View style={{ gap: 7 }}>
        <Eyebrow>
          {query.trim()
            ? `${filtered.length > 30 ? "30+" : filtered.length} ${filtered.length === 1 ? "RESULT" : "RESULTS"}`
            : "RECENT"}
        </Eyebrow>
        {!results.length && (
          <View style={{ paddingVertical: 24, alignItems: "center", gap: 6 }}>
            <Search size={25} color={c.muted} />
            <Txt style={{ fontFamily: f.medium }}>
              {query.trim() ? "No results" : "No entries yet"}
            </Txt>
            {!!query.trim() && (
              <Txt style={{ color: c.muted, fontSize: 13 }}>
                Try another word.
              </Txt>
            )}
          </View>
        )}
        {results.map((entry) => {
          const Icon = icons[entry.kind];
          return (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Open ${entry.title}`}
              key={entry.id}
              onPress={() => {
                close();
                edit(entry);
              }}
              style={({ pressed }) => ({
                flexDirection: "row",
                alignItems: "center",
                gap: 12,
                paddingVertical: 14,
                borderBottomWidth: 1,
                borderColor: c.line,
                opacity: pressed ? 0.6 : 1,
              })}
            >
              <View
                style={{
                  width: 38,
                  height: 38,
                  borderRadius: 11,
                  backgroundColor: entry.kind === "wish" ? c.lavender : c.sage,
                  justifyContent: "center",
                  alignItems: "center",
                }}
              >
                <Icon
                  size={17}
                  color={entry.kind === "wish" ? c.lavenderInk : c.green}
                />
              </View>
              <View style={{ flex: 1, gap: 2 }}>
                <Txt
                  numberOfLines={1}
                  style={{ fontSize: 14, fontFamily: f.medium }}
                >
                  {entry.title}
                </Txt>
                <Txt numberOfLines={1} style={{ fontSize: 12, color: c.muted }}>
                  {formatLocation(entry.location) ||
                    entry.category ||
                    entry.kind}
                </Txt>
              </View>
              <ArrowUpRight size={16} color={c.muted} />
            </Pressable>
          );
        })}
      </View>
    </Sheet>
  );
}
