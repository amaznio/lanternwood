# Classic audit: maps, portals, NPCs, quests

Checked against the Classic data in voyage-assets-classic and the server scripts. File and data checks only; nothing was played in game.

## Counts
- Maps in data: 364
- Quests in data: 391
- NPCs placed in maps: 221
- Portals warping to a map or portal that is not in the data: 0
- Quests killing mobs missing from the data: 0

## Portals whose script is missing (walking in does nothing)
- pt_10000000_in03: 10000000
- pt_10000000_in04: 10000000
- pt_600005: 10000021
- pt_600006: 10001005
- pt_10002000_in03: 10002000
- pt_600007: 10002004
- pt_10002071_down: 10002071
- pt_600009: 10004091
- pt_10005054_down: 10005054
- pt_600010: 10005070
- PQ_01_nextstage_portal: 80000000, 80000100, 80000200, 80000300, 80000400
- rand_ola: 90040101, 90040102, 90040103

## Map scripts missing
- 80000000 onUserEnter PQ_01_entered
- 80000000 onFirstUserEnter StageMsg_together
- 80000100 onFirstUserEnter StageMsg_together
- 80000200 onFirstUserEnter StageMsg_together
- 80000300 onFirstUserEnter StageMsg_together
- 80000400 onFirstUserEnter StageMsg_together
- 80003100 onUserEnter enter_80003100

## Quests that cannot start or finish (their Classic data names a script the server does not have, so the server logs it as uncoded)
- 1002 "Roger's Apple" startscript q1002s
- 1002 "Roger's Apple" endscript q1002e
- 7707 "Midnight Rest Quest" startscript q7707s
- 10130 "A rainbow snail shell that makes wishes come true!?" endscript q10130e
- 20003 "Proof of Qualification" endscript q20003e
- 20302 "Test of Qualification" startscript q20302s
- 20302 "Test of Qualification" endscript q20302e
- 20303 "Proof of Qualification" endscript q20303e
- 500000 "[Event] A Strange and Familiar Wood" startscript q500000s
- 500000 "[Event] A Strange and Familiar Wood" endscript q500000e
- 500001 "[Event] Beyond the Unknown" startscript q500001s
- 500001 "[Event] Beyond the Unknown" endscript q500001e
- 500002 "[Event] The One Who Sealed the Darkness" startscript q500002s
- 500002 "[Event] The One Who Sealed the Darkness" endscript q500002e
- 500005 "[Event] Gathering Leaves " startscript q500005s
- 500005 "[Event] Gathering Leaves " endscript q500005e
- 500006 "[Event] Gift for the New Journey" startscript q500006s
- 500008 "[Event] A New Adventure Awaits" startscript q500008s
- 500008 "[Event] A New Adventure Awaits" endscript q500008e
- 500009 "[Event] Growing Leaf" startscript q500009s
- 500009 "[Event] Growing Leaf" endscript q500009e
- 500010 "[Event] Halloween Candies" startscript q500010s
- 500010 "[Event] Halloween Candies" endscript q500010e
- 500011 "[Event] Trick or Treat!" startscript q500011s
- 500011 "[Event] Trick or Treat!" endscript q500011e
- 500012 "[Event] Thanksgiving Pumpkin Pie" startscript q500012s
- 500014 "[Event] Escaped Thanksgiving Turkey" startscript q500014s
- 500015 "[Event] Moon Bunny's Rice Cake" startscript q500015s
- 500016 "[Event] The New Journey Begins" startscript q500016s
- 500016 "[Event] The New Journey Begins" endscript q500016e
- 600000 "[Event] Founder's First Step" startscript q600000s
- 600002 "[Event] The Journey Begins" startscript q600002s
- 600002 "[Event] The Journey Begins" endscript q600002e
- 600004 "[Event] The Marks We Leave Behind" startscript q600004s
- 600008 "[Event] The Fourth Mark" endscript q600008e

