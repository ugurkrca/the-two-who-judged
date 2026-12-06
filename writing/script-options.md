# Script Options v0.1: Prologue to the Catastrophe

How to use this file: every line or block has options marked `- [ ]`. Tick the ones you like (`- [x]`), edit freely, or write your own under "Other". Only ticked lines get voiced and wired into the game. IDs (like `pro.a.03`) become audio file names.

Scope: Prologue, Act 1, Act 2, the Catastrophe, plus all barks, reactions, hub lines, voice casting and music briefs.

Speakers: **NINE**, **VAEL**, **HAROS**, **AREN** (male), **NARRATOR**, plus minor voices.

---

## 1. Voice casting briefs

These are the descriptions fed to ElevenLabs Voice Design. Pick one per character.

**NINE**
- [X] A: Elderly woman, around 75. Warm, low and slightly hoarse, with a Mediterranean lilt. Speaks slowly like a practiced storyteller, with a teasing smile in her voice that hides steel.
- [ ] B: Old woman, dry and crackling, very intimate, as if speaking right next to a fire. Gentle but tired. Pauses often.

**VAEL**
- [X] A: Ageless male voice, smooth and resonant, calm and kind. Perfect diction. Beautiful to listen to, with a faint, cold precision underneath, as if every word was chosen in advance.
- [ ] B: Bright, warm baritone with a slight echo, like a voice heard in a temple. Gentle and fatherly at first. Capable of sudden stillness that feels dangerous.

**HAROS**
- [ ] A: Very deep, slow, gravelly male voice. Exhausted, as if he has not spoken in centuries. Quiet, never raised. Long pauses between sentences.
- [X] B: Low, cracked, almost whispered male voice. Sorrowful and plain. Sounds like a man, not a god.

**AREN** (young man, early twenties)
- [X] A: Young male voice, earnest and grounded, a little rough from soldiering. Sincere, not heroic-sounding. Can carry grief.
- [ ] B: Young male voice, quiet and controlled, speaks in short sentences. Hides feelings behind dry understatement.

**NARRATOR** (prologue frame and endings only)
- [ ] A: Use NINE for all narration. The storyteller is the narrator.
- [X] B: A separate neutral, old, androgynous voice, like a chorus from a Greek play.

---

## 2. Prologue: The Tale by the Fire

Setting: night, Myrrhane. A small fire. Children, and a boy of about eight: young Aren. NINE tells the tale. Ambience: `amb-fire-tale`.

Pick **one full version**. Each paragraph is one voice line.

### Version A: lyrical

- [ ] **Version A**
  - `pro.a.01` NINE: Come closer, little ones. Closer. The fire does not bite. Only stories do.
  - `pro.a.02` NINE: Long ago, when the gods still answered, there were two in the high heavens who watched us. Their names were Vael and Haros.
  - `pro.a.03` NINE: They watched us lie, and steal, and kill. And they grew disgusted. "Give us the right," they said to the gods, "and we will judge them."
  - `pro.a.04` NINE: And the gods said: "If you carried their hearts, you would fall as they fall." The Two laughed.
  - `pro.a.05` NINE: So they were given mortal hearts and sent down, to old Ur-Sakkar in the east, to judge.
  - `pro.a.06` NINE: They taught forbidden things. But before every lesson, they warned: "We are only a trial. Do not follow us." Nobody listened. Nobody ever listens.
  - `pro.a.07` NINE: Then a woman came before them. Her name was Hesper. One of the Two condemned her. The other... loved her.
  - `pro.a.08` NINE: To save her, he gave her the Word that opens heaven. She spoke it, and rose, and became the Evening Star.
  - `pro.a.09` NINE: There. Low in the west. See her? She still watches.
  - `pro.a.10` NINE: And the Two? The gods chained them in a well beneath Ur-Sakkar, and shut the gate behind them. Since that day, the gods have not spoken.
  - `pro.a.11` NINE: So remember. Whoever thinks himself high enough to judge others... remember the Well.
  - `pro.a.12` YOUNG AREN: Nan... is it true?
  - `pro.a.13` NINE: Every story is true, little one. That is what makes them dangerous. Now, bed.

### Version B: sparse and harsh

