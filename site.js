"use strict";
const $ = id => document.getElementById(id);

// ---- invite link: info.js is written by the bot each time it starts
const bot = window.SONIX || {};
const ready = /^\d{15,22}$/.test(bot.id || "");
document.querySelectorAll("[data-invite]").forEach(a => {
  if (ready) {
    a.href = `https://discord.com/oauth2/authorize?client_id=${bot.id}&scope=bot%20applications.commands&permissions=3165184`;
    a.target = "_blank"; a.rel = "noopener";
  } else {
    a.setAttribute("aria-disabled", "true"); a.removeAttribute("href");
    a.textContent = "The invite link isn't ready yet";
    $("addtext").textContent = "It appears here once the bot has been started for the first time.";
  }
});
if (ready) document.querySelectorAll(".pitch .invite").forEach(a => {
  const real = document.querySelector("[data-invite]");
  a.href = real.href; a.target = "_blank"; a.rel = "noopener";
});

// ---- lists
const MOODS = ["Country","Hip hop","Pop","Rock","R&B","EDM","Metal","Pop punk","Indie","Latin","K-pop","Jazz","Lofi","Chill","Happy","Sad","Party","Gym","Gaming","Road trip","Love","Throwback","80s","90s"];
MOODS.forEach((m, n) => { const s = document.createElement("span"); s.textContent = m; $("wall").append(s, n < MOODS.length - 1 ? ", " : ""); });
const COMMANDS = [
  ["/play", "Play a song by name, or paste a link to a song, album or playlist"],
  ["/mood", "Non-stop music for a genre or feeling"],
  ["/effect", "Change the sound: bass boost, earthquake, clear vocals, karaoke, nightcore, slowed + reverb, 8D, concert, old radio, late night"],
  ["/quiz, /leaderboard", "Start a music quiz, and see the all-time scores"],
  ["/playlist", "Save the queue, play it again, add or remove songs"],
  ["/history", "See what was played and play it again"],
  ["/wrapped", "Look back at what the server, or one person, listened to"],
  ["/autoplay", "Keep similar songs coming when the queue runs out"],
  ["/queue, /remove, /shuffle, /clear", "See the queue and tidy it up"],
  ["/pause, /skip, /back, /loop, /stop", "Playback, also on the panel's buttons"],
  ["/nowplaying", "Bring the panel to the bottom of the chat"],
  ["/dj", "Turn the DJ's short remarks on the panel on or off"],
  ["/testtone", "Play a beep to check the connection"]];
for (const [name, what] of COMMANDS) {
  const row = $("cmds").insertRow(), th = document.createElement("th");
  th.scope = "row"; th.textContent = name; row.append(th); row.insertCell().textContent = what;
}

// ---- the demo song: made of notes here in the browser, so there is no recording to load
const FX = {
  normal: ["Normal", "The song as it was made.", 1],
  bass: ["Bass boost", "Deeper, punchier lows.", 1],
  nightcore: ["Nightcore", "Faster and higher.", 1.25],
  slowed: ["Slowed + reverb", "Slow, deep and dreamy.", .85],
  "8d": ["8D", "Circles around your head. Use headphones.", 1],
  radio: ["Old radio", "Thin and crackly, like the 1940s.", 1],
  concert: ["Concert", "Like standing in a big arena.", 1]};
const STEPS = 128;                                 // steps in a song; each song has its own tempo
const SONGS = [
  {title: "Porch Light", pace: .25, chords: [[57,60,64,67],[53,57,60,64],[48,55,60,64],[55,59,62,66]],
   tune: [76,0,72,0,74,72,0,69, 0,72,0,74,72,0,67,0, 76,0,79,0,76,74,0,72, 0,71,0,74,0,71,67,0]},
  {title: "Last Bus Home", pace: .29, chords: [[50,57,60,65],[46,53,57,62],[53,57,60,64],[48,52,55,62]],
   tune: [69,0,0,72,0,74,0,0, 77,0,74,0,72,0,0,0, 69,0,72,0,76,0,74,72, 0,0,67,0,69,0,0,0]},
  {title: "Arcade Rain", pace: .21, chords: [[52,59,62,67],[48,55,59,64],[55,59,62,66],[50,57,62,66]],
   tune: [79,76,0,79,0,81,79,0, 76,0,74,76,0,71,0,0, 79,78,0,74,0,78,79,0, 81,0,78,0,74,76,0,0]}];
