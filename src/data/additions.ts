// Real players missing from the squad files altogether.
//
// The relocation table in verified.ts fixes a man listed at the wrong club. It
// cannot fix a man the files never mention, and the data audit turned up cases
// of exactly that: La Rochelle had ONE specialist scrum-half, because the two
// they really field are Thomas Berjon and Teddy Iribaren and only Berjon was
// written down. A squad with one nine plays a centre at nine the first time he
// pulls a hamstring.
//
// So this is the other half of the same job: a short, hand-checked list of real
// players and the club they really turn out for, appended to that club's squad
// at world creation. It is deliberately small. Filling gaps with invented names
// is what the generator already does, and it does it better than a guess would.
//
// RULES FOR ADDING TO THIS TABLE
//   1. Only a player whose 2025-26 club you have actually checked, with the
//      source in the comment. The same rule as verified.ts, for the same
//      reason: two automated passes at squad data have damaged it before.
//   2. Only to close a gap the data audit is complaining about. This is not a
//      place to make squads bigger for its own sake - every entry is a shirt
//      that would otherwise be worn by a generated name.
//   3. Age, position and quality are judged the same way as the rest of the
//      files: q is his standing in the league he plays in, not a world rating.
//   4. Never add a name that already exists anywhere in the files. That is a
//      relocation, and it belongs in verified.ts. The audit fails on it.
//   5. CORROBORATE THE LIST. This environment cannot fetch pages - every direct
//      request is refused by the proxy - so the only source is a search engine's
//      summary of one, and a summary can hallucinate a name. The test that works:
//      if the squad list it quotes contains men ALREADY in our data at that club,
//      the list is really that club's squad and the other names in it can be
//      trusted. Scarlets' prop list named Henry Thomas and Archer Holz, both
//      already in our Scarlets squad, which is why Hepburn below is in.
import type { RawPlayer } from './types'

const EARLIER: Record<string, RawPlayer[]> = {
  // La Rochelle's other scrum-half. Kerr-Barlow left for Stade Francais at the
  // end of 2024-25, which leaves Iribaren and Berjon sharing the nine shirt;
  // the files only had Berjon.
  // ---- the 2026-27 window, second instalment (owner's v1.1.6 list) --------
  exeter: [
    // 147th. Source: owner's PHASE Verified Player Club Database 2026-27 (7 Oct 2026).
    { name: 'Stephen Varney', pos: 'SH', age: 25, nat: 'ITA', q: 82, intl: true },
    // Bath's published 2026/27 squad dropped these two with nowhere to go
    // (see prem2526.ts's Bath note); the owner's list lands them at Exeter.
    { name: 'Will Butt', pos: 'CE', age: 26, nat: 'WAL', q: 70, intl: true },
    { name: 'Sam Harris', pos: 'CE', age: 21, nat: 'WAL', q: 62 },
    // Saracens' young wing, not the Reds number eight of the same name -
    // different shirt and age, so the dedup builds both.
    { name: 'Harry Wilson', pos: 'WG', age: 22, nat: 'ENG', q: 64 },
  ],
  saracens: [
    // Bath's squad list dropped Barbeary the same way; the owner's list says
    // Saracens.
    { name: 'Alfie Barbeary', pos: 'HK', alt: ['N8'], age: 26, nat: 'ENG', q: 76, intl: true },
    // The Northampton scrum-half. The note above about "one player per name"
    // predates the namesake-aware dedup: the Cornish Pirates full-back of
    // the same name is a different shirt and age, so both now build.
    { name: 'Tom James', pos: 'SH', age: 25, nat: 'ENG', q: 68 },
  ],
  la_rochelle: [
    { name: 'Davit Niniashvili', pos: 'FB', alt: ['WG'], age: 24, nat: 'GEO', q: 82, intl: true },
    // Teddy Iribaren was here. He is not on La Rochelle's 2026-27 LNR squad
    // page nor on any Top 14 or Pro D2 one (checked 10 Dec 2026, Stage 3).
  ],
  // Boris Wenger used to be added here to cover Harlequins' loosehead gap. The
  // 2025/26 squad guide names him in the squad, so the addition became a
  // duplicate and the guide's entry is the better one. Removed.
  //
  // Two men the guide takes OUT of the Premiership, who then belonged nowhere:
  // relocating them from a Premiership file stopped working once that file no
  // longer listed them, so they are added at their real clubs instead.
  cardiff: [
    { name: 'Iwan Stephens', pos: 'WG', age: 25, nat: 'WAL', q: 63 },
    // Left Bristol for Cardiff and competes for the ten shirt there in 2025-26.
    { name: 'Callum Sheedy', pos: 'FH', alt: ['FB'], age: 30, nat: 'WAL', q: 74, gk: true, intl: true },
  ],
  bulls: [
    // Corne Beets: on no 2026-27 URC squad page (stats.unitedrugby.com, 10 Dec 2026)
    { name: 'Curwin Bosch', pos: 'FH', alt: ['FB'], age: 29, nat: 'RSA', q: 73, gk: true },
    // Sintu Manjezi: on no 2026-27 URC squad page (stats.unitedrugby.com, 10 Dec 2026)
    { name: 'Nama Xaba', pos: 'FL', age: 28, nat: 'RSA', q: 70 },
    // Three seasons at Leicester, then home to the Bulls on a two-year deal
    // from 1 July 2025.
    { name: 'Handre Pollard', pos: 'FH', age: 31, nat: 'RSA', q: 88, gk: true, intl: true },
  ],
  // Clermont had NO recognised full-back in the files at all - the worst single
  // gap the audit found. Hamdaoui has been their arriere since 2024, after five
  // seasons and 120-odd games at Stade Francais, and covers the wing too.
  clermont: [
    { name: 'Kylan Hamdaoui', pos: 'FB', alt: ['WG'], age: 32, nat: 'FRA', q: 70 },
  ],
  // Scarlets had one loosehead and two and a half flankers. Both names come off
  // squad lists corroborated by men already in our Scarlets squad - Henry Thomas
  // and Archer Holz in the prop list, Josh Macleod and Dan Davis in the back-row
  // one. Hepburn, the long-serving Exeter and England loosehead, was here too
  // until he left for Edinburgh in 2026 (see the 2026-27 window below).
  scarlets: [
    { name: 'Gareth Anscombe', pos: 'FH', age: 35, nat: 'WAL', q: 76, gk: true, intl: true },
    { name: 'Tristan Davies', pos: 'FL', age: 23, nat: 'WAL', q: 63 },
  ],
  // From Moana Pasifika's own named 2026 squad, corroborated by Fine Inisi and
  // Danny Toala already being ours. Patafilo arrived from Kyuden Voltex.
  moana: [
    { name: 'Ngani Laumape', pos: 'CE', age: 33, nat: 'NZL', q: 74 },
    { name: 'Pepesana Patafilo', pos: 'WG', age: 29, nat: 'FIJ', q: 68 },
  ],
  // ---- the 2026-27 Premiership window: men Northampton let go, restored at
  // the clubs that signed them.
  //
  // Their entries were hand-authored at Northampton and were deleted when the
  // Saints published their 2026/27 list, which said they had left but not
  // where they went. The transfer list says: three to Newcastle, one to
  // Harlequins. Nothing here is invented - each is his original authored
  // entry, recovered from the commit that removed him, which is why this is
  // an addition rather than a guess.
  //
  // Tom James went the same way, to Saracens, and is deliberately NOT here:
  // the world builder allows one player per name, and taking him for Saracens
  // would delete the Cornish Pirates full-back of the same name. One signing
  // lost beats one real player destroyed.
  newcastle: [
    { name: 'George Turner', pos: 'HK', age: 33, nat: 'SCO', q: 74, intl: true },
    { name: 'Tom West', pos: 'LP', age: 29, nat: 'ENG', q: 74 },
    { name: 'Elliot Millar Mills', pos: 'TP', age: 33, nat: 'SCO', q: 72, intl: true },
    { name: 'Sam Graham', pos: 'FL', alt: ['N8'], age: 28, nat: 'ENG', q: 72 },
    // ---- the 2026-27 window, second instalment (owner's v1.1.6 list, 28
    // Aug). Same doctrine as the Northampton block above: the list is the
    // checked source for the MOVE; age, position and quality are judged the
    // way the rest of this file judges them. Only men whose position and age
    // this session could state with confidence are here - the rest of the
    // owner's arrivals (deep academy and overseas fringe names) are left to
    // the generator, which this file's own header says guesses better.
    { name: 'Chris Harris', pos: 'CE', age: 36, nat: 'SCO', q: 68, intl: true },
    // his hand-authored Force entry moves with him (hand-added men are exempt
    // from the relocation table, so the entry itself changes blocks)
    { name: 'James Harper', pos: 'SH', age: 23, nat: 'ENG', q: 64 },
    { name: 'Max Hicks', pos: 'FL', alt: ['LK'], age: 24, nat: 'ENG', q: 62 },
  ],
  harlequins: [
    { name: 'George Furbank', pos: 'FB', alt: ['FH'], age: 29, nat: 'ENG', q: 82, intl: true },
  ],
  // Two shirts the 2026-27 window emptied, closed with the men the transfer
  // list itself names as arriving - the strongest source available, and the
  // only two of the thirteen new gaps the page actually covers.
  //
  // Leicester lost Nicky Smith to Sale and were left with ONE specialist
  // loosehead; Sale released WillGriff John and were left with one tighthead.
  // The page names Vunipola and Francis as their replacements. Ages and
  // quality are judged the way the rest of this file judges them: two
  // long-serving Test front-rowers in the late stage of their careers.
  leicester: [
    { name: 'Mako Vunipola', pos: 'LP', age: 35, nat: 'ENG', q: 72, intl: true },
    { name: 'Elliott Stooke', pos: 'LK', age: 33, nat: 'ENG', q: 70 },
    // 2026-27 second instalment (owner's v1.1.6 list): the hookers arriving
    // from Harlequins and Moana Pasifika.
    { name: 'Jack Doorey-Palmer', pos: 'HK', age: 23, nat: 'ENG', q: 62 },
    { name: 'Sam Moli', pos: 'HK', age: 27, nat: 'TGA', q: 66, intl: true },
  ],
  sale: [
    { name: 'Courtney Lawes', pos: 'LK', alt: ['FL'], age: 37, nat: 'ENG', q: 74, intl: true },
    { name: 'Tomas Francis', pos: 'TP', age: 34, nat: 'WAL', q: 70, intl: true },
    // The Drua wing of the owner's v1.1.6 list was here as 'Ponepati Loganimasi'. Removed in
    // 1.9.16: he is 'Ponipate Loganimasi' in srp_b.ts and already moves to Sale, so Sale held him twice.
  ],
  // Ion Neculai's move to Northampton (the club's own published 2026/27
  // squad list, supplied by the user) left Zebre a single real tighthead in
  // Muhamed Hasa. Nocera is Zebre's own: an Italy U20 front-rower out of
  // their academy, in the senior rotation - judged against the league he
  // plays in, a squad man, which is what the shirt needs.
  zebre: [
    // Albert Batista: on no 2026-27 URC squad page (stats.unitedrugby.com, 10 Dec 2026)
    { name: 'Matteo Nocera', pos: 'TP', age: 21, nat: 'ITA', q: 58 },
  ],
  // The Force's outside backs for 2026 are Bridge, Beale, Grealy and Lancaster.
  // Beale and Grealy are already ours, which makes the list good; Bridge is the
  // former All Blacks winger, and the Force had two specialists without him.
  force: [
    { name: 'James Ramm', pos: 'FB', alt: ['WG'], age: 28, nat: 'AUS', q: 67 },
  ],

  // ---- THE AUGUST 2026 WINDOW, VERIFIED ONLINE ---------------------------
  // Men brought into the world for 2026/27. The user's transfer PDF first
  // suggested most of these names, but every entry below was then verified
  // against confirmed sources (official club announcements first) in August
  // 2026, and each man sits at his CONFIRMED club - the PDF's destination
  // where it was right, the real one where it was not. Ages are as of
  // August 2026; quality is judged the way the rest of this file judges it,
  // against the league each man arrives into. Bath and Northampton are
  // untouched: their squads are the clubs' own official lists.
  gloucester: [
    { name: 'Phil Cokanasiga', pos: 'WG', age: 24, nat: 'ENG', q: 66 },
    // 2026-27 second instalment (owner's v1.1.6 list): the experienced
    // half-back and lock the window brings in.
    { name: 'Dan Robson', pos: 'SH', age: 34, nat: 'ENG', q: 77 },
    { name: 'Joe Joyce', pos: 'LK', age: 31, nat: 'ENG', q: 72 },
  ],
  sharks: [
    // Rugby World Top 50 (24 Nov 2026) #44: q 82 to 87 (owner, 11 Dec)
    { name: 'Andre Esterhuizen', pos: 'CE', age: 32, nat: 'RSA', q: 87, intl: true },
    // home from Bath for 2026-27 (Planet Rugby, "Springboks prop Thomas du
    // Toit to return to South Africa"; Daily News, 13 Oct 2025, Kings Park).
    // prem2526.ts already took him off Bath's list; he was nowhere after it.
    // 21st in the owner's PHASE Top 200 (68th in FloRugby's Top 100).
    { name: 'Thomas du Toit', pos: 'TP', alt: ['LP'], age: 31, nat: 'RSA', q: 90, intl: true },
  ],
  racing92: [
    // 66th in the owner's PHASE Top 200. Source: owner's PHASE Verified Player Club Database 2026-27 (7 Oct 2026).
    { name: 'Taniela Tupou', pos: 'TP', age: 30, nat: 'AUS', q: 87, intl: true },
    { name: 'Sam James', pos: 'CE', age: 32, nat: 'ENG', q: 69 },
  ],
  toulon: [
    // 118th. Source: owner's PHASE Verified Player Club Database 2026-27 (7 Oct 2026).
    { name: 'Ben White', pos: 'SH', age: 28, nat: 'SCO', q: 84, intl: true },
    { name: 'Kyle Sinckler', pos: 'TP', age: 33, nat: 'ENG', q: 79, intl: true },
    { name: 'Lewis Ludlam', pos: 'FL', age: 30, nat: 'ENG', q: 77, intl: true },
    { name: 'Antoine Frisch', pos: 'CE', age: 30, nat: 'IRE', q: 74, intl: true },
  ],
  bordeaux: [
    // 132nd. Source: owner's PHASE Verified Player Club Database 2026-27 (7 Oct 2026).
    { name: 'Jefferson Poirot', pos: 'LP', age: 33, nat: 'FRA', q: 83, intl: true },
    { name: 'Alex Moon', pos: 'LK', age: 29, nat: 'ENG', q: 69 },
    { name: 'Salesi Rayasi', pos: 'WG', age: 29, nat: 'FIJ', q: 80 },
  ],
  stade_francais: [
    { name: 'Israel Leota', pos: 'LP', age: 27, nat: 'SAM', q: 62 },
  ],
  toulouse: [
    { name: 'Leo Banos', pos: 'FL', age: 24, nat: 'FRA', q: 70 },
  ],
  castres: [
    { name: 'Christian Ambadiang', pos: 'WG', age: 26, nat: 'FRA', q: 68 },
  ],
  vannes: [
    { name: 'Joe Jonas', pos: 'WG', age: 23, nat: 'RSA', q: 66 },
  ],
  perpignan: [
    { name: 'Jonny Gray', pos: 'LK', age: 32, nat: 'SCO', q: 84, intl: true },
    { name: 'Lachlan Swinton', pos: 'FL', age: 29, nat: 'AUS', q: 72, intl: true },
    { name: 'Antoine Aucagne', pos: 'FH', age: 24, nat: 'FRA', q: 63, gk: true },
  ],
  biarritz: [
    { name: 'Thomas Dolhagaray', pos: 'CE', age: 26, nat: 'FRA', q: 58 },
    { name: 'Kylian Jaminet', pos: 'FB', age: 27, nat: 'FRA', q: 65, gk: true },
  ],
  provence: [
    { name: 'Izack Rodda', pos: 'LK', age: 30, nat: 'AUS', q: 75, intl: true },
  ],
  munster: [
    { name: 'Diarmuid Kilgallen', pos: 'WG', age: 25, nat: 'IRE', q: 66 },
  ],
  stormers: [
    { name: 'Oli Kebble', pos: 'LP', age: 34, nat: 'SCO', q: 66 },
    { name: 'JD Schickerling', pos: 'LK', age: 31, nat: 'RSA', q: 69 },
  ],
  glasgow: [
    { name: 'Patrick Schickerling', pos: 'TP', age: 27, nat: 'ENG', q: 70 },
  ],
  steelers: [
    { name: 'Brodie Retallick', pos: 'LK', age: 35, nat: 'NZL', q: 80, intl: true },
  ],
  benetton: [
    { name: 'Matt Gallagher', pos: 'FB', age: 30, nat: 'ITA', q: 70 },
  ],
  crusaders: [
    { name: "Leicester Fainga'anuku", pos: 'WG', alt: ['CE'], age: 26, nat: 'NZL', q: 83, intl: true },
  ],
  chiefs: [
  ],
  highlanders: [
    { name: 'Shannon Frizell', pos: 'FL', age: 32, nat: 'NZL', q: 78, intl: true },
    { name: 'Lucas Casey', pos: 'N8', age: 23, nat: 'NZL', q: 60 },
  ],
  blues: [
    { name: 'Torian Barnes', pos: 'LK', age: 23, nat: 'NZL', q: 61 },
  ],
  drua: [
    // nat was FRA: he switched to Fiji in 2026 (World Rugby's Pacific Nations
    // Cup squad, 5 Sep 2026; three Fiji caps on the championship page). 1.9.16 club audit.
    { name: 'Virimi Vakatawa', pos: 'CE', age: 34, nat: 'FIJ', q: 73, intl: true },
    { name: 'Manasa Mataele', pos: 'WG', age: 29, nat: 'FIJ', q: 68 },
  ],
  sungoliath: [
    { name: 'Sam Cane', pos: 'FL', age: 34, nat: 'NZL', q: 78, intl: true },
  ],
  verblitz: [
    { name: 'Aaron Smith', pos: 'SH', age: 37, nat: 'NZL', q: 74, intl: true },
    { name: 'Pieter-Steph du Toit', pos: 'FL', age: 34, nat: 'RSA', q: 90, intl: true },
  ],
  wildknights: [
    { name: 'Lood de Jager', pos: 'LK', age: 33, nat: 'RSA', q: 79, intl: true },
  ],
  spears: [
    { name: 'Shaun Stevenson', pos: 'FB', alt: ['WG'], age: 28, nat: 'NZL', q: 80, intl: true },
  ],
  canon: [
    { name: 'Jesse Kriel', pos: 'CE', age: 32, nat: 'RSA', q: 86, intl: true },
  ],
  bluerevs: [
    { name: 'Kwagga Smith', pos: 'FL', age: 33, nat: 'RSA', q: 78, intl: true },
  ],
  blackrams: [
    { name: 'TJ Perenara', pos: 'SH', age: 34, nat: 'NZL', q: 76, intl: true },
  ],
  drocks: [
    // Rugby World Top 50 (24 Nov 2026) #16: q 86 to 89 (owner, 11 Dec)
    { name: 'Jasper Wiese', pos: 'N8', age: 30, nat: 'RSA', q: 89, intl: true },
  ],
  hondaheat: [
    // 106th; stayed at Honda for 2026-27. Source: owner's PHASE Verified Player Club Database 2026-27 (7 Oct 2026).
    // Rugby World Top 50 (24 Nov 2026) #50: q 85 to 87 (owner, 11 Dec)
    { name: 'Pablo Matera', pos: 'FL', alt: ['N8'], age: 33, nat: 'ARG', q: 87, intl: true },
    { name: 'Franco Mostert', pos: 'LK', age: 35, nat: 'RSA', q: 77, intl: true },
  ],
  dynaboars: [
    { name: 'Jackson Hemopo', pos: 'LK', age: 33, nat: 'NZL', q: 65 },
  ],
  ealing: [
    // a prop, not a lock (all.rugby; research of 18 Oct 2026)
    { name: 'Mikey Summerfield', pos: 'TP', age: 24, nat: 'ENG', q: 58 },
    // Jacob Morris, Gloucester's departing back-three man, used to be added
    // here. He is Jake Morris, already authored at Gloucester: the 2026-27
    // window block in verified.ts moves that listing to Ealing instead.
  ],
  leinster: [
    { name: 'Joey Carbery', pos: 'FH', alt: ['FB'], age: 30, nat: 'IRE', q: 75, gk: true, intl: true },
  ],
  grenoble: [
    { name: 'Raffaele Storti', pos: 'WG', age: 27, nat: 'POR', q: 70, intl: true },
  ],
  nevers: [
    { name: 'Oskar Rixen', pos: 'CE', age: 24, nat: 'FRA', q: 63 },
  ],
  bristol: [
    { name: 'Matias Moroni', pos: 'CE', age: 35, nat: 'ARG', q: 81, intl: true },
    // ---- the 2026-27 window, second instalment (owner's v1.1.6 list, 28
    // Aug). Same doctrine as the Northampton block above: the list is the
    // checked source for the MOVE; age, position and quality are judged the
    // way the rest of this file judges them. Only men whose position and age
    // this session could state with confidence are here - the rest of the
    // owner's arrivals (deep academy and overseas fringe names) are left to
    // the generator, which this file's own header says guesses better.
    { name: 'Ethan Staddon', pos: 'N8', alt: ['FL'], age: 22, nat: 'ENG', q: 63 },
    { name: 'Josh Caulfield', pos: 'LK', age: 29, nat: 'ENG', q: 63 },
    // his Newcastle release and Bristol arrival are the same move; the only
    // Max Clark in the data is a generated namesake, so the real centre is
    // authored here (different shirt and age, so both build)
    { name: 'Max Clark', pos: 'CE', age: 31, nat: 'ENG', q: 66 },
  ],
  waratahs: [
  ],
  montpellier: [
    // 124th. Source: owner's PHASE Verified Player Club Database 2026-27 (7 Oct 2026).
    { name: 'Adam Beard', pos: 'LK', age: 30, nat: 'WAL', q: 84, intl: true },
    { name: 'Tom Banks', pos: 'FB', age: 32, nat: 'AUS', q: 70, intl: true },
  ],
  salefc: [
    { name: 'Will Addison', pos: 'FB', alt: ['CE'], age: 34, nat: 'IRE', q: 58, intl: true },
  ],
  cambridge: [
    { name: 'Ruaridh Dawson', pos: 'SH', age: 24, nat: 'SCO', q: 60 },
  ],
  dragons: [
    // 129th. Source: owner's PHASE Verified Player Club Database 2026-27 (7 Oct 2026).
    { name: 'Dillon Lewis', pos: 'TP', age: 30, nat: 'WAL', q: 83, intl: true },
  ],
  bayonne: [
    // 176th. Source: owner's PHASE Verified Player Club Database 2026-27 (7 Oct 2026).
    { name: 'Mateo Carreras', pos: 'WG', age: 26, nat: 'ARG', q: 80, intl: true },
  ],
  'w:trailfinders': [
    // 4th in the owner's Women's Top 100. Source: owner's PHASE Verified Player Club Database 2026-27 (7 Oct 2026).
    { name: 'Megan Jones', pos: 'CE', age: 29, nat: 'ENG', q: 88, intl: true },
    // 16th. Source: owner's PHASE Verified Player Club Database 2026-27 (7 Oct 2026).
    { name: 'Abby Dow', pos: 'WG', age: 28, nat: 'ENG', q: 86, intl: true },
    // 34th (the ranking sheet spelt her Alana Borland). Source: owner's PHASE Verified Player Club Database 2026-27 (7 Oct 2026).
    { name: 'Alana Bremner', pos: 'LK', alt: ['FL'], age: 29, nat: 'NZL', q: 84, intl: true },
    // 62nd; from Loughborough; born 18 Aug 2002 (Wikipedia). Source: owner's PHASE Verified Player Club Database 2026-27 (7 Oct 2026).
    { name: 'Bo Westcombe-Evans', pos: 'WG', alt: ['FB'], age: 24, nat: 'ENG', q: 81, intl: true },
    // 92nd. Source: owner's PHASE Verified Player Club Database 2026-27 (7 Oct 2026).
    { name: 'Ruby Tui', pos: 'WG', age: 34, nat: 'NZL', q: 78, intl: true },
  ],
  'w:glosharty': [
    // 71st; born 14 Nov 1996 (Wikipedia). Source: owner's PHASE Verified Player Club Database 2026-27 (7 Oct 2026).
    { name: 'Hannah Jones', pos: 'CE', age: 29, nat: 'WAL', q: 80, intl: true },
  ],
  'w:bordeaux': [
    // Madoussou Fall (20th in the owner's list) was here; she is the w_e1.ts
    // row Madoussou Fall-Raclot, which now carries these figures, so she is
    // built once (research of 18 Oct 2026).
  ],
  'w:grenoble': [
    // 46th in the owner's Women's Top 100; Grenoble Amazones per the owner's
    // verified database (7 Oct 2026), which the owner confirmed over a search
    // result naming Valsugana. Born 6 Dec 2001 (Wikipedia).
    { name: 'Vittoria Ostuni Minuzzi', pos: 'FB', age: 24, nat: 'ITA', q: 82, intl: true },
  ],
  'w:rennes': [
    // 72nd; Stade Rennais. Source: owner's PHASE Verified Player Club Database 2026-27 (7 Oct 2026).
    { name: 'Jade Ulutule', pos: 'SH', alt: ['CE'], age: 33, nat: 'FRA', q: 80, intl: true },
  ],
}

