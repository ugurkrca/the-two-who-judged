# Act 5 Options v0.1: The Two Paths, and the Endings

Same rules as the other options files: tick (`- [x]`), edit freely; ticked lines are voiced. Choice lines keep `[corruption n]` as data, it is not spoken.

**Where we are:** at the point of no return Aren either said **"I'm going down"** (hero path) or **"...Show me"** (fallen path). Act 5 is one act per path, each ending in a final confrontation and an ending. Each ending has two epilogue variants depending on corruption (how bright the Evening Star burns at the end).

**The mirror:** on the hero path Aren fights Vael. On the fallen path Aren fights **Hesper, the Evening Star**, his own ancestor, who comes down from the sky to stop him. She has watched the whole game in silence and speaks only here.

New speakers: **HESPER** (the Evening Star), **WANDERER** (the young woman in the hero epilogue; an adult, ElevenLabs will not voice minors).

---

## 1. Voice casting

**HESPER**
- [ ] A: Ethereal woman's voice, ageless, very calm and very sad, with a faint shimmering echo, as if speaking from far away and very close at once.
- [X] B: Warm, low woman's voice, tired after a thousand years of watching, gentle but unbending, a mother's voice more than a goddess's.

**WANDERER** (hero epilogue)
- [ ] A: Young woman in her twenties, determined and frightened, out of breath from a long climb down.
- [X] B: Young woman, quiet and curious, speaks softly in the dark as if afraid to wake something.

---

# HERO PATH

## 2. Act 5H, scene 1: Going down

Aren walks down into the Well. Ash follows him to the bottom step and sits.

- [ ] `h5.down.01` AREN: Stay, Ash. (beat) Stay. Good boy.
- [X] `h5.down.02` AREN: Brennos will feed you. Ilias will spoil you. Theia will pretend not to like you.

Haros, when Aren reaches him:
- [ ] `h5.haros.01` HAROS: You came down. Of all of them, you came down.
- [X] `h5.haros.02` HAROS: I am sorry. I am so sorry it has to be you.
- [ ] `h5.haros.03` HAROS: Hold the chain with me. We will close it together, the last time anyone has to.

## 3. Act 5H, scene 2: Vael comes

Light floods the shaft. Vael, nearly free, comes down after them.

- [ ] `h5.vael.01` VAEL: Brother. You were always so good at making other people pay for your mercy.
- [ ] `h5.vael.02` VAEL: Aren. Step away from him. You don't owe the dead anything.
- [X] `h5.vael.03` VAEL: I gave you everything. Light. Strength. A reason. And you choose a well.

Aren's answer:
- [ ] `h5.aren.answer.01` AREN: You gave me everything except a choice. This one's mine.
- [X] `h5.aren.answer.02` AREN: We are only a trial. I finally understand what that means.

Final boss: **Vael, Unbound** (in the shaft of the Well). Intro and phase lines:
- [X] `h5.boss.intro` VAEL: Then let me judge you, little star. As I should have judged all of you.
- [ ] `h5.boss.half` VAEL: You bleed like them. You were always going to bleed like them.
- [ ] `h5.boss.last` VAEL: Brother... don't let him... (the light gutters)

## 4. Act 5H, scene 3: The chains

Vael is driven back into the seal. Someone must take the chains.

- [X] `h5.chains.01` HAROS: Now. While he is weak. Give me your hand.
- [X] `h5.chains.02` AREN: Will it hurt?
- [X] `h5.chains.03` HAROS: Yes. (long pause) And then, one day, it won't.

Haros, as the chains move from him to Aren (his last words):
- [X] `h5.haros.last.01` HAROS: Grandson. (beat) I always wanted to say that once.
- [ ] `h5.haros.last.02` HAROS: Tell her... no. She knows. She's always known.
- [ ] `h5.haros.last.03` HAROS: Be careful, child. (beat) No. You were. You were careful.

The Evening Star flares once (sound and light cue, not a line).

## 5. Hero ending: epilogue

Years later. A young woman climbs down into the Well, a lantern in her hand.

