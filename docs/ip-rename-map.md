# IP rename map — clubs and grounds (APPLIED)

Status: **applied to `src/data/leagues/` on 2026-08-23**, along with the
neutral finals venues in `model.ts` (Twickenham → Greater Twickenham, Stade de
France → Grand Stade de Paris, Principality → Cardiff National Stadium, Croke
Park → Crocker Park; Velodrome/Murrayfield/Wembley kept as generic place
names; Wembley → English Football Stadium, Murrayfield → Edinburgh Stadium
and Stade Velodrome → Marseille Stadium followed in v1.0.3, all three being
registered marks rather than the generic place names they were kept as) and
the challenge/legacy texts that named Thomond Park and the Cornish
Pirates. This addresses the club/ground half of the store blocker in
`release-readiness.md` §1.1. Player names (~1,600) and competition names are
a separate pass and NOT yet done. **v1.0.3** restored Harlequins and Saracens
at the owner's request and fictionalised the competition names (see below).

Ground rules:

1. **Cities, colours, capacities, reputations, budgets and ids stay.** The ids
   (`bath`, `leinster`…) are internal keys, never shown to the player.
2. **Sponsor marks always go.**
3. **Club names are location-based with an RFC suffix** (owner's rules,
   2026-08-23): the plain place name plus "RFC", no nicknames — Northampton
   Saints is "Northampton RFC". Exceptions only where needed: clubs with no
   place in their real identity take their actual district/region (Blues →
   Auckland RFC), and the odd
   flavour name survives where two clubs share a town (London Scottish →
   London Caledonians RFC, since Richmond takes "Richmond RFC"). Sale FC keeps
   "FC" to stay distinct from the top flight's Sale RFC. Harlequins and
   Saracens were district-renamed in v1.0.2 and restored by the owner in
   v1.0.3: both names are ordinary English words rather than places, and the
   owner wanted them back — as Quins Rugby and Sarries RFC, the terrace
   short forms rather than the registered club names.
4. **Ground names follow the owner's near-miss convention** (set on the
   Premiership): a soundalike of the real name (Ashton Gate → Ashford Gate,
   Kingsholm → Kinshome), a street-type swap (Welford Road → Welford Street),
   the sponsor stripped to the generic core (The Gardens), or the real
   district/historic ground plus a generic word (Kingston Park → Gosforth
   Centre). Grounds already named for a plain street or district keep — marked
   *keep*.
5. **`short` is the bare place name without RFC** (Northampton RFC →
   "Northampton"); abbreviate only where long (New South Wales → NSW).

Rows marked **(owner)** were chosen by the owner and are locked.

## Gallagher Premiership (prem_a.ts, prem_b.ts)

| Current club | Proposed | Current ground | Proposed |
|---|---|---|---|
| Bath Rugby | Bath RFC | The Recreation Ground | Recreational Sports Centre **(owner)** |
| Bristol Bears | Bristol RFC | Ashton Gate | Ashford Gate **(owner)** |
| Exeter Chiefs | Exeter RFC | Sandy Park | Beachy Park **(owner)** |
| Gloucester Rugby | Gloucester RFC | Kingsholm | Kinshome **(owner)** |
| Harlequins | Quins Rugby **(owner, v1.0.3)** | Twickenham Stoop | Little Twickenham **(owner)** |
| Leicester Tigers | Leicester RFC | Mattioli Woods Welford Road | Welford Street **(owner)** |
| Newcastle Red Bulls | Newcastle RFC | Kingston Park | Gosforth Centre **(owner)** |
| Northampton Saints | Northampton RFC **(owner)** | cinch Stadium at Franklin's Gardens | The Gardens **(owner)** |
| Sale Sharks | Sale RFC | Salford Community Stadium | Salford City Stadium **(owner)** |
| Saracens | Sarries RFC **(owner, v1.0.3)** | StoneX Stadium | Hendon Park |

Note on Salford City Stadium: that was the ground's actual former real-world
name (pre-AJ Bell), and Salford City FC exists; "Salford Stadium" would be one
step safer if it ever matters.

## Championship (champ.ts)

