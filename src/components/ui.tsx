import React from "react";
import {
  Animated,
  Modal,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type TextProps,
  type TextInputProps,
  type ViewStyle,
} from "react-native";
import { X, ArrowRight, type AppIcon } from "./icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { colors as c, fonts as f } from "../theme";

import { usePressMotion, useReducedMotion } from "./motion";

export function Txt({ style, ...props }: TextProps) {
  const resolved = StyleSheet.flatten(style);
  const size = resolved?.fontSize ?? 14;
  return (
    <Text
      {...props}
      style={[s.text, { lineHeight: Math.round(size * 1.5) }, style]}
    />
  );
}
export function Heading({
  children,
  size = 22,
  color = c.ink,
}: {
  children: React.ReactNode;
  size?: number;
  color?: string;
}) {
  return (
    <Txt
      accessibilityRole="header"
      style={{
        color,
        fontFamily: f.serif,
        fontSize: size,
        lineHeight: size * 1.3,
        letterSpacing: -0.3,
        flexShrink: 1,
      }}
    >
      {children}
    </Txt>
  );
}
export function Eyebrow({ children }: { children: React.ReactNode }) {
  return (
    <Txt
      style={{
        fontFamily: f.bold,
        fontSize: 10,
        letterSpacing: 1.8,
        color: c.muted,
      }}
    >
      {children}
    </Txt>
  );
}
export function Button({
  label,
  onPress,
  icon: Icon,
  variant = "primary",
  disabled = false,
  small = false,
  accessibilityLabel,
}: {
  label: string;
  onPress: () => void;
  icon?: AppIcon;
  variant?: "primary" | "secondary" | "ghost" | "danger";
  disabled?: boolean;
  small?: boolean;
  accessibilityLabel?: string;
}) {
  const motion = usePressMotion();
  const color =
    variant === "primary"
      ? c.accentInk
      : variant === "danger"
        ? c.danger
        : c.green;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      onPressIn={motion.onPressIn}
      onPressOut={motion.onPressOut}
      style={({ pressed }) => ({
        minHeight: 44,
        minWidth: 44,
        maxWidth: "100%",
        flexShrink: 1,
        justifyContent: "center",
        opacity: disabled ? 0.5 : pressed ? 0.8 : 1,
      })}
    >
      <Animated.View
        style={[
          motion.style,
          s.button,
          {
            minHeight: small ? 32 : 36,
            paddingHorizontal: small ? 11 : 14,
            borderWidth: 1,
            borderColor:
              variant === "primary"
                ? c.accentBorder
                : variant === "secondary"
                  ? c.sageMid
                  : "transparent",
            backgroundColor:
              variant === "primary"
                ? c.accent
                : variant === "secondary"
                  ? c.sage
                  : "transparent",
          },
        ]}
      >
        {Icon && <Icon size={small ? 15 : 16} color={color} />}
        <Txt
          style={{
            fontFamily: f.medium,
            fontSize: small ? 12 : 13,
            flexShrink: 1,
            color,
          }}
        >
          {label}
        </Txt>
      </Animated.View>
    </Pressable>
  );
}
export function IconButton({
  label,
  icon: Icon,
  onPress,
  disabled = false,
}: {
  label: string;
  icon: AppIcon;
  onPress: () => void;
  disabled?: boolean;
}) {
  const motion = usePressMotion();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      onPressIn={motion.onPressIn}
      onPressOut={motion.onPressOut}
      style={{
        minWidth: 44,
        minHeight: 44,
        opacity: disabled ? 0.4 : 1,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      {({
        pressed,
        hovered = false,
      }: {
        pressed: boolean;
        hovered?: boolean;
      }) => (
        <Animated.View
          style={[
            motion.style,
            {
              width: 34,
              height: 34,
              borderRadius: 10,
              alignItems: "center",
              justifyContent: "center",
              backgroundColor: pressed || hovered ? c.sage : "transparent",
            },
          ]}
        >
          <Icon size={20} color={c.ink} />
        </Animated.View>
      )}
    </Pressable>
  );
}
export function Chip({
  label,
  active,
  onPress,
}: {
  label: string;
  active?: boolean;
  onPress: () => void;
}) {
  const motion = usePressMotion();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: !!active }}
      aria-selected={!!active}
      onPress={onPress}
      onPressIn={motion.onPressIn}
      onPressOut={motion.onPressOut}
      style={{ minHeight: 44, justifyContent: "center" }}
    >
      <Animated.View
        style={[
          motion.style,
          s.chip,
          {
            backgroundColor: active ? c.yellow : "transparent",
            borderColor: active ? c.accentBorder : c.line,
          },
        ]}
      >
        <Txt
          style={{
            fontFamily: active ? f.medium : f.body,
            fontSize: 12,
            color: active ? c.accentInk : c.muted,
          }}
        >
          {label}
        </Txt>
      </Animated.View>
    </Pressable>
  );
}
export function Tag({
  label,
  tone = "sage",
}: {
  label: string;
  tone?: "sage" | "peach" | "lavender" | "yellow";
}) {
  return (
    <View
      style={{
        backgroundColor: c[tone],
        paddingHorizontal: 9,
        paddingVertical: 4,
        borderRadius: 6,
        alignSelf: "flex-start",
        flexShrink: 1,
        maxWidth: "100%",
      }}
    >
      <Txt
        style={{
          fontSize: 10,
          fontFamily: f.medium,
          color:
            tone === "peach"
              ? c.peachInk
              : tone === "lavender"
                ? c.lavenderInk
                : c.green,
        }}
      >
        {label}
      </Txt>
    </View>
  );
}
// Text fields keep the native caret without adding a focus ring or Android underline.
type InputProps = TextInputProps & {
  ref?: React.Ref<React.ComponentRef<typeof TextInput>>;
};
export function Input({ style, ...props }: InputProps) {
  return (
    <TextInput
      placeholderTextColor={c.placeholder}
      {...props}
      underlineColorAndroid="transparent"
      style={[style, { outlineWidth: 0, outlineStyle: "solid" }]}
    />
  );
}
export function Field({ label, ...props }: InputProps & { label: string }) {
  return (
    <View style={{ gap: 8 }}>
      <Txt style={{ fontFamily: f.medium, fontSize: 12 }}>{label}</Txt>
      <Input
        accessibilityLabel={label}
        placeholderTextColor={c.placeholder}
        {...props}
        style={[
          s.input,
          props.multiline && { minHeight: 110, textAlignVertical: "top" },
          props.style,
        ]}
      />
    </View>
  );
}
export function SectionTitle({
  title,
  action,
  onPress,
}: {
  title: string;
  action?: string;
  onPress?: () => void;
}) {
  return (
    <View style={s.sectionTitle}>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Heading size={19}>{title}</Heading>
      </View>
      {action && onPress && (
        <Pressable accessibilityRole="button" onPress={onPress} style={s.link}>
          <Txt style={{ fontSize: 12, color: c.green }}>{action}</Txt>
          <ArrowRight size={14} color={c.green} />
        </Pressable>
      )}
    </View>
  );
}
export function Empty({
  title,
  detail,
  action,
  onPress,
  illustration,
}: {
  title: string;
  detail: string;
  action?: string;
  onPress?: () => void;
  illustration?: React.ReactNode;
}) {
  return (
    <View
      style={{
        padding: 30,
        gap: 12,
        alignItems: "center",
        borderWidth: 1,
        borderColor: c.line,
        borderStyle: "dashed",
        borderRadius: 16,
      }}
    >
      {illustration}
      <Heading size={21}>{title}</Heading>
      <Txt style={{ color: c.muted, textAlign: "center", maxWidth: 360 }}>
        {detail}
      </Txt>
      {action && onPress && (
        <Button label={action} onPress={onPress} variant="secondary" />
      )}
    </View>
  );
}
export function Sheet({
  title,
  subtitle,
  onClose,
  children,
  wide = false,
  placement = "center",
  compact = false,
}: {
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: React.ReactNode;
  wide?: boolean;
  placement?: "center" | "top";
  compact?: boolean;
}) {
  const insets = useSafeAreaInsets();
  const reduced = useReducedMotion();
  return (
    <Modal
      transparent
      animationType={reduced ? "none" : "fade"}
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={[
          s.backdrop,
          placement === "top" && {
            justifyContent: "flex-start",
            paddingTop: Math.max(insets.top, 16) + 24,
          },
        ]}
      >
        <View
          accessibilityViewIsModal
          role="dialog"
          aria-label={title}
          style={[s.sheet, { maxWidth: wide ? 680 : compact ? 560 : 520 }]}
        >
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
              padding: compact ? 20 : 24,
              paddingBottom: compact ? 8 : 16,
            }}
          >
            <View style={{ flex: 1, gap: 5 }}>
              <Heading size={compact ? 22 : 25}>{title}</Heading>
              {subtitle && (
                <Txt style={{ color: c.muted, fontSize: 12 }}>{subtitle}</Txt>
              )}
            </View>
            <IconButton label="Close dialog" icon={X} onPress={onClose} />
          </View>
          <ScrollView
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{
              paddingHorizontal: compact ? 20 : 24,
              paddingBottom: compact ? 16 : 28,
              gap: compact ? 16 : 20,
            }}
          >
            {children}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
