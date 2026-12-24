import { useCallback, useState } from "react";
import { Animated, Easing, Image, View } from "react-native";
import { useFocusEffect } from "expo-router";
import { nativeAnimationDriver, useReducedMotion } from "./motion";

const artwork = require("../../assets/psyduck-source.png");

/** Decorative, local artwork: no extra focus stop, touch target or network request. */
export function PsyduckMascot({
  size = 60,
  greet = false,
  testID = "empty-mascot",
}: {
  size?: number;
  greet?: boolean;
  testID?: string;
}) {
  const reduced = useReducedMotion();
  const [tilt] = useState(() => new Animated.Value(0));
  useFocusEffect(
    useCallback(() => {
      tilt.stopAnimation();
      tilt.setValue(0);
      if (!greet || reduced) return;
      const animation = Animated.sequence([
        Animated.delay(220),
        Animated.timing(tilt, {
          toValue: -1,
          duration: 300,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: nativeAnimationDriver,
          isInteraction: false,
        }),
        Animated.delay(180),
        Animated.timing(tilt, {
          toValue: 0,
          duration: 400,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: nativeAnimationDriver,
          isInteraction: false,
        }),
      ]);
      animation.start();
      return () => {
        animation.stop();
        tilt.setValue(0);
      };
    }, [greet, reduced, tilt]),
  );
  return (
    <View
      testID={testID}
      pointerEvents="none"
      accessible={false}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      aria-hidden
      style={{
        width: size + 8,
        height: size + 8,
        alignItems: "center",
        justifyContent: "center",
        flexShrink: 0,
      }}
    >
      <Animated.View
        testID={`${testID}-tilt`}
        style={{
          transform: [
            {
              rotate: tilt.interpolate({
                inputRange: [-1, 0],
                outputRange: ["-7deg", "0deg"],
              }),
            },
          ],
        }}
      >
        <Image
          source={artwork}
          accessible={false}
          resizeMode="contain"
          fadeDuration={0}
          style={{ width: size, height: size }}
        />
      </Animated.View>
    </View>
  );
}