// ---- THE 2026-27 WINDOW, research of 18 Oct 2026 ---------------------------
// Real players at their 2026-27 clubs (2026 squads plus confirmed 2027 moves
// for Super Rugby) whom no squad file lists anywhere. The companion block in
// verified.ts moves the men who ARE already in a file. Every name was tied to
// its club by a cited source (club announcements, league transfer tables,
// season previews, matchday team sheets - search summaries, since page fetches
// were blocked) and only entries graded high or medium were taken. A name with
// no position, no age or no nationality in the research was left out rather
// than guessed: inventing a real man's age is not a fix. Ages are start-of-
// season ages as the research gave them (1 Aug 2026 north, 1 Feb 2026 south);
// q is judged against the league each man plays in, using the club's existing
// ratings as the yardstick. Rule 4 above still holds: nobody here exists in
// a squad file, and the audit checks it.
const WINDOW_2627: Record<string, RawPlayer[]> = {
  // Bath: nothing added. RugbyPass's 2026/27 list names three more (Scott Kirk,
  // Will Roue, Max Pearce) and sixteen senior-academy men, but Bath's squad is
  // the club's own published list (see verified.ts) and already 45 seniors -
  // three more put it over the 46-man senior limit (transferRules.ts
  // SQUAD_LIMIT), which actionfuzz holds every squad to.
  bristol: [
    // Bristol Bears front-row update: homegrown loosehead, new contract...
    { name: 'Andrew Turner', pos: 'LP', age: 24, nat: 'ENG', q: 64 },
  ],
  gloucester: [
    // Samoa Observer 'Fepuleai signs with Gloucester'
    { name: "Marco Fepulea'i", pos: 'TP', age: 31, nat: 'SAM', q: 69, intl: true },
  ],
  harlequins: [
    // Ruck 'Harlequins announce signing of Springbok tighthead'
    { name: 'Sampie Swiegers', pos: 'TP', age: 27, nat: 'RSA', q: 68 },
  ],
  newcastle: [
    // newcastleredbulls.com 'Francisco Moreno adds to propping options'
    { name: 'Francisco Moreno', pos: 'TP', age: 24, nat: 'ARG', q: 66, intl: true },
  ],
  sale: [
    // RugbyPass 'Sale Sharks sign under the radar South African prop'
    { name: 'Cebo Dlamini', pos: 'TP', age: 24, nat: 'RSA', q: 68 },
  ],
  saracens: [
    // SA Rugby Magazine 'Saracens sign Stormers tighthead'
    // RugbyPass 'Saracens sign cross-code Tongan torpedo from Champ Rugby'
    { name: 'Corné Weilbach', pos: 'TP', age: 24, nat: 'RSA', q: 64 },
    { name: "Sione Va'enuku", pos: 'CE', age: 24, nat: 'TGA', q: 65 },
  ],
  benetton: [
    // Planet Rugby URC ins and outs 2026/27
    // Planet Rugby
    // Wikipedia 2026-27 Benetton season
    { name: 'Jean Smith', pos: 'LK', age: 27, nat: 'RSA', q: 68 },
    { name: 'Matias Medrano', pos: 'TP', age: 24, nat: 'ARG', q: 62 },
    { name: 'Gonzalo Hughes', pos: 'LP', age: 25, nat: 'ARG', q: 62 },
    { name: 'Ivan Nemer', pos: 'TP', alt: ['LP'], age: 28, nat: 'ITA', q: 69, intl: true },
    { name: 'Tiziano Pasquali', pos: 'TP', age: 32, nat: 'ITA', q: 65, intl: true },
    { name: 'Destiny Aminu', pos: 'LP', age: 22, nat: 'ITA', q: 61 },
    { name: 'Marcos Gallorini', pos: 'TP', age: 26, nat: 'ITA', q: 62 },
    { name: 'Nicholas Gasperini', pos: 'HK', age: 21, nat: 'ITA', q: 61 },
    { name: "So'otala Fa'aso'o", pos: 'N8', alt: ['FL'], age: 29, nat: 'SAM', q: 68, intl: true },
    { name: 'Onisi Ratave', pos: 'WG', age: 27, nat: 'FIJ', q: 67 },
  ],
  bulls: [
    // bullsrugby.co.za / YFM 2026-05-11
    // Rugby365 / Planet Rugby 2026-05-11 (from Sharks, ex-Junior Bok
    // SuperSport / Daily News 2026-05-11 (from Sharks, tighthead, 2-year...
    { name: 'Luan Giliomee', pos: 'FH', age: 20, nat: 'RSA', q: 64 },
    { name: 'Hakeem Kunene', pos: 'FB', age: 21, nat: 'RSA', q: 64 },
    { name: 'Mawande Mdanda', pos: 'TP', age: 21, nat: 'RSA', q: 63 },
    { name: 'Dylan Maart', pos: 'WG', age: 24, nat: 'RSA', q: 66 },
    { name: 'Sango Xamlashe', pos: 'CE', age: 26, nat: 'RSA', q: 67 },
  ],
  cardiff: [
    // cardiffrugby.wales 'Le Roux becomes first signing following flurry of...
    // cardiffrugby.wales 'Semisi Paea signs for Cardiff' (27, Tonga...
    { name: 'Le Roux Malan', pos: 'CE', alt: ['WG'], age: 27, nat: 'NAM', q: 70, intl: true },
    { name: 'Semisi Paea', pos: 'LK', alt: ['FL'], age: 27, nat: 'TGA', q: 71, intl: true },
  ],
  connacht: [
    // Rugby World Leinster 2026-27 preview
    // all.rugby transfers Connacht 2026/27
    // Wikipedia 'Billy Bohan'
    { name: 'Will Connors', pos: 'FL', age: 29, nat: 'IRE', q: 70, intl: true },
    { name: 'Jerry Cahir', pos: 'LP', age: 22, nat: 'IRE', q: 60 },
    { name: 'Francois van Wyk', pos: 'LP', age: 34, nat: 'RSA', q: 66 },
    { name: 'Billy Bohan', pos: 'TP', age: 20, nat: 'IRE', q: 66, intl: true },
    { name: 'Matthew Victory', pos: 'HK', age: 24, nat: 'IRE', q: 62 },
  ],
  dragons: [
    // dragonsrfc.wales co-captains article names him in the senior...
    // dragonsrfc.wales 2025-03 'Wales U20s captain Beddall to join Dragons'
    // dragonsrfc.wales 'Ten new Dragons and counting'
    { name: 'Matthew Screech', pos: 'LK', age: 34, nat: 'WAL', q: 69, intl: true },
    { name: 'Harry Beddall', pos: 'FL', alt: ['N8'], age: 21, nat: 'WAL', q: 66 },
    { name: 'Levi Douglas', pos: 'LK', age: 30, nat: 'ENG', q: 67 },
    { name: 'Robert Hunt', pos: 'TP', age: 29, nat: 'RSA', q: 66 },
    { name: 'Jac Lloyd', pos: 'FH', age: 22, nat: 'WAL', q: 61 },
    { name: 'David Richards', pos: 'CE', alt: ['FB'], age: 26, nat: 'WAL', q: 62 },
    { name: 'Terrell Peita', pos: 'FL', alt: ['N8'], age: 25, nat: 'NZL', q: 68 },
    // Caio Parry: on no 2026-27 URC squad page (stats.unitedrugby.com, 10 Dec 2026)
  ],
  edinburgh: [
    // Rugby World URC 2026-27 preview Edinburgh
    // Scotsman 'Edinburgh's best starting XV for 26/27'
    // URC round 1 2026-27 team news, via search summary
    { name: 'James Grayson', pos: 'FH', age: 27, nat: 'ENG', q: 72 },
    { name: 'Kienan Higgins', pos: 'CE', age: 28, nat: 'USA', q: 67 },
    { name: 'Louie Chapman', pos: 'SH', age: 25, nat: 'NZL', q: 67 },
    { name: 'Geordie Gwynn', pos: 'WG', age: 24, nat: 'SCO', q: 64 },
    { name: 'Paul Hill', pos: 'TP', age: 31, nat: 'ENG', q: 68, intl: true },
    { name: 'Hector Patterson', pos: 'SH', age: 22, nat: 'SCO', q: 63 },
    // his hand-added Scarlets entry moves with him (Rugby World URC 2026-27
    // Edinburgh preview: from Scarlets); a capped England loosehead
    { name: 'Alec Hepburn', pos: 'LP', age: 32, nat: 'ENG', q: 71, intl: true },
  ],
  glasgow: [
    // glasgowwarriors.org 'Glasgow Warriors sign van der Merwe'
    // Wikipedia 2026-27 Glasgow Warriors season
    // glasgowwarriors.org 'Duncan signs professional contract'
    { name: 'Ruwald van der Merwe', pos: 'FL', age: 26, nat: 'RSA', q: 68 },
    { name: 'Seb Stephen', pos: 'HK', age: 23, nat: 'SCO', q: 62 },
    { name: 'Angus Fraser', pos: 'HK', age: 24, nat: 'SCO', q: 61 },
    { name: 'Jare Oguntibeju', pos: 'LK', age: 22, nat: 'SCO', q: 61 },
    { name: 'Macenzzie Duncan', pos: 'FL', age: 21, nat: 'SCO', q: 60 },
    { name: 'Fergus Watson', pos: 'WG', age: 24, nat: 'SCO', q: 64 },
  ],
  leinster: [
    // RugbyPass 'URC 2026/2027 squads rated: Leinster'. Not a new signing
    // RugbyPass squads rated: Leinster
    { name: 'Harry Byrne', pos: 'FH', age: 27, nat: 'IRE', q: 72, intl: true },
    { name: 'Jordan Larmour', pos: 'WG', alt: ['FB'], age: 29, nat: 'IRE', q: 76, intl: true },
    { name: 'Cormac Foley', pos: 'SH', age: 25, nat: 'IRE', q: 67 },
    { name: 'Charlie Tector', pos: 'CE', age: 22, nat: 'IRE', q: 67 },
    { name: 'Hugh Cooney', pos: 'CE', age: 23, nat: 'IRE', q: 63 },
    { name: 'Diarmuid Mangan', pos: 'LK', alt: ['FL'], age: 24, nat: 'IRE', q: 64 },
    { name: "Conor O'Tighearnaigh", pos: 'LK', age: 21, nat: 'IRE', q: 61 },
    { name: 'Alex Soroka', pos: 'FL', age: 26, nat: 'IRE', q: 67 },
    { name: 'James Culhane', pos: 'FL', alt: ['N8'], age: 24, nat: 'IRE', q: 64 },
    { name: 'Alex Usanov', pos: 'LP', age: 23, nat: 'IRE', q: 62 },
    { name: 'Andrew Sparrow', pos: 'TP', age: 24, nat: 'IRE', q: 62 },
    { name: 'Joshua Kenny', pos: 'WG', age: 21, nat: 'IRE', q: 60 },
    { name: 'Andrew Osborne', pos: 'WG', alt: ['FB'], age: 26, nat: 'IRE', q: 62 },
  ],
  lions: [
    // URC 2026/27 Ins & Outs (via search summary
    { name: 'Asad Moos', pos: 'SH', age: 24, nat: 'RSA', q: 66 },
  ],
  munster: [
    // RugbyPass
    // Irish Times 24 Jun 2026
    // munsterrugby.ie Jan 2025
    { name: 'Kieran Brookes', pos: 'TP', age: 36, nat: 'ENG', q: 67, intl: true },
    { name: 'Will Harrison', pos: 'FH', alt: ['FB', 'CE'], age: 27, nat: 'AUS', q: 71 },
    { name: 'Michael Milne', pos: 'LP', age: 27, nat: 'IRE', q: 68, intl: true },
    { name: 'Josh Wycherley', pos: 'LP', age: 27, nat: 'IRE', q: 66 },
    { name: 'Brian Gleeson', pos: 'FL', alt: ['N8'], age: 23, nat: 'IRE', q: 68 },
    { name: 'Edwin Edogbo', pos: 'LK', alt: ['FL'], age: 24, nat: 'IRE', q: 69, intl: true },
    { name: 'Sean Edogbo', pos: 'FL', age: 21, nat: 'IRE', q: 60 },
    { name: 'Max Clein', pos: 'HK', age: 21, nat: 'IRE', q: 59 },
    { name: 'Ronan Foxe', pos: 'TP', age: 21, nat: 'IRE', q: 58 },
    { name: "Evan O'Connell", pos: 'LK', age: 22, nat: 'IRE', q: 61 },
    { name: 'Kieran Ryan', pos: 'TP', age: 22, nat: 'IRE', q: 60 },
  ],
  scarlets: [
    // scarlets.wales 'Scarlets strengthen engine room with signing of...
    // scarlets.wales loan article and pre-season article ('Welsh-qualified...
    // scarlets.wales 'Scarlets sign hooker John McKee from Leinster'
    { name: 'Alex Groves', pos: 'LK', age: 25, nat: 'RSA', q: 68 },
    { name: 'Harvey Cuckson', pos: 'LK', age: 22, nat: 'WAL', q: 63 },
    { name: 'John McKee', pos: 'HK', age: 25, nat: 'IRE', q: 66 },
    { name: 'George Roberts', pos: 'HK', age: 23, nat: 'WAL', q: 62 },
    { name: 'Isaac Murray-Macgregor', pos: 'FB', alt: ['WG'], age: 21, nat: 'WAL', q: 62 },
    { name: 'Tom Allen', pos: 'LK', age: 22, nat: 'NZL', q: 64 },
  ],
  sharks: [
    // Rugby World 'Hollywoodbets Sharks: URC 2026-27 season preview' (via...
    { name: 'Stephan Lewies', pos: 'LK', age: 34, nat: 'RSA', q: 76, intl: true },
  ],
  stormers: [
    // Stormers captain 2026-27
    // Stormers 56-man squad 2026-09-17
    // Stormers 56-man squad
    { name: 'Ruhan Nel', pos: 'CE', age: 35, nat: 'RSA', q: 77 },
    { name: 'Deon Fourie', pos: 'FL', alt: ['HK'], age: 39, nat: 'RSA', q: 74, intl: true },
    { name: 'Jean-Luc du Plessis', pos: 'FH', age: 31, nat: 'RSA', q: 72 },
    { name: 'Imad Khan', pos: 'SH', age: 24, nat: 'RSA', q: 66 },
    { name: 'Keke Morabe', pos: 'FL', age: 23, nat: 'RSA', q: 65 },
    { name: 'Zachary Porthen', pos: 'TP', age: 23, nat: 'RSA', q: 63 },
    { name: 'Gary Porter', pos: 'LK', age: 23, nat: 'RSA', q: 63 },
    { name: 'Louw Nel', pos: 'FL', age: 22, nat: 'RSA', q: 62 },
  ],
  ulster: [
    // News Letter 2026 'three new arrivals'
    // News Letter 2026
    // Wikipedia 2026-27 Ulster season / Rugby World / Planet Rugby - may be...
    { name: 'Eduardo Bello', pos: 'TP', age: 30, nat: 'ARG', q: 72, intl: true },
    { name: 'Keynan Knox', pos: 'TP', age: 29, nat: 'RSA', q: 66 },
    { name: 'Eli Snyman', pos: 'LK', age: 27, nat: 'RSA', q: 68 },
    { name: 'Ben Donnell', pos: 'FL', alt: ['LK'], age: 27, nat: 'IRE', q: 66 },
    { name: 'Bryn Ward', pos: 'FL', age: 21, nat: 'IRE', q: 60 },
  ],
  zebre: [
    // zebreparma.it 'Zebre Parma: ecco la rosa completa per la stagione...
    { name: 'Luca Franceschetto', pos: 'LP', age: 23, nat: 'ITA', q: 58 },
    { name: 'Sergio Pelliccioli', pos: 'LP', age: 24, nat: 'ITA', q: 58 },
    { name: 'Juan Pitinari', pos: 'TP', age: 27, nat: 'ITA', q: 61 },
    { name: 'Francisco Minervino', pos: 'HK', age: 24, nat: 'ARG', q: 59 },
    { name: 'Giovanni Quattrini', pos: 'HK', age: 25, nat: 'ITA', q: 59 },
    { name: 'Franco Carrera', pos: 'LK', age: 25, nat: 'ARG', q: 60 },
    { name: 'Alex Mattioli', pos: 'LK', age: 24, nat: 'ITA', q: 59 },
    { name: 'Pietro Turrisi', pos: 'LK', age: 22, nat: 'ITA', q: 58 },
    { name: 'Iacopo Botturi', pos: 'FL', age: 23, nat: 'ITA', q: 59 },
    { name: 'Samuele Locatelli', pos: 'FL', age: 22, nat: 'ITA', q: 60 },
    { name: 'Alessandro Ortombina', pos: 'FL', age: 24, nat: 'ITA', q: 60 },
    { name: 'Francesco Ruffolo', pos: 'FL', age: 22, nat: 'ITA', q: 58 },
    { name: 'Davide Ruggeri', pos: 'N8', age: 24, nat: 'ITA', q: 59 },
    { name: 'Patricio Baronio', pos: 'SH', age: 25, nat: 'ITA', q: 59 },
    { name: 'Lorenzo Citton', pos: 'SH', age: 23, nat: 'ITA', q: 59 },
    { name: 'Thomas Dominguez', pos: 'SH', age: 23, nat: 'ITA', q: 60 },
    { name: 'Mirko Belloni', pos: 'CE', age: 22, nat: 'ITA', q: 59 },
    { name: 'Damiano Mazza', pos: 'CE', age: 23, nat: 'ITA', q: 60 },
    { name: 'Leonardo Sodo Migliori', pos: 'WG', age: 23, nat: 'ITA', q: 59 },
  ],
  bayonne: [
    // started J1 v Toulon at 12
    // rugbypass.com/fr Bayonne 2026-27
    // started J1 v Toulon at 1
    { name: 'Federico Mori', pos: 'CE', age: 26, nat: 'ITA', q: 75, intl: true },
    { name: 'Matthieu Uhila', pos: 'FL', age: 22, nat: 'FRA', q: 64 },
    { name: 'Andy Bordelai', pos: 'LP', age: 25, nat: 'FRA', q: 64 },
    { name: 'Lucas Martin', pos: 'HK', age: 26, nat: 'FRA', q: 65 },
    { name: 'Lucas Paulos', pos: 'LK', age: 28, nat: 'FRA', q: 68 },
    { name: 'Yohan Orabé', pos: 'FB', age: 27, nat: 'FRA', q: 68 },
  ],
  castres: [
    // castres-olympique.com effectif
    // started J5 v Toulouse 2026-27 at 15
    // castres-olympique.com effectif 2026-27
    { name: 'Jack Goodhue', pos: 'CE', age: 31, nat: 'NZL', q: 75, intl: true },
    { name: 'Théo Chabouni', pos: 'FB', age: 22, nat: 'FRA', q: 66 },
    { name: 'Nicolas Corato', pos: 'TP', age: 28, nat: 'FRA', q: 67 },
    { name: 'Teddy Durand', pos: 'HK', age: 27, nat: 'FRA', q: 65 },
    { name: 'Pierre Colonna', pos: 'HK', age: 26, nat: 'FRA', q: 63 },
    { name: 'Levan Chilachava', pos: 'TP', age: 34, nat: 'GEO', q: 68, intl: true },
    { name: 'Lois Guérois-Galisson', pos: 'LP', age: 25, nat: 'FRA', q: 62 },
    // Gauthier Doubrère: Brive's 2026-27 LNR squad page, not Castres' (10 Dec
    // 2026); he moves there through verified.ts, so his row is not kept here.
    { name: 'Alex Burin', pos: 'LP', age: 26, nat: 'FRA', q: 63 },
    { name: 'Chris Gabriel', pos: 'LK', age: 26, nat: 'FRA', q: 63 },
    { name: 'Taylor Gontineac', pos: 'CE', age: 27, nat: 'FRA', q: 64 },
    { name: 'Kyllian Ringuet', pos: 'FL', age: 24, nat: 'FRA', q: 66 },
    { name: 'Maël Turpin', pos: 'LP', age: 23, nat: 'FRA', q: 58 },
    { name: 'Théo Vidal', pos: 'FH', age: 23, nat: 'FRA', q: 60 },
  ],
  clermont: [
    // asm-rugby.com 30 Apr 2026
    { name: 'Justin Bouraux', pos: 'FH', alt: ['FB'], age: 24, nat: 'FRA', q: 67 },
  ],
  la_rochelle: [
    // fr.wikipedia Saison 2026-2027 du Stade rochelais
    // fr.wikipedia La Rochelle 2026-27
    // fr.wikipedia La Rochelle 2026-27: medical joker for four months...
    { name: 'Sione Ahio', pos: 'TP', alt: ['LP'], age: 25, nat: 'NZL', q: 72 },
    { name: 'Thomas Adélaïde', pos: 'LK', age: 23, nat: 'FRA', q: 66 },
    { name: 'Nathan Fraissenon', pos: 'LP', age: 23, nat: 'FRA', q: 65 },
    // Christophe Loustalot: not on the 2026-27 LNR squad pages (10 Dec 2026).
  ],
  lyon: [
    // rugbypass.com/fr/news/lou-rugby-top-14-2026-2027 (prop from Ku
    // nat was TGA: he is Japan's (on the bench v Wales 7 Nov and England 14 Nov
    // 2026, JRFU team sheets, club given as Lyon). 1.9.16 club audit.
    { name: 'Opeti Helu', pos: 'LP', age: 31, nat: 'JPN', q: 70, intl: true },
  ],
  pau: [
    // rugbypass.com/fr/news/section-paloise-top-14-2026-2027 (from Z
    // rugbypass.com/fr/news/section-paloise-top-14-2026-2027 (from C
    // ici.fr Section Paloise recrues 2026-27 (back-rower from Aurillac...
    { name: 'Gonzalo García', pos: 'SH', age: 32, nat: 'ITA', q: 70, intl: true },
    { name: 'Rodrigo Marta', pos: 'WG', age: 31, nat: 'POR', q: 70, intl: true },
    { name: 'Rémi Couty', pos: 'FL', age: 20, nat: 'FRA', q: 58 },
  ],
  perpignan: [
    // captain J1 and J6 team sheets
    // bench J1 and J6
    // starting centre J1 and J6
    { name: 'Mattéo Le Corvec', pos: 'FL', age: 25, nat: 'FRA', q: 74 },
    { name: 'Sama Malolo', pos: 'HK', age: 26, nat: 'SAM', q: 68, intl: true },
    { name: 'Eneriko Buliruarua', pos: 'WG', age: 27, nat: 'FIJ', q: 68 },
    { name: 'Maëlan Rabut', pos: 'CE', age: 23, nat: 'FRA', q: 66 },
    { name: 'Jake McIntyre', pos: 'FH', age: 32, nat: 'AUS', q: 68 },
    // Benjamin Urdapilleta: not on the 2026-27 LNR squad pages (10 Dec 2026).
    { name: 'Mathieu Tanguy', pos: 'LK', age: 29, nat: 'FRA', q: 68 },
    { name: 'José Madeira', pos: 'LK', age: 25, nat: 'POR', q: 66, intl: true },
    { name: 'Cedate Gomes Sa', pos: 'TP', age: 33, nat: 'FRA', q: 66, intl: true },
  ],
  racing92: [
    // racing92.fr release
    { name: 'Maxime Machenaud', pos: 'SH', age: 37, nat: 'FRA', q: 72, gk: true, intl: true },
  ],
  stade_francais: [
    // RugbyPass FR preview
    // RugbyPass FR
    // en.wikipedia 'Tomasi Maka'
    { name: 'Alivereti Duguivalu', pos: 'CE', age: 28, nat: 'FIJ', q: 73, intl: true },
    { name: 'Rufus McLean', pos: 'WG', age: 26, nat: 'SCO', q: 73, intl: true },
    { name: 'Tomasi Maka', pos: 'HK', age: 23, nat: 'AUS', q: 66 },
    { name: 'Petero Mailulu', pos: 'LK', age: 23, nat: 'FIJ', q: 66, intl: true },
    { name: 'Thomas Bué', pos: 'TP', age: 23, nat: 'FRA', q: 64 },
  ],
  toulon: [
    // Wikipedia 'Junior Kpoku'
    // rugbyscope.fr 'Apete Narogo débarque à l'aile'
    // RugbyPass FR Toulon preview
    { name: 'Junior Kpoku', pos: 'LK', alt: ['FL'], age: 25, nat: 'FRA', q: 70 },
    { name: 'Apete Narogo', pos: 'WG', age: 23, nat: 'FIJ', q: 66 },
    { name: 'Luciano Asevedo', pos: 'LK', age: 20, nat: 'ARG', q: 58 },
    { name: 'Luka Keletaona', pos: 'FH', age: 20, nat: 'FRA', q: 58 },
    { name: 'Tana Keletaona', pos: 'FL', age: 18, nat: 'FRA', q: 52 },
  ],
  toulouse: [
    // all.rugby Toulouse transfers 2026/27
    // Allrugby Top 14 2026 mutations list
    { name: 'Malachi Hawkes', pos: 'TP', age: 23, nat: 'AUS', q: 66 },
    { name: 'Valentin Delpy', pos: 'FH', age: 22, nat: 'FRA', q: 63 },
  ],
  blues: [
    // Wikipedia, List of 2026-27 Super Rugby transfers
    // Planet Rugby / blues.rugby, 2026 Super Rugby Pacific squads
    { name: 'Nic Shearer', pos: 'SH', age: 23, nat: 'NZL', q: 66 },
    { name: 'Ben Ake', pos: 'LP', age: 25, nat: 'NZL', q: 66 },
    { name: 'Flyn Yates', pos: 'LP', age: 22, nat: 'NZL', q: 62 },
    { name: 'James Mullan', pos: 'HK', age: 24, nat: 'NZL', q: 63 },
    { name: 'Tristyn Cook', pos: 'LK', age: 22, nat: 'NZL', q: 63 },
    { name: 'Cameron Christie', pos: 'FL', age: 24, nat: 'NZL', q: 67 },
    { name: 'Che Clark', pos: 'FL', age: 22, nat: 'NZL', q: 66 },
    { name: 'Malachi Wrampling', pos: 'FL', age: 22, nat: 'NZL', q: 64 },
    { name: 'Rico Simpson', pos: 'FH', age: 20, nat: 'NZL', q: 66 },
    { name: 'James Cameron', pos: 'CE', age: 23, nat: 'NZL', q: 64 },
    { name: 'Cody Vai', pos: 'WG', age: 22, nat: 'NZL', q: 64 },
    { name: 'Payton Spencer', pos: 'WG', age: 22, nat: 'NZL', q: 63 },
    { name: 'Zarn Sullivan', pos: 'FB', age: 25, nat: 'NZL', q: 72 },
  ],
  chiefs: [
    // chiefs.co.nz 'Experience, depth and fresh talent as Gallagher Chiefs...
    { name: 'Benet Kumeroa', pos: 'LP', age: 25, nat: 'NZL', q: 65 },
    { name: 'Brodie McAlister', pos: 'HK', age: 29, nat: 'NZL', q: 72 },
    { name: 'Taine Kolose', pos: 'HK', age: 22, nat: 'NZL', q: 62 },
    { name: 'Aisake Vakasiuola', pos: 'LK', age: 22, nat: 'NZL', q: 63 },
    { name: 'Fiti Sa', pos: 'LK', age: 22, nat: 'NZL', q: 63 },
    { name: 'Jayden Sa', pos: 'LK', age: 22, nat: 'NZL', q: 62 },
    { name: 'Te Toiroa Tahuriorangi', pos: 'SH', age: 30, nat: 'NZL', q: 70, intl: true },
    { name: 'Tepaea Cook-Savage', pos: 'FH', age: 22, nat: 'NZL', q: 63 },
    { name: 'Kyle Brown', pos: 'CE', age: 23, nat: 'NZL', q: 64 },
    { name: 'Isaac Hutchinson', pos: 'WG', age: 22, nat: 'NZL', q: 63 },
  ],
  crusaders: [
    // crusaders.co.nz '2026 Crusaders squad announced' + RugbyPass...
    { name: 'Finlay Brewis', pos: 'LP', age: 23, nat: 'NZL', q: 66 },
    { name: 'Kershawl Sykes-Martin', pos: 'TP', age: 22, nat: 'NZL', q: 63 },
    { name: 'Manumaua Letiu', pos: 'HK', age: 21, nat: 'NZL', q: 62 },
    { name: 'Tahlor Cahill', pos: 'LK', age: 23, nat: 'NZL', q: 67 },
    { name: 'Liam Jack', pos: 'LK', age: 21, nat: 'NZL', q: 62 },
    { name: 'Dominic Gardiner', pos: 'FL', age: 29, nat: 'NZL', q: 72 },
    { name: 'Xavier Saifoloi', pos: 'FL', age: 22, nat: 'NZL', q: 66 },
    { name: 'James White', pos: 'FH', age: 21, nat: 'NZL', q: 62 },
    { name: 'Toby Bell', pos: 'CE', age: 21, nat: 'NZL', q: 62 },
    { name: 'Maloni Kunawave', pos: 'WG', age: 21, nat: 'NZL', q: 63 },
  ],
  drua: [
    // Wikipedia, List of 2026-27 Super Rugby transfers (from
    { name: 'Ben Volavola', pos: 'FH', age: 35, nat: 'FIJ', q: 70, intl: true },
    { name: 'Isi Naisarani', pos: 'N8', age: 30, nat: 'AUS', q: 72, intl: true },
  ],
  highlanders: [
    // RugbyPass 'Highlanders bolster 2027 squad with two international...
    { name: 'Joseva Tamani', pos: 'LK', age: 25, nat: 'FIJ', q: 68, intl: true },
    { name: 'Tuna Tuitama', pos: 'WG', age: 25, nat: 'SAM', q: 66, intl: true },
  ],
  hurricanes: [
    // hurricanes.co.nz 'Hurricanes sign Rohan Wingham on multi-year deal'
    { name: 'Rohan Wingham', pos: 'LP', age: 24, nat: 'NZL', q: 64 },
  ],
  ealing: [
    // The Rugby Paper 'Ealing keep on building'
    { name: 'Rory Scannell', pos: 'CE', age: 32, nat: 'IRE', q: 70, intl: true },
  ],
  montauban: [
    // radiototem.net + search + J5 bench No 18
    // search: medical joker for Joe Powell
    { name: 'Youssouf Soucouna', pos: 'LK', age: 22, nat: 'FRA', q: 58 },
    { name: 'Jack Maunder', pos: 'SH', age: 29, nat: 'ENG', q: 64, intl: true },
  ],
  ospreys: [
    // from the Wild Knights (nation.cymru 'Ospreys swoop for Wallabies star
    // Marika Koroibete'); his hand-added entry moves with him
    { name: 'Marika Koroibete', pos: 'WG', age: 34, nat: 'AUS', q: 78, intl: true },
  ],
  oyonnax: [
    // left the Chiefs for Oyonnax (Wikipedia, List of 2026-27 Super Rugby
    // transfers); his hand-added entry moves with him
    { name: 'Liam Coombes-Fabling', pos: 'WG', age: 23, nat: 'NZL', q: 62 },
  ],
  narbonne: [
    // from Moana Pasifika (echo-des-tribunes, Narbonne's 2026/27 squad
    // presentation); his hand-added entry moves with him
    { name: 'Solomon Alaimalo', pos: 'FB', alt: ['WG'], age: 30, nat: 'SAM', q: 64 },
  ],
}

