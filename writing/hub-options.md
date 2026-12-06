# Hub Options v0.1: Nan's topics, Ilias, Ash

Same rules as `script-options.md`: tick what you like (`- [x]`), edit freely. Ticked lines are voiced and wired in. A ticked **bold block** takes every line indented under it.

New speakers: **ILIAS** (temple apprentice, about 19, male; ElevenLabs refuses to design voices for minors). Ash is a dog and only makes sounds.

---

## 1. Voice casting: Ilias

- [ ] A: Teenage boy around 16, eager and quick, voice still breaking, earnest and a little breathless with admiration. Mediterranean lilt.
- [X] B: Soft-spoken young adult man around twenty, thoughtful and shy, speaks carefully as if afraid to say something foolish, warm underneath.

## 2. Names

The companion dog:
- [X] Ash
- [ ] Cinder
- [ ] Moth

The apprentice:
- [X] Ilias
- [ ] Theon
- [ ] Doros

---

## 3. Ash joins (short scene after the first Outskirts victory)

A grey stray follows Aren from the wall to Nan's door.

- [X] **Block A**
  - `ash.join.a.01` AREN: It's been following me since the wall. I don't have anything for you, dog.
  - `ash.join.a.02` NAN: It doesn't want food. Look at it. It wants someone to follow.
  - `ash.join.a.03` AREN: Then it chose badly.
  - `ash.join.a.04` NAN: Dogs don't choose badly. People do. Come in, grey one. Mind the soup.
- [ ] **Block B**
  - `ash.join.b.01` NAN: You brought a guest.
  - `ash.join.b.02` AREN: It brought itself. I tried to send it away three times.
  - `ash.join.b.03` NAN: Then it's more stubborn than you. Good. You need someone like that.

When the Envoy is near, Ash growls. First time only:
- [ ] `ash.vael.01` VAEL: Your animal does not like me.
- [ ] `ash.vael.02` VAEL: Dogs. They bark at the sun, too.
- [X] `ash.vael.03` AREN: Ash. Quiet. (beat) ...He's never done that before.

---

## 4. Talking to Nan

Clicking Nan opens a list of topics. New topics appear as the story moves; a mark shows unheard ones.

### 4.1 "Tell me the tale again." (always)
- [ ] **Block A**
  - `nan.tale.a.01` NAN: Again? You're too old for it. (beat) Sit.
  - `nan.tale.a.02` NAN: Two who judged. A woman who rose. A well. And a warning nobody listens to.
  - `nan.tale.a.03` NAN: There. The short version. The long one costs more soup.
- [X] **Block B**
  - `nan.tale.b.01` NAN: You know it better than I do by now.
  - `nan.tale.b.02` NAN: But listen to the end this time. "Whoever thinks himself high enough to judge..." You always fall asleep before that part.

### 4.2 "What do you think of the Envoy?" (after Light Descends)
- [ ] `nan.envoy.01` NAN: I think he saved your life. I'm grateful for that.
- [X] `nan.envoy.02` NAN: I think anything that shines that brightly casts a long shadow somewhere.
- [ ] `nan.envoy.03` NAN: I think he has never once asked what you want. Have you noticed?

A small choice for Aren, then Nan answers. Trusting him raises corruption a little; doubting lowers it.
- [ ] `nan.envoy.trust` AREN: I trust him. He hasn't given me a reason not to.
- [ ] `nan.envoy.trust.reply` NAN: Not yet. (beat) Eat your soup.
- [X] `nan.envoy.doubt` AREN: I don't know what he is. That's what scares me.
- [X] `nan.envoy.doubt.reply` NAN: Good. Fear keeps you asking questions.

### 4.3 "Who were my parents?" (after Home)
- [X] `nan.parents.01` NAN: Good people. Unlucky people. That's all most of us get to be.
- [ ] `nan.parents.02` NAN: Your mother had your stubborn jaw. Your father had nothing to do with your stubbornness, I promise you.
- [ ] `nan.parents.03` NAN: Not tonight, Aren. One day. I swear it on the old gods, silent or not.
- [ ] `nan.parents.04` NAN (quietly): They died keeping you hidden. Don't make it for nothing.

### 4.4 "The cultists said strange things." (after The Whisperers)
- [X] `nan.cult.01` NAN: Madmen always say strange things. That's how you know they're mad.
- [ ] `nan.cult.02` NAN: What did they say? (beat) ...No. Don't tell me. Just don't believe everything a dying man says. Or everything a living one says.
- [ ] `nan.cult.03` NAN: Did you have to kill them? (beat) Never mind. I know you did. I know.

### 4.5 "Why do you watch the star?" (when the Evening Star brightens)
- [ ] `nan.star.01` NAN: Old women watch the sky. It's cheaper than watching people.
- [ ] `nan.star.02` NAN: Because somebody should. She's been alone up there a very long time.
- [X] `nan.star.03` NAN: It's brighter than it was. Have you been taking more gifts, Aren?

### 4.6 "I went down into the Well." (after The Well)
- [ ] `nan.well.01` NAN: You did WHAT? (long pause) ...And he spoke to you.
- [X] `nan.well.02` NAN: Did he ask you for anything? (beat) No. He wouldn't. He never does.
- [ ] `nan.well.03` NAN: Forget what you heard down there. No. Don't forget it. Gods help me, I don't know which.