- [X] **Version B**
  - `pro.b.01` NINE: Sit. All of you. This one is old, and it is not kind.
  - `pro.b.02` NINE: There were two who judged. Vael and Haros. Higher than kings. Higher than priests.
  - `pro.b.03` NINE: They looked down at us and saw only filth. So the gods made them like us, and sent them down to see if they would do better.
  - `pro.b.04` NINE: They did not.
  - `pro.b.05` NINE: They taught men to make fire that eats stone, and words that stop a heart. And every time, they said: "We are only a trial. Do not follow us."
  - `pro.b.06` NINE: Men followed anyway.
  - `pro.b.07` NINE: Then came Hesper. One brother wanted her dead. The other gave her the secret of heaven. She went up, and she never came down. That is her, the bright one. The Evening Star.
  - `pro.b.08` NINE: The brothers went into a well, in chains. And the gods closed the door, and went quiet. As they are quiet now.
  - `pro.b.09` YOUNG AREN: Why did the gods stop talking?
  - `pro.b.10` NINE: Because the last time anyone listened to a voice from the sky, the world burned. Sleep now.

### Single-line alternatives (mix into either version)

The tale's final moral:
- [X] `pro.x.01` NINE: Whoever thinks himself high enough to judge others... remember the Well.
- [ ] `pro.x.02` NINE: If a light ever comes down and offers you everything, child, ask it its name.
- [ ] `pro.x.03` NINE: The ones who judge always fall the farthest.

Nan's private line after the children leave (Aren half asleep, overhears):
- [ ] `pro.x.04` NINE (quietly): Not yet. Please, not yet. Let him be a boy a little longer.
- [ ] `pro.x.05` NINE (quietly, to the star): Stop looking at him. He is mine now.
- [X] `pro.x.06` NINE (quietly): Sleep, little star-blood. Sleep while you can.

---

## 3. Act 1: Light Descends

### 3.1 The attack (Aren, now a young city guard, dying at the outer wall)

Aren's line as he falls:
- [ ] `a1.attack.01` AREN: Hold the gate... hold... the...
- [X] `a1.attack.02` AREN: Not here. Not like this.
- [ ] `a1.attack.03` AREN: Nan... I'm sorry. I'm late.

Light floods the wall. `vael-appear` SFX. Vael's **first words**, the most important line of Act 1:
- [ ] `a1.vael.first.01` VAEL: Not yet, little guard. The world still needs you.
- [ ] `a1.vael.first.02` VAEL: Be still. I have watched you for a long time.
- [ ] `a1.vael.first.03` VAEL: Rise. The gods have not forgotten Myrrhane. Not entirely.
- [X] `a1.vael.first.04` VAEL: Breathe. You will not die today. I won't allow it.

Aren, waking:
- [X] `a1.attack.04` AREN: What... are you?
- [ ] `a1.attack.05` AREN: Am I dead?

Vael's introduction:
- [X] `a1.vael.intro.01` VAEL: A messenger. The last envoy of the gods who have gone quiet. They sent me to the one who would not run.
- [ ] `a1.vael.intro.02` VAEL: You may call me the Envoy. My true name would mean little to you. Not yet.
- [ ] `a1.vael.intro.03` VAEL: I am what remains of heaven's attention. And tonight, all of it is on you.

### 3.2 The first gift (tutorial for perk choices)

- [X] `a1.gift.01` VAEL: Strength is a gift, Aren. I can give it. Choose what you need, and I will place it in your hands.
- [ ] `a1.gift.02` VAEL: Between battles, I will offer you gifts. Take one. Take what makes you whole.
- [ ] `a1.gift.03` VAEL: Every gift has a shape. Choose the one that fits the man you want to become.

Aren's reply:
- [X] `a1.gift.04` AREN: What does it cost?
- [ ] `a1.gift.05` AREN: Why me?

Vael answers "What does it cost?":
- [ ] `a1.gift.06` VAEL: Cost? Nothing you will miss.
- [X] `a1.gift.07` VAEL: Only that you use it well.
- [ ] `a1.gift.08` VAEL (a small laugh): You sound like the old stories. Let them be stories.

### 3.3 Home: Nan sees the light

Aren returns to Nan's house. A faint glow still clings to him.
- [X] `a1.nine.home.01` NINE: You're bleeding. No, you were bleeding. Where did the wound go, Aren?
- [ ] `a1.nine.home.02` NINE: You smell like a temple. Who touched you?
- [ ] `a1.nine.home.03` NINE: Sit down. Let me look at you. Your eyes... no. No, it's nothing.

Aren:
- [ ] `a1.nine.home.04` AREN: Something saved me, Nan. Something from the sky.
- [X] `a1.nine.home.05` AREN: An envoy. From the gods. They haven't left us.

