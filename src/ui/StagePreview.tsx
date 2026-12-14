import { useEffect, useRef } from 'react';
import { CombatStage, type CombatStageApi } from './CombatStage';
import { HubScene } from './HubScene';
import { getScene } from './lines';
import { StoryBackdrop } from './StoryBackdrop';

/** Dev-only preview of every zone's combat strip: open /?stagePreview */
const SETUPS: [string, string[], number][] = [
  ['myrrhane-outskirts', ['hollowed-pilgrim', 'silence-hound', 'whisper-cultist'], 0],
  ['road-east', ['salt-colossus'], 2],
  ['ur-sakkar', ['mudbrick-revenant', 'keeper-of-the-steps', 'lapis-judge'], 4],
  ['ashes', ['grief-wraith', 'ember-hound'], 2],
  ['the-gate', ['hesper'], 4],
  ['wells-stair', ['chained-dead', 'judge-bones', 'door-warden'], 2],
  ['ashes', ['grief-wraith', 'ember-hound', 'ash-looter', 'ember-hound'], 2],
  ['road-east', ['salt-colossus'], 2],
  ['ur-sakkar', ['lapis-judge'], 2],
  ['keepers-hollow', ['hollow-mother'], 2],
  ['gilded-village', ['gilded-prophet'], 2],
  ['under-seal', ['seal-warden'], 2],
  ['sweepers-sermon', ['mourning-choir'], 2],
];

function One({ zone, enemies, star }: { zone: string; enemies: string[]; star: number }) {
  const ref = useRef<CombatStageApi>(null);
  useEffect(() => {
    const t1 = setTimeout(() => ref.current?.spawn(enemies), 600);
    const t2 = setTimeout(() => ref.current?.heroStrike(true, 24, 3), 2200);
    const t3 = setTimeout(() => ref.current?.judgment(88), 3400);
    const t4 = setTimeout(() => ref.current?.danger(0.1), 600);
    const t5 = setTimeout(() => ref.current?.unchain(140), 5200);
    const t6 = setTimeout(() => ref.current?.prayer(0, 0, 40), 7600);
    const t7 = setTimeout(() => ref.current?.ability('steady-strike', 50), 9400);
    const t8 = setTimeout(() => ref.current?.ability('shield-bash', 20), 11600);
    const t9 = setTimeout(() => ref.current?.ability('dawn-spear', 0), 13800);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
      clearTimeout(t4);
      clearTimeout(t5);
      clearTimeout(t6);
      clearTimeout(t7);
      clearTimeout(t8);
      clearTimeout(t9);
    };
  }, [enemies]);
  return <CombatStage ref={ref} zoneId={zone} starLevel={star} mode="fight" mercId="spear" />;
}

/** Every story scene at a telling moment: open /?scenePreview */
const SCENE_SHOTS: [string, string][] = [
  ['prologue', 'pro.b.02'],
  ['a1-light', 'a1.vael.intro.01'],
  ['a1-cult', 'a1.cult.01'],
  ['a1-home', 'a1.nine.home.01'],
  ['a1-end', 'a1.hope.02'],
  ['a2-road', 'a2.road.01'],
  ['a2-haros', 'a2.haros.tale.a.02'],
  ['a2-change', 'a2.vael.change.05'],
  ['a2-catastrophe', 'a2.nine.last.02'],
  ['a2-catastrophe', 'cat.break.01'],
  ['a2-catastrophe', 'cat.nine.03'],
  ['a2-catastrophe', 'cat.vael.04'],
  ['ash-join', 'ash.join.a.02'],
  ['ilias-meet', 'ilias.meet.a.01'],
  ['a3-ashes', 'a3.ilias.02'],
  ['a3-keepers', 'a3.theia.a.01'],
  ['a3-letters', 'a3.letter.2b'],
  ['a3-vael', 'a3.vael.01'],
  ['a4-village', 'a4.village.02'],
  ['a4-end', 'a4.end.vael.02'],
  ['f5-hesper', 'f5.hesper.02'],
  ['h5-chains', 'h5.chains.01'],
  ['f5-haros', '#0'],
  ['f5-haros', 'f5.haros.01'],
  ['f5-end', 'f5.gate.01'],
  ['f5-end', 'f5.brennos.01'],
  ['f5-end', '#6'],
  ['f5-end', 'f5.epi.01'],
  ['f5-end', '#13'],
  ['cold-open', 'co.vael.01'],
  ['cold-open', 'co.gods.01'],
  ['cold-open', '#13'],
  ['a2-haros', '#9'],
  ['a2-haros', '#13'],
  ['a2-haros', '#20'],
  ['a2-haros', '#23'],
  ['a2-haros', '#25'],
  ['a2-haros', '#26'],
  ['h5-chains', '#8'],
  ['h5-chains', '#8'],
];

