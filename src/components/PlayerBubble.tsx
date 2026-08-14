import React, { useEffect, useRef } from "react";
import { Animated, Pressable, StyleSheet, Text, View } from "react-native";
import { colors, elevation, gradients, motion, radius, type } from "../theme";
import { textColorFor } from "../utils";
import Gradient from "./Gradient";
import { usePressScale } from "./usePressScale";

// One player, as a bead in their own colour with their name under it. A
// roster of twenty reads as a table of people this way; the same twenty as
// name-shaped pills read as a list of settings, which is what they were.
//
// Tap turns somebody out of the game — the bead drains to an empty ring
// but keeps its place, so "who is sitting this one out" is still part of
// the picture rather than something that vanished.
const SIZE = 52;
const SLOT = 64;

type Props = {
  name: string;
  // The player's colour. Left out by the "＋" bubble.
  color?: string;
  active?: boolean;
  onPress?: () => void;
  onLongPress?: () => void;
  // The dashed "add somebody" bubble at the end of the row.
  add?: boolean;
  // Bigger than roster size — the online screen shows one of these as a
  // preview of the bead you are about to walk into the room with.
  size?: number;
  showName?: boolean;
};

export default function PlayerBubble({
  name,
  color,
  active = true,
  onPress,
  onLongPress,
  add = false,
  size = SIZE,
  showName = true,
}: Props) {
  const press = usePressScale(0.9);
  const tint = color ?? colors.textDim;
  const lit = active && !add;

  // Pops on the way back in only — dropping out should be quiet.
  const pop = useRef(new Animated.Value(1)).current;
  const wasActive = useRef(active);
  useEffect(() => {
    if (active && !wasActive.current) {
      pop.setValue(0.86);
      Animated.spring(pop, { toValue: 1, ...motion.pop, useNativeDriver: true }).start();
    }
    wasActive.current = active;
  }, [active, pop]);

  const initial = add ? "＋" : (name.trim()[0] ?? "?").toUpperCase();

  return (
    <Animated.View
      style={[
        styles.slot,
        { width: Math.max(SLOT, size + 8) },
        { transform: [{ scale: pop }, { scale: press.scale }] },
      ]}
    >
      <Pressable
        onPress={onPress}
        onLongPress={onLongPress}
        onPressIn={press.onPressIn}
        onPressOut={press.onPressOut}
        style={({ pressed }) => [styles.hit, pressed && styles.pressed]}
        accessibilityRole="button"
        accessibilityLabel={name}
      >
        <View
          style={[
            styles.bead,
            { width: size, height: size },
            add && styles.beadAdd,
            !add && !active && styles.beadOff,
            lit && [{ borderColor: tint }, elevation.glow(tint)],
          ]}
        >
          {/* Only a bead that is in play is filled; the gradient plus the
              gloss above it is what makes it read as a bead and not a
              printed circle. */}
          {lit ? (
            <>
              <Gradient from={gradients.of(tint)[0]} to={gradients.of(tint)[1]} angle={0.85} />
              {/* Faded rather than a flat band — at roster size a band
                  passes for a highlight, but blown up to the online
                  screen's preview it reads as a two-tone circle. */}
              <View style={styles.gloss} pointerEvents="none">
                <Gradient from="rgba(255,255,255,0.34)" to="rgba(255,255,255,0)" angle={1} />
              </View>
            </>
          ) : null}
          <Text
            style={[
              styles.initial,
              { fontSize: Math.round(size * 0.4) },
              add && styles.initialAdd,
              lit ? { color: textColorFor(tint) } : styles.initialOff,
            ]}
          >
            {initial}
          </Text>
        </View>

        {showName ? (
          <Text
            style={[styles.name, { width: Math.max(SLOT, size + 8) }, !active && styles.nameOff]}
            numberOfLines={1}
          >
            {add ? "" : name}
          </Text>
        ) : null}
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  slot: {
    width: SLOT,
  },
  hit: {
    alignItems: "center",
    paddingVertical: 2,
  },
  pressed: {
    opacity: 0.8,
  },
  bead: {
    width: SIZE,
    height: SIZE,
    borderRadius: radius.pill,
    borderWidth: 2,
    borderColor: "transparent",
    backgroundColor: colors.chip,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  beadOff: {
    borderColor: colors.borderSoft,
    backgroundColor: colors.chip,
  },
  beadAdd: {
    borderColor: colors.border,
    borderStyle: "dashed",
    backgroundColor: "transparent",
  },
  gloss: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    height: "52%",
  },
  initial: {
    ...type.heading,
    fontSize: 21,
    color: colors.text,
  },
  initialAdd: {
    fontSize: 19,
    color: colors.textDim,
  },
  initialOff: {
    color: colors.textFaint,
  },
  name: {
    ...type.caption,
    fontSize: 11,
    letterSpacing: 0,
    color: colors.textDim,
    textAlign: "center",
    width: SLOT,
    paddingTop: 5,
  },
  nameOff: {
    color: colors.textFaint,
  },
});