Nan's reaction (she knows):
- [ ] `a1.nine.home.06` NINE: The gods. Of course. Did it tell you its name?
- [ ] `a1.nine.home.07` NINE: Remember the tale I told you. The one about the well. Do you still remember it?
- [X] `a1.nine.home.08` NINE (forced lightness): Well. Then I suppose I'll have to set another plate for heaven.

### 3.4 First Whisper Cultists (before the fight in Myrrhane Outskirts)

- [X] `a1.cult.01` CULTIST: That light on you. Do you know what it is, boy?
- [ ] `a1.cult.02` CULTIST: Step aside, guard. We are not here for you. We are here for you.
- [ ] `a1.cult.03` CULTIST: Turn back to the old woman. Ask her what she's hiding.

Vael, cutting in:
- [X] `a1.cult.04` VAEL: Don't listen. They worship the dark beneath the earth. Their words are poison.
- [ ] `a1.cult.05` VAEL: Heretics. They whisper to things that should stay buried. End this.

### 3.5 The city's hope

After clearing the Outskirts boss.
- [ ] `a1.hope.01` PRIEST: The temple bells rang on their own last night. The gods have chosen a champion.
- [X] `a1.hope.02` MARKET WOMAN: That's him. The guard who was touched by light.
- [ ] `a1.hope.03` CHILD: Are you the one from Nan's story?

Aren's answer to the child:
- [ ] `a1.hope.04` AREN: No. Nan's stories don't have happy endings.
- [X] `a1.hope.05` AREN: I'm just a guard. Go home before dark.

### 3.6 End of Act 1: Vael sends Aren east

- [X] `a1.end.01` VAEL: The Silence comes from the east. From Ur-Sakkar. Find its source, and Myrrhane will live.
- [ ] `a1.end.02` VAEL: Go east, to the old city. The rot has a root, and the root is there.

The warning about the Well:
- [ ] `a1.end.03` VAEL: One more thing. You will hear of a well. Do not go near it. Whatever speaks from it lies.
- [X] `a1.end.04` VAEL: If you find a well, walk past it. Some things are buried for a reason.
- [ ] `a1.end.05` VAEL: There is a well in Ur-Sakkar. Promise me you will not look into it. (beat) Promise me, Aren.

Nan's goodbye:
- [ ] `a1.end.06` NINE: The east. Of course it's the east. Take this. (She gives him a small smooth stone.) Hold it when you're afraid. It remembers the tale even when you don't.
- [X] `a1.end.07` NINE: Come back. Whatever you find out there, whatever it tells you. Come back to me first.
- [ ] `a1.end.08` NINE: If you find something in the dark that doesn't ask you for anything... listen to it.

---

## 4. Act 2: The Well

### 4.1 Campfire on the Road East (Vael on mortals)

- [X] `a2.road.01` VAEL: Look at them, Aren. The villages we pass. They pray to empty altars and kill each other over salt.
- [ ] `a2.road.02` VAEL: Do you ever wonder why the gods went quiet? Perhaps they grew tired of listening.
- [ ] `a2.road.03` VAEL: Mortals are strange. You know the right thing, and you do the other thing anyway.

Aren's reply:
- [X] `a2.road.04` AREN: They're scared. Scared people do terrible things.
- [ ] `a2.road.05` AREN: You saved one of us. You can't hate us that much.
- [ ] `a2.road.06` AREN: ...Sometimes I wonder that too.

Vael's response (the first crack):
- [ ] `a2.road.07` VAEL: I don't hate them. I know them. That is worse.
- [ ] `a2.road.08` VAEL: I saved you. That is different. You are different.
- [X] `a2.road.09` VAEL: Fear is not an excuse. It is an explanation. There is a difference, and only one of them matters to a judge.

### 4.2 Finding the Well

Aren alone in Ur-Sakkar. Ambience `amb-well`. A stone stairway leads down.
- [X] `a2.well.01` AREN: He told me not to come here. (beat) He also told me the gods sent him.
- [ ] `a2.well.02` AREN: Nan's stone is warm. It was cold a moment ago.
- [ ] `a2.well.03` AREN: Just a look. Then I'll go.

### 4.3 Haros (the central scene of Act 2)

A figure in chains, hanging in darkness. He does not move toward Aren.