let track = 0, ctx, bus, scope, noise, room, nodes = [], effect = "normal", playing = false, step = 0, due = 0, timer = 0, stopAt = 0, onStop = null;
const hz = note => 440 * 2 ** ((note - 69) / 12) * FX[effect][2];

function start() {
  ctx = new (window.AudioContext || window.webkitAudioContext)();
  bus = ctx.createGain(); scope = ctx.createAnalyser(); scope.fftSize = 512;
  const limit = ctx.createDynamicsCompressor(); limit.threshold.value = -10; limit.ratio.value = 12;
  const out = ctx.createGain(); out.gain.value = .55;
  scope.connect(limit).connect(out).connect(ctx.destination);
  noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  noise.getChannelData(0).forEach((_, i, d) => d[i] = Math.random() * 2 - 1);
  room = ctx.createBuffer(2, ctx.sampleRate * 2.6, ctx.sampleRate);
  for (let c = 0; c < 2; c++) room.getChannelData(c).forEach((_, i, d) => d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 3);
  wire();
}
function filter(type, frequency, gain = 0, q = .8) {
  const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = frequency; f.gain.value = gain; f.Q.value = q; return f;
}
function wire() {                                  // put the chosen effect between the instruments and the speakers
  bus.disconnect(); nodes.forEach(n => { n.disconnect(); n.stop?.(); }); nodes = [];
  const chain = (...list) => { list.reduce((a, b) => a.connect(b), bus).connect(scope); nodes.push(...list); };
  const echo = wet => { const v = ctx.createConvolver(), g = ctx.createGain(); v.buffer = room; g.gain.value = wet; bus.connect(v).connect(g).connect(scope); nodes.push(v, g); };
  if (effect === "bass") chain(filter("lowshelf", 130, 13), filter("highshelf", 5000, -3));
  else if (effect === "radio") chain(filter("highpass", 500), filter("lowpass", 2600), filter("peaking", 1400, 9));
  else if (effect === "8d") {
    const pan = ctx.createStereoPanner(), turn = ctx.createOscillator(), amount = ctx.createGain();
    turn.frequency.value = .2; amount.gain.value = .95; turn.connect(amount).connect(pan.pan); turn.start(); nodes.push(turn, amount); chain(pan);
  } else { bus.connect(scope); if (effect === "slowed") echo(.4); if (effect === "concert") echo(.75); }
}
function tone(note, t, length, type, volume, cutoff) {
  const o = ctx.createOscillator(), g = ctx.createGain(), f = filter("lowpass", cutoff);
  o.type = type; o.frequency.value = hz(note);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(volume, t + .012); g.gain.exponentialRampToValueAtTime(.001, t + length);
  o.connect(f).connect(g).connect(bus); o.start(t); o.stop(t + length + .02);
}
function hit(t, length, volume, type, frequency) {
  const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = noise;
  g.gain.setValueAtTime(volume, t); g.gain.exponentialRampToValueAtTime(.001, t + length);
  s.connect(filter(type, frequency)).connect(g).connect(bus); s.start(t, Math.random() * .5, length + .02);
}
function kick(t) {
  const o = ctx.createOscillator(), g = ctx.createGain(), r = FX[effect][2];
  o.frequency.setValueAtTime(150 * r, t); o.frequency.exponentialRampToValueAtTime(46 * r, t + .11);
  g.gain.setValueAtTime(.75, t); g.gain.exponentialRampToValueAtTime(.001, t + .28); o.connect(g).connect(bus); o.start(t); o.stop(t + .3);
}
function schedule() {
  const long = 1 / FX[effect][2];
  while (due < ctx.currentTime + .15) {
    const n = step % STEPS, beat = n % 8, chord = SONGS[track].chords[Math.floor(n / 8) % 4];
    if (beat === 0) chord.forEach((c, i) => tone(c, due + i * .015, 1.9 * long, "sawtooth", .055, 900));
    if (beat === 0 || beat === 3 || beat === 6) tone(chord[0] - 24, due, .42 * long, "triangle", .42, 600);
    if (beat === 0 || beat === 5) kick(due);
    if (beat === 2 || beat === 6) hit(due, .16, .26, "bandpass", 1900);
    hit(due, .04, beat % 2 ? .1 : .05, "highpass", 8000);
    const lead = SONGS[track].tune[n % 32]; if (lead) tone(lead, due, .5 * long, "square", .06, 2400);
    if (effect === "radio" && Math.random() < .5) hit(due + Math.random() * .2, .012, .5, "bandpass", 1500);
    due += SONGS[track].pace * long; step++;
    if (step === STEPS) { step = 0; if (!quizOn && loop !== 1) { track = (track + 1) % SONGS.length; show(); } }
  }
  if (stopAt && ctx.currentTime > stopAt) { const done = onStop; stop(); done?.(); }
}
function play() {
  if (!ctx) start();
  ctx.resume(); if (playing) return;
  playing = true; due = ctx.currentTime + .06; timer = setInterval(schedule, 40); schedule(); show(); draw();
}
function stop() { playing = false; stopAt = 0; onStop = null; clearInterval(timer); ctx?.suspend(); show(); }
function apply(key) { effect = key; if (ctx) wire(); }
const EMOJI = {bass: "🔊", nightcore: "⚡", slowed: "🌙", "8d": "🎧", radio: "📻", concert: "🏟️"};
const clock = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
const length = n => SONGS[n].pace * STEPS;
const icon = (id, name) => { $(id).firstElementChild.src = `icons/${name}.png`; };

