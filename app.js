// USA Tour Guide: every place Roadtrip LiveRoad has captured, by state.
// The notes, Telugu translations, highlights and recorded voice are read live from Roadtrip LiveRoad
// (same site), so a note enriched there shows up here too. places.json (this repo) lists the places,
// rebuilt from the trip sheet by .github/workflows/catalog.yml.

const SHARED = location.hostname === 'suryarao.in' ? '/roadtrip-liveroad/' : 'https://suryarao.in/roadtrip-liveroad/';

// Anyone can open this, so English first unless this browser already picked a language
try { if (!localStorage.getItem('rl_lang')) LANG = 'en'; } catch (e) { LANG = 'en'; }

Object.assign(STR.en, {
    gTitle: 'USA Tour Guide', gTagline: 'Stories about the places of America, to read or hear',
    gPick: 'Pick a state', gHas: 'Has stories', gSoon: 'Coming as we travel', gStates: 'States with stories',
    gAll: 'All states', gOrder: 'Order', gAbc: 'A to Z', gRoute: 'Along the road: {r}', gFoot: 'Stories written for road trips with',
    gHomeSub: '{n} places with stories in {s} states so far. Tap a green state.', gStateSub: '{n} places · {k} with stories',
    gNone: 'No places of this kind here yet.', gNoState: 'No stories in {s} yet. They come as we travel; pick a green state.',
    gTowns: 'Towns & cities', gEvery: 'Everything', gPlaces: '{n} places', gPlay: 'Play', gStopIt: 'Stop'
});
Object.assign(STR.te, {
    gTitle: 'అమెరికా టూర్ గైడ్', gTagline: 'అమెరికాలోని ఊళ్ల కథలు, చదవండి లేదా వినండి',
    gPick: 'ఒక రాష్ట్రం ఎంచుకోండి', gHas: 'కథలు ఉన్నాయి', gSoon: 'ప్రయాణాలతో వస్తాయి', gStates: 'కథలు ఉన్న రాష్ట్రాలు',
    gAll: 'అన్ని రాష్ట్రాలు', gOrder: 'క్రమం', gAbc: 'అక్షర క్రమం', gRoute: 'దారి వెంట: {r}', gFoot: 'ఈ కథలు రోడ్ ట్రిప్‌ల కోసం రాసినవి:',
    gHomeSub: 'ఇప్పటివరకు {s} రాష్ట్రాల్లో {n} చోట్ల కథలు. ఆకుపచ్చ రాష్ట్రం నొక్కండి.', gStateSub: '{n} చోట్లు · {k} చోట్ల కథలు',
    gNone: 'ఈ రకం చోట్లు ఇక్కడ ఇంకా లేవు.', gNoState: '{s}లో ఇంకా కథలు లేవు. ప్రయాణాలతో వస్తాయి; ఆకుపచ్చ రాష్ట్రం ఎంచుకోండి.',
    gTowns: 'ఊళ్లు, నగరాలు', gEvery: 'అన్నీ', gPlaces: '{n} చోట్లు', gPlay: 'వినండి', gStopIt: 'ఆపండి'
});

const KINDS = {
    city: { one: 'City', icon: 'building-2', color: '#1f5f45' }, town: { one: 'Town', icon: 'home', color: '#2e7d5b' },
    village: { one: 'Village', icon: 'map-pin', color: '#7a9a6c' }, river: { one: 'River', icon: 'waves', color: '#1d6fa5' },
    history: { one: 'History', icon: 'castle', color: '#8a4b2a' }, museum: { one: 'Museum', icon: 'landmark', color: '#6b3fa0' },
    attraction: { one: 'Attraction', icon: 'star', color: '#e07a1f' }, fun: { one: 'Fun stop', icon: 'ferris-wheel', color: '#d1495b' },
    view: { one: 'Viewpoint', icon: 'camera', color: '#3f8f8f' }, nature: { one: 'Nature', icon: 'tree-pine', color: '#4f7f2f' }
};
const look = (k) => KINDS[k] || KINDS.attraction;
const TOWNS = ['city', 'town', 'village'];
const FILTERS = [
    { id: 'towns', label: () => T('gTowns'), kinds: TOWNS },
    { id: 'all', label: () => T('gEvery'), kinds: null },
    ...['river', 'history', 'museum', 'attraction', 'nature', 'view', 'fun'].map((k) => ({ id: k, label: () => kindName(k, look(k).one), kinds: [k] }))
];

