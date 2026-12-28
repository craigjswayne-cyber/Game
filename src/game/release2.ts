/**
 * ---- WHAT 2.0.0 SWITCHES ON (Craig, 14 Dec 2026) ----
 *
 * "Step by step so nothing ruins the game." 2.0.0 is 1.9.22 plus a few parts of
 * the 2.0 work, and each part has one switch here. Set one to false and the
 * game is 1.9.22 again in that respect, with no other change to the code:
 *
 *   match3d        the 3D match in the club's own ground (Live3D, the match
 *                  settings choice, the Test walk-out on the ground, upright
 *                  only on phones, count-ups and haptics on the match screens,
 *                  2.0's goal-kick and change-of-ends highlight clips).
 *                  Off: 1.9.22's match screen, exactly.
 *   commentary1921 inside match3d: 1.9.21's commentary (the classic screen's
 *                  feed: the stacked lines, the kit colours, the key-moment
 *                  stripes, the try flash, the glide) laid over the 3D view
 *                  in place of the ground's own one-line band (Craig, 15 Dec:
 *                  "I love the commentary style in 1.9.21 so overlay that over
 *                  the 2.0.0 dev style"). Off: the ground's own band. Nothing
 *                  without match3d. Changes no result.
 *   matchRules     2.0's conditions engine: the day through the match (rain,
 *                  wind with the ends, light, dew, mud, frost, fog), the wind
 *                  reader at the tee, kicks off the upright, the weather at
 *                  the gate, grass sides away on plastic, pitch inspections
 *                  and rearranged games, whose front row ran out. Off: every
 *                  result is main's to the bit (scripts/release2probe.ts).
 *   weatherTune    inside matchRules: the step 3 tuning of 2.0's weather
 *                  (see match/wxtune.ts for each change and why). Off: 2.0's
 *                  conditions engine exactly as recorded on 15 Dec. Nothing
 *                  without matchRules.
 *   grounds3d      the club's 3D grounds on Infrastructure. Off: the campus map.
 *   groundStyle    the ground's style chooser on Infrastructure (estatestyle.ts),
 *                  free for every player (Craig, 15 Dec 2026): As built, brick,
 *                  timber or concrete, kept on the club in the save. Looks only.
 *                  Off: every ground drawn as built (the save keeps a choice).
 *   facilityRules  2.0's facility detail on Infrastructure: what the ground is,
 *                  the next rung of each building and the builders' weeks.
 *                  (The levels, costs, build times and effects themselves are
 *                  1.9.21's in both: 2.0 did not change them.)
 *   fixSaveWarn    M3: a named warning before a save goes over another career
 *   fixStartCond   M8: a new career's squad starts back from the summer
 *   fixPhilClash   M2: a plan against the philosophy confuses the side
 *   fixFloat       M12: the board minds the red, not the float
 *   fixFreeAgent   M13: free agents show £0 wherever a value is listed
 *   fixAcademyStep C1: Academy only drops "Sign a player" from pre-season
 *   subsQueued     the bench opens at once in play and the change waits for the
 *                  next scrum, penalty or lineout (owner, 2.0.3). Over
 *                  subsAtStoppage; off, that rule stands as it was.
 *   subsAtStoppage replacements asked for while the ball is in play wait for the
 *                  next stoppage (Craig, 15 Dec 22:35), on both match screens:
 *                  the button says so, and the bench opens at the stop.
 *                  Off: 1.9.21's, the sheet at once (after the lines played).
 *   portraitLock   the whole game upright on phones (Craig, 15 Dec 22:35): the
 *                  notice on every screen in landscape and the screen locked
 *                  upright where allowed. Off: only the match screens ask.
 *   brand          the new logo and the coach's office title art. Off: 1.9.22's
 *                  badge and words and its title art.
 *   tablesV2       the tables page like FM's (Craig, 16 Dec): one competition
 *                  dropdown, the table with each side's move since last round
 *                  and the zone bars, and the competition's leaders under it
 *                  (screens/TablesV2.tsx). Reads the save, writes nothing.
 *                  Off: 1.9.22's Competitions page, its tab row and tables.
 *   eliteAccess    the Elite 14 access match (Craig, 16 Dec): 13th hosts the
 *                  losing Elite 2 finalist the week after that final, the
 *                  winner in the Elite 14 next season (season.ts, rollover).
 *                  Off: 13th is safe, as in 1.9.22. A save keeps a match already
 *                  drawn either way.
 *   defHighlights  the defence's moments as highlights (Craig, 16 Dec, from a
 *                  fan's note: "stopping break throughs or tackles that are try
 *                  saving in the corner and knock ons"): try-saving tackles, a
 *                  turnover won in the own 22, an interception that stops an
 *                  attack, held up, and a knock-on that ends an attack in the
 *                  22 (Extended only), read off the engine's own lines
 *                  (game/defmoments.ts), on the pitch, in the highlights ticker
 *                  and with a line of their own; and the one-time tip at the
 *                  first match about Key, Extended and Full commentary.
 *                  Presentation only: no result changes. Off: 1.9.22's
 *                  highlights and no tip.
 *   commText       the QA audit's commentary words (16 Dec): the weather lines
 *                  follow what was last said about the rain (N2), lines heard
 *                  in the last watched matches are passed over and the swaps
 *                  after a draw run down a list (N3), and the open-play calls
 *                  agree with their verbs (N4). Words only: the commentary's
 *                  dice draw as before and no result moves
 *                  (scripts/textblindgolden.ts), but the seeded matches hash
 *                  their English, so it is off with the screens' switches in
 *                  release2probe. Off: 1.9.22's commentary words.
 *
 *  THE QA AUDIT'S SIMULATION FIXES (16 Dec, "Lets make all fixes from the
 *  audit"). Each changes results, so each has its own switch, on in step3 and
 *  full, off elsewhere; off is the game before the fix exactly. Measured
 *  against the same seeds with the switch off (docs/release-2.0.0.md):
 *   premPlayoff    M2b: the Premier play-off's day, as the access match's
 *                  (match/begin.ts playoffDay): the Championship side wins
 *                  about a third, not one in fifteen.
 *   boardReview    M1: a season-end review (Craig, 16 Dec: "very unhappy
 *                  board"): relegated with confidence under 25 ends the job.
 *   philClashFair  M3/E2: a philosophy clash costs half as much, counts
 *                  matches played with it (not weeks), fades when unused and
 *                  resets at the rollover or after a big turnover of the XV.
 *   pacificMoney   M4: Pacific clubs' central funding, and no club releases a
 *                  top man mid-season except in real crisis, nor an injured one.
 *   aiMarket       M5: AI clubs buy to need between themselves, loan young men
 *                  down, and reputations move with results.
 *   eliteFreeAgents M6: AI clubs sign good free agents quickly; fewer stars
 *                  released for the cap or debt.
 *   moraleDrift    M7: morale drifts back toward neutral in weeks without a
 *                  match, a pre-season reset, and a floor.
 *   midweekRearrange S1: a postponed game goes to the nearest legal midweek.
 *   longKicks      S3: penalty kicks from 45 m and beyond succeed less.
 *                  Off in step3 and full from 17 Dec (the siege made kicking
 *                  at goal read as worth no more than tapping, decisionprobe
 *                  -0.02) and ON again from 18 Dec: that reading was the
 *                  probe's captain going for the corner late, which a points
 *                  measure cannot value. Posts against tapping every one,
 *                  12 dice a fixture: +0.56 points a match off, +0.45 on;
 *                  by distance out, posts beat the tap by 0.6 to 0.8 points a
 *                  call beyond 25 m and match it inside (decisionprobe BANDS).
 *   redWarning     O2: the board's red warning sees across the season's end.
 *   freeAgentPool  M6, Craig 16 Dec: "more free agents of lower quality just
 *                  to make it harder to find the good players": journeymen,
 *                  released academy men and veterans in the pool (fapool.ts),
 *                  refreshed through the season, retiring when long unsigned.
 *   goalSiege      the goal-line siege (Craig, 16 Dec: "teams are camped on
 *                  their line - can they hold off wave after wave of
 *                  attacks"): an attack on the line plays out phase by phase
 *                  (pick-and-go, carries, the odd pass wide) and ends in a
 *                  try, held up, a knock-on, bundled into touch, a turnover,
 *                  a jackal penalty or a penalty to the attack, the odds read
 *                  off the two sides (match/siege.ts). It shares out the try
 *                  chance the engine already had near the line, so the
 *                  season's scoring stays where it was. Moves results.
 *                  Highlights: Key for a held-up try or a try-saving stop
 *                  after four or more phases, Extended otherwise. Off: every
 *                  result is v2.0-lite's (step3) to the bit.
 *   pressFacts     the QA audit's MAJ-1 press fix (16 Dec): the cards question
 *                  is about the club's latest competitive match (this week or
 *                  last), names a man only for his own two or more cards, is
 *                  asked once per match, and a question about one match keeps
 *                  one outlet (media.ts). A different question asked means a
 *                  different answer's morale and board effect, so a long
 *                  career moves (the room's dice are thrown as before). And
 *                  (fan report, 2.0.0) a question names only a man still at
 *                  the club (not sold, released, loaned out, or, for cards,
 *                  transfer-listed); one about a man who left while it sat on
 *                  the desk is withdrawn. Off: 1.9.22's press room exactly.
 *
 *  THE 2.0.0 BALANCE PASS (Craig, 17 Dec, the list after the overnight test).
 *  Each moves results, so each has its own switch, on in step3 and full:
 *   talkReact      team talks (Craig, 17 Dec: "i hit calm the nerves and
 *                  nothing changes. There should be a reaction to each team
 *                  talk. Positive and negative. They probably shouldn't be
 *                  nervous for a friendly"): Calm settles a nervous man
 *                  properly (it left half of them unmoved), a friendly
 *                  leaves nobody nervous and a silence before one is not
 *                  counted as neglect, and the room's reaction is shown the
 *                  moment the talk is chosen, before the tunnel. Off: 1.9.22's
 *                  talk, and the screen goes straight out as before.
 *   climateTable   the weather by place and time of year (Craig, 17 Dec:
 *                  "its not snowing in south Africa in the height of
 *                  summer"): a climate table per region and calendar month
 *                  (climate.ts) for southern Africa, New Zealand, Australia,
 *                  the Pacific, Japan and the United States, so the rainy
 *                  season, frost, snow, hot days and the 3D ground's season
 *                  follow the place and the real date. Britain, Ireland,
 *                  France and Italy keep the calibrated curve. Off: one curve
 *                  for the world, as 1.9.22.
 *   counterCost    the weekly counter-pick (overnight test: "picking the
 *                  counter style each week won Bath 4 to 6 titles... switching
 *                  style costs nothing" and opponents "only read habits"): a
 *                  plan new this week is a little rough in its first match
 *                  (none if the dials stay put), and a sharp dugout (analyst
 *                  or reactive) facing a manager who has counter-picked in two
 *                  of his last five matches expects the counter and sets up
 *                  against it (oppcoach.ts counterRead). Off: 1.9.22's.
 *   boardRaise     the board's target rises with success (overnight test:
 *                  "Bath, while winning titles, was asked for 1st, then 2nd,
 *                  then 6th to 7th"): after a top-four finish in the same
 *                  league with the same club the board asks for no less than
 *                  one place below it, and after two titles running for the
 *                  title (chairman.ts demandedFinish). Off: the squad's rank
 *                  alone, as 1.9.22.
 *   trainBalance   the training load (overnight test: "Light training load
 *                  wins everywhere... Hard load has no upside"): a trained
 *                  point is paid for by another (ageing.ts trainPoint), so the
 *                  load moved no ability and Light's extra recovery was free.
 *                  Now the week's intensity is in the next match: a light
 *                  week leaves the side a touch less sharp, a hard one a touch
 *                  sharper (retrain.ts LOAD_EDGE), and the Training screen
 *                  says so, and that Balanced keeps every attribute's shape.
 *                  Off: 1.9.22's.
 *   fringePrices   the money tap (overnight test: "AI clubs pay £2m to £4m
 *                  for 60-rated 22-year-olds. Newcastle went from £1.3m to
 *                  £24.9m without signing anyone"): a club bidding for one of
 *                  the manager's men pays what he is worth to it. A man who
 *                  would not make its matchday 23 draws a squad-filler bid
 *                  (half his value), a real prospect for it (his potential in
 *                  its first fifteen) four fifths (ai.ts needFactor). Off:
 *                  1.9.22's.
 *   playoffHome    the promotion play-off at the Championship winner's
 *                  ground (Craig, 18 Dec, after measuring 30 to 32% for the
 *                  Championship side with the Premier club at home: "Yes" to
 *                  the venue move). The day's tired legs and nerves stay with
 *                  the Premier club and the momentum with the challenger,
 *                  whoever is at home. Off: the Premier club hosts, as 1.9.22.
 *   possCurve      the possession figure in rugby's bounds (overnight test:
 *                  "12 of 40 women's games had a side under 25% of the
 *                  ball"): the share shown is eased toward real bounds
 *                  (match/stats.ts possShare). Words and figures only: no
 *                  result reads it. Off: the raw share, as 1.9.22.
 *   storyGaps      the small stories the overnight test found missing: the
 *                  play-off told the day it is played (season.ts), not only
 *                  weeks later at the rollover. Words only, but a story
 *                  takes an id, which later draws can read, so it is
 *                  switched. Off: 1.9.22's news.
 *   aiLoans        AI clubs lend young men to each other (ailoans.ts, owner
 *                  18 Dec): 23 or under, never one of the lender's best 23,
 *                  to a smaller club in the same tier or the one below that
 *                  would play him, the same league only rarely. Home at the
 *                  rollover. Off: no loans between AI clubs, as 1.9.22.
 *   chatsBite      office chats land well or badly, on odds set by the man's
 *                  character and form, and move his form and morale by
 *                  enough to see (chats.ts biteChat). Off: the fixed
 *                  outcomes, as 1.9.22.
 *   openTries      tries from anywhere: a breakaway from deep (a race, the
 *                  winger's more than the prop's), and charge-down tries one in
 *                  eleven charge-downs rather than one in two (owner, 21 Dec)
 *   moodBite       a sour room bites harder: each point of the starting XV's
 *                  mood under 6.5 costs 2.5% (1.9.21: 1.5%), so the 2.0 match
 *                  keeps the sour room's cost the owner asked for (moodbite)
 *   estateValue    the shop and the boxes earn more at each level than the
 *                  one below, and the boxes cost a seat a level to run
 *                  (model/facilities.ts SHOP_WEEK, HOSP_LIFT). Off: 9,000 a
 *                  level, 4% a level and 2,800 a level, as 1.9.22.
 *   retrainMix     learning a new position goes several ways (owner, 21 Dec:
 *                  "they should always try but with some being successful but
 *                  also others being terrible and giving up"): a quick study
 *                  lands early, a slow one needs a few more weeks, and a man
 *                  who is struggling asks to stop, which the manager grants or
 *                  overrules. How far the move is reads off the positions
 *                  themselves (retrain.ts MOVE): neighbours are realistic, a
 *                  prop at fly-half is not possible, and forwards and backs
 *                  swap only round the back row, centres and wings. The
 *                  manager's club only; every roll is a hash, not the season
 *                  rng. Off: 1.9.22's three reaches and one roll at the end.
 *
 *  THE 2.0.2 MATCH FIXES (QA, 25 Dec). One switch for the three of them that
 *  move a seeded career, on in step3 and full:
 *   matchFix202    A-01 a ban is not served in the week it is given (and a
 *                  second yellow that carries one is news), A-06 friendly and
 *                  Test cards stay off the club season tally and totting up,
 *                  A-08 somebody on the pitch always takes a conversion or
 *                  penalty, however poor his boot. Off: 2.0.1's, to the bit
 *                  (release2probe and textblindgolden).
 *
 *  THE 2.0.3 BALANCE FIX (QA D-02, 25 Dec), on in step3 and full:
 *   finalWarn203   no manager is sacked on results without a final warning at
 *                  least three weeks before (finalwarn.ts). Off: 2.0.2's.
 *
 *  THE 2.0.3 WRITING FIXES (25 Dec). One switch, on in step3 and full:
 *   writingFix203  W1 a "once a season" press question is remembered for the
 *                  whole season (state.pressAsked), not only while it is still
 *                  in the room (a different question moves morale and the
 *                  board); W3 a siege try after four phases or fewer has its
 *                  own words and the random phase count is not left in front
 *                  of a siege; W4 "run the clock down" only from the hour and
 *                  in front. Off: 2.0.2's.
 *
 *  THE CAMP'S TRAINING LOAD (Craig, 25 Dec, 2.0.2), on in step3 and full:
 *   campLoad202    a light, normal or hard week for each week of a national
 *                  camp (natcamp.ts): hard is sharper but tires sooner, light
 *                  is fresher but a touch rusty (sharp again after a hard
 *                  week), and too many hard weeks, or a hard one for a squad
 *                  that arrived tired, leave the side flat and likelier to be
 *                  hurt. Normal, the default, is exactly the game without it.
 *                  Off: no choice on screen and a saved one is not read.
 *
 *  CONFIDENCE AND THE SOCIAL FEED (2.0.3), on in step3 and full:
 *   confidence     each player's confidence from form, selection and call-ups,
 *                  shown with its reasons on his profile; selection and country
 *                  move his match day a little (confidence.ts). Moves results.
 *                  Off: nothing written or read.
 *   lastYear203    a man in the final year of his contract costs 15% less,
 *                  not the quarter of 1.9.13 (transferRules.ts): the 2.0 world
 *                  left too many better men affordable. Moves results.
 *                  Off: a quarter, as 2.0.2.
 *   tightBooks203  AI boards keep five weeks of wages in the bank, not twelve,
 *                  spend dead money over fourteen weeks, not sixteen, and the
 *                  Pacific union grant is halved (aiecon.ts,
 *                  model/facilities.ts): some clubs run short of money again,
 *                  so there are men to buy from them. Moves results.
 *                  Off: 2.0.2's.
 *   starGrowth203  from 84 rating a summer's growth rounds down (rollover/
 *                  ageing.ts), so fewer men pass 85 over a long career. Moves
 *                  results. Off: 2.0.2's.
 *   absentBoss203  a big club's board takes a team sheet left to the assistant
 *                  twice as hard (season/board.ts). Nothing changes for a
 *                  manager who names his own side. Moves results.
 *                  Off: 2.0.2's.
 *   socialFeed     invented writers and supporters post about what happened in
 *                  the save (social.ts), a tab in the press room. Words only.
 *                  Off: no tab, and no debut noted on a player.
 *
 * SAVES. Nothing here changes what a save can hold: a career played with a
 * switch on loads and plays on with it off (a rearranged game is still played,
 * a chosen philosophy is kept and simply not charged). The migrations in
 * save.ts always run.
 *
 * A switch is read where the behaviour happens, every time, so a probe can turn
 * one off at run time (setRelease2). The development server also reads
 * localStorage 'phase.r2' (JSON, e.g. {"match3d":false}) so a screen can be
 * checked both ways; a built game ignores it.
 */
