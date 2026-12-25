  const LANG = 'en';         // 'en' or 'it' (add_page.py --lang)
  const REGION = 'NA';       // the game server: 'NA' or 'JP' (add_page.py --region)
  const FOLLOW = [];         // servants to follow, by name: ['Morgan', 'Oberon'] (add_page.py --follow "Morgan, Oberon")
  const IMG_PROXY = true;    // small copies of the banners through wsrv.nl (add_page.py --no-proxy turns it off)
  const STR = {
    en: { d: 'd', wd: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], from: 'from ', until: 'until ', coming: 'coming',
      summons: 'Summons', gallery: 'gallery ›', nofut: 'No future banners in the game data yet: they are added a few days before they start.',
      reset: 'daily reset', mm: 'master missions', camps: 'Campaigns', soon: 'Coming up', startsIn: 'starts in', endsIn: 'ends in',
      rateup: 'Rate-up', shop: (n) => 'Shop: ' + n + ' items', mis: (n) => 'Missions: ' + n, lot: 'Lottery (box)', pts: 'Event points',
      tow: 'Tower', wb: 'War board', evsv: 'Event servants', more: (n) => '+' + n + ' more', nodet: 'Atlas Academy has no details for this event yet: only its name, banner and dates.', camp: 'Campaign running on ' + REGION + ': it applies to the quests it covers until the end shown.',
      pickup: (s) => 'Rate-up: ' + s, card: { A: 'Arts', B: 'Buster', Q: 'Quick' }, tgt: { aoe: 'AoE', st: 'Single target', sup: 'Support' },
      attr: { human: 'Man', sky: 'Sky', earth: 'Earth', star: 'Star', beast: 'Beast' }, np: 'Noble Phantasm',
      mmTitle: "This week's master missions", mmEnd: 'end in', close: 'Close', loading: 'Loading from Atlas Academy…',
      failed: 'Atlas Academy did not answer: trying again in 10 minutes.',
      gssr: 'Guaranteed 5★ summon (GSSR)', pools: (n) => n + ' pools', gssrNote: 'Paid Saint Quartz only. The servants shown are the featured ones.',
      exp: 'Expected on NA', all: 'all ›', est: (m) => 'estimated, ± ' + m + ' days', estNote: 'Estimated from the JP server with the delay seen in the same season: not announced.',
      follow: 'Followed', none: 'nothing expected in 12 months', now: 'now', last: 'Last 24 hours' },
    it: { d: 'g', wd: ['dom', 'lun', 'mar', 'mer', 'gio', 'ven', 'sab'], from: 'dal ', until: 'fino a ', coming: 'in arrivo',
      summons: 'Evocazioni', gallery: 'galleria ›', nofut: 'Nessun banner futuro nei dati del gioco: vengono aggiunti pochi giorni prima che inizino.',
      reset: 'reset giornaliero', mm: 'master mission', camps: 'Campagne', soon: 'In arrivo', startsIn: 'inizia tra', endsIn: 'finisce tra',
      rateup: 'In rate-up', shop: (n) => 'Negozio: ' + n + ' oggetti', mis: (n) => 'Missioni: ' + n, lot: 'Lotteria (box)', pts: 'Punti evento',
      tow: 'Torre', wb: 'War board', evsv: "Servant dell'evento", more: (n) => '+' + n + ' altri', nodet: 'Atlas Academy non ha ancora dettagli su questo evento: solo nome, banner e date.', camp: 'Campagna attiva su ' + REGION + ': vale per tutte le quest a cui si applica fino alla fine indicata.',
      pickup: (s) => 'Rate-up: ' + s, card: { A: 'Arts', B: 'Buster', Q: 'Quick' }, tgt: { aoe: 'AoE', st: 'Bersaglio singolo', sup: 'Supporto' },
      attr: { human: 'Uomo', sky: 'Cielo', earth: 'Terra', star: 'Stella', beast: 'Bestia' }, np: 'Noble Phantasm',
      mmTitle: 'Master mission della settimana', mmEnd: 'finiscono tra', close: 'Chiudi', loading: 'Carico da Atlas Academy…',
      failed: 'Atlas Academy non risponde: riprovo tra 10 minuti.',
      gssr: 'Evocazione garantita 5★ (GSSR)', pools: (n) => n + ' pool', gssrNote: 'Solo con Saint Quartz a pagamento. I servant mostrati sono quelli in evidenza.',
      exp: 'Previsti su NA', all: 'tutti ›', est: (m) => 'stima, ± ' + m + ' giorni', estNote: 'Stima dal server JP con il ritardo visto nella stessa stagione: non annunciato.',
      follow: 'Seguiti', none: 'niente di previsto in 12 mesi', now: 'adesso', last: 'Ultime 24 ore' },
  };
  const T = STR[LANG] || STR.en;
  // a resized copy (wsrv.nl, public image resizer) for small tiles; the original when that fails or the proxy is off
  const small = (u, w) => u && IMG_PROXY ? 'https://wsrv.nl/?url=' + encodeURIComponent(String(u).replace(/^https?:\/\//, '')) + '&w=' + (w || 520) + '&output=webp&q=80' : (u || '');
  // a picture that fails: its fallback (data-orig) if it has one, else hidden (Atlas Academy lacks a few event banners)
  document.addEventListener('error', (e) => { const im = e.target; if (im.tagName !== 'IMG') return;
    if (im.dataset.orig && im.src !== im.dataset.orig) im.src = im.dataset.orig; else im.style.display = 'none'; }, true);
  const left = (t) => { const s = Math.max(0, t - Date.now() / 1000), d = Math.floor(s / 86400), h = Math.floor(s % 86400 / 3600), m = Math.floor(s % 3600 / 60);
    return d ? d + T.d + ' ' + h + 'h' : h ? h + 'h ' + m + 'm' : m + 'm'; };
  // an estimate has no hour; the year only when it is not this one
  const dateOnly = (t) => { const d = new Date(t * 1000); return d.getDate() + '/' + (d.getMonth() + 1) + (d.getFullYear() !== new Date().getFullYear() ? '/' + d.getFullYear() : ''); };
  const day = (t) => { const d = new Date(t * 1000); return T.wd[d.getDay()] + ' ' + d.getDate() + '/' + (d.getMonth() + 1) + ' ' +
    String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); };
