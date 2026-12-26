// The whole story in one piece: every chapter's missions in order, everybody in it, everything it gives. The
// save goes by mission ids, so a new chapter is one more file here and an old save simply carries on.
import { CAST as CAST1, CHAPTER as ONE, PROPS, STORY_GEAR as GEAR1, STREETS } from './chapter1.js';
import { CAST2, CHAPTER2 as TWO, GEAR2 } from './chapter2.js';
import { CAST3, CHAPTER3 as THREE, GEAR3 } from './chapter3.js';
import { CAST4, CHAPTER4 as FOUR, GEAR4 } from './chapter4.js';
import { CAST5, CHAPTER5 as FIVE, GEAR5 } from './chapter5.js';
import { CAST6, CHAPTER6 as SIX, GEAR6 } from './chapter6.js';
import { CAST7, CHAPTER7 as SEVEN, GEAR7 } from './chapter7.js';
import { CAST8, CHAPTER8 as EIGHT, GEAR8 } from './chapter8.js';
import { CAST9, CHAPTER9 as NINE, GEAR9 } from './chapter9.js';
import { CAST10, CHAPTER10 as TEN, GEAR10 } from './chapter10.js';
import { CAST11, CHAPTER11 as ELEVEN, GEAR11 } from './chapter11.js';
import { CAST12, CHAPTER12 as TWELVE, GEAR12 } from './chapter12.js';

export { PROPS, STREETS };
export const CHAPTERS = [ONE, TWO, THREE, FOUR, FIVE, SIX, SEVEN, EIGHT, NINE, TEN, ELEVEN, TWELVE];
export const CAST = { ...CAST1 };
for (const [id, c] of Object.entries({ ...CAST2, ...CAST3, ...CAST4, ...CAST5, ...CAST6, ...CAST7, ...CAST8, ...CAST9, ...CAST12 })) CAST[id] = { ...CAST[id], ...c };
// (these two come on in more than one town: `there` adds up)
for (const C of [CAST10, CAST11]) for (const [id, c] of Object.entries(C)) CAST[id] = { ...CAST[id], ...c, there: { ...(CAST[id] && CAST[id].there), ...c.there } };
export const STORY_GEAR = [...GEAR1, ...GEAR2, ...GEAR3, ...GEAR4, ...GEAR5, ...GEAR6, ...GEAR7, ...GEAR8, ...GEAR9, ...GEAR10, ...GEAR11, ...GEAR12];
// the gear for finishing all of a chapter's side jobs
export const JOB_GEAR = { ch1: 'shoes-courier', ch2: 'deck-finch', ch3: 'hoodie-six', ch4: 'shoes-chalk', ch5: 'shoes-green', ch6: 'shoes-hydrant', ch7: 'shoes-lost', ch8: 'shoes-paint', ch9: 'hat-director', ch10: 'hat-spotter', ch11: 'hat-gauge', ch12: 'hat-moth' };
export const BOOK = {
  missions: CHAPTERS.flatMap((c) => c.missions), jobs: CHAPTERS.flatMap((c) => c.jobs), stickers: ONE.stickers, stickerGear: ONE.stickerGear,
};
export const chapterOf = (id) => CHAPTERS.find((c) => [...c.missions, ...c.jobs].some((m) => m.id === id));
