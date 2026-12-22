import { html, useRef, useState } from "../lib.js";
import { useRows } from "../motion.js";
import { useStore, update } from "../store.js";
import { Sheet, Button, HoldButton, Segmented } from "./kit.js";
import { Icon } from "./icons.js";
import { GAMES } from "../../shared/runner.js";
import { CONTENT } from "../../shared/content/index.js";
import { SOURCES, parseItems, itemsToText, schemaOf, countLabel, emptyRow, itemsToRows, textToRows, rowsToText, rowsToItems, isComplete, addChips, clean, LIMITS } from "./category-model.js";

export { SOURCES, parseItems, itemsToText };

export function renameInOpts(st, source, from, to) {
  for (const g of GAMES) {
    for (const o of g.options ?? []) {
      if (o.type !== "categories" || o.source !== source) continue;
      const list = st.opts[g.id]?.[o.key];
      if (!Array.isArray(list)) continue;
      const next = from == null ? [...list, to] : list.flatMap((x) => (x === from ? (to == null ? [] : [to]) : [x]));
      st.opts[g.id][o.key] = next.length ? [...new Set(next)] : null;
    }
  }
}

const focusSoon = (key) => {
  const find = () => document.querySelector(`[data-ce="${key}"]`);
  const now = find();
  if (now) return now.focus();
  requestAnimationFrame(() => find()?.focus());
};

const keepFocus = (e) => e.preventDefault();

function onFieldFocus(e) {
  const el = e.target;
  if (!(el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement)) return;
  setTimeout(() => {
    if (document.activeElement === el) el.scrollIntoView({ block: "center", behavior: "smooth" });
  }, 320);
}

const enter = (fn) => (e) => {
  if (e.key !== "Enter" || e.isComposing) return;
  e.preventDefault();
  fn(e);
};

const pastedLines = (e) => {
  const t = e.clipboardData?.getData("text") ?? "";
  return t.includes("\n") ? t : null;
};

function Remove({ onClick, label }) {
  return html`<button type="button" class="ce-act" aria-label=${label} onClick=${onClick}><${Icon} name="close" size="18" /></button>`;
}

function Plus({ on, onClick, label }) {
  return html`<button type="button" class=${`ce-act ce-plus ${on ? "on" : ""}`} aria-label=${label} onPointerDown=${keepFocus} onClick=${onClick}><${Icon} name="plus" size="20" /></button>`;
}

function ChipCard({ source, row, schema, onChange, onRemove, onDone }) {
  const [draft, setDraft] = useState("");
  const full = row.list.length >= schema.max;
  const commit = (raw, rest = "") => {
    const list = addChips(row.list, raw, schema.max);
    if (list.length !== row.list.length) onChange({ list });
    setDraft(rest);
  };
  const input = (e) => {
    const v = e.currentTarget.value;
    if (!/[,\n]/.test(v)) return setDraft(v.replace(/:/g, "").slice(0, LIMITS.chip));
    const parts = v.split(/[,\n]/);
    const tail = parts.pop();
    commit(parts.join(","), tail.replace(/:/g, "").trimStart().slice(0, LIMITS.chip));
  };
  const paste = (e) => {
    const t = e.clipboardData?.getData("text") ?? "";
    if (!/[,\n]/.test(t)) return;
    e.preventDefault();
    commit(`${draft},${t}`);
  };
  const removeChip = (i) => onChange({ list: row.list.filter((_, k) => k !== i) });
  return html`<div data-k=${row.id} class=${`ce-card ce-chipcard ${isComplete(source, row) ? "" : "off"}`}>
    <div class="ce-top">
      <input
        class="ce-in ce-head"
        value=${row.head}
        placeholder=${schema.headPh}
        maxlength=${LIMITS.head}
        enterkeyhint="next"
        onInput=${(e) => onChange({ head: clean.head(e.currentTarget.value) })}
        onKeyDown=${enter(() => focusSoon(`chip-${row.id}`))}
      />
      <span class="ce-n">${row.list.length}/${schema.max}</span>
      <${Remove} label="Ukloni" onClick=${onRemove} />
    </div>
    <div class="ce-chips">
      ${row.list.map(
        (c, i) => html`<span class="ce-chip" key=${c}>
          <span class="ce-chip-t">${c}</span>
          <button type="button" class="ce-chip-x" aria-label=${`Ukloni ${c}`} onClick=${() => removeChip(i)}><${Icon} name="close" size="14" /></button>
        </span>`,
      )}
      ${!full &&
      html`<span class="ce-chip-add">
        <input
          class="ce-in"
          data-ce=${`chip-${row.id}`}
          value=${draft}
          placeholder=${schema.chipPh}
          maxlength=${LIMITS.chip + 1}
          enterkeyhint="done"
          onInput=${input}
          onPaste=${paste}
          onBlur=${() => draft.trim() && commit(draft)}
          onKeyDown=${enter(() => (draft.trim() ? commit(draft) : onDone()))}
        />
        <${Plus} on=${!!draft.trim()} label="Dodaj" onClick=${() => (draft.trim() ? commit(draft) : focusSoon(`chip-${row.id}`))} />
      </span>`}
    </div>
  </div>`;
}

