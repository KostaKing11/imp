import { headGame } from "../celo.js";

export default headGame({
  id: "pevaj",
  name: "Pevaj",
  tagline: "Pevuši pesmu bez reči. On pogađa koja je.",
  color: "#FF5FB0",
  perCard: 4,
  teams: [
    { name: "Roze", color: "#FF5FB0" },
    { name: "Plavi", color: "#5B8CFF" },
  ],
  rules: [
    "Jedan igrač drži telefon na čelu, ekranom ka ostalima, i ne vidi pesmu.",
    "Ostali pevuše melodiju, samo „na na na“, bez ijedne reči iz pesme.",
    "Pogodio? Nagni telefon napred. Hoćeš dalje? Nagni ga nazad.",
    "Svaka pogođena pesma je poen. Kad istekne vreme, telefon ide sledećem.",
  ],
  roomRules: [
    "Kad si na redu, tvoj telefon ti ide na čelo. Svi znaju pesmu, samo ti ne.",
    "Ostali pevuše melodiju, samo „na na na“, bez ijedne reči iz pesme.",
    "Pogodio? Nagni telefon napred. Hoćeš dalje? Nagni ga nazad.",
    "Ostali na svojim telefonima uživo vide koliko si pogodio. Kad istekne vreme, na redu je sledeći.",
  ],
});
