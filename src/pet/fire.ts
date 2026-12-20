const SPARKS = ["🔥", "⚡", "💢", "✦"];
const COLORS = ["#ff3b1f", "#ff7a00", "#ffd43b", "#ff2a6d"];

/** Fiery aura + bursting flame/spark particles around the character during fast typing. */
export class FireFx {
  private layer: HTMLDivElement;
  private aura: HTMLDivElement;
  private timer: ReturnType<typeof setInterval> | undefined;
  private cx = 0;
  private top = 0;
  private w = 0;
  private h = 0;

  constructor() {
    const style = document.createElement("style");
    style.textContent = `@keyframes ww-fire{0%{opacity:0;transform:translate(0,0) scale(.6) rotate(-12deg)}
      18%{opacity:1}100%{opacity:0;transform:translate(var(--dx),var(--dy)) scale(1.25) rotate(18deg)}}
      @keyframes ww-aura{0%,100%{opacity:.55;transform:scale(.95)}50%{opacity:.9;transform:scale(1.08)}}`;
    document.head.appendChild(style);
    this.layer = document.createElement("div");
    Object.assign(this.layer.style, {
      position: "fixed", left: "0", top: "0", pointerEvents: "none", display: "none", zIndex: "2147482999",
    } as CSSStyleDeclaration);
    this.aura = document.createElement("div");
    Object.assign(this.aura.style, {
      position: "fixed", borderRadius: "50%", pointerEvents: "none",
      background: "radial-gradient(circle, rgba(255,90,20,0.55) 0%, rgba(255,40,10,0.28) 45%, rgba(255,40,0,0) 72%)",
      animation: "ww-aura 0.35s ease-in-out infinite",
    } as CSSStyleDeclaration);
    this.layer.appendChild(this.aura);
    document.body.appendChild(this.layer);
  }

  get active() { return this.timer !== undefined; }

  start() {
    if (this.timer !== undefined) return;
    this.layer.style.display = "block";
    this.spawn();
    this.timer = setInterval(() => this.spawn(), 130);
  }

  stop() {
    if (this.timer === undefined) return;
    clearInterval(this.timer);
    this.timer = undefined;
    this.layer.style.display = "none";
    this.layer.replaceChildren(this.aura);
  }

  position(cx: number, top: number, w: number, h: number) {
    this.cx = cx; this.top = top; this.w = w; this.h = h;
    const aw = Math.round(w * 1.45), ah = Math.round(h * 1.35);
    this.aura.style.width = `${aw}px`;
    this.aura.style.height = `${ah}px`;
    this.aura.style.left = `${Math.round(cx - aw / 2)}px`;
    this.aura.style.top = `${Math.round(top + h * 0.5 - ah / 2)}px`;
  }

  private spawn() {
    const p = document.createElement("div");
    const side = Math.random() < 0.5 ? -1 : 1;
    const size = Math.round(Math.min(24, Math.max(12, this.w * 0.24)));
    p.textContent = SPARKS[Math.floor(Math.random() * SPARKS.length)];
    Object.assign(p.style, {
      position: "fixed",
      left: `${this.cx + side * (this.w * (0.28 + Math.random() * 0.32)) - size / 2}px`,
      top: `${this.top + this.h * (0.2 + Math.random() * 0.55)}px`,
      font: `700 ${size}px ui-rounded,-apple-system,sans-serif`,
      color: COLORS[Math.floor(Math.random() * COLORS.length)],
      textShadow: "0 0 6px rgba(255,60,0,.85)",
      opacity: "0",
      animation: "ww-fire 0.65s ease-out forwards",
    } as CSSStyleDeclaration);
    p.style.setProperty("--dx", `${side * (10 + Math.random() * 22)}px`);
    p.style.setProperty("--dy", `${-(24 + Math.random() * 34)}px`);
    this.layer.appendChild(p);
    setTimeout(() => p.remove(), 700);
  }
}
