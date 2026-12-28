import test from "node:test";
import assert from "node:assert/strict";
import { createGame, viewFor, applyAction, matchAward, gameById, dropPlayer, defaultOptions } from "../shared/runner.js";
import { CONTENT } from "../shared/content/index.js";

const GAME = gameById("mafija");
const players = (n) => Array.from({ length: n }, (_, i) => ({ id: `p${i}`, name: `Ime${i}x`, color: "#fff" }));
const ids = (s) => s.players.map((p) => p.id);
const nameOf = (s, pid) => s.players.find((p) => p.id === pid).name;
const withRole = (s, role) => ids(s).filter((p) => s.roles[p] === role);
const start = (n, opts, { seed = 1, mode = "multi" } = {}) => createGame("mafija", { players: players(n), opts, content: CONTENT, memory: {}, mode, seed });
const FULL = { mafia: 2, lady: true, cupid: true, police: true, doctor: true, jester: true, narrator: true };

function deal(s, pair) {
  for (const pid of ids(s)) applyAction(s, pid, s.roles[pid] === "cupid" ? { type: "ready", pair } : { type: "ready" }, pid === "p0");
}

function fall(s, pid) {
  applyAction(s, "p0", { type: "next" }, true);
  applyAction(s, "p0", { type: "pick", choice: pid }, true);
}

test("Kupidon ulazi samo kad je uključen i kad grad ostaje veći od mafije", () => {
  for (let n = 4; n <= GAME.players.max; n++) {
    for (let mafia = 1; mafia <= 8; mafia++) {
      for (const lady of [false, true]) {
        for (const narrator of [false, true]) {
          const opts = { ...defaultOptions(GAME), mafia, lady, narrator, cupid: true };
          const s = start(n, opts, { seed: n * 7 + mafia });
          const cupids = withRole(s, "cupid").length;
          const evil = ["mafia", "lady", "cupid"].flatMap((r) => withRole(s, r)).length;
          const town = n - evil - withRole(s, "narrator").length;
          assert.ok(cupids <= 1);
          if (cupids) assert.ok(evil < town, `${n}/${mafia}: ${evil} protiv ${town}`);
          assert.equal(GAME.unfit(opts, n).includes("cupid"), cupids === 0);
          assert.equal(withRole(start(n, { ...opts, cupid: false }), "cupid").length, 0);
        }
      }
    }
  }
  assert.equal(withRole(start(5, { cupid: true }), "cupid").length, 1);
  assert.equal(withRole(start(4, { cupid: true }), "cupid").length, 0);
});

test("bez Kupidona podela uloga je ista kao pre", () => {
  const s = start(9, { mafia: 2, lady: true, jester: true, narrator: true });
  assert.deepEqual(Object.values(s.roles).sort(), ["civil", "civil", "doctor", "jester", "lady", "mafia", "mafia", "narrator", "police"]);
  deal(s);
  const v = viewFor(s, "p0");
  assert.equal(v.next, "Kraj igre");
  assert.equal(v.alt, undefined);
  assert.ok(!JSON.stringify(v).includes("Kupidon"));
});

test("Kupidon, mafija i dama se znaju, ostali ne znaju ko je Kupidon", () => {
  for (let seed = 1; seed <= 30; seed++) {
    const s = start(10, FULL, { seed });
    const [cupid] = withRole(s, "cupid");
    const lines = (pid) => (viewFor(s, pid).card.lines ?? []).join("|");
    for (const pid of [...withRole(s, "mafia"), ...withRole(s, "lady")]) {
      assert.ok(lines(pid).includes(`Kupidon: ${nameOf(s, cupid)}`));
      assert.ok(lines(cupid).includes(nameOf(s, pid)));
    }
    for (const role of ["civil", "doctor", "police", "jester"]) {
      for (const pid of withRole(s, role)) assert.equal(lines(pid), "");
    }
    for (const pid of ids(s)) assert.equal(!!viewFor(s, pid).link, pid === cupid);
  }
});

