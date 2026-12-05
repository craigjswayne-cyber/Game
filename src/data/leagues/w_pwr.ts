/**
 * ---- PREMIERSHIP WOMEN'S RUGBY (England), 2026-27 ----
 *
 * The nine clubs and all 375 contracted players (382 since 1.9.14, 399 since 1.9.16's check against the clubs' 2026-27 lists: Bristol
 * follows the club's own 2026/27 list, see its block), from the squad list the owner
 * supplied on 6 Sep 2026 ("Full PWR Player List & Current Club 26/27"). Every
 * NAME and every CLUB in this file is real and comes from that sheet: the club
 * totals here match its own squad-size column exactly, club for club.
 *
 * WHAT THE SHEET DOES NOT CARRY, and what is therefore assigned:
 * position, age, rating, nationality and goal-kicking. Those fields are the
 * game's judgement, not the sheet's fact, and a player wearing the wrong
 * number here is a data fix rather than a bug.
 *
 * THE CAPPED INTERNATIONALS ARE NO EXCEPTION, whatever this header used to
 * claim. 96 players carry `intl: true` and a stated position, and the note here
 * said their positions were a matter of record. Five were checked against
 * public sources on 10 Sep 2026 and FOUR OF THE FIVE POSITIONS WERE WRONG: a
 * fly-half listed as a tighthead, a lock as a hooker, a back-row as a
 * loosehead, a number 8 as a hooker. They were generated like everyone else's.
 *
 * Two mechanisms exist for this now, and the difference between them matters:
 *
 *   scripts/tools/womens-verified.json holds ages, positions and unions checked
 *     one player at a time, each with the source it came from. Those are facts
 *     and nothing overwrites them. 100 players are in it (93 until the seven
 *     corrections of 18 Oct 2026), which is most of this
 *     league's internationals, and the error rate found while filling it is the
 *     reason the claim above was withdrawn: a fly-half listed as a tighthead, a
 *     lock as a hooker, a scrum-half's shirt on a lock, four players carrying
 *     the wrong union, and ages out by up to eight years.
 *   scripts/tools/womens-ages.py deals everyone else an age from a real squad's
 *     age profile, paired with ability. That makes the SHAPE right - a bell in
 *     the mid-twenties, a development tail, a tail of experience running to 38,
 *     and a rating curve that rises to a prime and falls away. It does not make
 *     any individual age true, and it is not pretending to.
 *
 * The season is 2026-27, not the men's database's 2025-26, because the sheet is
 * a 26/27 list: the 25/26 column in it only covers players who are STILL in the
 * league, so building 25/26 from it would silently drop the 124 who left. A
 * complete current season beats an incomplete old one, and the two worlds never
 * meet, so nothing compares them.
 *
 * Club and ground names follow docs/ip-rename-map.md exactly as the men's
 * database does: the plain place name plus RFC, sponsor marks stripped, grounds
 * a near-miss of the real one, and Quins and Sarries keeping the terrace short
 * forms the owner restored in v1.0.3.
 *
 * Ids carry the w: prefix from src/game/gender.ts.
 */
import type { RawClub } from '../types'
import { W } from '../../game/gender'