export function ScenePreview() {
  return (
    <div className="preview-grid">
      {SCENE_SHOTS.map(([id, line], i) => {
        const only = new URLSearchParams(location.search).get('only');
        if (only && !only.split(',').includes(String(i))) return null;
        const scene = getScene(id)!;
        // a line id, or '#n' for a step without a line
        const step = line.startsWith('#') ? Number(line.slice(1)) : scene.steps.findIndex((st) => st.line === line);
        return <StoryBackdrop key={i} scene={scene} step={step} />;
      })}
    </div>
  );
}

export function StagePreview() {
  // ?stagePreview&zone=<id> shows just that zone's strip
  const zoneOnly = new URLSearchParams(location.search).get('zone');
  return (
    <div className="app">
      {!zoneOnly && <HubScene starLevel={1} speaker="NINE" frail={false} onNanClick={() => {}} />}
      {!zoneOnly && <HubScene starLevel={3} speaker="VAEL" frail onNanClick={() => {}} />}
      {SETUPS.filter(([z]) => !zoneOnly || zoneOnly === z).map(([zone, enemies, star]) => (
        <One key={zone + enemies.join()} zone={zone} enemies={enemies} star={star} />
      ))}
    </div>
  );
}

/**
 * One ability, worn armor and all: /?abilityPreview&ab=<id>&armor=<id>&legend=1&zone=<id>
 * (dev only; for checking effects one by one)
 */
export function AbilityPreview() {
  const q = new URLSearchParams(location.search);
  const ab = q.get('ab') ?? 'steady-strike';
  const zone = q.get('zone') ?? 'ur-sakkar';
  const ref = useRef<CombatStageApi>(null);
  useEffect(() => {
    const t1 = setTimeout(() => ref.current?.spawn(['mudbrick-revenant', 'keeper-of-the-steps', 'whisper-warden']), 400);
    const t2 = setTimeout(() => {
      const s = ref.current;
      if (!s) return;
      s.focus(0);
      s.ability(ab, 42);
      if (ab === 'drag-forward') setTimeout(() => s.drag(2, 0), 300);
      if (ab === 'chain-storm') [0, 1, 2].forEach((i) => setTimeout(() => (s.focus(i), s.unchain(30)), 300 + i * 120));
      if (ab === 'sunlance') setTimeout(() => (s.focus(1), s.judgment(18)), 260);
      if (ab === 'hymn-of-mending') setTimeout(() => s.prayer(12, 0, 0), 500);
      if (ab === 'windup') s.windup(0, true, 700, 476);
      if (ab === 'windup-violet') s.windup(0, true, 700, 476, { unblockable: true });
      if (ab === 'windup-feint') s.windup(0, false, 550, 300, { pauseAt: 275, pause: 400 });
    }, 2200);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, [ab]);
  return (
    <div style={{ width: 1280 }}>
      <CombatStage ref={ref} zoneId={zone} starLevel={1} mode="fight" armorId={q.get('armor')} armorLegendary={q.get('legend') === '1'} />
    </div>
  );
}
