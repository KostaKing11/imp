import { headGame } from "../celo.js";

export default headGame({
  id: "imitacija",
  name: "Imitacija",
  tagline: "Imitiraj bez reči. On pogađa ko si.",
  color: "#FFA531",
  perCard: 3,
  teams: [
    { name: "Narandžasti", color: "#FFA531" },
    { name: "Plavi", color: "#4CC9F0" },
  ],
  rules: [
    "Jedan igrač drži telefon na čelu, ekranom ka ostalima, i ne vidi pojam.",
    "Ostali imitiraju zvukom i pokretom, bez ijedne reči.",
    "Pogodio? Nagni telefon napred. Hoćeš dalje? Nagni ga nazad.",
    "Svaki pogođen pojam je poen. Kad istekne vreme, telefon ide sledećem.",
  ],
  roomRules: [
    "Kad si na redu, tvoj telefon ti ide na čelo. Svi znaju pojam, samo ti ne.",
    "Ostali imitiraju zvukom i pokretom, bez ijedne reči.",
    "Pogodio? Nagni telefon napred. Hoćeš dalje? Nagni ga nazad.",
    "Ostali na svojim telefonima uživo vide koliko si pogodio. Kad istekne vreme, na redu je sledeći.",
  ],
});