// ---- the panel, working like the one in Discord
let chosen = "normal", quizOn = false, loop = 0, idle = false;     // loop: 0 off, 1 this song, 2 the queue
function show() {
  const on = playing && !quizOn, coming = [1, 2].map(n => (track + n) % SONGS.length);
  $("state").textContent = idle ? "SONIX" : (on ? "NOW PLAYING" : "PAUSED") + (chosen === "normal" ? "" : `  •  ${FX[chosen][0].toUpperCase()}`);
  $("title").textContent = idle ? "Nothing playing" : SONGS[track].title;
  $("by").textContent = idle ? "Press + to put a song on." : "The Sonix demo band";
  $("added").hidden = $("bar").hidden = $("next").hidden = idle;
  $("scope").style.display = idle ? "none" : ""; $("bar").style.display = idle ? "none" : "";
  $("end").textContent = clock(length(track));
  $("nexthead").textContent = "UP NEXT  •  2 SONGS";
  $("nextlist").replaceChildren(...coming.map((n, i) => {
    const li = document.createElement("li"), at = document.createElement("code"), name = document.createElement("b"), long = document.createElement("code");
    at.textContent = i + 1; name.textContent = SONGS[n].title; long.textContent = clock(length(n)); li.append(at, name, long); return li;
  }));
  icon("play", on ? "pause_on" : "play_on"); label("play", on ? "Pause" : "Play");
  icon("loop", ["loop", "loop1_on", "loop_on"][loop]); $("loop").classList.toggle("blue", loop > 0); label("loop", ["Loop: off", "Loop: this song", "Loop: queue"][loop]);
  $("effects").classList.toggle("blue", chosen !== "normal");
  $("effects").replaceChildren(chosen === "normal" ? Object.assign(new Image(20, 20), {src: "icons/fx.png", alt: ""}) : node("span", EMOJI[chosen]));
  for (const id of ["back", "play", "skip"]) $(id).disabled = idle;
}
function label(id, text) { $(id).setAttribute("aria-label", text); $(id).title = text; }
function pick(key) {
  chosen = key; document.body.dataset.fx = key; if (!quizOn) apply(key);
  for (const b of document.querySelectorAll(".fx button")) b.setAttribute("aria-pressed", b.dataset.key === key);
  if ($("fxabout")) $("fxabout").textContent = FX[key][1];
  show();
}
function go(n) { track = (n + SONGS.length) % SONGS.length; step = 0; if (ctx) due = ctx.currentTime + .05; show(); if (playing) return; draw(); }
function resume() { if (quizOn) leaveQuiz(); idle = false; apply(chosen); play(); show(); }

