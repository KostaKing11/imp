import { headGame } from "../celo.js";

export default headGame({
  id: "nacelu",
  name: "Na čelu",
  tagline: "Reč ti je na čelu. Svi znaju osim tebe.",
  color: "#3DDC97",
  rules: [
    "Jedan igrač drži telefon na čelu, ekranom ka ostalima, i ne vidi reč.",
    "Ostali mu objašnjavaju reč, ali ne smeju da je kažu.",
    "Pogodio? Nagni telefon napred. Hoćeš dalje? Nagni ga nazad.",
    "Svaka pogođena reč je poen. Kad istekne vreme, telefon ide sledećem.",
  ],
});
