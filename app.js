'use strict';
const $ = id => document.getElementById(id);
const TOPICS = {
  world: { science: 'Science', space: 'Space', nature: 'Nature', history: 'History & culture', technology: 'Technology', coding: 'Coding & AI' },
  mind: { psychology: 'Psychology', thinking: 'Critical thinking', philosophy: 'Philosophy', maths: 'Maths & puzzles', languages: 'Languages' },
  create: { drawing: 'Drawing', photography: 'Photography', design: 'Design', making: 'Making', writing: 'Writing', music: 'Music' },
  life: { cooking: 'Cooking', money: 'Money', health: 'Health', everyday: 'Everyday skills' },
};
const GROUPS = Object.keys(TOPICS);
const TITLES = Object.assign({}, ...Object.values(TOPICS));
const GROUP_OF = Object.fromEntries(GROUPS.flatMap(g => Object.keys(TOPICS[g]).map(t => [t, g])));
const capital = name => name[0].toUpperCase() + name.slice(1);
const svg = d => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
const ICON = {
  feed: svg('<path d="M3 5h18v14H3zM10 9l5 3-5 3z"/>'),
  explore: svg('<circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5 21 21M10.5 7.5l.9 2.1 2.1.9-2.1.9-.9 2.1-.9-2.1-2.1-.9 2.1-.9z"/>'),
  saved: svg('<path d="M6 3h12v18l-6-4.5L6 21z"/>'),
  settings: svg('<path d="M4 7h9M19 7h1M4 17h1M11 17h9"/><circle cx="16" cy="7" r="2.5"/><circle cx="8" cy="17" r="2.5"/>'),
  quiet: svg('<path d="M4 9v6h4l5 4V5L8 9zM17 9l5 6M22 9l-5 6"/>'),
  loud: svg('<path d="M4 9v6h4l5 4V5L8 9zM16.5 8.5a5 5 0 0 1 0 7M19.5 6a9 9 0 0 1 0 12"/>'),
  share: svg('<path d="M12 15V3M8 7l4-4 4 4M7 11H5v10h14V11h-2"/>'),
  more: svg('<path d="M5 12h.01M12 12h.01M19 12h.01" stroke-width="3"/>'),
  back: svg('<path d="m15 4-8 8 8 8"/>'),
  play: svg('<path d="M8 5v14l11-7z"/>'),
};
function el(tag, props = {}, ...children) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
}

// ---------- What is remembered on this phone ----------
const KEY = 'fikragram';
const store = {
  off: [], liked: [], hidden: [], watched: [], blocked: [], seen: [], saved: [],
  taste: { creators: {}, topics: {}, words: {} },
  autoplay: true, sound: true, faster: false, times: { fresh: [], ready: [] }, captions: false, hideWatched: true, strictness: 'balanced',
};
try {
  Object.assign(store, JSON.parse(localStorage.getItem(KEY)) || {});
  // The first test page kept only the topics, under another name.
  const old = localStorage.getItem('topicsOff');
  if (old && !localStorage.getItem(KEY)) store.off = JSON.parse(old);
} catch {}
let saveTimer = 0;
function saveNow() {
  clearTimeout(saveTimer);
  store.watched = store.watched.slice(-4000);
  try { localStorage.setItem(KEY, JSON.stringify(store)); } catch { note('could not save'); }
}
function persist() { clearTimeout(saveTimer); saveTimer = setTimeout(saveNow, 300); }
addEventListener('pagehide', saveNow);
navigator.storage?.persist?.().catch(() => {});

const isOn = topic => !store.off.includes(topic);
const onIn = group => Object.keys(TOPICS[group]).filter(isOn).length;
const isSaved = v => store.saved.some(s => s.id === v.id);
const unplayable = new Set();
const isRemoved = v => store.hidden.includes(v.id) || unplayable.has(v.id) || store.blocked.includes(v.channel);
function toggle(list, value) {
  const at = list.indexOf(value);
  if (at < 0) list.push(value); else list.splice(at, 1);
  return at < 0;
}
function setTopic(topic, on) {
  if (on === isOn(topic)) return;
  toggle(store.off, topic);
  if (!GROUPS.some(onIn)) toggle(store.off, topic); // At least one topic stays on.
  persist();
}

// A short record of what the iPhone allowed. It stays on the phone unless it is copied.
const opened = Date.now(), log = [];
function note(text) {
  log.push(`${((Date.now() - opened) / 1000).toFixed(1)}s ${text}`);
  if (log.length > 300) log.shift();
}
const pinned = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
note(`opened pinned=${pinned} ios=${(navigator.userAgent.match(/OS (\d+_\d+)/) || [])[1] || '?'} safari=${(navigator.userAgent.match(/Version\/([\d.]+)/) || [])[1] || '?'}`);

