// The Welsh Super Division - Wales's ten-club competition under the four
// regions (owner, 2 Dec 2026, on a player's request: "Add this in - research
// the teams etc").
//
// The ten clubs that have played all three seasons of the real competition,
// 2024-25 to 2026-27 (the WRU's 2026-27 fixture announcement: "the same 10
// teams ... for the third season in a row"): Aberavon, Bridgend, Cardiff,
// Carmarthen Quins, Ebbw Vale, Llandovery, Newport, Pontypool, RGC and
// Swansea. The player who asked listed eight; his list left out RGC and
// Swansea.
//
// NAMES follow docs/ip-rename-map.md: the place plus RFC. Three of the ten
// collide with names the game already gave the regions (Cardiff RFC, Swansea
// RFC and Newport RFC are the United Provinces sides), which the rename map
// flagged in advance as an open question. Each takes the flavour name the
// map allows where two clubs share a town, as London Caledonians did:
// Cardiff Athletic RFC, Swansea Whites RFC, Newport Ambers RFC. THESE THREE
// ARE THE SESSION'S CHOICE, NOT THE OWNER'S - rename them here if he prefers
// others. Carmarthen Quins take their town; RGC, the north's side, take the
// region.
//
// GROUNDS, CAPACITIES AND COLOURS ARE FROM GENERAL KNOWLEDGE, not from a
// source checked in the session - check them, as natl1.ts asks for its own.
// Grounds named for a plain place keep; the two shared with a region carry
// the region's fictional name.
//
// THE STANDARD is between National One and the Championship (reputations 42
// to 49): semi-professional sides with the regions' academy men allocated to
// them. Tier 3 for money (model/competition.ts): a title here pays what a
// National One title pays.
//
// SQUADS are generated Welsh club players (not flagged `gen`, as natl1.ts and
// mrc.ts do not flag theirs: the men's lower tiers keep that convention and
// scripts/dataaudit.ts counts on it), with the real men the research of
// 2 Dec 2026 could confirm laid over them (REAL below, withReal as mrc.ts
// does it): each takes the shirt of a generated man in his position, so every
// squad still covers every position.

import type { Pos, RawClub, RawPlayer } from '../types'
import { mulberry32 } from '../../game/rng'

const FIRST = [
  'Rhys', 'Dafydd', 'Gethin', 'Ioan', 'Osian', 'Steffan', 'Gruff', 'Iestyn', 'Morgan', 'Cai',
  'Harri', 'Tomos', 'Owain', 'Llyr', 'Jac', 'Macsen', 'Aled', 'Ieuan', 'Deian', 'Elis',
  'Garin', 'Huw', 'Carwyn', 'Rhodri', 'Sion', 'Trystan', 'Ifan', 'Dewi', 'Bryn', 'Ethan',
  'Callum', 'Kieran', 'Connor', 'Lewis', 'Ryan', 'Josh', 'Luke', 'Dan', 'Ben', 'Joe',
  'Aneurin', 'Emyr', 'Gwion', 'Meilyr', 'Rhydian', 'Tudur', 'Berwyn', 'Gareth', 'Geraint', 'Hywel',
]
const LAST = [
  'Pugh', 'Prosser', 'Bevan', 'Beynon', 'Probert', 'Parry', 'Powell', 'Pritchard', 'Rees', 'Rowlands',
  'Lloyd', 'Llewellyn', 'Howells', 'Hopkins', 'Jenkins', 'John', 'James', 'Griffiths', 'Gwilym', 'Hughes',
  'Morris', 'Morgan', 'Meredith', 'Owen', 'Vaughan', 'Watkins', 'Walters', 'Francis', 'Phillips', 'Protheroe',
  'Bowen', 'Edmunds', 'Ellis', 'Evans-Rees', 'Harries', 'Humphreys', 'Jarvis', 'Matthews', 'Roderick', 'Samuel',
  'Tanner', 'Treharne', 'Tudor', 'Yeoman', 'Maddocks', 'Gough', 'Cule', 'Havard', 'Rosser', 'Isaac',
  'Kinsey', 'Lougher', 'Mainwaring', 'Nicholas', 'Perrott', 'Penhale', 'Rowe', 'Salter', 'Thackwell', 'Whitcombe',
]

const TEMPLATE: Pos[] = [
  'LP', 'LP', 'LP', 'HK', 'HK', 'HK', 'TP', 'TP', 'TP',
  'LK', 'LK', 'LK', 'LK', 'FL', 'FL', 'FL', 'FL', 'N8', 'N8',
  'SH', 'SH', 'SH', 'FH', 'FH', 'CE', 'CE', 'CE', 'CE',
  'WG', 'WG', 'WG', 'WG', 'FB', 'FB',
]