Haros's first words:
- [ ] `a2.haros.01` HAROS: You came down. They always come down.
- [X] `a2.haros.02` HAROS: ...It has been a long time since anyone climbed these stairs.
- [ ] `a2.haros.03` HAROS: Don't be afraid. I couldn't hurt you if I wanted to. And I don't want to.

Aren:
- [ ] `a2.haros.04` AREN: You're one of them. From the tale.
- [X] `a2.haros.05` AREN: Who are you?

Haros tells his version (pick one block):

- [X] **Block A**
  - `a2.haros.tale.a.01` HAROS: I am Haros. The tale your people tell is true, mostly. They leave out the worst part.
  - `a2.haros.tale.a.02` HAROS: We did not fall because we were tempted. We fell because we were proud. We judged them. And then we became worse than them.
  - `a2.haros.tale.a.03` HAROS: I drank. I lied. I gave away a word that was not mine to give. I do not ask to be forgiven for any of it.
  - `a2.haros.tale.a.04` HAROS: My brother regrets only that he was caught.

- [ ] **Block B**
  - `a2.haros.tale.b.01` HAROS: My name is Haros. I was a judge once. A good one, I thought.
  - `a2.haros.tale.b.02` HAROS: Then I learned what it is to want something. To be hungry. To be afraid. And I understood every sinner I had ever condemned.
  - `a2.haros.tale.b.03` HAROS: Understanding did not make me better. It made me one of them.
  - `a2.haros.tale.b.04` HAROS: I deserve these chains. That is the only true thing I can give you.

Aren asks about Vael (if he connects it):
- [ ] `a2.haros.06` AREN: Your brother. Vael. Where is he?
- [X] `a2.haros.07` AREN: The other one. Is he still chained?

Haros does not answer the question. He looks at Aren a long time. The closing line, **the most important line of Act 2**:
- [ ] `a2.haros.close.01` HAROS: I see her light in your eyes. Be careful.
- [X] `a2.haros.close.02` HAROS: You have her eyes. (long pause) Be careful, child.
- [ ] `a2.haros.close.03` HAROS: Go. Go back up into the light. And be careful what you let it give you.

If Aren asks him for help:
- [X] `a2.haros.08` HAROS: I will not ask you for anything. Not even to believe me.
- [ ] `a2.haros.09` HAROS: Help is how all of this began.

### 4.4 Return: Vael has changed

Vael knows where Aren has been.
- [X] `a2.vael.change.01` VAEL: You went down. (beat) I asked one thing of you.
- [ ] `a2.vael.change.02` VAEL: You smell of the Well.
- [ ] `a2.vael.change.03` VAEL: So. He spoke to you. Did he tell you he was sorry? He always says that.

Vael's turn toward contempt and possession:
- [ ] `a2.vael.change.04` VAEL: They still pray to gods who left them. Do you see now how small they are?
- [X] `a2.vael.change.05` VAEL: You are not like them, Aren. You are like me.
- [ ] `a2.vael.change.06` VAEL: Everything you are, I gave you. Remember that before you listen to chains.
- [ ] `a2.vael.change.07` VAEL: He chose a mortal once, over his own blood. Don't make his mistake.

### 4.5 Nan's last night

Nan is sick. She almost tells Aren the truth.
- [ ] `a2.nine.last.01` NINE: Sit with me. Like when you were small. I'll tell you the tale again.
- [X] `a2.nine.last.02` NINE: There's something I should have told you. Years ago. I kept waiting for you to be ready. (beat) I think I was the one who wasn't ready.
- [ ] `a2.nine.last.03` NINE: The one who saved you. Has it ever once asked you what you want?
- [ ] `a2.nine.last.04` NINE: Your mother had the same stubborn jaw. (catches herself) ...I mean, I imagine she did.

Aren:
- [X] `a2.nine.last.05` AREN: Tell me tomorrow, Nan. Rest.
- [ ] `a2.nine.last.06` AREN: You knew. Whatever this is, you knew.

Nan's final words to him (she dies in the Catastrophe, so this is the last real conversation):
- [ ] `a2.nine.last.07` NINE: Tomorrow, then. Tomorrow I'll tell you everything.
- [X] `a2.nine.last.08` NINE: Whatever happens, little star... you were always mine first.
- [ ] `a2.nine.last.09` NINE: Promise me one thing. If you ever have to choose, choose the one who doesn't beg.

### 4.6 The Catastrophe