// ---------- Choosing what comes next (same rules as the iPhone app) ----------
const MINIMUM = { relaxed: 35, balanced: 50, strict: 65 };
const COMMON = new Set('this that with from your have what when shorts short video youtube about they will into'.split(' '));
const keywords = v => new Set((v.title.toLowerCase().match(/[\p{L}\p{N}]+/gu) || []).filter(w => w.length >= 4 && !COMMON.has(w)));
function learn(video, amount) {
  const add = (table, key) => {
    const value = Math.max(-5, Math.min(5, (table[key] || 0) + amount));
    if (value) table[key] = value; else delete table[key];
  };
  add(store.taste.creators, video.channel);
  add(store.taste.topics, video.topic);
  for (const word of keywords(video)) add(store.taste.words, word);
  const all = Object.entries(store.taste.words);
  if (all.length > 600) store.taste.words = Object.fromEntries(all.sort((a, b) => Math.abs(b[1]) - Math.abs(a[1])).slice(0, 400));
}
function affinity(video) {
  const { creators, topics, words } = store.taste;
  let points = 0;
  for (const word of keywords(video)) points += Object.hasOwn(words, word) ? words[word] * 3 : 0;
  return Math.max(-40, Math.min(40, (creators[video.channel] || 0) * 12 + (topics[video.topic] || 0) * 2 + Math.max(-18, Math.min(18, points))));
}
function freshness(video) {
  const days = (Date.now() - Date.parse(video.date)) / 864e5;
  return days < 7 ? 8 : days < 30 ? 4 : 0;
}
// Best first, while avoiding runs of the same topic or creator. Variety gives every refresh a different mix.
function order(videos, variety = 14) {
  const ranked = videos.map(video => ({ video, points: video.score + affinity(video) + freshness(video) + Math.random() * variety }))
    .sort((a, b) => b.points - a.points);
  const pool = [], rest = [], taken = {}, used = {}, result = [];
  for (const item of ranked) {
    taken[item.video.topic] = (taken[item.video.topic] || 0) + 1;
    if (taken[item.video.topic] <= 25) pool.push(item); else rest.push(item.video);
  }
  while (pool.length) {
    const creators = result.slice(-3).map(v => v.channel), topics = result.slice(-6).map(v => v.topic), last = topics[topics.length - 1];
    let best = 0, bestPoints = -Infinity;
    pool.forEach(({ video, points }, i) => {
      points -= (used[video.topic] || 0) * 6;
      if (video.topic === last) points -= 16; else if (topics.includes(video.topic)) points -= 10;
      if (creators.includes(video.channel)) points -= 30;
      if (points > bestPoints) { best = i; bestPoints = points; }
    });
    const { video } = pool.splice(best, 1)[0];
    used[video.topic] = (used[video.topic] || 0) + 1;
    result.push(video);
  }
  return result.concat(rest);
}
function shuffled(items) {
  const a = items.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

// ---------- Where the viewer is ----------
let all = [], fetchedAt = 0, group = null, tab = 'feed', feedStale = false;
const feed = { mode: 'feed', list: [], index: 0 };
const watching = { explore: null, saved: null }; // videos opened from a grid or list
let now = feed; // what the pager shows
const current = () => now.list[now.index];
const pagerVisible = () => tab === 'feed' || (tab in watching && watching[tab] !== null);

function buildFeed() {
  feed.list = order(all.filter(v => isOn(v.topic) && (!group || GROUP_OF[v.topic] === group) && v.score >= MINIMUM[store.strictness]
    && !isRemoved(v) && affinity(v) > -30 && !(store.hideWatched && store.watched.includes(v.id))));
  feed.index = 0;
  feedStale = false;
}
async function download() {
  const reply = await fetch('feed.json', { cache: 'no-cache' });
  if (!reply.ok) throw new Error('feed');
  all = (await reply.json()).videos;
  fetchedAt = Date.now();
}
async function refreshFeed() {
  if (Date.now() - fetchedAt > 36e5) await download().catch(() => {});
  buildFeed();
  drawChips();
  if (tab === 'feed') show(feed);
}

// ---------- The swipeable videos ----------
const pager = $('pager');
let stage = el('div', { className: 'stage' }, el('div', { id: 'player' }));
const cardsEnd = stage; // Cards always go before this.
pager.append(stage);
let rendered = 0;

function show(view) {
  now = view;
  pausePlayer();
  stage.classList.remove('show');
  loaded = null;
  pager.querySelectorAll('.card').forEach(c => c.remove());
  rendered = 0;
  $('status').hidden = true;
  renderMore(view.index + 25);
  place();
  drawBars();
  start();
}
// Cards are added a few at a time, so opening stays quick with thousands of videos.
function renderMore(until) {
  const next = now.list.slice(rendered, until);
  pager.querySelector('.end')?.remove();
  cardsEnd.before(...next.map(card));
  rendered += next.length;
  if (rendered === now.list.length && now.mode === 'feed') {
    const button = el('button', { className: 'pill', textContent: 'Check for new videos', onclick: refreshFeed });
    cardsEnd.before(el('section', { className: 'card end' }, now.list.length ? 'You’re caught up for now.' : 'Nothing here right now. Try more topics or a more relaxed filter in Settings.', button));
  }
}
function place() {
  if (!pager.clientHeight) return;
  placedHeight = pager.clientHeight;
  stage.style.top = `${now.index * pager.clientHeight}px`;
  if (spare) spare.stage.style.top = `${(now.index + 1) * pager.clientHeight}px`;
  pager.scrollTop = now.index * pager.clientHeight;
}
const smallPicture = v => `https://i.ytimg.com/vi/${v.id}/hqdefault.jpg`;
function card(video) {
  const img = el('img', { alt: '', loading: 'lazy', decoding: 'async' });
  // oar2 is the sharp, tall picture. A few videos only have the small one.
  img.onerror = () => { img.onerror = null; img.src = smallPicture(video); };
  img.src = `https://i.ytimg.com/vi/${video.id}/oar2.jpg`;
  const picture = el('div', { className: 'picture', onclick: () => { if (video === current()) start(true); } }, img, el('i', { innerHTML: ICON.play }));
  const button = (name, icon, label, onclick) => { const b = el('button', { className: name, innerHTML: icon, onclick }); b.setAttribute('aria-label', label); return b; };
  const save = button('save', ICON.saved, 'Save video', () => { toggleSaved(video); drawSaved(); });
  function drawSaved() { save.classList.toggle('marked', isSaved(video)); save.setAttribute('aria-label', isSaved(video) ? 'Remove from Saved' : 'Save video'); }
  drawSaved();
  const sound = button('sound', '', '', toggleSound);
  drawSoundButton(sound);
  return el('section', { className: 'card' + (store.autoplay ? '' : ' manual') }, picture,
    el('div', { className: 'row' },
      el('button', { className: 'text', onclick: () => openDetails(video) }, el('b', { textContent: video.title }), el('span', { textContent: `${video.creator} · YouTube` })),
      sound, button('share', ICON.share, 'Share', () => share(video)), save, button('more', ICON.more, 'Video options', () => openMenu(video))));
}
const cardAt = index => pager.querySelectorAll('.card:not(.end)')[index];

let settle = 0, placedHeight = 0, movedAt = 0;
// Taking cards away during a swipe would make it land on the wrong one.
function whenStill(action) { if (Date.now() - movedAt < 120) setTimeout(() => whenStill(action), 60); else action(); }
function goTo(index) {
  if (index === now.index) return;
  leaveCard();
  now.index = index;
  note(`swiped to ${index + 1}`);
  if (index > rendered - 8 && rendered < now.list.length) renderMore(rendered + 25);
  drawBars();
  start();
}
pager.addEventListener('scroll', () => {
  movedAt = Date.now();
  const height = pager.clientHeight;
  // While Safari's bars slide in or out the height changes, and the position means nothing until place() has run.
  if (!height || height !== placedHeight) return;
  const at = pager.scrollTop / height, next = Math.max(0, Math.round(at));
  // Load as soon as the next card covers most of the screen, without waiting for the swipe to come to rest.
  if (Math.abs(at - next) < 0.4) goTo(next);
  clearTimeout(settle);
  settle = setTimeout(() => { if (pager.clientHeight === placedHeight) goTo(Math.max(0, Math.round(pager.scrollTop / placedHeight))); }, 90);
}, { passive: true });
new ResizeObserver(place).observe(pager);

function leaveCard() {
  hideScrubber();
  pausePlayer();
  stage.classList.remove('show');
  loaded = null;
}
// Takes out videos the viewer rejected and carries on with the next one.
function dropRemoved() {
  const before = now.list.slice(0, now.index).filter(v => !isRemoved(v)).length;
  for (const view of [feed, watching.explore, watching.saved]) {
    if (!view) continue;
    view.index = view === now ? before : view.list.slice(0, view.index).filter(v => !isRemoved(v)).length;
    view.list = view.list.filter(v => !isRemoved(v));
  }
  if (now.mode !== 'feed' && !now.list.length) return goBack();
  now.index = Math.min(now.index, Math.max(0, now.list.length - 1));
  show(now);
}

// ---------- YouTube's player ----------
let cued = null, player = null, ready = false, loaded = null, playing = false, ourPause = false;
let wantSound = store.sound, tapNeeded = store.sound, fellBack = false, refusals = 0, errors = 0;
// Optional second player. It lines up the next video without playing it, so a swipe only has to press play.
let spare = null, spareRefusals = 0, usedSpare = false;
let askedAt = 0, startTimer = 0, showTimer = 0;

function pausePlayer() {
  clearTimeout(startTimer); clearTimeout(showTimer);
  if (ready) { ourPause = true; player.pauseVideo(); }
}
function start(tapped = false) {
  const video = current();
  if (!video || !ready || !pagerVisible() || document.hidden) return;
  if (!store.autoplay && !tapped && loaded !== video.id) return;
  // An iPhone only lets a website play sound after a tap. The first video waits for it, and the rest follow with sound.
  if (tapNeeded && wantSound && !tapped) {
    if (cued !== video.id) { cued = video.id; player.cueVideoById(video.id); note(`waiting for the first tap on ${video.id}`); }
    pager.classList.add('waiting');
    return;
  }
  tapNeeded = false;
  pager.classList.remove('waiting');
  ourPause = false;
  if (loaded === video.id) { player.playVideo(); return; }
  stage.classList.remove('show');
  usedSpare = Boolean(spare?.ready && spare.id === video.id && cued !== video.id);
  if (usedSpare) { swapPlayers(); cued = video.id; }
  stage.style.top = `${now.index * pager.clientHeight}px`;
  loaded = video.id;
  playing = false;
  fellBack = false;
  askedAt = Date.now();
  if (wantSound) player.unMute(); else player.mute();
  // A video that is already lined up starts straight from the tap.
  if (cued === video.id) { player.setVolume(100); player.playVideo(); } else player.loadVideoById(video.id);
  cued = null;
  note(`${usedSpare ? 'play ready' : 'load'} ${video.id} sound=${wantSound}`);
  clearTimeout(startTimer); clearTimeout(showTimer);
  startTimer = setTimeout(() => startSilently('no answer'), usedSpare && wantSound ? 1500 : 3000);
  // If nothing works, show YouTube's own start button so it can be tapped.
  showTimer = setTimeout(() => { if (!playing && loaded === video.id) { note('showing the start button'); stage.classList.add('show'); } }, 6000);
}
// iPhone may refuse to start with sound. Then start silently instead of not at all.
function startSilently(why) {
  if (playing || !loaded || ourPause) return;
  clearTimeout(startTimer);
  // Still downloading is not a refusal. Give a slow connection more time.
  if (player.getPlayerState() === 3) { startTimer = setTimeout(() => startSilently('after a long wait'), 3000); return; }
  note(`did not start ${wantSound ? 'with sound' : 'silently'}, ${why}`);
  if (!wantSound || fellBack) return;
  if (usedSpare) {
    // Only the player that was tapped is sure to have sound. Go back to it, and stop using the second one if this repeats.
    usedSpare = false;
    if (++spareRefusals >= 2) note('second player switched off: no sound');
    const id = loaded;
    swapPlayers();
    cued = spare.id = null;
    stage.style.top = `${now.index * pager.clientHeight}px`;
    player.unMute();
    player.loadVideoById(id);
    note(`load ${id} in the first player`);
    startTimer = setTimeout(() => startSilently('no answer'), 3000);
    return;
  }
  fellBack = true;
  // Trying and failing on every video would be worse than silence. After two refusals, wait for a tap.
  if (++refusals >= 2) { wantSound = false; refusals = 0; }
  player.mute();
  player.playVideo();
  drawSound();
}
function makePlayer(host) {
  const slot = { ready: false, player: null };
  slot.player = new YT.Player(host, {
    width: '100%', height: '100%',
    playerVars: { playsinline: 1, controls: 0, autoplay: 1, mute: 1, rel: 0, origin: location.origin },
    events: {
      onReady() {
        slot.ready = true;
        if (spare && slot === spare) { note('second player ready'); if (playing) lineUpNext(); return; }
        ready = true; note('player ready'); start();
      },
      onApiChange() { if (slot.player === player) applyCaptions(); },
      onStateChange(e) {
        // The waiting player must never play by itself.
        if (slot.player !== player) { if (e.data === 1) slot.player.pauseVideo(); return; }
        if (e.data === 3 && !playing) note(`buffering after ${Date.now() - askedAt}ms`);
        if (e.data === 1) {
          // A play request can land just after the viewer has moved on.
          if (ourPause || !pagerVisible() || !loaded) { ourPause = true; player.pauseVideo(); return; }
          if (!playing) {
            const took = Date.now() - askedAt, kind = usedSpare ? 'ready' : 'fresh';
            note(`playing after ${took}ms muted=${player.isMuted()} (${kind})`);
            store.times[kind] = [...store.times[kind], took].slice(-20);
            const video = now.list.find(v => v.id === loaded);
            if (!store.watched.includes(loaded)) store.watched.push(loaded);
            if (video && !store.seen.includes(video.channel)) store.seen.push(video.channel);
            persist();
          }
          if (wantSound && !fellBack) refusals = 0;
          if (usedSpare && wantSound) spareRefusals = 0;
          playing = true;
          errors = 0;
          clearTimeout(startTimer); clearTimeout(showTimer);
          hideScrubber();
          stage.classList.add('show');
          applyCaptions();
          setTimeout(lineUpNext, 300);
        } else if (e.data === 2) {
          note(`paused at ${player.getCurrentTime().toFixed(1)}s${ourPause ? '' : ' by the viewer or the phone'}`);
          if (!ourPause && playing && !document.hidden) showScrubber();
        } else if (e.data === 0 && !ourPause) { player.seekTo(0, true); player.playVideo(); }
      },
      onError(e) {
        if (slot.player !== player) { if (spare) spare.id = null; return; }
        note(`error ${e.data} on ${loaded}`);
        clearTimeout(startTimer); clearTimeout(showTimer);
        const text = cardAt(now.index)?.querySelector('b');
        if (text) text.textContent = 'This video can’t play here. Swipe to the next one.';
        // One refusal means this video is blocked outside YouTube, so move on. Several in a row mean something else.
        if ([100, 101, 150].includes(e.data) && loaded && ++errors <= 3) { unplayable.add(loaded); whenStill(dropRemoved); }
      },
      onAutoplayBlocked() { if (slot.player === player) startSilently('blocked by the browser'); },
    },
  });
  return slot;
}
window.onYouTubeIframeAPIReady = () => {
  player = makePlayer('player').player;
  if (store.faster) addSpare();
};
function addSpare() {
  if (spare || !player) return;
  const box = el('div', { className: 'stage' }, el('div', { id: 'player2' }));
  pager.append(box);
  const slot = makePlayer('player2');
  spare = Object.assign(slot, { stage: box, id: null });
}
// The two players trade places: the waiting one goes on screen, the other waits.
function swapPlayers() {
  const old = { player, stage };
  old.stage.classList.remove('show');
  player = spare.player;
  stage = spare.stage;
  spare = { player: old.player, stage: old.stage, ready: true, id: null };
  spare.player.pauseVideo();
}
function lineUpNext() {
  const next = now.list[now.index + 1];
  if (!store.faster || !spare?.ready || spareRefusals >= 2 || !next || !playing || spare.id === next.id) return;
  spare.id = next.id;
  spare.stage.style.top = `${(now.index + 1) * pager.clientHeight}px`;
  spare.player.cueVideoById(next.id);
}
// iPhone gives sound to a player that was set up during a tap, so use the first tap for the second player too.
document.addEventListener('click', () => {
  const next = now.list[now.index + 1];
  if (!store.faster || !spare?.ready || spare.unlocked || !next) return;
  spare.unlocked = true;
  spare.id = next.id;
  spare.player.unMute();
  spare.player.cueVideoById(next.id);
}, true);
function applyCaptions() {
  try {
    if (!store.captions) { player.unloadModule('captions'); return; }
    player.loadModule('captions');
    const tracks = player.getOption('captions', 'tracklist') || [];
    if (tracks.length) player.setOption('captions', 'track', tracks[0]);
  } catch {}
}
setInterval(() => {
  if (!ready || !playing || player.getPlayerState() !== 1) return;
  // Loop just before the end, so YouTube's end screen doesn't appear.
  const length = player.getDuration();
  if (length > 1 && length - player.getCurrentTime() < 0.35) player.seekTo(0, true);
  // The viewer may use YouTube's own "tap to unmute" button. Remember that choice.
  if (!player.isMuted() && (!wantSound || fellBack)) { wantSound = store.sound = true; fellBack = false; persist(); note('unmuted in the player'); drawSound(); }
}, 200);

function toggleSound() {
  if (!ready) return;
  wantSound = !(wantSound && !fellBack);
  fellBack = false;
  store.sound = wantSound;
  persist();
  if (tapNeeded) { drawSound(); start(true); return; }
  if (wantSound) { player.unMute(); player.setVolume(100); if (loaded) player.playVideo(); } else player.mute();
  note(`tapped sound ${wantSound ? 'on' : 'off'}`);
  setTimeout(() => note(`after the tap: state=${player.getPlayerState()} muted=${player.isMuted()}`), 1200);
  drawSound();
}
function drawSoundButton(button) {
  const on = wantSound && !fellBack;
  button.classList.toggle('on', on);
  button.innerHTML = on ? ICON.loud : ICON.quiet;
  button.setAttribute('aria-label', on ? 'Turn sound off' : 'Turn sound on');
}
function drawSound() { pager.querySelectorAll('.sound').forEach(drawSoundButton); }

// While a video is paused, a draggable bar takes the place of its title. It is never on top of the video.
let scrubber = null, scrubberAt = 0;
function showScrubber() {
  hideScrubber();
  const row = cardAt(now.index)?.querySelector('.row');
  if (!row) return;
  const clock = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
  const length = player.getDuration(), time = el('span', { textContent: clock(player.getCurrentTime()) });
  const bar = el('input', { type: 'range', min: 0, max: Math.max(1, length), step: 0.1, value: player.getCurrentTime() });
  bar.setAttribute('aria-label', 'Position');
  bar.oninput = () => { time.textContent = clock(bar.value); };
  bar.onchange = () => { player.seekTo(Number(bar.value), true); ourPause = false; player.playVideo(); };
  const play = el('button', { innerHTML: ICON.play, onclick: () => { ourPause = false; player.playVideo(); } });
  play.setAttribute('aria-label', 'Play');
  scrubber = el('div', { className: 'row scrub' }, play, time, bar, clock(length));
  scrubberAt = Date.now();
  row.hidden = true;
  row.after(scrubber);
}
function hideScrubber() {
  if (!scrubber) return;
  scrubber.previousElementSibling.hidden = false;
  scrubber.remove();
  scrubber = null;
}

// ---------- Bars and tabs ----------
function chip(title, on, onclick) {
  const button = el('button', { textContent: title, onclick });
  button.setAttribute('aria-pressed', String(on));
  return button;
}
function drawChips() {
  if (group && !onIn(group)) group = null;
  const pick = name => () => { group = name; refreshFeed(); };
  $('chips').replaceChildren(...[null, ...GROUPS.filter(onIn)].map(name => chip(name ? capital(name) : 'For you', name === group, pick(name))));
}
function drawBars() {
  const watchingNow = pagerVisible() && tab !== 'feed';
  $('feedBar').hidden = tab !== 'feed';
  $('watchBar').hidden = !watchingNow;
  const video = watchingNow && current();
  if (!video) return;
  $('watchTopic').textContent = TITLES[video.topic];
  $('inFeed').hidden = !isOn(video.topic);
  $('addTopic').hidden = isOn(video.topic);
}
$('back').innerHTML = ICON.back;
$('back').onclick = goBack;
$('addTopic').onclick = () => { setTopic(current().topic, true); feedStale = true; drawBars(); };
function goBack() { leaveCard(); watching[tab] = null; drawTab(); }

const TABS = { feed: 'Feed', explore: 'Explore', saved: 'Saved', settings: 'Settings' };
function drawTab() {
  $('tabs').replaceChildren(...Object.entries(TABS).map(([name, title]) => {
    const button = el('button', { innerHTML: ICON[name], onclick: () => openTab(name) }, title);
    button.setAttribute('aria-pressed', String(name === tab));
    return button;
  }));
  const withPager = pagerVisible();
  pager.hidden = !withPager;
  for (const name of ['explore', 'saved', 'settings']) $(name).hidden = withPager || tab !== name;
  drawBars();
  if (withPager) {
    if (tab === 'feed' && feedStale) { buildFeed(); drawChips(); }
    show(tab === 'feed' ? feed : watching[tab]);
  } else if (tab === 'explore') {
    drawExploreChips();
    if (!explored.length) newMix();
  } else if (tab === 'saved') drawSavedPage();
  else drawSettings();
}
function openTab(name) {
  if (name === tab) {
    // Tapping the open tab again goes back, or brings a new mix.
    if (watching[tab]) goBack(); else if (tab === 'feed') refreshFeed(); else if (tab === 'explore') newMix();
    return;
  }
  leaveCard();
  tab = name;
  drawTab();
}

// ---------- Explore: mostly what you normally don't see. Looking around never changes the feed. ----------
let exploreTopic = null, explored = [], queue = [];
function drawExploreChips() {
  const pick = topic => () => { exploreTopic = topic; drawExploreChips(); newMix(); };
  const strip = $('exploreChips'), at = strip.scrollLeft;
  strip.replaceChildren(chip('Surprise me', !exploreTopic, pick(null)), ...Object.entries(TITLES).map(([topic, title]) => chip(title, exploreTopic === topic, pick(topic))));
  strip.scrollLeft = at;
}
function newMix() {
  const channels = new Map(all.map(v => [v.channel, v.topic]));
  const inTopic = topic => shuffled([...channels].filter(([, t]) => t === topic).map(([id]) => id));
  if (exploreTopic) queue = inTopic(exploreTopic);
  else {
    const unseen = shuffled([...channels].filter(([id, t]) => isOn(t) && !store.seen.includes(id)).map(([id]) => id));
    // One channel from each topic in turn, so no topic takes over.
    const others = shuffled(Object.keys(TITLES).filter(t => !isOn(t))).map(inTopic);
    queue = [];
    while (others.some(list => list.length)) {
      for (const list of others) {
        if (!list.length) continue;
        queue.push(list.pop());
        if (queue.length % 4 === 3 && unseen.length) queue.push(unseen.pop());
      }
    }
    queue.push(...unseen);
    if (!queue.length) queue = shuffled([...channels.keys()]);
  }
  explored = [];
  $('grid').replaceChildren();
  $('gridScroll').scrollTop = 0;
  moreExplore();
}
function moreExplore() {
  let found = [];
  while (!found.length && queue.length) {
    const next = queue.splice(0, 16);
    found = next.flatMap(id => shuffled(all.filter(v => v.channel === id && v.score >= MINIMUM[store.strictness] && !isRemoved(v) && !store.watched.includes(v.id)))
      .slice(0, exploreTopic ? 15 : 5));
  }
  found = order(found, 30);
  explored.push(...found);
  $('grid').append(...found.map(tile));
  $('gridEmpty').hidden = explored.length > 0;
}
function tile(video) {
  return el('button', { className: 'tile', onclick: () => openFrom('explore', video) },
    el('img', { alt: '', loading: 'lazy', decoding: 'async', src: smallPicture(video) }),
    el('b', { textContent: TITLES[video.topic] }), el('span', { textContent: video.title }));
}
$('gridScroll').addEventListener('scroll', e => {
  const box = e.currentTarget;
  if (queue.length && box.scrollTop + box.clientHeight * 2 > box.scrollHeight) moreExplore();
}, { passive: true });
// The tapped video, then more on the same topic, then everything else.
function openFrom(name, video) {
  const others = (name === 'explore' ? explored : store.saved).filter(v => v.id !== video.id && !isRemoved(v));
  const list = name === 'explore' ? [video, ...others.filter(v => v.topic === video.topic), ...others.filter(v => v.topic !== video.topic)] : [video, ...others];
  watching[name] = { mode: name, list, index: 0 };
  drawTab();
  if (tapNeeded) start(true); // Opening it was the tap.
}

// ---------- Saved ----------
function toggleSaved(video) {
  if (isSaved(video)) store.saved = store.saved.filter(v => v.id !== video.id); else store.saved.unshift(video);
  persist();
}
function drawSavedPage() {
  if (!store.saved.length) {
    $('savedList').replaceChildren(el('div', { className: 'empty', innerHTML: ICON.saved + '<b>Keep a little inspiration</b>Save a video from your feed to find it here.' }));
    return;
  }
  $('savedList').replaceChildren(el('div', { className: 'box' }, ...store.saved.map(video => {
    const remove = el('button', { className: 'marked', innerHTML: ICON.saved, onclick: () => { toggleSaved(video); drawSavedPage(); } });
    remove.setAttribute('aria-label', 'Remove from Saved');
    return el('div', { className: 'item' }, el('button', { onclick: () => openFrom('saved', video) }, el('img', { alt: '', loading: 'lazy', src: smallPicture(video) }),
      el('div', { className: 'text' }, el('b', { textContent: video.title }), el('span', { textContent: video.creator }))), remove);
  })));
}

// ---------- Settings ----------
function startTimes() {
  const middle = list => `${(list.slice().sort((a, b) => a - b)[Math.floor(list.length / 2)] / 1000).toFixed(1)} seconds`;
  const { fresh, ready: early } = store.times;
  return [fresh.length && `Normal start: ${middle(fresh)}.`, early.length && `Start when ready early: ${middle(early)}.`].filter(Boolean).join(' ');
}
function drawSettings() {
  const page = $('settings');
  const box = (...lines) => el('div', { className: 'box' }, ...lines);
  const foot = text => el('p', { className: 'foot', textContent: text });
  const heading = text => el('h2', { textContent: text });
  const check = (title, on, change) => {
    const input = el('input', { type: 'checkbox', checked: on, onchange: () => change(input) });
    return el('label', {}, title, input);
  };
  const setting = (title, name, then = () => {}) => check(title, store[name], input => { store[name] = input.checked; persist(); then(); });
  const topics = box(...GROUPS.map(name => {
    const count = el('span'), draw = () => { count.textContent = `${onIn(name)} of ${Object.keys(TOPICS[name]).length} on`; };
    draw();
    return el('details', {}, el('summary', {}, el('div', {}, el('b', { textContent: capital(name) }), count)),
      ...Object.entries(TOPICS[name]).map(([topic, title]) => check(title, isOn(topic), input => {
        setTopic(topic, input.checked);
        input.checked = isOn(topic);
        feedStale = true;
        draw();
      })));
  }));
  const filter = el('select', { onchange: () => { store.strictness = filter.value; feedStale = true; persist(); } },
    ...Object.keys(MINIMUM).map(name => el('option', { value: name, textContent: capital(name), selected: name === store.strictness })));
  const channels = new Set(all.map(v => v.channel)).size;
  const reset = el('button', { className: 'line red', textContent: 'Reset what it has learned', onclick: () => openSheet('Forget your likes, “Not for me” choices and hidden creators? Saved videos stay.', null,
    ['Reset', () => { Object.assign(store, { liked: [], hidden: [], blocked: [], taste: { creators: {}, topics: {}, words: {} } }); feedStale = true; persist(); }], ['Cancel', () => {}]) });
  const report = el('button', { className: 'line', textContent: 'Copy test report', onclick: async () => {
    const text = log.join('\n');
    try { await navigator.clipboard.writeText(text); report.textContent = 'Copied'; } catch { openSheet('Test report', text, ['Close', () => {}]); }
  } });
  page.replaceChildren(el('h1', { textContent: 'Settings' }),
    heading('Your topics'), topics, foot(`Your feed comes from ${channels} hand-picked YouTube channels. At least one topic stays on.`),
    heading('What counts as useful'), box(el('label', {}, 'Usefulness filter', filter), reset),
    foot('Educational and creative videos score higher; clickbait scores lower. Scores come from the title and description, not from watching the video. “More like this” and “Not for me” change what comes next.'),
    heading('Playing'), box(setting('Play as I swipe', 'autoplay'), setting('Get the next video ready', 'faster', () => { spareRefusals = 0; if (store.faster) addSpare(); }),
      setting('Subtitles (CC)', 'captions', () => { if (ready) applyCaptions(); }),
      setting('Hide watched videos on refresh', 'hideWatched', () => { feedStale = true; })),
    foot(`“Get the next video ready” is a test. If sound stops working, switch it off. ${startTimes()}`),
    heading('About'), box(report),
    foot('Videos haven’t been fact-checked. Health videos are general information, not medical advice. Your choices and saves stay on this phone. YouTube receives requests when videos load.'));
}

// ---------- Sheets ----------
const sheet = $('sheet');
function openSheet(title, text, ...actions) {
  sheet.replaceChildren(el('p', {}, el('b', { textContent: title })));
  if (text) sheet.append(el('p', { className: 'dim', textContent: text, style: 'white-space:pre-line;-webkit-user-select:text;user-select:text' }));
  for (const [name, action] of actions) {
    sheet.append(typeof action === 'string' ? el('a', { href: action, target: '_blank', rel: 'noopener', textContent: name, onclick: () => sheet.close() })
      : el('button', { textContent: name, onclick: () => { sheet.close(); action(); } }));
  }
  sheet.showModal();
}
sheet.onclick = e => { if (e.target === sheet && e.clientY < sheet.getBoundingClientRect().top) sheet.close(); };
const watchURL = video => `https://www.youtube.com/watch?v=${video.id}`;
function openDetails(video) {
  openSheet(video.title, `${video.creator}\n${TITLES[video.topic]} · Useful ${video.score}${video.text ? `\n\n${video.text}` : ''}`, ['Open on YouTube', watchURL(video)], ['Close', () => {}]);
}
function openMenu(video) {
  const liked = store.liked.includes(video.id);
  openSheet(video.title, null,
    [liked ? 'Undo “More like this”' : 'More like this', () => { learn(video, toggle(store.liked, video.id) ? 1 : -1); reorderUpcoming(); persist(); }],
    [store.captions ? 'Turn subtitles off' : 'Turn subtitles on', () => { store.captions = !store.captions; applyCaptions(); persist(); }],
    ['Not for me', () => {
      if (store.liked.includes(video.id)) { toggle(store.liked, video.id); learn(video, -1); }
      store.hidden.push(video.id);
      learn(video, -1);
      reorderUpcoming(); persist(); dropRemoved();
    }],
    ['Hide this creator', () => { store.blocked.push(video.channel); persist(); dropRemoved(); }],
    ['Open on YouTube', watchURL(video)], ['Cancel', () => {}]);
}
// Only videos that are not on the page yet move, so nothing changes under the viewer.
function reorderUpcoming() {
  const keep = now === feed ? rendered : feed.index + 1;
  feed.list = [...feed.list.slice(0, keep), ...order(feed.list.slice(keep), 0)];
}
async function share(video) {
  try { if (navigator.share) await navigator.share({ url: watchURL(video) }); else await navigator.clipboard.writeText(watchURL(video)); } catch {}
}

// ---------- Leaving and coming back ----------
let leftAt = 0, wasPlaying = false;
document.addEventListener('visibilitychange', () => {
  note(document.hidden ? 'left' : 'came back');
  if (document.hidden) { leftAt = Date.now(); wasPlaying = playing && !ourPause && (!scrubber || Date.now() - scrubberAt < 1500); // The phone pauses videos itself just before this.
    pausePlayer(); saveNow(); return; }
  // A quick look elsewhere keeps your place. After two minutes away, the feed starts fresh.
  if (Date.now() - leftAt > 120000) { if (tab === 'feed') refreshFeed(); else { feedStale = true; if (wasPlaying) start(); } } else if (wasPlaying || !loaded) start();
});

drawChips();
download().then(() => {
  buildFeed();
  drawTab();
  const api = el('script', { src: 'https://www.youtube.com/iframe_api' });
  api.onerror = () => note('YouTube player did not load');
  document.head.append(api);
}).catch(() => { $('status').textContent = 'The videos didn’t load. Close this page and open it again.'; });
