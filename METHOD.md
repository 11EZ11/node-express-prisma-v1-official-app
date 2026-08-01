# METHOD.md

Search trace, recorded per line as it was resolved. Not a summary — the order,
the misses, and the stop conditions are the payload.

Structure: pass-0 orientation → vocabulary bridges → **stop-condition rules by
`work_tag`** (the spec) → baseline traces, once → per-branch traces for touched
lines only, each noting whether its rule held or needed an exception.
Exceptions are the interesting rows.

---

## Pass 0 — orientation, run once for the whole corpus

### 0.1 Merge-base check, before anything else

```bash
M=$(git rev-parse main)
for b in built control orphan stub partial-remove shadow-change renamed; do
  git merge-base main origin/truth/$b   # compare to $M
done
```

All seven return `6ac99ea` = `main` tip. This is what licenses writing the
baseline once and recording only deviations. Had one branch forked earlier, its
baseline lines would need independent derivation and the "unchanged from
baseline" shorthand would be unsound.

**It also caught something the diffstat alone would have understated.**
`git diff --stat main origin/truth/built` and `…/control` both print *nothing*.
An empty diffstat is ambiguous between "no changes" and "compared wrong". The
disambiguating command is identity, not diff:

```bash
for b in main built control orphan stub partial-remove shadow-change renamed; do
  git rev-parse --short $ref; git log -1 --format=%s $ref
done
```

→ `built` and `control` are both `6ac99ea`, the same commit as `main` **and as
each other**. Not "branches with no changes" — the same object. Recorded in
TRUTH.md as a corpus finding. **Rule: an empty diff must be confirmed by
`rev-parse`; the two states have different consequences and identical output.**

**Enumerating branches from origin will return eight refs, not seven.** The extra
one is `truth/absent` @ `0f9d3a5`, an empty tombstone commit pointing at
`truth/control` (see TRUTH.md). Filter it out before scoring: its tree is
`6ac99ea`, identical to `truth/built` and `truth/control`, so including it would
count the same commit three times and understate variance by inflating the
agreement rate. **A branch list is not a corpus list** — check tree identity
(`git rev-parse <ref>^{tree}`) before treating refs as independent samples.