**The ritual.** The Silence at the gates. Vael proposes the seal.
- [X] `cat.ritual.01` VAEL: There is a way to save them. A seal. It needs blood, Aren. Yours. Only yours will do.
- [ ] `cat.ritual.02` VAEL: Give me your hand. A little blood, and the city stands for a thousand years.
- [ ] `cat.ritual.03` VAEL: Trust me one more time. Just once more.

Aren:
- [ ] `cat.ritual.04` AREN: Do it.
- [X] `cat.ritual.05` AREN: If it saves them, take it.

**The seal opens instead.** `seal-ritual` then `chains-break`. Far away, in the Well, a chain snaps.
- [X] `cat.break.01` AREN: Something's wrong. It's not closing. It's... opening.
- [ ] `cat.break.02` AREN: Vael? Vael, stop it!

**The temple falls.** `temple-collapse`. The Silence floods in. Aren finds Nan under the rubble.
- [ ] `cat.nine.01` NINE: There you are. I knew you'd come back first.
- [ ] `cat.nine.02` NINE: The stone. Keep the stone. The tale is in it. All of it.
- [X] `cat.nine.03` NINE: Don't... let him... finish the story.

Aren, holding her:
- [ ] `cat.nine.04` AREN: Nan. Nan, look at me. Stay.
- [X] `cat.nine.05` AREN: (no line, only breathing. Silence in the score.)

**Vael drops the mask.** Light and dust. The most important villain line in the game.
- [ ] `cat.vael.01` VAEL: We began with you, Aren. And we will end with you.
- [ ] `cat.vael.02` VAEL: Did you think a god would spend a thousand years watching one family for nothing?
- [ ] `cat.vael.03` VAEL: One seal remains. Only you can open it. And you will. Willingly.
- [X] `cat.vael.04` VAEL: Mourn her. Then come find me. I will be waiting, as I have always waited.
- [ ] `cat.vael.05` VAEL: My brother's blood. My brother's weakness. My brother's eyes. Let's see which of us you take after.

Aren's last line of Act 2:
- [ ] `cat.end.01` AREN: Who are you?
- [X] `cat.end.02` AREN: You were never the envoy.
- [ ] `cat.end.03` AREN: ...Vael.

---

## 5. Perk offer lines (spoken when the 1-of-3 choice appears)

One random line plays when a perk from that source is in the offer. Pick 6 to 10 per set.

### Vael, warm (Act 1)
- [X] `perk.vael.warm.01` Take it. You've earned it.
- [ ] `perk.vael.warm.02` A little more light, for the road.
- [ ] `perk.vael.warm.03` Let me carry some of this for you.
- [X] `perk.vael.warm.04` You fought well. Here.
- [X] `perk.vael.warm.05` Gifts are meant to be used, Aren.
- [X] `perk.vael.warm.06` They will see you shine.
- [X] `perk.vael.warm.07` Why struggle, when you don't have to?
- [X] `perk.vael.warm.08` I give this freely. Remember that.
- [X] `perk.vael.warm.09` Stronger. Good.
- [ ] `perk.vael.warm.10` Every hero needs a little help from above.

### Vael, cold (Act 2, after the Well)
- [X] `perk.vael.cold.01` Take it. You'll need it more than they do.
- [X] `perk.vael.cold.02` Still accepting my gifts, I see.
- [X] `perk.vael.cold.03` This is what power feels like. Get used to it.
- [X] `perk.vael.cold.04` He never gave you anything. Remember who did.
- [X] `perk.vael.cold.05` Stop hesitating. It's beneath you.
- [X] `perk.vael.cold.06` Mortals bleed. You don't have to.
- [ ] `perk.vael.cold.07` Take it. Or don't. You'll come back to me either way.
- [X] `perk.vael.cold.08` We are only a trial. (a soft laugh) Hm.
- [X] `perk.vael.cold.09` Good. Now judge them.
- [X] `perk.vael.cold.10` You are becoming what you were born to be.

### Forgotten gods (no voice; a single line of text appears)
- [ ] `perk.gods.01` *A cold altar, one candle still lit.*
- [X] `perk.gods.02` *An old prayer, carved half away.*
- [ ] `perk.gods.03` *Someone left an offering here. It is still warm.*
- [ ] `perk.gods.04` *The statue's face is gone. Its hand is still open.*
- [ ] `perk.gods.05` *No answer. But the silence feels less empty here.*