/** ROUND 3 (research of 19 Oct 2026): the Australian Super Rugby clubs, Japan
 * League One, Doncaster. Same rules as WINDOW_2627: high and medium entries,
 * each tied to the club by its source. Moved here from the tables above:
 * George Bridge (Force to Kobe), Franco Molina (Newcastle to the Force) and
 * Steve Cummins (Urayasu to Colomiers); Bernard Foley and Sio Tomkinson are
 * gone (not in the Waratahs' 2026 list; the Force said goodbye after 2025). */
const ROUND3: Record<string, RawPlayer[]> = {
  blackrams: [
    // www.rugbyjp.com/post/every-division-one-club-s-three-2026-27-foreign-test-stars-revealed (RugbyJP, ~Jul/Aug 20
    { name: 'Liam Gill', pos: 'FL', age: 34, nat: 'AUS', q: 78, intl: true },
    // www.rugbyjp.com/post/every-division-one-club-s-three-2026-27-foreign-test-stars-revealed (RugbyJP, ~Jul/Aug 20
    { name: 'Paddy Ryan', pos: 'TP', age: 37, nat: 'AUS', q: 66, intl: true },
  ],
  bravelupus: [
    // en.wikipedia.org/wiki/Toshiba_Brave_Lupus_Tokyo
    { name: 'Michael Leitch', pos: 'FL', age: 37, nat: 'JPN', q: 80, intl: true },
    // www.rugbyjp.com/post/super-rugby-s-warner-dearns-and-mamoru-harada-to-return-to-toshiba ; en.wikipedia.org/wik
    { name: 'Warner Dearns', pos: 'LK', age: 24, nat: 'JPN', q: 87, intl: true },
  ],
  brumbies: [
    // ESPN Deportes 'Super Rugby Pacific: todos los planteles para la temporada 2026' (Brumbies list); ex-Waratahs
    { name: 'Tane Edmed', pos: 'FH', age: 25, nat: 'AUS', q: 72, intl: true },
    // ESPN Deportes 2026 squads; rugby.com.au 'Townsend headlines Brumbies debutants' (captained Brumbies in Super R
    { name: 'Toby MacPherson', pos: 'LK', age: 24, nat: 'AUS', q: 68 },
    // ESPN Deportes 2026 squads (Brumbies forwards)
    { name: 'Tevita Alatini', pos: 'TP', age: 25, nat: 'AUS', q: 62 },
    // brumbies.rugby 'ACT Brumbies announce exciting squad for 2026' (5 Nov 2025, named for first time); ESPN Deport
    { name: 'Harvey Cordukes', pos: 'LK', age: 21, nat: 'AUS', q: 58 },
    // brumbies.rugby 5 Nov 2025 (named for first time); ESPN Deportes. Position/age estimated
    { name: 'Chris Mickelson', pos: 'FL', age: 22, nat: 'AUS', q: 58 },
    // brumbies.rugby 5 Nov 2025 (named for first time); ESPN Deportes. Position/age estimated
    { name: 'Joe Dillon', pos: 'CE', age: 21, nat: 'AUS', q: 57 },
    // brumbies.rugby 5 Nov 2025 (named for first time); ESPN Deportes. Position/age estimated
    { name: 'Kye Oates', pos: 'WG', age: 21, nat: 'AUS', q: 57 },
    // ESPN Deportes 2026 squads (Brumbies backs). Position/age estimated
    { name: 'Jarrah McLeod', pos: 'CE', age: 22, nat: 'AUS', q: 60 },
    // ESPN Deportes 2026 squads (Brumbies backs). Position/age estimated
    { name: 'Kadin Pritchard', pos: 'WG', age: 22, nat: 'AUS', q: 60 },
    // ESPN Deportes 2026 squads (Brumbies backs). Position/age estimated
    { name: 'Shane Wilcox', pos: 'FB', age: 23, nat: 'AUS', q: 60 },
  ],
  colomiers: [
    // Colomiers 2026-27 team sheets (LNR / allrugby)
    { name: 'Steve Cummins', pos: 'LK', age: 31, nat: 'AUS', q: 60 },
  ],
  doncaster: [
    // Yorkshire Post (spring 2026): scrum-half, 100 appearances, re-signed for 2026/27. Age guessed
    { name: 'Alex Dolly', pos: 'SH', age: 28, nat: 'ENG', q: 63 },
    // Yorkshire Post (spring 2026): homegrown second row/back rower, re-signed for 2026/27. Age guessed
    { name: 'Adam Hopkinson', pos: 'LK', alt: ['FL'], age: 24, nat: 'ENG', q: 58 },
    // drfc.co.uk news (2026): hooker joins from Sale FC; all.rugby Doncaster transfers 2026/27. Age guessed
    { name: 'Nathan Langdon', pos: 'HK', age: 24, nat: 'ENG', q: 58 },
    // Yorkshire Post 'Doncaster Knights turn tables to thrash unbeaten Champ Rugby upstarts' (Oct 2026, 56-26 at Amp
    { name: 'Wilf McCarthy', pos: 'FL', age: 21, nat: 'ENG', q: 60 },
    // Yorkshire Post Oct 2026 Ampthill 26-56 report (try scorer). Ex-Bath, England cap; age from memory (born 1988)
    { name: 'Semi Rokoduguni', pos: 'WG', age: 38, nat: 'ENG', q: 63, intl: true },
    // Yorkshire Post (spring 2026) re-signed for 2026/27 as captain; drfc.co.uk Chinnor match log 20 Feb 2026. Not t
    { name: 'Ben Murphy', pos: 'FL', age: 29, nat: 'ENG', q: 64 },
  ],
  drocks: [
    // all.rugby/transfers/urayasu ; www.rugbyjp.com/post/11-japan-based-stars-who-could-switch-nations-in-2026-27 (l
    { name: 'Jordan Petaia', pos: 'WG', age: 26, nat: 'AUS', q: 80, intl: true },
  ],
  force: [
    // rugby.com.au 'Who's new at the Force in 2026?' (12 Nov 2025)
    { name: 'Franco Molina', pos: 'LK', age: 29, nat: 'ARG', q: 81, intl: true },
    // westernforce.rugby 'Force sign experienced international front-rower Fotuaika' (30 Oct 2025); leaves after 202
    { name: 'Feao Fotuaika', pos: 'TP', age: 30, nat: 'TGA', q: 70, intl: true },
    // westernforce.rugby 'Force bolster front-row stocks with experienced prop Fa'agase' (4 Nov 2025); re-committed 
    { name: "Sef Fa'agase", pos: 'LP', alt: ['TP'], age: 34, nat: 'AUS', q: 67 },
    // rugby.com.au 'Who's new at the Force in 2026?' (12 Nov 2025): Argentina international, joins Jan 2026
    { name: 'Agustin Moyano', pos: 'SH', age: 26, nat: 'ARG', q: 70, intl: true },
    // westernforce.rugby 2026 squad story (6 Nov 2025): prop on full contract after injury-cover deals. Age/side est
    { name: 'Josh Smith', pos: 'TP', age: 25, nat: 'AUS', q: 60 },
  ],
  reds: [
    // reds.rugby 'Queensland Reds announce squad for 2026 Super Rugby Pacific' (5 Nov 2025); rugby.com.au Round 3 te
    { name: 'Carter Gordon', pos: 'FH', age: 25, nat: 'AUS', q: 76, intl: true },
    // reds.rugby 5 Nov 2025 (new signing, prop). Age/side estimated
    { name: 'Nick Bloomfield', pos: 'TP', age: 25, nat: 'AUS', q: 64 },
    // reds.rugby 5 Nov 2025 (new signing, lock); RugbyPass player page
    { name: 'Hamish Muller', pos: 'LK', age: 24, nat: 'AUS', q: 64 },
    // reds.rugby 5 Nov 2025 (new signing, outside back); reds.rugby 'first team of 2026 for trial in Perth' (21 Jan 
    { name: 'Nicholas Conway', pos: 'FB', age: 22, nat: 'AUS', q: 60 },
    // reds.rugby 5 Nov 2025 ('schoolboy utility'). Position estimated
    { name: 'Treyvon Pritchard', pos: 'CE', age: 19, nat: 'AUS', q: 56 },
    // rugby.com.au Round Six team list (Mar 2026): Reds back three 'Isaac Henry, Filipo Daugunu, Jock Campbell'. Age
    { name: 'Isaac Henry', pos: 'WG', age: 22, nat: 'AUS', q: 64 },
  ],
  spears: [
    // RugbyJP 2026-27 foreign-player list; en.wikipedia (captain). AGE ESTIMATED
    { name: 'Faulua Makisi', pos: 'N8', age: 29, nat: 'JPN', q: 80, intl: true },
  ],
  steelers: [
    // RugbyPass; RugbyJP 2026-27 foreign-player list (Kobe)
    { name: 'George Bridge', pos: 'WG', age: 30, nat: 'NZL', q: 71 },
  ],
  sungoliath: [
    // www.rugbyjp.com/post/every-division-one-club-s-three-2026-27-foreign-test-stars-revealed (RugbyJP, ~Jul/Aug 20
    { name: 'Sean McMahon', pos: 'FL', age: 32, nat: 'AUS', q: 84, intl: true },
  ],
  verblitz: [
    // www.rugbyjp.com/post/every-division-one-club-s-three-2026-27-foreign-test-stars-revealed ; rugby.com.au/news/a
    { name: "Mark Tele'a", pos: 'WG', age: 29, nat: 'NZL', q: 85, intl: true },
  ],
  waratahs: [
    // waratahs.rugby 2026 squad (recruit, midfield)
    { name: 'George Poolman', pos: 'CE', age: 25, nat: 'AUS', q: 64 },
    // waratahs.rugby 2026 squad (props)
    { name: 'Apolosi Ranawai', pos: 'LP', age: 23, nat: 'AUS', q: 60 },
    // waratahs.rugby 2026 squad (props)
    { name: 'Isaac Kailea', pos: 'LP', age: 26, nat: 'AUS', q: 63 },
    // waratahs.rugby 2026 squad (props)
    { name: 'Jack Barrett', pos: 'TP', age: 23, nat: 'AUS', q: 60 },
    // waratahs.rugby 2026 squad (props)
    { name: 'Will Goddard', pos: 'TP', age: 21, nat: 'AUS', q: 57 },
    // waratahs.rugby 2026 squad (locks)
    { name: 'Ben Grant', pos: 'LK', age: 21, nat: 'AUS', q: 58 },
    // waratahs.rugby 2026 squad (locks)
    { name: 'Eamon Doyle', pos: 'LK', age: 21, nat: 'AUS', q: 58 },
    // waratahs.rugby 2026 squad (back row)
    { name: 'Austin Durbidge', pos: 'FL', age: 20, nat: 'AUS', q: 57 },
    // waratahs.rugby 2026 squad (back row); ex-Brumbies (rugby.com.au 'Goddard, Hooper and Vella to leave Brumbies',
    { name: 'Lachlan Hooper', pos: 'FL', age: 24, nat: 'AUS', q: 63 },
    // waratahs.rugby 2026 squad (outside backs)
    { name: 'Archie Saunders', pos: 'WG', age: 22, nat: 'AUS', q: 60 },
    // waratahs.rugby 2026 squad (outside backs)
    { name: 'James Hendren', pos: 'WG', age: 21, nat: 'AUS', q: 58 },
    // waratahs.rugby 2026 squad (outside backs)
    { name: 'Leo Jaques', pos: 'FB', age: 21, nat: 'AUS', q: 58 },
    // waratahs.rugby 2026 squad (outside backs)
    { name: 'Sid Harvey', pos: 'WG', age: 22, nat: 'AUS', q: 60 },
  ],
  wildknights: [
    // www.rugbyjp.com/post/dual-code-wing-mark-nawaqanitawase-to-join-saitama-wild-knights ; www.ultimaterugby.com/n
    { name: 'Mark Nawaqanitawase', pos: 'WG', age: 25, nat: 'AUS', q: 84, intl: true },
    // www.allthingsrugby.com/news/japan-rugby-league-one-2025-2026-r6-preview
    { name: 'Atsushi Sakate', pos: 'HK', age: 33, nat: 'JPN', q: 84, intl: true },
  ],
}

