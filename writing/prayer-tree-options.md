# Prayer Tree Options v0.1: the gods turn blows, not just soak them

Same rules as the other options files: tick (`- [x]`) what you want, edit freely, add notes under any line. **(recommended)** marks my pick.

**Why:** Prayer is the most passive tree. Its main mechanic (prayers on a timer) plays itself, three of its four abilities are defensive, and in line fights it's the strongest path (the simple bot wins 93% of Ur-Sakkar runs with it). On a board, every tree should own a way of changing the board:

| Tree | Board verb |
|---|---|
| Steel | Push |
| Burden | Pull, take hits for power |
| Radiance | Pierce the line, burst |
| **Prayer** | **Turn intents: change what foes will do** |

**Theme:** the old gods don't shield Aren; they turn the blow. Prayer becomes offensive *through the enemies' own damage*.

**What stays:** the names, the flavor lines, the keystone, Last Rites, and the story's link to the gods. "Turned blow" below means: the blow lands on another foe instead of Aren, at full strength, ignoring armor.

---

## 1. Where it applies

- [X] A **(recommended)**: only in line fights (the Playtest switch). The old Prayer stays in every other zone until line fights roll out.
- [ ] B: everywhere at once. With a single foe there is nobody to turn a blow onto, so every turned blow would need a fallback (see 7).

## 2. Desperate Plea (1st ability, 6 Resolve, rests 3 rounds)

Today: a double-strength prayer (heal, ward, smite); the next blow glances off; the sky smites the target for 2x Power.

- [X] A **(recommended)**: **Turned Blow.** The next blow aimed at Aren this round lands on the foe **behind its attacker** (or ahead of it, if there is none behind). Plus a normal-strength prayer (a small heal). *The puzzle:* the brute is about to hit you for 46; Plea, and it hits the cultist behind it instead.
- [ ] B: **Silence the Blow.** The target foe's next move is cancelled, and the sky strikes it for 2x Power.
- [ ] C: keep it as it is.

## 3. Sanctuary (2nd ability, 4 Resolve, rests 3 rounds)

Today: Ward of 12% Max HP; the next blow this stage glances off.

- [X] A **(recommended)**: **Not Yet.** The target foe's move is put off one round: it does it next round instead, from wherever it stands then. *The puzzle:* delay a brute's slam, then push a foe in front of it.
- [ ] B: **Holy Rank.** Choose a rank: this round, every blow from that rank is turned onto the foe ahead of it.
- [ ] C: keep it as it is.

## 4. Hymn of Mending (3rd ability, 4 Resolve, rests 4 rounds)

Today: heals 4% of Max HP at the end of each of the next 3 rounds.

- [X] A **(recommended)**: **Hymn of Discord.** For 3 rounds, whenever a foe is hurt by another foe (a slam, a bump, a turned blow), Aren heals half of it. Healing comes from playing the board, not from waiting.
- [ ] B: **Hymn of Foresight.** For 2 rounds you also see what every foe will do *next* round. Strong, but it needs a second row of intents on the cards (more screen work).
- [ ] C: keep it as it is.

## 5. Last Rites (capstone, 8 Resolve, rests 4 rounds)

Today: a foe below 25% HP dies outright; any other is smitten for 2x Power through armor. Already active and aggressive.

- [X] A **(recommended)**: keep it as it is.
- [ ] B: also, every turned blow this stage raises the kill threshold by 5% (up to 50%). Rewards a turning build with a bigger finisher.

## 6. The prayer timer (the passive part)

Today: every few rounds a prayer comes by itself (heal, ward, maybe a smite).

- [X] A **(recommended)**: keep the timer for now. The four abilities above carry the new identity; reworking the timer is a bigger change and can wait for the playtest.
- [ ] B: an answered prayer also turns the front foe's next blow (if it is aimed at Aren). Stronger identity, but still automatic.
- [ ] C: no timer: prayers build Devotion each round, and a Prayer card spends it. Most active, most work.

## 7. With nobody to turn a blow onto

(A foe alone, or a boss whose escort has fallen.)

- [X] A **(recommended)**: the blow glances off instead (today's effect). Solo fights stay fair.
- [ ] B: the blow is turned back onto its attacker at half strength.

## 8. Stars

Today the tree is mostly Ward and Max HP. Change one fork so it feeds the new identity:

- [X] **Bronze Psalm** (Prayers grant 6 Ward) becomes: **turned blows deal +50%**. (recommended)
- [X] **Veil** (start each stage with 10 Ward) stays.
- [X] **Litany / Old Wrath** (prayer smites) stay.
- [X] **Quick Vespers** and **Vigil** (keystone) stay.

## 9. Gifts tied to these abilities (4 of 17 Prayer gifts)

Each keeps its name and its drawback; only the effect follows the new ability. Only if you ticked A above:

- [X] **Loud Prayer** (Plea): Plea turns **every** blow aimed at Aren this round, not just the next one. Rests one round longer.
- [X] **Holy Ground** (Sanctuary): Not Yet puts off **two** foes. Ward gifts that no longer apply are removed.
- [X] **Hymn Without End** (Hymn): Hymn of Discord lasts 5 rounds, but heals a little less.
- [X] **Punctual Gods** (Last Rites): unchanged.

---

## Order of work (after you tick)

1. The rules: turned blows and put-off intents in `duel.ts`, with tests (turned onto the foe behind, a slam put off a round, the solo fallback).
2. The cards show it: "Turned → Mudbrick Revenant" on the foe that will take it.
3. The four gifts and the star.
4. Balance check: Prayer should drop from ~93% toward the other paths with the simple bot, and stay high only for the bot that reads the board.

---

## Built (v0.1 → as played)

Ticked as recommended. Changed while balancing (tick back if you disagree):

- **Desperate Plea** prays at **double** strength (as before), not normal: without it, builds that dabble in Prayer fell from ~45% to ~2% with the simple bot.
- **Not Yet**: the put-off blow lands at **half strength** next round. Without that floor it only moved damage, never prevented it.
- **Hymn of Discord** still hums a little: half the old Hymn's heal each round, on top of the healing from foes hurting each other.

Ur-Sakkar, line fights, win % (200 runs): Prayer **63%** with the simple bot (was 93%), 99% with the bot that reads the board. Mixed/random builds: 28-33% reading the board, ~2% with the simple bot (they lean on Prayer stars without its gifts).
