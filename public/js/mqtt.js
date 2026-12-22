const enc = new TextEncoder();
const dec = new TextDecoder();

const CONNECT = 1;
const CONNACK = 2;
const PUBLISH = 3;
const SUBSCRIBE = 8;
const PINGREQ = 12;
const DISCONNECT = 14;

function str(s) {
  const b = enc.encode(s);
  return [b.length >> 8, b.length & 255, ...b];
}

function varLen(n) {
  const out = [];
  do {
    let byte = n % 128;
    n = Math.floor(n / 128);
    if (n > 0) byte |= 128;
    out.push(byte);
  } while (n > 0);
  return out;
}

function packet(type, flags, body) {
  const head = [(type << 4) | flags, ...varLen(body.length)];
  const out = new Uint8Array(head.length + body.length);
  out.set(head, 0);
  out.set(body, head.length);
  return out;
}

function concat(a, b) {
  const out = new Uint8Array(a.length + b.length);
  out.set(a, 0);
  out.set(b, a.length);
  return out;
}

function readPacket(buf) {
  if (buf.length < 2) return null;
  let len = 0;
  let mul = 1;
  let i = 1;
  for (;;) {
    if (i >= buf.length) return null;
    const byte = buf[i++];
    len += (byte & 127) * mul;
    if (!(byte & 128)) break;
    mul *= 128;
    if (i > 4) throw new Error("mqtt: loša dužina");
  }
  if (buf.length < i + len) return null;
  return { type: buf[0] >> 4, flags: buf[0] & 15, body: buf.subarray(i, i + len), size: i + len };
}

export class Mqtt {
  constructor(url, { username, password, keepAlive = 30 } = {}) {
    this.url = url;
    this.username = username;
    this.password = password;
    this.keepAlive = keepAlive;
    this.ws = null;
    this.buf = new Uint8Array(0);
    this.nextId = 1;
    this.open = false;
    this.onMessage = () => {};
    this.onClose = () => {};
    this.pingTimer = 0;
  }

  connect(timeoutMs = 8000) {
    return new Promise((resolve, reject) => {
      let settled = false;
      const finish = (err) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        if (err) {
          this.drop();
          reject(err);
        } else resolve(this);
      };
      const timer = setTimeout(() => finish(new Error("mqtt: timeout")), timeoutMs);
      let ws;
      try {
        ws = new WebSocket(this.url, ["mqtt"]);
      } catch (e) {
        return finish(e);
      }
      this.ws = ws;
      ws.binaryType = "arraybuffer";
      ws.onopen = () => ws.send(this.connectPacket());
      ws.onerror = () => finish(new Error("mqtt: greška"));
      ws.onclose = () => {
        finish(new Error("mqtt: zatvoreno"));
        this.closed();
      };
      ws.onmessage = (e) => {
        this.buf = concat(this.buf, new Uint8Array(e.data));
        let p;
        while ((p = readPacket(this.buf))) {
          this.buf = this.buf.slice(p.size);
          if (p.type === CONNACK) {
            if (p.body[1] === 0) {
              this.open = true;
              this.pingTimer = setInterval(() => this.raw(packet(PINGREQ, 0, new Uint8Array(0))), (this.keepAlive * 1000) / 2);
              finish(null);
            } else finish(new Error("mqtt: odbijeno " + p.body[1]));
          } else if (p.type === PUBLISH) this.received(p);
        }
      };
    });
  }

  connectPacket() {
    let flags = 2;
    if (this.username != null) flags |= 128;
    if (this.password != null) flags |= 64;
    const id = "krug" + Math.random().toString(36).slice(2, 12);
    const body = [...str("MQTT"), 4, flags, this.keepAlive >> 8, this.keepAlive & 255, ...str(id)];
    if (this.username != null) body.push(...str(this.username));
    if (this.password != null) body.push(...str(this.password));
    return packet(CONNECT, 0, Uint8Array.from(body));
  }

  received(p) {
    const len = (p.body[0] << 8) | p.body[1];
    const topic = dec.decode(p.body.subarray(2, 2 + len));
    const qos = (p.flags >> 1) & 3;
    const start = 2 + len + (qos ? 2 : 0);
    this.onMessage(topic, dec.decode(p.body.subarray(start)));
  }

  raw(bytes) {
    if (this.ws && this.ws.readyState === 1) this.ws.send(bytes);
  }

  subscribe(topic) {
    const id = this.nextId++ & 0xffff || 1;
    this.raw(packet(SUBSCRIBE, 2, Uint8Array.from([id >> 8, id & 255, ...str(topic), 0])));
  }

  publish(topic, text, retain = false) {
    const payload = enc.encode(text);
    const head = str(topic);
    const body = new Uint8Array(head.length + payload.length);
    body.set(head, 0);
    body.set(payload, head.length);
    this.raw(packet(PUBLISH, retain ? 1 : 0, body));
  }

  close() {
    this.raw(packet(DISCONNECT, 0, new Uint8Array(0)));
    this.drop();
  }

  drop() {
    const ws = this.ws;
    if (!ws) return;
    try {
      ws.close();
    } catch {}
    this.closed();
  }

  closed() {
    clearInterval(this.pingTimer);
    if (!this.ws) return;
    this.ws = null;
    const was = this.open;
    this.open = false;
    if (was) this.onClose();
  }
}
