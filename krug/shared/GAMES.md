# Kako se piše igra za KRUG

Svaka igra je jedan fajl `shared/games/<id>.js` koji izvozi objekat. Isti kod radi i na jednom telefonu (u pregledaču) i na serveru (svako svoj telefon). Igra ne zna ništa o ekranu: vraća "pogled" (view), a aplikacija ga crta opštim komponentama. Primer koji radi: `shared/games/imp.js`. Pomoćne funkcije: `shared/kit.js`. Sadržaj: `shared/content/index.js` (`CONTENT`).

Pravila koda: ES moduli, bez zavisnosti, **bez ijednog komentara u kodu**, sav tekst za igrače na srpskom (latinica), kratko. Stanje mora biti čist JSON (bez Set/Map/funkcija).

## Objekat igre

```js
export default {
  id, name, tagline, color, rules: [string], players: { min, max },
  roomRules?: [string],
  options: [
    { key, type: "categories", source: "words"|"pairs"|"questions"|"spectrums"|"kobipre"|"odgovori", label },
    { key, type: "stepper", label, min, max, def, note? },
    { key, type: "toggle", label, def, note? },
    { key, type: "choice", label, def, choices: [[value, "tekst"]] },
  ],
  setup(ctx) -> state,
  view(state, pid) -> view,
  act(state, pid, action, host) -> void,
  advance(state) -> void,
  skip?(state) -> void,
  expire?(state, now) -> void,
  bot?(view, rng) -> action | null,
  unfit?(opts, n) -> [ključ],
}
```

- `ctx = { gameId, mode: "one"|"multi", players: [{id,name,color}], opts, content, memory, rng }`. `opts.<categories key>` je `null` (sve uključeno) ili niz imena kategorija. `memory` je objekat koji traje između rundi iste igre (npr. `memory.used` da se reči ne ponavljaju, preko `freshItem`).
- `setup` počinje sa `baseState(ctx)` i završava sa `startPhase(state, ...)`.
- Faza: `startPhase(state, ime, waiting)`. `waiting` = igrači koji još treba nešto da urade u toj fazi (privatno, svako na svom telefonu ili redom na jednom telefonu). Prazan `waiting` = zajednička faza, dugme pritiska domaćin.
- `act`: proveri `must(isWaiting(state, pid))` za privatne faze, sačuvaj unos, i kad `finish(state, pid)` vrati true pozovi `this.advance(state)`. Za zajedničke faze akcija `{type:"next"}` sme samo `host`.
- `advance(state)`: završava trenutnu fazu sa onim što ima (domaćin može da preskoči one koji kasne, i igrač može da otpadne), pa prelazi dalje. Mora da radi i kad neko nije odgovorio (nedostajući unos = prazan/niko).
- Kraj: postavi `state.over = true`, `state.result = {...}` i `startPhase(state, "result")`. Poeni za tabelu: `addPoints(state, pid, n)`.
- `mode === "one"`: jedan telefon. Glasanje gde svi upiru prstom radi se kao zajednička faza (`group: true`, prazan `waiting`, jedna akcija domaćina). Tajno glasanje (npr. Ko bi pre) ide privatno, redom.

## Soba: svako na svom telefonu

Svaka igra radi i u sobi (`mode === "multi"`). `roomRules` su pravila koja se tada prikazuju.

- Potezi: `openTurn(state, faza, pid)` iz `shared/uzivo.js` stavlja `waiting = [pid]` i `turnOf = pid`. Radnje šalje telefon igrača na redu, a ne domaćin.
- Uživo potez (reč, vreme, pogođeno): `freshLive()` u potezu, `liveAct` za radnje `go`, `mark {i, r}`, `done`, `liveBase` za pogled igrača na redu, `watchView` za ostale. Primeri: `shared/celo.js`, `shared/games/tabu.js`.
- Vreme: `state.deadline` je trenutak kad se faza sama završava. Soba ga zakazuje i zove `expire` (ili `advance`). Pogled nosi `left` u milisekundama, nikad apsolutno vreme.
- `skip` se zove kad igrač na redu ispadne ili ga domaćin preskoči (bez njega se zove `advance`). `state.gone` su igrači koji su izašli, `state.away` oni koji trenutno nisu povezani.
- Tajna ne sme ni u podatke: `view(state, pid)` vraća samo ono što taj telefon sme da zna. Privatan pogled se za ostale sam isprazni u `runner.js`. Nova igra mora da ima svoju proveru u `test/tajne.test.js`.

