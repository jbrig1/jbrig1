// ESPN's feed is unofficial and can change without notice
const SITE = "https://site.api.espn.com/apis/site/v2/sports/football/nfl/teams";
const LOG = "https://site.web.api.espn.com/apis/common/v3/sports/football/nfl/athletes";
const get = async u => { const r = await fetch(u); if (!r.ok) throw Error("ESPN " + r.status); return r.json(); };
const norm = s => s.toLowerCase().replace(/\b(jr|sr|ii|iii|iv)\b/g, "").replace(/[^a-z]/g, "");
const KEYS = ["receptions","receivingYards","rushingYards","receivingTouchdowns","rushingTouchdowns"];

function games(log) {
  return (log.seasonTypes || []).flatMap(t => t.categories || []).flatMap(c => c.events || []).map(e => {
    const info = log.events?.[e.eventId] || {};
    const g = { date: info.gameDate, opp: info.opponent?.id };
    KEYS.forEach(k => { const i = log.names.indexOf(k); g[k] = i < 0 ? 0 : Number(e.stats[i]) || 0; });
    return g;
  }).filter(g => g.date).sort((a, b) => b.date.localeCompare(a.date));
}

export default async (req) => {
  const q = new URL(req.url).searchParams;
  const names = (q.get("names") || "").split("|").slice(0, 30).map(norm);
  try {
    const teams = (await get(SITE)).sports[0].leagues[0].teams.map(t => t.team);
    const pair = [q.get("away"), q.get("home")].map(n => teams.find(t => t.displayName === n));
    if (pair.some(t => !t)) throw Error("Team not found");
    const now = new Date(), season = now.getFullYear() - (now.getMonth() < 2 ? 1 : 0);
    const out = {};
    await Promise.all(pair.map(async (team, i) => {
      const roster = (await get(`${SITE}/${team.id}/roster`)).athletes.flatMap(g => g.items);
      await Promise.all(roster.filter(a => names.includes(norm(a.displayName))).map(async a => {
        try {
          const [cur, prev] = await Promise.all([season, season - 1].map(y => get(`${LOG}/${a.id}/gamelog?season=${y}`).then(games).catch(() => [])));
          const opp = pair[1 - i];
          out[norm(a.displayName)] = { last: cur.slice(0, 5), vs: [...cur, ...prev].filter(g => g.opp === opp.id).slice(0, 3),
            opp: opp.abbreviation, status: a.injuries?.[0]?.status || "" };
        } catch {}
      }));
    }));
    return Response.json(out, { headers: { "Netlify-CDN-Cache-Control": "public, durable, s-maxage=10800", "Netlify-Vary": "query" } });
  } catch (e) { return Response.json({ error: e.message }, { status: 502 }); }
};
export const config = { path: "/api/stats" };