export interface Release2 {
  match3d: boolean
  commentary1921: boolean
  matchRules: boolean
  weatherTune: boolean
  grounds3d: boolean
  groundStyle: boolean
  facilityRules: boolean
  fixSaveWarn: boolean
  fixStartCond: boolean
  fixPhilClash: boolean
  fixFloat: boolean
  fixFreeAgent: boolean
  fixAcademyStep: boolean
  subsAtStoppage: boolean
  subsQueued: boolean
  portraitLock: boolean
  brand: boolean
  tablesV2: boolean
  eliteAccess: boolean
  defHighlights: boolean
  commText: boolean
  premPlayoff: boolean
  boardReview: boolean
  philClashFair: boolean
  pacificMoney: boolean
  aiMarket: boolean
  eliteFreeAgents: boolean
  moraleDrift: boolean
  midweekRearrange: boolean
  longKicks: boolean
  redWarning: boolean
  freeAgentPool: boolean
  goalSiege: boolean
  pressFacts: boolean
  talkReact: boolean
  climateTable: boolean
  counterCost: boolean
  boardRaise: boolean
  trainBalance: boolean
  fringePrices: boolean
  playoffHome: boolean
  possCurve: boolean
  storyGaps: boolean
  aiLoans: boolean
  chatsBite: boolean
  estateValue: boolean
  moodBite: boolean
  openTries: boolean
  retrainMix: boolean
  matchFix202: boolean
  finalWarn203: boolean
  writingFix203: boolean
  campLoad202: boolean
  confidence: boolean
  lastYear203: boolean
  tightBooks203: boolean
  starGrowth203: boolean
  absentBoss203: boolean
  socialFeed: boolean
}

