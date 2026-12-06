import { useEffect, useRef } from 'react';
import { CombatStage, type CombatStageApi } from './CombatStage';

/** Dev-only preview of every zone's combat strip: open /?stagePreview */
const SETUPS: [string, string[], number][] = [
  ['myrrhane-outskirts', ['hollowed-pilgrim', 'silence-hound', 'whisper-cultist'], 0],
  ['road-east', ['salt-colossus'], 2],
  ['ur-sakkar', ['mudbrick-revenant', 'keeper-of-the-steps', 'lapis-judge'], 4],
];

function One({ zone, enemies, star }: { zone: string; enemies: string[]; star: number }) {
  const ref = useRef<CombatStageApi>(null);
  useEffect(() => {
    const t1 = setTimeout(() => ref.current?.spawn(enemies), 600);
    const t2 = setTimeout(() => ref.current?.heroStrike(true, 24), 2200);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, [enemies]);
  return <CombatStage ref={ref} zoneId={zone} starLevel={star} mode="fight" />;
}

export function StagePreview() {
  return (
    <div className="app">
      {SETUPS.map(([zone, enemies, star]) => (
        <One key={zone} zone={zone} enemies={enemies} star={star} />
      ))}
    </div>
  );
}