| Current club | Proposed | Current ground | Proposed |
|---|---|---|---|
| Ealing Trailfinders | Ealing RFC | Trailfinders Sports Ground | Ealing Sports Ground |
| Doncaster Knights | Doncaster RFC | Castle Park | keep |
| Coventry Rugby | Coventry RFC | Butts Park Arena | Butts Lane Arena |
| Bedford Blues | Bedford RFC | Goldington Road | keep |
| Cornish Pirates | Cornwall RFC | Mennaye Field | Menhay Field |
| Nottingham Rugby | Nottingham RFC | The Bay | keep |
| Hartpury University | Hartpury RFC | Gillman's Ground | Gillmore's Ground |
| London Scottish | London Caledonians RFC | The Athletic Ground | keep |
| Richmond Rugby | Richmond RFC | The Athletic Ground | keep |
| Cambridge Rugby | Cambridge RFC | Volac Park | Camside Park |
| Chinnor RFC | Chinnor RFC (unchanged) | Kingsey Road | keep |
| Caldy RFC | Caldy RFC (unchanged) | Paton Field | Payton Field |
| Worcester Warriors (2026-27) | Worcester RFC | Sixways Stadium | Sixwell Stadium |
| Ampthill RUFC (2026-27) | Ampthill RFC | Dillingham Park | Dellingham Park |
| Rotherham Titans (2026-27) | Rotherham RFC | Clifton Lane | Clifton Road |

2026-27 membership (18 Oct 2026): Worcester, Ampthill and Rotherham join,
Blackheath comes up from National One (its row below still applies), and
Cambridge and London Scottish go down to National One with their names and
grounds unchanged.

## National League One (natl1.ts)