- [X] `h5.epi.01` WANDERER: Hello? They said... they said there's someone down here. Someone who knows the old stories.
- [X] `h5.epi.02` AREN: (in chains, quiet and old) Come closer. The dark doesn't bite. Only stories do.
- [X] `h5.epi.03` AREN: There were two who judged...
- [X] `h5.epi.04` AREN: ...Be careful.

**Variant by corruption** (one of these plays after the epilogue):
- Low corruption, the star is dim:
  - [X] `h5.epi.low` NARRATOR: And above the city, the Evening Star rested, for the first time in a thousand years.
- High corruption, the star still burns:
  - [X] `h5.epi.high.01` VAEL: (a whisper, from inside the seal) She's young, Aren. She'd make such a good blade.
  - [X] `h5.epi.high.02` AREN: (very quietly) ...Be careful. Of me, too.

---

# FALLEN PATH

## 6. Act 5F, scene 1: The hand

Aren takes Vael's hand. Light floods into him. Ash backs away, growling, and does not follow.

- [X] `f5.hand.01` VAEL: There. Do you feel it? This is what it is to never be afraid again.
- [X] `f5.hand.02` AREN: Ash. Come. (beat) Ash?
- [X] `f5.hand.03` VAEL: Leave the animal. Animals stay. We RISE.

## 7. Act 5F, scene 2: The last Keepers

Theia and the Keepers stand on the stairs of the Well. They will not let Aren pass.

- [X] `f5.theia.01` THEIA: Nan gave her life for you. Turn around. Please. I am asking, and I have never asked you for anything.
- [X] `f5.theia.02` THEIA: Then I'll do what she couldn't.

Choice (after the Keepers are beaten):
- [ ] `f5.theia.spare` AREN: Go home, Theia. Tell them the boy from the wall is dead. [corruption -3]
- [X] `f5.theia.judge` AREN: You chose a side. So did I. [corruption +5]

Vael after each:
- [ ] `f5.theia.spare.vael` VAEL: Mercy. How quaint. It will pass.
- [X] `f5.theia.judge.vael` VAEL: Now you understand what a judge is.

## 8. Act 5F, scene 3: Haros

Aren breaks the last seal. Haros does not resist.

- [X] `f5.haros.01` HAROS: I won't fight you. I never could fight the ones I loved.
- [ ] `f5.haros.02` HAROS: Remember the child who will come to you one day. Remember this, when they do.

## 9. Act 5F, scene 4: Hesper descends (final boss)

The gate opens. The sky splits. The Evening Star comes down, and for the first time in the whole game, she speaks.

- [ ] `f5.hesper.01` HESPER: I watched you every night of your life. I watched you learn to walk.
- [X] `f5.hesper.02` HESPER: He took the word from his brother to save me. You are taking it back to damn us all.
- [ ] `f5.hesper.03` HESPER: Child of my child of my child. Stop. I am begging you, the way I begged them.

Vael, seeing her:
- [X] `f5.vael.hesper` VAEL: You. Of course it's you. You always did come down for the wrong reasons.

Final boss: **Hesper, the Evening Star**. Intro and phase lines:
- [X] `f5.boss.intro` HESPER: Then I'll do what a mother does. I'll stand in the way.
- [ ] `f5.boss.half` HESPER: I'm not trying to win. I'm trying to make you look at me.
- [ ] `f5.boss.last` HESPER: ...You have his eyes. Both of theirs. (the star goes dark)

## 10. Fallen ending: the gate

Beyond the gate, the heavens are empty. Or seem to be.

- [X] `f5.gate.01` VAEL: (a long silence) ...Empty. (beat) Then there is no one left to judge us. Only us, to judge.
- [X] `f5.gate.02` AREN: Did you know? That they were gone?
- [X] `f5.gate.03` VAEL: (a smile in his voice) Does it matter now?

Back in Myrrhane, the city kneels. Brennos does not:
- [X] `f5.brennos.01` SMITH: I made armor for that boy. I won't make it for this.

## 11. Fallen ending: epilogue

Years later. Ilias, grown, comes to Aren's throne.

- [X] `f5.epi.01` ILIAS: You said "when this is over". It's over. Teach me.
- [X] `f5.epi.02` AREN: (an old, golden voice) We are only a trial. (beat) Do not follow me.
- [X] `f5.epi.03` NARRATOR: And then he began to teach.

