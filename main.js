"use strict";
document.documentElement.classList.add("js");
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const calm = matchMedia("(prefers-reduced-motion: reduce)");

/* ---- navigation ---- */
const menu = $(".menu"), nav = $("#nav");
const setMenu = open => { nav.classList.toggle("open", open); menu.setAttribute("aria-expanded", open); };
menu.addEventListener("click", () => setMenu(!nav.classList.contains("open")));
nav.addEventListener("click", e => { if (e.target.closest("a")) setMenu(false); });
addEventListener("keydown", e => {
  if (e.key === "Escape" && nav.classList.contains("open")) { setMenu(false); menu.focus(); }
});
const spy = new IntersectionObserver(entries => entries.forEach(e => {
  const a = $(`nav a[href="#${e.target.id}"]`);
  if (!a) return;
  if (e.isIntersecting) a.setAttribute("aria-current", "true"); else a.removeAttribute("aria-current");
}), { rootMargin: "-45% 0px -50% 0px" });
$$("main section").forEach(s => spy.observe(s));

/* ---- lab replay: median outages measured in the SH!VA project ---- */
const OUTAGE = { link: 20, silent: 3502.8 };
const lab = $(".lab"), route = $("#route"), acts = $$("[data-act]");
let timer = 0;
function show(state, message) {
  lab.dataset.state = state;
  route.textContent = message;
  acts.forEach(b => { b.disabled = (b.dataset.act === "restore") === (state === "up"); });
}
function fail(mode, done) {
  clearTimeout(timer);
  show("cut", mode === "silent" ? "packets lost, waiting for the Dead timer" : "link down");
  timer = setTimeout(() => {
    show("alt", `via 10.1.0.1, eth1  cost 30  (outage ${OUTAGE[mode]} ms)`);
    if (done) done();
  }, OUTAGE[mode]);
}
function restore() { clearTimeout(timer); show("up", "via 10.1.0.10, eth2  cost 20"); }
acts.forEach(b => b.addEventListener("click", () => b.dataset.act === "restore" ? restore() : fail(b.dataset.act)));

/* ---- terminal: fixed commands only, output is always plain text ---- */
const out = $("#out"), cmd = $("#cmd"), past = [];
let at = 0;
function print(text, cls) {
  const d = document.createElement("div");
  if (cls) d.className = cls;
  d.textContent = text;
  out.append(d);
  out.scrollTop = out.scrollHeight;
}
const failCmd = mode => () => {
  if (lab.dataset.state !== "up") return "The link is already down. Run: restore";
  fail(mode, () => print(`Rerouted through R1. Median measured outage: ${OUTAGE[mode]} ms.`));
  return mode === "silent" ? "R2-R3 now drops every packet, but the interface stays up..." : "R2-R3 unplugged.";
};
const COMMANDS = {
  help: () => "about         who I am\nskills        what I have used\nprojects      what I have built\nteam          ZeroTrace\ncontact       where to find me\nfail link     unplug the R2-R3 link\nfail silent   drop packets, keep the link up\nrestore       repair the link\nclear         clear the screen",
  about: () => "Ahmad Hamad (SH!VA)\nFourth-year Network and Information Security student\nAn-Najah National University, Palestine",
  whoami: () => "visitor",
  skills: () => "Used in projects: Python, Bash, TypeScript, JavaScript, C#, React, FastAPI,\nLinux, Docker, OSPF, FRRouting, netlab, containerlab, tcpdump\nStudying: PHP, Wireshark, Kali Linux, Packet Tracer, VirtualBox",
  projects: () => "SH!VA        network automation and resilience testing\nSilentLink   error protection for pulse interval wireless",
  team: () => "ZeroTrace: a cybersecurity team of four, founded by SH!VA.",
  contact: () => "https://github.com/ahmadhamad-sec",
  "fail link": failCmd("link"),
  "fail silent": failCmd("silent"),
  restore: () => { restore(); return "R2-R3 is back. Traffic uses the direct path."; },
  clear: () => { out.textContent = ""; return ""; }
};
function run(raw) {
  const c = raw.trim().toLowerCase().replace(/\s+/g, " ");
  print(`visitor@shiva:~$ ${raw.trim()}`, "in");
  if (!c) return;
  past.push(raw.trim()); at = past.length;
  if (!Object.hasOwn(COMMANDS, c)) return print(`Command not found: ${raw.trim()}. Type help to see what works.`, "er");
  const r = COMMANDS[c]();
  if (r) print(r);
}
$("#cli").addEventListener("submit", e => { e.preventDefault(); run(cmd.value); cmd.value = ""; });
cmd.addEventListener("keydown", e => {
  if (e.key !== "ArrowUp" && e.key !== "ArrowDown") return;
  e.preventDefault();
  at = Math.max(0, Math.min(past.length, at + (e.key === "ArrowUp" ? -1 : 1)));
  cmd.value = past[at] || "";
});
$$(".quick button").forEach(b => b.addEventListener("click", () => run(b.textContent)));
print("Type help to see the commands. Up and down arrows recall earlier ones.");

/* ---- background network: slow, faint, stops when hidden or unwanted ---- */
const cv = $("#net"), g = cv.getContext("2d");
let W = 0, H = 0, pts = [], raf = 0, last = 0;
function size() {
  const r = Math.min(devicePixelRatio || 1, 2), w = innerWidth, h = innerHeight;
  const rebuild = w !== W;
  W = w; H = h; cv.width = W * r; cv.height = H * r; g.setTransform(r, 0, 0, r, 0, 0);
  if (rebuild) pts = Array.from({ length: Math.min(38, Math.round(W / 34)) }, () => ({
    x: Math.random() * W, y: Math.random() * H, u: (Math.random() - .5) * 9, v: (Math.random() - .5) * 9 }));
  draw(0);
}
function draw(dt) {
  g.clearRect(0, 0, W, H);
  for (const p of pts) {
    p.x = (p.x + p.u * dt + W) % W; p.y = (p.y + p.v * dt + H) % H;
    g.fillStyle = "rgba(0,255,136,.2)"; g.fillRect(p.x - 1.5, p.y - 1.5, 3, 3);
  }
  for (let i = 0; i < pts.length; i++) for (let j = i + 1; j < pts.length; j++) {
    const d = Math.hypot(pts[i].x - pts[j].x, pts[i].y - pts[j].y);
    if (d < 170) {
      g.strokeStyle = `rgba(0,255,136,${.07 * (1 - d / 170)})`;
      g.beginPath(); g.moveTo(pts[i].x, pts[i].y); g.lineTo(pts[j].x, pts[j].y); g.stroke();
    }
  }
}
function loop(t) {
  if (t - last > 32) { draw(Math.min((t - last) / 1000, .1)); last = t; }
  raf = requestAnimationFrame(loop);
}
function motion() {
  cancelAnimationFrame(raf);
  if (!calm.matches && !document.hidden) raf = requestAnimationFrame(loop);
}
addEventListener("resize", size);
document.addEventListener("visibilitychange", motion);
calm.addEventListener("change", motion);
size(); motion();
