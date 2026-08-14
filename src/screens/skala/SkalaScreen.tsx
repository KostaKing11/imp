import React, { useEffect, useRef, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import Appear from "../../components/Appear";
import Confetti from "../../components/Confetti";
import BigButton from "../../components/BigButton";
import Dial from "../../components/Dial";
import PlayerBubble from "../../components/PlayerBubble";
import PlayerCard from "../../components/PlayerCard";
import Screen from "../../components/Screen";
import TextField from "../../components/TextField";
import { useScrollToInputOnKeyboard } from "../../components/useScrollToInput";
import { createSkalaRound, scoreSkalaRound, skalaIsOver, skalaWinners } from "../../game/skalaEngine";
import { Player, SkalaGame, SkalaRound, skalaPoints, SpectrumCategoryState } from "../../game/types";
import { roundsWord, t, tf } from "../../i18n";
import { alpha, colors, radius, spacing, type } from "../../theme";

type Props = {
  players: Player[];
  categories: SpectrumCategoryState[];
  game: SkalaGame;
  setGame: (game: SkalaGame) => void;
  onLeave: () => void;
  // Leaving a finished game asks nothing — there is no round to lose.
  onQuit: () => void;
  onDone: () => void;
};

// Pass-and-play Skala. One screen owns the whole mode: the clue giver
// sets the needle's secret, everyone else guesses in turn, then the
// board opens up and the points land.
type Phase = "handoff" | "clue" | "cards" | "guess" | "reveal";

export default function SkalaScreen({
  players,
  categories,
  game,
  setGame,
  onLeave,
  onQuit,
  onDone,
}: Props) {
  const [phase, setPhase] = useState<Phase>("handoff");
  const [clue, setClue] = useState("");
  const [guess, setGuess] = useState(50);
  const [active, setActive] = useState<Player | null>(null);
  // The dial is tall, so the clue box would otherwise sit under the
  // keyboard with no way to see what is being typed.
  const clueScroll = useRef<ScrollView>(null);
  useScrollToInputOnKeyboard(clueScroll);

  const byId = (id: string) => players.find((p) => p.id === id) ?? null;
  const over = skalaIsOver(game);

  // Deal a round the first time we need one. This has to happen in an
  // effect, not while rendering — dealing used to call setGame mid-render,
  // which React rightly refuses to do and which can drop the update.
  // Never deal once the game is over: there is no caller left, and the
  // empty result used to be blamed on the categories.
  const round: SkalaRound | null = over ? null : game.round;
  const [noContent, setNoContent] = useState(false);

  useEffect(() => {
    if (over || game.round) return;
    const next = createSkalaRound(game, categories);
    if (next) setGame({ ...game, round: next });
    else setNoContent(true);
  }, [over, game, categories, setGame]);

  // ---- the table, once every turn has been taken ----
  if (over) {
    const table = [...players].sort(
      (a, b) => (game.scores[b.id] ?? 0) - (game.scores[a.id] ?? 0)
    );
    const winners = skalaWinners(game);
    return (
      <Screen>
        <Confetti
          colors={players.filter((p) => winners.includes(p.id)).map((p) => p.color)}
        />
        <ScrollView contentContainerStyle={styles.scroll}>
          <Text style={styles.title}>{t("skalaFinalTitle")}</Text>
          <Text style={styles.hint}>
            {tf("skalaPlayedRounds", { n: game.order.length, w: roundsWord(game.order.length) })}
          </Text>
          <View style={styles.scoreList}>
            {table.map((p, i) => (
              <PlayerCard
                key={p.id}
                name={p.name}
                color={p.color}
                selected={winners.includes(p.id)}
                // On the right-hand corner: on the left it sat straight on
                // top of the winner's own bead and read as a broken card.
                badgeRight={
                  winners.includes(p.id) ? (
                    <Text style={styles.winTag}>{t("skalaWinnerTag")}</Text>
                  ) : null
                }
                badgeRightColor={p.color}
                right={
                  <View style={styles.finalRight}>
                    <Text style={[styles.points, { color: p.color }]}>
                      {game.scores[p.id] ?? 0}
                    </Text>
                  </View>
                }
                badge={`${i + 1}`}
              />
            ))}
          </View>
        </ScrollView>
        <View style={styles.finalButtons}>
          <BigButton label={t("newRoundBtn")} onPress={onDone} />
          <BigButton label={t("backToMenu")} variant="secondary" onPress={onQuit} />
        </View>
      </Screen>
    );
  }

  if (noContent) {
    return (
      <Screen>
        <View style={styles.center}>
          <Text style={styles.big}>{t("errNoSpectrums")}</Text>
          <BigButton label={t("backToMenu")} variant="secondary" onPress={onQuit} />
        </View>
      </Screen>
    );
  }

  // One frame while the effect deals the round.
  if (!round) return <Screen>{null}</Screen>;

  const giver = byId(round.clueGiverId);
  const guessers = players.filter((p) => p.id !== round.clueGiverId);
  const tint = giver?.color ?? colors.accent;

  const roundLabel = tf("skalaRoundOf", {
    n: game.roundIndex + 1,
    total: game.order.length,
  });

  // ---- the clue giver ----
  if (phase === "handoff") {
    return (
      <Screen glow={tint}>
        {leaveButton(onLeave)}
        <View style={styles.center}>
          <Text style={styles.eyebrow}>{roundLabel}</Text>
          <Text style={styles.big}>{t("passPhoneTo")}</Text>
          {/* The same bead the roster and every other screen uses, so the
              phone is handed to a face rather than to a line of text. */}
          {giver ? (
            <PlayerBubble name={giver.name} color={giver.color} size={84} showName={false} />
          ) : null}
          <Text style={[styles.name, { color: tint }]}>{giver?.name ?? ""}</Text>
          <Text style={styles.hint}>{t("skalaGiverHint")}</Text>
          <View style={styles.giverButton}>
            <BigButton
              label={tf("skalaImGiver", { name: giver?.name ?? "" })}
              tone={tint}
              onPress={() => setPhase("clue")}
            />
          </View>
        </View>
      </Screen>
    );
  }

  if (phase === "clue") {
    return (
      <Screen glow={tint}>
        <ScrollView
          ref={clueScroll}
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled"
        >
          <Text style={styles.eyebrow}>{roundLabel}</Text>
          <Text style={styles.title}>{t("skalaYourTarget")}</Text>
          {/* The caller sees the wedges too, so they know how much room
              a near miss leaves. No needle: it would point at exactly the
              spot the white marker already shows, so it read as a second,
              contradicting thing to look at. */}
          <Dial
            value={round.target}
            left={round.left}
            right={round.right}
            target={round.target}
            disabled
            hideNeedle
          />
          {/* Scale is the mode people get wrong on their first go, so the
              screen says what the bands are for and what a clue is. Two
              full paragraphs of it between the dial and the box was a wall
              though — the rule you have to follow stays out in the open,
              the scoring explanation sits in a quieter note under it. */}
          <Text style={styles.rule}>{t("skalaClueHint")}</Text>
          <Text style={styles.hint}>{t("skalaHowGiver")}</Text>
          <TextField
            label={t("skalaClueLabel")}
            value={clue}
            onChangeText={setClue}
            placeholder={t("skalaCluePlaceholder")}
          />
          <BigButton
            label={t("skalaLockClue")}
            tone={tint}
            disabled={clue.trim().length === 0}
            onPress={() => {
              setGame({ ...game, round: { ...round, clue: clue.trim() } });
              setGuess(50);
              setPhase("cards");
            }}
          />
        </ScrollView>
      </Screen>
    );
  }

  // ---- one guesser's dial ----
  if (phase === "guess" && active) {
    return (
      <Screen glow={active.color}>
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <Text style={styles.eyebrow}>{tf("skalaGuessingAs", { name: active.name })}</Text>
          <View style={[styles.cluePill, { borderColor: alpha(tint, 0.6) }]}>
            <Text style={styles.clueLabel}>{tf("skalaSaid", { name: giver?.name ?? "" })}</Text>
            <Text style={[styles.clueText, { color: tint }]}>{round.clue}</Text>
          </View>
          <Dial value={guess} onChange={setGuess} left={round.left} right={round.right} />
          <BigButton
            label={t("skalaLockGuess")}
            tone={active.color}
            onPress={() => {
              setGame({
                ...game,
                round: { ...round, guesses: { ...round.guesses, [active.id]: guess } },
              });
              setActive(null);
              setPhase("cards");
            }}
          />
        </ScrollView>
      </Screen>
    );
  }

  // ---- the guessers' board, same shape as every other mode ----
  if (phase === "cards") {
    const allIn = guessers.every((p) => round.guesses[p.id] !== undefined);
    return (
      <Screen>
        {leaveButton(onLeave)}
        <Text style={styles.heading}>{t("skalaGuessTitle")}</Text>
        <Text style={styles.hint}>{t("skalaHowGuesser")}</Text>
        <View style={[styles.cluePill, { borderColor: alpha(tint, 0.6) }]}>
          <Text style={styles.clueLabel}>{tf("skalaSaid", { name: giver?.name ?? "" })}</Text>
          <Text style={[styles.clueText, { color: tint }]}>{round.clue}</Text>
        </View>

        <ScrollView contentContainerStyle={styles.cardList} showsVerticalScrollIndicator={false}>
          {guessers.map((p, i) => {
            const done = round.guesses[p.id] !== undefined;
            return (
              <Appear key={p.id} index={i}>
              <PlayerCard
                name={p.name}
                color={p.color}
                note={done ? null : t("tapToReveal")}
                dimmed={done}
                disabled={done}
                onPress={() => {
                  setGuess(50);
                  setActive(p);
                  setPhase("guess");
                }}
                right={done ? <Text style={[styles.check, { color: p.color }]}>✓</Text> : null}
              />
              </Appear>
            );
          })}
        </ScrollView>

        <View style={styles.bottom}>
          <BigButton
            label={t("everyonesReady")}
            disabled={!allIn}
            onPress={() => setPhase("reveal")}
          />
        </View>
      </Screen>
    );
  }

  // ---- the board opens ----
  if (phase === "reveal") {
    const markers = Object.entries(round.guesses).map(([playerId, v]) => ({
      key: playerId,
      value: v,
      color: byId(playerId)?.color ?? colors.textDim,
    }));
    const scored = Object.entries(round.guesses)
      .map(([playerId, v]) => ({
        player: byId(playerId),
        points: skalaPoints(v, round.target),
      }))
      .sort((a, b) => b.points - a.points);

    // The caller scores the average of their guessers. The engine has
    // always paid it, but this screen never said so — the one player whose
    // whole job was that clue watched everyone else collect points and
    // learned nothing about how their own clue did.
    const callerPoints =
      scored.length > 0
        ? Math.round(scored.reduce((sum, s) => sum + s.points, 0) / scored.length)
        : 0;

    return (
      <Screen glow={tint}>
        <ScrollView contentContainerStyle={styles.scroll}>
          <Text style={styles.eyebrow}>{roundLabel}</Text>
          <View style={[styles.cluePill, { borderColor: alpha(tint, 0.6) }]}>
            <Text style={styles.clueLabel}>{tf("skalaSaid", { name: giver?.name ?? "" })}</Text>
            <Text style={[styles.clueText, { color: tint }]}>{round.clue}</Text>
          </View>
          <Dial
            value={round.target}
            left={round.left}
            right={round.right}
            target={round.target}
            markers={markers}
            hideNeedle
          />
          <View style={styles.scoreList}>
            {scored.map(({ player, points }, i) =>
              player ? (
                <Appear key={player.id} index={i} delay={200}>
                  <PlayerCard
                    name={player.name}
                    color={player.color}
                    right={
                      <Text style={[styles.points, { color: player.color }]}>+{points}</Text>
                    }
                  />
                </Appear>
              ) : null
            )}
            {giver ? (
              <Appear index={scored.length} delay={200}>
                <PlayerCard
                  name={giver.name}
                  color={giver.color}
                  badgeRight={<Text style={styles.callerTag}>{t("skalaCallerTag")}</Text>}
                  badgeRightColor={giver.color}
                  right={
                    <Text style={[styles.points, { color: giver.color }]}>+{callerPoints}</Text>
                  }
                />
              </Appear>
            ) : null}
          </View>
          <BigButton
            label={t("continueBtn")}
            tone={tint}
            onPress={() => {
              const next = scoreSkalaRound(game, round);
              setGame(next);
              setClue("");
              setActive(null);
              setPhase("handoff");
            }}
          />
        </ScrollView>
      </Screen>
    );
  }

  return null;
}

function leaveButton(onLeave: () => void) {
  return (
    <Pressable onPress={onLeave} hitSlop={10} style={styles.leaveButton}>
      <Text style={styles.leaveText}>✕</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.sm,
  },
  // Centred in whatever is left over. Every phase of this mode used to
  // hang off the top of the screen with a third of it empty underneath —
  // the dial is a big round thing and it wants to sit in the middle.
  // Phases taller than the screen scroll as before; centring only bites
  // when there is room to spare.
  scroll: {
    flexGrow: 1,
    justifyContent: "center",
    gap: spacing.sm,
    paddingTop: spacing.md,
    paddingBottom: spacing.md,
  },
  eyebrow: {
    ...type.eyebrow,
    color: colors.textFaint,
    textAlign: "center",
  },
  title: {
    ...type.title,
    fontSize: 26,
    color: colors.text,
    textAlign: "center",
  },
  big: {
    ...type.body,
    color: colors.textDim,
    textAlign: "center",
  },
  name: {
    ...type.display,
    fontSize: 36,
    textAlign: "center",
  },
  hint: {
    ...type.caption,
    fontSize: 13,
    lineHeight: 20,
    color: colors.textDim,
    textAlign: "center",
  },
  cluePill: {
    alignSelf: "center",
    alignItems: "center",
    borderRadius: radius.lg,
    borderWidth: 1.5,
    backgroundColor: colors.card,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    gap: 2,
  },
  clueLabel: {
    ...type.eyebrow,
    fontSize: 11,
    color: colors.textFaint,
  },
  clueText: {
    fontSize: 28,
    fontWeight: "900",
    textAlign: "center",
  },
  scoreList: {
    gap: spacing.xs,
  },
  cardList: {
    flexGrow: 1,
    justifyContent: "center",
    gap: spacing.xs,
    paddingTop: spacing.sm,
    paddingBottom: spacing.md,
  },
  giverButton: {
    alignSelf: "stretch",
    paddingTop: spacing.xs,
  },
  // The one instruction you have to obey, kept out in the open.
  rule: {
    ...type.body,
    fontSize: 15,
    lineHeight: 21,
    color: colors.text,
    textAlign: "center",
  },
  heading: {
    ...type.title,
    fontSize: 26,
    color: colors.text,
    textAlign: "center",
    marginTop: spacing.sm,
    marginBottom: spacing.xs,
  },
  check: { fontSize: 22, fontWeight: "900" },
  bottom: { paddingBottom: spacing.md },
  points: {
    fontSize: 22,
    fontWeight: "900",
  },
  finalRight: {
    minWidth: 34,
    alignItems: "flex-end",
  },
  finalButtons: {
    gap: spacing.sm,
    paddingBottom: spacing.md,
  },
  winTag: {
    fontSize: 10,
    fontWeight: "900",
    color: colors.text,
    letterSpacing: 0.6,
  },
  callerTag: {
    fontSize: 10,
    fontWeight: "900",
    color: colors.text,
    letterSpacing: 0.6,
  },
  // Screen already insets its content — see NetScreen's leaveButton.
  leaveButton: {
    position: "absolute",
    top: spacing.sm,
    left: 0,
    zIndex: 1,
    width: 40,
    height: 40,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.borderSoft,
    backgroundColor: colors.card,
    alignItems: "center",
    justifyContent: "center",
  },
  leaveText: { fontSize: 16, fontWeight: "700", color: colors.textDim },
});
