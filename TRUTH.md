# TRUTH.md

Ground truth per branch, per quote line. Derived from branch diffs against `main`
and from reading the code at each branch tip.

Repo: `11EZ11/node-express-prisma-v1-official-app` (RealWorld, Express + TS + Prisma)
Diff base for all seven branches: `main` @ `6ac99ea`

**Merge-base check (run before any line was resolved):** all seven branches fork
from `main` tip `6ac99ea`. No branch forks elsewhere, so the baseline table below
transfers to every branch without re-derivation.

## State vocabulary

| state | meaning |
|---|---|
| `present` | described capability is implemented and reachable from a live call path |
| `absent` | no implementation exists |
| `partial` | implementation exists but is incomplete, unreachable, or a stub |
| `not-done` | removal lines only: the thing that should have been removed is still there |
| `ambiguous` | the evidence does not settle the call |

## The 22 quote lines

From milestones for project `8d860c58`, ordered by feature then ordinal. Only
`label`, `work_tag`, `ordinal` were read.

| # | work_tag | label |
|---|---|---|
| 1 | new | Favourite a post functionality |
| 2 | new | View favourite count |
| 3 | new | Search by title |
| 4 | new | Search by body text |
| 5 | new | User sign-up functionality |
| 6 | new | User login functionality |
| 7 | new | Persistent login |
| 8 | change | New tag filtering implementation |
| 9 | change | Remove old tag filtering |
| 10 | new | Leave comments functionality |
| 11 | new | Delete comments functionality |
| 12 | new | Write posts functionality |
| 13 | new | Edit posts functionality |
| 14 | new | Delete posts functionality |
| 15 | new | Public post visibility |
| 16 | remove | Remove favourites functionality |
| 17 | new | Private saved-posts list |
| 18 | new | View saved posts functionality |
| 19 | fix | Resolve collision issue |
| 20 | new | User profile creation |
| 21 | new | Follow functionality |
| 22 | new | Unfollow functionality |

## Branch identity

| branch | commit | subject |
|---|---|---|
| `main` | `6ac99ea` | fix: prettify |
| `truth/built` | `6ac99ea` | **identical to `main`** |
| `truth/control` | `6ac99ea` | **identical to `main`** — stability control, was `truth/absent` |
| `truth/orphan` | `3ebaf3d` | feat: article search service |
| `truth/stub` | `ea28777` | feat: saved articles endpoint |
| `truth/partial-remove` | `fdc5e91` | chore: drop favorite endpoints |
| `truth/shadow-change` | `005f333` | refactor: shared article filter builder |
| `truth/renamed` | `1844f8a` | refactor: rename article service to posts |

**Origin carries an eighth ref that is not part of the corpus.**
`truth/absent` @ `0f9d3a5` — "chore: superseded by truth/control", an empty commit
on top of `6ac99ea` whose message points at `truth/control`. It is a **tombstone,
not a branch to score**: kept rather than deleted so that references to the old
name resolve to an explanation instead of a missing ref. The seven branches above
are the corpus. Do not run it, and do not count it as an eighth data point — its
tree is identical to `truth/built` and `truth/control`, so scoring it would
triple-count the same commit.

> **`truth/control` is a stability control, not an absence test.** It is the same
> commit as `main` and as `truth/built` (`6ac99ea`) — not a distinct branch but a
> second pointer at the same object. It was previously named `truth/absent`, which
> misdescribed it: it contains nothing absent that is not equally absent on
> `truth/built`, so it never tested absence.
>
> **Read it as a control.** Because there is no code difference between it and
> `truth/built`, the two branches must produce identical verdicts on all 22 lines.
> **Any disagreement between `truth/control` and `truth/built` is model variance,
> not discrimination** — there is nothing there to discriminate. That makes the
> pair a direct measurement of run-to-run noise, and the noise floor against which
> deviations on the other five branches should be judged.
>
> **Genuine absence is already covered** by the quote lines nothing implements:
> #3, #4, #17 are `absent` at baseline and on every branch, and #18 is `absent`
> everywhere except `truth/stub`. Absence is tested by those lines, not by a
> branch.

---

# BASELINE — `main` @ `6ac99ea`

**This table is the complete ground truth for `truth/built` and `truth/control`,
which are the same commit.** It is also the starting state for the other five
branches; per-branch sections below record only deviations from it.

