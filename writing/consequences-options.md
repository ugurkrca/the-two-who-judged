# Consequences Options v0.1: what the choices bring back

Same rules as the other options files: ticked lines are voiced. These come pre-ticked so the consequences work at once; swap, edit or untick freely and they are re-voiced. Narration (*italic*) is on screen, not voiced.

What each choice now does is in choices-armor-options.md; these are the words.

---

## 1. Act 1, the dying cultist (new choice, end of "The Whisperers")

*The cultist lies in the dust, breathing badly.*

- [X] `a1.cult.finish` AREN: Vael's right. Be quiet now.
  - (this answer adds corruption +1)
- (label) *(Let him crawl away.)* (corruption -1; Haros's gifts come a little more often from now on)

## 2. Act 3, the cultist again (only if he was let go)

*In the ashes of the temple, a man in a burned robe is waiting. Aren knows the voice.*

- [X] `a3.cultist.01` CULTIST: You let me crawl away. So I'll give you something back, boy.
- [X] `a3.cultist.02` CULTIST: The light that keeps you company? It has chosen a guard before. Ask it what happened to the last one.
- [X] `a3.cultist.03` AREN: Why tell me now?
- [X] `a3.cultist.04` CULTIST: Because the Well is listening. And it says you were worth one answer.

## 3. Act 4, Ilias learns what the light was (only if he is still at the fire)

**If Aren lied in the ashes:**
- [X] `a4.ilias.lie.01` ILIAS: I asked the Keepers what the light was. The night the temple burned.
- [X] `a4.ilias.lie.02` ILIAS: They told me. You stood in the ashes and looked me in the eye and said it was the Silence.
- [X] `a4.ilias.lie.03` AREN: I didn't know what it was either.
- [X] `a4.ilias.lie.04` ILIAS: You knew it wasn't the Silence. ...Keep your fire. I'll find my own.

*Ilias walks out of Myrrhane before dawn. He does not come back to the fire.*

**If Aren said nothing:**
- [X] `a4.ilias.kept.01` ILIAS: The Keepers told me what the light was. The night the temple burned.
- [X] `a4.ilias.kept.02` ILIAS: You never said it wasn't you. You never said it was. I hated you for that, for a while.
- [X] `a4.ilias.kept.03` ILIAS: Now I think it was the only honest thing anyone did that year.
- [X] `a4.ilias.kept.04` AREN: I still don't know what I am.
- [X] `a4.ilias.kept.05` ILIAS: Then stay by the fire until you find out. I'll keep it going.

## 4. Ilias asks for power: the two roads

**If Aren looked away** (end of the scene): *By morning, Ilias is gone. Someone saw him walking toward the old shrines.*

The side road, **The Sweeper's Sermon** (Act 4):
- [X] `a4.sermon.01` ILIAS: You had power and you wouldn't use it. They didn't hesitate.
- [X] `a4.sermon.02` ILIAS: Look at them listen, Aren. Nobody ever listened to the sweeper.
- [X] `boss.ilias.01` ILIAS: I'm not asking anymore.
- [X] `enemy.ilias.death` ILIAS: I only wanted... someone to answer.

**If Aren refused him**, Ilias keeps watch in every siege:
- [X] `siege.ilias.01` ILIAS: I'll take the east wall. Go.

## 5. The golden altar: the two roads

**If Aren untied the thief:** the thief's stall appears in the hub (no lines; a few rare gifts for Essence, one per visit, carried into the next expedition).

**If Aren let it be done**, the side road **The Gilded Village** (Act 4):
*The village has a new altar now, and a new name. They call themselves the Gilded.*

## 6. Act 4, Nan's grave (new choice, before the point of no return)

*Before the last night, Aren climbs to the olive grove where they buried Nan.*

- [X] `a4.grave.01` AREN: I'm going down to Ur-Sakkar tonight. I don't know which way I'll come back.
- [X] `a4.grave.truth` AREN: You knew. All along, whose blood I carry. I'm not angry. I just wanted you to hear me say it.
- (label) *(Leave the flowers. Say nothing.)*

The last line of each ending:
- [X] `h5.grave.truth` AREN: I told her, at the end. I think she heard.
- [X] `h5.grave.silent` AREN: I never told her. Some stories you keep for yourself.
- [X] `f5.grave.truth` AREN: Somewhere below, an old woman's grave has flowers on it. I made sure.
- [X] `f5.grave.silent` AREN: I never went back to her grave. Gods don't.

## 7. The endings remember the others

**Hero ending, if Ilias stayed:** *Up in Myrrhane, by the fire, an old sweeper tells the tale every winter.*
- [X] `h5.ilias.tale` ILIAS: There were two who judged... and a guard who sat with them in the dark.

**Fallen ending, if Ilias is gone:** *No one comes to ask him to teach. Ilias left long ago.* (replaces Ilias's "Teach me")

**Fallen ending, Theia:**
- spared: *Theia comes to the gate some evenings, grey now, and sits a while.*
- [X] `f5.theia.spared` THEIA: I kept the tale, Aren. Not yours. Hers.
- judged: *There are no Keepers in Myrrhane anymore. No one remembers what they kept.*

## 8. Vael's Answer (a gift, only if Aren asked Vael why)

Not voiced: **Vael's Answer**: "Every Judgment heals Aren for 2% of his Max HP." Flavor: *"Because you would ask," he said. "No one else ever did."*