// NINE MORE REAL MEN ARE LEFT OUT FOR THEIR NAMES (3 Dec 2026): a man of the
// same name is already in the game. Llandovery's Rhodri Jones, Tom Pritchard,
// Cameron Lewis and Ben Evans; Aberavon's Luke Davies, Rhys Thomas and Owen
// Popple (Pontypool's sheet of 25 Sep has an Owen Popple too); Swansea's Jamie
// Cox; Cardiff's Tom Williams.
// one name per man across the whole competition
const usedNames = new Set<string>()
/** Names the lists above can deal that a real man already wears somewhere in
 *  the game (scripts/namedup.ts found them): never dealt. */
const AVOID = new Set(['Iestyn Hopkins', 'Connor Phillips', 'Ifan James'])

/**
 * Real men at a club, by id. Only men a 2026-27 source names AT THAT CLUB,
 * in a shirt that says his position. A club with no row here is entirely
 * generated, which is the honest state of what the session could check and
 * not a judgement on the club: SIX OF THE TEN ARE STILL GENERATED
 * (Llandovery, Cardiff, Aberavon, Carmarthen, Swansea and North Wales).
 * Cardiff's own site only had a line-up from the 2025-26 play-offs, which is
 * last season's squad and so is not used. The
 * Ospreys published the thirteen men they allocated to Aberavon, Bridgend
 * and Swansea for 2026-27 (9 Sep 2026) without positions, so those are not
 * here either. q sits on this league's own 34-60 scale.
 */
