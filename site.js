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
  ["/party", "Only the best part of each song, one flowing into the next"],
  ["/effect", "Change the sound: bass boost, earthquake, clear vocals, karaoke, nightcore, slowed + reverb, 8D, concert, old radio, late night"],
  ["/quiz, /leaderboard", "Start a music quiz, and see the all-time scores"],
  ["/playlist", "Save the queue, play it again, add or remove songs"],
  ["/history", "See what was played and play it again"],
  ["/wrapped", "Look back at what the server, or one person, listened to"],
  ["/autoplay", "Keep similar songs coming when the queue runs out"],
  ["/transitions", "How long songs fade into each other, or turn that off"],
  ["/queue, /remove, /shuffle, /clear", "See the queue and tidy it up"],
  ["/undo", "Bring back what was just removed, cleared, shuffled or stopped"],
  ["/pause, /skip, /back, /loop, /stop", "Playback, also on the panel's buttons"],
  ["/nowplaying", "Bring the panel to the bottom of the chat"],
  ["/dj", "Turn the DJ's short remarks on the panel on or off"],
  ["/testtone", "Play a beep to check the connection"]];
for (const [name, what] of COMMANDS) {
  const row = $("cmds").insertRow(), th = document.createElement("th");
  th.scope = "row"; th.textContent = name; row.append(th); row.insertCell().textContent = what;
}

// ---- the demo songs, and the effects, which are applied live in the browser
const FX = {
  normal: ["Normal", "The song as it was made.", 1],
  bass: ["Bass boost", "Deeper, punchier lows.", 1],
  nightcore: ["Nightcore", "Faster and higher.", 1.25],
  slowed: ["Slowed + reverb", "Slow, deep and dreamy.", .85],
  "8d": ["8D", "Circles around your head. Use headphones.", 1],
  radio: ["Old radio", "Thin and crackly, like the 1940s.", 1],
  concert: ["Concert", "Like standing in a big arena.", 1]};
const SONGS = [
  {title: "Dead Fresh", by: "Lil Baby", file: "DeadFresh", length: 30},
  {title: "Cover Me Up", by: "Morgan Wallen", file: "covermeup", length: 30},
  {title: "My Own Worst Enemy", by: "Lit", file: "myownworst", length: 30}];
let track = 0, ctx, bus, scope, room, dust, nodes = [], effect = "normal", playing = false, loading = false;
let clip = null, offset = 0, began = 0, turn = 0, quizTimer = 0;     // clip: the sound playing right now

function start() {
  ctx = new (window.AudioContext || window.webkitAudioContext)();
  bus = ctx.createGain(); scope = ctx.createAnalyser(); scope.fftSize = 512;
  const limit = ctx.createDynamicsCompressor(); limit.threshold.value = -5; limit.ratio.value = 12;
  const out = ctx.createGain(); out.gain.value = .9;
  scope.connect(limit).connect(out).connect(ctx.destination);
  room = ctx.createBuffer(2, ctx.sampleRate * 2.6, ctx.sampleRate);
  for (let c = 0; c < 2; c++) room.getChannelData(c).forEach((_, i, d) => d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 3);
  wire();
}
function filter(type, frequency, gain = 0, q = .8) {
  const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = frequency; f.gain.value = gain; f.Q.value = q; return f;
}
function volume(value) { const g = ctx.createGain(); g.gain.value = value; return g; }
function wire() {                                  // put the chosen effect between the instruments and the speakers
  bus.disconnect(); nodes.forEach(n => { n.disconnect(); n.stop?.(); }); nodes = []; dust = null;
  const chain = (...list) => { list.reduce((a, b) => a.connect(b), bus).connect(scope); nodes.push(...list); };
  const echo = wet => { const v = ctx.createConvolver(), g = volume(wet); v.buffer = room; bus.connect(v).connect(g).connect(scope); nodes.push(v, g); };
  if (effect === "bass") chain(volume(.5), filter("lowshelf", 130, 12));
  else if (effect === "radio") {
    chain(filter("highpass", 500), filter("lowpass", 2600), filter("peaking", 1400, 9));
    const crackle = ctx.createBufferSource(), b = ctx.createBuffer(1, ctx.sampleRate * 4, ctx.sampleRate), d = b.getChannelData(0);
    for (let n = 0; n < 70; n++) { const at = Math.floor(Math.random() * (d.length - 90)); for (let i = 0; i < 90; i++) d[at + i] = (Math.random() * 2 - 1) * (1 - i / 90) * .35; }
    crackle.buffer = b; crackle.loop = true; dust = volume(playing ? 1 : 0); crackle.connect(dust).connect(scope); crackle.start(); nodes.push(crackle, dust);
  }
  else if (effect === "8d") {
    const pan = ctx.createStereoPanner(), turn = ctx.createOscillator(), amount = ctx.createGain();
    turn.frequency.value = .2; amount.gain.value = .95; turn.connect(amount).connect(pan.pan); turn.start(); nodes.push(turn, amount); chain(pan);
  } else { bus.connect(scope); if (effect === "slowed") echo(.45); if (effect === "concert") echo(.8); }
}
const speed = () => FX[effect][2];
const position = () => Math.min(SONGS[track].length, clip ? offset + (ctx.currentTime - began) * speed() : offset);
function load(n) {                                 // fetched when first needed, then kept
  const song = SONGS[n];
  song.sound ??= fetch(`music/${song.file}.mp3`).then(r => { if (!r.ok) throw Error(r.status); return r.arrayBuffer(); }).then(b => ctx.decodeAudioData(b));
  song.sound.catch(() => { song.sound = null; });
  return song.sound;
}
function silence() {                               // take the sound off, remembering where it was
  offset = position(); turn++;
  if (clip) { clip.onended = null; clip.stop(); clip.disconnect(); clip = null; }
}
async function sound() {
  silence(); const mine = turn;
  loading = true; show();
  let buffer;
  try { buffer = await load(track); } catch { if (mine === turn) { loading = false; stop(); $("by").textContent = "This song didn't load. Check your connection and press play."; } return false; }
  if (mine !== turn) return false;
  loading = false;
  clip = ctx.createBufferSource(); clip.buffer = buffer; clip.playbackRate.value = speed(); clip.connect(bus);
  clip.onended = ended; began = ctx.currentTime; clip.start(0, offset); show();
  load((track + 1) % SONGS.length).catch(() => {});
  return true;
}
function ended() {
  if (quizOn) return endClip();
  silence(); offset = 0; if (loop !== 1) track = (track + 1) % SONGS.length;
  sound();
}
function play() {
  if (!ctx) start();
  ctx.resume(); if (playing) return Promise.resolve(true);
  playing = true; if (dust) dust.gain.value = 1;
  const ready = sound(); draw(); return ready;
}
function stop() { silence(); playing = loading = false; if (dust) dust.gain.value = 0; show(); }
function apply(key) {
  if (clip) { offset = position(); began = ctx.currentTime; }
  effect = key; if (clip) clip.playbackRate.value = speed();
  if (ctx) wire();
}
const EMOJI = {bass: "🔊", nightcore: "⚡", slowed: "🌙", "8d": "🎧", radio: "📻", concert: "🏟️"};
const clock = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
const length = n => SONGS[n].length;
const icon = (id, name) => { $(id).firstElementChild.src = `icons/${name}.png`; };

