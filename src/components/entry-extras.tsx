import React, { useRef, useState } from "react";
import { Pressable, TextInput, View } from "react-native";
import { formatLocation, locationSuggestions } from "../lib/locations";
import { Entry, newId, recentPlaces } from "../lib/model";
import { useStore } from "../lib/store";
import { colors as c, fonts as f } from "../theme";
import { ArrowRight, Check, ChevronRight, MapPin, Pin, Plus, X } from "./icons";
import { Button, Field, IconButton, Input, s, Txt } from "./ui";

export function LocationField({
  label,
  value,
  onChange,
  onSubmit,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  onSubmit?: () => void;
}) {
  const input = useRef<React.ComponentRef<typeof TextInput>>(null);
  const formatted = formatLocation(value);
  const { data } = useStore();
  const suggestions = locationSuggestions(value, recentPlaces(data));
  return (
    <View style={{ gap: 8 }}>
      <Field
        ref={input}
        label={label}
        value={value}
        onChangeText={onChange}
        maxLength={300}
        placeholder="Home, Bedroom, Top shelf"
        onSubmitEditing={onSubmit}
        returnKeyType="done"
      />
      {!!suggestions.length && (
        <View style={{ gap: 4 }}>
          <Txt style={{ fontSize: 12, color: c.muted }}>
            {formatted ? "Places at this level" : "Start with a place"}
          </Txt>
          <View style={s.wrap}>
            {suggestions.map((place) => (
              <Button
                key={place.value}
                label={place.label}
                small
                variant="secondary"
                onPress={() => onChange(place.value)}
              />
            ))}
          </View>
        </View>
      )}
      <View style={[s.row, { alignItems: "center" }]}>
        <Txt style={{ flex: 1, fontSize: 11, color: c.muted }}>
          Use commas between places.
        </Txt>
        <Button
          label="Add level"
          icon={ArrowRight}
          small
          variant="secondary"
          disabled={
            !formatted || formatted.length > 295 || /(?:→|>|,)\s*$/.test(value)
          }
          onPress={() => {
            onChange(`${formatted} → `);
            input.current?.focus();
          }}
        />
      </View>
      {!!formatted && (
        <View
          testID="location-preview"
          style={{
            backgroundColor: c.sage,
            borderRadius: 8,
            padding: 10,
            gap: 3,
          }}
        >
          <Txt style={{ fontSize: 10, color: c.muted }}>Location preview</Txt>
          <Txt style={{ fontSize: 12, color: c.green, lineHeight: 21 }}>
            {formatted}
          </Txt>
        </View>
      )}
      {formatted.length > 300 && (
        <Txt
          accessibilityRole="alert"
          style={{ color: c.danger, fontSize: 12 }}
        >
          This location is too long. Shorten a place name before saving.
        </Txt>
      )}
    </View>
  );
}

export function RecentLocations({
  value,
  onChange,
}: {
  value: string;
  onChange: (location: string) => void;
}) {
  const { data } = useStore();
  const locations = [...new Set(recentPlaces(data).map(formatLocation))]
    .filter((place) => place !== formatLocation(value))
    .slice(0, 4);
  if (!locations.length) return null;
  return (
    <View style={{ gap: 4 }}>
      <Txt style={{ fontSize: 12, color: c.muted }}>Recent locations</Txt>
      {locations.map((location) => (
        <Pressable
          key={location}
          accessibilityRole="button"
          accessibilityLabel={`Use location: ${location}`}
          onPress={() => onChange(location)}
          style={({ pressed }) => ({
            flexDirection: "row",
            alignItems: "center",
            gap: 10,
            minHeight: 44,
            paddingVertical: 8,
            borderBottomWidth: 1,
            borderColor: c.line,
            opacity: pressed ? 0.6 : 1,
          })}
        >
          <MapPin size={14} color={c.green} />
          <Txt numberOfLines={2} style={{ flex: 1, fontSize: 12 }}>
            {location}
          </Txt>
          <ChevronRight size={13} color={c.muted} />
        </Pressable>
      ))}
    </View>
  );
}

