import React, { useRef, useState } from "react";
import { Animated, Pressable, StyleSheet, Text, View } from "react-native";
import Svg, { Line } from "react-native-svg";
import { t } from "../i18n";
import { alpha, colors, elevation, motion, radius, spacing, type } from "../theme";
import Gradient from "./Gradient";

// The woven back of the deck. A card that is face down was a flat panel
// with a word floating in the middle of it; this is the thing that makes
// it read as the back of a card instead.
//
// `slice` keeps the weave at 45° whatever shape the card is, by cropping
// rather than stretching — a squashed lattice reads as a mistake. The
// opacities are attributes, not rgba() in the stroke: Android's SVG drops
// the alpha channel out of a colour string and paints it solid.
function Weave({ color }: { color: string }) {
  const steps = Array.from({ length: 15 }, (_, i) => i * 14);
  return (
    <Svg width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice">
      {steps.map((s) => (
        <Line
          key={`a${s}`}
          x1={s - 100}
          y1={0}
          x2={s}
          y2={100}
          stroke={color}
          strokeOpacity={0.09}
          strokeWidth={1.6}
        />
      ))}
      {steps.map((s) => (
        <Line
          key={`b${s}`}
          x1={s}
          y1={0}
          x2={s - 100}
          y2={100}
          stroke={color}
          strokeOpacity={0.055}
          strokeWidth={1.6}
        />
      ))}
    </Svg>
  );
}

type Props = {
  // Whose card this is — the front carries their name and colour.
  name: string;
  color: string;
  // The colour of the face: a role's colour, or the player's own.
  faceColor?: string;
  children: React.ReactNode;
  onPeeked?: () => void;
};

// The card you hold to look at. Both faces are dark and outlined in a
// colour — the player's on the front, the role's (or theirs) on the back.
// Holding it lifts it towards you as it turns, which is most of why the
// reveal feels like a reveal.
export default function FlipCard({ name, color, faceColor, children, onPeeked }: Props) {
  const [holding, setHolding] = useState(false);
  const [peeked, setPeeked] = useState(false);
  const flip = useRef(new Animated.Value(0)).current;

  const pressIn = () => {
    setHolding(true);
    if (!peeked) {
      setPeeked(true);
      onPeeked?.();
    }
    Animated.spring(flip, { toValue: 1, ...motion.soft, useNativeDriver: true }).start();
  };
  const pressOut = () => {
    setHolding(false);
    Animated.spring(flip, { toValue: 0, ...motion.soft, useNativeDriver: true }).start();
  };

  const frontRotate = flip.interpolate({ inputRange: [0, 1], outputRange: ["0deg", "180deg"] });
  const backRotate = flip.interpolate({ inputRange: [0, 1], outputRange: ["180deg", "360deg"] });
  // Comes towards you through the turn and settles a touch larger — the
  // card is in your hands now, not on the table.
  const lift = flip.interpolate({ inputRange: [0, 0.5, 1], outputRange: [1, 1.06, 1.03] });
  const back = faceColor ?? color;

  return (
    <View style={styles.wrap}>
      <Text style={[styles.owner, { color }]}>{name}</Text>
      <Text style={styles.instruction}>{peeked && !holding ? " " : t("holdCardInstr")}</Text>

      <Pressable onPressIn={pressIn} onPressOut={pressOut} style={styles.area}>
        <Animated.View style={[styles.stack, { transform: [{ scale: lift }] }]}>
          {/* face down */}
          <Animated.View
            style={[
              styles.face,
              { borderColor: color },
              elevation.glow(color),
              { transform: [{ perspective: 1200 }, { rotateY: frontRotate }] },
            ]}
          >
            {/* The back of the deck: every card in the game shares it, so
                nothing about a face-down card gives anything away. */}
            <View style={[styles.pattern, { backgroundColor: alpha(color, 0.06) }]}>
              <Weave color={color} />
            </View>
            {/* The printed edge every playing card has. */}
            <View
              style={[styles.innerFrame, { borderColor: alpha(color, 0.28) }]}
              pointerEvents="none"
            />
            <Text style={[styles.logo, { color }]}>IMP</Text>
            {/* A pill rather than loose letters — it is the one thing on
                this face you are meant to do. */}
            <View style={[styles.holdPill, { borderColor: alpha(color, 0.5) }]}>
              <Text style={styles.holdHint}>{t("holdToReveal")}</Text>
            </View>
          </Animated.View>

          {/* what you secretly got */}
          <Animated.View
            style={[
              styles.face,
              styles.backFace,
              { borderColor: back },
              elevation.glowStrong(back),
              { transform: [{ perspective: 1200 }, { rotateY: backRotate }] },
            ]}
          >
            <Gradient from={alpha(back, 0.22)} to={alpha(back, 0.03)} angle={0.85} />
            {children}
          </Animated.View>
        </Animated.View>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  // Centred, not pinned to the top — the card should sit in the middle
  // of the screen, and give way when the keyboard comes up.
  // No flex:1 — the block is only as tall as the name plus the card, so
  // whatever sits around it can centre the whole thing properly.
  wrap: {
    alignItems: "center",
    alignSelf: "stretch",
    flexShrink: 1,
  },
  owner: { fontSize: 26, fontWeight: "900" },
  instruction: {
    fontSize: 14,
    color: colors.textDim,
    marginTop: spacing.xs,
    marginBottom: spacing.sm,
    minHeight: 20,
  },
  area: {
    width: "86%",
    aspectRatio: 0.72,
    maxHeight: 430,
    // Shrinks a long way when the keyboard is up, so the answer box and
    // its button always stay above it.
    minHeight: 120,
    flexShrink: 1,
  },
  stack: {
    flex: 1,
  },
  face: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    borderRadius: radius.lg,
    borderWidth: 3,
    backgroundColor: colors.card,
    alignItems: "center",
    justifyContent: "center",
    padding: spacing.md,
    overflow: "hidden",
    backfaceVisibility: "hidden",
  },
  backFace: { gap: spacing.sm },
  pattern: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  innerFrame: {
    position: "absolute",
    top: 12,
    left: 12,
    right: 12,
    bottom: 12,
    borderRadius: radius.md,
    borderWidth: 1,
  },
  logo: { fontSize: 54, fontWeight: "900", letterSpacing: 4 },
  holdPill: {
    position: "absolute",
    bottom: 26,
    borderRadius: radius.pill,
    borderWidth: 1,
    paddingVertical: 7,
    paddingHorizontal: spacing.sm + 2,
    backgroundColor: alpha(colors.bg, 0.5),
  },
  holdHint: {
    ...type.eyebrow,
    fontSize: 11,
    letterSpacing: 2,
    color: colors.textDim,
  },
});