/** THE PRESETS (Craig's stepwise launch week, 15 Dec). `full` is 2.0.0 as built:
 *  every part on. `step1` is the first step: 1.9.22 with only the six fixes and
 *  the new logo and title art, every 2.0 match and ground part off. `step2` is
 *  step1 plus the 3D match with 1.9.21's commentary over it, the 3D grounds and
 *  the facility detail; the match rules stay off, so every result is still
 *  1.9.22's (release2probe proves it). `step3` is step2 plus the match rules
 *  (2.0's conditions engine) with their step 3 tuning (weatherTune): the
 *  first step that moves results. `step3raw` is step3 with the tuning off,
 *  2.0's weather as recorded on 15 Dec, kept to compare against. The tables
 *  page like FM's (tablesV2, 16 Dec) and the Elite 14 access match
 *  (eliteAccess) come with step3 and stay off before it, and so do the
 *  defence's highlights (defHighlights, 16 Dec), which step3raw leaves off,
 *  and the goal-line siege (goalSiege, 16 Dec), likewise. */
export const RELEASE2_PRESETS = {
  full: {
    match3d: true, commentary1921: true, matchRules: true, weatherTune: true, grounds3d: true, groundStyle: true, facilityRules: true,
    fixSaveWarn: true, fixStartCond: true, fixPhilClash: true, fixFloat: true, fixFreeAgent: true, fixAcademyStep: true,
    subsAtStoppage: true, subsQueued: true, portraitLock: true,
    brand: true,
    tablesV2: true,
    eliteAccess: true,
    defHighlights: true,
    commText: true,
    premPlayoff: true,
    boardReview: true,
    philClashFair: true,
    pacificMoney: true,
    aiMarket: true,
    eliteFreeAgents: true,
    moraleDrift: true,
    midweekRearrange: true,
    longKicks: true,
    redWarning: true,
    freeAgentPool: true,
    goalSiege: true,
    pressFacts: true,
    talkReact: true,
    climateTable: true,
    counterCost: true,
    boardRaise: true,
    trainBalance: true,
    fringePrices: true,
    playoffHome: true,
    possCurve: true,
    storyGaps: true,
    aiLoans: true,
    chatsBite: true,
    estateValue: true,
    moodBite: true,
    openTries: true,
    retrainMix: true,
    matchFix202: true,
    finalWarn203: true,
    writingFix203: true, campLoad202: true, confidence: true, lastYear203: true, tightBooks203: true, starGrowth203: true, absentBoss203: true, socialFeed: true,
  },
  step1: {
    match3d: false, commentary1921: false, matchRules: false, weatherTune: false, grounds3d: false, groundStyle: false, facilityRules: false,
    fixSaveWarn: true, fixStartCond: true, fixPhilClash: true, fixFloat: true, fixFreeAgent: true, fixAcademyStep: true,
    subsAtStoppage: false, subsQueued: false, portraitLock: false,
    brand: true,
    tablesV2: false,
    eliteAccess: false,
    defHighlights: false,
    commText: false,
    premPlayoff: false,
    boardReview: false,
    philClashFair: false,
    pacificMoney: false,
    aiMarket: false,
    eliteFreeAgents: false,
    moraleDrift: false,
    midweekRearrange: false,
    longKicks: false,
    redWarning: false,
    freeAgentPool: false,
    goalSiege: false,
    pressFacts: false,
    talkReact: false,
    climateTable: false,
    counterCost: false,
    boardRaise: false,
    trainBalance: false,
    fringePrices: false,
    playoffHome: false,
    possCurve: false,
    storyGaps: false,
    aiLoans: false,
    chatsBite: false,
    estateValue: false,
    moodBite: false,
    openTries: false,
    retrainMix: false,
    matchFix202: false,
    finalWarn203: false,
    writingFix203: false, campLoad202: false, confidence: false, lastYear203: false, tightBooks203: false, starGrowth203: false, absentBoss203: false, socialFeed: false,
  },
  step2: {
    match3d: true, commentary1921: true, matchRules: false, weatherTune: false, grounds3d: true, groundStyle: false, facilityRules: true,
    fixSaveWarn: true, fixStartCond: true, fixPhilClash: true, fixFloat: true, fixFreeAgent: true, fixAcademyStep: true,
    subsAtStoppage: false, subsQueued: false, portraitLock: false,
    brand: true,
    tablesV2: false,
    eliteAccess: false,
    defHighlights: false,
    commText: false,
    premPlayoff: false,
    boardReview: false,
    philClashFair: false,
    pacificMoney: false,
    aiMarket: false,
    eliteFreeAgents: false,
    moraleDrift: false,
    midweekRearrange: false,
    longKicks: false,
    redWarning: false,
    freeAgentPool: false,
    goalSiege: false,
    pressFacts: false,
    talkReact: false,
    climateTable: false,
    counterCost: false,
    boardRaise: false,
    trainBalance: false,
    fringePrices: false,
    playoffHome: false,
    possCurve: false,
    storyGaps: false,
    aiLoans: false,
    chatsBite: false,
    estateValue: false,
    moodBite: false,
    openTries: false,
    retrainMix: false,
    matchFix202: false,
    finalWarn203: false,
    writingFix203: false, campLoad202: false, confidence: false, lastYear203: false, tightBooks203: false, starGrowth203: false, absentBoss203: false, socialFeed: false,
  },
  step3: {
    match3d: true, commentary1921: true, matchRules: true, weatherTune: true, grounds3d: true, groundStyle: true, facilityRules: true,
    fixSaveWarn: true, fixStartCond: true, fixPhilClash: true, fixFloat: true, fixFreeAgent: true, fixAcademyStep: true,
    subsAtStoppage: true, subsQueued: true, portraitLock: true,
    brand: true,
    tablesV2: true,
    eliteAccess: true,
    defHighlights: true,
    commText: true,
    premPlayoff: true,
    boardReview: true,
    philClashFair: true,
    pacificMoney: true,
    aiMarket: true,
    eliteFreeAgents: true,
    moraleDrift: true,
    midweekRearrange: true,
    longKicks: true,
    redWarning: true,
    freeAgentPool: true,
    goalSiege: true,
    pressFacts: true,
    talkReact: true,
    climateTable: true,
    counterCost: true,
    boardRaise: true,
    trainBalance: true,
    fringePrices: true,
    playoffHome: true,
    possCurve: true,
    storyGaps: true,
    aiLoans: true,
    chatsBite: true,
    estateValue: true,
    moodBite: true,
    openTries: true,
    retrainMix: true,
    matchFix202: true,
    finalWarn203: true,
    writingFix203: true, campLoad202: true, confidence: true, lastYear203: true, tightBooks203: true, starGrowth203: true, absentBoss203: true, socialFeed: true,
  },
  step3raw: {
    match3d: true, commentary1921: true, matchRules: true, weatherTune: false, grounds3d: true, groundStyle: true, facilityRules: true,
    fixSaveWarn: true, fixStartCond: true, fixPhilClash: true, fixFloat: true, fixFreeAgent: true, fixAcademyStep: true,
    subsAtStoppage: true, subsQueued: true, portraitLock: true,
    brand: true,
    tablesV2: true,
    eliteAccess: true,
    defHighlights: false,
    commText: false,
    premPlayoff: false,
    boardReview: false,
    philClashFair: false,
    pacificMoney: false,
    aiMarket: false,
    eliteFreeAgents: false,
    moraleDrift: false,
    midweekRearrange: false,
    longKicks: false,
    redWarning: false,
    freeAgentPool: false,
    goalSiege: false,
    pressFacts: false,
    talkReact: false,
    climateTable: false,
    counterCost: false,
    boardRaise: false,
    trainBalance: false,
    fringePrices: false,
    playoffHome: false,
    possCurve: false,
    storyGaps: false,
    aiLoans: false,
    chatsBite: false,
    estateValue: false,
    moodBite: false,
    openTries: false,
    retrainMix: false,
    matchFix202: false,
    finalWarn203: false,
    writingFix203: false, campLoad202: false, confidence: false, lastYear203: false, tightBooks203: false, starGrowth203: false, absentBoss203: false, socialFeed: false,
  },
} as const satisfies Record<string, Release2>
export type Release2Preset = keyof typeof RELEASE2_PRESETS

