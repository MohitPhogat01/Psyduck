import {
  Modal,
  Pressable,
  ScrollView,
  View,
  useWindowDimensions,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Check, ChevronRight, Moon, Star, Sun, X } from "./icons";
import { colors as c, fonts as f } from "../theme";
import { addDays, dayKey, dateLabel, Entry } from "../lib/model";
import { useStore } from "../lib/store";
import { Button, Heading, IconButton, s, Txt } from "./ui";
import { useReducedMotion } from "./motion";

export function ReviewDialog({
  mode,
  close,
  edit,
}: {
  mode: "checkin" | "review";
  close: () => void;
  edit: (entry: Entry) => void;
}) {
  const store = useStore();
  const { width, fontScale } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const reduced = useReducedMotion();
  const mobile = width < 700;
  const columns = width >= 850 && fontScale <= 1.3;
  const planning = mode === "checkin";
  const title = planning ? "Plan your day" : "Review your day";
  const tasks = store.data.entries.filter(
    (e) => e.kind === "task" && (!e.due || e.due <= store.today),
  );
  const pending = tasks.filter((e) => !e.done);
  const done = store.data.entries.filter(
    (e) =>
      e.kind === "task" &&
      e.done &&
      dayKey(new Date(e.updatedAt)) === store.today,
  ).length;
  const Icon = planning ? Sun : Moon;
  return (
    <Modal
      transparent={!mobile}
      animationType={reduced ? "none" : "fade"}
      onRequestClose={close}
    >
      <View
        style={{
          flex: 1,
          justifyContent: "center",
          alignItems: "center",
          backgroundColor: mobile ? c.paper : "#343C3266",
          padding: mobile ? 0 : 28,
        }}
      >
        <View
          accessibilityViewIsModal
          role="dialog"
          aria-label={title}
          style={{
            width: "100%",
            maxWidth: 920,
            maxHeight: "100%",
            ...(mobile ? { flex: 1 } : {}),
            backgroundColor: c.paper,
            borderRadius: mobile ? 0 : 22,
            overflow: "hidden",
            paddingTop: mobile ? insets.top : 0,
          }}
        >
          <View
            style={[
              s.row,
              {
                paddingHorizontal: mobile ? 20 : 28,
                paddingTop: 20,
                paddingBottom: 16,
                borderBottomWidth: 1,
                borderColor: c.line,
              },
            ]}
          >
            <View style={{ flex: 1, gap: 5 }}>
              <Txt
                style={{ color: c.muted, fontSize: 11, fontFamily: f.medium }}
              >
                {dateLabel(store.today, store.today)} ·{" "}
                {planning ? "Daily check-in" : "Evening review"}
              </Txt>
              <Heading size={mobile ? 25 : 28}>{title}</Heading>
            </View>
            <IconButton label="Close dialog" icon={X} onPress={close} />
          </View>
          <ScrollView
            style={{ flexShrink: 1 }}
            contentContainerStyle={{
              padding: mobile ? 20 : 28,
              gap: 20,
              alignItems: "stretch",
            }}
          >
            <View
              style={{
                width: "100%",
                gap: 16,
                flexDirection: columns ? "row" : "column",
                alignItems: columns ? "center" : "stretch",
                justifyContent: "space-between",
              }}
            >
              <View style={[s.row, { gap: 12, flex: columns ? 1 : undefined }]}>
                <View
                  style={{
                    width: 40,
                    height: 40,
                    borderRadius: 14,
                    backgroundColor: c.yellow,
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <Icon size={21} color={c.accentInk} />
                </View>
                <View style={{ flex: 1, gap: 4 }}>
                  <Txt style={{ fontFamily: f.medium }}>
                    {planning ? "What matters today?" : "A look at today"}
                  </Txt>
                  <Txt style={{ color: c.muted, fontSize: 12 }}>
                    {done} done · {pending.length} left
                  </Txt>
                </View>
              </View>
              <Txt
                style={{
                  color: c.muted,
                  fontSize: 13,
                  lineHeight: 20,
                  maxWidth: columns ? 340 : undefined,
                }}
              >
                {planning
                  ? "Choose your priorities. Move anything that can wait."
                  : "Mark what’s done. Give the rest a new date, or leave it for now."}
              </Txt>
            </View>
            <View
              style={{
                width: "100%",
                minWidth: 0,
                gap: 10,
              }}
            >
              <Txt
                style={{ fontSize: 12, color: c.muted, fontFamily: f.medium }}
              >
                {pending.length ? "Still to do" : "All reviewed"}
              </Txt>
              <View
                style={{
                  backgroundColor: c.card,
                  borderRadius: 16,
                  borderWidth: 1,
                  borderColor: c.line,
                  paddingHorizontal: 16,
                }}
              >
                {!pending.length && (
                  <View style={{ paddingVertical: 24, gap: 8 }}>
                    <Check size={24} color={c.green} />
                    <Heading size={21}>Nothing left to review</Heading>
                    <Txt style={{ color: c.muted, fontSize: 13 }}>
                      Your unfinished tasks have been taken care of.
                    </Txt>
                  </View>
                )}
                {pending.map((task, i) => (
                  <View
                    key={task.id}
                    testID={`review-task-${task.id}`}
                    style={{
                      paddingVertical: columns ? 12 : 14,
                      flexDirection: columns ? "row" : "column",
                      alignItems: columns ? "center" : "stretch",
                      borderTopWidth: i ? 1 : 0,
                      borderColor: c.line,
                      gap: 6,
                    }}
                  >
                    <View
                      style={[
                        s.row,
                        {
                          alignItems: "flex-start",
                          gap: 8,
                          flex: columns ? 1 : undefined,
                          minWidth: 0,
                        },
                      ]}
                    >
                      <Pressable
                        accessibilityRole={planning ? "button" : "checkbox"}
                        accessibilityLabel={
                          planning
                            ? `${task.priority ? "Remove priority from" : "Prioritize"} ${task.title}`
                            : `Complete ${task.title}`
                        }
                        accessibilityState={
                          planning
                            ? { selected: task.priority }
                            : { checked: false }
                        }
                        onPress={() =>
                          planning
                            ? store.saveEntry({
                                ...task,
                                priority: !task.priority,
                                updatedAt: new Date().toISOString(),
                              })
                            : store.toggle(task.id)
                        }
                        style={({ pressed }) => ({
                          minWidth: 44,
                          minHeight: 44,
                          alignItems: "center",
                          justifyContent: "center",
                          opacity: pressed ? 0.6 : 1,
                        })}
                      >
                        <View
                          style={{
                            width: 25,
                            height: 25,
                            borderWidth: 1,
                            borderRadius: planning ? 8 : 9,
                            borderColor:
                              planning && task.priority
                                ? c.accentBorder
                                : c.inputBorder,
                            backgroundColor:
                              planning && task.priority ? c.yellow : c.card,
                            alignItems: "center",
                            justifyContent: "center",
                          }}
                        >
                          {planning ? (
                            <Star
                              size={15}
                              color={task.priority ? c.accentInk : c.muted}
                            />
                          ) : null}
                        </View>
                      </Pressable>
                      <View
                        style={{ flex: 1, minWidth: 0, paddingTop: 3, gap: 4 }}
                      >
                        <Txt style={{ fontFamily: f.medium, lineHeight: 21 }}>
                          {task.title}
                        </Txt>
                        <Txt style={{ fontSize: 11, color: c.muted }}>
                          {task.due
                            ? dateLabel(task.due, store.today)
                            : "No date"}
                          {task.priority ? " · Priority" : ""}
                        </Txt>
                      </View>
                    </View>
                    <View
                      style={[
                        s.wrap,
                        {
                          paddingLeft:
                            columns || (mobile && width < 360) ? 0 : 52,
                          gap: 6,
                        },
                      ]}
                    >
                      <Button
                        small
                        label="Tomorrow"
                        variant="secondary"
                        onPress={() =>
                          store.reschedule([task.id], addDays(store.today, 1))
                        }
                      />
                      <Button
                        small
                        label="Choose date"
                        variant="ghost"
                        icon={ChevronRight}
                        onPress={() => {
                          close();
                          edit(task);
                        }}
                      />
                    </View>
                  </View>
                ))}
              </View>
            </View>
          </ScrollView>
          <View
            style={{
              paddingHorizontal: mobile ? 20 : 28,
              paddingTop: 10,
              paddingBottom: Math.max(mobile ? insets.bottom : 0, 12),
              borderTopWidth: 1,
              borderColor: c.line,
              backgroundColor: c.card,
              gap: 6,
            }}
          >
            {store.undoNotice && (
              <View style={s.row}>
                <Txt
                  accessibilityLiveRegion="polite"
                  style={{ flex: 1, fontSize: 12 }}
                >
                  {store.undoNotice.message}
                </Txt>
                <Button
                  label="Undo"
                  small
                  variant="ghost"
                  onPress={store.undo}
                />
              </View>
            )}
            <View
              style={[
                s.row,
                { justifyContent: "space-between", flexWrap: "wrap" },
              ]}
            >
              <Txt
                style={{ flex: 1, minWidth: 120, color: c.muted, fontSize: 12 }}
              >
                Changes are saved as you go.
              </Txt>
              <Button
                label={planning ? "Done" : "Finish review"}
                icon={Check}
                onPress={close}
              />
            </View>
          </View>
        </View>
      </View>
    </Modal>
  );
}