export function PinButton({ entry }: { entry: Entry }) {
  const store = useStore();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${entry.pinned ? "Unpin" : "Pin"} ${entry.title}`}
      accessibilityState={{ selected: entry.pinned }}
      aria-selected={entry.pinned}
      onPress={() =>
        store.saveEntry({
          ...entry,
          pinned: !entry.pinned,
          sample: false,
          updatedAt: new Date().toISOString(),
        })
      }
      style={({ pressed }) => ({
        minWidth: 44,
        minHeight: 44,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: 6,
        opacity: pressed ? 0.6 : 1,
      })}
    >
      <Pin
        size={16}
        color={entry.pinned ? c.green : c.muted}
        fill={entry.pinned ? c.sage : "none"}
      />
      {entry.pinned && (
        <Txt style={{ fontSize: 11, color: c.green }}>Pinned</Txt>
      )}
    </Pressable>
  );
}

export function PinnedFilter({
  selected,
  onPress,
}: {
  selected: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Show pinned entries"
      accessibilityState={{ selected }}
      aria-selected={selected}
      onPress={onPress}
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 5,
        minHeight: 44,
        paddingHorizontal: 8,
      }}
    >
      <Pin size={14} color={selected ? c.green : c.muted} />
      <Txt
        style={{
          color: selected ? c.green : c.muted,
          fontSize: 12,
          fontFamily: selected ? f.bold : f.body,
        }}
      >
        Pinned
      </Txt>
    </Pressable>
  );
}

export function SubtaskEditor({
  value,
  onChange,
}: {
  value: Entry["subtasks"];
  onChange: (steps: Entry["subtasks"]) => void;
}) {
  const [text, setText] = useState("");
  const add = () => {
    if (!text.trim() || value.length >= 100) return;
    onChange([...value, { id: newId(), title: text.trim(), done: false }]);
    setText("");
  };
  return (
    <View style={{ gap: 8 }}>
      <View style={[s.row, { justifyContent: "space-between" }]}>
        <Txt style={{ fontFamily: f.medium }}>Subtasks</Txt>
        <Txt style={{ fontSize: 12, color: c.muted }}>
          {value.filter((s) => s.done).length}/{value.length} done
        </Txt>
      </View>
      {value.map((step, index) => (
        <View key={step.id} style={[s.row, { gap: 4 }]}>
          <Pressable
            accessibilityRole="checkbox"
            accessibilityLabel={`Complete subtask ${index + 1}: ${step.title}`}
            accessibilityState={{ checked: step.done }}
            aria-checked={step.done}
            onPress={() =>
              onChange(
                value.map((s) =>
                  s.id === step.id ? { ...s, done: !s.done } : s,
                ),
              )
            }
            style={{
              minHeight: 44,
              minWidth: 40,
              justifyContent: "center",
              alignItems: "center",
            }}
          >
            <View
              style={{
                width: 20,
                height: 20,
                borderRadius: 6,
                borderWidth: 1,
                borderColor: c.sageMid,
                backgroundColor: step.done ? c.sage : c.card,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              {step.done && <Check size={13} color={c.green} />}
            </View>
          </Pressable>
          <Input
            accessibilityLabel={`Subtask ${index + 1}`}
            value={step.title}
            maxLength={160}
            onChangeText={(title) =>
              onChange(
                value.map((s) => (s.id === step.id ? { ...s, title } : s)),
              )
            }
            style={{
              flex: 1,
              minHeight: 44,
              backgroundColor: c.input,
              borderColor: c.inputBorder,
              borderWidth: 1,
              borderRadius: 8,
              paddingHorizontal: 10,
              color: c.ink,
              fontFamily: f.body,
              fontSize: 14,
              textDecorationLine: step.done ? "line-through" : "none",
            }}
          />
          <IconButton
            label={`Remove subtask ${index + 1}`}
            icon={X}
            onPress={() => onChange(value.filter((s) => s.id !== step.id))}
          />
        </View>
      ))}
      {value.length < 100 && (
        <View style={[s.row, { gap: 6 }]}>
          <Input
            accessibilityLabel="New subtask"
            placeholder="Add a small step"
            value={text}
            onChangeText={setText}
            maxLength={160}
            returnKeyType="done"
            onSubmitEditing={add}
            style={[s.input, { flex: 1, minWidth: 0 }]}
          />
          <Button
            label="Add step"
            small
            variant="ghost"
            icon={Plus}
            onPress={add}
            disabled={!text.trim()}
          />
        </View>
      )}
      <Txt style={{ fontSize: 11, color: c.muted }}>
        Save your changes when you’re done. Finish the main task separately.
      </Txt>
    </View>
  );
}
