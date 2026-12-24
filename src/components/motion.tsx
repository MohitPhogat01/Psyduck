import React, {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import {
  AccessibilityInfo,
  Animated,
  Easing,
  Platform,
  View,
  type ViewProps,
} from "react-native";
import { colors } from "../theme";

// Native animations stay on the UI thread; the web runtime uses its JS driver.
export const nativeAnimationDriver = Platform.OS !== "web";

const MotionContext = createContext(true);
export function MotionProvider({ children }: { children: React.ReactNode }) {
  const [reduced, setReduced] = useState(true);
  useEffect(() => {
    let active = true;
    void AccessibilityInfo.isReduceMotionEnabled()
      .then((value) => {
        if (active) setReduced(value);
      })
      .catch(() => {});
    const sub = AccessibilityInfo.addEventListener(
      "reduceMotionChanged",
      setReduced,
    );
    return () => {
      active = false;
      sub.remove();
    };
  }, []);
  return (
    <MotionContext.Provider value={reduced}>{children}</MotionContext.Provider>
  );
}
export const useReducedMotion = () => useContext(MotionContext);

export function usePressMotion() {
  const reduced = useReducedMotion();
  const [scale] = useState(() => new Animated.Value(1));
  useEffect(() => {
    if (reduced) {
      scale.stopAnimation();
      scale.setValue(1);
    }
    return () => scale.stopAnimation();
  }, [reduced, scale]);
  return {
    style: { transform: [{ scale }] },
    onPressIn: () => {
      if (!reduced)
        Animated.timing(scale, {
          toValue: 0.97,
          duration: 85,
          useNativeDriver: nativeAnimationDriver,
        }).start();
    },
    onPressOut: () => {
      if (!reduced)
        Animated.spring(scale, {
          toValue: 1,
          damping: 18,
          stiffness: 260,
          mass: 0.5,
          useNativeDriver: nativeAnimationDriver,
        }).start();
    },
  };
}

export function Enter({ children, style, ...props }: ViewProps) {
  const reduced = useReducedMotion();
  const [value] = useState(() => new Animated.Value(reduced ? 1 : 0));
  useEffect(() => {
    if (reduced) value.setValue(1);
    else
      Animated.timing(value, {
        toValue: 1,
        duration: 180,
        easing: Easing.out(Easing.quad),
        useNativeDriver: nativeAnimationDriver,
      }).start();
    return () => value.stopAnimation();
  }, [reduced, value]);
  return (
    <Animated.View
      {...props}
      style={[
        style,
        {
          opacity: value,
          transform: [
            {
              translateY: value.interpolate({
                inputRange: [0, 1],
                outputRange: [6, 0],
              }),
            },
          ],
        },
      ]}
    >
      {children}
    </Animated.View>
  );
}

export function AnimatedProgress({ value }: { value: number }) {
  const reduced = useReducedMotion();
  const ratio = Math.max(0, Math.min(1, value));
  const [progress] = useState(() => new Animated.Value(ratio));
  useEffect(() => {
    if (reduced) progress.setValue(ratio);
    else
      Animated.timing(progress, {
        toValue: ratio,
        duration: 220,
        easing: Easing.out(Easing.quad),
        useNativeDriver: false,
      }).start();
    return () => progress.stopAnimation();
  }, [ratio, progress, reduced]);
  return (
    <View
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: 100, now: Math.round(ratio * 100) }}
      style={{
        height: 4,
        backgroundColor: colors.sage,
        borderRadius: 3,
        overflow: "hidden",
      }}
    >
      <Animated.View
        style={{
          height: 4,
          borderRadius: 3,
          backgroundColor: "#91A67F",
          width: progress.interpolate({
            inputRange: [0, 1],
            outputRange: ["0%", "100%"],
          }),
        }}
      />
    </View>
  );
}

export function SelectionLine({ selected }: { selected: boolean }) {
  const reduced = useReducedMotion();
  const [value] = useState(() => new Animated.Value(selected ? 1 : 0));
  useEffect(() => {
    if (reduced) value.setValue(selected ? 1 : 0);
    else
      Animated.timing(value, {
        toValue: selected ? 1 : 0,
        duration: 150,
        useNativeDriver: nativeAnimationDriver,
      }).start();
    return () => value.stopAnimation();
  }, [selected, reduced, value]);
  return (
    <Animated.View
      style={{
        height: 2,
        backgroundColor: colors.accentBorder,
        borderRadius: 1,
        opacity: value,
        transform: [{ scaleX: value }],
      }}
    />
  );
}

// A brief sage wash only after an actual completion, never on load or Undo.
export function useCompletionMotion(done: boolean) {
  const reduced = useReducedMotion();
  const previous = useRef(done);
  const [pulse] = useState(() => new Animated.Value(0));
  useEffect(() => {
    const completed = done && !previous.current;
    previous.current = done;
    pulse.stopAnimation();
    pulse.setValue(0);
    if (!completed || reduced) return;
    const animation = Animated.sequence([
      Animated.timing(pulse, {
        toValue: 1,
        duration: 140,
        easing: Easing.out(Easing.quad),
        useNativeDriver: nativeAnimationDriver,
        isInteraction: false,
      }),
      Animated.timing(pulse, {
        toValue: 0,
        duration: 580,
        easing: Easing.inOut(Easing.quad),
        useNativeDriver: nativeAnimationDriver,
        isInteraction: false,
      }),
    ]);
    animation.start();
    return () => {
      animation.stop();
      pulse.setValue(0);
    };
  }, [done, reduced, pulse]);
  return {
    wash: {
      opacity: pulse.interpolate({ inputRange: [0, 1], outputRange: [0, 0.5] }),
    },
    check: {
      transform: [
        {
          scale: pulse.interpolate({
            inputRange: [0, 1],
            outputRange: [1, 1.1],
          }),
        },
      ],
    },
  };
}