const REAL: Record<string, RawPlayer[]> = {
  // The Dragons' own team news for round three, 25 Sep 2026 ('Twenty Dragons
  // In SRC Action'): the full 23 of each of the region's three clubs, by shirt
  // number, with the region's allocated men marked. Positions are the shirts
  // they wore that night: 16 to 21 are read as hooker, loosehead, tighthead,
  // lock, back row and scrum-half, and 22 and 23 are left out because a
  // number does not say which back they are. EVERY AGE IN THESE FOUR IS AN ESTIMATE: 20 for
  // an allocated region man, 25 for a club man, more for a captain or a
  // 150-game prop. Four men are left out because the name is already worn:
  // Newport's lock that night (Ebbw Vale's captain is also an Ethan Phillips),
  // Ebbw Vale's tighthead Adam Williams and Bridgend's full-back Fraser Jones
  // (a generated man in the English Championship has each name), and
  // Pontypool's wing Marcus Jones (one at Tonbridge, same shirt and age).
  // (ages at Newport are from the club's Current Squad page,
  // blackandambers.co.uk/newport-squad, read 3 Dec 2026, where it gives one)
  newportamb: [
    { name: 'Carwyn Penny', pos: 'FB', age: 28, nat: 'WAL', q: 52 },
    { name: 'Brogan Leary', pos: 'WG', age: 20, nat: 'WAL', q: 55 },
    { name: 'Chay Foster-Smith', pos: 'CE', age: 31, nat: 'WAL', q: 52 },
    { name: 'Joe Westwood', pos: 'CE', age: 20, nat: 'WAL', q: 55 },
    { name: 'Fin Baker', pos: 'WG', age: 25, nat: 'WAL', q: 52 },
    { name: 'Will Ford', pos: 'FH', age: 18, nat: 'WAL', q: 55 },
    { name: 'Lucus Welch', pos: 'SH', age: 25, nat: 'WAL', q: 52 },
    { name: 'Ed Thompson', pos: 'LP', age: 27, nat: 'WAL', q: 52 },
    { name: 'Wade Langley', pos: 'HK', age: 30, nat: 'WAL', q: 52 },
    { name: 'Ollie Drake', pos: 'TP', age: 32, nat: 'WAL', q: 52 },
    { name: 'Callum Bradbury', pos: 'LK', age: 29, nat: 'WAL', q: 52 },
    { name: 'Hunter Ward', pos: 'FL', age: 27, nat: 'WAL', q: 54 },
    { name: 'Josh Reid', pos: 'FL', age: 28, nat: 'WAL', q: 52 },
    { name: 'Cerrig Smith', pos: 'N8', age: 20, nat: 'WAL', q: 55 },
    { name: 'Henry Palmer', pos: 'HK', age: 31, nat: 'WAL', q: 47 },
    { name: 'Tom Workman', pos: 'LP', age: 26, nat: 'WAL', q: 47 },
    { name: 'Nathan Davies', pos: 'TP', age: 19, nat: 'WAL', q: 50 },
    { name: 'Nick Thomas', pos: 'LK', age: 21, nat: 'WAL', q: 50 },
    { name: 'Tiehi Chatham', pos: 'FL', age: 19, nat: 'WAL', q: 50 },
    { name: 'Dafydd Buckland', pos: 'SH', age: 26, nat: 'WAL', q: 47 },
  ],
  pontypool: [
    { name: 'Carrick McDonough', pos: 'FB', age: 25, nat: 'WAL', q: 51 },
    { name: 'Ioan Duggan', pos: 'WG', age: 25, nat: 'WAL', q: 51 },
    { name: 'Joel Mahoney', pos: 'CE', age: 25, nat: 'WAL', q: 51 },
    { name: 'Connor Edwards', pos: 'CE', age: 28, nat: 'WAL', q: 53 },
    { name: 'Kieran Meek', pos: 'FH', age: 25, nat: 'WAL', q: 51 },
    { name: 'Ellis Lewis', pos: 'SH', age: 25, nat: 'WAL', q: 51 },
    { name: 'Tom Sims', pos: 'LP', age: 25, nat: 'WAL', q: 51 },
    { name: 'Rhys Williams', pos: 'HK', age: 25, nat: 'WAL', q: 51 },
    { name: 'Scott Crewe', pos: 'TP', age: 20, nat: 'WAL', q: 54 },
    { name: 'Dan Bassett', pos: 'LK', age: 20, nat: 'WAL', q: 54 },
    { name: 'Liam Antrobus', pos: 'LK', age: 25, nat: 'WAL', q: 51 },
    { name: 'Dan Hill', pos: 'FL', age: 25, nat: 'WAL', q: 51 },
    { name: 'Ryan Jones', pos: 'FL', age: 20, nat: 'WAL', q: 54 },
    { name: 'Ben Williams', pos: 'N8', age: 25, nat: 'WAL', q: 51 },
    { name: 'Tiaan Hall', pos: 'HK', age: 20, nat: 'WAL', q: 49 },
    { name: 'George Tuckley', pos: 'LP', age: 20, nat: 'WAL', q: 49 },
    { name: 'Owen Popple', pos: 'TP', age: 25, nat: 'WAL', q: 46 },
    { name: 'Lance Randall', pos: 'LK', age: 25, nat: 'WAL', q: 46 },
    { name: 'Luke Daniel', pos: 'FL', age: 25, nat: 'WAL', q: 46 },
    { name: 'Carter Pritchard', pos: 'SH', age: 20, nat: 'WAL', q: 49 },
  ],
  ebbwvale: [
    { name: 'Morgan Rees', pos: 'FB', age: 25, nat: 'WAL', q: 52 },
    { name: 'Harry Rees-Weldon', pos: 'WG', age: 20, nat: 'WAL', q: 55 },
    { name: 'Ethan Phillips', pos: 'CE', age: 28, nat: 'WAL', q: 54 },
    { name: 'Cam Davies', pos: 'CE', age: 25, nat: 'WAL', q: 52 },
    { name: 'Dafydd Thomas', pos: 'WG', age: 25, nat: 'WAL', q: 52 },
    { name: 'Harri Ford', pos: 'FH', age: 20, nat: 'WAL', q: 55 },
    { name: 'Gruff Tough', pos: 'SH', age: 25, nat: 'WAL', q: 52 },
    { name: 'Luke Garrett', pos: 'LP', age: 31, nat: 'WAL', q: 54 },
    { name: 'Ieuan Morris', pos: 'HK', age: 25, nat: 'WAL', q: 52 },
    { name: 'Dylan Bartlett', pos: 'LK', age: 25, nat: 'WAL', q: 52 },
    { name: 'Curtis Gregory', pos: 'LK', age: 25, nat: 'WAL', q: 52 },
    { name: 'Alfred Bateman Lloyd', pos: 'FL', age: 25, nat: 'WAL', q: 52 },
    { name: 'Joe Rees-Weldon', pos: 'FL', age: 25, nat: 'WAL', q: 52 },
    { name: 'Ryan Jenkins', pos: 'N8', age: 25, nat: 'WAL', q: 52 },
    { name: 'Liam Lewis', pos: 'HK', age: 25, nat: 'WAL', q: 47 },
    { name: 'Codi Purnell', pos: 'LP', age: 20, nat: 'WAL', q: 50 },
    { name: 'Morgan Bosanko', pos: 'TP', age: 25, nat: 'WAL', q: 47 },
    { name: 'Elliot Beavan', pos: 'LK', age: 20, nat: 'WAL', q: 50 },
    { name: 'Ben Main', pos: 'FL', age: 25, nat: 'WAL', q: 47 },
    { name: 'Rory Harries', pos: 'SH', age: 25, nat: 'WAL', q: 47 },
  ],
  // Bridgend's own team announcement for 3 Oct 2026 ('Team to face Swansea at
  // the Brewery'), numbered 1 to 23; 22 and 23 left out as above. Evans,
  // Scales and Fisk Jones are three of the four men the Ospreys allocated to
  // the club for 2026-27. Ages estimated as above; nationalities not checked.
  bridgend: [
    { name: 'Ben Evans', pos: 'WG', age: 20, nat: 'WAL', q: 51 },
    { name: 'Ryan Conbeer', pos: 'CE', age: 27, nat: 'WAL', q: 56 },
    { name: 'Ryan Wilkins', pos: 'CE', age: 25, nat: 'WAL', q: 48 },
    { name: 'McCauley Rowley', pos: 'WG', age: 25, nat: 'WAL', q: 48 },
    { name: 'Ben Burnell', pos: 'FH', age: 25, nat: 'WAL', q: 48 },
    { name: 'Chris Williams', pos: 'SH', age: 25, nat: 'WAL', q: 48 },
    { name: 'Marc Thomas', pos: 'LP', age: 25, nat: 'WAL', q: 48 },
    { name: 'Dom Manaseitava', pos: 'HK', age: 25, nat: 'WAL', q: 48 },
    { name: 'Matholwch Iorwerth Scott', pos: 'TP', age: 25, nat: 'WAL', q: 48 },
    { name: 'Benji Williams', pos: 'LK', age: 25, nat: 'WAL', q: 48 },
    { name: 'Lewis Jones', pos: 'LK', age: 25, nat: 'WAL', q: 48 },
    { name: 'Ioan Davies', pos: 'FL', age: 25, nat: 'WAL', q: 48 },
    { name: "Zac O'Driscoll", pos: 'FL', age: 28, nat: 'WAL', q: 50 },
    { name: 'Thomas Jevons', pos: 'N8', age: 28, nat: 'WAL', q: 50 },
    { name: 'McKenzie Scales', pos: 'HK', age: 20, nat: 'WAL', q: 46 },
    { name: 'Harry Olding', pos: 'LP', age: 25, nat: 'WAL', q: 43 },
    { name: 'Nathan Evans', pos: 'TP', age: 25, nat: 'WAL', q: 43 },
    { name: 'Alfie Thomas', pos: 'LK', age: 25, nat: 'WAL', q: 43 },
    { name: 'Morgan Boobyer', pos: 'FL', age: 25, nat: 'WAL', q: 43 },
    { name: 'Nick Fisk Jones', pos: 'SH', age: 20, nat: 'WAL', q: 46 },
  ],
  // The club's own squad page (llandoveryrfc.co.uk/squad, read 3 Dec 2026):
  // name, position and a number, read as his age (they run 20 to 35). The
  // page says "prop" and "back row" and no more, so the props are dealt to
  // the two sides in turn and two back-row men wear eight. The eight youngest
  // (18 and 19) are left to the generator's academy.
  llandovery: [
    { name: 'Kian Abraham', pos: 'WG', age: 23, nat: 'WAL', q: 49 },
    { name: 'Dylan Alford', pos: 'LK', age: 20, nat: 'WAL', q: 46 },
    { name: 'Corey Baldwin', pos: 'CE', age: 28, nat: 'WAL', q: 56 },
    { name: 'Ned Bennett', pos: 'WG', age: 24, nat: 'WAL', q: 52 },
    { name: 'Thomas Curry', pos: 'FL', age: 30, nat: 'WAL', q: 52 },
    { name: 'Dino Dallavalle', pos: 'LP', age: 31, nat: 'WAL', q: 52 },
    { name: 'Cerith Davies', pos: 'FL', age: 22, nat: 'WAL', q: 49 },
    { name: 'Jac Davies', pos: 'FB', age: 23, nat: 'WAL', q: 49 },
    { name: 'Harri Doel', pos: 'CE', age: 26, nat: 'WAL', q: 54 },
    { name: 'Griff Evans', pos: 'LK', age: 25, nat: 'WAL', q: 52 },
    { name: 'Dan Gemine', pos: 'LK', age: 21, nat: 'WAL', q: 46 },
    { name: 'Llyr Green', pos: 'TP', age: 28, nat: 'WAL', q: 52 },
    { name: 'Harry Holden', pos: 'LK', age: 22, nat: 'WAL', q: 49 },
    { name: 'Ioan Hughes', pos: 'FH', age: 28, nat: 'WAL', q: 52 },
    { name: 'Jamie Hughes', pos: 'LP', age: 30, nat: 'WAL', q: 52 },
    { name: 'Tom Hughes', pos: 'CE', age: 20, nat: 'WAL', q: 46 },
    { name: 'Morgan Jones', pos: 'LK', age: 27, nat: 'WAL', q: 52 },
    { name: 'Sion Jones', pos: 'HK', age: 28, nat: 'WAL', q: 52 },
    { name: 'Rhodri Lewis', pos: 'SH', age: 22, nat: 'WAL', q: 49 },
    { name: 'Jack Maynard', pos: 'FH', age: 32, nat: 'WAL', q: 54 },
    { name: 'George McDonald', pos: 'SH', age: 23, nat: 'WAL', q: 49 },
    { name: 'Llien Morgan', pos: 'WG', age: 23, nat: 'WAL', q: 49 },
    { name: 'Tom Phillips', pos: 'TP', age: 20, nat: 'WAL', q: 46 },
    { name: 'Lloyd Pike', pos: 'FL', age: 28, nat: 'WAL', q: 54 },
    { name: 'Samuel Potter', pos: 'FH', age: 21, nat: 'WAL', q: 46 },
    { name: 'Geraint Powell', pos: 'LK', age: 27, nat: 'WAL', q: 52 },
    { name: 'Joseff Powell', pos: 'N8', age: 31, nat: 'WAL', q: 52 },
    { name: 'Jac Pritchard', pos: 'LP', age: 20, nat: 'WAL', q: 46 },
    { name: 'Lucca Setaro', pos: 'SH', age: 22, nat: 'WAL', q: 49 },
    { name: 'Tiaan Sparrow', pos: 'N8', age: 21, nat: 'WAL', q: 46 },
    { name: 'Finn Thomas', pos: 'HK', age: 22, nat: 'WAL', q: 49 },
    { name: 'Harry Thomas', pos: 'HK', age: 21, nat: 'WAL', q: 46 },
    { name: 'Teifi Thomas', pos: 'LP', age: 20, nat: 'WAL', q: 46 },
    { name: 'Aaron Warren', pos: 'WG', age: 33, nat: 'WAL', q: 52 },
    { name: 'Adam Warren', pos: 'CE', age: 35, nat: 'WAL', q: 54 },
  ],
  // Cardiff RFC's team at Pontypool, 26 Nov 2026 (cardiffrfc.com, 'Pontypool
  // RFC - Cardiff RFC Team News'), by shirt number. Ages from the club's
  // Current Squad page (read 3 Dec 2026) where it gives one.
  cardiffath: [
    { name: 'Harry Fry', pos: 'LP', age: 25, nat: 'WAL', q: 54 },
    { name: 'Alun Rees', pos: 'HK', age: 34, nat: 'WAL', q: 54 },
    { name: 'Louis Fletcher', pos: 'TP', age: 23, nat: 'WAL', q: 54 },
    { name: 'Craig Hudd', pos: 'LK', age: 29, nat: 'WAL', q: 55 },
    { name: 'Sean Moore', pos: 'LK', age: 29, nat: 'WAL', q: 54 },
    { name: 'Evan Rees', pos: 'FL', age: 20, nat: 'WAL', q: 54 },
    { name: 'Alfie Prygodzicz', pos: 'FL', age: 25, nat: 'WAL', q: 54 },
    { name: 'Nathan Hudd', pos: 'N8', age: 29, nat: 'WAL', q: 54 },
    { name: 'Sion Davies', pos: 'SH', age: 20, nat: 'WAL', q: 54 },
    { name: 'Lloyd Lucas', pos: 'FH', age: 19, nat: 'WAL', q: 54 },
    { name: 'Rhys Cummings', pos: 'WG', age: 19, nat: 'WAL', q: 54 },
    { name: 'Isaac Marsh', pos: 'CE', age: 25, nat: 'WAL', q: 54 },
    { name: 'Joe Goodchild', pos: 'WG', age: 28, nat: 'WAL', q: 54 },
    { name: 'Ben Coomer', pos: 'FB', age: 18, nat: 'WAL', q: 54 },
    { name: 'Ethan Coombes', pos: 'HK', age: 25, nat: 'WAL', q: 50 },
    { name: 'Vinnay Cleak', pos: 'LP', age: 25, nat: 'WAL', q: 50 },
    { name: 'Tom Harper', pos: 'TP', age: 29, nat: 'WAL', q: 50 },
    { name: 'Sonny McCabe', pos: 'LK', age: 19, nat: 'WAL', q: 50 },
    { name: 'Kian Lloyd', pos: 'FL', age: 25, nat: 'WAL', q: 50 },
    { name: 'Ethan Lloyd', pos: 'SH', age: 25, nat: 'WAL', q: 52 },
  ],
  // The club's team to play Carmarthen, 24 Oct 2026 (aberavonrugby.co.uk,
  // 'Team News: Aberavon v Carmarthen'): the XV by shirt and six replacements
  // in the order named, read as 16 to 21.
  aberavon: [
    { name: 'Theo Malik', pos: 'LP', age: 25, nat: 'WAL', q: 50 },
    { name: 'Eli Cowan', pos: 'TP', age: 25, nat: 'WAL', q: 50 },
    { name: 'Lewis Marsh', pos: 'LK', age: 25, nat: 'WAL', q: 50 },
    { name: 'Evan Weston', pos: 'FL', age: 25, nat: 'WAL', q: 50 },
    { name: 'Elis Cox', pos: 'FL', age: 25, nat: 'WAL', q: 50 },
    { name: 'Elis Horgan', pos: 'SH', age: 25, nat: 'WAL', q: 50 },
    { name: 'Stef Jac Jones', pos: 'FH', age: 25, nat: 'WAL', q: 50 },
    { name: 'Frankie Jones', pos: 'WG', age: 30, nat: 'WAL', q: 51 },
    { name: 'Garyn Smith', pos: 'CE', age: 25, nat: 'WAL', q: 50 },
    { name: 'James Price', pos: 'CE', age: 25, nat: 'WAL', q: 50 },
    { name: 'Felix Gilbert', pos: 'WG', age: 25, nat: 'WAL', q: 50 },
    { name: 'Morgan Williams', pos: 'FB', age: 25, nat: 'WAL', q: 50 },
    { name: 'Callum Bolland', pos: 'HK', age: 25, nat: 'WAL', q: 46 },
    { name: 'Saul Hurley', pos: 'LP', age: 25, nat: 'WAL', q: 46 },
    { name: 'Tyler Murvai', pos: 'TP', age: 25, nat: 'WAL', q: 46 },
    { name: 'Evan Hill', pos: 'LK', age: 25, nat: 'WAL', q: 46 },
    { name: 'Brandon Owens', pos: 'FL', age: 25, nat: 'WAL', q: 46 },
    { name: 'Ashton Evans', pos: 'SH', age: 25, nat: 'WAL', q: 46 },
  ],
  // Carmarthen's team at St Helen's, 27 Nov 2026 (carmarthenquinsrfc.co.uk,
  // 'Team named for St Helen's clash'), by shirt number; the men the club
  // marks as the west region's are 20.
  carmarthen: [
    { name: 'Ifan James', pos: 'LP', age: 25, nat: 'WAL', q: 50 },
    { name: 'Lewis Morgan', pos: 'HK', age: 25, nat: 'WAL', q: 50 },
    { name: 'Yestyn Cook', pos: 'TP', age: 20, nat: 'WAL', q: 50 },
    { name: 'Iestyn Richards', pos: 'LK', age: 25, nat: 'WAL', q: 50 },
    { name: 'Lee Taylor', pos: 'LK', age: 25, nat: 'WAL', q: 50 },
    { name: 'Luca Giannini', pos: 'FL', age: 25, nat: 'WAL', q: 50 },
    { name: 'Joe Denman', pos: 'FL', age: 20, nat: 'WAL', q: 50 },
    { name: 'Lewys Millin', pos: 'N8', age: 25, nat: 'WAL', q: 50 },
    { name: 'Alfie Luger', pos: 'SH', age: 20, nat: 'WAL', q: 50 },
    { name: 'Madoc Evans', pos: 'FH', age: 20, nat: 'WAL', q: 50 },
    { name: 'Eilir George', pos: 'WG', age: 25, nat: 'WAL', q: 50 },
    { name: 'Gabriel McDonald', pos: 'CE', age: 20, nat: 'WAL', q: 50 },
    { name: 'Jayden Brown', pos: 'CE', age: 20, nat: 'WAL', q: 50 },
    { name: 'Ifan Davies', pos: 'WG', age: 25, nat: 'WAL', q: 50 },
    { name: 'Iori Badham', pos: 'FB', age: 20, nat: 'WAL', q: 50 },
    { name: 'Rhys Fawcett', pos: 'HK', age: 25, nat: 'WAL', q: 46 },
    { name: 'Keanu Evans', pos: 'LP', age: 20, nat: 'WAL', q: 47 },
    { name: 'Connor Allen', pos: 'TP', age: 25, nat: 'WAL', q: 46 },
    { name: 'Gabe Cahsay', pos: 'LK', age: 20, nat: 'WAL', q: 47 },
    { name: 'Ryan Bean', pos: 'FL', age: 25, nat: 'WAL', q: 46 },
    { name: 'Shaun Evans', pos: 'SH', age: 29, nat: 'WAL', q: 48 },
  ],
  // Swansea RFC's team to face Carmarthen, 27 Nov 2026 (swansearfc.com), by
  // shirt number.
  swanseawh: [
    { name: 'Tom Crockett', pos: 'LP', age: 25, nat: 'WAL', q: 49 },
    { name: 'Ellis Fackrell', pos: 'TP', age: 25, nat: 'WAL', q: 49 },
    { name: 'Theo Currie', pos: 'LK', age: 25, nat: 'WAL', q: 49 },
    { name: 'Cai Arnold', pos: 'LK', age: 25, nat: 'WAL', q: 49 },
    { name: 'Jake Roberts', pos: 'FL', age: 25, nat: 'WAL', q: 49 },
    { name: 'Callum Bowden', pos: 'FL', age: 25, nat: 'WAL', q: 49 },
    { name: 'Jacob Hopkins', pos: 'N8', age: 25, nat: 'WAL', q: 49 },
    { name: 'Matthew Aubrey', pos: 'SH', age: 29, nat: 'WAL', q: 51 },
    { name: 'Luke Scully', pos: 'FH', age: 25, nat: 'WAL', q: 49 },
    { name: 'Mat Protheroe', pos: 'WG', age: 30, nat: 'WAL', q: 52 },
    { name: 'Jack Hoskins', pos: 'CE', age: 25, nat: 'WAL', q: 49 },
    { name: 'Joe Thomas', pos: 'CE', age: 25, nat: 'WAL', q: 49 },
    { name: 'Liam Lloyd', pos: 'WG', age: 25, nat: 'WAL', q: 49 },
    { name: 'Josh Phillips', pos: 'FB', age: 25, nat: 'WAL', q: 49 },
    { name: 'Logan Lloyd', pos: 'HK', age: 25, nat: 'WAL', q: 45 },
    { name: 'Morgan James', pos: 'LP', age: 25, nat: 'WAL', q: 45 },
    { name: 'Cellan James', pos: 'TP', age: 25, nat: 'WAL', q: 45 },
    { name: 'Chris Thompson', pos: 'LK', age: 25, nat: 'WAL', q: 45 },
    { name: 'Ethan Fackrell', pos: 'FL', age: 25, nat: 'WAL', q: 45 },
    { name: 'Iwan Temblett', pos: 'SH', age: 25, nat: 'WAL', q: 45 },
  ],
  // The north's own senior squad page (rgc.wales/teams/seniors, read 3 Dec
  // 2026), which groups its men by position. "Back row" is all it says of
  // six of them: four at flanker, two at eight.
  rgc: [
    { name: 'Gareth Parry', pos: 'LP', age: 23, nat: 'WAL', q: 43 },
    { name: 'Jessie Williams', pos: 'LP', age: 23, nat: 'WAL', q: 43 },
    { name: 'Osian Burt', pos: 'HK', age: 23, nat: 'WAL', q: 43 },
    { name: 'Jac Petch-Jones', pos: 'HK', age: 23, nat: 'WAL', q: 43 },
    { name: 'Rob Jones', pos: 'HK', age: 23, nat: 'WAL', q: 43 },
    { name: 'Patrick Nelson', pos: 'TP', age: 21, nat: 'WAL', q: 47 },
    { name: 'Oliver Roe', pos: 'TP', age: 23, nat: 'WAL', q: 43 },
    { name: 'Pedr Jones', pos: 'TP', age: 23, nat: 'WAL', q: 43 },
    { name: 'Will Kellett', pos: 'LK', age: 23, nat: 'WAL', q: 43 },
    { name: 'Tal Taylor', pos: 'LK', age: 23, nat: 'WAL', q: 43 },
    { name: 'Harper Chamberlain', pos: 'LK', age: 20, nat: 'WAL', q: 44 },
    { name: 'Sam Williams', pos: 'FL', age: 23, nat: 'WAL', q: 43 },
    { name: 'Dafydd Thirsk', pos: 'FL', age: 23, nat: 'WAL', q: 43 },
    { name: 'Celt Ffransis Roberts', pos: 'FL', age: 23, nat: 'WAL', q: 43 },
    { name: 'Morgan Dryhurst-Jones', pos: 'FL', age: 23, nat: 'WAL', q: 43 },
    { name: 'Huw Davies', pos: 'N8', age: 24, nat: 'WAL', q: 47 },
    { name: 'Dylan Avery', pos: 'N8', age: 23, nat: 'WAL', q: 43 },
    { name: 'Tudur Jones', pos: 'SH', age: 20, nat: 'WAL', q: 44 },
    { name: 'Niall Povall', pos: 'SH', age: 23, nat: 'WAL', q: 43 },
    { name: 'Billy McBryde', pos: 'FH', age: 29, nat: 'WAL', q: 54 },
    { name: 'Osian Llewelyn', pos: 'CE', age: 23, nat: 'WAL', q: 43 },
    { name: 'Danny Cross', pos: 'CE', age: 27, nat: 'WAL', q: 46 },
    { name: 'Delwyn Jones', pos: 'CE', age: 23, nat: 'WAL', q: 43 },
    { name: 'Louis Williams', pos: 'CE', age: 23, nat: 'WAL', q: 43 },
    { name: 'Afon Bagshaw', pos: 'CE', age: 26, nat: 'WAL', q: 49 },
    { name: 'Gruff Llwyd', pos: 'WG', age: 23, nat: 'WAL', q: 43 },
    { name: 'Ieuan Cornelius', pos: 'WG', age: 23, nat: 'WAL', q: 43 },
    { name: 'Jac Williams', pos: 'WG', age: 20, nat: 'WAL', q: 44 },
    { name: 'Sam Jones', pos: 'WG', age: 23, nat: 'WAL', q: 43 },
    { name: 'Dion Jones', pos: 'FB', age: 23, nat: 'WAL', q: 47 },
  ],
}