test("koga je Kupidon spojio ne stiže ni na jedan telefon dok neko od njih ne ispadne", () => {
  const s = start(10, FULL, { seed: 4 });
  const [cupid] = withRole(s, "cupid");
  const pair = withRole(s, "civil").concat(withRole(s, "doctor")).slice(0, 2);
  const others = ids(s).filter((p) => !pair.includes(p) && p !== "p0" && s.roles[p] !== "narrator");
  applyAction(s, cupid, { type: "ready", pair }, false);
  const other = { ...s, pair: others.slice(0, 2) };
  const same = () => {
    for (const pid of ids(s)) assert.deepEqual(viewFor(s, pid), viewFor(Object.assign(other, s, { pair: others.slice(0, 2) }), pid));
  };
  same();
  for (const pid of ids(s)) if (pid !== cupid) applyAction(s, pid, { type: "ready" }, false);
  assert.equal(s.phase, "play");
  same();
  applyAction(s, "p0", { type: "next" }, true);
  assert.equal(s.phase, "fall");
  same();
});

test("soba ne odaje da se čeka baš Kupidon", () => {
  const s = start(8, { cupid: true }, { seed: 5 });
  const [cupid] = withRole(s, "cupid");
  for (const pid of ids(s)) if (pid !== cupid) applyAction(s, pid, { type: "ready" }, false);
  for (const pid of ids(s)) {
    const v = viewFor(s, pid);
    assert.equal(v.pending, 1);
    assert.deepEqual(v.waiting, pid === cupid ? [cupid] : []);
  }
});

test("spojeni ispadaju zajedno, ostali sami", () => {
  const s = start(8, { cupid: true }, { seed: 2 });
  const [a, b, c] = withRole(s, "civil");
  deal(s, [a, b]);
  fall(s, c);
  assert.deepEqual(s.fallen, [c]);
  assert.equal(viewFor(s, "p1").big, `Ispada samo ${nameOf(s, c)}`);
  applyAction(s, "p0", { type: "next" }, true);
  assert.equal(viewFor(s, "p0").next, "Ko ispada?");
  applyAction(s, "p0", { type: "next" }, true);
  assert.ok(!viewFor(s, "p0").options.some((o) => o.id === c));
  assert.throws(() => applyAction(s, "p0", { type: "pick", choice: c }, true));
  applyAction(s, "p0", { type: "pick", choice: b }, true);
  assert.deepEqual(s.fallen, [b, a]);
  assert.equal(viewFor(s, "p1").big, `Ispadaju ${nameOf(s, b)} i ${nameOf(s, a)}`);
  applyAction(s, "p0", { type: "next" }, true);
  assert.equal(viewFor(s, "p0").next, "Kraj igre");
  applyAction(s, "p0", { type: "next" }, true);
  assert.equal(s.phase, "winner");
});

test("Kupidon mora da izabere dvoje različitih, može i sebe, a naratora ne", () => {
  const s = start(10, FULL, { seed: 6 });
  const [cupid] = withRole(s, "cupid");
  const [narrator] = withRole(s, "narrator");
  const [civil] = withRole(s, "civil");
  for (const pair of [undefined, null, [], [civil], [civil, civil], [civil, narrator], [civil, "niko"], [civil, cupid, "p1"], "p1p2"]) {
    assert.throws(() => applyAction(s, cupid, { type: "ready", pair }, false), /Izaberi dvoje/);
  }
  assert.ok(s.waiting.includes(cupid));
  applyAction(s, cupid, { type: "ready", pair: [cupid, civil] }, false);
  assert.deepEqual(s.pair, [cupid, civil]);
});

