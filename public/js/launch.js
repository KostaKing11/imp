import { gameById } from "../shared/runner.js";
import { countPlay } from "./store.js";
import { go, navMark } from "./nav.js";
import { flood } from "./motion.js";

export const rectOf = (e) => e?.currentTarget?.getBoundingClientRect?.() ?? null;

export function playGame(id, e, icon = document.querySelector(".gh-ico")) {
  const mark = navMark();
  flood({
    from: rectOf(e),
    color: gameById(id).color,
    icon,
    still: () => navMark() === mark,
    change: () => {
      countPlay(id);
      go("play", { id });
    },
  });
}
