// What the weather does while the story is on: { rain, grey, bow } for render.js stepWeather. A picture has its own;
// skating, it is the step's, else the mission's, else the chapter's, and dry in a side job that doesn't say. Pure.
import { chapterOf } from './book.js';

const as = (rain, bow = 0) => ({ rain, grey: rain ? 1 : bow ? 0.1 : 0, bow });
// shot: the picture being shown; run: the mission being skated; next: the one that is up; how: Settings, Weather
export function storySky({ shot = null, run = null, next = null, how = 'live' }) {
  if (shot) return as(shot.rain === true ? 0.85 : shot.rain || 0, shot.bow || 0);
  const m = run ? run.m : next, st = run ? run.st : null, rain = m ? (st && st.rain) ?? m.rain ?? (m.job ? 0 : chapterOf(m.id).rain ?? 0) : 0, bow = (st && st.bow) || 0;
  return how === 'clear' ? as(0, bow) : how === 'rain' ? as(Math.max(rain, 0.85)) : as(rain, bow);
}