test("Ko ispada bira domaćin ili narator, a Niko vraća nazad", () => {
  const s = start(10, FULL, { seed: 8 });
  const [narrator] = withRole(s, "narrator");
  const [a, b, c] = ids(s).filter((p) => p !== narrator && p !== "p0");
  deal(s, [a, b]);
  assert.equal(viewFor(s, narrator).can, true);
  assert.equal(viewFor(s, c).can, false);
  assert.throws(() => applyAction(s, c, { type: "next" }, false));
  applyAction(s, narrator, { type: "next" }, false);
  assert.throws(() => applyAction(s, c, { type: "pick", choice: a }, false));
  assert.throws(() => applyAction(s, narrator, { type: "pick", choice: narrator }, false));
  applyAction(s, narrator, { type: "pick", choice: null }, false);
  assert.equal(s.phase, "play");
  assert.deepEqual(s.out, []);
  assert.throws(() => applyAction(s, narrator, { type: "end" }, false));
  applyAction(s, "p0", { type: "end" }, true);
  assert.equal(s.phase, "winner");
});

test("Kupidon pobeđuje sa mafijom, a kraj pokazuje koga je spojio", () => {
  for (const side of ["mafia", "town"]) {
    const s = start(10, FULL, { seed: 11, mode: "one" });
    const pair = withRole(s, "civil").concat(withRole(s, "police")).slice(0, 2);
    deal(s, pair);
    applyAction(s, "p0", { type: "end" }, true);
    applyAction(s, "p0", { type: "pick", choice: side }, true);
    const award = matchAward(s);
    for (const pid of [...withRole(s, "mafia"), ...withRole(s, "lady"), ...withRole(s, "cupid")]) assert.equal(award[pid], side === "mafia" ? 2 : undefined);
    for (const pid of [...withRole(s, "civil"), ...withRole(s, "doctor"), ...withRole(s, "police")]) assert.equal(award[pid], side === "town" ? 1 : undefined);
    assert.equal(viewFor(s, "p0").big, pair.map((p) => nameOf(s, p)).join(" i "));
  }
});

test("ako Kupidon izađe pre biranja, igra ide dalje bez para", () => {
  const s = start(8, { cupid: true }, { seed: 3 });
  const [cupid] = withRole(s, "cupid");
  for (const pid of ids(s)) if (pid !== cupid) applyAction(s, pid, { type: "ready" }, false);
  dropPlayer(s, cupid, true);
  assert.equal(s.phase, "play");
  assert.equal(viewFor(s, "p0").next, "Kraj igre");
});

test("naslednici na karti vide sve što im treba da znaju kad postaju mafija", () => {
  for (let seed = 1; seed <= 20; seed++) {
    const s = start(12, FULL, { seed });
    const [cupid] = withRole(s, "cupid");
    const [lady] = withRole(s, "lady");
    const card = (pid) => viewFor(s, pid).card;
    for (const heir of [cupid, lady]) {
      for (const pid of withRole(s, "mafia")) assert.ok(card(heir).lines.join("|").includes(nameOf(s, pid)));
      assert.ok(card(heir).role.desc.includes("ti postaješ mafija"));
    }
    assert.ok(card(lady).lines.join("|").includes(nameOf(s, cupid)));
    for (const pid of ids(s)) if (pid !== cupid && pid !== lady) assert.ok(!card(pid).role.desc.includes("postaješ"));
  }
});

test("Dama bez Kupidona ostaje kao pre", () => {
  const s = start(10, { mafia: 2, lady: true });
  const [lady] = withRole(s, "lady");
  assert.ok(!viewFor(s, lady).card.role.desc.includes("postaješ"));
  deal(s);
  const { lines } = viewFor(s, "p0");
  assert.equal(lines.at(-1), "Grad pobeđuje kad nestane mafije. Mafija pobeđuje kad nadbroji grad.");
  assert.ok(!lines.some((l) => l.includes("postaje")));
});

