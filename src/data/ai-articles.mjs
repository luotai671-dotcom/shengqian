import { AI_ARTICLES_1 } from './ai-articles-1.mjs';
import { AI_ARTICLES_2 } from './ai-articles-2.mjs';
import { AI_ARTICLES_3 } from './ai-articles-3.mjs';
import { AI_ARTICLES_4 } from './ai-articles-4.mjs';
import { AI_ARTICLES_5 } from './ai-articles-5.mjs';
import { AI_ARTICLES_6 } from './ai-articles-6.mjs';

export const AI_ARTICLES = [
  ...AI_ARTICLES_1,
  ...AI_ARTICLES_2,
  ...AI_ARTICLES_3,
  ...AI_ARTICLES_4,
  ...AI_ARTICLES_5,
  ...AI_ARTICLES_6
];

export const AI_ARTICLES_BY_ID = Object.fromEntries(AI_ARTICLES.map((a) => [a.id, a]));

export const AI_ARTICLES_BY_TOOL = AI_ARTICLES.reduce((acc, article) => {
  if (!acc[article.toolSlug]) acc[article.toolSlug] = [];
  acc[article.toolSlug].push(article);
  return acc;
}, {});