| Current club | Proposed | Current ground | Proposed |
|---|---|---|---|
| Rosslyn Park | Roehampton RFC | The Rock | The Crag |
| Sale FC | Sale FC (unchanged; distinguishes from Sale RFC) | Heywood Road | keep |
| Rams RFC | Reading RFC | Old Bath Road | keep |
| Cinderford RFC | Cinderford RFC (unchanged) | Dockham Road | keep |
| Blackheath FC | Blackheath RFC | Well Hall | keep |
| Plymouth Albion | Plymouth RFC | Brickfields | keep |
| Birmingham Moseley | Birmingham RFC | Billesley Common | keep |
| Darlington Mowden Park | Darlington RFC | The Darlington Arena | keep |
| Leeds Tykes | Leeds RFC | Grammar School at Leeds | Leeds College Ground |
| Bishop's Stortford | Bishop's Stortford RFC | Silver Leys | keep |
| Sedgley Park | Sedgley Park RFC | Park Lane | keep |
| Esher RFC | Esher RFC (unchanged) | Molesey Road | keep |
| Bury St Edmunds RUFC (2026-27) | Bury St Edmunds RFC | The Haberden | Haberden Fields (as the women's club) |
| Camborne RFC (2026-27) | Camborne RFC (unchanged) | Recreation Ground | The Recreation Ground (keep, generic) |
| Dings Crusaders (2026-27) | Dings RFC (district; Bristol is taken) | Shaftesbury Park | Shaftesbury Fields |
| Sheffield RUFC (2026-27) | Sheffield RFC | Abbeydale Park | keep (district) |
| Tonbridge Juddians (2026-27) | Tonbridge RFC | The Slade | keep (place) |

2026-27 membership (18 Oct 2026): Blackheath went up; Darlington Mowden Park,
Esher, Sedgley Park and Cinderford are no longer in the game (the first three
were relegated; Cinderford was the unconfirmed candidate for the fourteenth
place, which went to Rosslyn Park). Their rows above are kept as the record of
the names the game used.

## Top 14 (top14_a.ts, top14_b.ts)

| Current club | Proposed | Current ground | Proposed |
|---|---|---|---|
| Stade Toulousain | RC Toulouse | Stade Ernest-Wallon | Stade Ernest-Vallon |
| Union Bordeaux Bègles | RC Bordeaux | Stade Chaban-Delmas | Stade Chaban-Delmar |
| Stade Rochelais | RC La Rochelle | Stade Marcel-Deflandre | Stade Marcel-Deslandes |
| ASM Clermont Auvergne | RC Clermont | Stade Marcel-Michelin | Stade Marcel-Michelot |
| RC Toulon | AS Toulon | Stade Mayol | Stade Meyol |
| Racing 92 | RC Nanterre | Paris La Défense Arena | Nanterre Arena |
| Stade Français Paris | AS Paris | Stade Jean-Bouin | Stade Jean-Baudin |
| Castres Olympique | RC Castres | Stade Pierre-Fabre | Stade Pierre-Favre |
| Aviron Bayonnais | RC Bayonne | Stade Jean-Dauger | Stade Jean-Daubert |
| Lyon OU | RC Lyon | Matmut Stadium de Gerland | Stade de Gerland |
| Montpellier Hérault Rugby | RC Montpellier | GGL Stadium | Stade de l'Hérault |
| Section Paloise | RC Pau | Stade du Hameau | keep |
| USA Perpignan | RC Perpignan | Stade Aimé-Giral | Stade Aimé-Giraud |
| RC Vannes | US Vannes | Stade de la Rabine | keep |

French clubs take "RC City" (owner, 2026-08-23) instead of the RFC suffix.
Three collisions dodged: RC Toulon and RC Vannes are the real clubs' actual
names, so they take AS/US instead, and AS Paris avoids the historic Racing
Club de Paris. Shorts stay the bare place ("Toulouse", "Paris").

## Pro D2 (prod2.ts)

| Current club | Proposed | Current ground | Proposed |
|---|---|---|---|
| US Montauban | RC Montauban | Stade Sapiac | keep |
| FC Grenoble Rugby | RC Grenoble | Stade des Alpes | keep |
| CA Brive | RC Brive | Stade Amédée-Domenech | Stade Amédée-Domergue |
| AS Béziers Hérault | RC Béziers | Stade Raoul-Barrière | Stade Raoul-Berrière |
| Provence Rugby | RC Provence | Stade Maurice-David | Stade Maurice-Davy |
| Oyonnax Rugby | RC Oyonnax | Stade Charles-Mathon | Stade Charles-Mathieu |
| Colomiers Rugby | RC Colomiers | Stade Michel-Bendichou | Stade Michel-Bendicourt |
| USON Nevers | RC Nevers | Stade du Pré-Fleuri | keep |
| Stade Montois | RC Mont-de-Marsan | Stade Guy-Boniface | Stade Guy-Bonifay |
| Biarritz Olympique | RC Biarritz | Parc des Sports Aguiléra | Parc des Sports Aguillon |
| SU Agen | RC Agen | Stade Armandie | Stade Armandin |
| Valence Romans Drôme | RC Valence | Stade Georges-Pompidou | Stade Georges-Pontier |
| US Dax | RC Dax | Stade Maurice-Boyau | Stade Maurice-Boyer |
| US Carcassonne | RC Carcassonne | Stade Albert-Domec | Stade Albert-Daumec |
| RC Narbonne Méditerranée (2026-27) | AS Narbonne (RC Narbonne is the real short name) | Parc des Sports et de l'Amitié | keep (generic) |
| Stade Niçois / Nissa Rugby (2026-27) | AS Nice (RC Nice was Rugby Club Nice Côte d'Azur) | Stade Marcel-Volot | Stade Marcel-Valot |
| Stade Aurillacois (2026-27) | RC Aurillac | Stade Jean-Alric | Stade Jean-Alaric |
| Soyaux Angoulême XV (2026-27) | RC Angoulême | Stade Chanzy | Stade Chansy |

2026-27 membership (18 Oct 2026): the real sixteen. Mont-de-Marsan and
Carcassonne went down and are no longer in the game; their rows above are
kept as the record of the names it used.

## United Rugby Championship (urc_a.ts, urc_b.ts)

| Current club | Proposed | Current ground | Proposed |
|---|---|---|---|
| Leinster Rugby | Leinster RFC | Aviva Stadium | Lansdowne Road |
| Munster Rugby | Munster RFC | Thomond Park | Thormond Park |
| Ulster Rugby | Ulster RFC | Kingspan Stadium | Ravenhill |
| Connacht Rugby | Connacht RFC | Dexcom Stadium | The Sportsground |
| Glasgow Warriors | Glasgow RFC | Scotstoun Stadium | keep |
| Edinburgh Rugby | Edinburgh RFC | Hive Stadium | Roseburn Park |
| Benetton Rugby | Treviso RFC | Stadio Monigo | keep |
| Zebre Parma | Parma RFC | Stadio Sergio Lanfranchi | Stadio Sergio Lanfranco |
| Vodacom Bulls | Pretoria RFC | Loftus Versfeld | Loftus Field |
| DHL Stormers | Cape Town RFC | DHL Stadium | Green Point Stadium |
| Hollywoodbets Sharks | Durban RFC | Kings Park | keep |
| Emirates Lions | Johannesburg RFC | Emirates Airline Park | Elliston Park |
| Cardiff Rugby | Cardiff RFC | Cardiff Arms Park | Cardiff Arms Field |
| Ospreys | Swansea RFC | St Helen's | St Helena's |
| Scarlets | Llanelli RFC | Parc y Scarlets | Stradley Park |
| Dragons RFC | Newport RFC | Rodney Parade | keep |

Collision note: Cardiff RFC, Newport RFC, Swansea RFC and Llanelli RFC are the
exact names of real (semi-pro, historic) Welsh clubs distinct from the pro
sides they descend from. Low risk — plain descriptive names in a fictional
world — but flagged for the owner's awareness.

## Super Rugby Pacific (srp_a.ts, srp_b.ts)

| Current club | Proposed | Current ground | Proposed |
|---|---|---|---|
| Blues | Auckland RFC | Eden Park | Edendale Park |
| Chiefs | Waikato RFC | FMG Stadium Waikato | Waikato Stadium |
| Crusaders | Canterbury RFC | Apollo Projects Stadium | Addington Stadium |
| Highlanders | Otago RFC | Forsyth Barr Stadium | Dunedin Dome |
| Hurricanes | Wellington RFC | Sky Stadium | Wellington Stadium |
| Moana Pasifika | Pacific RFC | North Harbour Stadium | keep |
| ACT Brumbies | Canberra RFC | GIO Stadium | Bruce Stadium |
| Queensland Reds | Queensland RFC | Suncorp Stadium | Langton Park |
| NSW Waratahs | New South Wales RFC (short: NSW) | Allianz Stadium | Moore Park Stadium |
| Western Force | Perth RFC | HBF Park | Perth Oval |
| Fijian Drua | Fiji RFC | HFC Bank Stadium | Laucala Bay Stadium |

## Japan Rugby League One (jl1.ts)

| Current club | Proposed | Current ground | Proposed |
|---|---|---|---|
| Saitama Wild Knights | Saitama RFC | Kumagaya Rugby Stadium | keep |
| Toshiba Brave Lupus Tokyo | Fuchu RFC | Ajinomoto Stadium | Fuchu Stadium |
| Tokyo Sungoliath | Tokyo RFC | Chichibunomiya Stadium | Aoyama Rugby Ground |
| Kubota Spears Funabashi | Funabashi RFC | Kubota Spears Stadium | Funabashi Stadium |
| Yokohama Canon Eagles | Yokohama RFC | Nippatsu Mitsuzawa Stadium | Mitsuzawa Stadium |
| Toyota Verblitz | Mikawa RFC | Toyota Stadium | Mikawa Stadium |
| Kobelco Kobe Steelers | Kobe RFC | Noevir Stadium Kobe | Port Kobe Stadium |
| Shizuoka Blue Revs | Shizuoka RFC | Yamaha Stadium | Iwata Stadium |
| Black Rams Tokyo | Setagaya RFC | Komazawa Stadium | keep |
| Mitsubishi Dynaboars | Sagamihara RFC | Sagamihara Gion Stadium | Sagamihara Stadium |
| Urayasu D-Rocks | Urayasu RFC | Urayasu Stadium | keep |
| Tochigi Honda Heat (Mie Honda Heat until 2026) | Tochigi RFC | Tochigi Green Stadium, Utsunomiya | Tochigi Greenfield Stadium |

Japan notes: Brave Lupus and Sungoliath are both Tokyo clubs, so one takes
Fuchu (its actual home) and the other keeps Tokyo; Black Rams take their
Setagaya district; Verblitz can't be "Toyota" without reading as the company,
so it takes the Mikawa region.

## Major League Rugby (mrc.ts) - added 1.7.3

The owner named the competition: **Major Rugby Competition** ("MRC"). The six
clubs of the 2026 season, kept as six by the owner even though Charlotte folded
at the end of it. Squads were generated with no real names until 18 Oct 2026,
when the owner moved the league to real players: five clubs now carry their
real 2026 rosters (mrc.ts REAL), topped up by the generator, and Charlotte
alone stays generated. Club and ground names are unchanged.

| Real club | In game | Real ground | In game |
|---|---|---|---|
| New England Free Jacks | New England RFC | Veterans Memorial Stadium, Quincy | Quincy Veterans Field |
| Chicago Hounds | Chicago RFC | SeatGeek Stadium, Bridgeview | Bridgeview Stadium (sponsor stripped, district kept) |
| Seattle Seawolves | Seattle RFC | Starfire Stadium, Tukwila | Starlight Stadium |
| California Legion | California RFC | Torero Stadium, San Diego (2026 home games were spread over San Diego, Los Angeles and Orange County) | Toreador Stadium |
| Old Glory DC | Washington RFC | George Mason Stadium, Fairfax (2026) | Mason Field |
| Anthem RC | Charlotte RFC | American Legion Memorial Stadium | Legion Memorial Field |

New England and California take their region, as Auckland RFC does, because
neither club carries a single city. Every real name above, and every side that
has ever played in the league, is in `scripts/ipprobe.mjs`. As with Cardiff,
"<City> RFC" can also be a real amateur club in the US; the risk is low and
noted here rather than designed around.

## Super Rygbi Cymru (cymru.ts) - added 1.9.20

Ten clubs, the same ten for all three seasons of the real competition. The
competition is the **Welsh Super Division** (short: Welsh Super).

| Current | Proposed | Ground | Proposed ground |
|---|---|---|---|
| Aberavon RFC | keep | Talbot Athletic Ground | Talbot Athletic Field |
| Bridgend Ravens | Bridgend RFC | Brewery Field | Brewery Fields |
| Cardiff RFC | **Cardiff Athletic RFC** (short: Cardiff Ath) | Cardiff Arms Park | Cardiff Arms Field (the region's) |
| Carmarthen Quins | Carmarthen RFC | Carmarthen Park | keep |
| Ebbw Vale RFC | keep | Eugene Cross Park | Eugene Cross Field |
| Llandovery RFC | keep | Church Bank | keep |
| Newport RFC | **Newport Ambers RFC** (short: Ambers) | Newport Stadium | Spytty Park |
| Pontypool RFC | keep | Pontypool Park | keep |
| RGC 1404 | North Wales RFC (short: N Wales) | Parc Eirias | Eirias Field |
| Swansea RFC | **Swansea Whites RFC** (short: Whites) | St Helen's | St Helena's (the region's) |

**The three in bold are the Welsh collision this file flagged as an open
question, now a real one**: the game named the regions Cardiff RFC, Newport
RFC and Swansea RFC, and those are these clubs' real names. Each takes a
flavour name, as London Caledonians did. They were chosen in the session, not
by the owner. Grounds, capacities and colours are from general knowledge and
have not been checked against a source.

## Competitions (v1.0.3)

The league picker still carried the real competition marks after the club pass,
so they follow the same rules: sponsor and brand marks go, plain tier and
geography vocabulary stays. Competition names live in the SAVE, so `save.ts`
renames them by id on load - otherwise a career started before v1.0.3 would
show the old names for the rest of its life.

| Current | Proposed | Short |
|---|---|---|
| Gallagher Premiership | English Premier Division | Premier |
| English Championship | keep (generic tier word) | Championship |
| National League One | English National One | National 1 |
| Top 14 | French Elite 14 | Elite 14 |
| Pro D2 | French Elite 2 | Elite 2 |
| United Rugby Championship | United Provinces Championship | UPC |
| Super Rugby Pacific | Pacific Championship | Pacific |
| Japan League One | Japan Division One | Japan D1 |
| Champions Cup | Continental Cup | Continental Cup |
| European Challenge Cup | Continental Shield | Continental Shield |
| Rugby World Cup | World Championship | Worlds |
| Six Nations | Northern Championship | Northern |
| The Rugby Championship | The Southern Championship | Southern |
| Pacific Nations Cup | Pacific Islands Cup | Islands Cup |
| British & Irish Lions | Northern Lions | (Lions Tour) |
| Autumn Internationals, Summer Tours | keep (descriptive) | - |

## Open questions

- **Welsh collisions**: see the URC note (Cardiff/Newport/Swansea/Llanelli RFC
  are real historic club names).
- **`seedDeals` in commercial.ts** parses real ground names for inherited
  naming-rights sponsors ("cinch Stadium at Franklin's Gardens"); once grounds
  are fictional that regex finds nothing and every club gets a fictional
  inherited sponsor — desired, but verify.
- Player names (~1,600) and competition names are separate passes.