### 4.7 "About Ash." (after Ash joins)
- [ ] `nan.ash.01` NAN: He sleeps by my feet when you're gone. Don't tell him I let him.
- [ ] `nan.ash.02` NAN: He watches the door all day. Waiting for you. Like someone else I know.
- [X] `nan.ash.03` NAN: Animals know things. He doesn't like your shining friend. Have you noticed that?

### 4.8 "Are you sick, Nan?" (after The Envoy Returns)
- [ ] `nan.sick.01` NAN: I'm old. Old is a kind of sick that doesn't get better.
- [X] `nan.sick.02` NAN: I'm tired, little star. Just tired. Sit with me a while.
- [ ] `nan.sick.03` NAN: If something happens to me, the stone. Keep the stone. Promise.

---

## 5. Ilias, the temple apprentice

Ilias appears at Nan's fire after Aren comes home a hero (after Eastward). He admires Aren, sweeps the empty temple, and wants to matter.

### 5.1 First meeting
- [X] **Block A**
  - `ilias.meet.a.01` ILIAS: You're him. The guard from the wall. I'm Ilias. From the temple. I sweep. (beat) Mostly I sweep.
  - `ilias.meet.a.02` AREN: Someone has to.
  - `ilias.meet.a.03` ILIAS: That's what the priests say. I want to do more than that. Like you.
- [ ] **Block B**
  - `ilias.meet.b.01` ILIAS: Nan said I could wait here. I hope that's all right. I wanted to see the one the bells rang for.
  - `ilias.meet.b.02` AREN: The bells ring for the wind, too.
  - `ilias.meet.b.03` ILIAS: Not anymore. Not since you.

### 5.2 Topics
"Any news from the temple?"
- [X] `ilias.temple.01` ILIAS: The high priest prayed for three days straight. Nobody answered. He says that means the gods are listening very carefully.
- [ ] `ilias.temple.02` ILIAS: Someone left an offering at the old altar. A child's shoe. Nobody knows whose.
- [ ] `ilias.temple.03` ILIAS: The priests stopped sweeping the north altar. They say the stone is warm now. Like someone sat there.

"Do you think the gods will come back?"
- [ ] `ilias.gods.01` ILIAS: They have to. Otherwise what was all the sweeping for?
- [X] `ilias.gods.02` ILIAS: Your Envoy came back. That's one. Maybe the rest are just slow.
- [ ] `ilias.gods.03` ILIAS: I don't know. But if they don't, someone else will have to judge things. Someone has to.

"Teach me to fight." (the seed of the ending: in the fallen path he is the one who comes asking for power)
- [ ] `ilias.train.01` ILIAS: Will you teach me? Not the sword. The other thing. The light.
- [X] `ilias.train.02` ILIAS: I could carry your bag. I could hold the dog. I could learn.
- [ ] `ilias.train.03` ILIAS: One day I'll be strong enough that nobody has to sweep empty altars anymore.

Aren's answer (choice; affects nothing yet, remembered for the endings):
- [ ] `ilias.train.no` AREN: No. Go home, Ilias. This isn't a gift. It's a debt.
- [X] `ilias.train.later` AREN: Not yet. When you're older. If there's anything left to learn by then.

### 5.3 Hub barks
- [X] `ilias.bark.01` ILIAS: You're back! Was it bad? It was bad. I can tell.
- [X] `ilias.bark.02` ILIAS: Ash, sit. Sit. ...He never sits for me.
- [ ] `ilias.bark.03` ILIAS: I told the others at the temple about you. I might have made it bigger. Sorry.
- [ ] `ilias.bark.04` ILIAS: Nan gave me soup. She never gives anyone soup.
- [X] `ilias.bark.05` ILIAS (Act 2): The city's afraid again. They keep asking me if you're coming back. I say yes. Always yes.
- [X] `ilias.bark.06` ILIAS (Act 2): Your friend. The light. He looked at me today. I didn't like how.

---

## 6. Ash in play (no voice, only sounds; for reference)

- Hub: sleeps by the fire, lifts his head when Aren returns, growls when Vael appears, can be petted (click).
- Expeditions: trots beside Aren between stages, barks at the first enemy, whines when Aren is badly hurt.
- Now and then he brings something back from the city's edge: a little Essence, at most once per return.
- Story: dogs do not trust the light. Ash is calm in the Well.

---

## 7. Aren's questions (spoken when a topic is chosen)

These are the menu prompts, voiced by Aren. Untick or edit any you want changed.

- [x] `ask.nan-tale` AREN: Tell me the tale again.
- [x] `ask.nan-envoy` AREN: What do you think of the Envoy?
- [x] `ask.nan-parents` AREN: Who were my parents?
- [x] `ask.nan-cult` AREN: The cultists said strange things.
- [x] `ask.nan-star` AREN: Why do you watch the star?
- [x] `ask.nan-ash` AREN: About Ash.
- [x] `ask.nan-well` AREN: I went down into the Well.
- [x] `ask.nan-sick` AREN: Are you sick, Nan?
- [x] `ask.ilias-temple` AREN: Any news from the temple?
- [x] `ask.ilias-gods` AREN: Do you think the gods will come back?
- [x] `ask.ilias-train` AREN: You keep watching me train.
