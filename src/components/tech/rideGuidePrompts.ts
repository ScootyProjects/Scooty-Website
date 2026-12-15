/** The RideGuide demo's sample questions and answers. Shared with the RideGuide page; times are sample data. */

export type CardKind = 'route' | 'service' | 'leave' | 'parking';

export const PROMPTS: { id: string; text: string; reply: string; card: CardKind }[] = [
  { id: 'fastest', text: 'Fastest way to the GO station?', reply: 'Walk 2 min to a SCOOTY, ride about 8 min, and you’ll make the 9:14 train.', card: 'route' },
  { id: 'updates', text: 'Any service updates on my route?', reply: 'All clear right now.', card: 'service' },
  { id: 'leave', text: 'When should I leave?', reply: 'Leave by 8:58 to catch the 9:14 without rushing.', card: 'leave' },
  { id: 'parking', text: 'Where do I park at the station?', reply: 'Use the blue designated zone by the entrance.', card: 'parking' },
];