/** THE BUILD'S PRESET. Change this line to build another step, or set
 *  VITE_RELEASE2=step1 (or step2, step3) when building (npx vite build, or the scaffolds' build):
 *  the environment wins over this line. */
export const RELEASE2_PRESET: Release2Preset = 'full'

function presetFromEnv(): Release2Preset | null {
  try {
    const v = (import.meta as unknown as { env?: Record<string, string | undefined> }).env?.VITE_RELEASE2
      ?? (globalThis as unknown as { process?: { env?: Record<string, string | undefined> } }).process?.env?.VITE_RELEASE2
    return v && v in RELEASE2_PRESETS ? v as Release2Preset : null
  } catch { return null }
}

/** FOR PROBES IN NODE ONLY: PHASE_R2='{"fixStartCond":false}' changes single
 *  switches on top of the preset (a built game has no process.env) */
function switchesFromEnv(): Partial<Release2> {
  try {
    const raw = (globalThis as unknown as { process?: { env?: Record<string, string | undefined> } }).process?.env?.PHASE_R2
    return raw ? JSON.parse(raw) as Partial<Release2> : {}
  } catch { return {} }
}

/** THE SWITCHES FOR THE BUILD: the preset's. To take one part out on its own,
 *  change its value in the preset above. */
export const RELEASE2_DEFAULTS: Readonly<Release2> = { ...RELEASE2_PRESETS[presetFromEnv() ?? RELEASE2_PRESET], ...switchesFromEnv() }

/** the switches as the game reads them */
export const R2: Release2 = { ...RELEASE2_DEFAULTS }

/** for probes: set some switches (the rest keep their values); returns the old ones */
export function setRelease2(p: Partial<Release2>): Release2 {
  const old = { ...R2 }
  Object.assign(R2, p)
  return old
}
/** every switch off: 1.9.22 */
export const ALL_OFF: Release2 = Object.fromEntries(Object.keys(RELEASE2_DEFAULTS).map(k => [k, false])) as unknown as Release2

// the development server's own override, for checking a screen both ways (typed
// loosely: vite.config.ts reads this file too, where there is no DOM)
try {
  const dev = (import.meta as unknown as { env?: { DEV?: boolean } }).env?.DEV
  const ls = (globalThis as unknown as { localStorage?: { getItem(k: string): string | null } }).localStorage
  const raw = dev && ls ? ls.getItem('phase.r2') : null
  if (raw) Object.assign(R2, JSON.parse(raw) as Partial<Release2>)
} catch { /* no storage, or not JSON: the build's switches */ }