**Variant by corruption:**
- Lower corruption (he fell late):
  - [X] `f5.epi.low` AREN: (alone, after Ilias leaves) Nan... I'm sorry. I remembered the tale. I just didn't laugh.
- Higher corruption (he fell early and deep):
  - [X] `f5.epi.high` VAEL: Another one. Good. The world needs judges, Aren. And judges need heirs.

Final image (both variants): something moves in the empty sky. Not a line, a cue.

---

## 12. Boss lines for the Act 3–4 zones

- [X] `boss.choir.01` THE MOURNING CHOIR: We sang for them. They never sang back. Sing with us.
- [X] `boss.prophet.01` THE GILDED PROPHET: The Envoy's chosen walks among us! Kneel, or be made to kneel!
- [X] `boss.mother.01` THE HOLLOW MOTHER: Hush now. Hush. Mother lost all her children to the quiet. You will do.
- [X] `boss.theia.01` THEIA: (quietly) Nan made me promise to stop you if it came to this. I keep my promises.
- [X] `boss.warden.01` THE WARDEN OF THE SEAL: Turn back, blood of the chained. This door was shut for a reason.

---

## 13. Music briefs (Eleven Music; pick one per piece)

**Myrrhane in Ashes** (Act 3 zone)
- [X] A: The Myrrhane acoustic guitar motif played slowly and broken, with smoke-like cello drones and distant crackling. Grief, not horror.
- [ ] B: Low choir humming the town motif, out of tune, with long silences. Loopable.

**The Keepers' Hollow** (Act 3 zone)
- [ ] A: Cave ambience with dripping water, a soft frame drum and a woman humming far away. Secretive, safe, sad.
- [X] B: Single oud improvising quietly over a low drone. Hidden places, old loyalties.

**The Shining Road** (Act 4 zone)
- [X] A: Beautiful, too-bright choir and bells, major key, slowly bending out of tune. Worship turning into something wrong.
- [ ] B: Shimmering glass pads and processional drums, a hymn played slightly too fast.

**Ur-Sakkar Under the Seal** (Act 4 zone)
- [X] A: Deep, pulsing drone that rises and falls like breathing, chains clinking as percussion, a high tone straining at the top. Something about to break.
- [ ] B: Ritual drums from the first Ur-Sakkar theme, slower and heavier, with a choir that sounds afraid.

**Vael, Unbound** (hero final boss)
- [X] A: Overwhelming radiant choir and brass, majestic and terrifying, the Vael theme turned into a war hymn.
- [ ] B: Fast strings and blinding high choir, relentless, like staring into the sun.

**Hesper, the Evening Star** (fallen final boss)
- [X] A: The title lullaby (the humming woman) sung in full for the first time, slow, over a rising orchestra. Grief against power.
- [ ] B: Solo female voice and harp, fragile, steadily drowned by deep brass as the fight goes on.

**Hero ending**
- [X] A: The Myrrhane guitar motif, finally whole, with Haros's humming underneath. Quiet, resolved, bittersweet.
- [ ] B: Slow strings and a single bell, the lullaby melody fading into silence.

**Fallen ending**
- [X] A: The Vael theme played as a slow, golden, hollow anthem: triumph that sounds like grief.
- [ ] B: The Myrrhane guitar motif in a major key, perfectly in tune, which is the most unsettling version of it.

## 14. Ambience briefs (sound effects)

- [X] Myrrhane in Ashes: burning timbers, distant weeping, ash on the wind, a bell that rings once and stops.
- [X] The Keepers' Hollow: cave drips, candles, low murmuring prayers, wind at a narrow entrance.
- [X] The Shining Road: wind chimes, a crowd chanting far away, hot wind over gold.
- [X] Under the Seal: a deep hum, stone grinding, chains straining, a high whine at the edge of hearing.

## 15. Open questions

- [ ] Should the final bosses be beatable with normal play, or story fights where losing just retries the scene with a hint? lets beat them
- [ ] After an ending, should there be a New Game+ (keep the Constellation, replay with the other path)? yeah
- [ ] Ash in the fallen ending: does he stay with Brennos (as written), or wait at the Well forever? i dunno you decide
