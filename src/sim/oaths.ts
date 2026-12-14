// Oaths: hardships Aren swears before a road, each paid back in Essence.

export type OathId = 'iron' | 'bone' | 'bowl' | 'few';

export const OATHS: { id: OathId; name: string; text: string }[] = [
  { id: 'iron', name: 'Oath of Iron', text: 'Enemies hit 25% harder.' },
  { id: 'bone', name: 'Oath of Bone', text: 'Enemies have 25% more HP.' },
  { id: 'bowl', name: 'Oath of the Empty Bowl', text: 'No rest between stages: wounds stay open.' },
  { id: 'few', name: 'Oath of Few Gifts', text: 'Gifts come two at a time.' },
];

/** Each oath sworn: +25% Essence from the road. */
export const OATH_ESSENCE = 0.25;

export const sworn = (oaths: readonly OathId[] | undefined, id: OathId): boolean => !!oaths?.includes(id);
