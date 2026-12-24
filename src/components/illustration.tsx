import React, { useEffect, useId, useRef, useState } from "react";
import { Animated, Easing, StyleSheet, View } from "react-native";
import Svg, {
  Path,
  Circle,
  Rect,
  Ellipse,
  G,
  Defs,
  LinearGradient,
  RadialGradient,
  Stop,
  ClipPath,
} from "react-native-svg";
import { DayPhase, roomPalettes } from "../lib/room";
import { nativeAnimationDriver, useReducedMotion } from "./motion";

// All layers share this opening; the landscape is clipped to the same arch as the frame.
const windowOpening = "M90 181V96a60 60 0 0 1 120 0v85Z";
function Sky({ phase }: { phase: DayPhase }) {
  const id = useId().replace(/:/g, "");
  const p = roomPalettes[phase];
  return (
    <Svg width="100%" height="100%" viewBox="0 0 300 230">
      <Defs>
        <LinearGradient id={`${id}-sky`} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={p.sky} />
          <Stop offset="1" stopColor={p.horizon} />
        </LinearGradient>
        <ClipPath id={`${id}-arch`}>
          <Path d={windowOpening} />
        </ClipPath>
      </Defs>
      <G clipPath={`url(#${id}-arch)`}>
        <Rect x="89" y="35" width="122" height="147" fill={`url(#${id}-sky)`} />
        {phase === "night" ? (
          <>
            <Path
              d="M174 53a14 14 0 1 0 14 22 16 16 0 0 1-14-22Z"
              fill="#F7E8C5"
            />
            {[
              [111, 74],
              [142, 53],
              [194, 103],
              [127, 103],
              [153, 88],
            ].map(([x, y]) => (
              <Circle
                key={x}
                cx={x}
                cy={y}
                r="1.2"
                fill="#FCF2D9"
                opacity=".85"
              />
            ))}
          </>
        ) : (
          <>
            <Circle
              cx={phase === "dusk" ? 181 : 172}
              cy={phase === "dusk" ? 126 : 79}
              r="20"
              fill={phase === "dusk" ? "#F4CCA7" : "#F4E7B7"}
              opacity=".45"
            />
            <Circle
              cx={phase === "dusk" ? 181 : 172}
              cy={phase === "dusk" ? 126 : 79}
              r="14"
              fill={phase === "dusk" ? "#EDB68F" : "#EDD89E"}
            />
          </>
        )}
        <Path d="M86 150c23-25 43-27 66-12s40 12 62-4v52H86Z" fill={p.hill} />
        <Path
          d="M85 171c26-23 49-21 69-10s40 9 61-2v27H85Z"
          fill={p.foreground}
        />
        <Path
          d="M117 184q15-25 37-32"
          stroke={p.horizon}
          strokeWidth="2"
          fill="none"
          opacity=".2"
        />
      </G>
    </Svg>
  );
}

function ChangingSky({ phase }: { phase: DayPhase }) {
  const reduced = useReducedMotion();
  const previous = useRef(phase);
  const [underneath, setUnderneath] = useState(phase);
  const [fade] = useState(() => new Animated.Value(1));
  useEffect(() => {
    setUnderneath(previous.current);
    if (reduced || previous.current === phase) fade.setValue(1);
    else {
      fade.setValue(0);
      Animated.timing(fade, {
        toValue: 1,
        duration: 1000,
        useNativeDriver: nativeAnimationDriver,
        isInteraction: false,
      }).start();
    }
    previous.current = phase;
    return () => fade.stopAnimation();
  }, [phase, reduced, fade]);
  return (
    <>
      <View style={StyleSheet.absoluteFill}>
        <Sky phase={underneath} />
      </View>
      <Animated.View style={[StyleSheet.absoluteFill, { opacity: fade }]}>
        <Sky phase={phase} />
      </Animated.View>
    </>
  );
}