// ---- the panel, working like the one in Discord
let chosen = "normal", quizOn = false, loop = 0, idle = false;     // loop: 0 off, 1 this song, 2 the queue
function show() {
  const on = playing && !quizOn, coming = [1, 2].map(n => (track + n) % SONGS.length);
  $("state").textContent = idle ? "SONIX" : (on ? loading ? "LOADING" : "NOW PLAYING" : "PAUSED") + (chosen === "normal" ? "" : `  •  ${FX[chosen][0].toUpperCase()}`);
  $("title").textContent = idle ? "Nothing playing" : SONGS[track].title;
  $("by").textContent = idle ? "Press + to put a song on." : SONGS[track].by;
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
function go(n) { silence(); track = (n + SONGS.length) % SONGS.length; offset = 0; if (playing) sound(); else { show(); draw(); } }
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
$("stop").onclick = () => { if (quizOn) leaveQuiz(); if (playing) stop(); idle = true; track = offset = 0; show(); };
$("back").onclick = () => { if (quizOn) leaveQuiz(); go(position() > 5 ? track : track - 1); };
$("skip").onclick = () => { if (quizOn) leaveQuiz(); go(track + 1); };
$("loop").onclick = () => { loop = (loop + 1) % 3; show(); };
$("effects").onclick = effects;
$("add").onclick = () => { if (idle) return resume(); open("Add to the queue", node("p", "In Discord this asks for a song name or a link from YouTube, Spotify, Apple Music or SoundCloud.")); };
$("queue").onclick = () => open("Queue", node("p", "Shows every song that's coming up. You can shuffle them or take songs out here."));
$("mood").onclick = () => open("Pick a mood", node("p", "Choose from 24 moods, like country, lofi or road trip, and Sonix keeps that kind of music going."));
$("more").onclick = () => open("More", node("p", "Playlists, history, the music quiz, Wrapped, autoplay, party mode, smooth transitions and the DJ's remarks. It also explains what each button does."));
const pen = $("scope").getContext("2d");
function draw() {
  const wave = new Uint8Array(64), W = 170;
  if (scope) scope.getByteFrequencyData(wave);
  pen.clearRect(0, 0, W, W); pen.fillStyle = "#11141c";
  for (let i = 0; i < 9; i++) {
    const h = playing && !quizOn ? 10 + wave[2 + i * 3] / 255 * 118 : [26,54,92,64,118,78,46,70,30][(i + track * 4) % 9];
    pen.beginPath(); pen.roundRect(17 + i * 15.500, (W - h) / 2, 9, h, 5); pen.fill();
  }
  if (!quizOn) { const at = position(); $("now").textContent = clock(at); $("fill").style.width = Math.max(2, at / length(track) * 100) + "%"; }
  if (playing) requestAnimationFrame(draw);
}
effects(); draw();

// ---- quiz demo
let secret = "", asked = 0, held = [0, 0];
function endClip() { clearTimeout(quizTimer); stop(); quizOn = false; [track, offset] = held; apply(chosen); show(); draw(); }
function leaveQuiz() { clearTimeout(quizTimer); stop(); quizOn = false; [track, offset] = held; apply(chosen); show(); draw(); $("answers").replaceChildren(); $("quizhint").textContent = "Press start to hear a clip, then pick."; }
$("clip").onclick = async () => {
  if (quizOn) leaveQuiz(); else if (playing) stop();
  held = [track, offset];
  const pool = Object.keys(FX).filter(k => k !== "normal" && k !== secret).sort(() => Math.random() - .5).slice(0, 4);
  secret = pool[Math.floor(Math.random() * 4)]; quizOn = true;
  apply(secret); track = Math.floor(Math.random() * SONGS.length); offset = SONGS[track].length * (.25 + Math.random() * .3);
  $("answers").replaceChildren(); $("quizhint").textContent = "Loading a clip…";
  if (!await play()) return;
  asked = performance.now(); quizTimer = setTimeout(endClip, 12000);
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