const G = { cat: null, map: null, us: null, state: '', filter: 'towns', sort: 'abc', open: '', playing: '', leaf: null, markers: null };

const hasStory = (p) => !!(NOTES_EN[p.id] || NOTES_TE[p.id] || p.note);
const placesIn = (s) => G.cat.places.filter((p) => p.state === s);

// The shared stop tile, with a label of its own (kind and state) in place of the driving app's miles
const Tile = Object.assign(Object.create(StopTiles), {
    ctx: {
        look,
        onPlay: (p) => play(p),
        map: () => G.leaf
    },
    label: (slot, p) => (G.playing === p.id ? T('nowPlayingLabel') : `${kindName(p.kind, look(p.kind).one)} · ${G.cat.states[p.state] || p.state}`),
    update() {}
});

function play(p) {
    Voice.unlock();
    Voice.muted = false;
    if (G.playing === p.id && Voice.speaking) { Voice.stop(); G.playing = ''; renderList(); return; }
    G.playing = p.id;
    renderList();
    Voice.tell(noteFor(p), () => { if (G.playing === p.id) { G.playing = ''; renderList(); } });
}

// ---------- Home: the map ----------
function renderHome() {
    const covered = {};
    G.cat.places.forEach((p) => { if (hasStory(p)) covered[p.state] = (covered[p.state] || 0) + 1; });
    const nStory = Object.values(covered).reduce((a, b) => a + b, 0);
    $('homeSub').textContent = T('gHomeSub', { n: nStory, s: Object.keys(covered).length });
    const NS = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', '0 0 975 610');
    Object.entries(G.us).forEach(([code, s]) => {
        const path = document.createElementNS(NS, 'path');
        path.setAttribute('d', s.d);
        if (covered[code]) path.setAttribute('class', 'on');
        path.setAttribute('tabindex', '0');
        path.setAttribute('role', 'link');
        const title = document.createElementNS(NS, 'title');
        title.textContent = covered[code] ? `${s.name}: ${T('gPlaces', { n: covered[code] })}` : s.name;
        path.appendChild(title);
        path.setAttribute('aria-label', title.textContent);
        path.onclick = () => { location.hash = `#/${code}`; };
        path.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); path.onclick(); } };
        svg.appendChild(path);
    });
    Object.entries(G.us).forEach(([code, s]) => {
        if (!covered[code]) return;
        const t = document.createElementNS(NS, 'text');
        t.setAttribute('x', s.x);
        t.setAttribute('y', s.y);
        t.textContent = code;
        svg.appendChild(t);
    });
    $('usMap').innerHTML = '';
    $('usMap').appendChild(svg);

    const list = $('stateList');
    list.innerHTML = '';
    Object.keys(covered).sort((a, b) => G.us[a].name.localeCompare(G.us[b].name)).forEach((code) => {
        const b = el('button', 'state-card');
        b.type = 'button';
        const info = el('span', '');
        info.append(el('div', 'nm', G.us[code].name), el('div', 'ct', T('gPlaces', { n: covered[code] })));
        b.append(el('span', 'code', code), info);
        b.onclick = () => { location.hash = `#/${code}`; };
        list.appendChild(b);
    });
}

// ---------- One state ----------
function sortOptions(code) {
    const opts = [{ id: 'abc', label: T('gAbc') }];
    G.cat.routes.forEach((r) => {
        if (r.places.some((id) => G.byId[id] && G.byId[id].state === code)) opts.push({ id: r.id, label: T('gRoute', { r: r.name }) });
    });
    return opts;
}

