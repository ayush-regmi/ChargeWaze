/**
 * Readable road names for a route (P7-F17): Mapbox's road summary, e.g.
 * "I 95, I 95 North, NJTP" (one summary per leg joined with ", "), becomes
 * "Via I-95 and the New Jersey Turnpike".
 *
 * Only abbreviations that are unambiguous are expanded; everything else is
 * shown as Mapbox wrote it. Duplicate roads (same road, different direction)
 * are dropped. Nothing is guessed: no summary means no road names.
 */

/** Whole-name abbreviations, matched case-insensitively. */
const WHOLE_NAMES: Record<string, string> = {
  njtp: "New Jersey Turnpike",
  "nj tpke": "New Jersey Turnpike",
  "nj turnpike": "New Jersey Turnpike",
  qew: "Queen Elizabeth Way",
  "bw pkwy": "Baltimore-Washington Parkway",
  "bw parkway": "Baltimore-Washington Parkway",
  "pa tpke": "Pennsylvania Turnpike",
  "pa turnpike": "Pennsylvania Turnpike",
  "ny thruway": "New York State Thruway",
  "nys thruway": "New York State Thruway",
  fdr: "FDR Drive",
};

/** Trailing word abbreviations ("Garden State Pkwy" → "Garden State Parkway"). */
const SUFFIXES: Record<string, string> = {
  tpke: "Turnpike",
  tpk: "Turnpike",
  pkwy: "Parkway",
  expy: "Expressway",
  fwy: "Freeway",
  hwy: "Highway",
};

const DIRECTION = /\s+(north|south|east|west|northbound|southbound|eastbound|westbound|[nsew]b?)$/i;

/** "I 95" → "I-95", "US 15" → "US-15"; state routes ("MD 200") are left alone. */
const NUMBERED = /^(I|US)[\s-]?(\d+[A-Z]?)$/i;

/** Named roads that read as "the New Jersey Turnpike". */
const TAKES_THE = /\b(turnpike|parkway|expressway|thruway|freeway|beltway|way)$/i;

/** One road from the summary in its display form, or null for an empty part. */
export function normalizeRoad(raw: string): string | null {
  let road = raw.trim().replace(/\s+/g, " ");
  if (!road) return null;
  road = road.replace(DIRECTION, "");
  const whole = WHOLE_NAMES[road.toLowerCase()];
  if (whole) return whole;
  const numbered = NUMBERED.exec(road);
  if (numbered) return `${numbered[1].toUpperCase()}-${numbered[2].toUpperCase()}`;
  const words = road.split(" ");
  const last = SUFFIXES[words[words.length - 1].toLowerCase().replace(/\.$/, "")];
  if (last && words.length > 1) road = [...words.slice(0, -1), last].join(" ");
  return road;
}

/** The distinct roads of a Mapbox summary, in order. */
export function routeRoads(summary: string | null | undefined): string[] {
  if (!summary) return [];
  const seen = new Set<string>();
  const roads: string[] = [];
  for (const part of summary.split(",")) {
    const road = normalizeRoad(part);
    if (!road || seen.has(road.toLowerCase())) continue;
    seen.add(road.toLowerCase());
    roads.push(road);
  }
  return roads;
}

function withArticle(road: string): string {
  return TAKES_THE.test(road) && !/^the\s/i.test(road) ? `the ${road}` : road;
}

/** "A", "A and B", "A, B and C". */
function joinRoads(roads: readonly string[]): string {
  const named = roads.map(withArticle);
  if (named.length <= 1) return named.join("");
  return `${named.slice(0, -1).join(", ")} and ${named[named.length - 1]}`;
}

const MAX_ROADS = 3;

/**
 * The lead line for each route card, in the same order as `summaries`:
 * "Via I-95 and the New Jersey Turnpike", or null when a route has no
 * summary. With more than three roads, the ones that set this route apart
 * from the others are kept first, after the route's first road.
 */
export function routeHeadlines(
  summaries: readonly (string | null | undefined)[],
): (string | null)[] {
  const all = summaries.map(routeRoads);
  const others = (i: number) =>
    new Set(all.flatMap((roads, j) => (j === i ? [] : roads.map((r) => r.toLowerCase()))));
  const unique = all.map((roads, i) => {
    const other = others(i);
    return roads.filter((r) => !other.has(r.toLowerCase()));
  });

  const picked = all.map((roads, i) => {
    if (roads.length <= MAX_ROADS) return roads;
    const keep = [roads[0], ...unique[i].filter((r) => r !== roads[0])];
    for (const r of roads) if (!keep.includes(r)) keep.push(r);
    return keep.slice(0, MAX_ROADS);
  });

  return picked.map((roads) => (roads.length > 0 ? `Via ${joinRoads(roads)}` : null));
}
