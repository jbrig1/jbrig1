const BASE = "https://api.the-odds-api.com/v4/sports/americanfootball_nfl/events";
const MARKETS = "player_anytime_td,player_reception_yds_alternate,player_rush_yds_alternate,player_rush_reception_yds_alternate,player_receptions_alternate";

export default async (req) => {
  const key = process.env.ODDS_API_KEY;
  if (!key) return Response.json({ error: "Add ODDS_API_KEY in Netlify, then redeploy." }, { status: 500 });
  const id = new URL(req.url).searchParams.get("event");
  if (id && !/^[a-f0-9]{32}$/.test(id)) return Response.json({ error: "Unknown game." }, { status: 400 });
  const url = id
    ? `${BASE}/${id}/odds?apiKey=${key}&regions=us&oddsFormat=american&markets=${MARKETS}`
    : `${BASE}?apiKey=${key}`;
  const r = await fetch(url);
  if (!r.ok) return Response.json({ error: `Odds feed returned ${r.status}. Check your key and remaining credits.` }, { status: 502 });
  return Response.json(await r.json(), { headers: {
    // cached to save API credits: games 1 hour, odds 3 hours
    "Netlify-CDN-Cache-Control": `public, durable, s-maxage=${id ? 10800 : 3600}`,
    "Netlify-Vary": "query=event"
  }});
};
export const config = { path: "/api/odds" };
