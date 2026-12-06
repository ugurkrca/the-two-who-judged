/** Short explanations of game terms, shown in tooltips and the Codex. */
export const GLOSSARY: { term: string; text: string }[] = [
  { term: 'Power', text: 'Damage of a normal hit. Most abilities and path effects scale with it.' },
  { term: 'Max HP', text: 'Aren\'s health. Between stages he recovers 20% of it by the fire.' },
  { term: 'Armor', text: 'Flat damage removed from every hit Aren takes. Enemies can have armor too.' },
  { term: 'Ward', text: 'A temporary shield that soaks damage before HP. It refills at the start of every stage; prayers can add more mid-fight.' },
  { term: 'Crit', text: 'A chance for a hit to deal extra damage (1.5x by default). On the Radiance path a crit leaves two marks.' },
  { term: 'Radiance', text: 'The Envoy\'s path. Each hit leaves a golden mark on the enemy. When the marks reach the threshold (5), Judgment falls.' },
  { term: 'Judgment', text: 'A pillar of light for 3x+ Power. It ignores armor, hits hollow creatures harder, and blinds the enemy so it loses its next strike.' },
  { term: 'Burden', text: 'Haros\'s path. Every hit Aren takes adds one Burden (the chains around him). Each Burden blocks 4% of damage. At the cap (10) he Unchains.' },
  { term: 'Unchain', text: 'The chains break loose onto the enemy for Burden x Power damage. Aren keeps 4 Burden afterwards.' },
  { term: 'Prayer', text: 'The old gods\' path. Every few rounds (4 by default) a prayer answers: it heals, and gifts can add Ward or a smiting bolt.' },
  { term: 'Embers', text: 'A gift of the Envoy. Aren\'s hits (or Judgment) leave Embers on an enemy. Every round each Ember burns for a little damage, ignoring armor, then one goes out.' },
  { term: 'Riposte', text: 'A gift of Haros. When an enemy strikes Aren, there is a chance he strikes straight back.' },
  { term: 'Omen', text: 'A gift of the old gods. Every few of Aren\'s strikes (5 by default), thunder falls on every enemy at once, ignoring armor.' },
  { term: 'Steel', text: 'Aren\'s own path: no god\'s gift, only training and memory. Its gifts block blows with a shield, build momentum with strikes in a row, strip enemy armor, or give a second wind. It never moves the Evening Star.' },
  { term: 'Block', text: 'A chance to turn a blow aside completely with the shield.' },
  { term: 'Momentum', text: 'Each strike makes the next one harder, up to a limit. A heavy blow (over 20% of Max HP at once) breaks the rhythm.' },
  { term: 'Entwined gift', text: 'A rare gift that only appears once you carry gifts from two different paths in the same expedition. It ties the two mechanics together, like Burning Chains (Radiance and Burden). Some need a gift of a particular kind first, such as Embers, Riposte or an Omen.' },
  { term: 'Gift costs', text: 'Most gifts carry a small cost, shown on the card. Collecting everything has a price; a focused path pays it back through path bonuses.' },
  { term: 'Ability', text: 'One active skill per expedition, chosen from the Constellation branches you have lit. Press it during a fight; it then needs a few rounds to return.' },
  { term: 'Corruption', text: 'A hidden measure of how far Aren has fallen. The Envoy\'s gifts and Radiance stars raise it; Haros\'s lower it. The Evening Star shows it. The brighter it burns, the harder Judgment falls and the more often the Envoy offers gifts; while it is dim, Unchain hits harder.' },
  { term: 'Essence', text: 'Earned only by fighting: every expedition pays, more for a victory. Spent on Constellation stars, armor and its tempering.' },
];

export const glossaryText = (term: string) => GLOSSARY.find((g) => g.term === term)?.text ?? '';
