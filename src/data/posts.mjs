import { POSTS_BUYING_1 } from './posts-buying-1.mjs';
import { POSTS_BUYING_2 } from './posts-buying-2.mjs';
import { POSTS_TECH_1 } from './posts-tech-1.mjs';
import { POSTS_TECH_2 } from './posts-tech-2.mjs';
import { POSTS_CLIENTS } from './posts-clients.mjs';
import { POSTS_AI } from './posts-ai.mjs';

export const LONG_POSTS = [
  ...POSTS_BUYING_1,
  ...POSTS_BUYING_2,
  ...POSTS_TECH_1,
  ...POSTS_TECH_2,
  ...POSTS_CLIENTS,
  ...POSTS_AI
];

export const POSTS_BY_ID = Object.fromEntries(LONG_POSTS.map((p) => [p.id, p]));

export const POSTS_BY_HOST_ROUTE = LONG_POSTS.reduce((acc, post) => {
  if (!acc[post.hostRoute]) acc[post.hostRoute] = [];
  acc[post.hostRoute].push(post);
  return acc;
}, {});
