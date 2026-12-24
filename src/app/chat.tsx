import { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Animated,
  Pressable,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  View,
} from "react-native";
import { router, useFocusEffect } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  ArrowLeft,
  Settings2,
  ArrowUpRight,
  Plus,
  Check,
  Archive,
  Heart,
  TodayIcon,
  ChevronRight,
} from "../components/icons";
import { Button, Heading, IconButton, Input, Txt, s } from "../components/ui";
import { PsyduckMascot } from "../components/psyduck-mascot";
import { usePressMotion, useReducedMotion } from "../components/motion";
import { AIProposal } from "../components/ai-proposal";
import { colors as c, fonts as f } from "../theme";
import { askAI, type ChatTurn } from "../lib/ai/client";
import { readCredentials, type AICredentials } from "../lib/ai/credentials";
import { askSharedAI, sharedConnection } from "../lib/ai/shared";
import type { AIResponse } from "../lib/ai/proposals";
import { newId } from "../lib/model";

type Message = ChatTurn & { id: string; response?: AIResponse };
// Chat is deliberately session-only; it is never included in backups or the cycle vault.
let session: {
  messages: Message[];
  draft: string;
  saved: Record<string, string>;
} = { messages: [], draft: "", saved: {} };
export default function Chat() {
  const [messages, setMessages] = useState(session.messages);
  const [draft, setDraft] = useState(session.draft);
  const [saved, setSaved] = useState(session.saved);
  const [credentials, setCredentials] = useState<AICredentials | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [busy, setBusy] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const request = useRef<AbortController | null>(null);
  const scroll = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const insets = useSafeAreaInsets();
  const sendMotion = usePressMotion();
  const reducedMotion = useReducedMotion();
  const shared = sharedConnection();
  const connected = !!credentials || !!shared;
  const canSend = loaded && connected && !busy && !saving && !!draft.trim();
  useEffect(() => {
    session = { messages, draft, saved };
  }, [messages, draft, saved]);
  useEffect(() => () => request.current?.abort(), []);
  useFocusEffect(
    useCallback(() => {
      let active = true;
      void readCredentials()
        .then((value) => {
          if (active) {
            setCredentials(value);
            setLoaded(true);
          }
        })
        .catch(() => {
          if (active) {
            setLoaded(true);
            setError(
              "Couldn’t read your API key. Open AI connection to try again.",
            );
          }
        });
      return () => {
        active = false;
      };
    }, []),
  );
  const send = async () => {
    if (!draft.trim() || busy || saving || !connected) return;
    if (messages.length >= 20) {
      setError(
        "Start a new chat to keep responses focused. Your saved entries will stay in the app.",
      );
      return;
    }
    const text = draft.trim();
    const message: Message = { id: newId(), role: "user", content: text };
    const previous = messages;
    const next = [...messages, message];
    const controller = new AbortController();
    request.current = controller;
    setMessages(next);
    setDraft("");
    setBusy(true);
    setError("");
    const timer = setTimeout(() => controller.abort(), 45000);
    try {
      const turns = next.map((m) => ({ role: m.role, content: m.content }));
      const savedTitles = Object.values(saved);
      if (savedTitles.length)
        turns[turns.length - 1] = {
          role: "user",
          content: `${text}\n\nAlready saved in this chat (do not duplicate): ${savedTitles.join("; ")}`,
        };
      const response = credentials
        ? await askAI(credentials, turns, controller.signal)
        : await askSharedAI(turns, controller.signal);
      if (controller.signal.aborted) throw new Error("Request stopped.");
      setMessages([
        ...next,
        {
          id: newId(),
          role: "assistant",
          content: JSON.stringify(response),
          response,
        },
      ]);
    } catch (e) {
      session = { ...session, messages: previous, draft: text };
      setMessages(previous);
      setDraft(text);
      setError(
        controller.signal.aborted
          ? "Request stopped. Your message is ready to try again."
          : e instanceof TypeError
            ? "Couldn’t connect. Check your internet connection and try again."
            : e instanceof Error
              ? e.message
              : "Something went wrong. Nothing was saved.",
      );
    } finally {
      clearTimeout(timer);
      request.current = null;
      setBusy(false);
    }
  };
  const last = messages.at(-1);
  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: c.paper }}
      keyboardVerticalOffset={insets.top}
      behavior={
        Platform.OS === "ios"
          ? "padding"
          : Platform.OS === "android"
            ? "height"
            : undefined
      }
    >
      <View style={{ borderBottomWidth: 1, borderColor: c.line }}>
        <View
          style={[
            s.row,
            {
              width: "100%",
              maxWidth: 720,
              alignSelf: "center",
              minHeight: 56,
              paddingHorizontal: 12,
            },
          ]}
        >
          <IconButton
            label="Back from chat"
            disabled={saving}
            icon={ArrowLeft}
            onPress={() =>
              router.canGoBack() ? router.back() : router.replace("/")
            }
          />
          <View style={{ flex: 1 }}>
            <Txt
              accessibilityRole="header"
              style={{ fontFamily: f.medium, fontSize: 15 }}
            >
              Psyduck chat
            </Txt>
            <Txt style={{ fontSize: 11, color: c.muted }}>
              {credentials
                ? credentials.provider === "groq"
                  ? "Using Groq"
                  : "Using Gemini"
                : shared
                  ? "Shared AI · Groq / Gemini"
                  : "Quick capture"}
            </Txt>
          </View>
          {!!messages.length && (
            <IconButton
              label="New chat"
              icon={Plus}
              disabled={busy || saving}
              onPress={() => {
                setMessages([]);
                setSaved({});
                setDraft("");
                setError("");
              }}
            />
          )}
          <IconButton
            label="AI connection"
            disabled={busy || saving}
            icon={Settings2}
            onPress={() => router.push("/ai-settings")}
          />
        </View>
      </View>
      <ScrollView
        ref={scroll}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerStyle={{
          padding: 16,
          gap: 16,
          width: "100%",
          maxWidth: 700,
          alignSelf: "center",
          flexGrow: 1,
        }}
        onContentSizeChange={() => {
          if (busy) scroll.current?.scrollToEnd({ animated: !reducedMotion });
        }}
      >
        {!messages.length && (
          <View style={{ gap: 24, paddingTop: 20, paddingBottom: 12 }}>
            <View style={{ alignItems: "center", gap: 10 }}>
              <PsyduckMascot size={64} greet />
              <Heading size={24}>What’s on your mind?</Heading>
              <Txt
                style={{ fontSize: 13, color: c.muted, textAlign: "center" }}
              >
                Turn a quick thought into an entry.
              </Txt>
            </View>
            {loaded && !connected ? (
              <View style={[s.card, { gap: 12 }]}>
                <View style={{ gap: 4 }}>
                  <Txt style={{ fontFamily: f.medium, fontSize: 15 }}>
                    Connect your AI
                  </Txt>
                  <Txt style={{ color: c.muted, fontSize: 13 }}>
                    Use a Gemini or Groq API key.
                  </Txt>
                </View>
                <View style={{ alignSelf: "flex-start" }}>
                  <Button
                    label="Connect AI"
                    onPress={() => router.push("/ai-settings")}
                  />
                </View>
              </View>
            ) : loaded ? (
              <View style={{ gap: 10 }}>
                <Txt
                  style={{ fontSize: 12, fontFamily: f.medium, color: c.muted }}
                >
                  Try a quick message
                </Txt>
                <View style={[s.card, { padding: 0, overflow: "hidden" }]}>
                  {[
                    {
                      title: "A task to do",
                      detail: "Call Mum tomorrow at 6 pm",
                      text: "Remind me to call Mum tomorrow at 6 pm",
                      icon: TodayIcon,
                      tint: c.sage,
                    },
                    {
                      title: "Something to find",
                      detail: "Passport → bedroom drawer",
                      text: "My passport is in the bedroom’s top drawer",
                      icon: Archive,
                      tint: c.yellow,
                    },
                    {
                      title: "A wish for later",
                      detail: "A reading lamp for my desk",
                      text: "Save a wish: a reading lamp for my desk",
                      icon: Heart,
                      tint: c.lavender,
                    },
                  ].map((example, index) => (
                    <Pressable
                      key={example.title}
                      accessibilityRole="button"
                      accessibilityLabel={example.text}
                      onPress={() => setDraft(example.text)}
                      style={({ pressed }) => [
                        s.row,
                        {
                          minHeight: 70,
                          paddingHorizontal: 12,
                          paddingVertical: 12,
                          gap: 10,
                          borderTopWidth: index ? 1 : 0,
                          borderColor: c.line,
                          backgroundColor: pressed ? c.inset : c.card,
                        },
                      ]}
                    >
                      <View
                        style={{
                          width: 34,
                          height: 34,
                          borderRadius: 10,
                          backgroundColor: example.tint,
                          alignItems: "center",
                          justifyContent: "center",
                        }}
                      >
                        <example.icon size={18} color={c.green} />
                      </View>
                      <View style={{ flex: 1, gap: 3 }}>
                        <Txt style={{ fontSize: 13, fontFamily: f.medium }}>
                          {example.title}
                        </Txt>
                        <Txt style={{ fontSize: 11, color: c.muted }}>
                          {example.detail}
                        </Txt>
                      </View>
                      <ChevronRight size={15} color={c.muted} />
                    </Pressable>
                  ))}
                </View>
              </View>
            ) : (
              <ActivityIndicator
                color={c.green}
                accessibilityLabel="Loading AI connection"
              />
            )}
          </View>
        )}
        {messages.map((message) => (
          <View key={message.id} style={{ gap: 12 }}>
            <View
              style={{
                alignSelf: message.role === "user" ? "flex-end" : "flex-start",
                maxWidth: "94%",
                borderRadius: 16,
                borderBottomRightRadius: message.role === "user" ? 4 : 16,
                padding: 12,
                backgroundColor: message.role === "user" ? c.yellow : c.card,
                borderWidth: 1,
                borderColor: c.line,
              }}
            >
              <Txt style={{ fontSize: 14 }}>
                {message.response?.reply || message.content}
              </Txt>
            </View>
            {message.id === last?.id &&
              message.response?.proposals.map((proposal, index) => {
                const id = `${message.id}-${index}`;
                return (
                  <AIProposal
                    key={id}
                    id={id}
                    saving={saving}
                    onSaving={setSaving}
                    proposal={proposal}
                    saved={saved[id]}
                    onSaved={(title) =>
                      setSaved((value) => ({ ...value, [id]: title }))
                    }
                  />
                );
              })}
          </View>
        ))}
        {busy && (
          <View style={s.row}>
            <ActivityIndicator color={c.green} />
            <Txt style={{ color: c.muted, fontSize: 13 }}>
              Putting your entry together…
            </Txt>
            <Button
              label="Stop"
              small
              variant="ghost"
              onPress={() => request.current?.abort()}
            />
          </View>
        )}
        {!!error && (
          <Txt
            accessibilityRole="alert"
            style={{ color: c.danger, fontSize: 13 }}
          >
            {error}
          </Txt>
        )}
      </ScrollView>
      <View
        style={{
          borderTopWidth: 1,
          borderColor: c.line,
          backgroundColor: c.card,
          paddingBottom: Math.max(insets.bottom, 12),
          paddingHorizontal: 16,
          paddingTop: 10,
        }}
      >
        <View
          style={{ width: "100%", maxWidth: 668, alignSelf: "center", gap: 6 }}
        >
          {loaded && !connected && !!messages.length && (
            <Button
              label="Connect AI"
              small
              onPress={() => router.push("/ai-settings")}
            />
          )}
          <View
            testID="chat-composer"
            style={[
              s.row,
              {
                alignItems: "flex-end",
                gap: 8,
                padding: 6,
                borderWidth: 1,
                borderColor: c.inputBorder,
                borderRadius: 16,
                backgroundColor: c.input,
              },
            ]}
          >
            <Input
              accessibilityLabel="Message Psyduck"
              placeholder="Write a message…"
              multiline
              maxLength={4000}
              value={draft}
              onChangeText={setDraft}
              editable={!busy && !saving}
              style={{
                flex: 1,
                minWidth: 0,
                maxHeight: 130,
                minHeight: 48,
                paddingHorizontal: 8,
                paddingVertical: 12,
                textAlignVertical: "top",
                fontFamily: f.body,
                fontSize: 14,
                lineHeight: 22,
                color: c.ink,
              }}
            />
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Send message"
              accessibilityState={{ disabled: !canSend, busy }}
              disabled={!canSend}
              onPress={() => void send()}
              onPressIn={sendMotion.onPressIn}
              onPressOut={sendMotion.onPressOut}
              style={{
                minHeight: 48,
                justifyContent: "center",
                maxWidth: "45%",
              }}
            >
              <Animated.View
                style={[
                  sendMotion.style,
                  s.row,
                  {
                    minHeight: 44,
                    paddingHorizontal: 12,
                    paddingVertical: 8,
                    gap: 6,
                    borderRadius: 11,
                    backgroundColor: canSend ? c.accent : c.inset,
                    borderWidth: 1,
                    borderColor: canSend ? c.accentBorder : c.line,
                    justifyContent: "center",
                  },
                ]}
              >
                <Txt
                  style={{
                    fontFamily: f.medium,
                    fontSize: 13,
                    flexShrink: 1,
                    color: canSend ? c.accentInk : c.muted,
                  }}
                >
                  Send
                </Txt>
                {busy ? (
                  <ActivityIndicator size="small" color={c.muted} />
                ) : (
                  <ArrowUpRight
                    size={17}
                    color={canSend ? c.accentInk : c.muted}
                  />
                )}
              </Animated.View>
            </Pressable>
          </View>
          <View
            style={[s.row, { gap: 5, justifyContent: "center", paddingTop: 2 }]}
          >
            <Check size={12} color={c.muted} />
            <Txt style={{ fontSize: 11, color: c.muted, flexShrink: 1 }}>
              Review before saving.
            </Txt>
          </View>
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}