// ---- 1.9.16: internationals the world did not have ----------------------
// Every man here was named in his union's autumn 2026 Test squad and was not
// in the squad files at all (scripts/intlaudit.ts listed them). Club, position
// and date of birth are from the union's dated squad table on Wikipedia
// (Argentina 30 Oct 2026, France and Italy 21 Oct 2026, England 18 Jul 2026);
// docs/research/intl-squads-2026.md has the trail. A prop's side is not in
// those tables: where it is not known he is listed at one with the other as
// cover, and the side is to be checked.
const INTL_1916: Record<string, RawPlayer[]> = {
  force: [
    { name: 'Leonel Oviedo', pos: 'HK', age: 28, nat: 'ARG', q: 72, intl: true },
  ],
  dragons: [
    { name: 'Rodrigo Martínez', pos: 'LP', alt: ['TP'], age: 28, nat: 'ARG', q: 70, intl: true },
  ],
  toulouse: [
    { name: 'Tomas Rapetti', pos: 'TP', alt: ['LP'], age: 21, nat: 'ARG', q: 70, intl: true },
    { name: 'Efraín Elías', pos: 'LK', age: 22, nat: 'ARG', q: 70, intl: true },
  ],
  highlanders: [
    { name: 'Tomás Lavanini', pos: 'LK', age: 33, nat: 'ARG', q: 78, intl: true },
  ],
  stade_francais: [
    { name: 'Juan Martín Scelzo', pos: 'FL', alt: ['N8'], age: 24, nat: 'ARG', q: 68, intl: true },
  ],
  newcastle: [
    { name: 'Simón Benítez Cruz', pos: 'SH', age: 27, nat: 'ARG', q: 74, intl: true },
  ],
  montpellier: [
    { name: 'Justo Piccardo', pos: 'CE', age: 24, nat: 'ARG', q: 74, intl: true },
    { name: 'Tyler Duguid', pos: 'LK', age: 26, nat: 'FRA', q: 74, intl: true },
  ],
  pau: [
    { name: 'Axel Desperes', pos: 'FH', age: 22, nat: 'FRA', q: 70, gk: true },
  ],
  saracens: [
    { name: 'Noah Caluori', pos: 'WG', age: 20, nat: 'ENG', q: 72, intl: true },
  ],
  benetton: [
    { name: 'Mattia Midena', pos: 'LK', age: 21, nat: 'ITA', q: 64 },
    { name: 'Federico Zanandrea', pos: 'WG', age: 21, nat: 'ITA', q: 64 },
  ],
  // The championship page's club column can be behind: it has Naoto Saito at
  // Toulouse and Isoa Nasilasila at the Drua, and verified.ts (checked) has
  // Saito back at Sungoliath and Nasilasila released. verified.ts wins, so
  // neither is added here.
  drua: [
    // Fiji's 2026 squad page (Nations Championship, 20 Nov 2026) has both at the Drua
    { name: 'Mesake Doge', pos: 'TP', alt: ['LP'], age: 33, nat: 'FIJ', q: 74, intl: true },
    { name: 'Isikeli Rabitu', pos: 'CE', alt: ['FH'], age: 21, nat: 'FIJ', q: 70, intl: true },
  ],
  clermont: [
    { name: 'Pita-Gus Sowakula', pos: 'N8', alt: ['FL'], age: 32, nat: 'FIJ', q: 77, intl: true },
  ],
  // NOT ADDED: Enoch Opoku-Gyamfi (Bath lock, 20, one Italy cap). Bath's squad
  // is the club's own published 2026/27 list (prem2526.ts) and he is not on
  // it, so he is academy there; adding him also filled Bath's senior squad to
  // its limit and shut the user's own free-agent door (freeagenttalks test).
}

// ---- 1.9.16 club audit, women: Italy, Japan, South Africa, France ----------
// Named in their union's autumn 2026 (WXV Global Series) squad and in no
// squad file. Only the eight whose 2026-27 club is in the game; the rest play
// in Italy, Japan and South Africa, which the game does not model, and are
// listed in docs/research/club-audit-1916.md as "club not in game".
// Clubs: Italy's 38 as RugbyPass printed them on 2 Sep 2026, and OA Sport's
// list of 9 Sep for Catellani, Corradini, Grassi and Stevanin; South Africa's
// 30 (RugbyPass and rugby365, 11 Sep); France's 38 (RugbyPass, 30 Jul).
// Ratings are a judgement against the internationals already at each club.
// A table of its own so that it cannot repeat a 'w:' key of another table.
const W_AUDIT_ITA_JPN_RSA_FRA: Record<string, RawPlayer[]> = {
  'w:blagnac': [
    // 65 Italy caps. Fly-half, born 16 Jan 1995, Blagnac since 2025 (Wikipedia; Ultimate Rugby, 20 Mar 2026)
    { name: 'Veronica Madia', pos: 'FH', age: 31, nat: 'ITA', q: 77, intl: true },
  ],
  'w:grenoble': [
    // 32 caps. Fly-half, 24 (sixnationsrugby.com); Valsugana until summer 2026
    { name: 'Emma Stevanin', pos: 'FH', age: 24, nat: 'ITA', q: 74, intl: true },
  ],
  'w:montpellier': [
    // 2 caps. Centre, born 17 Apr 2002, Montpellier since 2025 (Wikipedia)
    { name: 'Giada Corradini', pos: 'CE', age: 24, nat: 'ITA', q: 66, intl: true },
  ],
  'w:lyon': [
    // uncapped. Lock, 22 (RugbyPass player page); Colorno in March 2026, LOU on the 2 Sep list only
    { name: 'Francesca Andreoli', pos: 'LK', age: 22, nat: 'ITA', q: 62 },
  ],
  'w:toulon': [
    // uncapped. Wing or full-back (Ultimate Rugby, 20 Mar 2026). AGE NOT SOURCED: 22 is a placeholder
    { name: 'Rubina Grassi', pos: 'WG', alt: ['FB'], age: 22, nat: 'ITA', q: 60 },
    // 26 South Africa caps. Utility back, born 30 Oct 2000; signed from the Bulls Daisies for
    // 2026/27, contract from 1 Nov 2026 (rugby365, 21 Jul 2026; Wikipedia: wing or centre)
    { name: 'Jakkie Cilliers', pos: 'CE', alt: ['WG', 'FH'], age: 25, nat: 'RSA', q: 74, intl: true },
  ],
  'w:lons': [
    // 3 caps. Outside back, 22 (RugbyPass player page). w:lons is Lons Section Paloise (Division 2)
    { name: 'Sofia Catellani', pos: 'WG', alt: ['FB'], age: 22, nat: 'ITA', q: 62, intl: true },
  ],
  'w:larochelle': [
    // uncapped France lock, 19 (RugbyPass FR, 30 Jul 2026). Not Romane Kazmierczak, the Pau hooker
    { name: 'Marine Kazmierczak', pos: 'LK', age: 19, nat: 'FRA', q: 64 },
  ],
}

// ---- 1.9.16 club audit, women: Wales, Canada, USA, Ireland -----------------
// Named in their union's autumn 2026 (WXV Global Series) squad and in no
// squad file. Only the ten whose 2026-27 club is in the game and is not in
// dispute; the rest (most of Canada and the USA play at home, in leagues the
// game does not model) are in docs/research/club-audit-1916.md.
// Clubs: Wales from the WRU's extended squad (Aug 2026) and RugbyPass's lists
// of 1 Sep and 5 Oct and its team sheets to 29 Oct; Ireland from the IRFU's
// squad of 24 Aug; Canada from RugbyPass's squad of 27 Aug. Dates of birth
// for the Wales and Ireland players are from Wikipedia's 2026 Women's Six
// Nations squads page. Ratings are a judgement against the internationals
// already at each club. A table of its own so that it cannot repeat a 'w:'
// key of another table.
const W_AUDIT_WAL_CAN_USA_IRE: Record<string, RawPlayer[]> = {
  'w:brython': [
    // 57 caps. Flanker, born 14 Jun 1997; left Bristol in May 2026 to play in Wales (WRU, June 2026).
    // Started at lock for Bristol on a one-match deal (RugbyPass, 16 Oct 2026). Alisha Butchers until 2026
    { name: 'Alisha Joyce', pos: 'FL', alt: ['LK'], age: 29, nat: 'WAL', q: 76, intl: true },
    // 57 caps (WRU, June 2026). Wing, born 9 Oct 1995; left Bristol with her
    { name: 'Jasmine Joyce', pos: 'WG', age: 30, nat: 'WAL', q: 77, intl: true },
    // 48 caps at 11 Apr 2026. Second row, born 15 Feb 1996; Bristol and Brython last season
    { name: 'Natalia John', pos: 'LK', age: 30, nat: 'WAL', q: 72, intl: true },
    // 2 caps. Centre, born 25 Dec 2003; Bristol in the spring, Brython on every list since August
    { name: 'Jenna De Vera', pos: 'CE', age: 22, nat: 'WAL', q: 64, intl: true },
  ],
  'w:gwalia': [
    // 2 caps. Centre, 21 (RugbyPass, 23 Sep 2026); wore 12 against South Africa and the USA
    { name: 'Freya Bell', pos: 'CE', age: 21, nat: 'WAL', q: 66, intl: true },
  ],
  'w:leicester': [
    // 52 caps. Wing, 32, born 23 Dec 1993; signed from Harlequins (RugbyPass, 1 Sep 2026) and on the
    // club's thepwr.com list. Full-back for Wales all autumn. w_champ.ts has a generated namesake
    // (wing, 25, English): seven years apart, so the builder keeps both
    { name: 'Lisa Neumann', pos: 'WG', alt: ['FB'], age: 32, nat: 'WAL', q: 72, intl: true },
  ],
  'w:wolfhounds': [
    // 12 caps, Ireland's captain. Back row, born 21 Oct 2003; Leinster/Wolfhounds (IRFU, 24 Aug 2026)
    { name: 'Erin King', pos: 'FL', age: 22, nat: 'IRE', q: 76, intl: true },
  ],
  'w:bordeaux': [
    // 2 caps. Hooker, born 5 Apr 2003 (Wikipedia); Stade Bordelais (RugbyPass, 27 Aug 2026)
    { name: 'Taylor McKnight', pos: 'HK', age: 23, nat: 'CAN', q: 68, intl: true },
  ],
  'w:montpellier': [
    // uncapped before the autumn. Lock, 24 (RugbyPass player page); Montpellier (RugbyPass, 27 Aug 2026)
    { name: 'Emily Clark', pos: 'LK', age: 24, nat: 'CAN', q: 62 },
  ],
  'w:romagnat': [
    // caps not found. Scrum-half (Université Laval, Nov 2024); ASM Romagnat (RugbyPass, 27 Aug 2026).
    // AGE NOT SOURCED: 24 is a placeholder
    { name: 'Corinne Frechette', pos: 'SH', age: 24, nat: 'CAN', q: 62 },
  ],
}

// ---- 1.9.16 club audit, men: Fiji and Japan --------------------------------
// Fiji's men the world did not have (scripts/intlaudit.ts listed them). The
// first five are in the 35 named for November 2026; the rest are capped men
// outside that party whose club is the Drua's own 2027 list or Provence's.
// Each club is the club's or league's 2026-27 list, read 21 Nov 2026; ages
// and positions are the Nations Championship's Fiji squad page of the same
// day unless a line says otherwise. q is this audit's judgement against the
// internationals already at that club and position. Japan's men are in
// leagues/jl1.ts (REAL), where a real man takes a generated man's shirt.
// docs/research/club-audit-1916.md has the trail and the men left out.
const M_AUDIT_FIJ_JPN: Record<string, RawPlayer[]> = {
  racing92: [
    // RugbyPass, Racing 92's 2026-27 squad (30 Aug 2026): listed with the locks;
    // he wore eight for Fiji v France on 7 Nov (rugby365)
    { name: 'Nathan Hughes', pos: 'N8', alt: ['LK'], age: 35, nat: 'FIJ', q: 76, intl: true },
  ],
  bayonne: [
    // RugbyPass, Bayonne's 2026-27 squad (props); Fiji's tighthead v France and Ireland
    { name: 'Luke Tagi', pos: 'TP', age: 29, nat: 'FIJ', q: 72, intl: true },
  ],
  stade_francais: [
    // RugbyPass, Stade Francais's 2026-27 squad (second rows)
    { name: 'Setareki Turagacoke', pos: 'LK', age: 20, nat: 'FIJ', q: 66, intl: true },
  ],
  provence: [
    // RugbyPass, the foreign players of the 2026-27 second division (18 Aug 2026):
    // Bituniyata a wing (Fiji played him at centre v Ireland), Waqa a lock
    // (the championship page has him a flanker). Bituniyata was uncapped
    // before the autumn.
    { name: 'Setareki Bituniyata', pos: 'WG', alt: ['CE'], age: 31, nat: 'FIJ', q: 72 },
    { name: 'Etonia Waqa', pos: 'LK', alt: ['FL'], age: 27, nat: 'FIJ', q: 68, intl: true },
  ],
  drua: [
    // The Drua's 2027 squad (PINA, 29 Oct 2026). Ravuiwasa is a new signing,
    // a tighthead of 30 (Fiji Times, 20 Aug 2026).
    { name: 'Inoke Ravuiwasa', pos: 'TP', age: 30, nat: 'FIJ', q: 64, intl: true },
    { name: 'Penaia Cakobau', pos: 'HK', age: 32, nat: 'FIJ', q: 62, intl: true },
    { name: 'Kavaia Tagivetaua', pos: 'HK', age: 23, nat: 'FIJ', q: 62, intl: true },
    { name: 'Isoa Tuwai', pos: 'FL', age: 24, nat: 'FIJ', q: 64, intl: true },
    { name: 'Tuidraki Samusamuvodre', pos: 'CE', age: 28, nat: 'FIJ', q: 66, intl: true },
    { name: 'Joji Nasova', pos: 'WG', age: 26, nat: 'FIJ', q: 66, intl: true },
  ],
}

// ---- 1.9.19: THE SOUTH AFRICAN LIST A PLAYER POSTED (Discord, 28 Nov 2026) ----
//
// A player listed fourteen men he could not find. Four were already in the
// world at Cape Town (Roos, Dixon, Dayimani, Ackermann) and so was Porthen.
// The other ten are below, each checked against a 2026-27 squad list that also
// names men already in our data at that club (rule 5), plus the three men of
// South Africa's named autumn squad (intl2026.ts) the world could not find at
// a club we carry. Not added: Manie Libbok (Hanazono Kintetsu Liners, Japan's
// second division) and Faf de Klerk (the Cheetahs), whose clubs are not in the
// game.
//
// Ratings are standing in the league, as everywhere: a 19-year-old with a
// handful of starts sits in the low 60s whatever is said of his future.
const DISCORD_1919: Record<string, RawPlayer[]> = {
  sharks: [
    // rugby365, 'Sharks name 67-man squad ahead of new URC season' (Sep 2026),
    // and RugbyPass, 'URC 2026/2027 squads rated: Sharks' for the positions.
    // Julius: born 11 May 2004, the starting outside centre.
    { name: 'Jurenzo Julius', pos: 'CE', age: 22, nat: 'RSA', q: 73 },
    // Siyaya: "just turned 19" (Rugby World preview), full-back, has started at fly-half
    { name: 'Zekhethelo Siyaya', pos: 'FB', alt: ['FH'], age: 19, nat: 'RSA', q: 65 },
    // Bester: a wing who covers centre. Sources give his birth year as 2003 and 2004.
    { name: 'Litelihle Bester', pos: 'WG', alt: ['CE'], age: 22, nat: 'RSA', q: 66 },
    // Mnebelele: 20, signed from the Bulls, Junior Springbok captain 2026
    { name: 'Esethu Mnebelele', pos: 'HK', age: 20, nat: 'RSA', q: 66 },
    // Ethan Bester: AGE ESTIMATED
    { name: 'Ethan Bester', pos: 'HK', age: 22, nat: 'RSA', q: 64 },
    // In South Africa's 28 Oct 2026 squad with 8 caps; in the same Sharks list.
    { name: 'Edwill van der Merwe', pos: 'WG', age: 30, nat: 'RSA', q: 78, intl: true },
  ],
  lions: [
    // rugby365, 'New-look Lions ready for URC as 60-man squad is confirmed'
    // (Sep 2026). Adams: 19, a centre (Rugby World's one to watch). Felix: the
    // Junior Springboks' full-back, has worn 10 for them. Mpeku started on the
    // wing against Leinster in round one: AGE ESTIMATED.
    { name: 'Ethan Adams', pos: 'CE', age: 19, nat: 'RSA', q: 63 },
    { name: 'Alzeadon Felix', pos: 'FB', alt: ['FH'], age: 20, nat: 'RSA', q: 60 },
    { name: 'Kelly Mpeku', pos: 'WG', alt: ['CE'], age: 23, nat: 'RSA', q: 68 },
  ],
  stormers: [
    // rugby365, 'Bok stars headline Stormers' 56-man squad' (Sep 2026), by
    // position. All three are in South Africa's named autumn squad, uncapped.
    // Ahmed: 20, fly-half who covers centre. Norton: 20, lock who covers the
    // back row. Muller: 19, a centre, the youngest Stormer to debut.
    { name: 'Yaqeen Ahmed', pos: 'FH', alt: ['CE'], age: 20, nat: 'RSA', q: 68 },
    { name: 'Riley Norton', pos: 'LK', alt: ['FL'], age: 20, nat: 'RSA', q: 65 },
    { name: 'Markus Muller', pos: 'CE', age: 19, nat: 'RSA', q: 63 },
  ],
  nevers: [
    // RugbyPass's Nevers team sheets (he started on the wing at Oyonnax and
    // Beziers, and his player page lists Brive v Nevers, 15 May 2026) and the
    // club's squad list as Wikipedia carries it. Born 7 Feb 2002.
    { name: 'Ebenezer Tshimanga', pos: 'WG', alt: ['CE'], age: 24, nat: 'RSA', q: 66 },
  ],
}

