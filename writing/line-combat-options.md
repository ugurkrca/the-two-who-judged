# Line Combat Options v0.1: the prototype becomes the real fight

Same rules as the other options files: tick (`- [x]`) what you want, edit freely, add notes under any line. **(recommended)** marks my pick.

**What changes:** the fight stays turn-based, with the same abilities, enemies, parry, gifts, art and story. Two things change: **your abilities come as a drawn hand** instead of a fixed bar, and **the enemy line is a board**: where a foe stands decides what it does, and some abilities move foes.

**What we know so far:** in the box prototype (`?proto`), a bot that ignores the board wins 19% of runs and one that reads a turn ahead wins 100%, so position matters. The only human test so far is yours ("more interactive, but not natural without the real skills and art"). That is weak evidence, which is why section 1 starts small.

---

## 1. Scope

- [X] A **(recommended)**: first convert **one zone** (Myrrhane Outskirts), switched on by a setting. The old fight stays everywhere else. Friends play that zone with real art and skills. If it holds up, roll it out zone by zone.
- [ ] B: switch the whole game at once. Faster to finish, but if it falls flat we've broken every zone.

## 2. What limits a turn

- [X] A **(recommended)**: draw 3 ability cards each turn. You get **2 actions**: each action is a card, Strike or Brace (both are always available, never in the deck). Cards still cost Resolve. **Cooldowns are gone**: the draw does their job.
- [ ] B: draw 3, play as many as your Resolve pays for, no action limit. More combo turns, but a full Resolve bar dumps everything at once.
- [ ] C: like the prototype: play 2 of 3, no Resolve. Simplest, but it makes the Resolve gifts and the Prayer/Steel ways to gain Resolve pointless.

## 3. The deck

- [X] A **(recommended)**: the bar of 4 becomes a **deck of 8**, chosen in the hub from your unlocked abilities. Early on, with fewer unlocked, missing slots are filled with Steady Strike.
- [ ] B: the deck is every unlocked ability, no choosing.
- [ ] C: a deck of 6.

## 4. How foes behave by rank (by tag, so none of the 35 enemies needs editing)

The front foe still does what it does now. Behind the front:

- [X] **Brute**: its heavy blow **slams whatever stands directly in front of it**: Aren if it is first, otherwise the foe ahead. (recommended: this is the best moment the prototype had)
- [X] **Zealot**: unchanged (chants and heals the front from behind). Pulled to the front, it only strikes weakly.
- [X] **Swarm**: runs one rank forward each turn.
- [X] **Cult**: from rank 3 or further back it **shoots Aren**; closer in it can't. (recommended: this gives Drag Forward a reason to exist)
- [X] **Hollow**: grabs only from the front; behind, it waits.
- [X] **Boss** (pick one):
  - [X] A **(recommended)**: bosses can't be moved; the board is their escort.
  - [ ] B: a boss can be moved once per fight.

## 5. Abilities that move foes

- [X] **Drag Forward**: unchanged (pulls any foe to the front).
- [X] **Shield Bash**: still stuns, and now **pushes the front foe back one rank**. If it hits a foe, both take a fixed bump (1x Power). A bump never chains. (recommended)
- [ ] **Shoulder the Chains**: keeps its effect and also **swaps the target with the foe behind it**.
- [X] **Sunlance**: unchanged (already hits the target and the foe behind it, so it's positional already).
- [ ] Other: ______

## 6. The parry

- [X] A **(recommended)**: unchanged, for every blow that reaches Aren, including the cult's shots from the back.
- [ ] B: shots from the back can only be guarded, not perfectly parried.

## 7. The automatic player (Long Night, balance script)

- [X] A **(recommended)**: it reads one turn ahead (tries every play, keeps the best outcome), like the prototype's bot. The balance script keeps working.
- [ ] B: a simple rule-based player (cheaper to run, plays worse).

## 8. On screen

- [X] **A hand of 3 cards** replaces the ability bar; Strike and Brace stay as two fixed buttons.
- [X] **Foes slide** when they change ranks.
- [X] **An arrow** from a brute to the foe it will slam (red when it's aimed at Aren).
- [X] Moving a foe updates every intent **before** you end the turn.

## 9. Gifts that change cooldowns (5 of them)

Flash, Drag, Penance, Plea and Counter cooldown gifts lose their meaning.

- [X] A **(recommended)**: they become "-1 Resolve cost" for the same ability.
- [ ] B: they become "this ability is never discarded: it comes back next turn".

---

## Order of work (after you tick)

1. The rules in `duel.ts` (hand, actions, ranks, moves), with tests and the one-turn-ahead automatic player.
2. The screen: hand, slides, arrows.
3. One zone behind the setting; friends play it.
4. Zone by zone, then the cooldown gifts and the balance pass.