/** A club's real men, each in the shirt of a generated man in his position
 *  (mrc.ts withReal, for the same reason: adding a real man to one squad must
 *  not rename another club's generated men). */
function withReal(generated: RawPlayer[], real: RawPlayer[]): RawPlayer[] {
  const out = [...generated]
  const taken = new Set<number>()
  const extra: RawPlayer[] = []
  for (const rp of real) {
    const i = out.findIndex((p, k) => !taken.has(k) && p.pos === rp.pos)
    if (i < 0) { extra.push(rp); continue }
    out[i] = rp
    taken.add(i)
  }
  return [...[...taken].sort((a, b) => a - b).map(k => out[k]), ...extra, ...out.filter((_, k) => !taken.has(k))]
}

function genSquad(clubId: string, rep: number): RawPlayer[] {
  const rng = mulberry32(0xc7a1 ^ clubId.split('').reduce((h, c) => (h * 33 + c.charCodeAt(0)) | 0, 5381))
  const out: RawPlayer[] = []
  let gkGiven = 0
  for (const pos of TEMPLATE) {
    let name = ''
    for (let tries = 0; tries < 20; tries++) {
      name = `${FIRST[Math.floor(rng() * FIRST.length)]} ${LAST[Math.floor(rng() * LAST.length)]}`
      if (!usedNames.has(name) && !AVOID.has(name)) break
    }
    usedNames.add(name)
    const age = 18 + Math.floor(rng() * 17)
    let q = Math.round(rep - 7 + rng() * 14)
    if (rng() < 0.07) q += 6 // the old region man seeing out his days at his first club
    q = Math.max(34, Math.min(60, q))
    const gk = (pos === 'FH' || pos === 'FB') && gkGiven < 2 && rng() < 0.55
    if (gk) gkGiven++
    out.push({ name, pos, age, nat: 'WAL', q, gk })
  }
  return out
}

