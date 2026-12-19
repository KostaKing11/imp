import imp from "./imp.js";
import uljez from "./uljez.js";
import folirant from "./folirant.js";
import kobipre from "./kobipre.js";
import odgovori from "./odgovori.js";
import istina from "./istina.js";
import skala from "./skala.js";
import uskladi from "./uskladi.js";
import mafija from "./mafija.js";
import blef from "./blef.js";
import bomba from "./bomba.js";

export const GAMES = [imp, uljez, folirant, kobipre, odgovori, istina, skala, uskladi, mafija, blef, bomba].filter((g) => !g.draft);
export const gameById = (id) => GAMES.find((g) => g.id === id);
