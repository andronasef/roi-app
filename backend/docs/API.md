# Ro'i dashboard API (API keys)

Everything the dashboard does goes through one GraphQL endpoint, `POST /graphql`. Scripts can
call the same admin operations with an **API key** instead of a Google sign-in, for example
to push AI-made translations.

## API keys

- Create one in the dashboard: **API keys** page (Arabic UI: **مفاتيح API**) › name it › **Create**.
  The key (`roi_…`) is shown **once**; copy it then. Only its SHA-256 hash is stored.
- Send it on every request, either header works:
  - `X-Api-Key: roi_…`
  - `Authorization: Bearer roi_…`
- No cookie and no `x-roi-admin` header are needed with a key.
- A key can read and edit all content, edit translations and moderate suggestions. It **cannot**
  list, create or revoke API keys (only signed-in admins can).
- Changes made with a key are recorded in the audit log as `api-key:<key name>`.
- Revoke a key on the same page; it is rejected immediately (`API_KEY_REVOKED`).
- Rate limit: 60 requests per minute per IP, like the rest of the API. Request bodies are
  limited to 100 KB, so send translations in batches (about 25-50 items per call).
- Errors come back as GraphQL `errors` with HTTP 200: `UNAUTHENTICATED` (`API_KEY_INVALID`,
  `API_KEY_REVOKED`), `FORBIDDEN`, `BAD_REQUEST` (validation, with the field in the message,
  e.g. `items[3].text: …`), `NOT_FOUND`, `CONFLICT`.

```sh
export ROI_API=https://<your-backend-host>   # same host that serves /admin
export ROI_KEY=roi_xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx

# Helper used below: gql '<query>' '<variables json>'
gql() {
  curl -sS "$ROI_API/graphql" \
    -H "Content-Type: application/json" \
    -H "X-Api-Key: $ROI_KEY" \
    --data "$(jq -n --arg q "$1" --argjson v "${2:-null}" '{query: $q, variables: $v}')"
}
```

## Content model

Three kinds: `verse`, `name_of_god`, `blessing`. Arabic is the base language and lives in the
item's own fields; other languages (currently `en`) are **translations**.

| Kind          | Arabic fields                       | Translatable fields             |
|---------------|-------------------------------------|---------------------------------|
| `verse`       | `ref`, `text`, `textFemale`         | `ref`, `text`, `textFemale`     |
| `name_of_god` | `title`, `text`                     | `title`, `text`                 |
| `blessing`    | `title`, `text`, `verseRef`         | `title`, `text`, `verseRef`     |

Rules for text (Arabic and translations alike): the only token allowed in braces is
`{الاسم}` (replaced by the user's name in the app; keep it as-is in translations); no links,
images, raw HTML, URLs or emails; at most 5000 characters. `title`/`ref`/`verseRef`: at most
200 characters. Names of God and blessings use a small Markdown subset (bold, italic, `##`/`###`
headings, bullet lists, block quotes). `textFemale` (verses) is the female form of `text`.

`textFemale` in a translation: languages where "you" doesn't change with gender (English,
`femaleTextRequired: false` in `shared/src/languages.ts`) only need it when the wording
differs (he/she, man/woman); leave it out otherwise and the app shows `text` to everyone. It is
then not listed in `missingFields`. A missing female form never falls back to Arabic.

Any change (Arabic or translation) bumps the item's `version` and the global content version,
is audited, and reaches phones on their next sync. A translated field missing for a language
falls back to Arabic on the phone.

## List items

`adminVerses`, `adminNamesOfGod`, `adminBlessings` take `status: "active" | "deleted" | "all"`
(default `active`) and include each item's `translations`.

```sh
gql 'query { adminVerses(status: "active") {
  id ref text textFemale version
  translations { lang ref text textFemale }
} }'

gql 'query { adminNamesOfGod { id title text version translations { lang title text } } }'
gql 'query { adminBlessings { id title verseRef text version translations { lang title verseRef text } } }'
```

## List missing translations