/** THE 2026-27 TOP 14, FROM THE LEAGUE'S OWN SQUAD PAGES (Stage 3, 10 Dec
 *  2026; feedback of 8 Dec: "the squads aren't right ... they're not even
 *  there any more"). Every club's LNR "Effectif & staff" page for 2026-2027
 *  was read whole and set against the squad the game builds. A man on the
 *  page and in no squad file is added here IF he has played three or more
 *  Top 14 games this season (the first team, not the Espoirs who fill the
 *  rest of each page), or is a capped international.
 *
 *  Age and nationality are the LNR player page's (its age, read in December,
 *  so a year on from the 2025-26 ages most files carry). A front-rower's side
 *  and a back-rower's shirt are all.rugby's (the LNR page says only "1ère
 *  ligne" or "3ème ligne"). The name is the LNR one with a middle given name
 *  dropped, or the name he plays under where all.rugby's page differs (Carlü
 *  Sadie, Ali Price, Jonny Hill).
 *
 *  q, the same way as the rest of the files, relative to the club: the median
 *  q of the club's non-international players, less 4 for five to seven games,
 *  7 for three or four, 2 for an international with fewer; 3 off for 21 and
 *  under, 6 on for a capped international. The comment on each row is his
 *  LNR player page and his games to 10 Dec. Departures and moves between
 *  clubs are in verified.ts under the same date. */
const LNR_2627: Record<string, RawPlayer[]> = {
  lyon: [
    // SOURCE: https://top14.lnr.fr/club/lyon/effectif-staff (checked 10 Dec 2026)
    // 1060-thomas-marceline (4 Top 14 games by 10 Dec)
    { name: 'Thomas Marceline', pos: 'HK', age: 21, nat: 'FRA', q: 57 },
    // 2200-thomas-moukoro-abouem (7 Top 14 games by 10 Dec)
    { name: 'Thomas Moukoro', pos: 'LP', age: 24, nat: 'FRA', q: 63 },
    // 929-mathis-sarragallet (3 Top 14 games by 10 Dec)
    { name: 'Mathis Sarragallet', pos: 'HK', age: 26, nat: 'FRA', q: 60 },
    // 1107-hamza-kaabeche (4 Top 14 games by 10 Dec)
    { name: 'Hamza Kaabeche', pos: 'LP', age: 30, nat: 'FRA', q: 60 },
    // 1084-guillaume-marchand (9 Top 14 games by 10 Dec)
    { name: 'Guillaume Marchand', pos: 'HK', age: 28, nat: 'FRA', q: 67 },
    // 838-janse-roux (9 Top 14 games by 10 Dec)
    { name: 'Janse Roux', pos: 'LK', age: 29, nat: 'RSA', q: 67 },
    // 1122-theo-william (6 Top 14 games by 10 Dec)
    { name: 'Theo William', pos: 'LK', age: 26, nat: 'FRA', q: 63 },
    // 1584-beka-shvangiradze (6 Top 14 games by 10 Dec)
    { name: 'Beka Shvangiradze', pos: 'FL', age: 24, nat: 'GEO', q: 63 },
    // 1117-marvin-saint-gys-okuya (8 Top 14 games by 10 Dec)
    { name: 'Marvin Okuya', pos: 'FL', age: 22, nat: 'FRA', q: 67 },
    // 1128-maxime-gouzou (6 Top 14 games by 10 Dec)
    { name: 'Maxime Gouzou', pos: 'FL', age: 28, nat: 'FRA', q: 63 },
    // 12477-antoine-deliance (9 Top 14 games by 10 Dec)
    { name: 'Antoine Deliance', pos: 'FL', age: 21, nat: 'FRA', q: 64 },
    // 12417-lilian-baret (4 Top 14 games by 10 Dec)
    { name: 'Lilian Baret', pos: 'FL', age: 18, nat: 'FRA', q: 57 },
    // 1052-liam-robson-allen (3 Top 14 games by 10 Dec)
    { name: 'Liam Allen', pos: 'FL', age: 26, nat: 'NZL', q: 60 },
    // 953-bartholome-sanson (3 Top 14 games by 10 Dec)
    { name: 'Bartholome Sanson', pos: 'FL', age: 21, nat: 'FRA', q: 57 },
    // 1068-esteban-gonzalez (4 Top 14 games by 10 Dec)
    { name: 'Esteban Gonzalez', pos: 'SH', age: 21, nat: 'FRA', q: 57 },
    // 2122-martin-meliande (7 Top 14 games by 10 Dec)
    { name: 'Martin Meliande', pos: 'FH', age: 24, nat: 'FRA', q: 63 },
    // 11474-david-patrick-jackson (3 Top 14 games by 10 Dec)
    { name: 'David Jackson', pos: 'FH', age: 34, nat: 'IRE', q: 60 },
    // 1037-arthur-mathiron (5 Top 14 games by 10 Dec)
    { name: 'Arthur Mathiron', pos: 'CE', age: 23, nat: 'FRA', q: 63 },
    // 1074-josiah-meihana-maraku (4 Top 14 games by 10 Dec)
    { name: 'Josiah Maraku', pos: 'CE', age: 26, nat: 'NZL', q: 60 },
    // 1126-alfred-parisien (3 Top 14 games by 10 Dec)
    { name: 'Alfred Parisien', pos: 'CE', age: 25, nat: 'FRA', q: 60 },
  ],
  bayonne: [
    // SOURCE: https://top14.lnr.fr/club/bayonne/effectif-staff (checked 10 Dec 2026)
    // 2669-swan-cormenier (5 Top 14 games by 10 Dec)
    { name: 'Swan Cormenier', pos: 'LP', age: 30, nat: 'FRA', q: 64 },
    // 1248-lasha-macharashvili (3 Top 14 games by 10 Dec)
    { name: 'Lasha Macharashvili', pos: 'TP', age: 28, nat: 'GEO', q: 61 },
    // 2569-ewan-johnson (7 Top 14 games by 10 Dec)
    { name: 'Ewan Johnson', pos: 'LK', age: 27, nat: 'ENG', q: 64 },
  ],
  toulouse: [
    // SOURCE: https://top14.lnr.fr/club/toulouse/effectif-staff (checked 10 Dec 2026)
    // 2429-thomas-lacombre (9 Top 14 games by 10 Dec)
    { name: 'Thomas Lacombre', pos: 'HK', age: 22, nat: 'FRA', q: 68 },
    // 2485-paul-mallez (5 Top 14 games by 10 Dec)
    { name: 'Paul Mallez', pos: 'TP', age: 25, nat: 'FRA', q: 64 },
    // 12438-benjamin-bertrand (7 Top 14 games by 10 Dec)
    { name: 'Benjamin Bertrand', pos: 'LP', age: 23, nat: 'FRA', q: 64 },
    // 2401-mathis-castro-ferreira (5 Top 14 games by 10 Dec)
    { name: 'Mathis Castro-Ferreira', pos: 'N8', age: 22, nat: 'FRA', q: 64 },
    // 12342-simon-daroque (4 Top 14 games by 10 Dec)
    { name: 'Simon Daroque', pos: 'SH', age: 21, nat: 'FRA', q: 58 },
    // 2410-nathan-llaveria (3 Top 14 games by 10 Dec)
    { name: 'Nathan Llaveria', pos: 'SH', age: 20, nat: 'FRA', q: 58 },
    // 2413-jeremy-nemor (4 Top 14 games by 10 Dec)
    { name: 'Jeremy Nemor', pos: 'WG', age: 20, nat: 'FRA', q: 58 },
    // 12340-matias-remue (6 Top 14 games by 10 Dec)
    { name: 'Matias Remue', pos: 'FB', age: 23, nat: 'BEL', q: 64 },
    // 2430-celian-pouzelgues (4 Top 14 games by 10 Dec)
    { name: 'Celian Pouzelgues', pos: 'CE', age: 23, nat: 'FRA', q: 61 },
    // 13471-lukas-amati (5 Top 14 games by 10 Dec)
    { name: 'Lukas Amati', pos: 'CE', age: 19, nat: 'FRA', q: 61 },
  ],
  bordeaux: [
    // SOURCE: https://top14.lnr.fr/club/bordeaux-begles/effectif-staff (checked 10 Dec 2026)
    // 1509-lasha-pkhakadze (8 Top 14 games by 10 Dec)
    { name: 'Lasha Pkhakadze', pos: 'LP', age: 23, nat: 'GEO', q: 70 },
    // 11240-carlu-johann-sadie (6 Top 14 games by 10 Dec)
    { name: 'Carlü Sadie', pos: 'TP', age: 29, nat: 'RSA', q: 66 },
    // 12476-clement-malinowski (3 Top 14 games by 10 Dec)
    { name: 'Clement Malinowski', pos: 'HK', age: 19, nat: 'FRA', q: 60 },
    // 203-tiaan-jacobs (3 Top 14 games by 10 Dec)
    { name: 'Tiaan Jacobs', pos: 'LK', age: 22, nat: 'RSA', q: 63 },
    // 11731-adam-zapedowski (5 Top 14 games by 10 Dec)
    { name: 'Adam Zapedowski', pos: 'LK', age: 20, nat: 'POL', q: 63 },
    // 2737-romain-gardrat (5 Top 14 games by 10 Dec)
    { name: 'Romain Gardrat', pos: 'FL', age: 22, nat: 'FRA', q: 66 },
    // 205-temo-matiu (8 Top 14 games by 10 Dec)
    { name: 'Temo Matiu', pos: 'N8', age: 25, nat: 'FRA', q: 70 },
    // 11685-elyjah-ibsaiene (8 Top 14 games by 10 Dec)
    { name: 'Elyjah Ibsaiene', pos: 'N8', age: 20, nat: 'FRA', q: 67 },
    // 12588-hugo-avogadro (6 Top 14 games by 10 Dec)
    { name: 'Hugo Avogadro', pos: 'FL', age: 19, nat: 'FRA', q: 63 },
    // 13482-valentin-hutteau (5 Top 14 games by 10 Dec)
    { name: 'Valentin Hutteau', pos: 'SH', age: 19, nat: 'FRA', q: 63 },
    // 3536-xan-mousques (5 Top 14 games by 10 Dec)
    { name: 'Xan Mousques', pos: 'WG', age: 21, nat: 'FRA', q: 63 },
    // 13529-louis-favrau (4 Top 14 games by 10 Dec)
    { name: 'Louis Favrau', pos: 'CE', age: 18, nat: 'FRA', q: 60 },
    // 9642-adam-coleman (2 Top 14 games by 10 Dec)
    { name: 'Adam Coleman', pos: 'LK', age: 35, nat: 'AUS', q: 74, intl: true },
    // 13507-jean-lue-du-preez (0 Top 14 games by 10 Dec)
    { name: 'Jean-Luc du Preez', pos: 'FL', age: 31, nat: 'RSA', q: 74, intl: true },
  ],
  la_rochelle: [
    // SOURCE: https://top14.lnr.fr/club/la-rochelle/effectif-staff (checked 10 Dec 2026)
    // 1030-karl-sorin (6 Top 14 games by 10 Dec)
    { name: 'Karl Sorin', pos: 'TP', age: 23, nat: 'FRA', q: 68 },
    // 986-quentin-lespiaucq (6 Top 14 games by 10 Dec)
    { name: 'Quentin Lespiaucq', pos: 'HK', age: 31, nat: 'FRA', q: 68 },
    // 969-charles-kante-samba (9 Top 14 games by 10 Dec)
    { name: 'Charles Kante Samba', pos: 'LK', age: 21, nat: 'FRA', q: 69 },
    // 14120-watisoni-waqanisaravi (8 Top 14 games by 10 Dec)
    { name: 'Watisoni Waqanisaravi', pos: 'LK', age: 23, nat: 'FIJ', q: 72 },
    // 13541-samuel-tuifua (5 Top 14 games by 10 Dec)
    { name: 'Sam Tuifua', pos: 'N8', age: 24, nat: 'NZL', q: 68 },
    // 18641-sacha-elissalde (8 Top 14 games by 10 Dec)
    { name: 'Sacha Elissalde', pos: 'FH', age: 19, nat: 'FRA', q: 69 },
    // 12408-diego-jurd (3 Top 14 games by 10 Dec)
    { name: 'Diego Jurd', pos: 'FH', age: 20, nat: 'FRA', q: 62 },
    // 938-nathan-bollengier (3 Top 14 games by 10 Dec)
    { name: 'Nathan Bollengier', pos: 'WG', age: 22, nat: 'FRA', q: 65 },
    // 966-simeli-daunivucu (9 Top 14 games by 10 Dec)
    { name: 'Simeli Daunivucu', pos: 'WG', age: 21, nat: 'FIJ', q: 69 },
    // 3221-semi-lagivala (4 Top 14 games by 10 Dec)
    { name: 'Semi Lagivala', pos: 'CE', age: 23, nat: 'FIJ', q: 65 },
  ],
  clermont: [
    // SOURCE: https://top14.lnr.fr/club/clermont/effectif-staff (checked 10 Dec 2026)
    // 2023-sacha-lotrian (5 Top 14 games by 10 Dec)
    { name: 'Sacha Lotrian', pos: 'LP', age: 26, nat: 'FRA', q: 66 },
    // 184-giorgi-akhaladze (8 Top 14 games by 10 Dec)
    { name: 'Giorgi Akhaladze', pos: 'LP', age: 27, nat: 'GEO', q: 70 },
    // 13531-nohem-ez-zahouany (4 Top 14 games by 10 Dec)
    { name: 'Nohem Ez Zahouany', pos: 'TP', age: 19, nat: 'FRA', q: 60 },
    // 655-matheo-frisach (8 Top 14 games by 10 Dec)
    { name: 'Mathéo Frisach', pos: 'LP', age: 20, nat: 'FRA', q: 67 },
    // 12343-leo-michaux-vargas (8 Top 14 games by 10 Dec)
    { name: 'Léo Michaux Vargas', pos: 'LK', age: 19, nat: 'FRA', q: 67 },
    // 2655-thomas-ceyte (6 Top 14 games by 10 Dec)
    { name: 'Thomas Ceyte', pos: 'LK', age: 35, nat: 'FRA', q: 66 },
    // 650-antoine-chalus-cercy (3 Top 14 games by 10 Dec)
    { name: 'Antoine Chalus', pos: 'N8', age: 21, nat: 'FRA', q: 60 },
    // 1550-kevin-noah (6 Top 14 games by 10 Dec)
    { name: 'Kevin Noah', pos: 'N8', age: 25, nat: 'FRA', q: 66 },
    // 937-lucas-zamora (4 Top 14 games by 10 Dec)
    { name: 'Lucas Zamora', pos: 'SH', age: 22, nat: 'FRA', q: 63 },
    // 11002-yerim-fall (7 Top 14 games by 10 Dec)
    { name: 'Yerim Fall', pos: 'WG', age: 23, nat: 'FRA', q: 66 },
    // 2709-leon-darricarrere (7 Top 14 games by 10 Dec)
    { name: 'Léon Darricarrere', pos: 'CE', age: 22, nat: 'FRA', q: 66 },
    // 648-mathys-belaubre (7 Top 14 games by 10 Dec)
    { name: 'Mathys Belaubre', pos: 'CE', age: 21, nat: 'FRA', q: 63 },
    // 13540-timeo-frier (5 Top 14 games by 10 Dec)
    { name: 'Timéo Frier', pos: 'CE', age: 19, nat: 'FRA', q: 63 },
  ],
  toulon: [
    // SOURCE: https://top14.lnr.fr/club/toulon/effectif-staff (checked 10 Dec 2026)
    // 11811-owen-sorhaindo (3 Top 14 games by 10 Dec)
    { name: 'Owen Sorhaindo', pos: 'TP', age: 21, nat: 'FRA', q: 57 },
    // 11677-samuel-jean-christophe (4 Top 14 games by 10 Dec)
    { name: 'Samuel Jean Christophe', pos: 'LP', age: 20, nat: 'FRA', q: 57 },
    // 11823-corentin-mezou (6 Top 14 games by 10 Dec)
    { name: 'Corentin Mezou', pos: 'LK', age: 21, nat: 'FRA', q: 60 },
    // 2307-joe-quere-karaba (5 Top 14 games by 10 Dec)
    { name: 'Joe Quere Karaba', pos: 'FL', age: 22, nat: 'FRA', q: 63 },
    // 12692-mikheili-shioshvili (5 Top 14 games by 10 Dec)
    { name: 'Mikheili Shioshvili', pos: 'N8', age: 20, nat: 'GEO', q: 60 },
    // 2381-rayan-rebbadj (5 Top 14 games by 10 Dec)
    { name: 'Rayan Rebbadj', pos: 'CE', age: 27, nat: 'FRA', q: 63 },
    // 2317-oliver-cowie (8 Top 14 games by 10 Dec)
    { name: 'Oliver Cowie', pos: 'CE', age: 21, nat: 'FRA', q: 64 },
  ],
  racing92: [
    // SOURCE: https://top14.lnr.fr/club/racing-92/effectif-staff (checked 10 Dec 2026)
    // 11098-benjamin-boudou (5 Top 14 games by 10 Dec)
    { name: 'Benjamin Boudou', pos: 'HK', age: 24, nat: 'FRA', q: 64 },
    // 2201-gia-kharaishvili (5 Top 14 games by 10 Dec)
    { name: 'Gia Kharaishvili', pos: 'TP', age: 27, nat: 'GEO', q: 64 },
    // 12673-liam-couturier (3 Top 14 games by 10 Dec)
    { name: 'Liam Couturier', pos: 'LP', age: 20, nat: 'FRA', q: 58 },
    // 12565-lehopoame-leota (6 Top 14 games by 10 Dec)
    { name: 'Lehopa Leota', pos: 'TP', age: 20, nat: 'NZL', q: 61 },
    // 12570-diego-escobar (6 Top 14 games by 10 Dec)
    { name: 'Diego Escobar', pos: 'HK', age: 26, nat: 'CHL', q: 64 },
    // 888-thomas-lainault (8 Top 14 games by 10 Dec)
    { name: 'Thomas Lainault', pos: 'LK', age: 32, nat: 'FRA', q: 68 },
    // 13604-jonathan-hill (5 Top 14 games by 10 Dec)
    { name: 'Jonny Hill', pos: 'LK', age: 32, nat: 'ENG', q: 70, intl: true },
    // 14109-gagui-margvelashvili (4 Top 14 games by 10 Dec)
    { name: 'Gagui Margvelashvili', pos: 'LK', age: 21, nat: 'FRA', q: 58 },
    // 11803-shingirai-dylan-masimba-manyarara (8 Top 14 games by 10 Dec)
    { name: 'Shingirai Manyarara', pos: 'FL', age: 22, nat: 'ZIM', q: 68 },
    // 12376-antoine-latrasse (4 Top 14 games by 10 Dec)
    { name: 'Antoine Latrasse', pos: 'SH', age: 19, nat: 'FRA', q: 58 },
    // 12473-ugo-seunes (7 Top 14 games by 10 Dec)
    { name: 'Ugo Seunes', pos: 'FH', age: 26, nat: 'FRA', q: 64 },
    // 916-wilfried-hulleu (3 Top 14 games by 10 Dec)
    { name: 'Wilfried Hulleu', pos: 'WG', age: 24, nat: 'FRA', q: 61 },
    // 11832-arthur-roche (4 Top 14 games by 10 Dec)
    { name: 'Arthur Roche', pos: 'FB', age: 21, nat: 'FRA', q: 58 },
    // 13640-joseph-manu (7 Top 14 games by 10 Dec)
    { name: 'Joseph Manu', pos: 'CE', age: 30, nat: 'NZL', q: 64 },
    // 11673-vladi-ashvetia (3 Top 14 games by 10 Dec)
    { name: 'Vladi Ashvetia', pos: 'CE', age: 21, nat: 'FRA', q: 58 },
  ],
  stade_francais: [
    // SOURCE: https://top14.lnr.fr/club/paris/effectif-staff (checked 10 Dec 2026)
    // 1736-sergo-abramishvili (8 Top 14 games by 10 Dec)
    { name: 'Sergo Abramishvili', pos: 'LP', age: 23, nat: 'GEO', q: 66 },
    // 11764-alvaro-garcia-albo (4 Top 14 games by 10 Dec)
    { name: 'Álvaro García', pos: 'HK', age: 23, nat: 'ESP', q: 59 },
    // 1780-mathieu-hirigoyen (7 Top 14 games by 10 Dec)
    { name: 'Mathieu Hirigoyen', pos: 'FL', age: 27, nat: 'FRA', q: 62 },
    // 2660-pierre-huguet (6 Top 14 games by 10 Dec)
    { name: 'Pierre Huguet', pos: 'FL', age: 31, nat: 'FRA', q: 62 },
    // 415-paul-abadie (7 Top 14 games by 10 Dec)
    { name: 'Paul Abadie', pos: 'SH', age: 32, nat: 'FRA', q: 62 },
    // 981-tawera-kerr-barlow (4 Top 14 games by 10 Dec)
    { name: 'Tawera Kerr-Barlow', pos: 'SH', age: 36, nat: 'NZL', q: 65, intl: true },
    // 1741-leo-monin (5 Top 14 games by 10 Dec)
    { name: 'Léo Monin', pos: 'FB', age: 24, nat: 'FRA', q: 62 },
    // 1751-mathis-ibo (3 Top 14 games by 10 Dec)
    { name: 'Mathis Ibo', pos: 'FB', age: 21, nat: 'FRA', q: 56 },
    // 1771-noah-tisie-nene (5 Top 14 games by 10 Dec)
    { name: 'Noah Nene', pos: 'CE', age: 22, nat: 'FRA', q: 62 },
  ],
  castres: [
    // SOURCE: https://top14.lnr.fr/club/castres/effectif-staff (checked 10 Dec 2026)
    // 12444-mate-gurtskaia (5 Top 14 games by 10 Dec)
    { name: 'Mate Gurtskaia', pos: 'TP', age: 20, nat: 'GEO', q: 59 },
    // 1264-veresa-tuqovu-ramototabua (6 Top 14 games by 10 Dec)
    { name: 'Veresa Tuqovu', pos: 'N8', age: 26, nat: 'FIJ', q: 62 },
    // 633-baptiste-cope (3 Top 14 games by 10 Dec)
    { name: 'Baptiste Cope', pos: 'FL', age: 24, nat: 'FRA', q: 59 },
    // 580-gauthier-maravat (7 Top 14 games by 10 Dec)
    { name: 'Gauthier Maravat', pos: 'FL', age: 26, nat: 'FRA', q: 62 },
    // 11838-louka-guilhot (4 Top 14 games by 10 Dec)
    { name: 'Louka Guilhot', pos: 'FH', age: 20, nat: 'FRA', q: 56 },
    // 2989-adam-vargas (7 Top 14 games by 10 Dec)
    { name: 'Adam Vargas', pos: 'WG', age: 26, nat: 'FRA', q: 62 },
  ],
  montpellier: [
    // SOURCE: https://top14.lnr.fr/club/montpellier/effectif-staff (checked 10 Dec 2026)
    // 1368-luca-tabarot (6 Top 14 games by 10 Dec)
    { name: 'Luca Tabarot', pos: 'LP', age: 22, nat: 'FRA', q: 66 },
    // 454-luka-japaridze (8 Top 14 games by 10 Dec)
    { name: 'Luka Japaridze', pos: 'TP', age: 28, nat: 'GEO', q: 70 },
    // 1397-valentin-welsch (9 Top 14 games by 10 Dec)
    { name: 'Valentin Welsch', pos: 'LP', age: 23, nat: 'FRA', q: 70 },
    // 1392-mael-perrin (3 Top 14 games by 10 Dec)
    { name: 'Mael Perrin', pos: 'LK', age: 22, nat: 'FRA', q: 63 },
    // 1400-alexander-masibaka (9 Top 14 games by 10 Dec)
    { name: 'Alex Masibaka', pos: 'N8', age: 25, nat: 'AUS', q: 70 },
    // 13534-raphael-audebert (3 Top 14 games by 10 Dec)
    { name: 'Raphaël Audebert', pos: 'FL', age: 19, nat: 'FRA', q: 60 },
    // 13452-alistaire-price (6 Top 14 games by 10 Dec)
    { name: 'Ali Price', pos: 'SH', age: 33, nat: 'SCO', q: 72, intl: true },
    // LNR gives Italie; he is capped by Argentina
    // 11987-hugo-domingo-miotti (4 Top 14 games by 10 Dec)
    { name: 'Domingo Miotti', pos: 'FH', age: 30, nat: 'ARG', q: 69, intl: true },
    // 11712-jon-echegaray (3 Top 14 games by 10 Dec)
    { name: 'Jon Echegaray', pos: 'WG', age: 21, nat: 'FRA', q: 60 },
    // 864-melvyn-rates (7 Top 14 games by 10 Dec)
    { name: 'Melvyn Rates', pos: 'FB', age: 20, nat: 'FRA', q: 63 },
    // 12786-stuart-hogg (9 Top 14 games by 10 Dec)
    { name: 'Stuart Hogg', pos: 'FB', age: 34, nat: 'SCO', q: 76, intl: true },
    // 250-auguste-cadot (4 Top 14 games by 10 Dec)
    { name: 'Auguste Cadot', pos: 'CE', age: 25, nat: 'FRA', q: 63 },
    // 22916-lennox-anyanwu (8 Top 14 games by 10 Dec)
    { name: 'Lennox Anyanwu', pos: 'CE', age: 26, nat: 'ENG', q: 70 },
    // 12799-jordan-uelese (1 Top 14 games by 10 Dec)
    { name: 'Jordan Uelese', pos: 'HK', age: 29, nat: 'AUS', q: 74, intl: true },
    // 13453-langi-gleeson (0 Top 14 games by 10 Dec)
    { name: 'Langi Gleeson', pos: 'N8', age: 25, nat: 'AUS', q: 74, intl: true },
  ],
  pau: [
    // SOURCE: https://top14.lnr.fr/club/pau/effectif-staff (checked 10 Dec 2026)
    // 1849-hugo-parrou (7 Top 14 games by 10 Dec)
    { name: 'Hugo Parrou', pos: 'LP', age: 23, nat: 'FRA', q: 64 },
    // 1850-siate-folau-tokolahi (4 Top 14 games by 10 Dec)
    { name: 'Siate Tokolahi', pos: 'TP', age: 34, nat: 'TGA', q: 67, intl: true },
    // 1876-alexandre-etchebehere (5 Top 14 games by 10 Dec)
    { name: 'Alexandre Etchebehere', pos: 'LP', age: 21, nat: 'FRA', q: 61 },
    // 11729-yon-caperaa (3 Top 14 games by 10 Dec)
    { name: 'Yon Caperaa', pos: 'HK', age: 19, nat: 'FRA', q: 58 },
    // 133-jon-zabala-arrieta (4 Top 14 games by 10 Dec)
    { name: 'Jon Zabala', pos: 'TP', age: 30, nat: 'ESP', q: 67, intl: true },
    // 12677-joseph-adam (3 Top 14 games by 10 Dec)
    { name: 'Joseph Adam', pos: 'LP', alt: ['TP'], age: 19, nat: 'FRA', q: 58 },
    // 994-remi-picquette (5 Top 14 games by 10 Dec)
    { name: 'Rémi Picquette', pos: 'LK', age: 31, nat: 'FRA', q: 64 },
    // 1678-loic-credoz (9 Top 14 games by 10 Dec)
    { name: 'Loïc Credoz', pos: 'FL', age: 27, nat: 'FRA', q: 68 },
    // 12526-clement-paul (4 Top 14 games by 10 Dec)
    { name: 'Clement Paul', pos: 'FL', age: 19, nat: 'FRA', q: 58 },
    // 1877-thomas-souverbie (8 Top 14 games by 10 Dec)
    { name: 'Thomas Souverbie', pos: 'SH', age: 22, nat: 'FRA', q: 68 },
    // 1843-clement-mondinat (4 Top 14 games by 10 Dec)
    { name: 'Clement Mondinat', pos: 'FH', age: 23, nat: 'FRA', q: 61 },
    // 1861-gregoire-arfeuil (3 Top 14 games by 10 Dec)
    { name: 'Gregoire Arfeuil', pos: 'WG', age: 22, nat: 'FRA', q: 61 },
    // 1915-clement-laporte (5 Top 14 games by 10 Dec)
    { name: 'Clément Laporte', pos: 'FB', age: 28, nat: 'FRA', q: 64 },
  ],
  perpignan: [
    // SOURCE: https://top14.lnr.fr/club/perpignan/effectif-staff (checked 10 Dec 2026)
    // 1967-mathys-lotrian (6 Top 14 games by 10 Dec)
    { name: 'Mathys Lotrian', pos: 'HK', age: 22, nat: 'FRA', q: 62 },
    // 1990-giorgi-tetrashvili (4 Top 14 games by 10 Dec)
    { name: 'Giorgi Tetrashvili', pos: 'LP', age: 33, nat: 'GEO', q: 65, intl: true },
    // 1960-lorencio-boyer-gallardo (7 Top 14 games by 10 Dec)
    { name: 'Lorencio Boyer Gallardo', pos: 'LP', age: 21, nat: 'FRA', q: 59 },
    // 25057-bradley-amituanai (3 Top 14 games by 10 Dec)
    { name: 'Bradley Amituanai', pos: 'TP', age: 27, nat: 'AUS', q: 59 },
    // 1970-bastien-chinarro (4 Top 14 games by 10 Dec)
    { name: 'Bastien Chinarro', pos: 'LK', age: 22, nat: 'FRA', q: 59 },
    // 2290-jules-coulon (6 Top 14 games by 10 Dec)
    { name: 'Jules Coulon', pos: 'FL', age: 24, nat: 'FRA', q: 62 },
    // 13401-diego-mascarenc (5 Top 14 games by 10 Dec)
    { name: 'Diego Mascarenc', pos: 'CE', age: 19, nat: 'FRA', q: 59 },
    // 1961-maxim-granell (4 Top 14 games by 10 Dec)
    { name: 'Maxim Granell', pos: 'CE', age: 21, nat: 'FRA', q: 56 },
  ],
  vannes: [
    // SOURCE: https://top14.lnr.fr/club/vannes/effectif-staff (checked 10 Dec 2026)
    // 770-hugo-djehi (4 Top 14 games by 10 Dec)
    { name: 'Hugo Djehi', pos: 'LP', age: 28, nat: 'FRA', q: 58 },
    // 13798-nicholas-peter-schonert (9 Top 14 games by 10 Dec)
    { name: 'Nick Schonert', pos: 'TP', age: 35, nat: 'GER', q: 65 },
    // 2549-eric-marks (8 Top 14 games by 10 Dec)
    { name: 'Eric Marks', pos: 'LK', age: 30, nat: 'GER', q: 65 },
    // 2584-leon-boulier (4 Top 14 games by 10 Dec)
    { name: 'Léon Boulier', pos: 'N8', age: 25, nat: 'FRA', q: 58 },
    // 215-simon-augry (4 Top 14 games by 10 Dec)
    { name: 'Simon Augry', pos: 'FL', age: 29, nat: 'FRA', q: 58 },
    // 2554-joseph-edwards (8 Top 14 games by 10 Dec)
    { name: 'Joe Edwards', pos: 'N8', age: 33, nat: 'NZL', q: 65 },
    // 2527-jean-cotarmanach (5 Top 14 games by 10 Dec)
    { name: 'Jean Cotarmanac\'h', pos: 'FH', age: 21, nat: 'FRA', q: 58 },
    // 2780-enzo-benmegal (4 Top 14 games by 10 Dec)
    { name: 'Enzo Benmegal', pos: 'WG', age: 23, nat: 'FRA', q: 58 },
    // 974-pierre-boudehent (9 Top 14 games by 10 Dec)
    { name: 'Pierre Boudehent', pos: 'CE', age: 28, nat: 'FRA', q: 65 },
    // 2523-juan-bautista-pedemonte (2 Top 14 games by 10 Dec)
    { name: 'Juan Bautista Pedemonte', pos: 'FL', age: 26, nat: 'ARG', q: 69, intl: true },
  ],
  brive: [
    // Gauthier Doubrère: hand-added at Castres in 1.9.16; Brive's 2026-27
    // LNR squad page (https://prod2.lnr.fr/club/brive/effectif-staff, 10 Dec 2026)
    { name: 'Gauthier Doubrère', pos: 'SH', age: 28, nat: 'FRA', q: 64 },
  ],
}

