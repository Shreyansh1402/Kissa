// Turns the story packs in /stories/*.txt into site/stories.json (one array, one story per line).
//
// Pack format — one story per block, fields split by "|":
//   #id|Title|year[:label]|CAT|place|lat,lon[,span]|emoji|hook
//   B|emoji|headline|caption                      beat
//   V|emoji Name·desc|emoji Name·desc|caption     versus
//   H|emoji Name·desc|emoji Name·desc|caption     pact / joining
//   A|emoji Name·desc|emoji Name·desc|caption     before -> after
//   N|value|unit|caption                          counter  (=value shows it as written)
//   L|year:text;year:text|caption                 timeline
//   C|step>step>step|caption                      cause -> effect chain
//   M|[~][@span;]lat,lon,label;lat,lon,label|caption   map (~ draws a route)
//   Q|quote|who|caption                           quotation
//   P|emoji Name:role;emoji Name:role|caption     people
//   R|label:value;label:value|caption             bars
//   W|why it matters
const fs = require('fs');
const path = require('path');

const CATS = ['IN', 'SS', 'PO', 'WO', 'IR', 'GE', 'EC', 'ST', 'VE'];
// which state a story belongs to, read from its place
const STATE_RULES = [[/Uttar Pradesh|^Agra$|Fatehpur Sikri/, 'Uttar Pradesh'], [/Uttarakhand|Dehradun/, 'Uttarakhand'], [/Maharashtra|Bombay|Mumbai|^Pune$/, 'Maharashtra'], [/West Bengal|Bengal|Calcutta/, 'West Bengal'],
  [/Bihar|Pataliputra|Patna/, 'Bihar'], [/Odisha/, 'Odisha'], [/Delhi/, 'Delhi'], [/Tamil Nadu/, 'Tamil Nadu'], [/Karnataka/, 'Karnataka'], [/Kerala/, 'Kerala'], [/Gujarat/, 'Gujarat'], [/Rajasthan|^Jaipur$/, 'Rajasthan'],
  [/Haryana/, 'Haryana'], [/Punjab/, 'Punjab'], [/Himachal/, 'Himachal Pradesh'], [/Jharkhand/, 'Jharkhand'], [/Assam/, 'Assam'], [/Meghalaya/, 'Meghalaya'], [/Andhra/, 'Andhra Pradesh'], [/Madhya Pradesh/, 'Madhya Pradesh'],
  [/Telangana/, 'Telangana'], [/, Goa$/, 'Goa'], [/Chhattisgarh/, 'Chhattisgarh'], [/Sikkim/, 'Sikkim'], [/Arunachal/, 'Arunachal Pradesh'], [/Nagaland/, 'Nagaland'], [/Manipur/, 'Manipur'], [/Mizoram/, 'Mizoram'], [/Tripura/, 'Tripura'],
  [/Jammu/, 'Jammu and Kashmir'], [/Ladakh/, 'Ladakh'], [/Andaman/, 'Andaman and Nicobar'], [/Puducherry/, 'Puducherry'], [/Lakshadweep/, 'Lakshadweep']];
const facts = (ctx, raw) => raw.split(';;').map((x) => {
  const m = x.trim().match(/^(\S+)\s+(.+)$/); if (!m) { errors.push(`${ctx}: bad fact "${x}"`); return ['', '', x]; }
  const k = m[2].indexOf(': '); const lead = k > 0 && k < 48 ? m[2].slice(0, k) : '', text = lead ? m[2].slice(k + 2) : m[2];
  if (text.length > 260) warns.push(`${ctx}: fact is ${text.length} chars`);
  return [m[1], lead, text];
});
const extra = {};
const LIMIT = { title: 44, hook: 110, head: 40, cap: 250, why: 210, q: 130, opt: 46, exp: 190 };
const dir = path.join(__dirname, '..', 'stories');
const errors = [], warns = [];
const stories = [], ids = new Set();

