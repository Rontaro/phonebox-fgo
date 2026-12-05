  // ---- FGO NA data straight from Atlas Academy (api.atlasacademy.io, CORS open), no server of your own.
  // A Custom HTML widget runs in a sandboxed frame with no storage, so everything is kept in memory for as long as the
  // frame lives (until the panel rebuilds its layout): servants for 7 days, an event's details for good, the weekly
  // master missions until they end. A full refresh is about 180 KB gzipped, every REFRESH_H hours.
  const ATLAS = 'https://api.atlasacademy.io';
  const REFRESH_H = 6;
  const EV_TYPES = new Set(['eventQuest', 'combineCampaign', 'svtequipCombineCampaign', 'questCampaign', 'warBoard', 'raid',
    'mcCampaign', 'bulletinBoard', 'loginCampaign']);
  const atlas = (path, ms) => {
    const c = new AbortController(), t = setTimeout(() => c.abort(), ms || 30000);
    return fetch(ATLAS + path, { signal: c.signal })
      .then((r) => { if (!r.ok) throw new Error(r.status + ' ' + path); return r.json(); })
      .finally(() => clearTimeout(t));
  };
  // the game's text has colour tags ([FFFF00] ... [-]): dropped
  const norm = (s) => String(s || '').replace(/\[[0-9A-Fa-f]{6}\]|\[-\]/g, '').split(/\s+/).filter(Boolean).join(' ');
  // cut at a word, not in the middle of one
  const cut = (s, n) => s.length <= n ? s : s.slice(0, n).replace(/\s+\S*$/, '') + '…';
  const mem = { svts: null, svtsAt: 0, events: new Map(), mm: null };

  const servants = async () => {
    if (!mem.svts || Date.now() - mem.svtsAt > 7 * 864e5) {
      const list = await atlas('/export/NA/basic_servant.json', 60000);
      mem.svts = new Map(list.map((s) => [s.id, s])); mem.svtsAt = Date.now();
    }
    return mem.svts;
  };
  // name, class, rarity, face; the first ascension art follows a fixed address (the page falls back to the face)
  // (overwriteName: the name the game shows now, e.g. once a true name is revealed)
  const servant = (map, id) => { const s = map.get(id); return s ? { n: s.overwriteName || s.name, cl: s.className, r: s.rarity, face: s.face,
    art: 'https://static.atlasacademy.io/NA/CharaGraph/' + id + '/' + id + 'a@1.png' } : null; };

  // rate-ups: stone summons open now or within 7 days, not the permanent ones
  const gachas = async (now, map) => {
    const out = [];
    for (const g of await atlas('/export/NA/nice_gacha.json', 60000)) {
      if (g.type !== 'stone' || g.closedAt <= now || g.openedAt > now + 7 * 86400 || g.closedAt - now > 90 * 86400) continue;
      out.push({ id: g.id, n: norm(g.name), s: g.openedAt, e: g.closedAt,
        img: 'https://static.atlasacademy.io/NA/SummonBanners/img_summon_' + g.imageId + '.png',
        sv: (g.featuredSvtIds || []).slice(0, 4).map((i) => servant(map, i)).filter(Boolean) });
    }
    return out.sort((a, b) => (a.s > now) - (b.s > now) || a.e - b.e);
  };

  const eventDetail = async (id, map) => {
    if (mem.events.has(id)) return mem.events.get(id);
    const d = await atlas('/nice/NA/event/' + id, 30000);
    // all of them: a "servant of your choice" event lists dozens. Their join messages repeat one text, so with more
    // than 4 only the first keeps its own.
    const sv = [], seen = new Set(), list = d.svts || [];
    for (const x of list) {
      if (seen.has(x.svtId)) continue;
      seen.add(x.svtId);
      const s = servant(map, x.svtId);
      if (!s || sv.some((y) => y.n === s.n)) continue;   // the same servant can be listed under two ids
      if (x.joinMessage && (sv.length === 0 || list.length <= 4)) s.msg = cut(norm(x.joinMessage), 600);
      sv.push(s);
    }
    const det = norm(d.detail);
    const row = { b: d.banner || d.noticeBanner, ic: d.icon, dt: det && det !== norm(d.name) ? cut(det, 600) : undefined,
      shop: (d.shop || []).length, mis: (d.missions || []).length, lot: !!(d.lotteries || []).length,
      pts: !!((d.pointGroups || []).length || (d.pointBuffs || []).length), tow: !!(d.towers || []).length,
      wb: !!(d.warBoards || []).length, sv: sv.length ? sv : undefined };
    mem.events.set(id, row);
    return row;
  };

  const events = async (now, map) => {
    const list = await atlas('/export/NA/basic_event.json', 30000);
    // running or announced, not the permanent ones (main story, interludes: they end in years)
    const pick = list.filter((e) => e.endedAt > now && e.startedAt < now + 14 * 86400 && e.endedAt - now < 120 * 86400 && EV_TYPES.has(e.type))
      .sort((a, b) => a.endedAt - b.endedAt);
    const names = new Set(), out = [];
    for (const e of pick) {
      const name = norm(e.name);
      if (e.type === 'questCampaign' && names.has(name)) continue;   // many "AP Cost 1/2" rows: one is enough
      names.add(name);
      const row = { id: e.id, n: name, ty: e.type, s: e.startedAt, e: e.endedAt };
      if (e.type === 'eventQuest' || e.type === 'warBoard' || e.type === 'raid') {
        try { Object.assign(row, await eventDetail(e.id, map)); } catch (ex) { console.warn('fgo event ' + e.id, ex); }
      }
      out.push(row);
    }
    return out;
  };

  const weekly = async (now) => {
    if (mem.mm && mem.mm.e > now) return mem.mm;
    const week = (await atlas('/export/NA/nice_master_mission.json', 60000))
      .find((m) => m.id >= 100000 && m.id < 200000 && m.startedAt <= now && now <= m.endedAt);
    mem.mm = week ? { e: week.endedAt, l: week.missions.map((x) => norm(x.detail)) } : null;
    return mem.mm;
  };

  // full: events, master missions and rate-ups (the page); otherwise the rate-ups only (the Home tile)
  const fgoState = async (full) => {
    const now = Date.now() / 1000, map = await servants();
    const ga = await gachas(now, map);
    if (!full) return { ga, at: Math.floor(now) };
    const [ev, mm] = await Promise.all([events(now, map), weekly(now).catch((ex) => { console.warn('fgo master missions', ex); return null; })]);
    return { ev, mm, ga, at: Math.floor(now) };
  };

  // calls show(state) now and after every refresh; a failed refresh is tried again in 10 minutes
  const fgoLive = (full, show, fail) => {
    const go = () => fgoState(full).then((s) => { show(s); setTimeout(go, REFRESH_H * 3600e3); },
      (ex) => { console.warn('fgo', ex); if (fail) fail(ex); setTimeout(go, 600e3); });
    go();
  };