### Haros (whispers from below, only in Ur-Sakkar)
- [X] `perk.haros.01` Be careful.
- [ ] `perk.haros.02` This one has a price. All of mine do.
- [X] `perk.haros.03` I can't make you stronger. Only heavier.
- [ ] `perk.haros.04` Carry it. Or leave it. I won't ask.
- [X] `perk.haros.05` Chains teach things light never will.
- [ ] `perk.haros.06` I remember her. Take it for her.

### Aren, accepting a perk (short reactions)
- [X] `aren.accept.vael.01` AREN: ...Thank you.
- [ ] `aren.accept.vael.02` AREN: I can feel it. Like sunlight in the blood.
- [ ] `aren.accept.vael.03` AREN: Warm. Too warm.
- [ ] `aren.accept.gods.01` AREN: Someone still listens.
- [X] `aren.accept.gods.02` AREN: Old, but honest.
- [ ] `aren.accept.haros.01` AREN: Heavy. But it's mine.
- [X] `aren.accept.haros.02` AREN: I'll carry it.

---

## 6. Location barks (Aren speaks when entering a place)

### Myrrhane Outskirts
- [X] `loc.outskirts.01` AREN: The olive groves used to be green. I remember climbing these trees.
- [ ] `loc.outskirts.02` AREN: Pilgrims walking in circles. They don't even know where they're going anymore.
- [ ] `loc.outskirts.03` AREN: Quiet. Too quiet for this time of day.
- [ ] `loc.outskirts.04` AREN: The Silence got this far. Gods help the city.

### Myrrhane Temple (hub, Act 1)
- [X] `loc.temple.01` AREN: Empty altars. Priests still sweeping them, every morning.
- [ ] `loc.temple.02` AREN: Nan says the gods hide in quiet places. This place is very quiet.

### The Road East
- [X] `loc.road.01` AREN: Salt and bones. Every milestone points to Ur-Sakkar.
- [ ] `loc.road.02` AREN: Nobody comes this way anymore. Nobody who comes back.
- [ ] `loc.road.03` AREN: The wind sounds like voices. I'm sure it's just the wind.
- [ ] `loc.road.04` AREN: Nan's stone is getting warmer the farther east I go.

### Ur-Sakkar gate
- [ ] `loc.ursakkar.01` AREN: So this is where it began. It's smaller than in the story.
- [ ] `loc.ursakkar.02` AREN: The old city. Even the dust feels like it's watching.
- [X] `loc.ursakkar.03` AREN: The tale was a children's story. Then why does every street look like I've seen it before?

### The Well stairs
- [X] `loc.well.01` AREN: I can hear chains. Somewhere far down.
- [ ] `loc.well.02` AREN: He said not to come here. That's exactly why I have to.
- [ ] `loc.well.03` AREN: Cold. Like breathing in a tomb.

---

## 7. Event reactions (Aren)

### Boss appears
- [ ] `react.boss.01` AREN: That's no pilgrim.
- [ ] `react.boss.02` AREN: Big. Good. Easier to hit.
- [X] `react.boss.03` AREN: Nan, if you're praying for me, now would be the time.
- [ ] `react.boss.04` AREN: So this is what the Silence becomes when it's had enough time.

### Low health (below 25%)
- [X] `react.lowhp.01` AREN: Not yet...
- [ ] `react.lowhp.02` AREN: Still standing. Barely.
- [ ] `react.lowhp.03` AREN: I've had worse. I think.
- [ ] `react.lowhp.04` AREN: Stay up, Aren. Stay up.

### Getting hit (spoken; rare, about 1 in 8 hits, so they stay special)
Non-verbal grunts and gasps are already in the game as sound effects. These are the occasional spoken reactions on top.
- [X] `react.hit.01` AREN: Is that all?
- [ ] `react.hit.02` AREN: Ugh... felt that.
- [X] `react.hit.03` AREN: Careless. Stupid.
- [ ] `react.hit.04` AREN: Again? Fine.
- [ ] `react.hit.05` AREN: Hit harder.
- [ ] `react.hit.06` AREN: That's going to scar.
- [ ] `react.hit.07` AREN: Nan's going to kill me.
- [X] `react.hit.08` AREN: Gods...!

### Landing a strong blow (spoken; rare)
- [ ] `react.strike.01` AREN: Down!
- [ ] `react.strike.02` AREN: Not today.
- [X] `react.strike.03` AREN: For Myrrhane.
- [X] `react.strike.04` AREN: Back into the dark.