function ChipEditor({ source, schema, rows, setRows, patch, remove }) {
  const [head, setHead] = useState("");
  const add = () => {
    const h = clean.head(head).trim();
    if (!h) return;
    const row = emptyRow(source, { head: h });
    setRows((rs) => [...rs, row]);
    setHead("");
    focusSoon(`chip-${row.id}`);
  };
  return html`
    ${rows.map((r) => html`<${ChipCard} key=${r.id} source=${source} row=${r} schema=${schema} onChange=${(p) => patch(r.id, p)} onRemove=${() => remove(r.id)} onDone=${() => focusSoon("new")} />`)}
    <div class="ce-new">
      <input
        class="field"
        data-ce="new"
        value=${head}
        placeholder=${schema.addPh}
        maxlength=${LIMITS.head}
        enterkeyhint="next"
        onInput=${(e) => setHead(clean.head(e.currentTarget.value))}
        onPaste=${(e) => {
          const t = pastedLines(e);
          if (!t) return;
          e.preventDefault();
          setRows((rs) => [...rs, ...textToRows(source, t)]);
        }}
        onKeyDown=${enter(add)}
      />
      <${Plus} on=${!!head.trim()} label="Dodaj" onClick=${add} />
    </div>
  `;
}

function PairFields({ schema, a, b, setA, setB, onLastEnter, keyA, keyB }) {
  return html`
    <input class="ce-in boxed ce-a" data-ce=${keyA} value=${a} placeholder=${schema.ph[0]} maxlength=${LIMITS.pair} enterkeyhint="next" onInput=${(e) => setA(clean.pair(e.currentTarget.value))} onKeyDown=${enter(() => focusSoon(keyB))} />
    <input class="ce-in boxed ce-b" data-ce=${keyB} value=${b} placeholder=${schema.ph[1]} maxlength=${LIMITS.pair} enterkeyhint=${onLastEnter ? "done" : "next"} onInput=${(e) => setB(clean.pair(e.currentTarget.value))} onKeyDown=${enter(() => onLastEnter?.())} />
  `;
}

function PairEditor({ source, schema, rows, setRows, patch, remove }) {
  const [a, setA] = useState("");
  const [b, setB] = useState("");
  const add = () => {
    if (!a.trim()) return focusSoon("new");
    if (!b.trim()) return focusSoon("new-b");
    setRows((rs) => [...rs, emptyRow(source, { a: a.trim(), b: b.trim() })]);
    setA("");
    setB("");
    focusSoon("new");
  };
  const cls = `ce-card ce-pair ${schema.stacked ? "stacked" : ""}`;
  return html`
    ${rows.map(
      (r) => html`<div key=${r.id} data-k=${r.id} class=${`${cls} ${isComplete(source, r) ? "" : "off"}`}>
        <${PairFields} schema=${schema} a=${r.a} b=${r.b} keyA=${`a-${r.id}`} keyB=${`b-${r.id}`} setA=${(v) => patch(r.id, { a: v })} setB=${(v) => patch(r.id, { b: v })} />
        <${Remove} label="Ukloni" onClick=${() => remove(r.id)} />
      </div>`,
    )}
    <div
      class=${`${cls} ce-newcard`}
      onPaste=${(e) => {
        const t = pastedLines(e);
        if (!t) return;
        e.preventDefault();
        setRows((rs) => [...rs, ...textToRows(source, t)]);
      }}
    >
      <${PairFields} schema=${schema} a=${a} b=${b} keyA="new" keyB="new-b" setA=${setA} setB=${setB} onLastEnter=${add} />
      <${Plus} on=${!!(a.trim() && b.trim())} label="Dodaj" onClick=${add} />
    </div>
  `;
}

