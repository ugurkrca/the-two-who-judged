# Act 3–4 Options v0.1: The Slow Fall

Same rules as the other options files: tick (`- [x]`), edit freely; ticked lines are voiced. Choice lines show their corruption effect in brackets; that part is not spoken.

**Where we are:** the first seal broke, the temple fell, Nan is dead, and Vael dropped the mask: "Mourn her. Then come find me." Acts 3–4 are the slow fall. Every scene pushes Aren a little toward one brother. At the end of Act 4 comes the point of no return.

New speakers: **THEIA** (leader of the surviving Well Keepers), and letters read in **NAN**'s voice.

---

## 1. New character: Theia, the last Keeper

A woman in her forties with a burned hand, Nan's second-in-command for twenty years. She hates Aren for the Keepers he killed, and needs him anyway.

Name:
- [X] Theia
- [ ] Ismene
- [ ] Kassia

Voice:
- [X] A: Woman in her forties, hard and clipped, a soldier's voice, anger held under tight control, Mediterranean accent.
- [ ] B: Woman in her forties, low and tired, grief worn smooth, speaks quietly and expects to be obeyed.

---

## 2. Act 3, scene 1: Ashes (Myrrhane after the fall)

Aren wakes in the ruins. Ash is licking his hand.

- [X] `a3.ash.01` AREN: Ash... good boy. Where's... (beat) No. I remember.
- [ ] `a3.ash.02` AREN: The temple's gone. The square's gone. Half the city's gone.

Ilias survived, barely:
- [ ] `a3.ilias.01` ILIAS: They're dead. My mother, the priests, everyone on the north street. (beat) You were supposed to save them.
- [X] `a3.ilias.02` ILIAS: I saw the light. Right before. Your light. Was that you?

Aren's answer (choice):
- [ ] `a3.ilias.answer.truth` AREN: It was me. I opened the door that let this in. [corruption -2]
- [X] `a3.ilias.answer.lie` AREN: It wasn't me. It was the Silence. [corruption +2]

Brennos at a cold forge:
- [X] `a3.brennos.01` SMITH: First time in forty years this forge has gone out. (beat) I'll light it again. Someone has to.

---

## 3. Act 3, scene 2: The Keepers

Theia and a handful of hooded survivors find Aren in the ruins. The "Whisper Cultists" were the Well Keepers.

- [X] **Block A**
  - `a3.theia.a.01` THEIA: So you're the blade he chose. You killed eleven of mine on the road. I counted.
  - `a3.theia.a.02` AREN: You were cultists. You attacked the city.
  - `a3.theia.a.03` THEIA: We were trying to reach you before he did. Nan sent us. (beat) You didn't know. Of course you didn't. She made sure of that.
- [ ] **Block B**
  - `a3.theia.b.01` THEIA: Put the sword down. If I wanted you dead, the dog would have barked.
  - `a3.theia.b.02` THEIA: We are the Keepers of the Well. Nan was our leader. You knew her as the old woman who told you stories.
  - `a3.theia.b.03` THEIA: Every cultist you cut down on the road was one of ours. Every single one.

Aren's reaction:
- [ ] `a3.theia.react.01` AREN: No. Nan would have told me.
- [X] `a3.theia.react.02` AREN: (long pause) ...How many?

---

## 4. Act 3, scene 3: Nan's letters (read in Nan's voice)

Theia gives Aren a bundle of letters Nan wrote and never sent. They play over a dark screen, one at a time. This could be the emotional heart of Act 3.

Letter 1, the night she took him:
- [ ] `a3.letter.1a` NAN: Tonight I took a child from a burning house. His parents held the door so I could run. He has his grandmother's eyes, the ones from the sky. I will not let the light have him.
- [X] `a3.letter.1b` NAN: The Keepers chose me to hide him. I am a terrible choice. I talk too much and I cannot cook. But I will love him, and that will have to be enough.

Letter 2, the tale:
- [ ] `a3.letter.2a` NAN: I tell him the tale every night. He thinks it is a story. I am teaching him to recognize a voice from the sky before it ever speaks to him.
- [X] `a3.letter.2b` NAN: "We are only a trial. Do not follow us." I make him say it back to me. He laughs. I hope one day he remembers it and doesn't laugh.