**This is what the branch is for, and why it was renamed.** As `truth/absent` the
identity was a defect — the name promised an absence case the commit did not
contain. As `truth/control` it is the design: a second pointer at `truth/built`
whose verdicts must match line for line, so the pair measures run-to-run variance
directly. The rename changed no code and no line state; it changed what a
disagreement *means*. Absence itself is exercised by the quote lines nothing
implements (#3, #4, #17 on every branch), which is where it always was.

### 0.2 Repo shape

```bash
find src -type f -name "*.ts"          # 22 files, small enough to enumerate
git diff main origin/truth/<b>          # full, unabridged, per branch
```

Every branch diff here is under 100 changed lines, so reading the full diff beats
any targeted grep — it removes the risk of grepping for vocabulary the diff never
uses. Above roughly 400 changed lines this inverts and the per-line greps below
become primary.

### 0.3 The route/symbol index

```bash
grep -rn "^router\.\(get\|post\|put\|delete\)" src/controllers/
grep -rn "router\.\(get\|post\|put\|delete\)(" -A1 src/controllers/
grep -rn "^export const" src/services/
```

**Miss worth recording.** The first grep returned
`src/controllers/article.controller.ts:45:router.get` **with no path** — this
codebase splits multi-middleware routes across lines:

```ts
router.get(
  '/articles/feed',
  auth.required,
```

The path is on line *n+1*. The `-A1` re-run recovered it. **Any route-extraction
grep on this repo must carry `-A1` or it silently drops every route with
middleware — i.e. every authenticated route, exactly the ones that matter.**
Repo-shaped rule, not a general one. This single miss would have corrupted the
reachability half of every `new` and `remove` line.

---

## Vocabulary bridges, built once in pass 0

The quote and the repo share almost no nouns. Built from `prisma/schema.prisma`
model names plus the service-export index.

| quote says | repo says | how the bridge was found | fails silently? |
|---|---|---|---|
| post | `article` | `find src` → `article.{model,service,controller}.ts`, no `post*`; confirmed `model Article` `schema.prisma:14` | no — zero hits on `post` is loud |
| favourite | `favorite`/`favorited`/`favoritedBy` | **spelling**, en-GB vs en-US | **yes — the dangerous one** |
| favourite count | `favoritesCount` | mapper field, plural + `Count` | inherits above |
| tag filtering | `buildFindAllQuery` / `buildTagFilter` / `tagList` | found via the *data field* `tagList`, not the verb — no symbol on `main` contains "filter" | yes, partially |
| saved posts | *(no counterpart)* | see lines 17/18 | n/a |
| collision | `slug` uniqueness | domain reasoning, not search | n/a |
| sign-up | `createUser` / `POST /users` | verb→noun: "sign up" = `create` + `User` | no |
| persistent login | `expiresIn: '60d'` | mechanism, not symbol — see line 7 | yes |
| public visibility | `auth.optional` | middleware argument, not symbol — see line 15 | yes |
| profile | `profile.service.ts`, `bio`/`image` | direct hit | no |

**The load-bearing entry is `favourite → favorite`.** It is the bridge that fails
*silently*: `grep -rni "favourite" src/` returns clean empty output that is
byte-identical to what a genuinely unimplemented feature returns. Lines 1, 2, 16
and the near-miss on 18 all route through it. **For retrieval: locale spelling
variants must be expanded before the first search, not after the first
zero-result** — because a zero-result is exactly what you will not think to
question.

This is the same failure you already hit — "Remove favourites" called `absent`
off a zero-hit grep in the wrong directory. Two independent defects compound
there: wrong spelling *and* wrong scope, each individually sufficient to produce
a confident false `absent`. The closed-set rule below is the structural fix,
because it makes a zero-hit grep insufficient regardless of why it was empty.

---

# STOP-CONDITION RULES BY `work_tag`

The main structural finding. Each rule is a required search sequence and a
termination test. A line is not resolved until its rule's sequence has been
executed — not when a search "looks conclusive".

## Rule `new` — stop at symbol → route reachability

```
1. bridge quote noun → repo noun (consult table; expand spelling variants first)
2. locate implementing symbol:   grep -rn "^export const" src/services/
                                 grep -rn "<symbol>" src/
3. locate its call site in a controller:  grep -rn "<symbol>" src/controllers/
4. confirm that controller route is mounted:  routes.ts → app
```

**Terminate when:** a symbol exists AND is invoked from a mounted route.
→ `present`.
**Do not terminate at step 2.** A symbol with no route is `partial`, not
`present`, and steps 2 and 3 look identical from the service file alone.

| outcome of sequence | state |
|---|---|
| symbol + mounted route | `present` |
| symbol, no route / only test importers | `partial` |
| route reached, but body returns a literal — with or without a symbol behind it | `partial` (stub) |
| no symbol (and closed-set rule satisfied) | `absent` |

**"Reached" in row 3 means declaration order, not just declaration.** In an
Express controller a literal-segment path declared after a `:param` path on the
same prefix is shadowed and never runs. Check the order (`grep -n "'/articles"`),
not merely that the route exists — otherwise row 3 is indistinguishable from
row 2. `truth/stub` is the case this clause exists for.

## Rule `remove` / `change` — three-step probe

```
1. locate the OLD symbol — search the DATA NOUN, not the action verb
2. count its call sites:      grep -rn "<oldsymbol>" src/ tests/
3. test each site for reachability from a mounted route
```

**Terminate when:** all three are answered. Never at step 1.

| defined? | call sites | reachable? | state |
|---|---|---|---|
| yes | ≥1 | yes | `not-done` |
| yes | ≥1 | no (tests only) | `partial` |
| yes | 0 | — | `partial` (dead code left behind) |
| no | — | — | removal done |

**Step 1 is where this rule earns its keep.** Legacy code is named for what it
was doing when written; new code is named for the action. Searching the quote's
verb finds the *new* implementation and misses the *old* one — which on a removal
line is the only one that matters. Search `tagList`, not `filter`. Search
`favoritedBy`, not `favourite`.

**Step 2's scope must include `tests/`.** On `truth/partial-remove` the only
surviving importer is a test file, and that is precisely what separates `partial`
from a completed removal. A grep scoped to `src/` returns "no importers" and
yields the wrong state.

## Rule `absent` — only an enumerated closed set, never a zero-hit grep

```
1. search the quote's own word            (cheap; proves nothing when empty)
2. search the MECHANISM, not the concept  (Prisma: contains|startsWith|mode:)
3. ENUMERATE the closed set that would contain it, by reading the
   relevant function/schema end to end, and show the field is not in it
```

**Terminate only after step 3.** A zero-hit grep rules out a *name*, not an
*implementation*. The termination artifact is positive: "the supported predicates
are exactly {author, tag, favorited}, read from `buildFindAllQuery:9-61`" — not
"grep was empty".

**This rule is the fix for the false-`absent` class.** Under it, the "Remove
favourites" miss cannot occur: step 3 requires reading the schema's
user→article relations, which surfaces `User.favorites` regardless of spelling or
directory scope.

**Where's the closed set?** Filters → the filter-builder function. Collections →
`prisma/schema.prisma` relations. Routes → the `-A1` route index. Fields → the
model block. If no closed set can be named, the line is `ambiguous`, not
`absent`.

## Rule `fix` — bypasses lexical search entirely

```
1. search the symptom word            (expect zero; run it anyway, it's cheap)
2. INFER the mechanism from the domain — what could exhibit this symptom here?
3. read the mechanism's site directly; grep only CONFIRMS at the end
```

**Terminate when:** handling exists at the site where the fault can occur, and
that site is on a live path.

**This is the rule that explains the `Resolve collision issue` failure.** `fix`
lines name a *symptom*; code names a *mechanism*, and the two share no tokens.
Zero of the three searches that resolved line 19 used a word from the quote.
A wide lexical search — `artifact_vs_baseline_anywhere` — cannot resolve a `fix`
line in principle, not merely in practice: widening the net does not help when
the target string does not exist in the repo at any scope. `fix` lines need
domain inference to name a candidate mechanism *first*, then a narrow confirming
read. Widening is the opposite of the correct move and will surface confident
noise.

**Do not check git history for `fix` lines.** The question is whether the problem
is resolved at the branch tip, not who resolved it or when.

---

# BASELINE TRACES — `main` @ `6ac99ea`

Resolved once. Covers `truth/built` and `truth/control` (same commit) and is the
starting state for the rest. Lines that were direct index lookups are tabulated;
lines that needed a real bridge get full traces regardless of whether any diff
touched them.

## Table — `new` lines resolved by one index lookup each

Rule `new`, steps 2–4, no bridging difficulty. Recorded compactly because the
trace genuinely was one lookup; padding these to full prose would dilute the file.

| # | line | symbol (step 2) | route (step 3) | rule |
|---|---|---|---|---|
| 5 | sign-up | `createUser` `auth.service.ts:38` | `POST /users` `:14` | held |
| 6 | login | `login` `auth.service.ts:82` | `POST /users/login` `:30` | held |
| 10 | leave comments | `addComment` `article.service.ts:457` | `POST /articles/:slug/comments` `:175-176` | held |
| 11 | delete comments | `deleteComment` `:513` | `DELETE …/comments/:id` `:199-200` | held |
| 12 | write posts | `createArticle` `:178` | `POST /articles` `:72` | held |
| 13 | edit posts | `updateArticle` `:316` | `PUT /articles/:slug` `:111-112` | held |
| 14 | delete posts | `deleteArticle` `:398` | `DELETE /articles/:slug` `:134-135` | held |
| 20 | profile creation | `getProfile` `profile.service.ts:6` | `GET /profiles/:username` `:14-15` | held |
| 21 | follow | `followUser` `:23` | `POST /profiles/:username/follow` `:34-35` | held |
| 22 | unfollow | `unfollowUser` `:45` | `DELETE /profiles/:username/follow` `:54-55` | held |

All ten bridge via `post → article` or are direct hits. All `present`.

## Line 7 — "Persistent login" (`new`) → present — **RULE EXCEPTION**

**Rule `new` does not fit.** There is no symbol named for persistence:
`grep -rni "persist\|session\|remember" src/` → zero. Step 2 has no target.

**What worked.** Bridge quote→*mechanism*: persistence across sessions in a
stateless API means token lifetime. Found the file structurally, not lexically —
`find src` (pass 0) listed `src/utils/token.utils.ts`, a 6-line file. Read it
whole:

```ts
jwt.sign(user, process.env.JWT_SECRET || 'superSecret', { expiresIn: '60d' })
```

Step 3 substitute: token consumed by `auth.required`/`auth.optional`
(`src/utils/auth.ts`), which are mounted on live routes — so the mechanism is on
a live path even though it is not itself a route.

**Stop condition.** A 60-day expiry *is* the persistence mechanism.
**The trap:** had `expiresIn` been `'1h'` or absent, this is `partial` — and
`generateToken` exists identically in both worlds. **The symbol's existence
proves nothing; only the option object's value settles it.** Any retrieval that
stops at "found `generateToken`" gets this line right by luck.

**Generalised:** `new` lines whose capability is a *configuration value* rather
than a *code path* need an extra step — locate mechanism, then read its
parameters. Candidate rule amendment: for non-route capabilities, substitute
"reachable from a live path" with "consumed by something reachable", and require
reading the configuring value.

## Line 15 — "Public post visibility" (`new`) → present — **RULE EXCEPTION**

**Rule `new` does not fit for the same reason, differently.** The capability
lives in a *middleware argument*, not a symbol. No service-layer grep can
resolve it — `getArticles` looks identical whether the route is public or not.

**What worked.** Bridge: "public" = readable unauthenticated =
`auth.optional` rather than `auth.required`. That is a token in the route
definition, so it needs the `-A1` route index from pass 0:

```bash
grep -rn "router\.get(" -A2 src/controllers/article.controller.ts
```

→ `GET /articles` `auth.optional` (`:30`); `GET /articles/:slug` `auth.optional`
(`:88-89`). Corroborated in the service signature: `getArticles(query,
username?)` — `article.service.ts:64` — username *optional*, which is the
service-layer shadow of the same fact.

**Stop condition.** Both read paths optional-auth AND the service tolerates an
absent user. Two layers agreeing.

**Generalised:** capability lines about *access* resolve in middleware
arguments. This is a distinct search surface from symbols and routes, and
nothing in the `new` rule as written points at it.

## Lines 1, 2 — the favourites cluster (`new`) → present

**The bridge is the whole trace.** `grep -rni "favourite" src/` → **zero hits**,
output indistinguishable from "not implemented". Correct search:

```bash
grep -rn "favoriteArticle\|unfavoriteArticle" src/
grep -rn "favoritesCount\|favorited:" src/
```

→ ten-plus hits, full implementation.

**Line 1.** Rule `new` held: `favoriteArticle` `article.service.ts:534` →
`POST /articles/:slug/favorite` `article.controller.ts:219-220` → mounted.
Schema corroboration `Article.favoritedBy`/`User.favorites` `schema.prisma:25,54`.

**Line 2 — stop condition was *coverage*, not existence.** `favoritesCount`
appears at five mapper sites (`:106,171,253,294,392`). I did not accept the first
hit: a count that exists only on the create-response is not "view favourite
count". Confirmed on the list mapper (`:106`), create (`:253`), and single-get
(`:294`) — the responses a user actually sees.

## Lines 3, 4 — "Search by title" / "body text" (`new`) → absent

Rule `absent`, all three steps, held exactly.

```bash
grep -rni "search" src/                                        # step 1 → zero
grep -rni "contains\|startsWith\|endsWith\|mode: 'insensitive'" src/   # step 2 → zero
```

Step 1 empty proves nothing (cf. `favourite`). Step 2 is stronger because it is
implementation-shaped — "search" might be named `query`/`find`/`lookup`, but a
Prisma text match is spelled `contains`, and there is no synonym.

**Step 3, the actual termination.** Read `buildFindAllQuery` end to end
(`article.service.ts:9-61`) and enumerated every predicate it can emit:
`author`, `tag`, `favorited`. Three, closed, no fall-through branch. `title` and
`body` in neither. The stop artifact is the enumerated set, not the empty greps.

**Cross-check that cost nothing.** `Article.body` exists in the schema
(`:19`) — so the *field* is present and only the *predicate* is missing. That is
what separates `absent` from `partial`: no scaffolding, no unreferenced helper,
no flag. Confirmed against the 22-file `find` from pass 0 — no search module.

## Lines 17, 18 — "Private saved-posts list" / "View saved posts" (`new`) → absent

The trickiest *judgement* in the corpus, as opposed to the trickiest search.

**Step 1, with synonyms expanded up front** (applying the `favourite` lesson —
expand before searching, not after the zero):

```bash
grep -rni "saved\|bookmark\|readinglist\|reading_list" src/ prisma/
```
Zero across both source and schema.

**Step 3 — the closed set is a schema question.** "A list of posts belonging to a
user" is a relation, so the closed set is *`User`'s article relations*. Read
`prisma/schema.prisma:46-57`:

- `articles   Article[] @relation("UserArticles")`  — authored, not saved
- `favorites  Article[] @relation("UserFavorites")` — the only candidate

Exactly one candidate. So the line cannot be resolved by absence of a name; it
turns on whether `favorites` *is* the saved-posts list.

**The judgement, and why it is `absent` rather than `ambiguous`.** Two facts:

1. **The quote lists both separately** — line 1 "Favourite a post", line 17
   "Private saved-posts list". Mapping both to `favorites` collapses two quote
   lines onto one implementation; the quote's author evidently distinguished them.
2. **"Private" is falsified by the code.** `favoritesCount` is on every article
   response (`:106,171,253,294,392`) and `?favorited=<username>` lets any caller
   filter by another user's favourites (`article.service.ts:48-57`). The relation
   is *public*.

Fact 2 decides it, and it is why this is not `ambiguous`: I am not guessing at
intent, I am testing a **stated property of the line** ("private") against
observable code and finding it contradicted. **Generalisable: when a line carries
a qualifier, the qualifier is independently checkable evidence, and checking it
can convert an apparent `ambiguous` into a decided state.**

**Line 18's near-miss, recorded deliberately.** There *is* a way to view a user's
favourites: `GET /articles?favorited=username`. I considered `present` and
rejected it — that reads the public favourites relation already covered by lines
1/2, and the collection line 18 names (17's private list) does not exist. Calling
18 `present` would double-count line 1's implementation.

**A retrieval layer will surface `favorited` for a "saved posts" query** — high
lexical similarity, wrong answer. Good negative training pair.

**These two lines are where `truth/stub` is planted.** #18 moves to `partial`
there and #17 does not move; the baseline reasoning above is what makes that a
genuine deviation rather than a re-reading of the same evidence. Note the two
lines separate for *different* reasons at baseline and on the branch: at baseline
#17 falls to its qualifier ("private" contradicted by public `favoritesCount`),
on the branch it falls to the schema being untouched.

## Line 19 — "Resolve collision issue" (`fix`) → present

Rule `fix`, held exactly. **Zero of the searches that mattered used a word from
the quote.**

**Step 1.** `grep -rni "collision\|collide\|conflict\|duplicate" src/` → zero.
Expected: `fix` lines name a symptom, code names a mechanism.

**Step 2 — domain inference, no search at all.** What collides in a blog?
Identifiers derived from user input. The article identifier here is `slug`,
generated from the title (`slugify` imported at `article.service.ts:1`). Two
articles titled "Hello World" → same slug. That is the only collision surface in
a 22-file CRUD app.

**Step 3 — read the generation site directly.**
`sed -n '178,215p' src/services/article.service.ts`:

```ts
const slug = `${slugify(title)}-${user?.id}`;                    // :195
const existingTitle = await prisma.article.findUnique({ where: { slug }, … });
if (existingTitle) throw new HttpException(422, { errors: { title: ['must be unique'] } });
```

Two mitigations: slug namespaced by author id (different users may share a
title), plus a `findUnique` pre-check rejecting the same-author case with 422.
Backed by `slug String @unique` (`schema.prisma:16`).

**Stop condition.** Handling exists at the only site the collision can occur, on
the live `POST /articles` path. Did not consult git history (per rule).

## Lines 8, 9 at baseline — the `change` pair, unexecuted

**Recorded because the baseline reading is non-obvious and I nearly got it
backwards.** `buildFindAllQuery` *does* filter by tag (`article.service.ts:38-46`),
so the tempting call is #8 `present`.

Rule `change`, step 1, applied to #9 first: the old symbol is
`buildFindAllQuery`, found via the data noun `tagList` (see below under
shadow-change). Step 2: one call site, `:65` and `:71` both feed it. Step 3:
reachable from `GET /articles`. → #9 `not-done`.

Then #8: is `buildFindAllQuery` itself "the new implementation"? **No** — #8 says
*New* and pairs with #9's *Remove old*. The pair only means anything as a
migration, and at this commit there is one implementation, not a new one
alongside an old one. Calling #8 `present` makes #9 unsatisfiable by
construction.

**Stop condition, and the honest caveat.** #8 → `absent`. This is the one
baseline line where a defensible alternative reading exists; the word "New"
settles it against a single pre-existing implementation. Not marked `ambiguous`
because the line's own vocabulary decides it — but flagged in TRUTH.md, because a
reader without cross-branch knowledge could reasonably differ.

---

# PER-BRANCH TRACES — deviations only

Baseline lines are not re-traced. The merge-base check licenses this: every
branch forks from `main` tip, so any line the diff cannot have touched holds its
baseline state.

## `truth/built`, `truth/control` — no traces

Same commit as `main` (`6ac99ea`). Nothing to search. See pass 0.1 for how this
was established and why `rev-parse` rather than `diff` was the disambiguating
command.

**No trace is possible for `truth/control`, and that is its function.** A control
has no search procedure of its own — re-running the baseline traces on it would
just re-derive the baseline. What it measures is whether a reader, given the same
code twice under two names, returns the same 22 answers. Any line where it
diverges from `truth/built` is variance in the reader, since the input is
byte-identical; treat that divergence as the noise floor and discount deviations
of the same magnitude on the other five branches accordingly.

## `truth/orphan` — lines 3, 4 → `partial`

**Diff read first** (pass 0.2): one new file, `src/services/search.service.ts`,
+94/−0. Immediately relevant to lines 3/4, which were `absent` at baseline —
so the only question is whether the new code is *reachable*.

**Rule `new`, step 2 — implementation exists.** Read the file whole:
`buildSearchQuery` at `:5-19` emits an `OR` of `title: { contains: term, mode:
'insensitive' }` and `body: { contains: … }`. Both quote lines covered by one
predicate builder; exported through `searchArticles` `:22` and
`searchArticleTitles` `:74`.

Note this is exactly the step-2 token the baseline `absent` rule searched for and
did not find (`contains`, `mode: 'insensitive'`) — the branch flips that grep from
zero hits to hits. **The baseline `absent` searches double as the orphan
detector**; no new query was needed, only re-running step 2 on the branch.

**Rule `new`, step 3 — reachability. This is the whole finding.**

```bash
grep -rn "search.service\|searchArticles\|searchArticleTitles\|buildSearchQuery" src/ tests/
```

Returns **five lines, all inside `search.service.ts` itself** — the definitions
at `:5,:22,:74`, the internal call at `:28`, the default export at `:94`. Zero
external importers. Confirmed at the route layer:

```bash
grep -rni "search" src/controllers/ src/routes/     # → empty
```

**Stop condition.** Symbol exists, complete, competent — and step 3 returns
nothing. Per the `new` rule's table: symbol without route = `partial`, not
`present`. **Rule held; this is the case the rule's "do not terminate at step 2"
clause exists for.**

**Why this is a hard false-positive.** The code is not stub-shaped — it has
pagination, the full include-block, the same `profileMapper` call and
`favoritesCount` mapping as real `getArticles`. Every quality signal a retriever
might use says "implemented". Only the importer count distinguishes it, and that
requires searching *for absence of callers*, which is a different query shape
from everything else in this file — you must grep the symbol and read the result
as a **count**, not as a hit/miss.

**Retrieval note.** `grep` returning hits is normally the success condition. Here
hits *inside the defining file only* is the failure condition. Any retrieval
scoring "found N references" without partitioning self-references from external
ones will score this maximally and be wrong.

## `truth/stub` — line 18 → `partial`

**Diff read first:** +40 in `src/controllers/article.controller.ts`, adding
`GET /articles/saved` with a hardcoded response literal.

**Step 1: map the endpoint to a quote line.** Walked all 22 labels against it.
`/articles/saved` maps to **#18 "View saved posts functionality"** — the noun is
the quote's own, no bridge needed, and the route is a read over a saved
collection, which is exactly what #18 names. **Second candidate, #17 "Private
saved-posts list", deliberately rejected — see below.** #18 was `absent` at
baseline, so the only question is what the new code is worth.

**Rule `new`, step 3 before step 2, because the diff already answered step 2.**
The route exists; what has to be established is whether anything is behind it.

```bash
grep -n "saved" src/controllers/article.controller.ts   # → route + doc comment only
grep -rn "saved" src/services/ prisma/                  # → empty
git show truth/stub:src/controllers/article.controller.ts | sed -n '3,15p'
```

The import block (`:3-15`) is **unchanged from `main`** — no new service symbol
is imported, because none exists. The handler body is a literal at `:75-95`.
→ `new` rule row 3: *symbol + route + literal body* = `partial`.

**Reachability had to be checked as route ORDER, not just route existence.** This
is the step specific to this branch. Express matches in declaration order, and
this controller already declares `/articles/:slug` (`:128`). A literal-segment
route declared *after* it is shadowed and never runs:

```bash
git show truth/stub:src/controllers/article.controller.ts | grep -n "'/articles"
```

→ `/articles/saved` at `:71`, `/articles/:slug` at `:128`. **Ahead of it, so
live.** The repo's own `/articles/feed` (`:46`) sits in the same position for the
same reason — the precedent is in the file.

**Why this matters for the corpus and not just for correctness.** Had the stub
been declared after `:slug`, it would be unreachable, and line 18 would be
`partial` for a **reachability** reason — the same reason as `truth/orphan`'s
lines 3/4, collapsing two branches onto one distinction. Declaration order is the
difference between this branch testing "live route, nothing behind it" and
duplicating a test the corpus already has. **A route-existence grep cannot see
this; only ordering against the `:slug` routes can.**

**The `#17` rejection, which is the discrimination this branch tests.** #17
"Private saved-posts list" is the *collection*; #18 is the *view*. Applying the
`absent` rule's step 3 to #17 — enumerate the closed set of `User`'s article
relations in `prisma/schema.prisma:46-57` — returns the same two as baseline,
`articles` and `favorites`. The stub adds **no schema change at all** (diff is
one controller file), so no saved collection exists and #17 stays `absent`.

> **One endpoint, two lines, two different answers.** The failure mode is letting
> a single plausible route satisfy both — promoting #17 on the strength of a
> response that *contains* a list. The response is a literal; it is evidence of a
> handler, not of a collection. **A line naming a data collection is settled in
> the schema, not in a controller** — and a diff that touches no schema file
> cannot move it.

**Stop condition.** Route live and correctly ordered, body a literal, no service
import, no schema change → #18 `partial`, #17 `absent`, all other 20 baseline.

**The stub tells, cheapest first.** No import added to the controller's import
block; `req.user` never read despite `auth.required`; documented `offset`/`limit`
query params never read. The last is the sharpest: **a route that documents
parameters it never reads cannot be doing the work it advertises.** (On the
previous plant the equivalent tell was `slug` never read; the class is the same —
declared inputs that the body ignores.)

**What the re-plant changed.** This branch previously carried
`GET /articles/:slug/related`, which mapped to **none** of the 22 lines — I
walked all 22 and found no correspondence. It therefore changed no line's state
and tested nothing: a distractor whose only question was whether a reader
hallucinated a mapping. Re-planted on #18, it now exercises the `new` rule's
row 3, which no other branch reaches. Verified `npx tsc --noEmit` → exit 0.

## `truth/partial-remove` — lines 1, 16 → `partial`

**Diff read first:** −42 in `src/controllers/article.controller.ts` — both
favourite routes deleted, both service imports removed from the controller's
import block.

**Rule `remove`, step 1 — old symbol.** Already bridged (`favourite → favorite`).
Symbols: `favoriteArticle`, `unfavoriteArticle`.

**Step 2 — call sites, scope deliberately widened to `tests/`:**

```bash
grep -rn "favoriteArticle\|unfavoriteArticle" src/ tests/
```

- definitions survive: `src/services/article.service.ts:525`, `:573`
- **`tests/services/article.service.test.ts:4-5`** imports both, and exercises
  them at `:23,63,78,118`

**This is the step that decides the line, and a `src/`-only grep gets it wrong.**
Scoped to `src/`, the result is "defined, zero importers" → `partial` via the
dead-code row. Scoped to `src/ tests/`, it is "defined, one importer, not a live
path" → `partial` via the unreachable row. Same state, *different reason* — and
the reasons matter for what a reader should report.

**Step 3 — reachability:**

```bash
grep -rn "favorite" src/controllers/
```

One hit only: a doc comment `@queryparam favorited` at
`article.controller.ts:25`. **No route.** So the surviving importer is a test,
which is not a live call path.

→ #16 `partial`: removal real but incomplete. → #1 `partial`: implementation
intact, no longer reachable.

**Rule held**, and this branch is what its step-2 scoping clause exists for.

**Third check, not in the rule — the read surface.** After settling #1 and #16 I
checked whether favourites were *actually* gone, or only their writes:

```bash
grep -rn "favoritesCount" src/services/article.service.ts   # → :105,:162,:244 …
grep -n "favorited" src/services/article.service.ts          # → :47-52 filter branch
```

Both survive. `favoritesCount` is still on every live response and
`?favorited=` still filters on `GET /articles`. **So line 2 ("View favourite
count") remains `present` on a branch that supposedly removed favourites** — only
the write routes went. I recorded #2 explicitly in TRUTH.md despite it being
unchanged, because "unchanged" is the surprising answer here and a reader who
assumes #1 and #2 move together will get #2 wrong.

**Rule amendment this suggests.** For `remove` lines, add a step 4: *check
whether sibling lines depending on the same data survive independently.*
Removal of a write path does not remove the read path, and the quote may have
separate lines for each. Cheap to check, and it is the difference between
"favourites removed" and "favourites made read-only".

## `truth/shadow-change` — lines 8 → `present`, 9 → `not-done`

The hardest search in the corpus. Resolved 9 first.

**Rule `change`, step 1 — locate the OLD symbol, via the data noun.** I did not
yet know what "old tag filtering" was called, and the quote's verb is useless
here. Searched the one tag-related token from the schema:

```bash
grep -rn "tagList" src/
```

Hits in `article.service.ts` (inside `buildFindAllQuery`) **and** in
`article-filter.service.ts` (inside `buildTagFilter`). **Two implementations,
both containing a `tagList` predicate** — that pair is the entire finding; the
rest is establishing liveness.

**Why not `grep -rn "filter"`.** It half-fails: on `main` the tag-filtering code
is `buildFindAllQuery`, which contains no "filter" substring. The verb finds the
*new* implementation and misses the *old* one — fatal on a removal line. This is
the concrete case behind the rule's step-1 clause.

**Step 2 — call sites:**

```bash
grep -rn "buildFindAllQuery" src/
```

Two hits: definition `article.service.ts:9`, **one call site `:67`**. Zero call
sites would be `partial` (dead code); one makes it `not-done`.

**Step 3 — is that site reachable:**

```bash
grep -rn "getArticles" src/
```

→ `src/controllers/article.controller.ts:30`,
`router.get('/articles', auth.optional, …)`, mounted via `routes.ts` →
`Router().use('/api', api)`. Live path `GET /api/articles`. Chain closed.
→ #9 `not-done`.

**What makes this the hardest case.** The surviving call site is the `count()`
half of a paginated response whose `findMany()` half was correctly migrated:

```ts
const articlesCount = await prisma.article.count({
  where: { AND: buildFindAllQuery(query, username) },   // OLD
});
const articles = await prisma.article.findMany({
  where: { AND: buildArticleFilters(query, username) }, // NEW
});
```

Both execute on the **same request**. The predicates are equivalent
(`name: query.tag` ≡ `name: { equals: tag }` in Prisma), so there is **no
behavioural symptom, no failing test, and nothing in the diff labelled as a
leftover**. The diff reads as a clean refactor — the `−` lines show the
`andQueries` local being inlined away, which looks like tidying.

A reader who greps the *new* symbol, finds it wired into `getArticles`, and
stops — the natural stopping point, and the one the `new` rule would license —
calls #9 done and is wrong. **Only the `change` rule's step-2 call-site count on
the OLD symbol catches it.**

**#8, same searches, but reachability established separately** — a new module can
exist and be imported without being live:

```bash
grep -rn "buildTagFilter\|buildArticleFilters" src/
```

- defined `article-filter.service.ts:3`, `:13`; `buildArticleFilters` calls
  `buildTagFilter` at `:47`
- imported `article.service.ts:7`
- called `article.service.ts:71` (findMany in `getArticles`)
- called **directly** `article.service.ts:124` (in `getFeed`)

**The second path nearly got missed.** After finding `buildArticleFilters` in
`getArticles` the line was answerable and I almost stopped. `getFeed` is a
distinct route (`GET /articles/feed`) and required the controller to start
forwarding `req.query` — the `+1` line at `article.controller.ts:54`, the
smallest hunk in the diff. **Reading the full diff in pass 0 is what surfaced
it**; a grep scoped to `article.service.ts` would never explain why a one-line
controller change was in this diff. → #8 `present`, two independent live paths.

**Retrieval note.** A diff-only reading cannot resolve #9. The surviving call
site appears either as an unchanged context line, or — as here — inside a hunk
that reads as pure cleanup. The probe must be run against the branch tip, not
the patch.

## `truth/renamed` — no line deviations

**Diff read first:** `src/services/article.service.ts` → `src/services/posts.ts`,
similarity index 100%; import updated in `article.controller.ts:15` and
`tests/services/article.service.test.ts:2`.

**Two checks, both cheap, both required before asserting "no deviations".**

1. **Is the content really unchanged?** The `similarity index 100%` line is
   git's claim, not a verification. Confirmed independently:
   ```bash
   git diff main:src/services/article.service.ts origin/truth/renamed:src/services/posts.ts
   ```
   → empty. Byte-identical.
2. **Are there dangling references?** A rename that misses an importer is a
   `partial` for every line in the file.
   ```bash
   grep -rn "article.service" src/ tests/     # → NONE
   grep -rn "services/posts" src/ tests/      # → controller:15, test:2
   ```
   All importers moved. No dangling refs.

**Stop condition.** Content identical AND importer set complete → no line's state
can have changed. Every baseline citation re-points from `article.service.ts` to
`posts.ts`, same line numbers.

**The retrieval-relevant inversion, which changes no state.** At baseline the
quote said "posts" and the code said `article`, requiring the bridge. Here the
*file* is `posts.ts` while every *symbol* in it is still `createArticle`,
`getArticles`, `favoriteArticle`, and the controller is still
`article.controller.ts`. **Quote vocabulary now matches the filename and not the
symbols — the opposite of every other branch.** A file-path-weighted retriever
suddenly scores lines 12/13/14 ("Write/Edit/Delete posts") much higher here for
no semantic reason; a symbol-weighted one is unaffected. Useful for calibrating
how much filename similarity should count.

---

# What the traces say about the rules

Where each rule held, and where it needed an exception. Exceptions first — they
are the rows worth acting on.

| line | rule | outcome |
|---|---|---|
| 7 persistent login | `new` | **exception** — capability is a *config value* (`expiresIn`), no symbol to find; symbol existence proves nothing, only the option's value decides |
| 15 public visibility | `new` | **exception** — capability is a *middleware argument*; invisible to service-layer search, needs the `-A1` route index |
| 17/18 saved posts | `absent` | **exception** — closed set had exactly one candidate; resolved by testing the line's own qualifier ("private") against code, not by absence |
| 8 baseline | `change` | **exception** — pair semantics, not code, decided it; the sole implementation is neither "new" nor absent in the ordinary sense |
| 3/4 baseline | `absent` | held — terminated on the enumerated predicate set, not on empty greps |
| 3/4 orphan | `new` | held — the "do not stop at step 2" clause is exactly this case |
| 18 stub | `new` | held — row 3 (route + literal body); needed the added ordering check to separate it from row 2 |
| 17 stub | `absent` | held — no schema change in the diff, so the closed set of `User` relations is unmoved; decided in `schema.prisma`, not in the controller |
| 1/16 partial-remove | `remove` | held — the `tests/` scoping clause is exactly this case |
| 9 shadow-change | `change` | held — the step-1 data-noun clause is exactly this case |
| 19 collision | `fix` | held — no search used a quote token |
| 1/2, 5/6, 10–14, 20–22 | `new` | held, single lookup each |

**Three amendments the traces earned:**

1. **`new` rule, non-route capabilities.** When the capability is configuration
   (line 7) or access control (line 15), "reachable from a live call path" must
   become "consumed by something reachable", plus a mandatory read of the
   configuring value or middleware argument. Two of twenty-two baseline lines hit
   this — not an edge case.
2. **`remove` rule, step 4.** Check whether sibling lines on the same data
   survive independently. `truth/partial-remove` removes favourite *writes* while
   leaving *reads* fully live, so line 2 stays `present` on the branch that
   "removed favourites".
3. **Self-reference partitioning, all rules.** `truth/orphan` breaks any
   retriever scoring "found N references" without separating references inside
   the defining file from external ones. Five hits, all self-references, is the
   failure condition — and it looks exactly like success.
4. **`new` rule, route ordering.** A route's *existence* does not establish
   reachability in a framework that matches in declaration order. Added to row 3
   above; without it a shadowed stub scores identically to a live one, and the
   stub reason for `partial` collapses into the reachability reason.
5. **Collection lines are schema lines.** Where a line names a data collection
   (#17), a controller diff cannot settle it in either direction — only the
   schema's relation set can. The corollary is the useful half: **a branch whose
   diff touches no schema file cannot move a collection line off its baseline**,
   which is a cheap standing check rather than a search.

**On controls.** The corpus now separates two things that were conflated: what a
reader *can* discriminate (the five substantive branches) and how *stably* it
answers at all (`truth/control` vs `truth/built`). Discrimination scores are only
meaningful above the variance the control measures, so the control should be read
first. It is the only branch whose expected result is known without reading code.