function NumberFields({ text, num, unit, set, keys, onLastEnter }) {
  return html`
    <input class="ce-in boxed ce-q" data-ce=${keys[0]} value=${text} placeholder="Pitanje" maxlength=${LIMITS.text} enterkeyhint="next" onInput=${(e) => set({ text: clean.text(e.currentTarget.value) })} onKeyDown=${enter(() => focusSoon(keys[1]))} />
    <input class="ce-in boxed ce-num" data-ce=${keys[1]} value=${num} placeholder="Broj" inputmode="decimal" maxlength="20" enterkeyhint="next" onInput=${(e) => set({ num: clean.num(e.currentTarget.value) })} onKeyDown=${enter(() => focusSoon(keys[2]))} />
    <input class="ce-in boxed ce-unit" data-ce=${keys[2]} value=${unit} placeholder="Jedinica" maxlength=${LIMITS.unit} enterkeyhint=${onLastEnter ? "done" : "next"} onInput=${(e) => set({ unit: clean.unit(e.currentTarget.value) })} onKeyDown=${enter(() => onLastEnter?.())} />
  `;
}

function NumberEditor({ source, rows, setRows, patch, remove }) {
  const [d, setD] = useState({ text: "", num: "", unit: "" });
  const probe = emptyRow(source, d);
  const ready = isComplete(source, probe);
  const add = () => {
    if (!d.text.trim()) return focusSoon("new");
    if (!ready) return focusSoon("new-n");
    setRows((rs) => [...rs, probe]);
    setD({ text: "", num: "", unit: "" });
    focusSoon("new");
  };
  return html`
    ${rows.map(
      (r) => html`<div key=${r.id} data-k=${r.id} class=${`ce-card ce-number ${isComplete(source, r) ? "" : "off"}`}>
        <${NumberFields} text=${r.text} num=${r.num} unit=${r.unit} keys=${[`q-${r.id}`, `n-${r.id}`, `u-${r.id}`]} set=${(p) => patch(r.id, p)} />
        <${Remove} label="Ukloni" onClick=${() => remove(r.id)} />
      </div>`,
    )}
    <div
      class="ce-card ce-number ce-newcard"
      onPaste=${(e) => {
        const t = pastedLines(e);
        if (!t) return;
        e.preventDefault();
        setRows((rs) => [...rs, ...textToRows(source, t)]);
      }}
    >
      <${NumberFields} text=${d.text} num=${d.num} unit=${d.unit} keys=${["new", "new-n", "new-u"]} set=${(p) => setD((x) => ({ ...x, ...p }))} onLastEnter=${add} />
      <${Plus} on=${ready} label="Dodaj" onClick=${add} />
    </div>
  `;
}

const TRUTH = [
  ["istina", "Istina"],
  ["izazov", "Izazov"],
];

function TruthEditor({ source, rows, setRows, patch, remove }) {
  const [kind, setKind] = useState("istina");
  const [text, setText] = useState("");
  const add = () => {
    const t = clean.text(text).trim();
    if (!t) return focusSoon("new");
    setRows((rs) => [...rs, emptyRow(source, { kind, text: t })]);
    setText("");
    focusSoon("new");
  };
  return html`
    ${rows.map(
      (r) => html`<div key=${r.id} data-k=${r.id} class=${`ce-card ce-truth ${isComplete(source, r) ? "" : "off"}`}>
        <${Segmented} value=${r.kind} options=${TRUTH} onChange=${(k) => patch(r.id, { kind: k })} />
        <input class="ce-in boxed" value=${r.text} placeholder=${r.kind === "izazov" ? "Izazov" : "Pitanje"} maxlength=${LIMITS.text} onInput=${(e) => patch(r.id, { text: clean.text(e.currentTarget.value) })} />
        <${Remove} label="Ukloni" onClick=${() => remove(r.id)} />
      </div>`,
    )}
    <div
      class="ce-card ce-truth ce-newcard"
      onPaste=${(e) => {
        const t = pastedLines(e);
        if (!t) return;
        e.preventDefault();
        setRows((rs) => [...rs, ...textToRows(source, t)]);
      }}
    >
      <${Segmented} value=${kind} options=${TRUTH} onChange=${setKind} />
      <input class="ce-in boxed" data-ce="new" value=${text} placeholder=${kind === "izazov" ? "Imitiraj nekog iz ekipe" : "Koga bi poveo na pusto ostrvo?"} maxlength=${LIMITS.text} enterkeyhint="done" onInput=${(e) => setText(clean.text(e.currentTarget.value))} onKeyDown=${enter(add)} />
      <${Plus} on=${!!text.trim()} label="Dodaj" onClick=${add} />
    </div>
  `;
}

