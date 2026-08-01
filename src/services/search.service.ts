import { Prisma } from '@prisma/client';
import prisma from '../../prisma/prisma-client';
import profileMapper from '../utils/profile.utils';

const buildSearchQuery = (term: string): Prisma.ArticleWhereInput => ({
  OR: [
    {
      title: {
        contains: term,
        mode: 'insensitive',
      },
    },
    {
      body: {
        contains: term,
        mode: 'insensitive',
      },
    },
  ],
});

export const searchArticles = async (
  term: string,
  offset?: number,
  limit?: number,
  username?: string,
) => {
  const where = buildSearchQuery(term);

  const articlesCount = await prisma.article.count({ where });

  const articles = await prisma.article.findMany({
    where,
    orderBy: {
      createdAt: 'desc',
    },
    skip: offset || 0,
    take: limit || 10,
    include: {
      tagList: {
        select: {
          name: true,
        },
      },
      author: {
        select: {
          username: true,
          bio: true,
          image: true,
          followedBy: true,
        },
      },
      favoritedBy: true,
      _count: {
        select: {
          favoritedBy: true,
        },
      },
    },
  });

  return {
    articles: articles.map(({ authorId, id, _count, favoritedBy, ...article }) => ({
      ...article,
      author: profileMapper(article.author, username),
      tagList: article.tagList.map(tag => tag.name),
      favoritesCount: _count?.favoritedBy,
      favorited: favoritedBy.some(item => item.username === username),
    })),
    articlesCount,
  };
};

export const searchArticleTitles = async (term: string, limit?: number): Promise<string[]> => {
  const articles = await prisma.article.findMany({
    where: {
      title: {
        contains: term,
        mode: 'insensitive',
      },
    },
    orderBy: {
      createdAt: 'desc',
    },
    take: limit || 5,
    select: {
      title: true,
    },
  });

  return articles.map(article => article.title);
};

export default searchArticles;