## Quests whose NPC is not placed in any map
- 500010 "[Event] Halloween Candies" start NPC 900026 (Malady) is not placed in any map
- 500010 "[Event] Halloween Candies" end NPC 900026 (Malady) is not placed in any map
- 500011 "[Event] Trick or Treat!" start NPC 900026 (Malady) is not placed in any map
- 500011 "[Event] Trick or Treat!" end NPC 900026 (Malady) is not placed in any map

## NPCs placed in maps with no script, no shop and no quest (clicking them does nothing; the server logs "not coded")
- 8 Robin (map 40)
- 13 Yoona (map 60)
- 14 Bari (map 60)
- 15 Shanks (map 60)
- 16 Pan (map 61)
- 20 Sid (map 1011)
- 21 Lucy (map 1013)
- 200 Regular Cab (map 10001000)
- 236 Doorbell (map 10001000)
- 234 Flint (map 10001007)
- 232 Raymond (map 10001007)
- 233 Oak (map 10001007)
- 800013 Woodcrafting Station (map 10001040, 10002000, 10006000)
- 800014 Leatherworking Station (map 10001040, 10003000)
- 301 Regular Cab (map 10002000)
- 800015 Arcane Station (map 10002000, 10005000, 10006001)
- 800012 Sewing Machine (map 10002000)
- 327 Sabrina the Scribe (map 10002005)
- 328 Jon the Justicar (map 10002005)
- 321 Fully Bloomed Bluebell (map 10002050)
- 400 Regular Cab (map 10003000)
- 800011 Weaponcrafting Station (map 10003000, 10004000)
- 432 Doorbell (map 10003000)
- 429 Weston (map 10003007)
- 430 Ben (map 10003007)
- 418 The Ticket Gate (map 10003060)
- 500 Regular Cab (map 10004000)
- 800010 Anvil (map 10004000)
- 513 Mike (map 10004121)
- 600 Regular Cab (map 10005000)
- 616 Bluebell Bud (map 10005050)
- 706 Bluebell Bud (map 10006000)
- 705 Fully Bloomed Bluebell (map 10006000)
- 704 Cave Fairy's Storage (map 10006000)
- 707 Nyroth (map 10006001)
- 700 Luma (map 10006002)
- 709 Torin (map 10006002)
- 800101 Moss Firefly (map 10006003)
- 716 Sylka (map 10006152)
- 803 Roel (map 10007000)
- 804 Rael (map 10007000)
- 800007 Free Market Maple TV (map 80002000)
- 800020 Timmy (map 80003100, 80003200, 80003300)
- 237 Mailbox (map 88000000)
- 433 Mailbox (map 88001000)
- 900011 Vikoon (map 90050000)

## Not covered
Reactor scripts, item scripts, quest rewards and requirement items, events and party quests, and whether the 253 existing quest scripts and 107 NPC scripts behave correctly.

## Follow-up: mailboxes and leftover portal scripts
- Mailboxes 237 (Henesys house, map 88000000) and 433 (Kerning house, map 88001000): Classic has no Duey NPC, and the Mailbox NPCs are flagged housingPostBox with scripts Postbox_237 / Postbox_433 (not in the data). They now open the parcel service (server branch audit-mailbox-portals, not yet in game-tested). Inferred, not copied: the Postbox scripts themselves are not available.
- pt_600005, 600006, 600007, 600009, 600010 (hidden portals of the "[Event] The Nth Mark" quests 600005-600010): the quests carry an end date of 2026-11-19 which the server enforces, so the chain cannot be started; no scripts written.
- rand_ola (Ola Ola event maps 90040101-90040103) and the Event Hall 90050000 (Vikoon): no portal in the data leads to these maps, so they are only reachable by an event script; not written.
- pt_10000000_in03 / in04, pt_10002000_in03, pt_10002071_down, pt_10005054_down: invisible script portals (type 8) with no destination and no hint of purpose in the data (no NPC, reactor, seat or tooltip near them); left alone rather than guessed.