const side = (s, ctx) => {
  const m = s.trim().match(/^(\S+)\s+(.+)$/);
  if (!m) { errors.push(`${ctx}: bad side "${s}"`); return ['', s, '']; }
  const [name, desc] = m[2].split('·').map((x) => x.trim());
  return [m[1], name, desc || ''];
};
const len = (ctx, what, s, max) => { if (what === 'caption' && s && s.includes('::')) s = s.slice(s.indexOf('::') + 2); if ((s || '').length > max) warns.push(`${ctx}: ${what} is ${s.length} chars (max ${max})`); };
const coord = (ctx, lat, lon) => { if (!(lat >= -90 && lat <= 90 && lon >= -180 && lon <= 180)) errors.push(`${ctx}: bad coordinate ${lat},${lon}`); };

for (const file of fs.readdirSync(dir).filter((f) => f.endsWith('.txt')).sort()) {
  let cur = null;
  const lines = fs.readFileSync(path.join(dir, file), 'utf8').split('\n');
  lines.forEach((raw, n) => {
    const line = raw.trim();
    if (!line || line.startsWith('//')) return;
    const ctx0 = `${file}:${n + 1}`;
    if (line[0] === '+') { const k = line.indexOf('|'); const id = line.slice(1, k).trim(); extra[id] = (extra[id] || []).concat(facts(`${file}:${n + 1}`, line.slice(k + 1))); return; }
    if (line[0] === '#') {
      const f = line.slice(1).split('|').map((x) => x.trim());
      if (f.length !== 8) { errors.push(`${ctx0}: header needs 8 fields, has ${f.length}`); cur = null; return; }
      const [id, t, yr, c, p, ll, e, h] = f;
      if (!/^[a-z0-9-]+$/.test(id)) errors.push(`${ctx0}: bad id ${id}`);
      if (ids.has(id)) errors.push(`${ctx0}: duplicate id ${id}`);
      ids.add(id);
      if (!CATS.includes(c)) errors.push(`${ctx0}: unknown category ${c}`);
      const [ys, yl] = yr.split(':');
      const y = Number(ys);
      if (!Number.isFinite(y)) errors.push(`${ctx0}: bad year ${yr}`);
      let pos = null;
      if (ll && ll !== '-') { pos = ll.split(',').map(Number); coord(ctx0, pos[0], pos[1]); }
      len(ctx0, 'title', t, LIMIT.title); len(ctx0, 'hook', h, LIMIT.hook);
      cur = { id, t, y, yl: yl || (y < 0 ? `${-y} BCE` : `${y}`), c, p, ll: pos, e, h, s: [], w: '', _ctx: ctx0 };
      stories.push(cur);
      return;
    }
    if (!cur) { errors.push(`${ctx0}: scene before any story header`); return; }
    const f = line.split('|').map((x) => x.trim());
    const k = f[0], ctx = `${ctx0} (${cur.id})`;
    const need = (n2) => { if (f.length !== n2) { errors.push(`${ctx}: ${k} needs ${n2} fields, has ${f.length}`); return false; } return true; };
    if (k === 'B') { if (need(4)) { len(ctx, 'headline', f[2], LIMIT.head); len(ctx, 'caption', f[3], LIMIT.cap); cur.s.push(['B', f[1], f[2], f[3]]); } }
    else if (k === 'V' || k === 'H' || k === 'A') { if (need(4)) { len(ctx, 'caption', f[3], LIMIT.cap); cur.s.push([k, side(f[1], ctx), side(f[2], ctx), f[3]]); } }
    else if (k === 'N') { if (need(4)) { len(ctx, 'caption', f[3], LIMIT.cap); cur.s.push(['N', f[1], f[2], f[3]]); } }
    else if (k === 'L') {
      if (need(3)) {
        const items = f[1].split(';').map((x) => { const i = x.indexOf(':'); return [x.slice(0, i).trim(), x.slice(i + 1).trim()]; });
        if (items.length < 2 || items.length > 5) errors.push(`${ctx}: timeline needs 2-5 items`);
        items.forEach((it) => { if (!it[0] || !it[1]) errors.push(`${ctx}: bad timeline item`); len(ctx, 'timeline item', it[1], 44); });
        len(ctx, 'caption', f[2], LIMIT.cap); cur.s.push(['L', items, f[2]]);
      }
    } else if (k === 'C') {
      if (need(3)) {
        const steps = f[1].split('>').map((x) => x.trim());
        if (steps.length < 2 || steps.length > 5) errors.push(`${ctx}: chain needs 2-5 steps`);
        steps.forEach((s) => len(ctx, 'chain step', s, 44));
        len(ctx, 'caption', f[2], LIMIT.cap); cur.s.push(['C', steps, f[2]]);
      }
    } else if (k === 'M') {
      if (need(3)) {
        let spec = f[1], route = false, span = null;
        if (spec[0] === '~') { route = true; spec = spec.slice(1); }
        const parts = spec.split(';').map((x) => x.trim());
        if (parts[0][0] === '@') span = Number(parts.shift().slice(1));
        const pts = parts.map((x) => { const a = x.split(','); const lat = Number(a[0]), lon = Number(a[1]); coord(ctx, lat, lon); return [lat, lon, (a.slice(2).join(',') || '').trim()]; });
        if (!pts.length || pts.length > 6) errors.push(`${ctx}: map needs 1-6 points`);
        len(ctx, 'caption', f[2], LIMIT.cap); cur.s.push(['M', { route, span, pts }, f[2]]);
      }
    } else if (k === 'Q') { if (need(4)) { len(ctx, 'quote', f[1], 150); cur.s.push(['Q', f[1], f[2], f[3]]); } }
    else if (k === 'P') {
      if (need(3)) {
        const ppl = f[1].split(';').map((x) => { const m = x.trim().match(/^(\S+)\s+([^:]+):(.+)$/); if (!m) { errors.push(`${ctx}: bad person "${x}"`); return ['', x, '']; } return [m[1], m[2].trim(), m[3].trim()]; });
        if (ppl.length < 2 || ppl.length > 4) errors.push(`${ctx}: people needs 2-4`);
        len(ctx, 'caption', f[2], LIMIT.cap); cur.s.push(['P', ppl, f[2]]);
      }
    } else if (k === 'R') {
      if (need(3)) {
        const rows = f[1].split(';').map((x) => { const i = x.lastIndexOf(':'); return [x.slice(0, i).trim(), x.slice(i + 1).trim()]; });
        rows.forEach((r) => { if (!Number.isFinite(parseFloat(r[1].replace(/[^\d.-]/g, '')))) errors.push(`${ctx}: bar value "${r[1]}" has no number`); });
        if (rows.length < 2 || rows.length > 5) errors.push(`${ctx}: bars needs 2-5 rows`);
        len(ctx, 'caption', f[2], LIMIT.cap); cur.s.push(['R', rows, f[2]]);
      }
    } else if (k === 'W') { if (need(2)) { len(ctx, 'why', f[1], LIMIT.why); cur.w = f[1]; } }
    else if (k === 'F') { cur.f = facts(ctx, line.slice(2)); }
    else if (k === '?') { /* quiz lines are no longer used */ }
    else errors.push(`${ctx}: unknown scene type "${k}"`);
  });
}