test("ko god ispadne, noćni tekst i dugmad su isti, pa ne odaju ko nasleđuje mafiju", () => {
  const base = start(12, FULL, { seed: 9 });
  const evil = ["mafia", "lady", "cupid"].flatMap((r) => withRole(base, r));
  const pairOf = withRole(base, "civil").slice(0, 2);
  const others = ids(base).filter((p) => !pairOf.includes(p) && base.roles[p] !== "narrator");
  const after = (pair, fallen) => {
    const s = start(12, FULL, { seed: 9 });
    deal(s, pair);
    fall(s, fallen);
    applyAction(s, "p0", { type: "next" }, true);
    const { lines, sub, next, alt } = viewFor(s, "p1");
    return { lines, sub, next, alt };
  };
  const alone = after(pairOf, others[0]);
  for (const pid of others) assert.deepEqual(after(pairOf, pid), alone, base.roles[pid]);
  const together = after(pairOf, pairOf[0]);
  for (const a of evil) for (const b of others) if (a !== b) assert.deepEqual(after([a, b], a), together, `${base.roles[a]} i ${base.roles[b]}`);
  assert.ok(together.lines.includes("Kad ispadne poslednji mafijaš, mafija postaje Kupidon, a posle njega Dama."));
  assert.ok(together.lines.includes("Mafija se budi i tiho bira žrtvu."));
  assert.ok(together.lines.some((l) => l.startsWith("Dama se budi")));
});

test("bez Dame nasleđuje samo Kupidon", () => {
  const s = start(8, { cupid: true }, { seed: 2 });
  deal(s, withRole(s, "civil").slice(0, 2));
  assert.ok(viewFor(s, "p0").lines.includes("Kad ispadne poslednji mafijaš, mafija postaje Kupidon."));
  assert.ok(!viewFor(s, "p0").lines.some((l) => l.includes("Dama")));
});

const allLose = (s) => {
  assert.equal(s.over, true);
  assert.equal(s.result.title, "Svi su umrli");
  assert.deepEqual(s.result.winners, []);
  assert.deepEqual(matchAward(s), {});
  assert.ok(ids(s).every((p) => !s.points?.[p]));
};

test("Sveštenik je isključen dok ga neko ne uključi i ne staje u najmanju partiju", () => {
  assert.equal(defaultOptions(GAME).priest, false);
  for (let n = 4; n <= GAME.players.max; n++) {
    assert.equal(withRole(start(n, {}), "priest").length, 0);
    const opts = { ...defaultOptions(GAME), priest: true };
    const s = start(n, opts, { seed: n });
    const count = withRole(s, "priest").length;
    assert.equal(count, n >= 5 ? 1 : 0);
    assert.equal(GAME.unfit(opts, n).includes("priest"), count === 0);
    assert.ok(withRole(s, "civil").length >= 1);
  }
});

test("kad ispadne sveštenik, igra se odmah završava i niko ne dobija poene", () => {
  for (const mode of ["one", "multi"]) {
    const s = start(8, { priest: true, jester: true }, { seed: 3, mode });
    const [priest] = withRole(s, "priest");
    deal(s);
    assert.equal(viewFor(s, "p0").next, "Ko ispada?");
    fall(s, priest);
    const v = viewFor(s, "p1");
    assert.equal(v.big, "Svi su umrli");
    assert.equal(v.sub, `${nameOf(s, priest)} je sveštenik.`);
    assert.equal(v.next, "Otkrij uloge");
    applyAction(s, "p0", { type: "next" }, true);
    allLose(s);
  }
});

test("ko god drugi ispadne, igra ide dalje i ništa ne odaje ko je sveštenik", () => {
  const base = start(10, { mafia: 2, priest: true, jester: true }, { seed: 6 });
  const [priest] = withRole(base, "priest");
  const screens = ids(base).filter((p) => p !== priest).map((pid) => {
    const s = start(10, { mafia: 2, priest: true, jester: true }, { seed: 6 });
    deal(s);
    const before = viewFor(s, "p1");
    fall(s, pid);
    assert.equal(viewFor(s, "p1").big, `Ispada ${nameOf(s, pid)}`);
    assert.equal(viewFor(s, "p1").sub, undefined);
    applyAction(s, "p0", { type: "next" }, true);
    const after = viewFor(s, "p1");
    assert.deepEqual(after.lines, before.lines);
    assert.equal(after.next, "Ko ispada?");
    return after.lines;
  });
  for (const lines of screens) for (const line of lines) assert.ok(!line.includes(nameOf(base, priest)));
});

