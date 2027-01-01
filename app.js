'use strict';
const $ = id => document.getElementById(id);
// Arabic and kids mode are separate worlds: each has its own videos, topics, saves and likes. Both are switches in Settings.
const remembered = name => { try { return localStorage.getItem(name); } catch { return null; } };
const KIDS = remembered('fikragram-mode') === 'kids', AR = remembered('fikragram-lang') === 'ar';
document.documentElement.classList.toggle('kids', KIDS);
if (AR) Object.assign(document.documentElement, { lang: 'ar', dir: 'rtl' });
const t = (text, a, b) => ((AR && ARABIC[text]) || text).replace('{a}', a).replace('{b}', b);
const TOPICS = KIDS ? {
  animals: { animals: '🐾 Animals' },
  science: { science: '🔬 Science' },
  learn: { learn: '🔢 Letters & numbers' },
  art: { art: '🎨 Art' },
  ...(AR ? { stories: { stories: '📖 Stories' } } : {}),
  world: { world: '🌍 Our world' },
  body: { body: '💪 Body & feelings' },
  music: { music: '🎵 Songs' },
  ...(AR ? {} : { arabic: { arabic: '⭐ عربي' } }),
} : {
  world: { science: 'Science', space: 'Space', nature: 'Nature', history: 'History & culture', technology: 'Technology', coding: 'Coding & AI' },
  mind: { psychology: 'Psychology', thinking: 'Critical thinking', philosophy: 'Philosophy', maths: 'Maths & puzzles', languages: 'Languages' },
  create: { drawing: 'Drawing', photography: 'Photography', design: 'Design', making: 'Making', writing: 'Writing', music: 'Music' },
  life: { cooking: 'Cooking', money: 'Money', health: 'Health', everyday: 'Everyday skills' },
};
const GROUPS = Object.keys(TOPICS);
const TITLES = Object.fromEntries(Object.values(TOPICS).flatMap(Object.entries).map(([topic, title]) => [topic, t(title)]));
const GROUP_OF = Object.fromEntries(GROUPS.flatMap(g => Object.keys(TOPICS[g]).map(topic => [topic, g])));
const capital = name => t(name[0].toUpperCase() + name.slice(1));
const groupTitle = name => (KIDS ? TITLES[name] : capital(name));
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
const KEY = `fikragram${AR ? '-ar' : ''}${KIDS ? '-kids' : ''}`;
const store = {
  off: KIDS && !AR ? ['arabic'] : [], liked: [], hidden: [], watched: [], blocked: [], seen: [], saved: [], shown: [],
  taste: { creators: {}, topics: {}, words: {} },
  autoplay: true, sound: true, captions: false, hideWatched: !KIDS, strictness: 'balanced',
};
try {
  Object.assign(store, JSON.parse(localStorage.getItem(KEY)) || {});
  // The first test page kept only the topics, under another name.
  const old = localStorage.getItem('topicsOff');
  if (!KIDS && !AR && old && !localStorage.getItem(KEY)) store.off = JSON.parse(old);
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
const passes = v => KIDS || v.score >= MINIMUM[store.strictness]; // Kids' channels and titles are checked before they get here.
const MINIMUM = { relaxed: 35, balanced: 50, strict: 65 };
const COMMON = new Set('this that with from your have what when shorts short video youtube about they will into هذا هذه ذلك التي الذي كيف لماذا ماذا على إلى بعد قبل عندما الفيديو فيديو شورت'.split(' '));
const keywords = v => new Set((v.title.toLowerCase().replace(/[\u064B-\u0652]/g, '').match(/[\p{L}\p{N}]+/gu) || []).filter(w => w.length >= 4 && !COMMON.has(w)));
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
  const wanted = all.filter(v => isOn(v.topic) && (!group || GROUP_OF[v.topic] === group) && passes(v)
    && !isRemoved(v) && affinity(v) > -30 && !(store.hideWatched && store.watched.includes(v.id)));
  // Videos that were already on screen once go to the back, so every refresh opens with something else.
  const shown = new Set(store.shown);
  feed.list = [...order(wanted.filter(v => !shown.has(v.id))), ...order(wanted.filter(v => shown.has(v.id)))];
  feed.index = 0;
  feedStale = false;
}
async function download() {
  const reply = await fetch(`feed${AR ? '-ar' : ''}${KIDS ? '-kids' : ''}.json`, { cache: 'no-cache' });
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
const stage = el('div', { id: 'stage' }, el('div', { id: 'player' }));
// A strip above the first video. Pulling it into view refreshes. It scrolls with the page, because
// touches that start on YouTube's player are never reported to this page.
const pull = el('div', { className: 'pull', textContent: t('Pull down for new videos') });
pager.append(pull, stage);
const PULL = 90;
const topOf = index => (now.mode === 'feed' ? PULL : 0) + index * pager.clientHeight;
let pulled = false;
function markShown() {
  const video = current();
  if (now.mode !== 'feed' || !video) return;
  store.shown = [...store.shown.filter(id => id !== video.id), video.id].slice(-1500);
  persist();
}
let rendered = 0;

function show(view) {
  now = view;
  pausePlayer();
  stage.classList.remove('show');
  loaded = null;
  pager.querySelectorAll('.card').forEach(c => c.remove());
  rendered = 0;
  pulled = false;
  pull.hidden = view.mode !== 'feed';
  pull.textContent = t('Pull down for new videos');
  $('status').hidden = true;
  renderMore(view.index + 25);
  place();
  markShown();
  drawBars();
  start();
}
// Cards are added a few at a time, so opening stays quick with thousands of videos.
function renderMore(until) {
  const next = now.list.slice(rendered, until);
  pager.querySelector('.end')?.remove();
  stage.before(...next.map(card));
  rendered += next.length;
  if (rendered === now.list.length && now.mode === 'feed') {
    const none = !GROUPS.some(onIn);
    const button = none ? el('button', { className: 'pill', textContent: t('Choose topics'), onclick: () => openTab('settings') })
      : el('button', { className: 'pill', textContent: t('Check for new videos'), onclick: refreshFeed });
    stage.before(el('section', { className: 'card end' }, none ? t('No topics are on. Choose at least one to fill your feed.') : now.list.length ? t('You’re caught up for now.') : t('Nothing here right now. Try more topics or a more relaxed filter in Settings.'), button));
  }
}
function place() {
  if (!pager.clientHeight) return;
  placedHeight = pager.clientHeight;
  stage.style.top = `${topOf(now.index)}px`;
  pager.scrollTop = topOf(now.index);
}
const smallPicture = v => `https://i.ytimg.com/vi/${v.id}/hqdefault.jpg`;
function card(video) {
  const img = el('img', { alt: '', loading: 'lazy', decoding: 'async' });
  // oar2 is the sharp, tall picture. A few videos only have the small one.
  img.onerror = () => { img.onerror = null; img.src = smallPicture(video); };
  img.src = `https://i.ytimg.com/vi/${video.id}/oar2.jpg`;
  const picture = el('div', { className: 'picture', onclick: () => { if (video === current()) start(true); } }, img, el('i', { innerHTML: ICON.play }));
  const button = (name, icon, label, onclick) => { const b = el('button', { className: name, innerHTML: icon, onclick }); b.setAttribute('aria-label', label); return b; };
  const save = button('save', ICON.saved, t('Save video'), () => { toggleSaved(video); drawSaved(); });
  function drawSaved() { save.classList.toggle('marked', isSaved(video)); save.setAttribute('aria-label', isSaved(video) ? t('Remove from Saved') : t('Save video')); }
  drawSaved();
  const sound = button('sound', '', '', toggleSound);
  drawSoundButton(sound);
  return el('section', { className: 'card' + (store.autoplay ? '' : ' manual') }, picture,
    el('div', { className: 'row' },
      el('button', { className: 'text', onclick: () => openDetails(video) }, el('b', { textContent: video.title }), el('span', { textContent: `${video.creator} · ${t('YouTube')}` })),
      sound, ...(KIDS ? [] : [button('share', ICON.share, t('Share'), () => share(video))]), save, button('more', ICON.more, t('Video options'), () => openMenu(video))));
}
const cardAt = index => pager.querySelectorAll('.card:not(.end)')[index];

let settle = 0, placedHeight = 0, movedAt = 0;
// Taking cards away during a swipe would make it land on the wrong one.
function whenStill(action) { if (Date.now() - movedAt < 120) setTimeout(() => whenStill(action), 60); else action(); }
function goTo(index) {
  if (index === now.index) return;
  leaveCard();
  now.index = index;
  markShown();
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
  const at = (pager.scrollTop - topOf(0)) / height, next = Math.max(0, Math.round(at));
  // Load as soon as the next card covers most of the screen, without waiting for the swipe to come to rest.
  if (Math.abs(at - next) < 0.4) goTo(next);
  clearTimeout(settle);
  if (now.mode === 'feed' && pager.scrollTop < 25 && !pulled) { pulled = true; pull.textContent = t('Getting new videos…'); }
  settle = setTimeout(() => {
    if (pager.clientHeight !== placedHeight) return;
    // Refresh once the finger is gone and the first video has slid back into place.
    if (pulled) { if (pager.scrollTop > PULL - 8) { note('pulled to refresh'); refreshFeed(); } return; }
    goTo(Math.max(0, Math.round((pager.scrollTop - topOf(0)) / placedHeight)));
  }, 90);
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
  stage.style.top = `${topOf(now.index)}px`;
  loaded = video.id;
  playing = false;
  fellBack = false;
  askedAt = Date.now();
  if (wantSound) player.unMute(); else player.mute();
  // A video that is already lined up starts straight from the tap.
  if (cued === video.id) { player.setVolume(100); player.playVideo(); } else player.loadVideoById(video.id);
  cued = null;
  note(`load ${video.id} sound=${wantSound}`);
  clearTimeout(startTimer); clearTimeout(showTimer);
  startTimer = setTimeout(() => startSilently('after 3s'), 3000);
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
  fellBack = true;
  // Trying and failing on every video would be worse than silence. After two refusals, wait for a tap.
  if (++refusals >= 2) { wantSound = false; refusals = 0; }
  player.mute();
  player.playVideo();
  drawSound();
}
window.onYouTubeIframeAPIReady = () => {
  player = new YT.Player('player', {
    width: '100%', height: '100%',
    playerVars: { playsinline: 1, controls: 0, autoplay: 1, mute: 1, rel: 0, origin: location.origin, ...(AR ? { hl: 'ar', cc_lang_pref: 'ar' } : {}) },
    events: {
      onReady() { ready = true; note('player ready'); start(); },
      onApiChange: applyCaptions,
      onStateChange(e) {
        if (e.data === 3 && !playing) note(`buffering after ${Date.now() - askedAt}ms`);
        if (e.data === 1) {
          // A play request can land just after the viewer has moved on.
          if (ourPause || !pagerVisible() || !loaded) { ourPause = true; player.pauseVideo(); return; }
          if (!playing) {
            note(`playing after ${Date.now() - askedAt}ms muted=${player.isMuted()}`);
            const video = now.list.find(v => v.id === loaded);
            if (!store.watched.includes(loaded)) store.watched.push(loaded);
            if (video && !store.seen.includes(video.channel)) store.seen.push(video.channel);
            persist();
          }
          if (wantSound && !fellBack) refusals = 0;
          playing = true;
          errors = 0;
          clearTimeout(startTimer); clearTimeout(showTimer);
          hideScrubber();
          stage.classList.add('show');
          applyCaptions();
        } else if (e.data === 2) {
          note(`paused at ${player.getCurrentTime().toFixed(1)}s${ourPause ? '' : ' by the viewer or the phone'}`);
          if (!ourPause && playing && !document.hidden) showScrubber();
        } else if (e.data === 0 && !ourPause) { player.seekTo(0, true); player.playVideo(); }
      },
      onError(e) {
        note(`error ${e.data} on ${loaded}`);
        clearTimeout(startTimer); clearTimeout(showTimer);
        const text = cardAt(now.index)?.querySelector('b');
        if (text) text.textContent = t('This video can’t play here. Swipe to the next one.');
        // One refusal means this video is blocked outside YouTube, so move on. Several in a row mean something else.
        if ([100, 101, 150].includes(e.data) && loaded && ++errors <= 3) { unplayable.add(loaded); whenStill(dropRemoved); }
      },
      onAutoplayBlocked() { startSilently('blocked by the browser'); },
    },
  });
};
function applyCaptions() {
  try {
    if (!store.captions) { player.unloadModule('captions'); return; }
    player.loadModule('captions');
    const tracks = player.getOption('captions', 'tracklist') || [];
    if (tracks.length) player.setOption('captions', 'track', (AR && tracks.find(track => track.languageCode?.startsWith('ar'))) || tracks[0]);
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
  button.setAttribute('aria-label', on ? t('Turn sound off') : t('Turn sound on'));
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
  bar.setAttribute('aria-label', t('Position'));
  bar.oninput = () => { time.textContent = clock(bar.value); };
  bar.onchange = () => { player.seekTo(Number(bar.value), true); ourPause = false; player.playVideo(); };
  const play = el('button', { innerHTML: ICON.play, onclick: () => { ourPause = false; player.playVideo(); } });
  play.setAttribute('aria-label', t('Play'));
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
  $('chips').replaceChildren(...[null, ...GROUPS.filter(onIn)].map(name => chip(name ? groupTitle(name) : KIDS ? t('🌈 All') : t('For you'), name === group, pick(name))));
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

const TABS = KIDS ? { feed: t('Watch'), explore: t('Explore'), saved: t('Favourites'), settings: t('Grown-ups') } : { feed: t('Feed'), explore: t('Explore'), saved: t('Saved'), settings: t('Settings') };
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
function openTab(name, allowed = false) {
  if (name === tab) {
    // Tapping the open tab again goes back, or brings a new mix.
    if (watching[tab]) goBack(); else if (tab === 'feed') refreshFeed(); else if (tab === 'explore') newMix();
    return;
  }
  if (KIDS && name === 'settings' && !allowed) { askGrownUp(() => openTab('settings', true)); return; }
  leaveCard();
  tab = name;
  drawTab();
}
// A times table question with a keypad. Easy for a grown-up, hard for a young child.
function askGrownUp(then, message = t('This part is for grown-ups')) {
  const a = 6 + Math.floor(Math.random() * 4), b = 6 + Math.floor(Math.random() * 4);
  const answer = el('p', { className: 'answer', textContent: '_ _' });
  let typed = '';
  const press = digit => {
    typed += digit;
    answer.textContent = typed.padEnd(2, '_').split('').join(' ');
    if (typed.length < 2) return;
    sheet.close();
    if (Number(typed) === a * b) then(); else askGrownUp(then, t('Not quite. Try this one'));
  };
  const keys = el('div', { className: 'keys' }, ...[1, 2, 3, 4, 5, 6, 7, 8, 9, 0].map(n => el('button', { textContent: n, onclick: () => press(String(n)) })));
  sheet.replaceChildren(el('p', {}, el('b', { textContent: message })), el('p', { textContent: t('What is {a} × {b}?', a, b) }), answer, keys,
    el('button', { textContent: t('Cancel'), onclick: () => sheet.close() }));
  sheet.showModal();
}
// Opens another world: 'fikragram-mode' is kids or all, and 'fikragram-lang' is ar or en.
function switchTo(name, value) {
  saveNow();
  try { localStorage.setItem(name, value); } catch { openSheet(t('This browser can’t remember the switch, so it can’t be used here.'), null, [t('Close'), () => {}]); return; }
  location.reload();
}

// ---------- Explore: mostly what you normally don't see. Looking around never changes the feed. ----------
let exploreTopic = null, explored = [], queue = [];
function drawExploreChips() {
  const pick = topic => () => { exploreTopic = topic; drawExploreChips(); newMix(); };
  const strip = $('exploreChips'), at = strip.scrollLeft;
  strip.replaceChildren(chip(KIDS ? t('🎁 Surprise me') : t('Surprise me'), !exploreTopic, pick(null)), ...Object.entries(TITLES).filter(([topic]) => !KIDS || isOn(topic)).map(([topic, title]) => chip(title, exploreTopic === topic, pick(topic))));
  strip.scrollLeft = at;
}
function newMix() {
  const channels = new Map(all.map(v => [v.channel, v.topic]));
  const inTopic = topic => shuffled([...channels].filter(([, its]) => its === topic).map(([id]) => id));
  if (exploreTopic) queue = inTopic(exploreTopic);
  else {
    const unseen = KIDS ? [] : shuffled([...channels].filter(([id, topic]) => isOn(topic) && !store.seen.includes(id)).map(([id]) => id));
    // One channel from each topic in turn, so no topic takes over.
    const others = shuffled(Object.keys(TITLES).filter(topic => isOn(topic) === KIDS)).map(inTopic);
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
    found = next.flatMap(id => shuffled(all.filter(v => v.channel === id && passes(v) && !isRemoved(v) && (KIDS || !store.watched.includes(v.id))))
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
let gridTouch = null;
$('gridScroll').addEventListener('touchstart', e => { gridTouch = e.currentTarget.scrollTop <= 0 ? e.touches[0].clientY : null; }, { passive: true });
$('gridScroll').addEventListener('touchend', e => {
  if (gridTouch !== null && e.changedTouches[0].clientY - gridTouch > 110 && e.currentTarget.scrollTop <= 0) newMix();
  gridTouch = null;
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
    $('savedList').replaceChildren(el('div', { className: 'empty', innerHTML: ICON.saved + `<b>${t('Keep a little inspiration')}</b>${t('Save a video from your feed to find it here.')}` }));
    return;
  }
  $('savedList').replaceChildren(el('div', { className: 'box' }, ...store.saved.map(video => {
    const remove = el('button', { className: 'marked', innerHTML: ICON.saved, onclick: () => { toggleSaved(video); drawSavedPage(); } });
    remove.setAttribute('aria-label', t('Remove from Saved'));
    return el('div', { className: 'item' }, el('button', { onclick: () => openFrom('saved', video) }, el('img', { alt: '', loading: 'lazy', src: smallPicture(video) }),
      el('div', { className: 'text' }, el('b', { textContent: video.title }), el('span', { textContent: video.creator }))), remove);
  })));
}

// ---------- Settings ----------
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
  const counts = [];
  const topics = KIDS ? box(...Object.entries(TITLES).map(([topic, title]) => check(title, isOn(topic), input => {
    setTopic(topic, input.checked);
    input.checked = isOn(topic);
    feedStale = true;
    explored = [];
    exploreTopic = null;
  }))) : box(...GROUPS.map(name => {
    const count = el('span'), draw = () => { count.textContent = t('{a} of {b} on', onIn(name), Object.keys(TOPICS[name]).length); };
    draw();
    counts.push(draw);
    return el('details', {}, el('summary', {}, el('div', {}, el('b', { textContent: capital(name) }), count)),
      ...Object.keys(TOPICS[name]).map(topic => check(TITLES[topic], isOn(topic), input => {
        setTopic(topic, input.checked);
        input.checked = isOn(topic);
        feedStale = true;
        draw();
      })));
  }));
  const setAll = on => () => {
    for (const topic of Object.keys(TITLES)) setTopic(topic, on);
    for (const input of topics.querySelectorAll('input')) input.checked = on;
    for (const draw of counts) draw();
    feedStale = true;
    explored = [];
    exploreTopic = null;
  };
  const allOrNone = el('div', { className: 'both' }, el('button', { textContent: t('Select all'), onclick: setAll(true) }), el('button', { textContent: t('Clear all'), onclick: setAll(false) }));
  const filter = el('select', { onchange: () => { store.strictness = filter.value; feedStale = true; persist(); } },
    ...Object.keys(MINIMUM).map(name => el('option', { value: name, textContent: capital(name), selected: name === store.strictness })));
  const channels = new Set(all.map(v => v.channel)).size;
  const reset = el('button', { className: 'line red', textContent: t('Reset what it has learned'), onclick: () => openSheet(t('Forget your likes, “Not for me” choices and hidden creators? Saved videos stay.'), null,
    [t('Reset'), () => { Object.assign(store, { liked: [], hidden: [], blocked: [], taste: { creators: {}, topics: {}, words: {} } }); feedStale = true; persist(); }], [t('Cancel'), () => {}]) });
  const report = el('button', { className: 'line', textContent: t('Copy test report'), onclick: async () => {
    const text = log.join('\n');
    try { await navigator.clipboard.writeText(text); report.textContent = t('Copied'); } catch { openSheet(t('Test report'), text, [t('Close'), () => {}]); }
  } });
  // Each name is shown in both languages, so the way back can always be read.
  const switches = [heading(t('Language and kids mode')), box(check(AR ? 'العربية · Arabic' : 'Arabic · العربية', AR, input => switchTo('fikragram-lang', input.checked ? 'ar' : 'en'))),
    ...(AR ? [foot(t('Turn this off to go back to English. Your English topics and saves are still there.'))] : [foot('يحوّل القوائم والقنوات والفيديوهات إلى العربية. Turns the menus, channels and videos Arabic.')]),
    box(check(t('Kids mode'), KIDS, input => switchTo('fikragram-mode', input.checked ? 'kids' : 'all')))];
  if (KIDS) {
    page.replaceChildren(el('h1', { textContent: t('Grown-ups') }),
      heading(t('Topics for your child')), allOrNone, topics, foot(t('{a} videos from {b} children’s channels. Titles with unsuitable words and obvious adverts are left out, but nobody has watched every video, so look in now and then.', all.length, channels)),
      heading(t('Playing')), box(setting(t('Play as I swipe'), 'autoplay'), setting(t('Subtitles (CC)'), 'captions', () => { if (ready) applyCaptions(); }), reset),
      foot(t('Videos play in YouTube’s player, and its logo can open YouTube. To keep your child in Fikragram, use Guided Access: iPhone Settings → Accessibility → Guided Access.')),
      ...switches, foot(t('Turn this off to go back to your own Fikragram. Your topics and saves are still there.')));
    return;
  }
  page.replaceChildren(el('h1', { textContent: t('Settings') }),
    heading(t('Your topics')), allOrNone, topics, foot(t('Your feed comes from {a} hand-picked YouTube channels.', channels)),
    heading(t('What counts as useful')), box(el('label', {}, t('Usefulness filter'), filter), reset),
    foot(t('Educational and creative videos score higher; clickbait scores lower. Scores come from the title and description, not from watching the video. “More like this” and “Not for me” change what comes next.')),
    heading(t('Playing')), box(setting(t('Play as I swipe'), 'autoplay'), setting(t('Subtitles (CC)'), 'captions', () => { if (ready) applyCaptions(); }),
      setting(t('Hide watched videos on refresh'), 'hideWatched', () => { feedStale = true; })),
    ...switches, foot(t('Learning videos made for children, with their own topics and favourites. Leaving kids mode takes a times table question.')),
    heading(t('About')), box(report),
    foot(t('Videos haven’t been fact-checked. Health videos are general information, not medical advice. Your choices and saves stay on this phone. YouTube receives requests when videos load.')));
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
  if (KIDS) return openSheet(video.title, `${video.creator}\n${TITLES[video.topic]}`, [t('Close'), () => {}]);
  openSheet(video.title, `${video.creator}\n${TITLES[video.topic]} · ${t('Useful {a}', video.score)}${video.text ? `\n\n${video.text}` : ''}`, [t('Open on YouTube'), watchURL(video)], [t('Close'), () => {}]);
}
function openMenu(video) {
  const liked = store.liked.includes(video.id);
  openSheet(video.title, null,
    [liked ? t('Undo “More like this”') : t('More like this'), () => { learn(video, toggle(store.liked, video.id) ? 1 : -1); reorderUpcoming(); persist(); }],
    [store.captions ? t('Turn subtitles off') : t('Turn subtitles on'), () => { store.captions = !store.captions; applyCaptions(); persist(); }],
    [t('Not for me'), () => {
      if (store.liked.includes(video.id)) { toggle(store.liked, video.id); learn(video, -1); }
      store.hidden.push(video.id);
      learn(video, -1);
      reorderUpcoming(); persist(); dropRemoved();
    }],
    ...(KIDS ? [] : [[t('Hide this creator'), () => { store.blocked.push(video.channel); persist(); dropRemoved(); }],
      [t('Open on YouTube'), watchURL(video)]]), [t('Cancel'), () => {}]);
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
  if (KIDS && document.hidden) { if (sheet.open) sheet.close(); if (tab === 'settings') { tab = 'feed'; drawTab(); } }
  if (document.hidden) { leftAt = Date.now(); wasPlaying = playing && !ourPause && (!scrubber || Date.now() - scrubberAt < 1500); // The phone pauses videos itself just before this.
    pausePlayer(); saveNow(); return; }
  // Every return brings new videos. Only a glance of a few seconds keeps your place.
  if (Date.now() - leftAt > 10000) { if (tab === 'feed') refreshFeed(); else { feedStale = true; if (wasPlaying) start(); } } else if (wasPlaying || !loaded) start();
});

if (KIDS) document.querySelector('meta[name=theme-color]').content = '#fff4d6';
$('savedTitle').textContent = TABS.saved;
if (AR) {
  for (const id of ['status', 'inFeed', 'addTopic', 'gridEmpty']) $(id).textContent = t($(id).textContent);
  for (const node of document.querySelectorAll('[aria-label]')) node.setAttribute('aria-label', t(node.getAttribute('aria-label')));
}
drawChips();
download().then(() => {
  buildFeed();
  drawTab();
  const api = el('script', { src: 'https://www.youtube.com/iframe_api' });
  api.onerror = () => note('YouTube player did not load');
  document.head.append(api);
}).catch(() => { $('status').textContent = t('The videos didn’t load. Close this page and open it again.'); });
