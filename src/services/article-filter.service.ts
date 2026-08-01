import { Prisma } from '@prisma/client';

export const buildTagFilter = (tag: string): Prisma.ArticleWhereInput => ({
  tagList: {
    some: {
      name: {
        equals: tag,
      },
    },
  },
});

export const buildArticleFilters = (
  query: any,
  username: string | undefined,
): Prisma.ArticleWhereInput[] => {
  const filters: Prisma.ArticleWhereInput[] = [];
  const orAuthorQuery: Prisma.UserWhereInput[] = [];
  const andAuthorQuery: Prisma.UserWhereInput[] = [];

  if (username) {
    orAuthorQuery.push({
      username: {
        equals: username,
      },
    });
  }

  if ('author' in query) {
    andAuthorQuery.push({
      username: {
        equals: query.author,
      },
    });
  }

  filters.push({
    author: {
      OR: orAuthorQuery,
      AND: andAuthorQuery,
    },
  });

  if ('tag' in query) {
    filters.push(buildTagFilter(query.tag));
  }

  if ('favorited' in query) {
    filters.push({
      favoritedBy: {
        some: {
          username: {
            equals: query.favorited,
          },
        },
      },
    });
  }

  return filters;
};

export default buildArticleFilters;