function LineEditor({ source, schema, rows, setRows, patch, remove }) {
  const [text, setText] = useState("");
  const add = () => {
    const t = clean.line(text).trim();
    if (!t) return focusSoon("new");
    setRows((rs) => [...rs, emptyRow(source, { text: t })]);
    setText("");
    focusSoon("new");
  };
  return html`
    ${rows.map(
      (r) => html`<div key=${r.id} data-k=${r.id} class=${`ce-card ce-line ${isComplete(source, r) ? "" : "off"}`}>
        <input class="ce-in" value=${r.text} maxlength=${LIMITS.line} onInput=${(e) => patch(r.id, { text: clean.line(e.currentTarget.value) })} />
        <${Remove} label="Ukloni" onClick=${() => remove(r.id)} />
      </div>`,
    )}
    <div class="ce-new">
      <input
        class="field"
        data-ce="new"
        value=${text}
        placeholder=${schema.example}
        maxlength=${LIMITS.line}
        enterkeyhint="done"
        onInput=${(e) => setText(clean.line(e.currentTarget.value))}
        onPaste=${(e) => {
          const t = pastedLines(e);
          if (!t) return;
          e.preventDefault();
          setRows((rs) => [...rs, ...textToRows(source, t)]);
        }}
        onKeyDown=${enter(add)}
      />
      <${Plus} on=${!!text.trim()} label="Dodaj" onClick=${add} />
    </div>
  `;
}

const EDITORS = { chips: ChipEditor, pair: PairEditor, number: NumberEditor, truth: TruthEditor, line: LineEditor };

const MODES = [
  ["lako", "Lako"],
  ["tekst", "Tekst"],
];

export function CategorySheet({ source, meta, edit, onClose }) {
  const s = useStore();
  const schema = schemaOf(source);
  const [name, setName] = useState(edit.name);
  const [mode, setMode] = useState("lako");
  const [rows, setRows] = useState(() => itemsToRows(source, edit.items ?? []));
  const [text, setText] = useState(() => itemsToText(source, edit.items ?? []));
  const items = mode === "lako" ? rowsToItems(source, rows) : parseItems(source, text);
  const cleanName = name.trim().slice(0, 40);
  const taken = !!cleanName && [...(CONTENT[source] ?? []), ...(s.custom[source] ?? []).filter((_, i) => i !== edit.index)].some((c) => c.name.toLowerCase() === cleanName.toLowerCase());
  const switchMode = (m) => {
    if (m === mode) return;
    if (m === "tekst") setText(rowsToText(source, rows));
    else setRows(textToRows(source, text));
    setMode(m);
  };
  const patch = (id, p) => setRows((rs) => rs.map((r) => (r.id === id ? { ...r, ...p } : r)));
  const remove = (id) => setRows((rs) => rs.filter((r) => r.id !== id));
  const save = () => {
    if (!cleanName || taken || items.length === 0) return;
    update((st) => {
      const list = (st.custom[source] ??= []);
      const cat = { name: cleanName, items };
      if (edit.index >= 0) {
        if (list[edit.index].name !== cleanName) renameInOpts(st, source, list[edit.index].name, cleanName);
        list[edit.index] = cat;
      } else {
        list.push(cat);
        renameInOpts(st, source, null, cleanName);
      }
    });
    onClose();
  };
  const listBox = useRef(null);
  useRows(listBox);
  const Editor = EDITORS[schema.kind];
  const label = taken ? "Ime je zauzeto" : items.length ? `Sačuvaj ${countLabel(source, items.length)}` : "Sačuvaj";
  return html`<${Sheet} title=${edit.index >= 0 ? "Izmeni kategoriju" : "Nova kategorija"} onClose=${onClose}>
    <div class="ce" onFocusCapture=${onFieldFocus}>
      <input class=${`field ${taken ? "marked" : ""}`} placeholder="Naziv kategorije" value=${name} maxlength="40" enterkeyhint="next" onInput=${(e) => setName(e.currentTarget.value)} />
      <${Segmented} value=${mode} options=${MODES} onChange=${switchMode} />
      <div class="ce-list" ref=${listBox}>
        ${mode === "lako"
          ? html`<${Editor} source=${source} schema=${schema} rows=${rows} setRows=${setRows} patch=${patch} remove=${remove} />`
          : html`<textarea class="field ce-text" placeholder=${meta?.[4] ?? schema.example ?? ""} value=${text} onInput=${(e) => setText(e.currentTarget.value)}></textarea>`}
      </div>
      ${edit.index >= 0 &&
      html`<${HoldButton} onDone=${() => {
        update((st) => {
          const [gone] = st.custom[source].splice(edit.index, 1);
          if (gone) renameInOpts(st, source, gone.name, null);
        });
        onClose();
      }}>Drži da obrišeš</${HoldButton}>`}
      <div class="ce-foot">
        <${Button} disabled=${!cleanName || taken || items.length === 0} onClick=${save}>${label}</${Button}>
      </div>
    </div>
  </${Sheet}>`;
}
