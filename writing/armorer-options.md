# Armorer Options v0.1

Same rules as the other options files: tick (`- [x]`), edit freely; ticked lines are voiced. Speaker key: **SMITH**.

The armorer is Myrrhane's old smith. He forged the temple guard's armor for forty years and has known Nan since they were young. Since the gods went quiet he melts temple bronze into armor: "If the gods won't protect anyone, their bronze can."

---

## 1. Name

- [ ] Doros
- [X] Brennos
- [ ] Kallias
- [ ] Old Teukros

## 2. Voice casting

- [X] A: Gruff old man, around 65, deep and gravelly, a smoker's rasp, few words, dry humor, a big man used to shouting over a forge.
- [ ] B: Weathered old craftsman, around 70, slow and warm, Mediterranean accent, speaks like he is weighing every word on an anvil.

---

## 3. First meeting (scene)

Aren comes home to find the smith drinking by Nan's fire.

- [X] **Block A**
  - `smith.meet.a.01` SMITH: So this is the boy the bells rang for. You're shorter than they say.
  - `smith.meet.a.02` AREN: And you are?
  - `smith.meet.a.03` SMITH: The man who made the armor you lost on the wall. Nan says you need new. Nan is usually right.
  - `smith.meet.a.04` SMITH: Come by the forge. Bring Essence. Bring nothing shiny from that friend of yours.
- [ ] **Block B**
  - `smith.meet.b.01` SMITH: Sit. No, there. That's my stool you're looking at.
  - `smith.meet.b.02` SMITH: I've dressed every guard of this city for forty years. Buried most of them, too.
  - `smith.meet.b.03` SMITH: You I'd rather not bury. Come to the forge.

---

## 4. Presenting each armor (when it unlocks)

**Guard's Cuirass**
- [ ] `smith.cuirass.01` SMITH: Your old cuirass. I beat the dents out. Most of them were yours.
- [X] `smith.cuirass.02` SMITH: Plain steel. It won't shine. It won't lie to you either.

**Gilded Mail** (Radiance; wearing it slowly raises corruption)
- [ ] `smith.gilded.01` SMITH: Your friend left gold on my anvil. Said to make you something worthy. (beat) I don't like it.
- [X] `smith.gilded.02` SMITH: It's the finest thing I've ever made, and I'd like it out of my shop.

**Temple Bronze** (Prayer)
- [ ] `smith.bronze.01` SMITH: The temple bells. They stopped ringing, so I stopped asking permission.
- [X] `smith.bronze.02` SMITH: Bronze that heard a thousand prayers. Maybe it remembers a few.

**Penitent's Links** (Burden; wearing it slowly lowers corruption)
- [ ] `smith.links.01` SMITH: Where did you get chain like this? (long pause) Don't tell me. I don't want to know.
- [X] `smith.links.02` SMITH: Heavy. Heavier than iron should be. Wear it anyway.

## 5. Choosing an engraving

When Aren picks one of the two engravings:
- [X] `smith.engrave.01` SMITH: Good choice. Or a bad one. Steel doesn't care.
- [ ] `smith.engrave.02` SMITH: Hold still. This is the part that matters.
- [ ] `smith.engrave.03` SMITH: There. Now it's yours, not mine.

Re-engraving (costs Essence):
- [X] `smith.reforge.01` SMITH: Changed your mind? Steel forgives. I charge.

## 6. Talking to the smith

"Who are you, really?"
- [X] `smith.who.01` SMITH: A man who makes things that keep other men alive. Not enough of them.
- [ ] `smith.who.02` SMITH: I courted Nan, once. She said I smelled of coal. She was right.

"What do you think of the Envoy?"
- [ ] `smith.envoy.01` SMITH: Anything that pays in gold wants something worth more than gold.
- [X] `smith.envoy.02` SMITH: He walks into my forge and the fire leans away from him. Fire knows.

"What happened to the temple?" (Act 2)
- [X] `smith.temple.01` SMITH: The priests sold me the bells for bread. That's what happened.

## 7. Barks (homecoming, hammering, petting Ash)
- [X] `smith.bark.01` SMITH: Still in one piece. My armor or your luck?
- [ ] `smith.bark.02` SMITH: That dog keeps stealing my rags.
- [ ] `smith.bark.03` SMITH: Bring me something to work with. Anything but gold.
- [X] `smith.bark.04` SMITH (Act 2): The forge is the only warm thing left in this city.

---

## 8. The armors and their engravings (mechanics, for review)

| Armor | Unlocks | Base | Engraving A | Engraving B |
|---|---|---|---|---|
| Guard's Cuirass | Meeting the smith | +2 Armor | Hold the Line: the first hit each stage deals no damage | Quick Step: +8% crit chance |
| Gilded Mail | Outskirts cleared | +15 Max HP; +1 corruption per expedition | Sunlit: each Judgment grants 6 Ward | Blinding: Judgment needs one mark fewer |
| Temple Bronze | Road East cleared | +2 Armor, +10 Max HP | Bell's Echo: prayers grant 6 Ward | Old Litany: prayers heal 3% more |
| Penitent's Links | After the Well | +3 Armor, -10 Max HP; -1 corruption per expedition | Bound: start each stage with 3 Burden | Shared Weight: Unchain heals 1% Max HP per Burden |

Forging costs Essence (40 / 90 / 140 / 140). Re-engraving costs 30.

## 9. Aren's questions (spoken when a topic is chosen)

- [x] `ask.smith-who` AREN: Who are you, really?
- [x] `ask.smith-envoy` AREN: What do you think of the Envoy?
- [x] `ask.smith-temple` AREN: What happened to the temple?