const club = (
  id: string, name: string, short: string, city: string, stadium: string,
  capacity: number, colors: [string, string], rep: number, budget: number,
): RawClub => ({
  id, name, short, city, country: 'WAL', stadium, capacity, colors, rep, budget,
  players: withReal(genSquad(id, rep), REAL[id] ?? []),
})

// CAPACITIES CHECKED 3 Dec 2026 against Wikipedia's list of stadiums in Wales
// by capacity and the clubs' own pages: Cardiff 12,125, Pontypool 8,800,
// Ebbw Vale 8,000, Bridgend 8,000, Llandovery 3,000 and Carmarthen 3,000 stood.
// Aberavon was 3,000 and is 8,000; Newport's stadium was 5,000 and is 3,246;
// Colwyn Bay is 6,080. Swansea's ground reopened rebuilt in 2026 and sources
// disagree (close to 7,000, WalesOnline; 8,396 planned): 7,000. Carmarthen's
// colours were navy and gold and are red and gold (the kit maker's own post
// on the 2026-27 shirt). The north's black and red is NOT checked.
export const CYMRU: RawClub[] = [
  // Llandovery are the 2025-26 champions (WRU); Cardiff the side that tops
  // regular seasons (the club's own fixture note). The rest are ordered by
  // the session's reading of the three seasons, not by a table it checked.
  club('llandovery', 'Llandovery RFC', 'Llandovery', 'Llandovery', 'Church Bank', 3000, ['#c8102e', '#ffffff'], 49, 190_000),
  club('cardiffath', 'Cardiff Athletic RFC', 'Cardiff Ath', 'Cardiff', 'Cardiff Arms Field', 12125, ['#6cace4', '#0e0e0e'], 49, 200_000),
  club('ebbwvale', 'Ebbw Vale RFC', 'Ebbw Vale', 'Ebbw Vale', 'Eugene Cross Field', 8000, ['#c8102e', '#00843d'], 47, 170_000),
  club('newportamb', 'Newport Ambers RFC', 'Ambers', 'Newport', 'Spytty Park', 3246, ['#0e0e0e', '#f2a900'], 47, 170_000),
  club('pontypool', 'Pontypool RFC', 'Pontypool', 'Pontypool', 'Pontypool Park', 8800, ['#c8102e', '#0e0e0e'], 46, 165_000),
  club('aberavon', 'Aberavon RFC', 'Aberavon', 'Port Talbot', 'Talbot Athletic Field', 8000, ['#c8102e', '#0e0e0e'], 45, 150_000),
  club('carmarthen', 'Carmarthen RFC', 'Carmarthen', 'Carmarthen', 'Carmarthen Park', 3000, ['#c8102e', '#f2a900'], 45, 150_000),
  club('swanseawh', 'Swansea Whites RFC', 'Whites', 'Swansea', 'St Helena\'s', 7000, ['#ffffff', '#0e0e0e'], 44, 145_000),
  club('bridgend', 'Bridgend RFC', 'Bridgend', 'Bridgend', 'Brewery Fields', 8000, ['#12295c', '#ffffff'], 43, 135_000),
  club('rgc', 'North Wales RFC', 'N Wales', 'Colwyn Bay', 'Eirias Field', 6080, ['#0e0e0e', '#c8102e'], 42, 130_000),
]