### Victory (zone cleared)
- [ ] `react.win.01` AREN: Quiet again. For now.
- [ ] `react.win.02` AREN: One more night for Myrrhane.
- [X] `react.win.03` AREN: It's done. Let's go home.

### Defeat
- [X] `react.lose.01` AREN: Not... enough...
- [X] `react.lose.02` AREN: I'm sorry, Nan.
- [ ] `react.lose.03` AREN: Next time.

### Critical hit or "judgment" execution (rare, so it doesn't get annoying)
- [ ] `react.judge.01` AREN: Judged.
- [X] `react.judge.02` AREN: Stay down.
- [ ] `react.judge.03` AREN: ...Did I decide that, or did the light?

### The Evening Star grows brighter (after Act 2 only; Aren starts noticing)
- [X] `react.star.up.01` AREN: That star again. It's brighter tonight.
- [ ] `react.star.up.02` AREN: Is it watching me, or am I watching it?
- [ ] `react.star.up.03` AREN: Nan said she still watches. I didn't believe her.

### The Evening Star dims
- [X] `react.star.down.01` AREN: The star's fainter. Strange. I feel lighter.
- [ ] `react.star.down.02` AREN: Hardly see her tonight.

### Returning home with offline gains (first line on open)
- [X] `react.welcome.01` AREN: The patrols held while I was gone.
- [ ] `react.welcome.02` AREN: Back again. The Silence didn't wait for me.

---

## 8. Enemy barks

### Whisper Cultist death lines (Act 1; they seem mad, but are true)
- [X] `enemy.cult.death.01` The Well... didn't he tell you?
- [x] `enemy.cult.death.02` She hid you well. Not well enough.
- [ ] `enemy.cult.death.03` Ask him... his real name...
- [X] `enemy.cult.death.04` We were... protecting you...
- [x] `enemy.cult.death.05` Go down. Listen to him. Not to the light.
- [ ] `enemy.cult.death.06` The star... is your mother's... mother's...
- [ ] `enemy.cult.death.07` Nan... forgive us... we failed...

### Whisper Cultist battle cries
- [ ] `enemy.cult.cry.01` Put out the light!
- [ ] `enemy.cult.cry.02` It's using you, boy!
- [X] `enemy.cult.cry.03` For the Keepers!
- [X] `enemy.cult.cry.04` Don't let him reach the Well!

### Silence creatures (whispers, half-heard)
- [X] `enemy.silence.01` ...so quiet... so quiet...
- [ ] `enemy.silence.02` ...no one answers...
- [X] `enemy.silence.03` ...we prayed... we prayed...
- [ ] `enemy.silence.04` ...cold... where did they go...

### Boss intros
- [X] `boss.husk.01` THE TEMPLE HUSK: The bells... the bells rang for you... not for us...
- [X] `boss.colossus.01` THE SALT COLOSSUS: Turn back. The east remembers what you are.
- [ ] `boss.lapis.01` THE LAPIS JUDGE: Another one with her eyes. Kneel, and be weighed.
- [X] `boss.lapis.02` THE LAPIS JUDGE: I judged this city for a thousand years. Now I judge you.

---

## 9. Hub lines: Nan (Myrrhane, Acts 1 and 2)

Nan greets Aren when he returns from an expedition. Lines unlock by progress and by the star.

### General
- [X] `hub.nine.01` NINE: You're late. The soup isn't.
- [X] `hub.nine.02` NINE: Sit. Eat. Then lie to me about how easy it was.
- [ ] `hub.nine.03` NINE: Every time you come back, I count your fingers.
- [ ] `hub.nine.04` NINE: The neighbors call you a hero now. I call you a boy who forgets his scarf.
- [X] `hub.nine.05` NINE: You walk like your shoulders are heavier. Are they?

### After a defeat
- [X] `hub.nine.lose.01` NINE: You came back. That's the only victory I care about.
- [X] `hub.nine.lose.02` NINE: Falling is allowed. Staying down is not.

### When the star is brighter (corruption rising)
- [ ] `hub.nine.star.01` NINE: You're glowing, Aren. I don't like it.
- [X] `hub.nine.star.02` NINE: Did it give you something again? You always come back a little less... you.
- [X] `hub.nine.star.03` NINE (to herself, at the window): Too bright. Too soon.

### When Aren chose gifts from the gods or Haros
- [X] `hub.nine.clean.01` NINE: You smell like old incense. Good.
- [X] `hub.nine.clean.02` NINE: Something in you is quieter today. Keep it that way.