function shown() {
    const f = FILTERS.find((x) => x.id === G.filter) || FILTERS[0];
    const ok = (p) => p.state === G.state && (!f.kinds || f.kinds.includes(p.kind));
    if (G.sort !== 'abc') {
        const r = G.cat.routes.find((x) => x.id === G.sort);
        if (r) return r.places.map((id) => G.byId[id]).filter((p) => p && ok(p));
    }
    return placesIn(G.state).filter(ok).sort((a, b) => a.name.localeCompare(b.name));
}

function renderState() {
    const code = G.state;
    const all = placesIn(code);
    const name = (G.us[code] && G.us[code].name) || code;
    $('stateTitle').textContent = name;
    $('stateSub').textContent = all.length ? T('gStateSub', { n: all.length, k: all.filter(hasStory).length }) : '';
    if (!all.length) {
        $('kindChips').innerHTML = '';
        $('sortSelect').parentElement.style.display = 'none';
        $('placeList').innerHTML = '';
        $('placeList').appendChild(el('p', 'no-results', T('gNoState', { s: name })));
        drawStateMap([]);
        return;
    }
    // the kind chips: only kinds this state has
    const chips = $('kindChips');
    chips.innerHTML = '';
    FILTERS.forEach((f) => {
        const n = all.filter((p) => !f.kinds || f.kinds.includes(p.kind)).length;
        if (!n) return;
        const b = el('button', 'chip', `${f.label()} ${n}`);
        b.type = 'button';
        b.setAttribute('aria-pressed', String(G.filter === f.id));
        b.onclick = () => { G.filter = f.id; G.open = ''; renderState(); };
        chips.appendChild(b);
    });
    const cur = FILTERS.find((x) => x.id === G.filter) || FILTERS[0];
    if (cur.kinds && !all.some((p) => cur.kinds.includes(p.kind))) {   // e.g. a state with parks but no towns yet
        G.filter = 'all';
        return renderState();
    }
    const sel = $('sortSelect');
    sel.parentElement.style.display = '';
    const opts = sortOptions(code);
    if (!opts.some((o) => o.id === G.sort)) G.sort = 'abc';
    sel.innerHTML = '';
    opts.forEach((o) => { const op = el('option', '', o.label); op.value = o.id; sel.appendChild(op); });
    sel.value = G.sort;
    sel.onchange = () => { G.sort = sel.value; renderList(); };
    renderList();
}

function renderList() {
    if (!G.state) return;
    const list = $('placeList');
    const items = shown();
    list.innerHTML = '';
    if (!items.length) list.appendChild(el('p', 'no-results', T('gNone')));
    items.forEach((p, i) => {
        if (p.id === G.open) {
            const t = Tile.tile('cur', p, true, { playing: G.playing ? G.byId[G.playing] : null, mile: 0 });
            const bt = t.querySelector('.stop-play span');
            if (bt && G.playing === p.id) bt.textContent = T('gStopIt');
            t.classList.add('guide-open');
            t.id = `p-${p.id}`;
            list.appendChild(t);
            return;
        }
        const k = look(p.kind);
        const row = el('div', 'place');
        row.setAttribute('role', 'button');
        row.tabIndex = 0;
        if (G.sort !== 'abc') row.appendChild(el('span', 'num', String(i + 1)));
        const dot = el('span', 'place-icon');
        dot.style.background = k.color;
        dot.appendChild(icon(topicIcon(p, k.icon)));
        const info = el('div', 'place-info');
        info.appendChild(el('div', 'place-name', p.name));
        const few = HIGHLIGHTS[p.id];
        const bits = [few ? (LANG === 'te' ? few.te || few.en : few.en) : kindName(p.kind, k.one)];
        if (p.population && !few) bits.push(LANG === 'te' ? `జనాభా ${p.population.toLocaleString('en-US')}` : `pop. ${p.population.toLocaleString('en-US')}`);
        info.appendChild(el('div', 'place-sub', bits.join(' · ')));
        row.append(dot, info);
        if (hasStory(p)) row.appendChild(el('span', 'story-dot'));
        const open = () => { G.open = p.id; history.replaceState(null, '', `#/${G.state}/${p.id}`); renderList(); focusPlace(p); };
        row.onclick = open;
        row.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(); } };
        list.appendChild(row);
    });
    drawStateMap(items);
}

