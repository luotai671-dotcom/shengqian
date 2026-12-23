import { DEEP_REVIEWS_1 } from './deep-reviews-1.mjs';
import { DEEP_REVIEWS_2 } from './deep-reviews-2.mjs';
import { DEEP_REVIEWS_3 } from './deep-reviews-3.mjs';
import { DEEP_REVIEWS_4 } from './deep-reviews-4.mjs';
import { DEEP_REVIEWS_5 } from './deep-reviews-5.mjs';

export const DEEP_REVIEWS_BY_ID = {
  ...DEEP_REVIEWS_1,
  ...DEEP_REVIEWS_2,
  ...DEEP_REVIEWS_3,
  ...DEEP_REVIEWS_4,
  ...DEEP_REVIEWS_5
};

export const DEEP_REVIEWS_LIST = Object.entries(DEEP_REVIEWS_BY_ID).map(([id, data]) => ({
  id,
  ...data
}));