### Act 2 only
- [X] `hub.nine.a2.01` NINE: You went to the old city. I can see it on you. What did you find?
- [ ] `hub.nine.a2.02` NINE: Did anything down there... speak to you?
- [X] `hub.nine.a2.03` NINE: I'm tired, Aren. Not sick. Just tired of waiting for the story to end.

---

## 10. Hub lines: Vael (appears beside Aren in Myrrhane)

### Act 1 (warm)
- [X] `hub.vael.a1.01` VAEL: The city sleeps safer tonight. Because of you.
- [ ] `hub.vael.a1.02` VAEL: The old woman watches me as if I might steal the silverware.
- [ ] `hub.vael.a1.03` VAEL: Rest. Tomorrow we push the Silence back again.
- [X] `hub.vael.a1.04` VAEL: You could be so much more than a guard, Aren.

### Act 2 (cold)
- [X] `hub.vael.a2.01` VAEL: The old woman is dying. Mortals do that. Don't let it slow you down.
- [X] `hub.vael.a2.02` VAEL: Every day they look at you, they look a little less at me. Interesting.
- [ ] `hub.vael.a2.03` VAEL: You've been quiet since the Well. Thinking is dangerous for heroes.
- [ ] `hub.vael.a2.04` VAEL: Soon. Soon, you'll understand everything.

---

## 11. Music briefs (for Eleven Music or a composer)

Important: we describe a mood and instrumentation, never a specific existing track. Before generating, the Eleven Music license must be checked for game use on the Pro plan.

### Myrrhane town theme (the "home" piece; acoustic guitar)
- [X] A: Slow, melancholic solo acoustic guitar in a minor key, fingerpicked, intimate and slightly out of tune, with a faint low drone and distant wind. A dying town at dusk that still feels like home. Loopable, 2 minutes, no percussion.
- [ ] B: Nylon-string guitar and a soft lyre answering each other, Mediterranean minor mode, sparse and sad, a quiet cello entering halfway. Warm but grieving. Loopable, 2 minutes.
- [ ] C: Solo acoustic guitar with long pauses and natural room reverb, a simple four-note motif that repeats and slowly decays, like someone playing alone after everyone left. Loopable.

### Title theme
- [X] A: A single female voice humming a lullaby over a low string drone, joined by a high shimmering tone like starlight. Haunting, slow, 90 seconds.
- [ ] B: Low choir and a solo duduk, ancient and mournful, building slightly and fading back to silence.

### Road East
- [ ] A: Dry desert ambience with a slow frame drum, an oud playing a sparse lonely melody, and wind. Tense and empty.
- [X] B: Low drone, distant metallic percussion, occasional ney flute phrases. Feels like walking into the past.

### Ur-Sakkar
- [X] A: Dark ritual music: deep male chant, low drums, dissonant brass swells, ancient and oppressive.
- [ ] B: Minimal dark ambient: sub-bass drones, distant chanting, metallic scrapes, no melody.

### The Well
- [X] A: Near-silence. A slow low cello note, water drips, and a single high tone that comes and goes. Sorrowful, not scary.
- [ ] B: A broken lyre melody played very slowly, echoing as if from far below.

### Vael's theme
- [ ] A: Beautiful, radiant choir and harp in a major key, with a single dissonant note hidden in each phrase that slowly grows louder over the piece.
- [X] B: Glassy synth pads and a boy soprano, angelic and slightly too perfect, cold underneath.

### Haros's theme
- [ ] A: Solo cello, low and slow, a simple lament. Chains rattle softly as percussion.
- [X] B: A deep male voice humming without words over a drone. Tired and kind.

### Combat
- [ ] A: Driving low taiko and frame drums with harsh strings, dark and relentless, loopable 60 seconds.
- [X] B: Restrained: low pulse, ticking percussion, rising tension without melody, so it can play under long idle sessions without tiring the ear.

### Catastrophe
- [X] A: Full choir and orchestra collapsing into silence, then a single acoustic guitar playing the Myrrhane motif, broken.
- [ ] B: No music during the collapse. Only sound. Then Nan's lullaby hummed by a fading voice.

---

## 12. Open questions for this script

- [X] Should Aren speak during combat at all, or only in scenes and locations?
- [ ] Should Haros's perk whispers be voiced, or text only to keep him rare?
- [X] Do we voice the Forgotten gods lines with a narrator, or keep them as silent text?
