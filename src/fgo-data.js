  // ---- FGO data (REGION: NA or JP) straight from Atlas Academy (api.atlasacademy.io, CORS open), no server of your own.
  // A Custom HTML widget runs in a sandboxed frame with no storage, so everything is kept in memory for as long as the
  // frame lives (until the panel rebuilds its layout): servants for 7 days, an event's details and a servant's Noble
  // Phantasm for good, the weekly master missions until they end. A full refresh is about 180 KB gzipped on NA, every
  // REFRESH_H hours. JP uses Atlas Academy's English names where it has them (servants, most events and campaigns).
  const ATLAS = 'https://api.atlasacademy.io';
  const STATIC = 'https://static.atlasacademy.io/' + REGION;
  const REFRESH_H = 6;
  const EV_TYPES = new Set(['eventQuest', 'combineCampaign', 'svtequipCombineCampaign', 'questCampaign', 'warBoard', 'raid',
    'mcCampaign', 'bulletinBoard', 'loginCampaign']);
  const EN = REGION === 'JP' ? '_lang_en' : '';   // JP exports with English names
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
  const japanese = (s) => /[぀-ヿ㐀-鿿＀-￯]/.test(s || '');
  const mem = { svts: null, svtsAt: 0, jp: null, jpAt: 0, exp: null, events: new Map(), nps: new Map(), mm: null };

  const servants = async () => {
    if (!mem.svts || Date.now() - mem.svtsAt > 7 * 864e5) {
      const list = await atlas('/export/' + REGION + '/basic_servant' + EN + '.json', 60000);
      mem.svts = new Map(list.map((s) => [s.id, s])); mem.svtsAt = Date.now();
    }
    return mem.svts;
  };
  // name, class, rarity, attribute, max ATK / HP, face; the first ascension art follows a fixed address (the page falls
  // back to the face). overwriteName: the name the game shows now (e.g. before a true name is revealed)
  const servant = (map, id) => { const s = map.get(id); return s ? { id, n: s.overwriteName || s.name, cl: s.className, r: s.rarity,
    at: s.attribute, atk: s.atkMax, hp: s.hpMax, face: s.face, art: STATIC + '/CharaGraph/' + id + '/' + id + 'a@1.png' } : null; };

  // the servant's first Noble Phantasm (id = servant id + 1, < 1 KB): card, target, name, rank; on NA also its type
  // and what it does (on JP they are only in Japanese). card: 1 Arts, 2 Buster, 3 Quick
  const noblePhantasm = async (id) => {
    if (mem.nps.has(id)) return mem.nps.get(id);
    let np = null;
    try {
      const d = await atlas('/nice/' + REGION + '/NP/' + (id + 1) + '?lang=en', 20000);
      const fs = d.functions || [], dmg = fs.find((f) => /^damageNp/.test(f.funcType));
      np = { c: ({ 1: 'A', 2: 'B', 3: 'Q' })[d.card] || '', t: dmg ? (dmg.funcTargetType === 'enemyAll' ? 'aoe' : 'st') : 'sup',
        n: /^\?+$/.test((d.name || '').trim()) ? '' : norm(d.name), rk: d.rank || '' };
      if (!japanese(d.type)) np.ty = d.type;
      if (!japanese(d.detail)) np.d = cut(norm(d.detail), 300);
    } catch (ex) { console.warn('fgo np ' + id, ex); }
    mem.nps.set(id, np);
    return np;
  };

  // rate-ups: stone summons open now or within 7 days, not the permanent ones. JP summon names are only in Japanese:
  // pk lists the featured servants' English names, for a title the page can make
  const gachas = async (now, map, withNp, all) => {
    const out = [];
    for (const g of all) {
      if (g.type !== 'stone' || g.closedAt <= now || g.openedAt > now + 7 * 86400 || g.closedAt - now > 90 * 86400) continue;
      const sv = (g.featuredSvtIds || []).slice(0, 4).map((i) => servant(map, i)).filter(Boolean);
      const name = norm(g.name);
      out.push({ id: g.id, n: name, pk: japanese(name) && sv.length ? sv.map((s) => s.n).join(', ') : undefined, s: g.openedAt, e: g.closedAt,
        img: STATIC + '/SummonBanners/img_summon_' + g.imageId + '.png', sv });
    }
    if (withNp) for (const g of out) for (const s of g.sv) { const np = await noblePhantasm(s.id); if (np) s.np = np; }
    return out.sort((a, b) => (a.s > now) - (b.s > now) || a.e - b.e);
  };

  // guaranteed summons (paid quartz): dozens of pools open together and count as one; the beginners' ones last for years
  const gssrGroups = (all) => {
    const by = new Map();
    for (const g of all) if (g.type === 'chargeStone' && g.closedAt - g.openedAt < 60 * 86400) by.set(g.openedAt, [...(by.get(g.openedAt) || []), g]);
    return [...by.values()].sort((a, b) => a[0].openedAt - b[0].openedAt);
  };
  // JP's pools have a fixed vocabulary, put in English (same as fgo-solver's src/events/pools.ts)
  const POOL = [
    [/単体攻撃宝具/g, ' Single-target NP '], [/全体攻撃宝具/g, ' AoE NP '], [/補助宝具/g, ' Support NP '],
    [/Q宝具/g, ' Quick NP '], [/A宝具/g, ' Arts NP '], [/B宝具/g, ' Buster NP '],
    [/紅/g, ' Red '], [/白/g, ' White '], [/三騎士/g, ' Saber, Archer, Lancer '], [/四騎士/g, ' Rider, Caster, Assassin, Berserker '],
    [/七騎士/g, ' Standard classes '], [/エクストラⅠ|エクストラI(?!I)/g, ' Extra I '], [/エクストラⅡ|エクストラII/g, ' Extra II '], [/エクストラ|EXTRA/g, ' Extra '],
    [/セイバー/g, ' Saber '], [/アーチャー/g, ' Archer '], [/ランサー/g, ' Lancer '], [/ライダー/g, ' Rider '],
    [/キャスター/g, ' Caster '], [/アサシン/g, ' Assassin '], [/バーサーカー/g, ' Berserker '], [/デスティニーオーダー召喚/g, 'Destiny Order '],
    [/[･・]/g, ' · '], [/[＆&]/g, ' & '], [/[()（）]/g, ' '],
  ];
  const poolName = (name) => {
    if (!/[\u3040-\u30ff\u4e00-\u9fff]/.test(name)) return (/\((.+)\)\s*$/.exec(name) || [])[1] || name.replace(/^.*?Guaranteed Summon:?\s*/, '') || name;
    let s = name.replace(/^.*福袋召喚\d*/, '').replace(/【([壱弐参肆伍陸漆捌玖])】/g, (_, n) => ' ' + ('壱弐参肆伍陸漆捌玖'.indexOf(n) + 1)).replace(/[①-⑨]/g, (n) => ' ' + ('①②③④⑤⑥⑦⑧⑨'.indexOf(n) + 1));
    for (const [re, en] of POOL) s = s.replace(re, en);
    return norm(s.replace(/\s+/g, ' ').trim()) || norm(name);
  };
  const poolsOf = (l, map) => l.map((g) => ({ n: poolName(g.name), sv: (g.featuredSvtIds || []).map((i) => servant(map, i)).filter(Boolean) }));
  const gssrNow = (now, map, all) => gssrGroups(all).filter((l) => l[0].openedAt < now + 7 * 86400 && l.some((g) => g.closedAt > now)).map((l) => ({
    gssr: true, id: l[0].id, n: T.gssr, s: l[0].openedAt, e: Math.max(...l.map((g) => g.closedAt)), sv: [], pools: poolsOf(l, map),
    img: STATIC + '/SummonBanners/img_summon_' + l[0].imageId + '.png' }));

  // ---- what NA should get in the next 12 months, from JP: a short version of fgo.rontaro.com/events (src/events/forecast.ts
  // in Rontaro/fgo-solver, where the estimate is tested against the past). NA uses JP's ids, about two years later.
  const DAY = 86400, YEAR = 365.25 * DAY;
  const median = (v) => { const s = [...v].sort((a, b) => a - b), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
  const delayFor = (start, known) => {
    for (let back = 0; back <= 2; back++) {   // the delay follows the season: ~730 days in winter, ~700 in summer
      const near = known.filter((p) => Math.abs(p.jp - (start - back * YEAR)) <= 45 * DAY).map((p) => (p.na - p.jp) / DAY);
      if (near.length < 3) continue;
      const d = median(near);
      return { d: Math.round(d), m: Math.max(10, Math.ceil(median(near.map((x) => Math.abs(x - d))) * 2)) };
    }
    return { d: 730, m: 30 };
  };
  const forecast = (now, jpE, naE, jpG, naG, map) => {
    const quest = (e) => /^(eventQuest|warBoard|raid)$/.test(e.type) && e.endedAt - e.startedAt < 60 * DAY;
    const naEv = new Map(naE.map((e) => [e.id, e.startedAt])), naGa = new Map(naG.map((g) => [g.id, g.openedAt]));
    const known = jpE.filter((e) => quest(e) && naEv.has(e.id)).map((e) => ({ jp: e.startedAt, na: naEv.get(e.id) }))
      .filter((p) => p.na - p.jp >= 600 * DAY && p.na - p.jp <= 880 * DAY);
    const est = (s) => { const x = delayFor(s, known); return { at: s + x.d * DAY, m: x.m }; };
    const evs = jpE.filter((e) => quest(e) && !naEv.has(e.id) && !/Recollection Quest|Shop|Trial Quest/i.test(e.name) &&
      (e.type !== 'eventQuest' || (e.warIds || []).length || /Anniversary/i.test(e.name))).map((e) => ({ x: 'ev', sv: [], id: e.id, n: norm(e.name), jp: e.startedAt, len: e.endedAt - e.startedAt, ...est(e.startedAt) }));
    const stones = jpG.filter((g) => g.type === 'stone'), win = (g) => g.openedAt + '-' + g.closedAt, together = new Map();
    for (const g of stones) together.set(win(g), (together.get(win(g)) || 0) + 1);
    const bans = stones.filter((g) => !naGa.has(g.id) && (g.featuredSvtIds || []).length && g.closedAt - g.openedAt < 60 * DAY).map((g) => {
      const host = evs.find((e) => g.openedAt >= e.jp && g.openedAt < e.jp + e.len);   // with its event, not on its own
      const sv = g.featuredSvtIds.map((i) => servant(map, i)).filter(Boolean);
      return { x: 'ga', id: g.id, n: T.pickup([...new Set(sv.map((s) => s.n))].join(', ')), sv, jp: g.openedAt, len: g.closedAt - g.openedAt,
        ...(host ? { at: g.openedAt + host.at - host.jp, m: host.m } : est(g.openedAt)),
        rot: /【[日週]替り】/.test(g.name) || together.get(win(g)) > 5 };   // a rotation of many banners: only for the followed servants
    });
    // the guaranteed summons follow the calendar: the date NA had for JP's one of a year earlier, plus a year
    const groups = gssrGroups(jpG), gs = groups.filter((l) => !l.some((g) => naGa.has(g.id))).map((l) => {
      const s = l[0].openedAt, before = groups.find((o) => Math.abs(s - YEAR - o[0].openedAt) <= 45 * DAY && o.some((g) => naGa.has(g.id)));
      let when = est(s);
      if (before) { const d = new Date(naGa.get(before.find((g) => naGa.has(g.id)).id) * 1000); d.setUTCFullYear(d.getUTCFullYear() + 1); when = { at: d.getTime() / 1000, m: 4 }; }
      return { x: 'gs', id: l[0].id, n: T.gssr, jp: s, len: Math.max(...l.map((g) => g.closedAt)) - s, sv: [], pools: poolsOf(l, map), ...when };
    });
    return [...evs, ...bans, ...gs].filter((x) => x.at > now - (x.x === 'ga' ? 0 : 14 * DAY) && x.at < now + 365 * DAY).sort((a, b) => a.at - b.at);
  };
  // JP's lists are ~175 KB gzipped: read once a day. On failure the last forecast stays.
  const expected = async (now, naE, naG) => {
    if (REGION !== 'NA') return [];
    if (!mem.jp || Date.now() - mem.jpAt > 864e5) {
      const [e, g, s] = await Promise.all([atlas('/export/JP/basic_event_lang_en.json', 60000), atlas('/export/JP/nice_gacha.json', 60000), atlas('/export/JP/basic_servant_lang_en.json', 60000)]);
      const old = now - 1300 * DAY;   // enough for the delay of the same season up to two years back
      mem.jp = { e: e.filter((x) => x.startedAt > old), g: g.filter((x) => x.openedAt > old), s }; mem.jpAt = Date.now();
    }
    // NA's own names where the servant is already out
    return forecast(now, mem.jp.e, naE, mem.jp.g, naG, new Map([...mem.jp.s.map((x) => [x.id, x]), ...mem.svts]));
  };

  // the followed servants: every word of the name must be there ("morgan", "altria caster"); the shortest name wins
  const words = (s) => norm(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/artoria/g, 'altria').split(/[^a-z0-9]+/).filter(Boolean);
  const followed = (ga, exp, now) => {
    const pool = new Map();
    const add = (s) => { if (!pool.has(s.id)) pool.set(s.id, s); };
    for (const s of mem.svts.values()) if (s.collectionNo > 0) add(servant(mem.svts, s.id));
    for (const x of exp) for (const s of x.sv) add(s);
    return FOLLOW.map((name) => {
      const w = words(name), hit = [...pool.values()].filter((s) => { const n = words(s.n); return w.length && w.every((y) => n.includes(y)); }).sort((a, b) => a.n.length - b.n.length)[0];
      if (!hit) return null;
      const has = (x) => x.sv.some((s) => s.id === hit.id) || (x.pools || []).some((p) => p.sv.some((s) => s.id === hit.id));
      const real = ga.filter((g) => g.e > now && has(g)).sort((a, b) => a.s - b.s), est = exp.filter((x) => x.x !== 'ev' && has(x));
      const own = real.find((g) => !g.gssr) || est.find((x) => x.x === 'ga' && !x.rot);
      const next = own || real[0] || est.find((x) => x.x === 'gs') || est[0];
      return { sv: hit, next, s: next ? next.s ?? next.at : null, e: next && next.e, m: next && next.m };
    }).filter(Boolean).sort((a, b) => (a.s ?? Infinity) - (b.s ?? Infinity));
  };

  const eventDetail = async (id, map) => {
    if (mem.events.has(id)) return mem.events.get(id);
    const d = await atlas('/nice/' + REGION + '/event/' + id + '?lang=en', 30000);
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

  const events = async (now, map, list) => {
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
    const week = (await atlas('/export/' + REGION + '/nice_master_mission.json', 60000))
      .find((m) => m.id >= 100000 && m.id < 200000 && m.startedAt <= now && now <= m.endedAt);
    mem.mm = week ? { e: week.endedAt, l: week.missions.map((x) => norm(x.detail)) } : null;
    return mem.mm;
  };

  // full: events, master missions and rate-ups with Noble Phantasms (the page); otherwise the rate-ups only (the tile)
  const fgoState = async (full) => {
    const now = Date.now() / 1000, map = await servants();
    const all = await atlas('/export/' + REGION + '/nice_gacha.json', 60000);
    // the tile needs the forecast (and so the events list) only to follow servants
    const list = full || FOLLOW.length ? await atlas('/export/' + REGION + '/basic_event' + EN + '.json', 30000) : [];
    const ga = [...await gachas(now, map, full, all), ...gssrNow(now, map, all)];
    if (full || FOLLOW.length) try { mem.exp = await expected(now, list, all); } catch (ex) { console.warn('fgo forecast', ex); }
    const exp = (mem.exp || []).filter((x) => x.at + x.len > now), fo = followed(ga, exp, now);
    if (!full) return { ga, fo, at: Math.floor(now) };
    const [ev, mm] = await Promise.all([events(now, map, list), weekly(now).catch((ex) => { console.warn('fgo master missions', ex); return null; })]);
    return { ev, mm, ga, exp, fo, at: Math.floor(now) };
  };

  // calls show(state) now and after every refresh; a failed refresh is tried again in 10 minutes
  const fgoLive = (full, show, fail) => {
    const go = () => fgoState(full).then((s) => { show(s); setTimeout(go, REFRESH_H * 3600e3); },
      (ex) => { console.warn('fgo', ex); if (fail) fail(ex); setTimeout(go, 600e3); });
    go();
  };