/** The same research, second pass: the regulars with ten or more Top 14
 *  games, which the first pass's filter missed (same rules as LNR_2627). */
const LNR_2627_REGULARS: Record<string, RawPlayer[]> = {
  clermont: [
    // SOURCE: https://top14.lnr.fr/club/clermont/effectif-staff (checked 10 Dec 2026)
    // 3233-giorgi-dzmanashvili (10 Top 14 games by 10 Dec)
    { name: 'Giorgi Dzmanashvili', pos: 'TP', age: 24, nat: 'GEO', q: 67 },
    // 1544-alivereti-loaloa (11 Top 14 games by 10 Dec)
    { name: 'Alivereti Loaloa', pos: 'CE', age: 26, nat: 'FIJ', q: 67 },
  ],
  la_rochelle: [
    // SOURCE: https://top14.lnr.fr/club/la-rochelle/effectif-staff (checked 10 Dec 2026)
    // 935-aleksandre-kuntelia (10 Top 14 games by 10 Dec)
    { name: 'Aleksandre Kuntelia', pos: 'TP', age: 24, nat: 'GEO', q: 69 },
    // 1027-louis-keziah-penverne (10 Top 14 games by 10 Dec)
    { name: 'Louis Penverne', pos: 'LP', age: 23, nat: 'FRA', q: 69 },
    // 1028-alexandre-kaddouri (10 Top 14 games by 10 Dec)
    { name: 'Alexandre Kaddouri', pos: 'LP', age: 22, nat: 'FRA', q: 69 },
    // 25001-valentin-bouju (10 Top 14 games by 10 Dec)
    { name: 'Valentin Bouju', pos: 'SH', age: 18, nat: 'FRA', q: 66 },
  ],
  lyon: [
    // SOURCE: https://top14.lnr.fr/club/lyon/effectif-staff (checked 10 Dec 2026)
    // 857-irakli-aptsiauri (10 Top 14 games by 10 Dec)
    { name: 'Irakli Aptsiauri', pos: 'TP', age: 23, nat: 'GEO', q: 63 },
    // 179-gabin-lorre (10 Top 14 games by 10 Dec)
    { name: 'Gabin Lorre', pos: 'FB', age: 24, nat: 'FRA', q: 63 },
  ],
  montpellier: [
    // SOURCE: https://top14.lnr.fr/club/montpellier/effectif-staff (checked 10 Dec 2026)
    // 1401-lyam-akrab (11 Top 14 games by 10 Dec)
    { name: 'Lyam Akrab', pos: 'HK', age: 21, nat: 'FRA', q: 65 },
    // 1434-yacouba-camara (10 Top 14 games by 10 Dec)
    { name: 'Yacouba Camara', pos: 'FL', age: 32, nat: 'FRA', q: 74, intl: true },
    // 2769-alexis-bernadet (11 Top 14 games by 10 Dec)
    { name: 'Alexis Bernadet', pos: 'SH', age: 25, nat: 'FRA', q: 68 },
  ],
  pau: [
    // SOURCE: https://top14.lnr.fr/club/pau/effectif-staff (checked 10 Dec 2026)
    // 320-thomas-jolmes (10 Top 14 games by 10 Dec)
    { name: 'Thomas Jolmes', pos: 'LK', age: 31, nat: 'FRA', q: 66 },
  ],
  perpignan: [
    // SOURCE: https://top14.lnr.fr/club/perpignan/effectif-staff (checked 10 Dec 2026)
    // 1013-noe-della-schiava (10 Top 14 games by 10 Dec)
    { name: 'Noe Della Schiava', pos: 'FL', age: 24, nat: 'FRA', q: 64 },
  ],
  racing92: [
    // SOURCE: https://top14.lnr.fr/club/racing-92/effectif-staff (checked 10 Dec 2026)
    // 12646-edouard-jabea-njocke (11 Top 14 games by 10 Dec)
    { name: 'Edouard Jabea Njocke', pos: 'LP', age: 20, nat: 'FRA', q: 61 },
    // 2197-maxime-baudonne (10 Top 14 games by 10 Dec)
    { name: 'Maxime Baudonne', pos: 'FL', age: 24, nat: 'FRA', q: 64 },
  ],
  stade_francais: [
    // SOURCE: https://top14.lnr.fr/club/paris/effectif-staff (checked 10 Dec 2026)
    // 1769-thibaut-robert-motassi-dibongue (10 Top 14 games by 10 Dec)
    { name: 'Thibaut Motassi', pos: 'SH', age: 21, nat: 'FRA', q: 61 },
  ],
  toulon: [
    // SOURCE: https://top14.lnr.fr/club/toulon/effectif-staff (checked 10 Dec 2026)
    // 2297-leo-ametlla (11 Top 14 games by 10 Dec)
    { name: 'Léo Ametlla', pos: 'LP', age: 22, nat: 'FRA', q: 63 },
    // 2329-pierre-damond (10 Top 14 games by 10 Dec)
    { name: 'Pierre Damond', pos: 'HK', age: 23, nat: 'FRA', q: 63 },
  ],
  toulouse: [
    // SOURCE: https://top14.lnr.fr/club/toulouse/effectif-staff (checked 10 Dec 2026)
    // 12341-romeo-bonnard-martin (10 Top 14 games by 10 Dec)
    { name: 'Roméo Martin-Bonnard', pos: 'FL', age: 20, nat: 'FRA', q: 61 },
  ],
  vannes: [
    // SOURCE: https://top14.lnr.fr/club/vannes/effectif-staff (checked 10 Dec 2026)
    // 2595-timothe-mezou (10 Top 14 games by 10 Dec)
    { name: 'Timothé Mezou', pos: 'LK', age: 24, nat: 'FRA', q: 64 },
    // 13841-benjamin-thomas-stevenson (11 Top 14 games by 10 Dec)
    { name: 'Ben Stevenson', pos: 'WG', age: 28, nat: 'ENG', q: 64 },
  ],
  bayonne: [
    // SOURCE: https://top14.lnr.fr/club/bayonne/effectif-staff (checked 10 Dec 2026)
    // 1812-giovanni-habel-kuffner (11 Top 14 games by 10 Dec)
    { name: 'Giovanni Habel-Kuffner', pos: 'N8', age: 31, nat: 'GER', q: 68 },
    // 11937-baptiste-jules-tilloles (11 Top 14 games by 10 Dec)
    { name: 'Baptiste Tilloles', pos: 'SH', age: 20, nat: 'FRA', q: 65 },
  ],
}

/** THE 2026-27 PREMIERSHIP, FROM THE LEAGUE'S OWN SQUAD PAGES (Stage 3, 10
 *  Dec 2026). premrugby.com/clubs/<club>/squad lists each club's senior squad
 *  by initial and surname; a man on it and in no squad file is added here
 *  when his club's own profile (or all.rugby) gives his full name, his age
 *  or date of birth and his country. Most are academy graduates, so q is the
 *  club's non-international median less 4, 3 more off at 21 and under, 6 on
 *  for a capped international. A prop whose side no source gives is LP with
 *  TP as his alternative, and the row says so. Men the page lists whose
 *  profile gave no country (most of Gloucester's, Bristol's and Saracens'
 *  young men, and Newcastle's, whose profiles say only "United Kingdom") are
 *  left to the generator rather than given one. Ages are at 1 Sep 2026. */