test("dok igra traje, samo sveštenik i narator znaju ko je sveštenik", () => {
  for (let seed = 1; seed <= 20; seed++) {
    const s = start(12, { ...FULL, priest: true }, { seed });
    const [priest] = withRole(s, "priest");
    const [narrator] = withRole(s, "narrator");
    assert.equal(viewFor(s, priest).card.big, "SVEŠTENIK");
    assert.ok(viewFor(s, narrator).card.lines.includes(`${nameOf(s, priest)}: Sveštenik`));
    for (const pid of ids(s)) if (pid !== priest && pid !== narrator) assert.ok(!/sveštenik/i.test(JSON.stringify(viewFor(s, pid))));
  }
});

test("spojen sa sveštenikom povlači ga sa sobom, pa umiru svi", () => {
  for (const first of ["priest", "civil"]) {
    const s = start(10, { cupid: true, priest: true }, { seed: 4 });
    const [priest] = withRole(s, "priest");
    const [civil] = withRole(s, "civil");
    deal(s, [priest, civil]);
    fall(s, first === "priest" ? priest : civil);
    const v = viewFor(s, "p1");
    assert.equal(v.big, "Svi su umrli");
    assert.ok(v.sub.startsWith("Ispadaju ") && v.sub.endsWith(`${nameOf(s, priest)} je sveštenik.`));
    applyAction(s, "p0", { type: "next" }, true);
    allLose(s);
  }
});

test("kad par ispadne, telefon i dalje čeka sveštenika", () => {
  const s = start(10, { cupid: true, priest: true }, { seed: 4 });
  const [priest] = withRole(s, "priest");
  const [a, b] = withRole(s, "civil");
  deal(s, [a, b]);
  fall(s, a);
  applyAction(s, "p0", { type: "next" }, true);
  const v = viewFor(s, "p0");
  assert.equal(v.next, "Ko ispada?");
  assert.ok(!v.lines.some((l) => l.startsWith("Kupidon je spojio")));
  assert.ok(v.lines.includes("Kad ispadne sveštenik, umiru svi i niko ne pobeđuje."));
  fall(s, priest);
  applyAction(s, "p0", { type: "next" }, true);
  allLose(s);
});

test("Niko kao pobednik postoji samo uz sveštenika, a grad i sveštenik pobeđuju zajedno", () => {
  const end = (opts, side) => {
    const s = start(8, opts, { seed: 2 });
    deal(s);
    applyAction(s, "p0", { type: opts.priest ? "end" : "next" }, true);
    if (side) applyAction(s, "p0", { type: "pick", choice: side }, true);
    return s;
  };
  assert.ok(!viewFor(end({}), "p0").options.some((o) => o.id === "none"));
  assert.throws(() => end({}, "none"));
  allLose(end({ priest: true }, "none"));
  const won = end({ priest: true }, "town");
  assert.equal(matchAward(won)[withRole(won, "priest")[0]], 1);
});

test("Sava je isključen dok ga neko ne uključi, a uz sveštenika traži bar 6 igrača", () => {
  assert.equal(defaultOptions(GAME).sava, false);
  for (let n = 4; n <= GAME.players.max; n++) {
    assert.equal(withRole(start(n, {}), "sava").length, 0);
    for (const priest of [false, true]) {
      const opts = { ...defaultOptions(GAME), priest, sava: true };
      const s = start(n, opts, { seed: n });
      const count = withRole(s, "sava").length;
      assert.equal(count, n >= (priest ? 6 : 5) ? 1 : 0);
      assert.equal(GAME.unfit(opts, n).includes("sava"), count === 0);
      assert.ok(withRole(s, "civil").length >= 1);
    }
  }
});