Letter 3, the Envoy comes:
- [X] `a3.letter.3a` NAN: It found him. It saved his life, and he is grateful, and I cannot tell him the truth without losing him. So I set another plate and smile at the thing that will kill us all.
- [ ] `a3.letter.3b` NAN: I sent Theia's people to reach him on the road. If they fail, forgive them, Aren. If you hurt them, forgive yourself. You didn't know. That was my doing.

Letter 4, the last one:
- [X] `a3.letter.4a` NAN: If you are reading this, I ran out of tomorrows. Haros is not your enemy. He is your blood. Go down to him, and listen, and then choose for yourself. Not for me. Not for anyone.
- [ ] `a3.letter.4b` NAN: You were always mine first, little star. Whatever you become, you were mine first.

---

## 5. Act 3, scene 4: The Envoy's offer

Vael finds Aren alone at Nan's grave.

- [X] `a3.vael.01` VAEL: She lied to you your whole life. I have never lied to you. Not once.
- [ ] `a3.vael.02` VAEL: You read her letters. Did she ever, in any of them, ask what you wanted?
- [ ] `a3.vael.03` VAEL: The gods left. She died. The Keepers hate you. I am still here.

The offer itself (pick one):
- [ ] `a3.vael.offer.01` VAEL: Open the last seal and I will bring the gods back. And this time, they will kneel before us and answer for every prayer they ignored.
- [X] `a3.vael.offer.02` VAEL: One seal, Aren. One. And no child in this world will ever pray to an empty sky again.

Aren's answer (choice):
- [ ] `a3.vael.answer.think` AREN: I need time. [corruption +1]
- [ ] `a3.vael.answer.no` AREN: Nan died because of you. [corruption -2]
- [X] `a3.vael.answer.why` AREN: Why do you need me? You're a god. Open it yourself. [corruption 0]

Vael's reply to "Why do you need me?":
- [X] `a3.vael.why.reply` VAEL: Because the chains were forged with my brother's blood. And you, little star, are made of it.

---

## 6. Act 3, scene 5: Ilias asks

Ilias, having lost everything, asks Aren to teach him the light. This seeds the endings (he may become the one who comes asking at the end of the fallen path).

- [ ] `a3.ilias.ask.01` ILIAS: Teach me. Whatever he taught you. I don't care what it costs.
- [X] `a3.ilias.ask.02` ILIAS: You have power and you won't use it. Give it to someone who will.

Choice:
- [X] `a3.ilias.ask.refuse` AREN: No. Not this. Never this. [corruption -2]
- [ ] `a3.ilias.ask.promise` AREN: When this is over. I promise. [corruption +2]

---

## 7. Act 4, scene 1: The road back east

Aren travels east again, with Theia's Keepers and Vael both following at a distance, each pretending the other is not there.

- [ ] `a4.road.01` THEIA: He walks behind us like a sunrise that never finishes rising. My people can't sleep.
- [X] `a4.road.02` VAEL: Your new friends sharpen their knives when you sleep, Aren. I keep watch anyway.

## 8. Act 4, scene 2: The village that prays to Vael

A village on the road has built an altar to "the Envoy". They ask Aren to judge a thief they have tied to the altar. Vael wants Aren to judge.

- [ ] `a4.village.01` VILLAGER: Shining one's chosen! Judge him. He stole bread from the altar of the Envoy.
- [X] `a4.village.02` VAEL: They are asking you, Aren. Not me. Judge.

Choice:
- [X] `a4.village.mercy` AREN: Untie him. Bread is for the hungry, not for altars. [corruption -3]
- [ ] `a4.village.judge` AREN: He knew the law. Let it be done. [corruption +3]

Theia after mercy / Vael after judgment:
- [X] `a4.village.theia` THEIA: (quietly) Maybe Nan was right after all.
- [ ] `a4.village.vael` VAEL: There. Was that so hard? It gets easier.

## 9. Act 4, scene 3: The Well, again (rewritten)

Haros, one chain already broken, tells Aren the price of the hero's way. The old version's lines did not answer each other ("Nan knew" was followed by an answer to "and if I don't?"). Now it is one flowing conversation; tick ONE version, the scene plays whichever is ticked.