export const s = StyleSheet.create({
  text: {
    color: c.ink,
    fontFamily: f.body,
    fontSize: 14,
    lineHeight: 21,
    includeFontPadding: false,
  },
  row: { flexDirection: "row", alignItems: "center", gap: 10 },
  wrap: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  card: {
    backgroundColor: c.card,
    borderWidth: 1,
    borderColor: c.line,
    borderRadius: 17,
    padding: 16,
  },
  button: {
    borderRadius: 8,
    flexDirection: "row",
    gap: 6,
    alignItems: "center",
    justifyContent: "center",
  },
  chip: {
    paddingHorizontal: 10,
    minHeight: 28,
    justifyContent: "center",
    borderRadius: 7,
    borderWidth: 1,
  },
  input: {
    color: c.ink,
    fontFamily: f.body,
    fontSize: 14,
    lineHeight: 21,
    includeFontPadding: false,
    backgroundColor: c.input,
    borderWidth: 1,
    borderColor: c.inputBorder,
    borderRadius: 10,
    minHeight: 48,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  sectionTitle: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 10,
    marginBottom: 12,
  },
  link: { flexDirection: "row", gap: 7, alignItems: "center", minHeight: 44 },
  backdrop: {
    flex: 1,
    backgroundColor: "#24342B66",
    alignItems: "center",
    justifyContent: "center",
    padding: 16,
  },
  sheet: {
    backgroundColor: c.card,
    borderRadius: 22,
    width: "100%",
    maxHeight: "92%",
    overflow: "hidden",
    borderWidth: 1,
    borderColor: c.line,
  },
});
export const cardHover = (hovered: boolean, pressed: boolean): ViewStyle => ({
  opacity: pressed ? 0.75 : 1,
  borderColor: hovered ? c.sageMid : c.line,
});