`adminMissingTranslations(lang, kind?, limit = 100 (max 500), offset = 0)` returns active items
where a field that has Arabic content has no translation in `lang`, with the Arabic source and
`missingFields`. `kind` is optional (`verse`, `name_of_god`, `blessing`).

```sh
gql 'query ($lang: String!, $kind: String, $limit: Int, $offset: Int) {
  adminMissingTranslations(lang: $lang, kind: $kind, limit: $limit, offset: $offset) {
    total
    items { kind id version title text textFemale ref verseRef missingFields translation { text } }
  }
}' '{"lang": "en", "limit": 50}'
```

## Bulk upsert translations

`upsertContentTranslations(lang, items)`: up to 200 items, all in one transaction (one content
version bump, one audit entry). Any invalid item rejects the whole batch.

Per item: `kind` and `id` are required. A field you **omit** keeps its stored translation; a
field set to `null` or `""` clears it. Fields that the kind does not have are rejected, and
`textFemale` needs `text`. Items whose translation does not change are counted as `unchanged`
and keep their version. `lang` must be a translation language (`en`); `ar` is rejected.

```sh
gql 'mutation ($lang: String!, $items: [ContentTranslationItemInput!]!) {
  upsertContentTranslations(lang: $lang, items: $items) { contentVersion updated unchanged }
}' '{
  "lang": "en",
  "items": [
    {"kind": "verse", "id": "<verse id>", "ref": "John 3:16",
     "text": "For God so loved you, {الاسم}", "textFemale": null},
    {"kind": "name_of_god", "id": "<name id>", "title": "The Good Shepherd",
     "text": "**The Lord is my shepherd**; I shall not want."},
    {"kind": "blessing", "id": "<blessing id>", "title": "Peace",
     "verseRef": "John 14:27", "text": "Peace I leave with you."}
  ]
}'
```

A typical script: page through `adminMissingTranslations`, translate `text`/`title`/`ref`/
`verseRef`/`textFemale` (keeping `{الاسم}` and the Markdown), then upsert in batches.

To replace or clear one item's translation:

```sh
gql 'mutation ($kind: String!, $id: ID!, $lang: String!, $translation: ContentTranslationInput, $expectedVersion: Int) {
  setContentTranslation(kind: $kind, id: $id, lang: $lang, translation: $translation, expectedVersion: $expectedVersion) {
    id version translations { lang text ref }
  }
}' '{"kind": "verse", "id": "<verse id>", "lang": "en", "translation": {"text": "…", "ref": "John 3:16"}}'
# "translation": null clears the item's English translation.
```

`setContentTranslation` replaces the whole translation for that language (omitted fields are
cleared), unlike the bulk upsert.

## Edit an item (Arabic)

`updateVerse`, `updateNameOfGod`, `updateBlessing` replace the Arabic fields. Pass
`expectedVersion` (the `version` you read) to fail with `CONTENT_VERSION_CONFLICT` instead of
overwriting someone else's newer edit. Create with `createVerse` / `createNameOfGod` /
`createBlessing` (same `input` shapes); soft-delete / restore with
`softDeleteContent(kind, id)` / `restoreContent(kind, id)`.

```sh
gql 'mutation ($id: ID!, $input: UpdateVerseInput!, $expectedVersion: Int) {
  updateVerse(id: $id, input: $input, expectedVersion: $expectedVersion) { id version ref text }
}' '{"id": "<verse id>", "expectedVersion": 12,
     "input": {"ref": "يوحنا ٣: ١٦", "text": "لأنه هكذا أحبك يا {الاسم}", "textFemale": null}}'

# UpdateNameOfGodInput: { title, text }    UpdateBlessingInput: { title, verseRef, text }
```

## Public content by language (phones)

No key needed:

- `GET /snapshots/{verses|names_of_god|blessings}?lang=en`: full list in English, falling back
  to Arabic per field. Without `lang` (or with an unknown one) the Arabic file is served.
- `contentDelta(sinceVersion: Int!, lang: String)`: changes since a version, localized the same way.