for (const id of Object.keys(extra)) { const st = stories.find((x) => x.id === id); if (!st) errors.push(`facts for unknown story ${id}`); else st.f = (st.f || []).concat(extra[id]); }
for (const s of stories) {
  if (!['WO', 'IR'].includes(s.c)) { const r = STATE_RULES.find((x) => x[0].test(s.p)); if (r) s.st = r[1]; }
  if (s.c === 'SS' && !s.st) errors.push(`${s._ctx} (${s.id}): state story without a state in its place`);
  if (s.s.length < 4 || s.s.length > 8) errors.push(`${s._ctx} (${s.id}): has ${s.s.length} scenes, want 4-8`);
  if (!s.w) errors.push(`${s._ctx} (${s.id}): missing W line`);
  delete s._ctx;
}

warns.forEach((w) => console.log('warn  ' + w));
if (errors.length) { errors.forEach((e) => console.error('ERROR ' + e)); process.exit(1); }

const out = '[\n' + stories.map((s) => JSON.stringify(s)).join(',\n') + '\n]\n';
fs.writeFileSync(path.join(__dirname, '..', 'stories.json'), out);
const per = {}; stories.forEach((s) => { per[s.c] = (per[s.c] || 0) + 1; });
const words = stories.reduce((a, s) => a + JSON.stringify(s).split(/\s+/).length, 0);
const nf = stories.filter((x) => x.f).length;
console.log(`with facts: ${nf}/${stories.length}`);
console.log(`stories.json: ${stories.length} stories, ${(out.length / 1024).toFixed(0)} KB, ~${Math.round(words / stories.length)} words each`, per);
