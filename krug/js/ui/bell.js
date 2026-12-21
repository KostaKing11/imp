import { html, useState } from "../lib.js";
import { useStore } from "../store.js";
import { Button, Sheet, toast } from "./kit.js";
import { Icon } from "./icons.js";
import { buzz } from "../haptic.js";
import { follow, unfollow, canPush, inApk, browserLink, myBell } from "../zvono.js";

export function BellButton({ owner, name }) {
  const s = useStore();
  const on = !!s.zvono?.prati?.some((p) => p.owner === owner);
  const [busy, setBusy] = useState(false);
  const [swing, setSwing] = useState(0);
  const [outside, setOutside] = useState(false);
  if (!owner || owner === myBell()) return null;
  const turnOn = async () => {
    if (!canPush()) {
      if (inApk()) setOutside(true);
      else toast("Ovaj pregledač ne podržava obaveštenja.");
      return;
    }
    setBusy(true);
    try {
      await follow(owner, name);
      buzz([12, 60, 12]);
      setSwing(Date.now());
      toast(`Javiću ti kad ${name} pravi sobu`);
    } catch (e) {
      toast(e.message || "Nije uspelo, probaj opet.");
    }
    setBusy(false);
  };
  const turnOff = async () => {
    setBusy(true);
    try {
      await unfollow(owner);
      buzz(8);
    } catch (e) {
      toast(e.message || "Nije uspelo, probaj opet.");
    }
    setBusy(false);
  };
  return html`<button
      class=${`icon-btn bell-btn ${on ? "on" : ""} ${busy ? "busy" : ""}`}
      aria-label=${on ? `Ne javljaj mi za ${name}` : `Javi mi kad ${name} pravi sobu`}
      aria-pressed=${on}
      disabled=${busy}
      onClick=${() => (on ? turnOff() : turnOn())}
    >
      <span class=${`bell-ico ${swing ? "swing" : ""}`} key=${swing}><${Icon} name="bell" fill=${on ? "currentColor" : "none"} /></span>
    </button>
    ${outside && html`<${BrowserSheet} owner=${owner} name=${name} onClose=${() => setOutside(false)} />`}`;
}

function BrowserSheet({ owner, name, onClose }) {
  return html`<${Sheet} title=${`Javi mi kad ${name} pravi sobu`} onClose=${onClose}>
    <div class="btn-stack">
      <a class="btn primary" href=${browserLink(owner, name)} onClick=${() => setTimeout(onClose, 300)}><${Icon} name="bell" /><span>Uključi u pregledaču</span></a>
      <${Button} kind="secondary" onClick=${onClose}>Zatvori</${Button}>
    </div>
  </${Sheet}>`;
}

export function FollowGate({ owner, name, onDone }) {
  const [busy, setBusy] = useState(false);
  const yes = async () => {
    setBusy(true);
    try {
      await follow(owner, name);
      buzz([12, 60, 12]);
      toast(`Javiću ti kad ${name} pravi sobu`);
    } catch (e) {
      toast(e.message || "Nije uspelo, probaj opet.");
    }
    onDone();
  };
  return html`<${Sheet} title=${`Javi mi kad ${name} pravi sobu`} onClose=${onDone}>
    <div class="follow-gate"><span class="bell-ico swing"><${Icon} name="bell" size="40" /></span></div>
    <div class="btn-stack">
      <${Button} icon="bell" busy=${busy} disabled=${busy} onClick=${yes}>Uključi</${Button}>
      <${Button} kind="secondary" onClick=${onDone}>Ne sada</${Button}>
    </div>
  </${Sheet}>`;
}