export const W_PWR: RawClub[] = [
  {
    id: W + 'glosharty', name: 'Gloucester RFC', short: 'Gloucester',
    city: 'Gloucester', country: 'ENG',
    stadium: 'Gillmore’s Ground', capacity: 3000,
    colors: ['#8b0d32', '#ffffff'],
    rep: 88, budget: 380000,
    // 38 players: 35 from the sheet and 3 from the club's 2026-27 list (1.9.16); 11 carry a stated position and union
    players: [
      { name: 'Jorja Aiono', pos: 'LK', age: 25, nat: 'WAL', q: 82 },
      { name: 'Emerson Allen', pos: 'LK', age: 27, nat: 'USA', q: 74, intl: true },
      { name: 'Lauren Bailey', pos: 'CE', age: 33, nat: 'ENG', q: 75 },
      { name: 'Erin Bradley', pos: 'LP', age: 28, nat: 'ENG', q: 78 },
      { name: 'Georgia Brock', pos: 'FL', age: 28, nat: 'ENG', q: 82 },
      { name: 'Molly Bunker', pos: 'TP', age: 25, nat: 'ENG', q: 82 },
      { name: 'Mackenzie Carson', pos: 'TP', age: 28, nat: 'ENG', q: 80, intl: true },
      { name: 'Tabitha Copson', pos: 'FL', age: 23, nat: 'ENG', q: 82 },
      { name: 'Hannah Dallavalle', pos: 'CE', age: 26, nat: 'WAL', q: 82 },
      { name: 'Megan Davies', pos: 'SH', age: 21, nat: 'ENG', q: 73 },
      { name: 'Steph Else', pos: 'LK', age: 26, nat: 'ENG', q: 82 },
      { name: 'Lleucu George', pos: 'FH', age: 24, nat: 'WAL', q: 78, gk: true, intl: true },
      { name: 'Ellie Green', pos: 'FH', age: 29, nat: 'ENG', q: 76 },
      { name: 'Eloise Harris', pos: 'FH', age: 32, nat: 'ENG', q: 72 },
      { name: 'Natasha Hunt', pos: 'SH', age: 37, nat: 'ENG', q: 85, intl: true },
      { name: 'Kate Williams', pos: 'FL', age: 27, nat: 'WAL', q: 82 },
      { name: 'Neve Jones', pos: 'HK', age: 28, nat: 'IRE', q: 86, intl: true },
      { name: 'Sian Jones', pos: 'SH', age: 22, nat: 'ENG', q: 78 },
      { name: 'Alex Matthews', pos: 'N8', age: 33, nat: 'ENG', q: 87, intl: true },
      { name: 'Sophie McQueen', pos: 'HK', age: 31, nat: 'ENG', q: 82 },
      { name: 'Nel Metcalfe', pos: 'FB', age: 30, nat: 'WAL', q: 79 },
      { name: 'Sam Monaghan', pos: 'LK', age: 33, nat: 'IRE', q: 81, intl: true },
      { name: 'Maud Muir', pos: 'TP', age: 25, nat: 'ENG', q: 85, intl: true },
      { name: 'Niamh O\'Dowd', pos: 'LP', age: 23, nat: 'IRE', q: 74, intl: true },
      { name: 'Abi Pritchard', pos: 'WG', age: 18, nat: 'ENG', q: 68 },
      { name: 'Alaw Pyrs', pos: 'LK', age: 21, nat: 'WAL', q: 72, intl: true },
      { name: 'Ranni Samuda', pos: 'LP', age: 19, nat: 'ENG', q: 68 },
      { name: 'Jade Shekells', pos: 'CE', age: 27, nat: 'ENG', q: 82 },
      { name: 'Lucy Simpson', pos: 'HK', age: 21, nat: 'ENG', q: 72 },
      { name: 'Emma Sing', pos: 'FB', age: 25, nat: 'ENG', q: 81, intl: true },
      { name: 'Mia Venner', pos: 'FB', age: 24, nat: 'ENG', q: 79, intl: true },
      { name: 'Gabrielle Vernier', pos: 'CE', age: 29, nat: 'FRA', q: 86, intl: true },
      { name: 'Ellie Wilson', pos: 'FL', age: 20, nat: 'ENG', q: 77 },
      { name: 'Roisin Maher', pos: 'HK', age: 30, nat: 'ENG', q: 72 },
      { name: 'Hannah Smyth', pos: 'WG', age: 34, nat: 'ENG', q: 69 },
      // 21 Nov 2026, from the club's 2026/27 list on thepwr.com (see
      // docs/research/intl-squads-2026.md). Vecchini: Italy hooker, 24, from
      // Valsugana (RugbyPass, 31 Jul 2026). O'Gorman: Wallaroos tighthead, 27,
      // from the Waratahs (RugbyPass, 8 Oct 2026). Clarke came from
      // Loughborough and is listed as a wing. Ratings are the game's.
      { name: 'Vittoria Vecchini', pos: 'HK', age: 24, nat: 'ITA', q: 79, intl: true },
      { name: 'Bridie O\'Gorman', pos: 'TP', age: 27, nat: 'AUS', q: 78, intl: true },
      { name: 'Evelyn Clarke', pos: 'WG', age: 22, nat: 'ENG', q: 61 },
    ],
  },
  {
    id: W + 'saracens', name: 'Sarries RFC', short: 'Sarries',
    city: 'London', country: 'ENG',
    stadium: 'Hendon Park', capacity: 5000,
    colors: ['#000000', '#c9a227'],   // black and gold (owner, 5 Dec 2026): black on near-black could not show a ring or a trim
    rep: 87, budget: 375000,
    // 48 players: 50 from the sheet, less 2 who moved in 2026 (1.9.16); 11 carry a stated position and union.
    // 48 since 21 Nov 2026: Deborah Wills is in the Exeter block and Laetitia
    // Royer in the Ealing one (RugbyPass's 2026-27 preview; neither is on the
    // club's thepwr.com list).
    players: [
      { name: 'Akina Gondwe', pos: 'TP', age: 30, nat: 'ENG', q: 76 },
      { name: 'Alysha Corrigan', pos: 'WG', age: 29, nat: 'CAN', q: 83, intl: true },
      { name: 'Amelia MacDougall', pos: 'CE', age: 27, nat: 'ENG', q: 82 },
      { name: 'Amelia Tutt', pos: 'WG', age: 24, nat: 'ENG', q: 76 },
      { name: 'Bryony Field', pos: 'HK', age: 26, nat: 'ENG', q: 82 },
      { name: 'Carmen Tremelling', pos: 'HK', age: 26, nat: 'ENG', q: 82 },
      { name: 'Chantelle Miell', pos: 'WG', age: 20, nat: 'ENG', q: 69 },
      { name: 'Charlotte Wright-Haley', pos: 'TP', age: 31, nat: 'ENG', q: 73 },
      { name: 'Chloe Flanagan', pos: 'LP', age: 28, nat: 'ENG', q: 82 },
      { name: 'Daisy Fitzgerald', pos: 'HK', age: 22, nat: 'ENG', q: 82 },
      { name: 'Donna Rose', pos: 'TP', age: 26, nat: 'WAL', q: 80 },
      { name: 'Ella Wyrwas', pos: 'SH', age: 27, nat: 'ENG', q: 82 },
      { name: 'Ellie Cunningham', pos: 'FH', age: 19, nat: 'ENG', q: 74 },
      { name: 'Emma Hardy', pos: 'CE', age: 19, nat: 'ENG', q: 73 },
      { name: 'Erin Delea', pos: 'HK', age: 21, nat: 'ENG', q: 81 },
      { name: 'Gabrielle Senft', pos: 'FL', age: 34, nat: 'CAN', q: 73 },
      { name: 'Georgia Evans', pos: 'LK', age: 29, nat: 'WAL', q: 76, intl: true },
      { name: 'Issy Winter', pos: 'LK', age: 21, nat: 'ENG', q: 77 },
      { name: 'Jemima Moss', pos: 'LK', age: 28, nat: 'ENG', q: 82 },
      { name: 'Jemma-Jo Linkins', pos: 'WG', age: 22, nat: 'ENG', q: 82 },
      { name: 'Jess Breach', pos: 'WG', age: 29, nat: 'ENG', q: 87, intl: true },
      { name: 'Jess Taylor', pos: 'CE', age: 23, nat: 'ENG', q: 81 },
      { name: 'Jodie Verghese', pos: 'LK', age: 36, nat: 'ENG', q: 71, intl: true },
      { name: 'Joia Bennett', pos: 'LP', age: 29, nat: 'ENG', q: 82 },
      { name: 'Julia Omokhuale', pos: 'FL', age: 23, nat: 'CAN', q: 82 },
      { name: 'Kaylee McHugh', pos: 'TP', age: 24, nat: 'ENG', q: 77 },
      { name: 'Kelsey Clifford', pos: 'TP', age: 25, nat: 'ENG', q: 82, intl: true },
      { name: 'Licia MacCutchan', pos: 'FL', age: 31, nat: 'ENG', q: 82 },
      { name: 'Liz Crake', pos: 'LP', age: 33, nat: 'ENG', q: 77 },
      { name: 'Lotte Sharp', pos: 'WG', age: 34, nat: 'ENG', q: 75 },
      { name: 'Louise McMillan', pos: 'LK', age: 29, nat: 'SCO', q: 82, intl: true },
      { name: 'Lucy Lawford-Wilby', pos: 'FL', age: 24, nat: 'ENG', q: 78 },
      { name: 'Macey Twine', pos: 'FH', age: 32, nat: 'ENG', q: 82 },
      { name: 'Maisy Herbert', pos: 'SH', age: 20, nat: 'ENG', q: 74 },
      { name: 'May Campbell', pos: 'HK', age: 30, nat: 'ENG', q: 79, intl: true },
      { name: 'May Goulding', pos: 'SH', age: 29, nat: 'ENG', q: 80 },
      { name: 'Morgan Freeman', pos: 'HK', age: 21, nat: 'ENG', q: 71 },
      { name: 'Olivia Apps', pos: 'SH', age: 28, nat: 'CAN', q: 82, intl: true },
      { name: 'Paige Farries', pos: 'WG', age: 25, nat: 'ENG', q: 80 },
      { name: 'Poppy Cleall', pos: 'LK', age: 34, nat: 'ENG', q: 84, intl: true },
      { name: 'Roshini Turner', pos: 'LK', age: 25, nat: 'ENG', q: 82 },
      { name: 'Sarah McKenna', pos: 'FB', age: 37, nat: 'ENG', q: 76, intl: true },
      { name: 'Sophie Bridger', pos: 'CE', age: 29, nat: 'ENG', q: 81 },
      { name: 'Sophie De Goede', pos: 'N8', age: 27, nat: 'CAN', q: 90, gk: true, intl: true },
      { name: 'Sydney Gregson', pos: 'CE', age: 25, nat: 'ENG', q: 82 },
      { name: 'Sydney Mead', pos: 'FL', age: 18, nat: 'ENG', q: 72 },
      { name: 'Tori Sellors', pos: 'SH', age: 28, nat: 'ENG', q: 82 },
      { name: 'Zoe Harrison', pos: 'FH', age: 27, nat: 'ENG', q: 86, gk: true, intl: true },
    ],
  },
  {
    id: W + 'bristol', name: 'Bristol RFC', short: 'Bristol',
    city: 'Bristol', country: 'ENG',
    stadium: 'Shaftsbury Park', capacity: 2000,
    colors: ['#0a2240', '#ffffff'],
    rep: 80, budget: 300000,
    // 45 players: 38 from the sheet, and 7 named on the club's own 2026/27
    // list (bristolbearsrugby.com, 18 Nov 2026) who were not on it. Their
    // positions are the club's; age and rating are the game's, as for everyone
    // else here. The 5 on the sheet but not on the club's list carry
    // released: true and open as free agents.
    players: [
      { name: 'Abbie Ward', pos: 'LK', age: 33, nat: 'ENG', q: 86, intl: true },
      { name: 'Aisha Jah', pos: 'LP', age: 33, nat: 'ENG', q: 69 },
      { name: 'Bethan Lewis', pos: 'FL', age: 27, nat: 'WAL', q: 74, intl: true },
      { name: 'Christiana Balogun', pos: 'FL', age: 24, nat: 'ENG', q: 70, intl: true },
      { name: 'Delaney Burns', pos: 'LK', age: 25, nat: 'ENG', q: 77 },
      { name: 'Demelza Short', pos: 'FL', age: 25, nat: 'ENG', q: 77, intl: true },
      { name: 'Ella Lovibond', pos: 'CE', age: 30, nat: 'ENG', q: 72 },
      { name: 'Ellen Scantlebury', pos: 'WG', age: 23, nat: 'ENG', q: 68 },
      { name: 'Ellie Kildunne', pos: 'FB', age: 27, nat: 'ENG', q: 91, gk: true, intl: true },
      { name: 'Evie Gallagher', pos: 'N8', age: 26, nat: 'SCO', q: 84, intl: true },
      { name: 'Gwennan Hopkins', pos: 'FL', age: 20, nat: 'ENG', q: 63, released: true },
      { name: 'Hannah Botterman', pos: 'LP', age: 27, nat: 'ENG', q: 86, intl: true },
      { name: 'Heidi Pashaei-Tarighoun', pos: 'FL', age: 32, nat: 'ENG', q: 71 },
      { name: 'Hollie Cunningham', pos: 'LK', age: 30, nat: 'SCO', q: 68, intl: true },
      { name: 'Holly Phillips', pos: 'TP', age: 28, nat: 'ENG', q: 82 },
      { name: 'Izzy Van Der Straaten', pos: 'LP', age: 18, nat: 'ENG', q: 60 },
      { name: 'Jenny Herring', pos: 'N8', age: 23, nat: 'ENG', q: 61 },
      { name: 'Jenny Hesketh', pos: 'FB', age: 21, nat: 'ENG', q: 65 },
      { name: 'Jess Sprague', pos: 'HK', age: 22, nat: 'ENG', q: 66 },
      { name: 'Josie Harris', pos: 'WG', age: 24, nat: 'ENG', q: 66, released: true },
      { name: 'Keira Bevan', pos: 'SH', age: 29, nat: 'WAL', q: 78, intl: true },
      { name: 'Lana Skeldon', pos: 'HK', age: 33, nat: 'SCO', q: 82, intl: true },
      { name: 'Lark Atkin-Davies', pos: 'HK', age: 31, nat: 'ENG', q: 82, intl: true },
      { name: 'Lia Green', pos: 'FH', age: 35, nat: 'ENG', q: 61 },
      { name: 'Lucy Burgess', pos: 'SH', age: 29, nat: 'ENG', q: 71 },
      { name: 'Millie David', pos: 'WG', age: 21, nat: 'ENG', q: 82, intl: true },
      { name: 'Millie Hyett', pos: 'CE', age: 26, nat: 'ENG', q: 77 },
      { name: 'Natalee Evans', pos: 'FH', age: 28, nat: 'ENG', q: 78, released: true },
      { name: 'Nicola Beet', pos: 'LK', age: 29, nat: 'ENG', q: 72 },
      { name: 'Orla Proctor', pos: 'FB', age: 21, nat: 'ENG', q: 62, released: true },
      { name: 'Phoebe Murray', pos: 'CE', age: 31, nat: 'ENG', q: 70 },
      { name: 'Pip Hendy', pos: 'CE', age: 19, nat: 'ENG', q: 60 },
      { name: 'Reneeqa Bonner', pos: 'WG', age: 32, nat: 'ENG', q: 64 },
      { name: 'Rosie Carr', pos: 'HK', age: 20, nat: 'ENG', q: 65, released: true },
      { name: 'Rownita Marston-Mulhearn', pos: 'N8', age: 26, nat: 'ENG', q: 81 },
      { name: 'Sarah Bern', pos: 'TP', age: 29, nat: 'ENG', q: 87, intl: true },
      { name: 'Simi Pam', pos: 'LP', age: 27, nat: 'ENG', q: 82 },
      { name: 'Zoe Evans', pos: 'WG', age: 26, nat: 'ENG', q: 80 },
      { name: 'Izzy Jaques', pos: 'LP', age: 24, nat: 'ENG', q: 68 },
      { name: 'Amy Dale', pos: 'HK', age: 25, nat: 'ENG', q: 70 },
      { name: 'Jorja Battishill', pos: 'LK', age: 23, nat: 'ENG', q: 68 },
      { name: 'Charlotte Heath', pos: 'SH', age: 22, nat: 'ENG', q: 66 },
      { name: 'Meryl Smith', pos: 'FH', age: 26, nat: 'SCO', q: 78, intl: true },
      { name: 'Kirsty Hillier', pos: 'WG', age: 24, nat: 'ENG', q: 68 },
      { name: 'Sophie Piper', pos: 'WG', age: 22, nat: 'ENG', q: 66 },
    ],
  },
  {
    id: W + 'quins', name: 'Quins Rugby', short: 'Quins',
    city: 'London', country: 'ENG',
    stadium: 'Little Twickenham', capacity: 5500,
    colors: ['#006747', '#b7228f'],
    rep: 79, budget: 295000,
    // 46 players: 44 from the sheet and 2 from 2026-27 sources (1.9.16); 13 carry a stated position and union
    players: [
      { name: 'Daisy Aspinall', pos: 'WG', age: 19, nat: 'ENG', q: 66 },
      { name: 'Emily Blackburn', pos: 'CE', age: 23, nat: 'ENG', q: 76 },
      { name: 'Sarah Bonar', pos: 'LK', age: 32, nat: 'SCO', q: 74, intl: true },
      { name: 'Lauren Brooks', pos: 'LK', age: 26, nat: 'ENG', q: 77 },
      { name: 'Aimee Bush', pos: 'WG', age: 32, nat: 'ENG', q: 61 },
      { name: 'Alex Callender', pos: 'FL', age: 26, nat: 'WAL', q: 82, intl: true },
      { name: 'Summer Charlesworth', pos: 'CE', age: 29, nat: 'ENG', q: 79 },
      { name: 'Ella Cromack', pos: 'FH', age: 25, nat: 'ENG', q: 77, gk: true },
      { name: 'Grace Crompton', pos: 'WG', age: 30, nat: 'ENG', q: 77 },
      { name: 'Rosie Galligan', pos: 'LK', age: 28, nat: 'ENG', q: 79 },
      { name: 'Zara Green', pos: 'HK', age: 21, nat: 'ENG', q: 70 },
      { name: 'Lizzie Hanlon', pos: 'TP', age: 25, nat: 'ENG', q: 76, intl: true },
      { name: 'Amy Henwood', pos: 'HK', age: 28, nat: 'ENG', q: 74 },
      { name: 'Grace Keel', pos: 'LK', age: 34, nat: 'ENG', q: 61 },
      { name: 'Amelia Kolev', pos: 'FL', age: 26, nat: 'ENG', q: 73, gk: true },
      { name: 'Manuqalo Komaitai', pos: 'N8', age: 24, nat: 'FIJ', q: 72, intl: true },
      { name: 'Danelle Lochner', pos: 'LK', age: 27, nat: 'RSA', q: 80, intl: true },
      { name: 'Sara Mannini', pos: 'FH', age: 21, nat: 'ITA', q: 72, intl: true },
      { name: 'Maja Meuller', pos: 'HK', age: 19, nat: 'ENG', q: 67 },
      { name: 'Abby Middlebrooke', pos: 'TP', age: 29, nat: 'ENG', q: 78 },
      { name: 'Joy Okechukwu', pos: 'N8', age: 22, nat: 'ENG', q: 62 },
      { name: 'Lucy Packer', pos: 'SH', age: 26, nat: 'ENG', q: 81, intl: true },
      { name: 'Marlie Packer', pos: 'FL', age: 37, nat: 'ENG', q: 88, intl: true },
      { name: 'Maddy Page', pos: 'LK', age: 27, nat: 'ENG', q: 82 },
      { name: 'Sarah Parry', pos: 'CE', age: 21, nat: 'ENG', q: 70, intl: true },
      { name: 'Millie Pearce', pos: 'SH', age: 18, nat: 'ENG', q: 61 },
      { name: 'Claudia Pena', pos: 'CE', age: 21, nat: 'ESP', q: 81, intl: true },
      { name: 'Rose Platt', pos: 'LP', age: 23, nat: 'ENG', q: 66 },
      { name: 'Connie Powell', pos: 'HK', age: 26, nat: 'ENG', q: 79, intl: true },
      { name: 'Kayleigh Powell', pos: 'FH', age: 28, nat: 'WAL', q: 82 },
      { name: 'Solana Shaw De Leon', pos: 'FB', age: 24, nat: 'ENG', q: 77 },
      { name: 'Katie Shillaker', pos: 'WG', age: 33, nat: 'ENG', q: 60 },
      { name: 'Tyla Shirley', pos: 'FL', age: 20, nat: 'ENG', q: 67 },
      { name: 'Hannah Sims', pos: 'LP', age: 26, nat: 'ENG', q: 76 },
      { name: 'Sara Svoboda', pos: 'FL', age: 31, nat: 'CAN', q: 72, intl: true },
      { name: 'Lauren Torley', pos: 'WG', age: 25, nat: 'ENG', q: 75 },
      { name: 'Sisilia Tuipulotu', pos: 'TP', age: 23, nat: 'WAL', q: 78, intl: true },
      { name: 'Silvia Turani', pos: 'TP', age: 31, nat: 'ITA', q: 76, intl: true },
      { name: 'JoJo Vosakiwaiwai', pos: 'WG', age: 31, nat: 'FIJ', q: 72, intl: true },
      { name: 'Aoife Wafer', pos: 'N8', age: 23, nat: 'IRE', q: 87, intl: true },
      { name: 'Louisa Ward', pos: 'LK', age: 22, nat: 'ENG', q: 71 },
      { name: 'Ruby Winstanley', pos: 'TP', age: 31, nat: 'ENG', q: 67 },
      { name: 'Nicole Wythe', pos: 'FL', age: 35, nat: 'ENG', q: 59 },
      { name: 'Eva Sterritt', pos: 'WG', age: 29, nat: 'ENG', q: 78 },
      // 21 Nov 2026. Mason: USA fly-half or centre, signed from Life
      // University (RugbyPass, 16 Nov 2026). Leonard is a full-back on the
      // club's 2026/27 list on thepwr.com. Ages and ratings (and Leonard's
      // union) are the game's.
      { name: 'Nina Mason', pos: 'FH', alt: ['CE'], age: 22, nat: 'USA', q: 73, intl: true },
      { name: 'Bee Leonard', pos: 'FB', age: 20, nat: 'ENG', q: 64 },
    ],
  },
  {
    id: W + 'trailfinders', name: 'Ealing RFC', short: 'Ealing',
    city: 'London', country: 'ENG',
    stadium: 'Ealing Sports Ground', capacity: 2500,
    colors: ['#0e5a3a', '#ffffff'],
    rep: 76, budget: 270000,
    // 38 players: 36 from the sheet and 2 from 2026-27 sources (1.9.16); 11 carry a stated position and union
    players: [
      { name: 'Abi Burton', pos: 'FL', age: 26, nat: 'ENG', q: 70, intl: true },
      { name: 'Alana Borland', pos: 'LK', age: 33, nat: 'ENG', q: 59 },
      { name: 'Alivia Leatherman', pos: 'LP', age: 24, nat: 'USA', q: 70, intl: true },
      { name: 'Amanda McQuade', pos: 'HK', age: 19, nat: 'ENG', q: 58 },
      { name: 'Annabel Meta', pos: 'LP', age: 21, nat: 'ENG', q: 81, intl: true },
      { name: 'Brooke Bradley', pos: 'SH', age: 24, nat: 'ENG', q: 74 },
      { name: 'Carys Cox', pos: 'CE', age: 30, nat: 'WAL', q: 73, intl: true },
      { name: 'Cassandra Tuffnail', pos: 'TP', age: 31, nat: 'CAN', q: 61 },
      { name: 'Claire Gallagher', pos: 'FB', age: 35, nat: 'CAN', q: 60 },
      { name: 'Cristina Blanco', pos: 'HK', age: 28, nat: 'ESP', q: 72, gk: true, intl: true },
      { name: 'Ella Amory', pos: 'SH', age: 27, nat: 'ENG', q: 80 },
      { name: 'Ellie Lennon', pos: 'CE', age: 28, nat: 'ENG', q: 73 },
      { name: 'Emma Uren', pos: 'WG', age: 32, nat: 'ENG', q: 59 },
      { name: 'Emma Wassell', pos: 'LK', age: 32, nat: 'SCO', q: 80, intl: true },
      { name: 'Flo Long', pos: 'LP', age: 23, nat: 'ENG', q: 65 },
      { name: 'Francesca McGhie', pos: 'WG', age: 27, nat: 'SCO', q: 80 },
      { name: 'Grace White', pos: 'WG', age: 31, nat: 'ENG', q: 65 },
      { name: 'Haidee Head', pos: 'N8', age: 25, nat: 'ENG', q: 74 },
      { name: 'Hayley Jones', pos: 'HK', age: 23, nat: 'ENG', q: 61 },
      { name: 'Helen Nelson', pos: 'FH', age: 26, nat: 'SCO', q: 78, gk: true, intl: true },
      { name: 'Jess Cooksey', pos: 'CE', age: 26, nat: 'ENG', q: 79 },
      { name: 'Julia Schell', pos: 'FB', age: 30, nat: 'CAN', q: 74, intl: true },
      { name: 'Lisa Thomson', pos: 'CE', age: 29, nat: 'SCO', q: 77, intl: true },
      { name: 'Maia Roos', pos: 'LK', age: 25, nat: 'NZL', q: 84, intl: true },
      { name: 'Maya Montiel', pos: 'LP', age: 24, nat: 'CAN', q: 71 },
      { name: 'Meg Jones', pos: 'CE', age: 30, nat: 'ENG', q: 78, intl: true },
      { name: 'Niamh Gallagher', pos: 'FB', age: 18, nat: 'IRE', q: 56 },
      { name: 'Niamh Swailes', pos: 'HK', age: 25, nat: 'ENG', q: 77 },
      { name: 'Rachel Malcolm', pos: 'FL', age: 35, nat: 'SCO', q: 83, intl: true },
      { name: 'Rosie Inman', pos: 'FB', age: 21, nat: 'ENG', q: 61 },
      { name: 'Sally Williams', pos: 'FL', age: 20, nat: 'ENG', q: 62 },
      { name: 'Sam Shiels', pos: 'FH', age: 21, nat: 'ENG', q: 64 },
      { name: 'Sophie Molton', pos: 'SH', age: 29, nat: 'ENG', q: 71 },
      { name: 'Tanya Kalounivale', pos: 'TP', age: 27, nat: 'FIJ', q: 74, intl: true },
      { name: 'Vicky Laflin', pos: 'FB', age: 29, nat: 'ENG', q: 72 },
      { name: 'Teya Ashworth', pos: 'LK', age: 22, nat: 'ENG', q: 61 },
      // 21 Nov 2026. Royer: from Saracens (RugbyPass's 2026-27 preview); her
      // row is the one that stood in the Sarries block. Pereira dos Santos is
      // a wing on the club's 2026/27 list on thepwr.com; her age, union and
      // rating are the game's.
      { name: 'Laetitia Royer', pos: 'LK', age: 35, nat: 'CAN', q: 85, intl: true },
      { name: 'Lilly Pereira dos Santos', pos: 'WG', age: 20, nat: 'ENG', q: 60 },
    ],
  },
  {
    id: W + 'exeter', name: 'Exeter RFC', short: 'Exeter',
    city: 'Exeter', country: 'ENG',
    stadium: 'Beachy Park', capacity: 3500,
    colors: ['#000000', '#ffffff'],
    rep: 74, budget: 255000,
    // 46 players: 44 from the sheet and 2 from 2026-27 sources (1.9.16); 10 carry a stated position and union
    players: [
      { name: 'Maisy Allen', pos: 'FL', age: 23, nat: 'ENG', q: 79 },
      { name: 'Sofia Bekir Fuente', pos: 'HK', age: 30, nat: 'ESP', q: 69, intl: true },
      { name: 'Naomi Brennan', pos: 'CE', age: 23, nat: 'ENG', q: 70 },
      { name: 'Taz Bricknell', pos: 'FL', age: 22, nat: 'ENG', q: 58 },
      { name: 'Katie Buchanan', pos: 'WG', age: 22, nat: 'SCO', q: 65, intl: true },
      { name: 'Gabby Cantorna', pos: 'CE', age: 27, nat: 'ENG', q: 76 },
      { name: 'Zoe Dare', pos: 'FL', age: 25, nat: 'ENG', q: 71 },
      { name: 'Maisie Davies', pos: 'LP', age: 25, nat: 'WAL', q: 73 },
      { name: 'Merryn Elworthy', pos: 'FL', age: 29, nat: 'ENG', q: 69 },
      { name: 'Maddie Feaunati', pos: 'FL', age: 24, nat: 'ENG', q: 78, intl: true },
      { name: 'Francesca Granzotto', pos: 'WG', age: 24, nat: 'ITA', q: 72, intl: true },
      { name: 'Ellie Wood', pos: 'LK', age: 32, nat: 'ENG', q: 64 },
      { name: 'Eleanor Hing', pos: 'WG', age: 28, nat: 'ENG', q: 70 },
      { name: 'Lizzie Lander', pos: 'LK', age: 24, nat: 'ENG', q: 71 },
      { name: 'Sophie Langford', pos: 'CE', age: 30, nat: 'ENG', q: 72 },
      { name: 'Nancy McGillivray', pos: 'CE', age: 19, nat: 'ENG', q: 54, gk: true },
      { name: 'Liv McGoverne', pos: 'FH', age: 26, nat: 'NZL', q: 76, gk: true, intl: true },
      { name: 'DaLeaka Menin', pos: 'TP', age: 31, nat: 'CAN', q: 85, intl: true },
      // also hand-added as 'Claudia MacDonald' until 18 Oct 2026: one woman,
      // who keeps the owner's database rating and her scrum-half cover
      { name: 'Claudia Moloney-MacDonald', pos: 'WG', alt: ['SH'], age: 30, nat: 'ENG', q: 85, intl: true },
      { name: 'Cliodhna Moloney-MacDonald', pos: 'HK', age: 33, nat: 'IRE', q: 76, intl: true },
      { name: 'Gabriella Nigrelli', pos: 'LP', age: 27, nat: 'ENG', q: 77 },
      { name: 'Lucy Nye', pos: 'SH', age: 27, nat: 'ENG', q: 82 },
      { name: 'Shya Pinnock', pos: 'LK', age: 29, nat: 'ENG', q: 68 },
      { name: 'Lilly Plowman', pos: 'LP', age: 25, nat: 'ENG', q: 74 },
      { name: 'Danielle Preece', pos: 'CE', age: 31, nat: 'ENG', q: 66 },
      { name: 'Kayleigh Priest', pos: 'HK', age: 23, nat: 'ENG', q: 70 },
      { name: 'Emily Robinson', pos: 'FL', age: 28, nat: 'ENG', q: 72 },
      { name: 'Flo Robinson', pos: 'SH', age: 25, nat: 'ENG', q: 70, intl: true },
      { name: 'Hope Rogers', pos: 'LP', age: 33, nat: 'USA', q: 87, intl: true },
      // a Black Ferns World Cup-winning tighthead, born 15 Jul 2000
      { name: 'Amy Rule', pos: 'TP', age: 26, nat: 'NZL', q: 80, intl: true },
      { name: 'Tilly Ryall', pos: 'SH', age: 33, nat: 'ENG', q: 60 },
      { name: 'Hannah Sams', pos: 'TP', age: 18, nat: 'ENG', q: 54 },
      { name: 'Eilidh Sinclair', pos: 'WG', age: 19, nat: 'ENG', q: 57 },
      { name: 'Alessia Skeates', pos: 'LP', age: 21, nat: 'ENG', q: 60 },
      { name: 'Kate Smith', pos: 'LK', age: 20, nat: 'ENG', q: 60 },
      { name: 'Demi Swann', pos: 'LP', age: 26, nat: 'SCO', q: 76, intl: true },
      { name: 'Alex Tessier', pos: 'CE', age: 33, nat: 'CAN', q: 87, intl: true },
      { name: 'Linde Van Der Velden', pos: 'LK', age: 35, nat: 'ENG', q: 56 },
      { name: 'Dorothy Wall', pos: 'FL', age: 26, nat: 'IRE', q: 79, intl: true },
      { name: 'Lola Whitley', pos: 'LK', age: 34, nat: 'ENG', q: 56 },
      { name: 'Sammy Wong', pos: 'SH', age: 28, nat: 'ENG', q: 77 },
      { name: 'Anna Woodman', pos: 'FL', age: 24, nat: 'ENG', q: 70 },
      { name: 'Carys Phillips', pos: 'HK', age: 34, nat: 'WAL', q: 72, intl: true },
      { name: 'Honey Kerslake', pos: 'FL', age: 31, nat: 'ENG', q: 66 },
      // 21 Nov 2026. Wills: from Saracens (RugbyPass; on the club's thepwr.com
      // list); her row is the one that stood in the Sarries block. Lambourn: a
      // tighthead on a 2026/27 transition contract (exeterchiefs.co.uk, 17 Aug
      // 2026); her age, union and rating are the game's.
      { name: 'Deborah Wills', pos: 'WG', age: 32, nat: 'ENG', q: 71 },
      { name: 'Amelia Lambourn', pos: 'TP', age: 19, nat: 'ENG', q: 55 },
    ],
  },
  {
    id: W + 'loughborough', name: 'Loughborough RFC', short: 'Loughboro',
    city: 'Loughborough', country: 'ENG',
    stadium: 'Loughborough Park', capacity: 3000,
    colors: ['#3b1d6e', '#c9a227'],
    rep: 71, budget: 230000,
    // 46 players: 36 from the sheet and 10 from the club's 2026-27 list (1.9.16); 8 carry a stated position and union
    players: [
      { name: 'Kaya Acton', pos: 'LK', age: 26, nat: 'ENG', q: 80 },
      { name: 'Ashton Adcock', pos: 'SH', age: 32, nat: 'ENG', q: 51 },
      { name: 'Tiwaah Adjei-Ansere', pos: 'LP', age: 32, nat: 'ENG', q: 51 },
      { name: 'Tamsin Baynes', pos: 'LK', age: 19, nat: 'ENG', q: 56 },
      { name: 'Amy Layzell', pos: 'FB', age: 24, nat: 'ENG', q: 71 },
      { name: 'Fancy Bermudez', pos: 'WG', age: 33, nat: 'CAN', q: 57 },
      { name: 'Abbie Brown', pos: 'FB', age: 29, nat: 'ENG', q: 74 },
      { name: 'Pamphinette Buisa', pos: 'WG', age: 30, nat: 'CAN', q: 75, intl: true },
      { name: 'Lucy Calladine', pos: 'HK', age: 20, nat: 'ENG', q: 52 },
      { name: 'Grace Clifford', pos: 'TP', age: 23, nat: 'ENG', q: 56 },
      { name: 'Chloe Daniels', pos: 'FL', age: 26, nat: 'ENG', q: 74 },
      { name: 'Megan Davey', pos: 'SH', age: 24, nat: 'WAL', q: 69 },
      { name: 'Keevy Fitzpatrick', pos: 'LK', age: 27, nat: 'ENG', q: 74 },
      { name: 'Daisy Hibbert-Jones', pos: 'FL', age: 24, nat: 'ENG', q: 78, intl: true },
      { name: 'Lilli Ives Campion', pos: 'LK', age: 23, nat: 'ENG', q: 70, intl: true },
      { name: 'Sadia Kabeya', pos: 'FL', age: 24, nat: 'ENG', q: 87, intl: true },
      { name: 'Aoibhe Kelly', pos: 'SH', age: 28, nat: 'IRE', q: 70 },
      { name: 'Alev Kelter', pos: 'CE', age: 35, nat: 'USA', q: 83, intl: true },
      { name: 'Churchy Knight', pos: 'FH', age: 23, nat: 'ENG', q: 61 },
      // the sheet's "Ldowu" is Kiki Idowu, a hooker on the club's thepwr.com list and in Canada's 2026 squad
      { name: 'Kiki Idowu', pos: 'HK', age: 25, nat: 'CAN', q: 66 },
      { name: 'Molly Luthayi', pos: 'LP', age: 30, nat: 'ENG', q: 63 },
      { name: 'Haineala Lutui', pos: 'N8', age: 20, nat: 'ENG', q: 70, intl: true },
      { name: 'Bulou Mataitoga', pos: 'FB', age: 32, nat: 'USA', q: 72, intl: true },
      { name: 'Alicia Maude', pos: 'TP', age: 35, nat: 'ENG', q: 53 },
      { name: 'Carmela Morrall', pos: 'CE', age: 22, nat: 'ENG', q: 57 },
      { name: 'Polly Peterson', pos: 'HK', age: 31, nat: 'ENG', q: 67 },
      { name: 'Brooke Rempel', pos: 'LP', age: 20, nat: 'CAN', q: 58 },
      { name: 'Ellie Roberts', pos: 'FL', age: 28, nat: 'ENG', q: 67 },
      { name: 'Helena Rowland', pos: 'FH', age: 27, nat: 'ENG', q: 82, gk: true, intl: true },
      { name: 'Mae Sagapolu', pos: 'LP', age: 26, nat: 'USA', q: 73, intl: true },
      { name: 'Rachel Smith', pos: 'LK', age: 21, nat: 'CAN', q: 53 },
      { name: 'Flo Symonds', pos: 'CE', age: 30, nat: 'CAN', q: 66 },
      { name: 'Kathryn Treder', pos: 'HK', age: 30, nat: 'USA', q: 70, intl: true },
      { name: 'Ellie May Tromans', pos: 'TP', age: 18, nat: 'ENG', q: 54 },
      { name: 'Catherine Wells', pos: 'LK', age: 25, nat: 'ENG', q: 74 },
      { name: 'Amelia Williams', pos: 'FL', age: 29, nat: 'ENG', q: 72 },
      // 21 Nov 2026: ten of the thirteen on the club's 2026/27 list on
      // thepwr.com who were not on the sheet (the club moved twelve players
      // up to its senior squad). Names and positions are the list's; ages,
      // unions and ratings are the game's. Evelyn Clarke is in the Gloucester
      // block now. The other three are in docs/research/intl-squads-2026.md.
      { name: 'Freya MacColl', pos: 'WG', age: 19, nat: 'ENG', q: 55 },
      { name: 'Alice Bennett', pos: 'WG', age: 20, nat: 'ENG', q: 56 },
      { name: 'Izzy Clist', pos: 'CE', age: 19, nat: 'ENG', q: 54 },
      { name: 'Imogen Mockford', pos: 'CE', age: 20, nat: 'ENG', q: 56 },
      { name: 'Ella Barnes', pos: 'FH', age: 19, nat: 'ENG', q: 55 },
      { name: 'Alice Redfern', pos: 'FH', age: 20, nat: 'ENG', q: 54 },
      { name: 'Sarah Shrestha', pos: 'FL', age: 20, nat: 'ENG', q: 56 },
      { name: 'Emily Peters', pos: 'FL', age: 19, nat: 'ENG', q: 54 },
      { name: 'Sasha Roberts', pos: 'LK', age: 20, nat: 'ENG', q: 55 },
      { name: 'Harli Stanton', pos: 'HK', age: 19, nat: 'ENG', q: 53 },
    ],
  },
  {
    id: W + 'leicester', name: 'Leicester RFC', short: 'Leicester',
    city: 'Leicester', country: 'ENG',
    stadium: 'Welford Street', capacity: 4000,
    colors: ['#00563f', '#c8102e'],
    rep: 67, budget: 200000,
    // 46 players: 45 from the sheet and 1 from a 2026-27 source (1.9.16); 6 carry a stated position and union
    players: [
      // released: true on five rows: the club let Andrews, Greensmith, Poole,
      // Reeves and Russell go with immediate effect (RugbyPass, 27 Oct 2026)
      { name: 'Phoebe Andrews', pos: 'HK', age: 28, nat: 'ENG', q: 57, released: true },
      { name: 'Amelie Anstead', pos: 'WG', age: 19, nat: 'ENG', q: 51 },
      { name: 'Alana Bainbridge', pos: 'HK', age: 29, nat: 'ENG', q: 56 },
      { name: 'Cara Brincat', pos: 'FL', age: 35, nat: 'ENG', q: 50 },
      { name: 'Ali Coleman', pos: 'WG', age: 32, nat: 'ENG', q: 57 },
      { name: 'Beth Cregan', pos: 'TP', age: 22, nat: 'ENG', q: 56 },
      { name: 'Grace Deane', pos: 'WG', age: 23, nat: 'ENG', q: 55 },
      { name: 'Halley Derera', pos: 'TP', age: 25, nat: 'ENG', q: 55, gk: true },
      { name: 'Clodagh Dunne', pos: 'LK', age: 20, nat: 'ENG', q: 50 },
      { name: 'Hermione Farmer', pos: 'LK', age: 32, nat: 'ENG', q: 56 },
      { name: 'Tess Feury', pos: 'FB', age: 30, nat: 'USA', q: 75, intl: true },
      // a Wales international back-five forward (wru.wales)
      { name: 'Abbie Fleming', pos: 'FL', alt: ['LK'], age: 31, nat: 'WAL', q: 70, intl: true },
      { name: 'Grace Freeman', pos: 'FL', age: 27, nat: 'ENG', q: 66 },
      { name: 'Tiana Gordon', pos: 'N8', age: 30, nat: 'ENG', q: 61 },
      { name: 'Freya Greensmith', pos: 'FL', age: 25, nat: 'ENG', q: 62, released: true },
      { name: 'Micke Gunter', pos: 'HK', age: 21, nat: 'RSA', q: 55, intl: true },
      { name: 'Caitlyn Halse', pos: 'FB', age: 20, nat: 'AUS', q: 76, intl: true },
      { name: 'Karolina Kacirkova', pos: 'WG', age: 24, nat: 'ENG', q: 56 },
      { name: 'Wako Kitano', pos: 'TP', age: 27, nat: 'JPN', q: 72, intl: true },
      { name: 'Eneka Labeyrie', pos: 'LP', age: 30, nat: 'ENG', q: 62 },
      { name: 'Coco Lindelauf', pos: 'CE', age: 27, nat: 'FRA', q: 71 },
      { name: 'Georgie Lingham', pos: 'LK', age: 25, nat: 'ENG', q: 53 },
      { name: 'Jemima McCalman', pos: 'FH', age: 29, nat: 'ENG', q: 63 },
      { name: 'Isobel McGuire-Evans', pos: 'FH', age: 23, nat: 'ENG', q: 56 },
      { name: 'Zara Pickwick', pos: 'SH', age: 30, nat: 'ENG', q: 52 },
      { name: 'Lauren Poole', pos: 'LP', age: 18, nat: 'ENG', q: 48, released: true },
      { name: 'Abileigh Priestnall', pos: 'FL', age: 27, nat: 'ENG', q: 69 },
      { name: 'Summer Reeves', pos: 'LK', age: 23, nat: 'ENG', q: 60, released: true },
      { name: 'Morgan Richardson', pos: 'FL', age: 22, nat: 'ENG', q: 55 },
      { name: 'Jordan Russell', pos: 'FL', age: 21, nat: 'ENG', q: 51, released: true },
      { name: 'Rowann Sinclair', pos: 'WG', age: 20, nat: 'ENG', q: 53 },
      { name: 'Eve Slater', pos: 'HK', age: 26, nat: 'ENG', q: 63 },
      { name: 'Ellie Smith', pos: 'TP', age: 18, nat: 'ENG', q: 49 },
      // an England centre, born 16 Jun 1998, from Quins
      { name: 'Lagi Tuima', pos: 'CE', age: 28, nat: 'ENG', q: 74, intl: true },
      { name: 'Tabua Tuinakauvadra', pos: 'FL', age: 24, nat: 'AUS', q: 74, intl: true },
      { name: 'Kat Turner', pos: 'FL', age: 34, nat: 'ENG', q: 51 },
      { name: 'Nadine Vincent', pos: 'LP', age: 26, nat: 'ENG', q: 62 },
      { name: 'Alicia Watkins', pos: 'LP', age: 28, nat: 'ENG', q: 56 },
      { name: 'Lucy Weaver', pos: 'SH', age: 21, nat: 'ENG', q: 50 },
      { name: 'Leah Brough', pos: 'LK', age: 26, nat: 'ENG', q: 69 },
      { name: 'Lucy Finch', pos: 'LK', age: 26, nat: 'ENG', q: 62 },
      { name: 'Rachel Ehrecke', pos: 'FL', age: 31, nat: 'USA', q: 59, gk: true },
      { name: 'Ashley Fernandez', pos: 'LK', age: 24, nat: 'AUS', q: 73, intl: true },
      { name: 'Charlotte Seale', pos: 'LK', age: 24, nat: 'ENG', q: 61 },
      { name: 'Louisa Maynard', pos: 'CE', age: 28, nat: 'ENG', q: 56 },
      // 21 Nov 2026: a USA-qualified prop signed from the New York Exiles
      // (RugbyPass, 27 Oct 2026). Which side of the scrum, her age and her
      // rating are the game's.
      { name: 'Caoimhe O\'Sullivan Roche', pos: 'LP', age: 25, nat: 'USA', q: 60 },
    ],
  },
  {
    id: W + 'sale', name: 'Sale RFC', short: 'Sale',
    city: 'Sale', country: 'ENG',
    stadium: 'Heywood Road', capacity: 2500,
    colors: ['#001a4d', '#ff6a13'],
    rep: 63, budget: 180000,
    // 46 players from the sheet; 13 carry a stated position and union
    players: [
      { name: 'Holly Aitchison', pos: 'FH', age: 29, nat: 'ENG', q: 84, intl: true },
      { name: 'Iona Antwis', pos: 'LK', age: 25, nat: 'ENG', q: 62 },
      { name: 'Freya Aucken', pos: 'FB', age: 26, nat: 'ENG', q: 66 },
      { name: 'Leah Bartlett', pos: 'LP', age: 28, nat: 'SCO', q: 73, intl: true },
      { name: 'Sarah Beckett', pos: 'FL', age: 27, nat: 'ENG', q: 80, intl: true },
      { name: 'Willow Bell', pos: 'SH', age: 29, nat: 'ENG', q: 63 },
      { name: 'Sophie Benavent', pos: 'TP', age: 36, nat: 'ENG', q: 44, gk: true },
      { name: 'Sophie Blakemore', pos: 'LK', age: 21, nat: 'ENG', q: 55 },
      { name: 'Polly Bowman', pos: 'TP', age: 20, nat: 'ENG', q: 48 },
      { name: 'Alicia Calton', pos: 'FL', age: 22, nat: 'ENG', q: 59 },
      { name: 'Charlotte Fray', pos: 'LK', age: 31, nat: 'ENG', q: 50 },
      { name: 'Shona Campbell', pos: 'WG', age: 27, nat: 'SCO', q: 70 },
      { name: 'Alba Capell', pos: 'FL', age: 32, nat: 'ENG', q: 56, gk: true },
      { name: 'Carmen Castellucci', pos: 'FL', age: 30, nat: 'ENG', q: 61 },
      { name: 'Katie Childs', pos: 'FL', age: 24, nat: 'ENG', q: 53 },
      { name: 'Amy Cokayne', pos: 'HK', age: 30, nat: 'ENG', q: 84, intl: true },
      { name: 'Eva Donaldson', pos: 'LK', age: 19, nat: 'SCO', q: 49, intl: true },
      { name: 'Lizzie Duffy', pos: 'FH', age: 34, nat: 'ENG', q: 48 },
      { name: 'Scarlett Fielding', pos: 'N8', age: 24, nat: 'ENG', q: 51 },
      { name: 'Izzy Green', pos: 'SH', age: 22, nat: 'ENG', q: 57 },
      { name: 'Detysha Harper', pos: 'LP', age: 30, nat: 'ENG', q: 54 },
      { name: 'Tatyana Heard', pos: 'CE', age: 31, nat: 'ENG', q: 78, intl: true },
      { name: 'Brittany Hogan', pos: 'N8', age: 28, nat: 'IRE', q: 76, intl: true },
      { name: 'Katana Howard', pos: 'CE', age: 33, nat: 'USA', q: 74, intl: true },
      { name: 'Amelia Hyndman', pos: 'HK', age: 29, nat: 'ENG', q: 59 },
      { name: 'Katie Moore', pos: 'FL', age: 18, nat: 'ENG', q: 43 },
      { name: 'Vicky A Irwin', pos: 'LP', age: 20, nat: 'ENG', q: 46 },
      { name: 'Nick James', pos: 'LP', age: 26, nat: 'ENG', q: 62 },
      { name: 'Erica Jarrell-Searcy', pos: 'LK', age: 27, nat: 'USA', q: 72, intl: true },
      { name: 'Sharifa Kasolo', pos: 'FL', age: 28, nat: 'ENG', q: 64 },
      { name: 'Courtney Keight', pos: 'CE', age: 28, nat: 'WAL', q: 64 },
      { name: 'Rhona Lloyd', pos: 'WG', age: 30, nat: 'SCO', q: 76, intl: true },
      { name: 'Olivia Ortiz', pos: 'SH', age: 25, nat: 'ENG', q: 62 },
      { name: 'Laura Perrin', pos: 'CE', age: 33, nat: 'ENG', q: 47 },
      { name: 'Georgie Perris-Redding', pos: 'FL', age: 29, nat: 'USA', q: 80, intl: true },
      { name: 'Gwenllian Pyrs', pos: 'LP', age: 29, nat: 'WAL', q: 73, intl: true },
      { name: 'Amy Relf', pos: 'SH', age: 27, nat: 'ENG', q: 64 },
      { name: 'Beatrice Rigoni', pos: 'CE', age: 31, nat: 'ITA', q: 78, intl: true },
      { name: 'Evie Roach', pos: 'FL', age: 23, nat: 'ENG', q: 59 },
      { name: 'Annie Roue', pos: 'HK', age: 28, nat: 'ENG', q: 59 },
      // Zoe Stratford nee Aldcroft: England captain and World Rugby Player of
      // the Year, a lock and back-rower born in 1996
      { name: 'Zoe Stratford', pos: 'FL', alt: ['LK'], age: 30, nat: 'ENG', q: 92, intl: true },
      { name: 'Morwenna Talling', pos: 'LK', age: 24, nat: 'ENG', q: 79, intl: true },
      { name: 'Holly Thorpe', pos: 'WG', age: 32, nat: 'ENG', q: 52 },
      { name: 'Kendall Waudby', pos: 'FL', age: 23, nat: 'ENG', q: 50 },
      { name: 'Eva Wood', pos: 'WG', age: 26, nat: 'ENG', q: 62 },
      { name: 'Kelsey Jones', pos: 'HK', age: 29, nat: 'WAL', q: 73, intl: true },
    ],
  },
]