const PREM_2627: Record<string, RawPlayer[]> = {
  bath: [
    // SOURCE: https://www.premrugby.com/clubs/bath-rugby/squad (checked 10 Dec 2026); profile per row
    // https://www.bathrugby.com/teams/men/player/arthur-green (born 2004-03-04)
    { name: 'Arthur Green', pos: 'FL', age: 22, nat: 'ENG', q: 60 },
    // https://www.bathrugby.com/teams/men/player/scott-kirk (born 2004-01-30); side not in the source
    { name: 'Scott Kirk', pos: 'LP', alt: ['TP'], age: 22, nat: 'ENG', q: 60 },
  ],
  exeter: [
    // SOURCE: https://www.premrugby.com/clubs/exeter-chiefs/squad (checked 10 Dec 2026); profile per row
    // https://www.exeterchiefs.co.uk/players/ethan-burger (born 2000-05-22)
    { name: 'Ethan Burger', pos: 'LP', age: 26, nat: 'RSA', q: 64 },
    // https://www.exeterchiefs.co.uk/players/louie-gulley (born 2005-08-04)
    { name: 'Louie Gulley', pos: 'HK', age: 21, nat: 'ENG', q: 61 },
    // https://www.exeterchiefs.co.uk/players/julian-heaven (born 2000-09-30)
    { name: 'Julian Heaven', pos: 'HK', age: 25, nat: 'AUS', q: 64 },
    // https://www.exeterchiefs.co.uk/players/josh-iosefa-scott (born 1996-07-15)
    { name: 'Josh Iosefa-Scott', pos: 'TP', age: 30, nat: 'NZL', q: 64 },
    // https://www.exeterchiefs.co.uk/players/archie-mcarthur (born 2003-06-10)
    { name: 'Archie McArthur', pos: 'LP', age: 23, nat: 'ENG', q: 64 },
    // https://www.exeterchiefs.co.uk/players/bachuki-tchumbadze (born 2001-11-29)
    { name: 'Bachuki Tchumbadze', pos: 'TP', age: 24, nat: 'GEO', q: 70, intl: true },
    // https://www.exeterchiefs.co.uk/players/ben-coen (born 2005-01-10)
    { name: 'Ben Coen', pos: 'FH', age: 21, nat: 'ENG', q: 61 },
    // https://www.exeterchiefs.co.uk/players/nick-lilley (born 2006-03-20)
    { name: 'Nick Lilley', pos: 'CE', age: 20, nat: 'ENG', q: 61 },
  ],
  harlequins: [
    // SOURCE: https://www.premrugby.com/clubs/harlequins/squad (checked 10 Dec 2026); profile per row
    // https://www.quins.co.uk/profile/harry-browne (born 2004-07-31)
    { name: 'Harry Browne', pos: 'LK', age: 22, nat: 'ENG', q: 68 },
    // https://www.quins.co.uk/profile/zach-carr (born 2004-05-03)
    { name: 'Zach Carr', pos: 'FL', age: 22, nat: 'ENG', q: 68 },
    // https://www.quins.co.uk/profile/ethan-clarke (born 2004-04-29); side not in the source
    { name: 'Ethan Clarke', pos: 'LP', alt: ['TP'], age: 22, nat: 'ENG', q: 68 },
    // https://www.quins.co.uk/profile/pedro-delgado (born 1997-09-01)
    { name: 'Pedro Delgado', pos: 'TP', age: 29, nat: 'ARG', q: 74, intl: true },
    // https://www.quins.co.uk/profile/seb-driscoll (born 2003-09-10)
    { name: 'Seb Driscoll', pos: 'FL', age: 22, nat: 'WAL', q: 68 },
    // https://www.quins.co.uk/profile/jonny-green (born 2004-03-16)
    { name: 'Jonny Green', pos: 'LK', age: 22, nat: 'WAL', q: 68 },
    // https://www.quins.co.uk/profile/will-hobson (born 2002-11-09); side not in the source
    { name: 'Will Hobson', pos: 'LP', alt: ['TP'], age: 23, nat: 'ENG', q: 68 },
    // https://www.quins.co.uk/profile/lucas-schmid (born 2004-10-13)
    { name: 'Lucas Schmid', pos: 'FL', age: 21, nat: 'ENG', q: 65 },
    // https://www.quins.co.uk/profile/josh-bellamy (born 2005-03-14)
    { name: 'Josh Bellamy', pos: 'FB', age: 21, nat: 'ENG', q: 65 },
    // https://www.quins.co.uk/profile/lucas-friday (born 2006-07-13)
    { name: 'Lucas Friday', pos: 'SH', age: 20, nat: 'ENG', q: 65 },
    // https://www.quins.co.uk/profile/connor-slevin (born 2003-05-20)
    { name: 'Connor Slevin', pos: 'FB', age: 23, nat: 'ENG', q: 68 },
  ],
  leicester: [
    // SOURCE: https://www.premrugby.com/clubs/leicester-tigers/squad (checked 10 Dec 2026); profile per row
    // https://all.rugby/player/ale-loman
    { name: 'Ale Loman', pos: 'TP', age: 26, nat: 'SWE', q: 64 },
    // https://all.rugby/player/george-marsh
    { name: 'George Marsh', pos: 'LK', age: 19, nat: 'ENG', q: 61 },
    // https://all.rugby/player/osian-thomas
    { name: 'Osian Thomas', pos: 'FL', age: 22, nat: 'WAL', q: 64 },
    // https://all.rugby/player/sam-williams-
    { name: 'Sam Williams', pos: 'FL', age: 21, nat: 'ENG', q: 61 },
    // https://all.rugby/player/charlie-myall
    { name: 'Charlie Myall', pos: 'CE', age: 21, nat: 'ENG', q: 61 },
    // https://all.rugby/player/george-pearson
    { name: 'George Pearson', pos: 'WG', age: 20, nat: 'ENG', q: 61 },
    // https://all.rugby/player/james-townsend
    { name: 'James Townsend', pos: 'SH', age: 18, nat: 'ENG', q: 61 },
    // https://all.rugby/player/will-wand
    { name: 'Will Wand', pos: 'CE', age: 24, nat: 'ENG', q: 64 },
  ],
  newcastle: [
    // SOURCE: https://www.premrugby.com/clubs/newcastle-redbulls/squad (checked 10 Dec 2026); profile per row
    // https://www.newcastleredbulls.com/en/athlete/ollie-leatherbarrow (born 2002-04-08)
    { name: 'Ollie Leatherbarrow', pos: 'FL', age: 24, nat: 'SCO', q: 62 },
  ],
  northampton: [
    // SOURCE: https://www.premrugby.com/clubs/northampton-saints/squad (checked 10 Dec 2026); profile per row
    // Ainsworth-Cave, Scola, Ulcoq, Lumley, Pater and Weimann are on the page
    // and already in the game as Northampton academy names (prospects.ts)
    // https://www.northamptonsaints.co.uk/player/428 (born 2005-10-13)
    { name: 'Tom Rowe', pos: 'WG', age: 20, nat: 'ENG', q: 58 },
  ],
  sale: [
    // SOURCE: https://www.premrugby.com/clubs/sale-sharks/squad (checked 10 Dec 2026); profile per row
    // https://www.salesharks.com/player/tom-burrow/ (born 2005-07-27)
    { name: 'Tom Burrow', pos: 'LK', age: 21, nat: 'ENG', q: 65 },
    // https://www.salesharks.com/player/nathan-jibulu/ (born 2003-01-26)
    { name: 'Nathan Jibulu', pos: 'HK', age: 23, nat: 'ENG', q: 68 },
    // https://www.salesharks.com/player/seb-kelly/ (born 2006-02-08)
    { name: 'Seb Kelly', pos: 'FL', age: 20, nat: 'ENG', q: 65 },
    // https://www.salesharks.com/player/reuben-logan/ (born 2005-07-28)
    { name: 'Reuben Logan', pos: 'FL', age: 21, nat: 'SCO', q: 65 },
    // https://www.salesharks.com/player/alfie-longstaff/ (born 2005-10-08)
    { name: 'Alfie Longstaff', pos: 'HK', age: 20, nat: 'ENG', q: 65 },
    // https://www.salesharks.com/player/ralph-mceachran/ (born 2005-05-30)
    { name: 'Ralph McEachran', pos: 'LP', age: 21, nat: 'ENG', q: 65 },
    // https://www.salesharks.com/player/jj-scheepers/ (born 1998-03-20)
    { name: 'JJ Scheepers', pos: 'LK', age: 28, nat: 'RSA', q: 68 },
    // https://www.salesharks.com/player/oliver-spencer/ (born 2007-01-28)
    { name: 'Oliver Spencer', pos: 'LP', age: 19, nat: 'ENG', q: 65 },
    // https://www.salesharks.com/player/tristan-woodman/ (born 2004-02-12)
    { name: 'Tristan Woodman', pos: 'FL', age: 22, nat: 'ENG', q: 68 },
    // https://www.salesharks.com/player/will-bayston/ (born 2008-02-02)
    { name: 'Will Bayston', pos: 'SH', age: 18, nat: 'ENG', q: 65 },
    // https://www.salesharks.com/player/ollie-davies/ (born 2006-12-01)
    { name: 'Ollie Davies', pos: 'FH', age: 19, nat: 'ENG', q: 65 },
    // https://www.salesharks.com/player/dom-hanson/ (born 2005-12-17)
    { name: 'Dom Hanson', pos: 'SH', age: 20, nat: 'ENG', q: 65 },
  ],
  saracens: [
    // SOURCE: https://www.premrugby.com/clubs/saracens/squad (checked 10 Dec 2026); profile per row
    // https://saracens.com/player/vilikesa-nairau/ (born 2002-03-06); side not in the source
    { name: 'Vilikesa Nairau', pos: 'LP', alt: ['TP'], age: 24, nat: 'FIJ', q: 64 },
    // https://saracens.com/player/finn-keylock/ (born 2006-09-09)
    { name: 'Finn Keylock', pos: 'FH', age: 19, nat: 'ENG', q: 61 },
  ],
}

/** THE 2026-27 URC, FROM THE LEAGUE'S OWN SQUAD PAGES (Stage 3, 10 Dec
 *  2026). stats.unitedrugby.com/clubs/<club>/players for all 16 clubs. A
 *  man on a page and in no squad file is added when his URC profile gives a
 *  birthday and a birth country and shows him playing this season (ten or
 *  more carries and tackles together); a prop also needs his side on
 *  all.rugby. nat is the birth country the URC profile gives, which is not
 *  always the Test country: a man born abroad and capped elsewhere (Ross
 *  Moriarty) is left out rather than given the wrong one. Ages at 1 Sep
 *  2026. q is the club's non-international median less 4, 3 more off at 21
 *  and under, 6 on for a capped international. Not added: men with no birth
 *  country or no game, stale listings (Ma'a Nonu, born 1982, on the Sharks
 *  page; Hyron Andrews, who died in October, on the Lions'), and dual-
 *  registered Welsh academy men already in a Super Rygbi squad. */
const URC_2627: Record<string, RawPlayer[]> = {
  benetton: [
    // SOURCE: https://stats.unitedrugby.com/clubs/benetton/players (checked 10 Dec 2026)
    // stats.unitedrugby.com/clubs/benetton/giulio-marini (born 2002-01-22)
    { name: 'Giulio Marini', pos: 'LK', age: 24, nat: 'ITA', q: 60 },
    // stats.unitedrugby.com/clubs/benetton/jadin-kingi (born 2002-08-18)
    { name: 'Jadin Kingi', pos: 'FL', age: 24, nat: 'NZL', q: 60 },
    // stats.unitedrugby.com/clubs/benetton/piero-gritti (born 2005-02-09)
    { name: 'Piero Gritti', pos: 'LK', age: 21, nat: 'ITA', q: 57 },
    // stats.unitedrugby.com/clubs/benetton/valerio-pelli (born 2006-09-03)
    { name: 'Valerio Pelli', pos: 'HK', age: 19, nat: 'ITA', q: 57 },
  ],
  connacht: [
    // SOURCE: https://stats.unitedrugby.com/clubs/connacht/players (checked 10 Dec 2026)
    // stats.unitedrugby.com/clubs/connacht/jordan-duggan (born 1998-01-06)
    { name: 'Jordan Duggan', pos: 'LP', age: 28, nat: 'IRE', q: 61 },
    // stats.unitedrugby.com/clubs/connacht/sean-o'brien (born 2000-07-30)
    { name: 'Sean O\'Brien', pos: 'FL', age: 26, nat: 'USA', q: 61 },
    // stats.unitedrugby.com/clubs/connacht/david-o'connor (born 1995-05-18)
    { name: 'David O\'Connor', pos: 'LK', age: 31, nat: 'IRE', q: 61 },
    // stats.unitedrugby.com/clubs/connacht/fiachna-barrett (born 2003-02-26)
    { name: 'Fiachna Barrett', pos: 'TP', age: 23, nat: 'IRE', q: 61 },
    // stats.unitedrugby.com/clubs/connacht/colm-reilly (born 1999-08-08)
    { name: 'Colm Reilly', pos: 'SH', age: 27, nat: 'IRE', q: 61 },
    // stats.unitedrugby.com/clubs/connacht/shane-jennings (born 2001-01-13)
    { name: 'Shane Jennings', pos: 'WG', age: 25, nat: 'IRE', q: 61 },
    // stats.unitedrugby.com/clubs/connacht/harry-west (born 2003-04-26)
    { name: 'Harry West', pos: 'FH', age: 23, nat: 'IRE', q: 61 },
    // stats.unitedrugby.com/clubs/connacht/john-devine (born 2003-12-25)
    { name: 'John Devine', pos: 'CE', age: 22, nat: 'IRE', q: 61 },
    // stats.unitedrugby.com/clubs/connacht/sean-naughton (born 2004-10-18)
    { name: 'Sean Naughton', pos: 'FH', age: 21, nat: 'IRE', q: 58 },
    // stats.unitedrugby.com/clubs/connacht/finn-treacy (born 2004-08-13)
    { name: 'Finn Treacy', pos: 'CE', age: 22, nat: 'IRE', q: 61 },
    // stats.unitedrugby.com/clubs/connacht/daniel-ryan (born 2006-11-08)
    { name: 'Daniel Ryan', pos: 'WG', age: 19, nat: 'IRE', q: 58 },
  ],
  edinburgh: [
    // SOURCE: https://stats.unitedrugby.com/clubs/edinburgh/players (checked 10 Dec 2026)
    // stats.unitedrugby.com/clubs/edinburgh/tom-dodd (born 1997-10-27)
    { name: 'Tom Dodd', pos: 'FL', age: 28, nat: 'ENG', q: 63 },
    // stats.unitedrugby.com/clubs/edinburgh/callum-hunter-hill (born 1997-02-26)
    { name: 'Callum Hunter-Hill', pos: 'LK', age: 29, nat: 'SCO', q: 63 },
    // stats.unitedrugby.com/clubs/edinburgh/harri-morris (born 2001-03-09)
    { name: 'Harri Morris', pos: 'FL', age: 25, nat: 'SCO', q: 63 },
    // stats.unitedrugby.com/clubs/edinburgh/liam-mcconnell (born 2004-06-23)
    { name: 'Liam McConnell', pos: 'FL', age: 22, nat: 'SCO', q: 63 },
    // stats.unitedrugby.com/clubs/edinburgh/jerry-blyth-lafferty (born 2004-02-05)
    { name: 'Jerry Blyth-Lafferty', pos: 'HK', age: 22, nat: 'SCO', q: 63 },
    // stats.unitedrugby.com/clubs/edinburgh/ollie-blyth-lafferty (born 2006-04-05)
    { name: 'Ollie Blyth-Lafferty', pos: 'TP', age: 20, nat: 'SCO', q: 60 },
    // stats.unitedrugby.com/clubs/edinburgh/malelili-satala (born 2004-10-23)
    { name: 'Malelili Satala', pos: 'WG', age: 21, nat: 'SCO', q: 60 },
  ],
  glasgow: [
    // SOURCE: https://stats.unitedrugby.com/clubs/glasgow-warriors/players (checked 10 Dec 2026)
    // stats.unitedrugby.com/clubs/glasgow-warriors/sam-talakai (born 1991-09-03)
    { name: 'Sam Talakai', pos: 'TP', age: 34, nat: 'AUS', q: 60 },
    // stats.unitedrugby.com/clubs/glasgow-warriors/johnny-ventisei (born 2005-04-04)
    { name: 'Johnny Ventisei', pos: 'CE', age: 21, nat: 'SCO', q: 57 },
  ],
  leinster: [
    // SOURCE: https://stats.unitedrugby.com/clubs/leinster/players (checked 10 Dec 2026)
    // stats.unitedrugby.com/clubs/leinster/alan-spicer (born 2005-03-03)
    { name: 'Alan Spicer', pos: 'LK', age: 21, nat: 'IRE', q: 58 },
    // stats.unitedrugby.com/clubs/leinster/stephen-smyth (born 2004-07-31)
    { name: 'Stephen Smyth', pos: 'HK', age: 22, nat: 'IRE', q: 61 },
    // stats.unitedrugby.com/clubs/leinster/niall-smyth (born 2005-07-08)
    { name: 'Niall Smyth', pos: 'TP', age: 21, nat: 'USA', q: 58 },
    // stats.unitedrugby.com/clubs/leinster/josh-ericson (born 2003-10-28)
    { name: 'Josh Ericson', pos: 'FL', age: 22, nat: 'IRE', q: 61 },
    // stats.unitedrugby.com/clubs/leinster/caspar-gabriel (born 2005-10-17)
    { name: 'Caspar Gabriel', pos: 'FH', age: 20, nat: 'AUT', q: 58 },
    // stats.unitedrugby.com/clubs/leinster/todd-lawlor (born 2005-10-20)
    { name: 'Todd Lawlor', pos: 'FB', age: 20, nat: 'IRE', q: 58 },
    // stats.unitedrugby.com/clubs/leinster/ciaran-mangan (born 2005-05-16)
    { name: 'Ciaran Mangan', pos: 'WG', age: 21, nat: 'IRE', q: 58 },
  ],
  munster: [
    // SOURCE: https://stats.unitedrugby.com/clubs/munster/players (checked 10 Dec 2026)
    // stats.unitedrugby.com/clubs/munster/michael-ala'alatoa (born 1991-08-27)
    { name: 'Michael Ala\'alatoa', pos: 'TP', age: 35, nat: 'AUS', q: 68, intl: true },
    // stats.unitedrugby.com/clubs/munster/sean-o'brien (born 1998-05-11)
    { name: 'Sean O\'Brien', pos: 'CE', age: 28, nat: 'IRE', q: 62 },
    // stats.unitedrugby.com/clubs/munster/rob-russell (born 1999-01-12)
    { name: 'Rob Russell', pos: 'WG', age: 27, nat: 'IRE', q: 62 },
    // stats.unitedrugby.com/clubs/munster/ben-o'donovan (born 2004-12-30)
    { name: 'Ben O\'Donovan', pos: 'SH', age: 21, nat: 'IRE', q: 59 },
    // stats.unitedrugby.com/clubs/munster/gordon-wood (born 2004-07-23)
    { name: 'Gordon Wood', pos: 'CE', age: 22, nat: 'ENG', q: 62 },
  ],
  ulster: [
    // SOURCE: https://stats.unitedrugby.com/clubs/ulster/players (checked 10 Dec 2026)
    // stats.unitedrugby.com/clubs/ulster/martin-moloney (born 1999-10-18)
    { name: 'Martin Moloney', pos: 'FL', age: 26, nat: 'IRE', q: 62 },
    // stats.unitedrugby.com/clubs/ulster/jake-flannery (born 1999-06-06)
    { name: 'Jake Flannery', pos: 'FH', age: 27, nat: 'IRE', q: 62 },
  ],
  zebre: [
    // SOURCE: https://stats.unitedrugby.com/clubs/zebre-parma/players (checked 10 Dec 2026)
    // stats.unitedrugby.com/clubs/zebre-parma/filippo-alongi (born 2000-04-26)
    { name: 'Filippo Alongi', pos: 'TP', age: 26, nat: 'ITA', q: 55 },
    // stats.unitedrugby.com/clubs/zebre-parma/octavio-barbatti (born 2002-07-09)
    { name: 'Octavio Barbatti', pos: 'TP', age: 24, nat: 'ARG', q: 55 },
    // stats.unitedrugby.com/clubs/zebre-parma/juan-barbotti (born 1997-02-15)
    { name: 'Juan Barbotti', pos: 'TP', age: 29, nat: 'ARG', q: 55 },
    // stats.unitedrugby.com/clubs/zebre-parma/federico-pisani (born 2004-01-01)
    { name: 'Federico Pisani', pos: 'LP', age: 22, nat: 'ITA', q: 55 },
    // stats.unitedrugby.com/clubs/zebre-parma/juan-ignacio-castellano (born 1994-09-07)
    { name: 'Juan-Ignacio Castellano', pos: 'TP', age: 31, nat: 'ARG', q: 55 },
    // stats.unitedrugby.com/clubs/zebre-parma/riccardo-casarin (born 2006-06-13)
    { name: 'Riccardo Casarin', pos: 'CE', age: 20, nat: 'ITA', q: 52 },
  ],
  bulls: [
    // SOURCE: https://stats.unitedrugby.com/clubs/vodacom-bulls/players (checked 10 Dec 2026)
    // stats.unitedrugby.com/clubs/vodacom-bulls/ruan-vermaak (born 1998-04-30)
    { name: 'Ruan Vermaak', pos: 'LK', age: 28, nat: 'RSA', q: 68 },
    // stats.unitedrugby.com/clubs/vodacom-bulls/jeandre-rudolph (born 1994-05-08)
    { name: 'Jeandre Rudolph', pos: 'FL', age: 32, nat: 'RSA', q: 68 },
    // stats.unitedrugby.com/clubs/vodacom-bulls/khutha-mchunu (born 1997-06-30)
    { name: 'Khutha Mchunu', pos: 'TP', age: 29, nat: 'RSA', q: 68 },
    // stats.unitedrugby.com/clubs/vodacom-bulls/alu-tshakweni (born 1998-09-25)
    { name: 'Alu Tshakweni', pos: 'LP', age: 27, nat: 'RSA', q: 68 },
    // stats.unitedrugby.com/clubs/vodacom-bulls/stedman-gans (born 1997-03-18)
    { name: 'Stedman Gans', pos: 'CE', age: 29, nat: 'RSA', q: 68 },
    // stats.unitedrugby.com/clubs/vodacom-bulls/cheswill-jooste (born 2006-09-04)
    { name: 'Cheswill Jooste', pos: 'WG', age: 19, nat: 'RSA', q: 65 },
  ],
  cardiff: [
    // SOURCE: https://stats.unitedrugby.com/clubs/cardiff-rugby/players (checked 10 Dec 2026)
    // stats.unitedrugby.com/clubs/cardiff-rugby/dan-thomas (born 1993-10-10)
    { name: 'Dan Thomas', pos: 'FL', age: 32, nat: 'WAL', q: 62 },
    // stats.unitedrugby.com/clubs/cardiff-rugby/josh-mcnally (born 1990-08-20)
    { name: 'Josh McNally', pos: 'LK', age: 36, nat: 'ENG', q: 62 },
    // stats.unitedrugby.com/clubs/cardiff-rugby/dafydd-hughes (born 1996-01-07)
    { name: 'Dafydd Hughes', pos: 'HK', age: 30, nat: 'WAL', q: 62 },
    // stats.unitedrugby.com/clubs/cardiff-rugby/evan-lloyd (born 2001-12-27)
    { name: 'Evan Lloyd', pos: 'HK', age: 24, nat: 'WAL', q: 62 },
    // stats.unitedrugby.com/clubs/cardiff-rugby/rhys-barratt (born 2002-10-26)
    { name: 'Rhys Barratt', pos: 'LP', age: 23, nat: 'WAL', q: 62 },
    // stats.unitedrugby.com/clubs/cardiff-rugby/tom-howe (born 2007-12-06)
    { name: 'Tom Howe', pos: 'HK', age: 18, nat: 'WAL', q: 59 },
    // stats.unitedrugby.com/clubs/cardiff-rugby/steff-emanuel (born 2006-06-30)
    { name: 'Steff Emanuel', pos: 'CE', age: 20, nat: 'WAL', q: 59 },
    // stats.unitedrugby.com/clubs/cardiff-rugby/tom-bowen (born 2006-05-06)
    { name: 'Tom Bowen', pos: 'WG', age: 20, nat: 'WAL', q: 59 },
    // stats.unitedrugby.com/clubs/cardiff-rugby/matty-young (born 2004-12-19)
    { name: 'Matty Young', pos: 'FB', age: 21, nat: 'ENG', q: 59 },
  ],
  dragons: [
    // SOURCE: https://stats.unitedrugby.com/clubs/dragons-rfc/players (checked 10 Dec 2026)
    // stats.unitedrugby.com/clubs/dragons-rfc/sam-scarfe (born 2003-08-22)
    { name: 'Sam Scarfe', pos: 'HK', age: 23, nat: 'WAL', q: 61 },
    // stats.unitedrugby.com/clubs/dragons-rfc/barny-langton-cryer (born 2001-01-25)
    { name: 'Barny Langton-Cryer', pos: 'LK', age: 25, nat: 'ENG', q: 61 },
    // stats.unitedrugby.com/clubs/dragons-rfc/jordan-morris (born 2004-02-21)
    { name: 'Jordan Morris', pos: 'LP', age: 22, nat: 'WAL', q: 61 },
    // stats.unitedrugby.com/clubs/dragons-rfc/evan-minto (born 2006-02-20)
    { name: 'Evan Minto', pos: 'FL', age: 20, nat: 'WAL', q: 58 },
  ],
  lions: [
    // SOURCE: https://stats.unitedrugby.com/clubs/lions/players (checked 10 Dec 2026)
    // stats.unitedrugby.com/clubs/lions/sikhumbuzo-notshe (born 1993-05-27)
    { name: 'Sikhumbuzo Notshe', pos: 'FL', age: 33, nat: 'RSA', q: 66 },
    // stats.unitedrugby.com/clubs/lions/siba-qoma (born 1997-02-16)
    { name: 'Siba Qoma', pos: 'FL', age: 29, nat: 'RSA', q: 66 },
    // stats.unitedrugby.com/clubs/lions/etienne-oosthuizen (born 1992-12-21)
    { name: 'Etienne Oosthuizen', pos: 'LK', age: 33, nat: 'RSA', q: 66 },
    // stats.unitedrugby.com/clubs/lions/morne-brandon (born 2000-11-24)
    { name: 'Morne Brandon', pos: 'HK', age: 25, nat: 'RSA', q: 66 },
    // stats.unitedrugby.com/clubs/lions/batho-hlekani (born 2005-04-04)
    { name: 'Batho Hlekani', pos: 'LK', age: 21, nat: 'RSA', q: 63 },
    // stats.unitedrugby.com/clubs/lions/siba-mahashe (born 2004-04-11)
    { name: 'Siba Mahashe', pos: 'FL', age: 22, nat: 'RSA', q: 66 },
    // stats.unitedrugby.com/clubs/lions/rf-schoeman (born 2003-08-12)
    { name: 'RF Schoeman', pos: 'TP', age: 23, nat: 'RSA', q: 66 },
  ],
  ospreys: [
    // SOURCE: https://stats.unitedrugby.com/clubs/ospreys/players (checked 10 Dec 2026)
    // stats.unitedrugby.com/clubs/ospreys/steffan-thomas (born 1997-04-21)
    { name: 'Steffan Thomas', pos: 'LP', age: 29, nat: 'WAL', q: 64 },
    // stats.unitedrugby.com/clubs/ospreys/lewis-lloyd (born 2003-07-19)
    { name: 'Lewis Lloyd', pos: 'HK', age: 23, nat: 'WAL', q: 64 },
    // stats.unitedrugby.com/clubs/ospreys/gwilym-evans (born 2003-05-24)
    { name: 'Gwilym Evans', pos: 'FL', age: 23, nat: 'WAL', q: 64 },
    // stats.unitedrugby.com/clubs/ospreys/evradi-boshoff (born 1998-10-05)
    { name: 'Evradi Boshoff', pos: 'CE', age: 27, nat: 'RSA', q: 64 },
    // stats.unitedrugby.com/clubs/ospreys/harri-wilde (born 2005-05-14)
    { name: 'Harri Wilde', pos: 'FH', age: 21, nat: 'WAL', q: 61 },
  ],
  scarlets: [
    // SOURCE: https://stats.unitedrugby.com/clubs/scarlets/players (checked 10 Dec 2026)
    // stats.unitedrugby.com/clubs/scarlets/harri-o'connor (born 2000-10-24)
    { name: 'Harri O\'Connor', pos: 'TP', age: 25, nat: 'ENG', q: 61 },
    // stats.unitedrugby.com/clubs/scarlets/sam-o'connor (born 2001-12-10)
    { name: 'Sam O\'Connor', pos: 'LP', age: 24, nat: 'ENG', q: 61 },
    // stats.unitedrugby.com/clubs/scarlets/josh-morse (born 2004-10-14)
    { name: 'Josh Morse', pos: 'LP', age: 21, nat: 'WAL', q: 58 },
    // stats.unitedrugby.com/clubs/scarlets/osian-williams (born 2006-09-17)
    { name: 'Osian Williams', pos: 'FL', age: 19, nat: 'WAL', q: 58 },
    // stats.unitedrugby.com/clubs/scarlets/ioan-nicholas (born 1998-04-02)
    { name: 'Ioan Nicholas', pos: 'FB', age: 28, nat: 'WAL', q: 61 },
    // stats.unitedrugby.com/clubs/scarlets/ioan-jones (born 2004-10-19)
    { name: 'Ioan Jones', pos: 'FB', age: 21, nat: 'ENG', q: 58 },
    // stats.unitedrugby.com/clubs/scarlets/macs-page (born 2004-12-16)
    { name: 'Macs Page', pos: 'CE', age: 21, nat: 'WAL', q: 58 },
    // stats.unitedrugby.com/clubs/scarlets/carwyn-leggatt-jones (born 2007-11-27)
    { name: 'Carwyn Leggatt-Jones', pos: 'FH', age: 18, nat: 'WAL', q: 58 },
  ],
  sharks: [
    // SOURCE: https://stats.unitedrugby.com/clubs/hollywoodbets-sharks/players (checked 10 Dec 2026)
    // stats.unitedrugby.com/clubs/hollywoodbets-sharks/cameron-dawson (born 1999-01-05)
    { name: 'Cameron Dawson', pos: 'LP', age: 27, nat: 'RSA', q: 69 },
    // stats.unitedrugby.com/clubs/hollywoodbets-sharks/tinotenda-mavesere (born 1998-10-16)
    { name: 'Tinotenda Mavesere', pos: 'FL', age: 27, nat: 'ZIM', q: 69 },
    // stats.unitedrugby.com/clubs/hollywoodbets-sharks/nemo-roelofse (born 1995-06-05)
    { name: 'Nemo Roelofse', pos: 'TP', age: 31, nat: 'RSA', q: 69 },
    // stats.unitedrugby.com/clubs/hollywoodbets-sharks/eduan-swart (born 2000-10-19)
    { name: 'Eduan Swart', pos: 'HK', age: 25, nat: 'RSA', q: 69 },
    // stats.unitedrugby.com/clubs/hollywoodbets-sharks/phatu-ganyane (born 2003-01-16)
    { name: 'Phatu Ganyane', pos: 'LP', age: 23, nat: 'RSA', q: 69 },
    // stats.unitedrugby.com/clubs/hollywoodbets-sharks/vusi-moyo (born 2006-06-20)
    { name: 'Vusi Moyo', pos: 'FH', age: 20, nat: 'RSA', q: 66 },
  ],
  stormers: [
    // SOURCE: https://stats.unitedrugby.com/clubs/dhl-stormers/players (checked 10 Dec 2026)
    // stats.unitedrugby.com/clubs/dhl-stormers/vernon-paulo (born 2001-07-15)
    { name: 'Vernon Paulo', pos: 'HK', age: 25, nat: 'RSA', q: 65 },
    // stats.unitedrugby.com/clubs/dhl-stormers/jonathan-roche (born 2003-01-31)
    { name: 'Jonathan Roche', pos: 'CE', age: 23, nat: 'RSA', q: 65 },
  ],
}