export function LittleWindow({
  size = 160,
  phase = "afternoon",
  complete = false,
  day = "",
  windDown = false,
}: {
  size?: number;
  phase?: DayPhase;
  complete?: boolean;
  day?: string;
  windDown?: boolean;
}) {
  const reduced = useReducedMotion();
  const scale = size / 300;
  const id = useId().replace(/:/g, "");
  const [curtains] = useState(() => new Animated.Value(1));
  const [opening] = useState(() => new Animated.Value(complete ? 1 : 0));
  const [breeze] = useState(() => new Animated.Value(0));
  const [lamp] = useState(() => new Animated.Value(0));
  const playedMorning = useRef("");
  const effectivePhase = windDown ? "night" : phase;
  const lampOn = effectivePhase === "dusk" || effectivePhase === "night";
  useEffect(() => {
    if (reduced) {
      curtains.setValue(1);
      return;
    }
    if (
      phase === "morning" &&
      !windDown &&
      playedMorning.current !== day + phase
    ) {
      playedMorning.current = day + phase;
      curtains.setValue(0);
      const animation = Animated.timing(curtains, {
        toValue: 1,
        delay: 180,
        duration: 1700,
        easing: Easing.inOut(Easing.cubic),
        useNativeDriver: nativeAnimationDriver,
        isInteraction: false,
      });
      animation.start();
      return () => animation.stop();
    } else curtains.setValue(1);
    return () => curtains.stopAnimation();
  }, [phase, day, windDown, reduced, curtains]);
  useEffect(() => {
    if (reduced) {
      opening.setValue(complete ? 1 : 0);
      breeze.setValue(0);
      return;
    }
    const movement = Animated.timing(opening, {
      toValue: complete ? 1 : 0,
      duration: 800,
      easing: Easing.inOut(Easing.cubic),
      useNativeDriver: nativeAnimationDriver,
      isInteraction: false,
    });
    movement.start();
    const sway = Animated.sequence([
      Animated.delay(450),
      Animated.timing(breeze, {
        toValue: 1,
        duration: 500,
        useNativeDriver: nativeAnimationDriver,
        isInteraction: false,
      }),
      Animated.timing(breeze, {
        toValue: -0.6,
        duration: 600,
        useNativeDriver: nativeAnimationDriver,
        isInteraction: false,
      }),
      Animated.timing(breeze, {
        toValue: 0.3,
        duration: 500,
        useNativeDriver: nativeAnimationDriver,
        isInteraction: false,
      }),
      Animated.timing(breeze, {
        toValue: 0,
        duration: 450,
        useNativeDriver: nativeAnimationDriver,
        isInteraction: false,
      }),
    ]);
    if (complete) sway.start();
    else breeze.setValue(0);
    return () => {
      movement.stop();
      sway.stop();
      breeze.stopAnimation();
    };
  }, [complete, reduced, opening, breeze]);
  useEffect(() => {
    if (reduced) lamp.setValue(1);
    else if (lampOn) {
      lamp.setValue(0);
      Animated.timing(lamp, {
        toValue: 1,
        duration: 1200,
        useNativeDriver: nativeAnimationDriver,
        isInteraction: false,
      }).start();
    } else lamp.setValue(0);
    return () => lamp.stopAnimation();
  }, [lamp, reduced, lampOn]);
  return (
    <View
      testID="room-window"
      accessibilityRole="image"
      accessibilityLabel={`${roomPalettes[effectivePhase].label}. ${complete ? "The window is open; today’s tasks are complete." : "A quiet window with curtains, a plant and books."}`}
      style={{ width: size, height: (size * 230) / 300 }}
    >
      <View
        pointerEvents="none"
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={StyleSheet.absoluteFill}
      >
        <ChangingSky phase={effectivePhase} />
        <Animated.View
          style={[
            StyleSheet.absoluteFill,
            {
              opacity: curtains.interpolate({
                inputRange: [0, 1],
                outputRange: [0, effectivePhase === "night" ? 0.06 : 0.55],
              }),
            },
          ]}
        >
          <Svg width="100%" height="100%" viewBox="0 0 300 230">
            <Defs>
              <LinearGradient id={`${id}-light`} x1="0" y1="0" x2="1" y2="1">
                <Stop
                  offset="0"
                  stopColor={effectivePhase === "dusk" ? "#E8BC96" : "#EBDDAD"}
                  stopOpacity=".65"
                />
                <Stop offset="1" stopColor="#EBDDAD" stopOpacity="0" />
              </LinearGradient>
            </Defs>
            <Path d="M96 180h108l74 37H121Z" fill={`url(#${id}-light)`} />
          </Svg>
        </Animated.View>
        <Svg
          width="100%"
          height="100%"
          viewBox="0 0 300 230"
          style={StyleSheet.absoluteFill}
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <Defs>
            <LinearGradient id={`${id}-frame`} x1="0" y1="0" x2="1" y2="1">
              <Stop offset="0" stopColor="#FFF7E2" />
              <Stop offset=".6" stopColor="#EDE0BF" />
              <Stop offset="1" stopColor="#D3BE96" />
            </LinearGradient>
          </Defs>
          <Ellipse
            cx="148"
            cy="215"
            rx="115"
            ry="6"
            fill="#6E7D62"
            opacity=".09"
          />
          <Path
            d="M80 184V96a70 70 0 0 1 140 0v88ZM90 181V96a60 60 0 0 1 120 0v85Z"
            fillRule="evenodd"
            fill={`url(#${id}-frame)`}
            stroke="#A08C69"
            strokeWidth="1.6"
          />
          <Path
            d="M84 178V96a66 66 0 0 1 132 0v82"
            fill="none"
            stroke="#FAF8EF"
            strokeWidth="1.8"
            opacity=".9"
          />
          <Path d="M150 37v144" stroke="#AE9B77" strokeWidth="3" />
          <Path
            d="M72 182h156l7 5H65Z"
            fill="#F1E3C4"
            stroke="#AB9672"
            strokeWidth="1.3"
          />
          <Rect
            x="65"
            y="187"
            width="170"
            height="7"
            rx="2.8"
            fill="#D2BE97"
            stroke="#A18D69"
            strokeWidth="1.2"
          />
          <Path d="M72 189h156" stroke="#FFF3D8" strokeWidth="1.2" />
        </Svg>
        {[false, true].map((right) => (
          <Animated.View
            key={String(right)}
            testID={right ? "window-sash" : undefined}
            style={{
              position: "absolute",
              left: (right ? 150 : 90) * scale,
              top: 36 * scale,
              width: 60 * scale,
              height: 144 * scale,
              transformOrigin: right ? "right center" : "left center",
              transform: [
                { perspective: 400 },
                {
                  rotateY: opening.interpolate({
                    inputRange: [0, 1],
                    outputRange: ["0deg", right ? "-38deg" : "38deg"],
                  }),
                },
              ],
            }}
          >
            <Svg
              width="100%"
              height="100%"
              viewBox="0 0 60 144"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <Path
                d={
                  right
                    ? "M1.2 1.2C33 1.2 58.8 27.5 58.8 60v82.8H1.2Z"
                    : "M1.2 142.8V60C1.2 27.5 27 1.2 58.8 1.2v141.6Z"
                }
                fill="#FFFBEA"
                fillOpacity={effectivePhase === "night" ? 0.035 : 0.09}
                stroke="#A58F69"
                strokeWidth="1.5"
              />
              <Path d="M2 77h56" stroke="#AE9973" strokeWidth="2.2" />
              <Path
                d="M11 67 37 41m-25 39 15-15"
                stroke="#FFFFFF"
                strokeWidth="2.2"
                opacity={effectivePhase === "night" ? 0.08 : 0.28}
              />
              <Path
                d={right ? "M7 95v10h4" : "M53 95v10h-4"}
                stroke="#97815D"
                strokeWidth="2"
                fill="none"
              />
            </Svg>
          </Animated.View>
        ))}
        {[false, true].map((right) => (
          <Animated.View
            key={String(right)}
            testID={right ? undefined : "window-curtain"}
            style={{
              position: "absolute",
              left: (right ? 150 : 70) * scale,
              top: 20 * scale,
              width: 80 * scale,
              height: 163 * scale,
              transformOrigin: right ? "right top" : "left top",
              transform: [
                {
                  scaleX: curtains.interpolate({
                    inputRange: [0, 1],
                    outputRange: [1, 0.24],
                  }),
                },
                {
                  rotate: breeze.interpolate({
                    inputRange: [-1, 1],
                    outputRange: [
                      right ? "-4deg" : "4deg",
                      right ? "4deg" : "-4deg",
                    ],
                  }),
                },
              ],
            }}
          >
            <Svg
              width="100%"
              height="100%"
              viewBox="0 0 80 163"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <Defs>
                <LinearGradient
                  id={`${id}-cloth-${right}`}
                  x1="0"
                  y1="0"
                  x2="1"
                  y2="0"
                >
                  <Stop offset="0" stopColor="#E4CD97" />
                  <Stop offset=".35" stopColor="#FFF0CB" />
                  <Stop offset=".7" stopColor="#F3E0AF" />
                  <Stop offset="1" stopColor="#DDC48D" />
                </LinearGradient>
              </Defs>
              <Path
                d="M2 6Q40 3 78 6l-1 148q-10 8-20 2-10 6-19 0-10 6-19 0-9 6-16 0Z"
                fill={`url(#${id}-cloth-${right})`}
                stroke="#CBB47F"
                strokeWidth="1.3"
              />
              <Path
                d="M18 9q-3 62 1 141M40 8q-3 69 0 143M61 9q-4 75-1 141"
                stroke="#BCA16D"
                opacity=".45"
                strokeWidth="1.5"
                fill="none"
              />
              <Path
                d="M23 12q-1 65 1 134M45 11v137M66 12q-2 68-1 134"
                stroke="#FFF9E9"
                opacity=".6"
                strokeWidth="1.8"
                fill="none"
              />
              <Path
                d="M4 151q8 6 16 0 9 6 18 0 10 6 19 0 9 6 19 0"
                stroke="#D8BC85"
                strokeWidth="1"
                fill="none"
              />
            </Svg>
          </Animated.View>
        ))}
        <Svg
          width="100%"
          height="100%"
          viewBox="0 0 300 230"
          style={StyleSheet.absoluteFill}
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <Defs>
            <LinearGradient id={`${id}-pot`} x1="0" y1="0" x2="1" y2=".3">
              <Stop offset="0" stopColor="#D9AD8C" />
              <Stop offset="1" stopColor="#BB886C" />
            </LinearGradient>
          </Defs>
          <Path d="M66 18h168" stroke="#AC9470" strokeWidth="2.4" />
          <Circle
            cx="63"
            cy="18"
            r="3.3"
            fill="#CCB184"
            stroke="#A38C66"
            strokeWidth="1"
          />
          <Circle
            cx="237"
            cy="18"
            r="3.3"
            fill="#CCB184"
            stroke="#A38C66"
            strokeWidth="1"
          />
          <Path
            d="M73 20v5m9-5v5m136-5v5m9-5v5"
            stroke="#A79D80"
            strokeWidth="2"
          />
          <Ellipse
            cx="57"
            cy="208"
            rx="25"
            ry="3.5"
            fill="#7A795D"
            opacity=".12"
          />
          <Path
            d="M56 180q-8-27-8-60m7 40q16-16 21-32m-24 20q-16-10-21-25"
            fill="none"
            stroke="#6C825B"
            strokeWidth="1.8"
          />
          <Path d="M47 131q-20-2-21-25 22 4 21 25Z" fill="#90AA7C" />
          <Path d="M57 153q-1-24 25-31-3 25-25 31Z" fill="#769462" />
          <Path d="M48 122q-14-18-3-37 15 17 3 37Z" fill="#ABBB95" />
          <Path
            d="m32 113 12 15m20 16 12-15m-29-35 1 20"
            stroke="#D1DDBD"
            strokeWidth="1"
            opacity=".5"
          />
          <Path
            d="M36 178h43l-5 25q-1 3-4 3H45q-4 0-4-3Z"
            fill={`url(#${id}-pot)`}
            stroke="#B9896D"
            strokeWidth="1"
          />
          <Rect
            x="33"
            y="174"
            width="49"
            height="7"
            rx="2.8"
            fill="#DBB293"
            stroke="#C69979"
            strokeWidth="1"
          />
          <Path d="M39 176h36" stroke="#EFCEAC" strokeWidth="1.2" />
          <Rect
            x="178"
            y="201"
            width="79"
            height="10"
            rx="2.4"
            fill="#93A485"
            stroke="#7D9070"
            strokeWidth="1"
          />
          <Path d="M185 204h68v4h-68" fill="#F7F1E3" />
          <Path d="M188 206h61" stroke="#D9D5C2" strokeWidth=".7" />
          <G transform="rotate(-6 219 194)">
            <Rect
              x="185"
              y="189"
              width="66"
              height="10"
              rx="2.3"
              fill="#CEAB8D"
              stroke="#B8987C"
              strokeWidth="1"
            />
            <Path d="M191 192h56v4h-56" fill="#FCF4E5" />
            <Path d="M194 194h49" stroke="#E0D2B9" strokeWidth=".7" />
          </G>
          {!lampOn && (
            <>
              <Ellipse
                cx="234"
                cy="188"
                rx="17"
                ry="2.3"
                fill="#94967A"
                opacity=".1"
              />
              <Path
                d="M245 167h4q9 0 8 8t-12 7"
                fill="none"
                stroke="#A4A486"
                strokeWidth="1.6"
              />
              <Path
                d="M219 165h27v17q0 6-7 6h-13q-7 0-7-6Z"
                fill="#F6F0DD"
                stroke="#A4A486"
                strokeWidth="1.3"
              />
              <Ellipse
                cx="232.5"
                cy="165"
                rx="13.5"
                ry="2.8"
                fill="#E4DCC3"
                stroke="#B9B394"
                strokeWidth="1"
              />
              <Ellipse cx="232.5" cy="165" rx="10.5" ry="1.6" fill="#B8A386" />
              <Path d="M224 172v8" stroke="#FFFBEF" strokeWidth="1.6" />
            </>
          )}
        </Svg>
        {lampOn && (
          <Animated.View
            testID="window-lamp"
            style={[StyleSheet.absoluteFill, { opacity: lamp }]}
          >
            <Svg
              width="100%"
              height="100%"
              viewBox="0 0 300 230"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <Defs>
                <RadialGradient id={`${id}-lamp`}>
                  <Stop offset="0" stopColor="#F4D99C" stopOpacity=".7" />
                  <Stop offset="1" stopColor="#F4D99C" stopOpacity="0" />
                </RadialGradient>
              </Defs>
              <G transform="translate(-35.4 -28.05) scale(1.15)">
                <Ellipse
                  cx="237"
                  cy="173"
                  rx="46"
                  ry="35"
                  fill={`url(#${id}-lamp)`}
                />
                <Path
                  d="M236 166v19m-11 2q11-3 22 0"
                  stroke="#C2AD83"
                  strokeWidth="2"
                  fill="none"
                />
                <Path
                  d="M226 140h20l10 26q-20 4-40 0Z"
                  fill="#F5DFA5"
                  stroke="#D3B87F"
                  strokeWidth="1.3"
                />
                <Path
                  d="M229 143h14l7 21"
                  fill="none"
                  stroke="#F7E5BE"
                  strokeWidth="1.5"
                />
                <Path
                  d="M218 168q18 3 36 0"
                  stroke="#EACF93"
                  strokeWidth="1.8"
                />
              </G>
            </Svg>
          </Animated.View>
        )}
      </View>
    </View>
  );
}