**Where the scene stands:** Aren has learned he is of Haros's blood (Hesper's line). Nan, his grandmother, led the Keepers and told him the tale every winter.

### Version A: grief, then the choice

- [ ] **Version A**
  - `a4.price.a.01` HAROS: You came back. With my brother's light on you, and your grandmother's eyes.
  - `a4.price.a.02` AREN: Nan. She told me your story every winter. She knew whose blood I had.
  - `a4.price.a.03` HAROS: She knew. She came down these stairs once, long before you were born, and asked me if it could be anyone else.
  - `a4.price.a.04` AREN: What did you tell her?
  - `a4.price.a.05` HAROS: The truth. To seal him again, someone of my blood must take my place in the chains. Willingly. Forever.
  - `a4.price.a.06` AREN: (beat) That's why she never let me leave the walls.
  - `a4.price.a.07` AREN: And if I don't?
  - `a4.price.a.08` HAROS: Then he opens the gate, and you stand beside him. And one day a child will come to you asking for power, and you will remember this conversation.
  - `a4.price.a.09` HAROS: I will not ask you. I am telling you so that you choose knowing everything. No one did that for me.

### Version B: anger, then the choice

- [X] **Version B**
  - `a4.price.b.01` AREN: Grandfather. You knew who I was the first time I came down these stairs.
  - `a4.price.b.02` HAROS: The moment you spoke. You have her voice when you are angry.
  - `a4.price.b.03` AREN: Nan knew too. All those stories by the fire... she was getting me ready for this.
  - `a4.price.b.04` HAROS: She was praying you would never need them.
  - `a4.price.b.05` AREN: Need them for what? Say it.
  - `a4.price.b.06` HAROS: (quietly) To seal my brother, someone of my blood must take my place in these chains. Willingly. Forever.
  - `a4.price.b.07` AREN: Me. Down here. Forever.
  - `a4.price.b.08` HAROS: Or him, up there, forever, with you at his side. I will not choose for you. No one should choose for anyone. That was his mistake, and mine.

(The old lines `a4.haros.01-04` and `a4.haros.aren.01-02` are no longer used.)

## 10. Act 4, scene 4: The point of no return

Ur-Sakkar, night. The last seal glows above the Well. Vael on one side, the stairs down on the other. This is THE choice.

- [ ] `a4.end.vael.01` VAEL: Take my hand, Aren. We were always going to end here, you and I.
- [X] `a4.end.vael.02` VAEL: Judge them. Judge the gods. Judge all of it. With me.
- [X] `a4.end.haros.01` HAROS (from below): ...Be careful.
- (sound cue, not a line) Ash whines and steps toward the stairs.

The final choice (both always offered; the Evening Star's brightness only changes how the scene is lit and what Vael says):
- [X] `a4.end.choice.down` AREN: I'm going down.
- [X] `a4.end.choice.hand` AREN: ...Show me.

---

## 11. New zones and enemies for Acts 3–4 (for review, not voiced)

| Zone | Act | Mood | New enemies | Favours |
|---|---|---|---|---|
| Myrrhane in Ashes | 3 | Ruined home, ash falling, fires | Grief-wraiths (people taken by the Silence; hollow), looters (cult-like humans) | Radiance |
| The Keepers' Hollow | 3 | Hidden caves in the hills, candles | Mistrustful Keepers (sparring, non-lethal), Silence that followed Aren | Prayer |
| The Shining Road | 4 | Villages that worship Vael, gold altars | Zealots of the Envoy (heal each other), gilded hounds | Burden |
| Ur-Sakkar Under the Seal | 4 | The old city lit by the last seal | Wardens of the seal (armored), the Unseen (stealthy) | Mixed |

## 12. Open questions
- [ ] Should Theia's Keepers become a second hub location (their hollow), or visit Myrrhane's ruins? THEY CAN COME VİSİT
- [ ] Does Brennos survive into Act 4, or do we lose him too? SURVİVES
- [ ] Should the final choice be weighted by corruption (e.g. very high corruption makes "I'm going down" harder: Aren hesitates, Vael's voice gets louder), or stay a clean free choice? LETS KEEP İT FREE BUT WE SHOULD HAVE ANOTHER USE FOR CORRUPTİON.
