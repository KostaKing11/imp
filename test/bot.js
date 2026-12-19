import { pick } from "../shared/kit.js";

export function botAction(game, view, rng) {
  if (game.bot) {
    const custom = game.bot(view, rng);
    if (custom) return custom;
  }
  switch (view.phase) {
    case "card":
      return { type: "ready" };
    case "write":
      return {
        type: "write",
        values: (view.fields ?? [{}]).map((_, i) => (rng() < 0.15 ? "" : `odgovor ${Math.floor(rng() * 100)} ${i}`)),
        mark: view.mark ? Math.floor(rng() * (view.fields?.length ?? 1)) : undefined,
      };
    case "pick": {
      const opts = view.options.filter((o) => !o.disabled);
      if (view.skip && rng() < 0.2) return { type: "pick", choice: null };
      return { type: "pick", choice: pick(rng, opts).id };
    }
    case "dial":
      return { type: "dial", value: Math.floor(rng() * 101) };
    default:
      return { type: "next" };
  }
}