export function WritingLight({ children }: { children: React.ReactNode }) {
  const reduced = useReducedMotion();
  const id = useId().replace(/:/g, "");
  const [light] = useState(() => new Animated.Value(reduced ? 1 : 0));
  useEffect(() => {
    if (reduced) light.setValue(1);
    else {
      light.setValue(0);
      Animated.timing(light, {
        toValue: 1,
        duration: 1100,
        easing: Easing.out(Easing.quad),
        useNativeDriver: nativeAnimationDriver,
        isInteraction: false,
      }).start();
    }
    return () => light.stopAnimation();
  }, [light, reduced]);
  return (
    <View
      testID="writing-light"
      style={{
        borderRadius: 18,
        overflow: "hidden",
        backgroundColor: "#FDFBF4",
        borderWidth: 1,
        borderColor: "#EBE3D1",
      }}
    >
      <Animated.View
        testID="writing-glow"
        pointerEvents="none"
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={[StyleSheet.absoluteFill, { opacity: light }]}
      >
        <Svg
          width="100%"
          height="100%"
          preserveAspectRatio="none"
          viewBox="0 0 500 360"
        >
          <Defs>
            <RadialGradient id={id} cx=".85" cy=".05" rx=".9" ry="1">
              <Stop offset="0" stopColor="#F2D58B" stopOpacity=".45" />
              <Stop offset="1" stopColor="#FAF6E8" stopOpacity="0" />
            </RadialGradient>
          </Defs>
          <Rect width="500" height="360" fill={`url(#${id})`} />
        </Svg>
      </Animated.View>
      <View
        pointerEvents="none"
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={{ position: "absolute", right: 15, top: 12 }}
      >
        <Svg width="35" height="38" viewBox="0 0 40 44">
          <Path
            d="m12 5-7 17h29L27 5Z"
            fill="#E5D0A4"
            stroke="#AD9A73"
            strokeWidth="1.2"
          />
          <Path
            d="M20 22v14m-8 1h16"
            stroke="#AD9A73"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
        </Svg>
      </View>
      <View style={{ padding: 12, paddingTop: 16 }}>{children}</View>
    </View>
  );
}

export function RoomPanelGlow({ phase }: { phase: DayPhase }) {
  const id = useId().replace(/:/g, "");
  const dark = roomPalettes[phase].dark;
  return (
    <View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={StyleSheet.absoluteFill}
    >
      <Svg
        width="100%"
        height="100%"
        viewBox="0 0 600 200"
        preserveAspectRatio="none"
      >
        <Defs>
          <RadialGradient id={id} cx="85%" cy="70%" rx="45%" ry="100%">
            <Stop
              offset="0"
              stopColor={dark ? "#EFC88F" : "#FFF0BB"}
              stopOpacity={dark ? 0.22 : 0.4}
            />
            <Stop
              offset="1"
              stopColor={dark ? "#EFC88F" : "#FFF0BB"}
              stopOpacity="0"
            />
          </RadialGradient>
        </Defs>
        <Rect width="600" height="200" fill={`url(#${id})`} />
      </Svg>
    </View>
  );
}
