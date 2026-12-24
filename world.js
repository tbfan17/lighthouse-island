// The whole island as a pure function of time. Nothing is ever saved.
// ms: a real instant. tz: Date#getTimezoneOffset() minutes. The island sits at 57°N on your meridian.
const World = (() => {
  const { sin, cos, tan, asin, atan2, PI, floor, max, min, round, pow } = Math;
  const R = PI / 180, LAT = 57 * R, HOUR = 36e5, DAY = 864e5;
  const clamp = (x, a = 0, b = 1) => max(a, min(b, x));
  const smooth = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };

  function hash(seed, n) {
    let h = Math.imul(seed + 0x9e37, 0x85ebca6b) ^ Math.imul(n | 0, 0xc2b2ae35);
    h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
    h = Math.imul(h ^ (h >>> 12), 0x297a2d39);
    return ((h ^ (h >>> 15)) >>> 0) / 4294967296;
  }
  function noise(seed, x) {
    const i = floor(x), f = x - i, u = f * f * (3 - 2 * f);
    return hash(seed, i) * (1 - u) + hash(seed, i + 1) * u;
  }

  // Low-precision solar and lunar positions. Good to a fraction of a degree for the sun, a degree or so for the moon.
  function sky(ms, tz) {
    const d = ms / DAY - 10957.5, e = 23.4397 * R, lng = -tz / 4;
    const M = (357.5291 + 0.98560028 * d) * R;
    const sunL = M + (1.9148 * sin(M) + 0.02 * sin(2 * M)) * R + 102.9372 * R + PI;
    const mm = (134.963 + 13.064993 * d) * R;
    const moonL = (218.316 + 13.176396 * d + 6.289 * sin(mm)) * R;
    const moonB = 5.128 * R * sin((93.272 + 13.22935 * d) * R);
    const sidereal = (280.16 + 360.9856235 * d + lng) * R;
    const place = (l, b) => {
      const dec = asin(sin(b) * cos(e) + cos(b) * sin(e) * sin(l));
      const H = sidereal - atan2(sin(l) * cos(e) - tan(b) * sin(e), cos(l));
      return { alt: asin(sin(LAT) * sin(dec) + cos(LAT) * cos(dec) * cos(H)) / R,
               az: atan2(sin(H), cos(H) * sin(LAT) - tan(dec) * cos(LAT)) / R }; // from south, west positive
    };
    const phase = (((moonL - sunL) / (2 * PI)) % 1 + 1) % 1; // 0 new, .5 full
    return { sun: place(sunL, 0), moon: { ...place(moonL, moonB), phase, lit: (1 - cos(phase * 2 * PI)) / 2 }, sidereal };
  }

  const winter = h => cos(2 * PI * (h / 24 - 15) / 365.2425); // 1 mid-January, -1 mid-July
  const front = h => 0.6 * noise(1, h / 53) + 0.4 * noise(2, h / 17);
  function weather(h) { // h: local hours since 1970
    const w = winter(h), f = front(h);
    const cloud = smooth(0.25, 0.7, 0.7 * f + 0.3 * noise(3, h / 9));
    const temp = 8 - 6.5 * w + 1.8 * cos(2 * PI * ((h % 24) - 14) / 24) * (1 - 0.6 * cloud) + (noise(4, h / 70) - 0.5) * 11;
    return {
      cloud, temp, front: f,
      wind: clamp(pow(f, 1.6) * 11 + 1.2 * w, 0, 11),
      dir: ['S', 'SW', 'SW', 'W', 'W', 'NW', 'N', 'NE', 'E', 'SE'][floor(noise(7, h / 40) * 10)],
      precip: smooth(0.52, 0.8, f) * smooth(0.25, 0.6, noise(5, h / 5)),
      fog: smooth(0.62, 0.85, noise(6, h / 11)) * smooth(0.5, 0.3, f),
    };
  }
  function lying(h) { // snow on the ground: replay the last five days
    let s = 0;
    for (let i = 120; i >= 0; i -= 3) {
      const w = weather(h - i);
      s = clamp(s + (w.temp < 1.5 ? w.precip * 0.35 : -0.04 * (w.temp - 1)));
    }
    return s;
  }

  const localHours = (ms, tz) => (ms - tz * 6e4) / HOUR;
  const dayOf = (ms, tz) => floor(localHours(ms, tz) / 24);
  const dateOf = day => new Date(day * DAY);
  const yearStart = y => Date.UTC(y, 0, 1) / DAY;

  // Supply boat: due every 14 days, lands on the first day the sea allows.
  function boat(day) {
    const y = dateOf(day).getUTCFullYear(), n = day - yearStart(y) - 4;
    if (n < 0 || n >= 26 * 14) return { state: 'none' };
    const k = floor(n / 14), due = day - (n % 14);
    let landed = due;
    while (landed < due + 13 && weather(landed * 24 + 12).wind >= 5.5) landed++;
    return { k: k + 1, late: landed - due, state: day < landed ? 'waiting' : day === landed ? 'in' : 'gone' };
  }

  // One move a boat, one game a year.
  const GAME = `e4 e5 f4 exf4 Bc4 Qh4+ Kf1 b5 Bxb5 Nf6 Nf3 Qh6 d3 Nh5 Nh4 Qg5 Nf5 c6 g4 Nf6 Rg1 cxb5 h4 Qg6 h5 Qg5
    Qf3 Ng8 Bxf4 Qf6 Nc3 Bc5 Nd5 Qxb2 Bd6 Bxg1 e5 Qxa1+ Ke2 Na6 Nxg7+ Kd8 Qf6+ Nxf6 Be7#`.split(/\s+/);
  const ASIDE = {
    1: 'New year, new game. It is the same game every year. Neither of us has mentioned it.',
    2: 'He has offered me a pawn. I have taken the pawn. This is how it starts.',
    5: 'I have his bishop on the run.',
    11: 'He has left the bishop where I can take it, so I have taken it.',
    15: 'My queen has been moved five times and is tired.',
    17: 'I am winning. I want that written down somewhere.',
    18: 'He is giving me both rooks. I looked at the board through supper for the reason.',
    19: 'I have both rooks. I have nearly everything. Something is wrong.',
    20: 'I see it now.',
    22: 'His queen, for nothing. He has pressed the envelope very flat.',
  };
  function boatEntry(b) {
    const late = b.late > 1 ? `Boat in, ${b.late} days late. ` : 'Boat in. ';
    if (b.k > 23) return late + ['No move in the bag, the game being over. Isbister sent a jar of plums instead.',
      'Isbister writes that he has set his pieces up again already. I have not. I like to look at how it ended.',
      'Oranges, lamp wick, a cake from the harbour office with the name of the previous keeper on it. Good cake.'][b.k - 24];
    const w = GAME[2 * b.k - 2], r = GAME[2 * b.k - 1];
    if (!r) return `${late}Isbister plays ${b.k}. ${w} That is mate, with three pieces left to him and almost all of mine still standing there watching. I laughed out loud and frightened the cat.`;
    return `${late}Isbister plays ${b.k}. ${w}. I sent back ${r}. ${ASIDE[b.k] || ''}`.trim();
  }

  // Small days. A line with a condition waits for weather it is true in. n: noon weather, w: 1 midwinter, -1 midsummer.
  const calm = n => n.wind < 3.5, clearish = n => n.fog < 0.2 && n.precip < 0.1 && n.cloud < 0.7;
  const SMALL = [
    ['Purser brought a feather in and left it in my left boot. Always the left.'],
    ['Wound the clockwork twice, having forgotten the first time. It did not mind.'],
    ['Counted the stairs again. One hundred and eight. They have never once been otherwise, but I count them.'],
    ['A bottle came ashore with no message in it, only a cork put in with great care.'],
    ['Polished the lens. It takes four hours, and then for a moment you cannot see that it is there.'],
    ['A trawler sounded twice in passing. I flew the flag back. We have done this for years and I do not know a single face aboard.', n => n.wind < 6],
    ['Mended the gate. There is nothing on this island for a gate to keep in or out. It is a good gate.'],
    ['Purser sat by the door until I opened it, looked at the weather, and held me responsible.', n => n.precip > 0.1 || n.wind > 5],
    ['Read the 1911 log over supper. That keeper also had trouble with the third hinge.'],
    ['Nothing to report. I have checked, and it really was a whole day of it.', calm],
    ['Found my other glove. It was on the hand of the scarecrow, where I had evidently decided it should be.'],
    ["Could see Isbister's light after supper, small and exactly on time.", clearish],
    ["Could not see Isbister's light. It will have been there.", n => n.fog > 0.3 || n.precip > 0.25],
    ['Baked. The first loaf was for the gulls, though that was not the plan when it went in.'],
    ['The relief office asks if anything is needed. I wrote "no" and then, so as not to seem short, "thank you".'],
    ['Painted the north railing. The south one now looks terrible.', n => clearish(n) && n.temp > 5],
    ['A seal watched me hang the washing out. It stayed until the last peg.', n => clearish(n) && n.wind < 6],
    ['Fog all day. Rang the bell on the quarter hours. Around three, something large out there breathed out, and went on.', n => n.fog > 0.4],
    ['Wrote a letter, and will have to wait to find out whether I still agree with it by the time the boat comes.'],
    ['Rain in at the landing window. Moved the bucket. Purser moved the bucket back.', n => n.precip > 0.25 && n.temp >= 1.5],
    ['Dropped a spoon down the tower. It took its time and hit nearly everything.'],
    ['Lay on the gallery and looked up until the tower seemed to be falling. It is only the clouds going over.', n => n.cloud > 0.2 && n.cloud < 0.7 && n.wind < 6],
    ['Tuned the wireless and got eleven seconds of a dance band from somewhere. Purser left the room.'],
    ['Oiled the third hinge. Silence. Found I missed it.'],
    ['Geese over, very high, all talking.', n => clearish(n)],
    ['Learned a knot from the book. Cannot now undo the book.'],
    ['Walked round the island. Then walked round it the other way, for the views.', n => n.wind < 6 && n.precip < 0.1],
    ['Sorted the nail tin by length. It was that sort of afternoon, and I recommend it.'],
    ['Snow lying. One set of tracks to the landing and back, mine, and one set beside it, Purser\'s, stopping where he thought better of it.', n => n.precip > 0.25 && n.temp < 1.5],
    ['Ice inside the lantern-room glass, in ferns. Had to scrape it off for the light\'s sake. Took my time.', n => n.temp < 1],
    ['Purser has moved into the oven. It is off. I check now.', (n, w) => w > 0.3],
    ['Burned the broken chair. It gave more comfort tonight than it ever did as a chair.', (n, w) => w > 0.3],
    ['So quiet at noon I could hear the lamp room creak as it warmed.', n => calm(n) && clearish(n)],
    ['Soup, third day. It is improving, or I am.', (n, w) => w > 0.2],
    ['Terns back on the east rocks and furious about it.', (n, w) => w < -0.3 && w > -0.9],
    ['Hardly worth lighting the lamp for so short a night. Lit it.', (n, w) => w < -0.7],
    ['Thrift out all along the south side. The whole edge of the island has gone pink.', (n, w) => w < -0.5],
    ['Swam. Brief.', (n, w) => w < -0.6 && n.wind < 4],
    ['Ate supper on the step. Purser had most of the fish and all of the step.', (n, w) => w < -0.4 && n.precip < 0.1],
    ['Sat up past ten reading without a candle.', (n, w) => w < -0.75],
  ];
  const BLOW = [
    'Spray over the lantern in the worst of it. The tower hums at this strength, one low note. I have stopped minding it.',
    'Stayed up with the lamp. It did not need me. I had the idea that it would like the company.',
    'Lost four slates and the good bucket. Saw the bucket go. It looked well.',
    'Could not hear myself think, and got a surprising amount done.',
  ];
  const peak = day => max(...[0, 3, 6, 9, 12, 15, 18].map(h => weather(day * 24 + h).wind));
  // Which line falls on which day: replay the year from the first of January, always taking the
  // longest-unused line that is true today. Cached for speed; throwing the cache away changes nothing.
  const years = new Map();
  function smallLine(day) {
    const y = dateOf(day).getUTCFullYear(), first = yearStart(y);
    if (!years.has(y)) {
      const shuffle = (list, seed) => list.map((v, i) => [hash(seed + i * 101, y), v]).sort((a, b) => a[0] - b[0]).map(x => x[1]);
      const queue = shuffle(SMALL, 43), blow = shuffle(BLOW, 44), out = [];
      for (let d = first; d < yearStart(y + 1); d++) {
        const date = dateOf(d), state = boat(d).state;
        if (FEASTS[`${date.getUTCMonth() + 1}-${date.getUTCDate()}`] || state === 'in' || state === 'waiting') continue;
        if (peak(d) > 8 && !(peak(d - 1) > 8)) { out[d - first] = blow[0]; blow.push(blow.shift()); continue; }
        const n = weather(d * 24 + 12), w = winter(d * 24);
        const [line] = queue.splice(queue.findIndex(l => !l[1] || l[1](n, w)), 1);
        out[d - first] = line[0]; queue.push(line);
      }
      years.set(y, out);
    }
    return years.get(y)[day - first];
  }
  function pick(list, seed, n) { // each line once per cycle, in a new order each time
    const len = list.length, cycle = floor(n / len);
    return list.map((v, i) => [hash(seed + i * 101, cycle), v]).sort((a, b) => a[0] - b[0])[((n % len) + len) % len][1];
  }

  const FEASTS = {
    '1-1': 'Put up the new calendar. All those empty squares, and the weather already knows what goes in them.',
    '2-29': 'An extra day. Spent it on the third hinge.',
    '12-24': 'Set a second cup out, as one does. Nobody can land here tonight and nobody is expected, but the light is on, and that is the whole idea of a light.',
    '12-25': 'Gave Purser a sardine with a ribbon on the tin. He gave me a feather, left boot. Isbister and I each put our lamps out for one second at eight o\'clock, which is against regulations and is how we say it.',
    '12-31': 'Read the year back from the first page. I remember less of it than I wrote down, and it seems to have happened all the same.',
  };

  function log(day) {
    const noon = weather(day * 24 + 12), d = dateOf(day), b = boat(day);
    const later = front(day * 24 + 20), glass = later > noon.front + 0.06 ? 'falling' : later < noon.front - 0.06 ? 'rising' : 'steady';
    const look = noon.fog > 0.4 ? 'fog' : noon.precip > 0.25 ? (noon.temp < 1.5 ? 'snow' : 'rain')
      : noon.cloud > 0.75 ? 'overcast' : noon.cloud > 0.35 ? 'broken cloud' : 'clear';
    const force = round(noon.wind), t = round(noon.temp) || 0;
    const head = `${force ? `Wind ${noon.dir} ${force}` : 'Calm'}, ${look}, ${t < 0 ? '−' + -t : t}°. Glass ${glass}.`;
    const body = [], feast = FEASTS[`${d.getUTCMonth() + 1}-${d.getUTCDate()}`];
    if (feast) body.push(feast);
    if (b.state === 'in') body.push(boatEntry(b));
    else if (b.state === 'waiting') body.push(pick(['Boat due. The sea will not have it.', 'No boat. Stood on the landing a while in case.', 'Boat turned back at the point. We waved.'], 40, day));
    if (!body.length) body.push(smallLine(day));
    return { head, body: body.join(' ') };
  }

  function at(ms, tz) {
    const h = localHours(ms, tz), s = sky(ms, tz), day = dayOf(ms, tz);
    const lamp = s.sun.alt < -0.8;
    // The log is written at nine in the evening; until then the last page is yesterday's.
    const page = h % 24 >= 21 ? day : day - 1;
    return { ...s, ...weather(h), snow: lying(h), lamp, page };
  }
  // Christmas Day, eight in the evening, one second.
  function greeting(ms, tz) {
    const d = new Date(ms - tz * 6e4);
    return d.getUTCMonth() === 11 && d.getUTCDate() === 25 && d.getUTCHours() === 20 && d.getUTCMinutes() === 0 && d.getUTCSeconds() === 0;
  }
  return { at, greeting, sky, weather, boat, log, dayOf, dateOf, GAME };
})();
if (typeof module !== 'undefined') module.exports = World;
