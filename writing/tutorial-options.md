# Tutorial Options v0.6: Nan shows Aren how things work

Same rules as the other options files: ticked lines are voiced. These came pre-ticked so the tutorial works at once; edit or swap freely and they are re-voiced.

**When it plays:** the first time the player reaches the hub after the prologue, then on the first expedition, then at the first gift. Each step points at a part of the screen. A Skip button ends it; "Tutorial" in the footer plays it again.

---

## 1. At the fire (first time in the hub)

- [X] `tut.hub.01` NAN: Sit a moment, little one. Before you run off, let an old woman show you how the world works.
- [ ] `tut.hub.02` (old, before the doors) NAN: These are the roads out of Myrrhane. Pick one and press Set out. Each road is a handful of fights, one after another.
- [X] `tut.hub.06` NAN: These are the roads out of Myrrhane. Every one has its door. Choose one and step through. Each road is a handful of fights, one after another.
- [X] `tut.hub.03` NAN: Whatever you bring home, the Essence, you spend here, on the stars. Every one you light makes you a little harder to kill.
- [X] `tut.hub.04` NAN: And when you want to talk, click on any of us by the fire. (laughs softly) We do love to talk.
- [X] `tut.hub.05` NAN: Forget a word? The Codex remembers for you. Now go. The outskirts first.

## 2. The first expedition

**v0.2, turn-based fights:** the old lines described fights that played themselves; they are replaced (unticked below) by these, pre-ticked so the tutorial works at once. Swap freely.

- [ ] `tut.fight.01` (old) NAN: Press Fight. You don't swing the sword yourself; your hands already know how. Watch.
- [ ] `tut.fight.02` (old) NAN: This one is yours. When it fills and glows, press it, and you strike with everything you have.
- [ ] `tut.fight.03` (old) NAN: Tired of pressing? Tick Auto, and you'll keep going on your own.

Before the first fight (points at Fight):
- [X] `tut.fight.04` NAN: Press Fight, and they'll come to you. Then it's your move, then theirs, then yours again. Nobody rushes you.
- [ ] `tut.fight.04b` NAN: Press Fight. They come, you answer. One blow at a time, like a conversation. A rude one.

When the enemies are on the field (points at the enemies). **v0.3:** enemies no longer announce their moves; only the big ones show a tell (a red glow before a heavy blow, a pale light before a heal), so the line changes:
- [ ] `tut.turn.01` (old) NAN: Look at them before you swing. Each one shows you what it means to do next. Click the one that matters most.
- [ ] `tut.turn.01b` (old) NAN: They're not clever, these things. They tell you what they'll do. Listen, and choose who falls first.
- [X] `tut.turn.04` NAN: Watch them before you swing. One that burns red is about to hit hard; one that glows pale is about to mend. Click the one that matters most.
- [ ] `tut.turn.04b` NAN: They won't tell you what they'll do. But a beast about to hit hard can't hide it; look for the red. Choose who falls first.

The action bar:
- [ ] `tut.turn.02` (old, Brace is gone) NAN: Strike, and your resolve grows. Brace when something heavy is coming. The rest you pay for.
- [X] `tut.turn.05` NAN: Strike, and your resolve grows. When one of them swings, watch the ring close, and turn the blow aside. The rest you pay for.
- [ ] `tut.turn.02b` NAN: A plain blow builds you up. Bracing saves your skin. The bigger tricks cost you.

The power orb (Resolve):
- [X] `tut.turn.03` NAN: That's your resolve, there in the chains. Fill it up, then spend it on the right head.
- [ ] `tut.turn.03b` NAN: Watch the chains fill. When they're full, you've earned something terrible. Use it.

## 3. The first gift

- [X] `tut.gift.01` NAN: A gift. Someone up there is offering you a piece of their power. Pick one, and read the cost. There is always a cost.

## 4. After meeting Brennos (first time back at the fire)

**v0.6:** a tester only found the forge and the companions late; Nan now points at both. Pre-ticked; swap freely.

Brennos (points at the hub, where he stands):
- [X] `tut.camp.01` NAN: That big man by the anvil is Brennos. Click on him and he'll forge you armor, and harden it, for Essence. Each armor belongs to one of your paths.
- [ ] `tut.camp.01b` NAN: Brennos will make you armor, if you click on him and pay him. Pick the one that suits your road.

Companions (points at the Companions link):
- [X] `tut.camp.02` NAN: And you needn't walk the roads alone. Hire a companion up there, and they'll fight at your side wherever you go.
- [ ] `tut.camp.02b` NAN: Lonely roads kill. Hire someone to walk them with you.