## Pogledi (view)

Svaki pogled ima `phase` i `waiting: state.waiting`. Privatni pogledi imaju `private: true` i crtaju se za igrača `pid` iz `waiting`. Zajednički pogledi se crtaju svima isto (pid može biti `null`).

- `card` (privatno, akcija `{type:"ready"}`):
  `{ phase:"card", private:true, card }`
- `card` objekat (koristi se i u drugim fazama kao `card`):
  `{ title?, big, sub?, tone: "good"|"bad"|"odd"|"neutral", lines?: [string], role?: {name, desc, color}, meter?: {left, right, target} }`
  Uz `link: { options, button }` igrač posle karte bira dvoje, a akcija nosi i `pair: [pid, pid]` (Kupidon u Mafiji).
- `write` (privatno, akcija `{type:"write", values:[string], mark?: index}`):
  `{ phase:"write", private:true, card?, prompt, fields:[{label?, placeholder?, max?}], mark?: {label}, button, waitText? }`
  `mark` = igrač dodirom označi jedno od polja (npr. koja tvrdnja je laž).
- `pick` (akcija `{type:"pick", choice: id|null}`):
  `{ phase:"pick", private?:true, group?:true, card?, prompt, sub?, options:[{id,label,color?,note?,disabled?}], skip?: "tekst za niko", button }`
  Opcije mogu biti igrači (`playerOptions(state, [isključeni])`) ili tekst (`{id:"word", label:"REČ"}`).
- `dial` (privatno, akcija `{type:"dial", value: 0..100}`):
  `{ phase:"dial", private:true, card?, prompt, left, right, clue?, button }`
- `dilema` (privatno, akcija `{type:"dilema", choice: id, guess?: id}`): dve velike opcije, a uz `guess` igrač bira i jednu od istih opcija kao pogađanje:
  `{ phase:"dilema", private:true, title?, prompt, sub?, options:[{id,label,color?}], or?: "ili", guess?: {prompt}, button }`
- `info` (zajedničko, domaćin šalje `{type:"next"}`):
  `{ phase:"info", title, big?, sub?, lines?: [string], list?: [row], timer?: sekunde, starter?: pid, meter?, next: "tekst dugmeta", can?: true, hint? }`
  `can` = i ovaj igrač sme da pritisne dugme, ne samo domaćin (važi i za `pick` sa `group`). `alt: { label, type }` = drugo, tiše dugme koje vidi samo domaćin. `fallen: [pid]` ili `[pid, pid]` = ko ispada, dvoje je spojeno srcem.
- `result` (zajedničko, kraj):
  `{ phase:"result", title, tone:"win"|"lose"|"odd"|"neutral", bigLabel?, big?, sub?, list?: [row], meter?: {left,right,target,marks:[{value,color,label}]}, winners?: [pid] }`
- `row`: `{ pid?, label, color?, text?, tag?, tagColor?, highlight? }`

Uz `quiet: true` privatan pogled u sobi ne odaje ko kasni, nego samo koliko njih (`pending`).

Pogled sme da ima i `waitText` (šta vide oni koji su završili dok čekaju ostale).

## Provera

`npm test` pušta svaku igru do kraja za sve brojeve igrača i oba načina, sa nasumičnim botom (`test/bot.js`), preskakanjem i ispadanjem igrača. Ako igra ima posebnu fazu koju bot ne zna, dodaj `bot(view, rng)`.