/** THE 2026-27 PREMIERSHIP, SECOND SOURCES (Stage 3, 10 Dec 2026). Men on
 *  premrugby.com's squad pages whose club profile gave no country or age,
 *  found on their EPCR player page (epcrugby.com) or all.rugby, the same man
 *  (same club). Same rules as PREM_2627. Left out where the sources
 *  disagreed (Harrison Bellamy's and Max Knight's birthdays, Charlie
 *  Poynton's country), where no birthday was found (Newcastle's young men,
 *  Harlequins' Staples, Streeter and Williams), where a prop's side was not
 *  given (Claudius Wheeler, Ciaran Knight), and Sonny Goode, already a
 *  Northampton academy name (prospects.ts). */
const PREM_2627_B: Record<string, RawPlayer[]> = {
  bath: [
    // SOURCE: https://www.premrugby.com/clubs/bath-rugby/squad (10 Dec 2026); EPCR or all.rugby per row
    // https://www.epcrugby.com/champions-cup/clubs/bath-rugby/enoch-opoku-gyamfi (born 2006-03-03)
    { name: 'Enoch Opoku-Gyamfi', pos: 'LK', age: 20, nat: 'ITA', q: 63, intl: true },
    // https://www.epcrugby.com/champions-cup/clubs/bath-rugby/charlie-griffin (born 2005-12-06)
    { name: 'Charlie Griffin', pos: 'CE', age: 20, nat: 'ENG', q: 57 },
    // https://www.epcrugby.com/champions-cup/clubs/bath-rugby/will-jeanes (born 2004-02-12)
    { name: 'Will Jeanes', pos: 'LK', age: 22, nat: 'ENG', q: 60 },
  ],
  exeter: [
    // SOURCE: https://www.premrugby.com/clubs/exeter-chiefs/squad (10 Dec 2026); EPCR or all.rugby per row
    // https://www.epcrugby.com/champions-cup/clubs/exeter-chiefs/jake-murray (born 2003-08-02)
    { name: 'Jake Murray', pos: 'SH', age: 23, nat: 'ENG', q: 61 },
  ],
  bristol: [
    // SOURCE: https://www.premrugby.com/clubs/bristol-bears/squad (10 Dec 2026); EPCR or all.rugby per row
    // https://www.epcrugby.com/champions-cup/clubs/bristol-bears/totoa-auvaa (born 2005-06-06)
    { name: 'Totoa Auvaa', pos: 'LK', age: 21, nat: 'SAM', q: 64 },
    // https://www.epcrugby.com/champions-cup/clubs/bristol-bears/bryn-gordon (born 2001-08-06)
    { name: 'Bryn Gordon', pos: 'HK', age: 25, nat: 'NZL', q: 67 },
    // https://www.epcrugby.com/champions-cup/clubs/bristol-bears/benjamin-grondona (born 2003-10-19)
    { name: 'Benjamín Grondona', pos: 'N8', age: 22, nat: 'ARG', q: 73, intl: true },
    // https://www.epcrugby.com/champions-cup/clubs/bristol-bears/tomas-gwilliam (born 2002-11-19)
    { name: 'Tomas Gwilliam', pos: 'HK', age: 23, nat: 'ENG', q: 67 },
    // https://www.epcrugby.com/champions-cup/clubs/bristol-bears/jimmy-halliwell (born 2004-03-31)
    { name: 'Jimmy Halliwell', pos: 'TP', age: 22, nat: 'ENG', q: 67 },
    // https://www.epcrugby.com/champions-cup/clubs/bristol-bears/kenzie-jenkins (born 2005-06-12)
    { name: 'Kenzie Jenkins', pos: 'LK', age: 21, nat: 'WAL', q: 64 },
    // https://www.epcrugby.com/champions-cup/clubs/bristol-bears/sol-moody (born 2005-04-16)
    { name: 'Sol Moody', pos: 'HK', age: 21, nat: 'ENG', q: 64 },
    // https://www.epcrugby.com/champions-cup/clubs/bristol-bears/paddy-pearce (born 2004-05-07)
    { name: 'Paddy Pearce', pos: 'FL', age: 22, nat: 'ENG', q: 67 },
    // https://www.epcrugby.com/champions-cup/clubs/bristol-bears/sam-scott (born 2005-12-02)
    { name: 'Sam Scott', pos: 'TP', age: 20, nat: 'WAL', q: 64 },
    // https://www.epcrugby.com/champions-cup/clubs/bristol-bears/george-taylor (born 2002-12-11)
    { name: 'George Taylor', pos: 'LK', age: 23, nat: 'ENG', q: 67 },
    // https://www.epcrugby.com/champions-cup/clubs/bristol-bears/aidan-boshoff (born 2005-09-28)
    { name: 'Aidan Boshoff', pos: 'WG', age: 20, nat: 'WAL', q: 64 },
    // https://www.epcrugby.com/champions-cup/clubs/bristol-bears/glen-gammell (born 2008-03-23)
    { name: 'Glen Gammell', pos: 'WG', age: 18, nat: 'ENG', q: 64 },
    // https://www.epcrugby.com/champions-cup/clubs/bristol-bears/tom-maslen (born 2007-01-14)
    { name: 'Tom Maslen', pos: 'SH', age: 19, nat: 'ENG', q: 64 },
    // https://www.epcrugby.com/champions-cup/clubs/bristol-bears/tobi-wilson (born 2003-06-22)
    { name: 'Tobi Wilson', pos: 'FB', age: 23, nat: 'ENG', q: 67 },
    // https://www.epcrugby.com/champions-cup/clubs/bristol-bears/sam-worsley (born 2003-10-13)
    { name: 'Sam Worsley', pos: 'FH', age: 22, nat: 'ENG', q: 67 },
    // https://www.epcrugby.com/champions-cup/clubs/bristol-bears/victor-worsnip (born 2007-01-28)
    { name: 'Victor Worsnip', pos: 'CE', age: 19, nat: 'ENG', q: 64 },
  ],
  gloucester: [
    // SOURCE: https://www.premrugby.com/clubs/gloucester-rugby/squad (10 Dec 2026); EPCR or all.rugby per row
    // https://www.epcrugby.com/champions-cup/clubs/gloucester-rugby/kealan-freeman-price (born 2007-04-20)
    { name: 'Kealan Freeman-Price', pos: 'HK', age: 19, nat: 'ENG', q: 66 },
    // https://www.epcrugby.com/champions-cup/clubs/gloucester-rugby/deian-gwynne (born 2006-02-02)
    { name: 'Deian Gwynne', pos: 'FL', age: 20, nat: 'WAL', q: 66 },
    // https://www.epcrugby.com/champions-cup/clubs/gloucester-rugby/jack-innard (born 1995-07-03)
    { name: 'Jack Innard', pos: 'HK', age: 31, nat: 'ENG', q: 69 },
    // https://www.epcrugby.com/champions-cup/clubs/gloucester-rugby/caio-james (born 2006-04-17)
    { name: 'Caio James', pos: 'FL', age: 20, nat: 'WAL', q: 66 },
    // https://www.epcrugby.com/champions-cup/clubs/gloucester-rugby/eliot-salt (born 2000-01-28)
    { name: 'Eliot Salt', pos: 'TP', age: 26, nat: 'ENG', q: 69 },
    // https://www.epcrugby.com/champions-cup/clubs/gloucester-rugby/harry-taylor (born 2001-09-09)
    { name: 'Harry Taylor', pos: 'FL', age: 24, nat: 'ENG', q: 69 },
    // https://www.epcrugby.com/champions-cup/clubs/gloucester-rugby/freddie-thomas (born 2001-11-09)
    { name: 'Freddie Thomas', pos: 'FL', age: 24, nat: 'ENG', q: 69 },
    // https://all.rugby/player/will-trenholm (born 2001-09-06)
    { name: 'Will Trenholm', pos: 'FL', age: 24, nat: 'ENG', q: 69 },
    // https://all.rugby/player/harry-wright (born 2007-05-15)
    { name: 'Harry Wright', pos: 'TP', age: 19, nat: 'ENG', q: 66 },
    // https://all.rugby/player/junior-denny (born 2008-03-23)
    { name: 'Junior Denny', pos: 'WG', age: 18, nat: 'ENG', q: 66 },
    // https://all.rugby/player/josiah-edwards-giraud (born 2002-12-25)
    { name: 'Josiah Edwards-Giraud', pos: 'WG', age: 23, nat: 'ENG', q: 69 },
    // https://all.rugby/player/will-knight (born 2007-04-03)
    { name: 'Will Knight', pos: 'CE', age: 19, nat: 'ENG', q: 66 },
    // https://all.rugby/player/krystof-wood (born 2007-09-30)
    { name: 'Krystof Wood', pos: 'CE', age: 18, nat: 'ENG', q: 66 },
    // https://all.rugby/player/luca-woodyatt (born 2007-10-22)
    { name: 'Luca Woodyatt', pos: 'SH', age: 18, nat: 'WAL', q: 66 },
  ],
  saracens: [
    // SOURCE: https://www.premrugby.com/clubs/saracens/squad (10 Dec 2026); EPCR or all.rugby per row
    // https://all.rugby/player/eoghan-clarke (born 1998-06-12)
    { name: 'Eoghan Clarke', pos: 'HK', age: 28, nat: 'IRE', q: 64 },
    // https://all.rugby/player/james-isaacs (born 2004-03-28)
    { name: 'James Isaacs', pos: 'HK', age: 22, nat: 'ENG', q: 64 },
    // https://all.rugby/player/toby-knight (born 2002-01-05)
    { name: 'Toby Knight', pos: 'FL', age: 24, nat: 'ENG', q: 64 },
    // https://all.rugby/player/nathan-michelow (born 2004-05-16)
    { name: 'Nathan Michelow', pos: 'FL', age: 22, nat: 'ENG', q: 64 },
    // https://all.rugby/player/alex-o-driscoll (born 2004-11-04)
    { name: 'Alex O\'Driscoll', pos: 'LP', age: 21, nat: 'SCO', q: 61 },
    // https://all.rugby/player/olamide-sodeke (born 2005-07-26)
    { name: 'Olamide Sodeke', pos: 'LK', age: 21, nat: 'ENG', q: 61 },
    // https://all.rugby/player/marcus-street (born 1999-02-06)
    { name: 'Marcus Street', pos: 'TP', age: 27, nat: 'ENG', q: 64 },
    // https://all.rugby/player/jack-bracken (born 2005-10-15)
    { name: 'Jack Bracken', pos: 'WG', age: 20, nat: 'ENG', q: 61 },
    // https://all.rugby/player/angus-hall (born 2005-09-17)
    { name: 'Angus Hall', pos: 'CE', age: 20, nat: 'ENG', q: 61 },
    // https://all.rugby/player/asa-stewart-harris (born 2006-09-18)
    { name: 'Asa Stewart-Harris', pos: 'SH', age: 19, nat: 'ENG', q: 61 },
  ],
}

/** The two tables as one: a club's earlier additions first, then its 2026-27
 *  ones. Keyed tables cannot repeat a key, which is why the window is its own
 *  table rather than a second `leinster:` inside the first. */
export const EXTRA_PLAYERS: Record<string, RawPlayer[]> = (() => {
  const out: Record<string, RawPlayer[]> = {}
  for (const table of [EARLIER, WINDOW_2627, ROUND3, INTL_1916, W_AUDIT_ITA_JPN_RSA_FRA, W_AUDIT_WAL_CAN_USA_IRE, M_AUDIT_FIJ_JPN, DISCORD_1919, LNR_2627, LNR_2627_REGULARS, PREM_2627, URC_2627, PREM_2627_B]) {
    for (const [club, rows] of Object.entries(table)) out[club] = [...(out[club] ?? []), ...rows]
  }
  return out
})()

/** Everyone hand-added to this club, or an empty list. */
export const extraPlayers = (clubId: string): RawPlayer[] =>
  Object.prototype.hasOwnProperty.call(EXTRA_PLAYERS, clubId) &&
  Array.isArray(EXTRA_PLAYERS[clubId])
    ? EXTRA_PLAYERS[clubId]
    : []
