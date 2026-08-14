import React, { useEffect, useRef, useState } from "react";
import {
  Animated,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import AppModal from "../../components/AppModal";
import BigButton from "../../components/BigButton";
import Chip from "../../components/Chip";
import Gradient from "../../components/Gradient";
import {
  BluffMark,
  FakerMark,
  ImpMark,
  MafiaMark,
  OddMark,
  SamePageMark,
  ScaleMark,
} from "../../components/icons";
import SectionTitle from "../../components/SectionTitle";
import Stepper from "../../components/Stepper";
import { usePressScale } from "../../components/usePressScale";
import {
  CategoryState,
  FakerCategoryState,
  GAME_MODES,
  GameMode,
  PairCategoryState,
  RoleDef,
  SpectrumCategoryState,
} from "../../game/types";
import { modeBlurb, modeLabel, roleName, roundsWord, t, tf } from "../../i18n";
import {
  alpha,
  colors,
  elevation,
  modeTint,
  motion,
  radius,
  spacing,
  type,
} from "../../theme";
import { uid } from "../../utils";
import CategoryEditor from "../editors/CategoryEditor";
import FakerCategoryEditor from "../editors/FakerCategoryEditor";
import PairCategoryEditor from "../editors/PairCategoryEditor";
import RoleCountSheet from "../editors/RoleCountSheet";
import RoleEditor from "../editors/RoleEditor";

// Each mode's artwork has its own colour; the selected card is outlined
// and lit in it, so which mode is picked reads from across the table.
const MODE_CARD_W = 118;
const MODE_GAP = 10;

// The home screen shows the same seven modes as a swipeable shelf of big
// cards instead — one at a time, with its name and its one-line pitch, so
// picking a game is the first thing the screen does rather than the third
// row of a settings form. The lobby keeps the small row.
const HERO_GAP = 12;
// Name + two lines of pitch along the bottom of a hero card.
const HERO_FOOT = 76;

// How many people each mode needs, printed on its card. Kept as text
// because "2" and "3+" are different claims, not different numbers.
const MODE_PLAYERS: Record<GameMode, string> = {
  imp: "3+",
  odd: "3+",
  mafia: "3+",
  blef: "2",
  faker: "3+",
  skala: "2+",
  sync: "2+",
};

// One mode's artwork, with its name printed along the bottom — the row
// used to be seven pictures and a caption somewhere else, which meant
// learning which drawing was which before you could pick anything.
// The picked card grows out of the row and lights up; the rest sit back,
// dimmed and slightly smaller, so the row reads as one choice rather
// than seven equal tiles.
function ModeCard({
  selected,
  tint,
  mark,
  label,
  badge,
  onPress,
}: {
  selected: boolean;
  tint: string;
  // The mode's drawing. Every mode has one, in one shared style.
  mark: React.ReactNode;
  label?: string;
  badge?: string;
  onPress: () => void;
}) {
  const press = usePressScale(0.93);
  const lift = useRef(new Animated.Value(selected ? 1 : 0)).current;

  useEffect(() => {
    Animated.spring(lift, {
      toValue: selected ? 1 : 0,
      ...motion.pop,
      useNativeDriver: true,
    }).start();
  }, [selected, lift]);

  const grow = lift.interpolate({ inputRange: [0, 1], outputRange: [0.91, 1] });

  // Both scales go in one transform array — a second `transform` in a
  // later style would replace this one outright, not compose with it.
  return (
    <Animated.View style={{ transform: [{ scale: grow }, { scale: press.scale }] }}>
      <Pressable
        onPress={onPress}
        onPressIn={press.onPressIn}
        onPressOut={press.onPressOut}
        style={[
          styles.modeCard,
          { borderColor: selected ? tint : colors.borderSoft },
          selected && [styles.modeSelected, elevation.glowStrong(tint)],
        ]}
      >
        <View style={styles.modeArt}>
          <Gradient from={alpha(tint, 0.34)} to={alpha(tint, 0.06)} angle={0.8} />
          {mark}
        </View>

        {/* The dim overlay stays mounted with constant structure — toggling
            children on Android glitches the rounded clip and makes the
            image vanish. Only the colour changes. It goes under the name,
            so an unselected mode is still one you can read. */}
        <View style={[styles.modeDim, selected && styles.modeDimOff]} pointerEvents="none" />

        {/* The name sits on a scrim so it stays readable over artwork of
            any brightness. */}
        <View style={styles.modeScrim} pointerEvents="none">
          <Gradient from="rgba(0,0,0,0)" to="rgba(0,0,0,0.92)" angle={1} />
        </View>
        <Text style={[styles.modeName, selected && { color: tint }]} numberOfLines={1}>
          {label ?? ""}
        </Text>

        {badge ? (
          <View style={styles.playerBadge} pointerEvents="none">
            <Text style={styles.playerBadgeText}>{badge}</Text>
          </View>
        ) : null}
      </Pressable>
    </Animated.View>
  );
}

// The big version of the same card: artwork above, name and pitch below,
// how many people it takes in the corner. Only the picked one is in
// colour — its neighbours sit back a little, dimmed, half off the edge of
// the screen, which is what says the shelf can be swiped.
function HeroCard({
  selected,
  tint,
  mark,
  label,
  blurb,
  players,
  width,
  onPress,
}: {
  selected: boolean;
  tint: string;
  mark: React.ReactNode;
  label: string;
  blurb: string;
  players: string;
  width: number;
  onPress: () => void;
}) {
  const press = usePressScale(0.96);
  const lift = useRef(new Animated.Value(selected ? 1 : 0)).current;

  useEffect(() => {
    Animated.spring(lift, {
      toValue: selected ? 1 : 0,
      ...motion.pop,
      useNativeDriver: true,
    }).start();
  }, [selected, lift]);

  const grow = lift.interpolate({ inputRange: [0, 1], outputRange: [0.9, 1] });

  return (
    <Animated.View style={{ transform: [{ scale: grow }, { scale: press.scale }] }}>
      <Pressable
        onPress={onPress}
        onPressIn={press.onPressIn}
        onPressOut={press.onPressOut}
        style={[
          styles.hero,
          { width, height: Math.round(width * 1.04) },
          { borderColor: selected ? tint : colors.borderSoft },
          selected && [styles.heroSelected, elevation.glowStrong(tint)],
        ]}
      >
        <View style={styles.heroArt}>
          <Gradient from={alpha(tint, 0.4)} to={alpha(tint, 0.03)} angle={0.85} />
          {mark}
        </View>

        {/* Same trick as the small card: the dimmer stays mounted and only
            changes colour, because remounting children over a rounded clip
            makes the artwork blink out on Android. */}
        <View style={[styles.heroDim, selected && styles.heroDimOff]} pointerEvents="none" />

        <View style={styles.heroFoot}>
          <Text style={[styles.heroName, selected && { color: tint }]} numberOfLines={1}>
            {label}
          </Text>
          <Text style={styles.heroBlurb} numberOfLines={2}>
            {blurb}
          </Text>
        </View>

        <View
          style={[styles.heroBadge, selected && { borderColor: alpha(tint, 0.55) }]}
          pointerEvents="none"
        >
          <Text style={[styles.heroBadgeText, selected && { color: tint }]}>
            {`${players} ${t("playersShort")}`}
          </Text>
        </View>
      </Pressable>
    </Animated.View>
  );
}

// Where a list used to be printed out in full: a tile that says how the
// list stands and opens it when you actually want to change it. Two of
// these are about a fifth of the room that ten category pills and five
// role pills were taking on the screen you look at before every game.
function SetupTile({
  label,
  value,
  tint,
  onPress,
}: {
  label: string;
  value: string;
  tint: string;
  onPress: () => void;
}) {
  const press = usePressScale(0.96);
  return (
    <Animated.View style={[styles.tileWrap, press.style]}>
      <Pressable
        onPress={onPress}
        onPressIn={press.onPressIn}
        onPressOut={press.onPressOut}
        style={({ pressed }) => [styles.tile, pressed && styles.tilePressed]}
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${value}`}
      >
        {/* The same coloured tick the section headings use, so a tile
            reads as the heading it replaced. */}
        <View style={[styles.tileTick, { backgroundColor: tint }]} />
        <View style={styles.tileText}>
          <Text style={styles.tileLabel} numberOfLines={1}>
            {label}
          </Text>
          <Text style={styles.tileValue} numberOfLines={1}>
            {value}
          </Text>
        </View>
        <Text style={styles.tileChevron}>›</Text>
      </Pressable>
    </Animated.View>
  );
}

// The mode / categories / roles part of a game setup. Shared by the home
// screen (one phone) and the local-multiplayer lobby (host only), so both
// places edit exactly the same lists.
type Props = {
  gameMode: GameMode;
  setGameMode: (mode: GameMode) => void;
  roles: RoleDef[];
  setRoles: (roles: RoleDef[]) => void;
  mafiaRoles: RoleDef[];
  setMafiaRoles: (roles: RoleDef[]) => void;
  categories: CategoryState[];
  setCategories: (categories: CategoryState[]) => void;
  pairCategories: PairCategoryState[];
  setPairCategories: (categories: PairCategoryState[]) => void;
  fakerCategories: FakerCategoryState[];
  setFakerCategories: (categories: FakerCategoryState[]) => void;
  spectrumCategories: SpectrumCategoryState[];
  setSpectrumCategories: (categories: SpectrumCategoryState[]) => void;
  // How many players a single role may be given (depends on the roster).
  maxRoleCount: number;
  // Rendered between the mode cards and the categories (the home screen
  // puts its player list there; the lobby has its own).
  middleSlot?: React.ReactNode;
  // Modes to leave out of the row.
  hiddenModes?: GameMode[];
  // Big swipeable cards instead of the small row (the home screen).
  hero?: boolean;
  // Skala plays whole turns around the table, so its round count is
  // always a multiple of however many are playing.
  playerCount: number;
  skalaTurns: number;
  setSkalaTurns: (turns: number) => void;
};

export default function GameSetup({
  gameMode,
  setGameMode,
  roles,
  setRoles,
  mafiaRoles,
  setMafiaRoles,
  categories,
  setCategories,
  pairCategories,
  setPairCategories,
  fakerCategories,
  setFakerCategories,
  spectrumCategories,
  setSpectrumCategories,
  maxRoleCount,
  middleSlot,
  hiddenModes = [],
  hero = false,
  playerCount,
  skalaTurns,
  setSkalaTurns,
}: Props) {
  const [editingCategory, setEditingCategory] = useState<CategoryState | null>(null);
  const [categoryIsNew, setCategoryIsNew] = useState(false);
  const [editingPairCategory, setEditingPairCategory] = useState<PairCategoryState | null>(null);
  const [pairCategoryIsNew, setPairCategoryIsNew] = useState(false);
  const [editingFakerCategory, setEditingFakerCategory] = useState<FakerCategoryState | null>(null);
  const [fakerCategoryIsNew, setFakerCategoryIsNew] = useState(false);
  const [editingRole, setEditingRole] = useState<RoleDef | null>(null);
  const [roleIsNew, setRoleIsNew] = useState(false);
  const [countRoleId, setCountRoleId] = useState<string | null>(null);
  // Which list is open as a sheet, if any.
  const [sheet, setSheet] = useState<"categories" | "roles" | "rounds" | null>(null);
  const modeScrollRef = useRef<ScrollView>(null);
  const { width: screenWidth } = useWindowDimensions();

  // Coming back from another screen used to leave the row parked at the
  // start with the selected card off to the right, which read as nothing
  // being selected at all. Centre it instead.
  const visibleModes = GAME_MODES.filter((m) => !hiddenModes.includes(m));

  // Hero cards are sized off the screen so a card's neighbours always peek
  // in by the same amount, whatever the phone. The side padding is half
  // the leftover, which puts card N dead centre at exactly N steps —
  // that's what lets the shelf snap and what makes the maths below one
  // multiplication instead of four terms.
  const heroWidth = Math.min(300, Math.round(screenWidth * 0.66));
  const heroStep = heroWidth + HERO_GAP;
  const heroPad = Math.max(spacing.md, Math.round((screenWidth - heroWidth) / 2));

  const centreSelected = (animated: boolean) => {
    const index = visibleModes.indexOf(gameMode);
    if (index < 0) return;
    if (hero) {
      modeScrollRef.current?.scrollTo({ x: index * heroStep, animated });
      return;
    }
    const step = MODE_CARD_W + MODE_GAP;
    const x = Math.max(0, index * step + MODE_CARD_W / 2 - screenWidth / 2 + spacing.md);
    modeScrollRef.current?.scrollTo({ x, animated });
  };

  // Only a scroll the user started counts as a choice.
  //
  // Centring the shelf is itself a scroll, and an animated scrollTo ends
  // in a momentum event exactly like a swipe does. On a cold start that
  // fires before the row has measured itself, so it lands clamped at zero
  // and reads as "the player picked the first card" — which quietly reset
  // the saved mode to IMP Classic every single time the app was opened.
  const dragged = useRef(false);

  // Swiping the shelf picks a mode as well as tapping one does — a card
  // that comes to rest in the middle of the screen is the one you chose.
  const pickAtOffset = (x: number) => {
    if (!dragged.current) return;
    dragged.current = false;
    const index = Math.max(0, Math.min(visibleModes.length - 1, Math.round(x / heroStep)));
    const mode = visibleModes[index];
    if (mode && mode !== gameMode) setGameMode(mode);
  };

  useEffect(() => {
    // The row has to have measured itself before a scroll sticks, and
    // neither onLayout nor onContentSizeChange fires reliably under
    // react-native-web — so try a few times and let the last one win.
    const timers = [0, 120, 350].map((delay) =>
      setTimeout(() => centreSelected(delay > 0), delay)
    );
    return () => timers.forEach(clearTimeout);
    // Only when the mode itself changes, or the screen is resized.
  }, [gameMode, screenWidth]);

  const isMafia = gameMode === "mafia";
  const currentRoles = isMafia ? mafiaRoles : roles;
  const setCurrentRoles = isMafia ? setMafiaRoles : setRoles;

  // ---- word categories (IMP Classic / Bluff) ----
  const toggleCategory = (id: string) =>
    setCategories(categories.map((c) => (c.id === id ? { ...c, enabled: !c.enabled } : c)));

  const addCategory = () => {
    setEditingCategory({ id: `c:${uid()}`, name: "", enabled: true, custom: true, words: [] });
    setCategoryIsNew(true);
  };

  const saveCategory = (c: CategoryState) => {
    if (categoryIsNew) setCategories([...categories, c]);
    else setCategories(categories.map((x) => (x.id === c.id ? c : x)));
    setEditingCategory(null);
  };

  // ---- pair categories (Odd One Out) ----
  const togglePairCategory = (id: string) =>
    setPairCategories(pairCategories.map((c) => (c.id === id ? { ...c, enabled: !c.enabled } : c)));

  const addPairCategory = () => {
    setEditingPairCategory({ id: `pc:${uid()}`, name: "", enabled: true, custom: true, pairs: [] });
    setPairCategoryIsNew(true);
  };

  const savePairCategory = (c: PairCategoryState) => {
    if (pairCategoryIsNew) setPairCategories([...pairCategories, c]);
    else setPairCategories(pairCategories.map((x) => (x.id === c.id ? c : x)));
    setEditingPairCategory(null);
  };

  // ---- question categories (Faker) ----
  const toggleFakerCategory = (id: string) =>
    setFakerCategories(
      fakerCategories.map((c) => (c.id === id ? { ...c, enabled: !c.enabled } : c))
    );

  const addFakerCategory = () => {
    setEditingFakerCategory({
      id: `qc:${uid()}`,
      name: "",
      enabled: true,
      custom: true,
      questions: [],
    });
    setFakerCategoryIsNew(true);
  };

  const saveFakerCategory = (c: FakerCategoryState) => {
    if (fakerCategoryIsNew) setFakerCategories([...fakerCategories, c]);
    else setFakerCategories(fakerCategories.map((x) => (x.id === c.id ? c : x)));
    setEditingFakerCategory(null);
  };

  // Scale has no categories to toggle — one list, always on.

  // ---- roles (IMP Classic & Mafia) ----
  const addRole = () => {
    setEditingRole({
      id: `r:${uid()}`,
      name: "",
      description: "",
      color: "#7B2CBF",
      knowsWord: true,
      enabled: true,
      count: 1,
      builtin: false,
      kind: "custom",
    });
    setRoleIsNew(true);
  };

  const saveRole = (r: RoleDef) => {
    if (roleIsNew) setCurrentRoles([...currentRoles, r]);
    else setCurrentRoles(currentRoles.map((x) => (x.id === r.id ? r : x)));
    setEditingRole(null);
  };

  const countRole = currentRoles.find((r) => r.id === countRoleId) ?? null;

  // What the two tiles count. Mafia has no word lists at all, and Scale
  // deliberately has one list that is always on — picking which flavours
  // of scale were switched on was a menu in front of a game nobody had
  // played yet.
  const hasCategories = gameMode !== "mafia" && gameMode !== "skala";
  const hasRoles = gameMode === "imp" || gameMode === "mafia";
  // Scale's only setting is how long the game is, and it belongs in the
  // same row as the others rather than being the one thing that gets a
  // whole stepper printed on the front page.
  const hasRounds = gameMode === "skala";
  const skalaRounds = skalaTurns * Math.max(1, playerCount);

  const activeCategories =
    gameMode === "faker"
      ? fakerCategories
      : gameMode === "odd"
        ? pairCategories
        : gameMode === "skala"
          ? spectrumCategories
          : categories;
  const categoryValue = tf("xOfY", {
    n: activeCategories.filter((c) => c.enabled).length,
    m: activeCategories.length,
  });
  const roleValue = tf("rolesInPlay", {
    n: currentRoles.reduce((n, r) => n + r.count, 0),
  });

  // One drawing per mode, all in the same hand — see components/icons.
  const MODE_MARK: Record<GameMode, React.ComponentType<{ size?: number; color: string }>> = {
    imp: ImpMark,
    odd: OddMark,
    mafia: MafiaMark,
    blef: BluffMark,
    faker: FakerMark,
    skala: ScaleMark,
    sync: SamePageMark,
  };

  const modeCard = (mode: GameMode, badge?: string) => {
    if (hiddenModes.includes(mode)) return null;
    const Mark = MODE_MARK[mode];
    const tone = modeTint(mode);
    if (hero)
      return (
        <HeroCard
          key={mode}
          selected={gameMode === mode}
          tint={tone}
          mark={<Mark size={Math.round(heroWidth * 0.5)} color={tone} />}
          label={modeLabel(mode)}
          blurb={modeBlurb(mode)}
          players={MODE_PLAYERS[mode]}
          width={heroWidth}
          onPress={() => setGameMode(mode)}
        />
      );
    return (
      <ModeCard
        key={mode}
        selected={gameMode === mode}
        tint={tone}
        mark={<Mark size={58} color={tone} />}
        label={modeLabel(mode)}
        badge={badge}
        onPress={() => setGameMode(mode)}
      />
    );
  };

  // Everything below the mode row belongs to the mode that is picked, so
  // the section ticks take its colour and the page stops reading as one
  // undifferentiated grey list.
  const tint = modeTint(gameMode);

  return (
    <>
      {/* A hero card prints its own name, so a heading over it would just
          be the same word twice. */}
      {hero ? null : (
        <SectionTitle tone={tint} hint={modeLabel(gameMode)}>
          {t("gameMode")}
        </SectionTitle>
      )}
      {/* Horizontally scrollable so cards keep their size as modes are
          added — no visible scrollbar, you just swipe the row. It bleeds
          past the screen padding so a card can sit half off the edge and
          say "there is more this way". */}
      <ScrollView
        ref={modeScrollRef}
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.modeScroll}
        contentContainerStyle={[
          styles.modes,
          hero && { gap: HERO_GAP, paddingHorizontal: heroPad, paddingVertical: spacing.sm },
        ]}
        // One card per swipe, and the one it lands on is the one picked.
        snapToInterval={hero ? heroStep : undefined}
        disableIntervalMomentum={hero}
        decelerationRate={hero ? "fast" : "normal"}
        onScrollBeginDrag={hero ? () => (dragged.current = true) : undefined}
        onMomentumScrollEnd={
          hero ? (e) => pickAtOffset(e.nativeEvent.contentOffset.x) : undefined
        }
        // The first jump has to wait until the row has measured itself;
        // scrolling before that silently clamps to zero.
        onContentSizeChange={() => centreSelected(false)}
      >
        {modeCard("imp")}
        {modeCard("odd")}
        {modeCard("mafia")}
        {modeCard("blef")}
        {modeCard("faker")}
        {modeCard("skala")}
        {modeCard("sync")}
      </ScrollView>

      {middleSlot}

      {/* Two tiles instead of two lists. Everything a glance needs — how
          many lists are on, how many roles are dealt — without the pills
          themselves pushing the game off the bottom of the screen. */}
      {hasCategories || hasRoles || hasRounds ? (
        <View style={styles.tiles}>
          {hasRounds ? (
            <SetupTile
              label={t("skalaRoundsLabel")}
              value={`${skalaRounds} ${roundsWord(skalaRounds)}`}
              tint={tint}
              onPress={() => setSheet("rounds")}
            />
          ) : null}
          {hasCategories ? (
            <SetupTile
              label={t("categories")}
              value={categoryValue}
              tint={tint}
              onPress={() => setSheet("categories")}
            />
          ) : null}
          {hasRoles ? (
            <SetupTile
              label={t("roles")}
              value={roleValue}
              tint={tint}
              onPress={() => setSheet("roles")}
            />
          ) : null}
        </View>
      ) : null}

      {/* categories — words (IMP/Bluff), pairs (Odd One Out), questions (Faker) */}
      <AppModal
        visible={sheet === "categories"}
        title={t("categories")}
        onClose={() => setSheet(null)}
      >
        {/* Holding a pill to edit it was a thing you had to be told. */}
        <Text style={styles.sheetHint}>{t("categoriesHint")}</Text>
        <View style={styles.chipWrap}>
          {gameMode === "faker" ? (
              <>
                {fakerCategories.map((c) => (
                  <Chip
                    key={c.id}
                    label={c.name}
                    badge={c.questions.length}
                    active={c.enabled}
                    onPress={() => toggleFakerCategory(c.id)}
                    onLongPress={
                      c.custom
                        ? () => {
                            setEditingFakerCategory(c);
                            setFakerCategoryIsNew(false);
                          }
                        : undefined
                    }
                  />
                ))}
                <Chip label="＋" add onPress={addFakerCategory} />
              </>
            ) : gameMode === "imp" || gameMode === "blef" || gameMode === "sync" ? (
              <>
                {categories.map((c) => (
                  <Chip
                    key={c.id}
                    label={c.name}
                    badge={c.words.length}
                    active={c.enabled}
                    onPress={() => toggleCategory(c.id)}
                    onLongPress={
                      c.custom
                        ? () => {
                            setEditingCategory(c);
                            setCategoryIsNew(false);
                          }
                        : undefined
                    }
                  />
                ))}
                <Chip label="＋" add onPress={addCategory} />
              </>
            ) : (
              <>
                {pairCategories.map((c) => (
                  <Chip
                    key={c.id}
                    label={c.name}
                    badge={c.pairs.length}
                    active={c.enabled}
                    onPress={() => togglePairCategory(c.id)}
                    onLongPress={
                      c.custom
                        ? () => {
                            setEditingPairCategory(c);
                            setPairCategoryIsNew(false);
                          }
                        : undefined
                    }
                  />
                ))}
                <Chip label="＋" add onPress={addPairCategory} />
              </>
            )}
        </View>
        <BigButton label={t("done")} variant="secondary" compact onPress={() => setSheet(null)} />
      </AppModal>

      {/* Skala: how many times round the table. One turn means everybody
          calls once, so the round count moves in whole tables. */}
      <AppModal
        visible={sheet === "rounds"}
        title={t("skalaRoundsLabel")}
        onClose={() => setSheet(null)}
      >
        <Stepper
          label={t("skalaRoundsStepper")}
          value={skalaRounds}
          min={Math.max(1, playerCount)}
          max={Math.max(1, playerCount) * 5}
          step={Math.max(1, playerCount)}
          onChange={(v) => setSkalaTurns(Math.max(1, Math.round(v / Math.max(1, playerCount))))}
          tone={tint}
        />
        <BigButton label={t("done")} variant="secondary" compact onPress={() => setSheet(null)} />
      </AppModal>

      {/* roles — IMP Classic & Mafia only (Odd One Out and Blef have none) */}
      <AppModal visible={sheet === "roles"} title={t("roles")} onClose={() => setSheet(null)}>
        <Text style={styles.sheetHint}>{t("rolesHint")}</Text>
        <View style={styles.chipWrap}>
          {currentRoles.map((r) => (
              <Chip
                key={r.id}
                label={roleName(r)}
                bg={r.color}
                count={r.count}
                active={r.count > 0}
                onPress={() => setCountRoleId(r.id)}
                onLongPress={
                  !r.builtin
                    ? () => {
                        setEditingRole(r);
                        setRoleIsNew(false);
                      }
                    : undefined
                }
              />
          ))}
          <Chip label="＋" add onPress={addRole} />
        </View>
        <BigButton label={t("done")} variant="secondary" compact onPress={() => setSheet(null)} />
      </AppModal>

      {/* pop-ups */}
      <CategoryEditor
        visible={editingCategory !== null}
        category={editingCategory}
        isNew={categoryIsNew}
        onSave={saveCategory}
        onDelete={(id) => {
          setCategories(categories.filter((c) => c.id !== id));
          setEditingCategory(null);
        }}
        onClose={() => setEditingCategory(null)}
      />
      <PairCategoryEditor
        visible={editingPairCategory !== null}
        category={editingPairCategory}
        isNew={pairCategoryIsNew}
        onSave={savePairCategory}
        onDelete={(id) => {
          setPairCategories(pairCategories.filter((c) => c.id !== id));
          setEditingPairCategory(null);
        }}
        onClose={() => setEditingPairCategory(null)}
      />
      <FakerCategoryEditor
        visible={editingFakerCategory !== null}
        category={editingFakerCategory}
        isNew={fakerCategoryIsNew}
        onSave={saveFakerCategory}
        onDelete={(id) => {
          setFakerCategories(fakerCategories.filter((c) => c.id !== id));
          setEditingFakerCategory(null);
        }}
        onClose={() => setEditingFakerCategory(null)}
      />
      <RoleEditor
        visible={editingRole !== null}
        role={editingRole}
        isNew={roleIsNew}
        mafia={isMafia}
        onSave={saveRole}
        onDelete={(id) => {
          setCurrentRoles(currentRoles.filter((r) => r.id !== id));
          setEditingRole(null);
        }}
        onClose={() => setEditingRole(null)}
      />
      <RoleCountSheet
        visible={countRole !== null}
        role={countRole}
        maxCount={Math.max(1, maxRoleCount)}
        onChangeCount={(roleId, count) =>
          setCurrentRoles(currentRoles.map((r) => (r.id === roleId ? { ...r, count } : r)))
        }
        onClose={() => setCountRoleId(null)}
      />
    </>
  );
}

const styles = StyleSheet.create({
  // Negative margins cancel the screen's side padding so the row runs
  // edge to edge; the content padding puts it back at the ends.
  modeScroll: {
    marginHorizontal: -spacing.md,
  },
  modes: {
    flexDirection: "row",
    // Tight: the unselected cards sit at 0.93, which already adds a few
    // px of air on each side, so the gap reads wider than it is.
    gap: MODE_GAP,
    paddingHorizontal: spacing.md,
    // room for the selected card's glow
    paddingVertical: spacing.xs,
  },
  modeCard: {
    // Fixed width (not flex) so the row can scroll instead of squeezing.
    // Square, because the artwork is.
    width: MODE_CARD_W,
    aspectRatio: 1,
    borderRadius: radius.lg,
    alignItems: "center",
    justifyContent: "flex-end",
    overflow: "hidden",
    backgroundColor: "#000000",
    borderWidth: 2,
  },
  modeSelected: {
    borderWidth: 3,
  },
  modeArt: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: "center",
    justifyContent: "center",
    padding: spacing.xs,
    // The name is printed along the bottom, so the mark sits a little
    // high to leave room for it.
    paddingBottom: 22,
  },
  modeScrim: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    height: 46,
  },
  modeName: {
    ...type.eyebrow,
    fontSize: 10.5,
    letterSpacing: 0.9,
    color: colors.text,
    position: "absolute",
    left: 6,
    right: 6,
    bottom: 7,
    textAlign: "center",
  },
  modeDim: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: "rgba(6,4,14,0.6)",
  },
  modeDimOff: {
    backgroundColor: "transparent",
  },
  playerBadge: {
    position: "absolute",
    top: 7,
    right: 7,
    zIndex: 2,
    minWidth: 22,
    height: 22,
    borderRadius: radius.pill,
    paddingHorizontal: 6,
    backgroundColor: colors.blefTeal,
    alignItems: "center",
    justifyContent: "center",
  },
  playerBadgeText: {
    fontSize: 13,
    fontWeight: "900",
    color: "#04201C",
  },
  chipWrap: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.xs + 2,
  },

  // ---- setup tiles ----
  tiles: {
    flexDirection: "row",
    gap: spacing.sm,
    marginTop: spacing.md,
  },
  tileWrap: {
    flex: 1,
  },
  tile: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs + 2,
    minHeight: 62,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: alpha(colors.card, 0.8),
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.sm,
  },
  tilePressed: {
    backgroundColor: colors.cardPressed,
  },
  tileTick: {
    width: 4,
    height: 26,
    borderRadius: 2,
  },
  tileText: {
    flex: 1,
  },
  tileLabel: {
    ...type.eyebrow,
    fontSize: 10.5,
    letterSpacing: 1.1,
    color: colors.textFaint,
  },
  tileValue: {
    ...type.bodyStrong,
    fontSize: 15,
    color: colors.text,
    paddingTop: 3,
  },
  tileChevron: {
    fontSize: 24,
    lineHeight: 26,
    fontWeight: "700",
    color: colors.textFaint,
  },
  sheetHint: {
    ...type.caption,
    fontSize: 13,
    fontWeight: "500",
    lineHeight: 19,
    color: colors.textFaint,
    paddingBottom: spacing.xxs,
  },

  // ---- hero cards ----
  hero: {
    borderRadius: radius.xl,
    overflow: "hidden",
    backgroundColor: colors.bg,
    borderWidth: 2,
    justifyContent: "flex-end",
  },
  heroSelected: {
    borderWidth: 3,
  },
  heroArt: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    // Stops where the name starts, so the drawing is never behind text.
    bottom: HERO_FOOT,
    alignItems: "center",
    justifyContent: "center",
  },
  heroFoot: {
    height: HERO_FOOT,
    paddingHorizontal: spacing.sm + 2,
    paddingTop: 9,
    backgroundColor: colors.bgSoft,
    borderTopWidth: 1,
    borderTopColor: colors.borderSoft,
  },
  heroName: {
    ...type.heading,
    fontSize: 19,
    color: colors.text,
  },
  heroBlurb: {
    ...type.caption,
    fontSize: 12,
    lineHeight: 16,
    fontWeight: "500",
    color: colors.textFaint,
    paddingTop: 3,
  },
  heroDim: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    // Enough to push the neighbours back, not so much that you cannot see
    // what the next game is before you swipe to it.
    backgroundColor: "rgba(6,4,14,0.5)",
  },
  heroDimOff: {
    backgroundColor: "transparent",
  },
  heroBadge: {
    position: "absolute",
    top: 10,
    right: 10,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.borderSoft,
    paddingHorizontal: 9,
    paddingVertical: 3,
    backgroundColor: alpha(colors.bg, 0.72),
  },
  heroBadgeText: {
    ...type.caption,
    fontSize: 11,
    color: colors.textDim,
  },
});