test("dok igra traje, samo Sava i narator znaju ko je Sava", () => {
  for (let seed = 1; seed <= 20; seed++) {
    const s = start(12, { ...FULL, priest: true, sava: true }, { seed });
    const [sava] = withRole(s, "sava");
    const [narrator] = withRole(s, "narrator");
    assert.equal(viewFor(s, sava).card.big, "SAVA KOMNENOVIĆ");
    assert.ok(viewFor(s, narrator).card.lines.includes(`${nameOf(s, sava)}: Sava Komnenović`));
    for (const pid of ids(s)) if (pid !== sava && pid !== narrator) assert.ok(!/komnenović/i.test(JSON.stringify(viewFor(s, pid))));
    deal(s, withRole(s, "civil").concat(withRole(s, "doctor")).slice(0, 2));
    for (const line of viewFor(s, "p0").lines) assert.ok(!line.includes(nameOf(s, sava)));
  }
});

test("Sava sam ne traži ništa novo u telefonu i pobeđuje sa gradom", () => {
  const s = start(8, { sava: true }, { seed: 5 });
  deal(s);
  const v = viewFor(s, "p0");
  assert.equal(v.next, "Kraj igre");
  assert.ok(v.lines.some((l) => l.startsWith("Koga Sava Komnenović")));
  applyAction(s, "p0", { type: "next" }, true);
  applyAction(s, "p0", { type: "pick", choice: "town" }, true);
  assert.equal(matchAward(s)[withRole(s, "sava")[0]], 1);
});

test("koga Sava pogleda ispada kao i svako drugi, pa sveštenik povlači sve", () => {
  const s = start(10, { cupid: true, priest: true, sava: true }, { seed: 4 });
  const [priest] = withRole(s, "priest");
  const [sava] = withRole(s, "sava");
  deal(s, [priest, sava]);
  fall(s, sava);
  assert.equal(viewFor(s, "p1").big, "Svi su umrli");
  applyAction(s, "p0", { type: "next" }, true);
  allLose(s);
});

test("do 8 mafijaša, a mala ekipa ih dobija manje i grad uvek kreće veći", () => {
  assert.equal(GAME.options.find((o) => o.key === "mafia").max, 8);
  const extras = { lady: true, cupid: true, jester: true, priest: true, sava: true, narrator: true };
  for (let n = 4; n <= GAME.players.max; n++) {
    for (const more of [{}, extras]) {
      const s = start(n, { mafia: 8, ...more }, { seed: n });
      const count = (...roles) => roles.reduce((sum, r) => sum + withRole(s, r).length, 0);
      const evil = count("mafia", "lady", "cupid");
      const playing = n - count("narrator");
      assert.equal(count("mafia"), Math.min(8, Math.floor((playing - 1) / 2)));
      assert.ok(evil < playing - evil, `${n}: ${evil} protiv ${playing - evil}`);
    }
  }
});

test("svih 8 mafijaša vide jedni druge i dobijaju po 2", () => {
  const s = start(30, { mafia: 8, lady: true, cupid: true, priest: true, sava: true, narrator: true }, { seed: 7 });
  const gang = withRole(s, "mafia");
  assert.equal(gang.length, 8);
  for (const pid of gang) {
    const line = viewFor(s, pid).card.lines[0];
    for (const other of gang) assert.equal(line.split(/[:,] /).includes(nameOf(s, other)), other !== pid);
  }
  deal(s, withRole(s, "civil").slice(0, 2));
  applyAction(s, "p0", { type: "end" }, true);
  applyAction(s, "p0", { type: "pick", choice: "mafia" }, true);
  assert.deepEqual(gang.map((p) => matchAward(s)[p]), gang.map(() => 2));
});