// the private window that some buttons open
const node = (tag, text, name) => { const n = document.createElement(tag); if (text) n.textContent = text; if (name) n.className = name; return n; };
function open(head, ...parts) { $("window").replaceChildren(node("p", head, "head"), ...parts); }
function effects() {
  const grid = node("div", "", "fx"); grid.setAttribute("role", "group"); grid.setAttribute("aria-label", "Sound effects");
  for (const key in FX) {
    const b = node("button", FX[key][0]); b.type = "button"; b.dataset.key = key;
    b.onclick = () => { pick(key); if (!playing || quizOn) resume(); }; grid.append(b);
  }
  const about = node("p", "", "small"); about.id = "fxabout";
  open("Pick an effect", grid, about); pick(chosen);
}
$("play").onclick = () => { if (playing && !quizOn) stop(); else resume(); };
$("stop").onclick = () => { if (quizOn) leaveQuiz(); if (playing) stop(); idle = true; track = step = 0; show(); };
$("back").onclick = () => { if (quizOn) leaveQuiz(); go(step * SONGS[track].pace > 5 ? track : track - 1); };
$("skip").onclick = () => { if (quizOn) leaveQuiz(); go(track + 1); };
$("loop").onclick = () => { loop = (loop + 1) % 3; show(); };
$("effects").onclick = effects;
$("add").onclick = () => { if (idle) return resume(); open("Add to the queue", node("p", "In Discord this asks for a song name or a link from YouTube, Spotify, Apple Music or SoundCloud.")); };
$("queue").onclick = () => open("Queue", node("p", "Shows every song that's coming up. You can shuffle them or take songs out here."));
$("mood").onclick = () => open("Pick a mood", node("p", "Choose from 24 moods, like country, lofi or road trip, and Sonix keeps that kind of music going."));
$("more").onclick = () => open("More", node("p", "Playlists, history, the music quiz, Wrapped, autoplay and the DJ's remarks. It also explains what each button does."));
const pen = $("scope").getContext("2d");
function draw() {
  const wave = new Uint8Array(64), W = 170;
  if (scope) scope.getByteFrequencyData(wave);
  pen.clearRect(0, 0, W, W); pen.fillStyle = "#11141c";
  for (let i = 0; i < 9; i++) {
    const h = playing && !quizOn ? 10 + wave[2 + i * 3] / 255 * 118 : [26,54,92,64,118,78,46,70,30][(i + track * 4) % 9];
    pen.beginPath(); pen.roundRect(17 + i * 15.500, (W - h) / 2, 9, h, 5); pen.fill();
  }
  if (!quizOn) { const at = step * SONGS[track].pace; $("now").textContent = clock(at); $("fill").style.width = Math.max(2, at / length(track) * 100) + "%"; }
  if (playing) requestAnimationFrame(draw);
}
effects(); draw();

// ---- quiz demo
let secret = "", asked = 0, held = [0, 0];
function leaveQuiz() { stop(); quizOn = false; [track, step] = held; apply(chosen); show(); draw(); $("answers").replaceChildren(); $("quizhint").textContent = "Press start to hear a clip, then pick."; }
$("clip").onclick = () => {
  if (quizOn) leaveQuiz(); else if (playing) stop();
  held = [track, step];
  const pool = Object.keys(FX).filter(k => k !== "normal" && k !== secret).sort(() => Math.random() - .5).slice(0, 4);
  secret = pool[Math.floor(Math.random() * 4)]; quizOn = true;
  apply(secret); step = 0; play(); asked = performance.now();
  stopAt = ctx.currentTime + 12; onStop = () => { quizOn = false; [track, step] = held; apply(chosen); show(); draw(); };
  $("quizhint").textContent = "Listen closely. Faster is worth more.";
  $("answers").replaceChildren(...pool.map((key, i) => {
    const b = document.createElement("button"); b.type = "button"; b.textContent = `${"ABCD"[i]}\u2003${FX[key][0]}`; b.onclick = () => answer(key, b); b.dataset.key = key; return b;
  }));
};
function answer(key, button) {
  const points = 50 + Math.round(50 * Math.max(0, 1 - (performance.now() - asked) / 20000));
  for (const b of $("answers").children) { b.disabled = true; if (b.dataset.key === secret) b.classList.add("right"); }
  if (key !== secret) button.classList.add("wrong");
  $("quizhint").textContent = key === secret ? `Right, for ${points} points.` : `Not this time. That was ${FX[secret][0]}.`;
}
