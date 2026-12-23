import { QUESTIONS_PART_1 } from './questions-part1.mjs';
import { QUESTIONS_PART_2 } from './questions-part2.mjs';

export const CORE_QUESTIONS = [...QUESTIONS_PART_1, ...QUESTIONS_PART_2];

export const QUESTIONS_BY_ID = Object.fromEntries(CORE_QUESTIONS.map((q) => [q.id, q]));
