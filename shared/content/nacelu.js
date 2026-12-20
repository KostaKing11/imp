import words from "./words.js";

const extra = [
  {
    name: "Internet i igrice",
    items: [
      "Minecraft", "Fortnite", "Roblox", "Brawl Stars", "Clash Royale", "GTA", "Pokémon", "Super Mario",
      "Tetris", "TikTok", "Instagram", "YouTuber", "Strim", "Lajk", "Mim", "Selfi", "Emodži", "Lozinka",
      "Wi-Fi", "Punjač", "Slušalice", "Lag", "Grupni čet", "Glasovna poruka", "Influenser", "Skrinšot", "Džojstik",
    ],
  },
  {
    name: "Junaci i likovi",
    items: [
      "Spider-Man", "Batman", "Superman", "Hulk", "Iron Man", "Thor", "Harry Potter", "Shrek", "Pikachu",
      "Sunđer Bob", "Miki Maus", "Paja Patak", "Garfield", "Pinokio", "Pepeljuga", "Deda Mraz", "Drakula",
      "Zombi", "Vanzemaljac", "Pirat", "Nindža", "Robot", "Vitez", "Čarobnjak", "Sirena", "Mumija", "Vampir",
    ],
  },
  {
    name: "Škola",
    items: [
      "Kontrolni", "Pismeni", "Dnevnik", "Razredni", "Veliki odmor", "Kabinet", "Fiskulturna sala", "Šestar",
      "Lenjir", "Tabla", "Kreda", "Zvono", "Domaći", "Puškica", "Bubanje", "Jedinica", "Petica", "Ekskurzija",
      "Raspust", "Užina", "Dežurni", "Lektira", "Pernica", "Roditeljski sastanak", "Zbornica", "Đački dom",
    ],
  },
];

export default [...extra, ...words.map((c) => ({ name: c.name, items: c.items.map((i) => i.word) }))];