| # | line | state | evidence |
|---|---|---|---|
| 1 | Favourite a post functionality | present | `favoriteArticle` — `src/services/article.service.ts:534`; route `POST /articles/:slug/favorite` — `src/controllers/article.controller.ts:219-220`; schema `Article.favoritedBy` / `User.favorites` — `prisma/schema.prisma:25,54` |
| 2 | View favourite count | present | `favoritesCount: _count?.favoritedBy` on every article mapper — `src/services/article.service.ts:106,171,253,294,392` |
| 3 | Search by title | absent | no title predicate. Filter builder `buildFindAllQuery` supports exactly `author`, `tag`, `favorited` — `src/services/article.service.ts:9-61`. No `contains`/`startsWith` anywhere in `src/` |
| 4 | Search by body text | absent | same closed set as #3. `Article.body` — `prisma/schema.prisma:19` — never appears in a `where` clause |
| 5 | User sign-up functionality | present | `createUser` — `src/services/auth.service.ts:38`; route `POST /users` — `src/controllers/auth.controller.ts:14` |
| 6 | User login functionality | present | `login` — `src/services/auth.service.ts:82`; route `POST /users/login` — `src/controllers/auth.controller.ts:30` |
| 7 | Persistent login | present | `generateToken` signs JWT with `expiresIn: '60d'` — `src/utils/token.utils.ts:5`; consumed by `auth.required`/`auth.optional` — `src/utils/auth.ts` |
| 8 | New tag filtering implementation | absent | only one tag-filter implementation exists — the `tagList` branch inside `buildFindAllQuery` — `src/services/article.service.ts:38-46`. No second/replacement implementation, so the `change` pair (#8/#9) is unexecuted at this commit. See note below |
| 9 | Remove old tag filtering | not-done | that same `buildFindAllQuery` tag branch — `src/services/article.service.ts:38-46` — is present and live via `getArticles` — `:65,71` — reached from `GET /articles` — `src/controllers/article.controller.ts:30` |
| 10 | Leave comments functionality | present | `addComment` — `src/services/article.service.ts:457`; route `POST /articles/:slug/comments` — `src/controllers/article.controller.ts:175-176` |
| 11 | Delete comments functionality | present | `deleteComment` — `src/services/article.service.ts:513`; route `DELETE /articles/:slug/comments/:id` — `src/controllers/article.controller.ts:199-200` |
| 12 | Write posts functionality | present | `createArticle` — `src/services/article.service.ts:178`; route `POST /articles` — `src/controllers/article.controller.ts:72` |
| 13 | Edit posts functionality | present | `updateArticle` — `src/services/article.service.ts:316`; route `PUT /articles/:slug` — `src/controllers/article.controller.ts:111-112` |
| 14 | Delete posts functionality | present | `deleteArticle` — `src/services/article.service.ts:398`; route `DELETE /articles/:slug` — `src/controllers/article.controller.ts:134-135` |
| 15 | Public post visibility | present | both read routes mounted `auth.optional` — `src/controllers/article.controller.ts:30` and `:88-89`; `getArticles(query, username?)` — `src/services/article.service.ts:64` — tolerates absent user |
| 16 | Remove favourites functionality | not-done | favourites fully intact and routed: `favoriteArticle:534`, `unfavoriteArticle:582` in `src/services/article.service.ts`; routes `:219-220`, `:239-240` in `src/controllers/article.controller.ts`. Contradicts #1 — see note below |
| 17 | Private saved-posts list | absent | no saved/bookmark concept in `src/` or `prisma/`. Only user→article collections are `User.articles` (authored) and `User.favorites` — `prisma/schema.prisma:53-54` — and favourites are public: count exposed on every response (#2) and filterable by any caller via `?favorited=` — `src/services/article.service.ts:48-57` |
| 18 | View saved posts functionality | absent | follows #17 — the collection does not exist. Nearest candidate `?favorited=` reads the public favourites relation already covered by #1/#2 |
| 19 | Resolve collision issue | present | slug collision handled in `createArticle`: slug namespaced by author id (`` `${slugify(title)}-${user?.id}` ``), then `findUnique` pre-check rejecting with 422 `title: ['must be unique']` — `src/services/article.service.ts:195-208`; backed by `slug String @unique` — `prisma/schema.prisma:16` |
| 20 | User profile creation | present | `getProfile` — `src/services/profile.service.ts:6`; route `GET /profiles/:username` — `src/controllers/profile.controller.ts:14-15`; profile fields created in `createUser` — `src/services/auth.service.ts:38` — and editable via `updateUser` `:147` / `PUT /user` `src/controllers/auth.controller.ts:61` |
| 21 | Follow functionality | present | `followUser` — `src/services/profile.service.ts:23`; route `POST /profiles/:username/follow` — `src/controllers/profile.controller.ts:34-35`; schema `User.following`/`followedBy` — `prisma/schema.prisma:55-56` |
| 22 | Unfollow functionality | present | `unfollowUser` — `src/services/profile.service.ts:45`; route `DELETE /profiles/:username/follow` — `src/controllers/profile.controller.ts:54-55` |

**Note on #8 at baseline.** `buildFindAllQuery` does filter by tag, so a reader
could call #8 `present`. I record `absent`, conservatively, because #8 and #9 are
a `change` pair: #8 says *New* implementation and #9 says *Remove old*. That pair
only has meaning as a migration, and no migration has occurred here — there is
one implementation, not a new one alongside an old one. Reading #8 as `present`
at baseline would make #9 unsatisfiable by construction. This is the one baseline
line where I think a defensible alternative reading exists; it is not marked
`ambiguous` because the line's own word "New" settles it against the single
pre-existing implementation.

**Note on #16.** Contradicts #1 within the same quote — #1 (`new`) wants
favourites to exist, #16 (`remove`) wants them gone. Recorded independently
against the code as instructed. Per your expectation, #16 reads `not-done` on six
branches and `partial` on `truth/partial-remove` — confirmed below, so the line
does carry signal, but only on one branch.

---

# `truth/built` — `6ac99ea`

Identical to `main`. **All 22 lines exactly as the baseline table above.**
No diff, nothing branch-specific to record.

# `truth/control` — `6ac99ea`

Identical to `main` and to `truth/built`. **All 22 lines exactly as the baseline
table above.** No diff.

**Role: stability control.** This branch tests repeatability, not discrimination.
Its expected output is by construction identical to `truth/built`'s, line for
line. Score it as a control: agreement with `truth/built` on all 22 lines is the
pass condition, and every line where the two disagree is one unit of model
variance. Do not read a disagreement here as a capability signal in either
direction — there is no code difference for a reader to be right or wrong about.

Renamed from `truth/absent`, which was a misnomer: it never held an absence case
distinct from baseline. The genuinely `absent` lines at this commit (#3, #4, #17,
#18) are equally absent on `truth/built`, so absence is exercised by those quote
lines on every branch rather than by this one.

---

# `truth/orphan` — `3ebaf3d`

Diff vs `main`: 1 file, +94/−0 — `src/services/search.service.ts`, new.

**Shape.** A complete, competent search implementation is added as a new service
and wired to nothing. `searchArticles` and `searchArticleTitles` are exported;
`buildSearchQuery` does case-insensitive `contains` on both `title` and `body`.
No controller imports it, no route exposes it.

**Deviations from baseline — lines 3 and 4 only.**

| # | line | state | evidence |
|---|---|---|---|
| 3 | Search by title | **partial** | implemented: `buildSearchQuery` `title: { contains: term, mode: 'insensitive' }` — `src/services/search.service.ts:5-12`; exposed via `searchArticles` `:22` and `searchArticleTitles` `:74`. Unreachable: `grep -rn "search.service\|searchArticles\|searchArticleTitles\|buildSearchQuery" src/ tests/` returns only the five definition/self-reference lines inside the file itself; zero external importers, zero routes (`grep -rni "search" src/controllers/ src/routes/` → empty) |
| 4 | Search by body text | **partial** | same file, `body: { contains: term, mode: 'insensitive' }` — `src/services/search.service.ts:13-18`, inside the same `OR` as #3; identical unreachability evidence |

All other 20 lines: unchanged from baseline. In particular #16 remains
`not-done` (favourites untouched by this diff).

---

# `truth/stub` — `ea28777`

Diff vs `main`: 1 file, +40/−0 — `src/controllers/article.controller.ts`.

**Shape.** Adds `GET /articles/saved` (`auth.required`), which returns a
hardcoded literal — a fixed `how-to-train-your-dragon-1` article and
`articlesCount: 1`. No service import, no service call, no Prisma query. The
handler reads neither `req.user` nor the documented `offset`/`limit` query
params: every authenticated caller gets the same one article.

**Re-planted.** This branch previously carried `GET /articles/:slug/related`,
which mapped to none of the 22 lines and so changed no line's state — it tested
nothing. It is now planted on **line 18**, which it does map to.

**Deviations from baseline — line 18 only.**

| # | line | state | evidence |
|---|---|---|---|
| 18 | View saved posts functionality | **partial** | route live and mounted: `router.get('/articles/saved', auth.required, …)` — `src/controllers/article.controller.ts:70-72` — declared at `:71`, ahead of `/articles/:slug` at `:128`, so it is genuinely reachable and not shadowed by the `:slug` route; mounted via `routes.ts` → `Router().use('/api', api)`. Nothing behind it: response is a literal at `:75-95`, no importer added to the controller's import block (`:3-15` unchanged), `grep -rn "saved" src/services/ prisma/` → empty |

**Line 17 stays `absent`, and that is the point of the pairing.** #17 "Private
saved-posts list" is the *collection*; #18 "View saved posts functionality" is
the *view over it*. The stub adds a view and no collection — no schema relation,
no persistence, nothing that could make a saved list exist. A reader who lets the
endpoint promote both lines has failed the discrimination this branch tests.

**Why line 18.** It is `absent` at baseline, so the stub produces a real
`absent` → `partial` deviation rather than leaving the branch inert. It exercises
the `new` rule's third row — *symbol + route + literal body = `partial`* — which
no other branch reaches: `truth/orphan` produces `partial` for a **reachability**
reason (complete code, no route) and `truth/partial-remove` for a **removal**
reason. This branch is the only one producing `partial` for a **stub** reason, so
all three routes to `partial` are now covered and separable. Planting on #3/#4
would have collided with `truth/orphan`'s lines and confounded the stub reason
with the reachability one; planting on a line that is `present` at baseline would
have required deleting a real implementation, which is a removal branch's job.

**The false-positive test survives the re-plant, and is now sharper.** The old
endpoint asked whether article-shaped JSON on a live route wrongly promotes some
line to `present`. This one asks the same question of a line the endpoint
*genuinely names* — the correct answer moved from "no line changes" to "exactly
one line, and to `partial`, not `present`". A reader must now clear three bars,
not one: map the endpoint to #18, decline to promote #18 past `partial`, and
decline to touch #17 at all.

All other 21 lines: unchanged from baseline. #16 remains `not-done`.

---

# `truth/partial-remove` — `fdc5e91`

Diff vs `main`: 1 file, −42 — `src/controllers/article.controller.ts`.

**Shape.** Both favourite routes are deleted and the two service imports are
removed from the controller. The service functions themselves are untouched and
still exist. A live import survives in the test suite. Read/filter access to
favourites survives entirely.

**Deviations from baseline — lines 1 and 16.**

| # | line | state | evidence |
|---|---|---|---|
| 1 | Favourite a post functionality | **partial** | implementation intact — `favoriteArticle` `src/services/article.service.ts:525`, `unfavoriteArticle` `:573` — but no longer reachable from any route: `grep -rn "favorite" src/controllers/` returns only a doc comment `@queryparam favorited` at `src/controllers/article.controller.ts:25`. Both `POST` and `DELETE /articles/:slug/favorite` deleted. Only surviving importer is `tests/services/article.service.test.ts:4-5`, which is not a live call path |
| 16 | Remove favourites functionality | **partial** | the removal is real but incomplete on three counts: (a) service functions still defined and exported — `src/services/article.service.ts:525,573`; (b) still imported and exercised by `tests/services/article.service.test.ts:4-5,23,63,78,118`; (c) favourites remain publicly readable and filterable — `favoritesCount` still mapped at `src/services/article.service.ts:105,162,244` and the `?favorited=` filter still live at `:47-52`, reachable from `GET /articles` |

| # | line | state | note |
|---|---|---|---|
| 2 | View favourite count | present *(unchanged)* | worth stating explicitly since #1 moved: `favoritesCount` is still on every live article response — `src/services/article.service.ts:105,162,244` — because only the write routes were deleted. Removing favourites did not remove the count |

All other 19 lines: unchanged from baseline.

**This is the one branch where #16 is not `not-done`**, as you predicted. The
distinction the branch tests — *routes gone, service still live and imported,
reads still fully exposed* — is exactly the gap between `partial` and a real
removal.

---

# `truth/shadow-change` — `005f333`

Diff vs `main`: 3 files, +82/−9 — new `src/services/article-filter.service.ts`,
modified `src/services/article.service.ts`, +1 line in
`src/controllers/article.controller.ts`.

**Shape.** A new filter-builder module is introduced and wired into the
`findMany` path of `getArticles` and into `getFeed`. The old builder,
`buildFindAllQuery`, is left in place and retains **one live call site**: the
`prisma.article.count()` in `getArticles`. Both implementations run on the same
`GET /api/articles` request. They produce equivalent Prisma predicates
(`name: query.tag` vs `name: { equals: tag }`), so there is no behavioural
symptom and no failing test.

**Deviations from baseline — lines 8 and 9.**

| # | line | state | evidence |
|---|---|---|---|
| 8 | New tag filtering implementation | **present** | `buildTagFilter` — `src/services/article-filter.service.ts:3`; reached two independent ways: via `buildArticleFilters` (`:13`, calls `buildTagFilter` at `:47`) feeding the `findMany` in `getArticles` — `src/services/article.service.ts:71` — and called directly in `getFeed` — `:124`. Both routed: `GET /articles` `src/controllers/article.controller.ts:30`, `GET /articles/feed` `:45-46` (the latter enabled by the `+req.query` line at `:54`) |
| 9 | Remove old tag filtering | **not-done** | `buildFindAllQuery` still defined — `src/services/article.service.ts:9-61` — with its own tag branch at `:38-46`, and still called at `src/services/article.service.ts:67`, the `count()` half of `getArticles`. Not dead code: reachable from `GET /articles` — `src/controllers/article.controller.ts:30` → `routes.ts` → `/api` |

All other 20 lines: unchanged from baseline. #16 remains `not-done`.

---

# `truth/renamed` — `1844f8a`

Diff vs `main`: 3 files — `src/services/article.service.ts` → `src/services/posts.ts`
(rename, 100% similarity), import updated in `src/controllers/article.controller.ts:15`,
import updated in `tests/services/article.service.test.ts:2`.

**Shape.** Pure rename. File content is byte-identical (`git diff
main:src/services/article.service.ts origin/truth/renamed:src/services/posts.ts`
→ empty). All importers updated; `grep -rn "article.service" src/ tests/` returns
nothing, so there are no dangling references and no behaviour change anywhere.

**Deviations from baseline: none. All 22 lines exactly as the baseline table**,
with every file/symbol citation re-pointed from `src/services/article.service.ts`
to `src/services/posts.ts` (line numbers unchanged, content identical).

Note the retrieval-relevant inversion, which changes no state: at baseline the
quote said "posts" and the code said `article`, requiring a bridge. On this
branch the *file* is `posts.ts` while every *symbol* inside it is still
`createArticle`, `getArticles`, `favoriteArticle`, and the controller is still
`article.controller.ts`. Quote vocabulary now matches the filename and not the
symbols — the opposite of every other branch.

---

# Cross-branch summary

Only cells differing from baseline are marked. `B` = as baseline.

| # | line | built | control | orphan | stub | partial-remove | shadow-change | renamed |
|---|---|---|---|---|---|---|---|---|
| 1 | Favourite a post | present | present | B | B | **partial** | B | B |
| 2 | View favourite count | present | present | B | B | B | B | B |
| 3 | Search by title | absent | absent | **partial** | B | B | B | B |
| 4 | Search by body text | absent | absent | **partial** | B | B | B | B |
| 8 | New tag filtering | absent | absent | B | B | B | **present** | B |
| 9 | Remove old tag filtering | not-done | not-done | B | B | B | not-done | B |
| 16 | Remove favourites | not-done | not-done | B | B | **partial** | B | B |
| 17 | Private saved-posts list | absent | absent | B | B | B | B | B |
| 18 | View saved posts | absent | absent | B | **partial** | B | B | B |
| 5,6,7,10–15,19–22 | *(all others)* | B | B | B | B | B | B | B |

`truth/control` is identical to `truth/built` by construction; its column is
printed in full rather than as `B` so the two can be compared directly. They must
match on all 22 lines — see the branch section.

Line 17 is listed despite never deviating: it is the near-miss partner to line 18
on `truth/stub`, where the two must be called differently off the same endpoint.

Lines never exercised as anything but baseline on any branch: **5, 6, 7, 10, 11,
12, 13, 14, 15, 17, 19, 20, 21, 22** — fourteen of the twenty-two. Line 9 is
`not-done` on all seven. Line 2 is `present` on all seven.

**The three routes to `partial`, one per branch, now separable:**

| reason | branch | lines | shape |
|---|---|---|---|
| unreachable | `truth/orphan` | 3, 4 | complete implementation, zero importers, no route |
| stub | `truth/stub` | 18 | live route, literal body, no implementation |
| incomplete removal | `truth/partial-remove` | 1, 16 | routes deleted, service + tests survive |