// ---------- The state's map ----------
function drawStateMap(items) {
    if (!G.leaf) {
        G.leaf = L.map('stateMap', { zoomControl: true, attributionControl: false });
        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 18 }).addTo(G.leaf);
        G.markers = L.layerGroup().addTo(G.leaf);
    }
    G.markers.clearLayers();
    items.forEach((p) => {
        const k = look(p.kind);
        const m = L.circleMarker([p.lat, p.lng], { radius: p.id === G.open ? 9 : 6, color: 'white', weight: 2, fillColor: k.color, fillOpacity: 0.95 });
        m.bindTooltip(p.name);
        m.on('click', () => { G.open = p.id; history.replaceState(null, '', `#/${G.state}/${p.id}`); renderList(); scrollToOpen(); });
        m.addTo(G.markers);
    });
    const key = `${G.state}|${G.filter}|${G.sort}`;
    if (items.length && G.fitted !== key) {
        G.fitted = key;
        setTimeout(() => { G.leaf.invalidateSize(); G.leaf.fitBounds(L.latLngBounds(items.map((p) => [p.lat, p.lng])), { padding: [20, 20], maxZoom: 11 }); }, 30);
    } else if (!items.length && G.us[G.state] && G.fitted !== key) {
        G.fitted = key;
        setTimeout(() => { G.leaf.invalidateSize(); G.leaf.setView([39.5, -98.5], 4); }, 30);
    }
    const p = G.open && G.byId[G.open];
    if (p) Tile.pulseAt(p);
    else if (Tile.pulse) { Tile.pulse.remove(); Tile.pulse = null; Tile.pulseId = ''; }
}

function focusPlace(p) {
    if (G.leaf) G.leaf.panTo([p.lat, p.lng]);
}

function scrollToOpen() {
    const t = document.getElementById(`p-${G.open}`);
    if (t) t.scrollIntoView({ behavior: 'smooth', block: 'center' });
}

// ---------- Routing: #/MO and #/MO/<place id> ----------
function route() {
    const m = location.hash.match(/^#\/([A-Z]{2})(?:\/([\w-]+))?/);
    const code = m ? m[1] : '';
    show('view-home', !code);
    show('view-state', !!code);
    if (!code) {
        if (G.state) Voice.stop();
        G.state = '';
        G.playing = '';
        renderHome();
        return;
    }
    if (code !== G.state) { G.state = code; G.filter = 'towns'; G.sort = 'abc'; G.open = ''; G.fitted = ''; window.scrollTo(0, 0); }
    const pid = m[2];
    if (pid && G.byId[pid] && G.byId[pid].state === code) {
        G.open = pid;
        const p = G.byId[pid];
        const f = FILTERS.find((x) => x.id === G.filter);
        if (f.kinds && !f.kinds.includes(p.kind)) G.filter = 'all';
    }
    renderState();
    if (pid) setTimeout(scrollToOpen, 120);
}

async function init() {
    document.documentElement.lang = LANG;
    $('langSelect').value = LANG;
    $('langSelect').onchange = () => { setLang($('langSelect').value); route(); };
    applyI18n();
    try {
        const [cat, us] = await Promise.all([
            fetch(`places.json?t=${Math.floor(Date.now() / 600000)}`).then((r) => r.json()),
            fetch('us-map.json').then((r) => r.json())
        ]);
        G.cat = cat;
        G.us = us;
        G.byId = Object.fromEntries(cat.places.map((p) => [p.id, p]));
    } catch (e) {
        showError("Couldn't load the places. Check the connection and reload.");
        return;
    }
    await loadTeluguNotes(SHARED);   // notes in both languages, highlights and the recorded voice
    window.addEventListener('hashchange', route);
    route();
}

init();
