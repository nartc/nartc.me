# DM Sans Latin

`dm-sans-latin.woff2` is a modified copy of the upright Latin variable face
(DM Sans 9pt, version 4.004) from Google Fonts v17. Copyright 2014 The DM Sans
Project Authors (https://github.com/googlefonts/dm-fonts). Distributed under
the [SIL Open Font License 1.1](../../public/fonts/DM-Sans-OFL.txt).

The site uses weights 400–700. Removing weights below 400 lets the preload and
the embedded CSS source fit in one gzip window. Keep the original upper masters
through 1000: trimming at 700 changed intermediate advances. Keep glyph names
and IDs as well; dropping names changed rasterization in Chrome.

## Reproduce outside the build

Use HarfBuzz 15.2.0 and woff2 1.0.3 in a scratch directory. No download or
font tooling is needed for the site build.

```sh
curl -fSL https://fonts.gstatic.com/s/dmsans/v17/rP2Yp2ywxg089UriI5-g4vlH9VoD8Cmcqbu0-K6z9mXg.woff2 -o original.woff2
echo "468d56b6b25b05b70190b6c233d773f6f1770e8579827ce022a57f03fa8002fb  original.woff2" | shasum -a 256 -c -
woff2_decompress original.woff2
hb-subset original.ttf --unicodes='*' --variations='wght=400:400:1000' \
  --layout-features='*' --name-IDs='*' --name-languages='*' \
  --glyph-names --retain-gids -o dm-sans-latin.ttf
woff2_compress dm-sans-latin.ttf
echo "6ee037eabbe7a0bc5c939fa3ff1bdcb887533d8fd70df2de7b67b2bbf9da94ba  dm-sans-latin.woff2" | shasum -a 256 -c -
```

## Updating

Recheck the [upstream license](https://github.com/google/fonts/blob/main/ofl/dmsans/OFL.txt),
version, Unicode ranges and both Google backup URLs in
[`critical-sans.mjs`](../plugins/critical-sans.mjs). Compare coverage, shaped
advances at all four weights, line breaks and settled screenshots with the
upstream face before changing the asset and pinned hashes. Google still
supplies italic DM Sans and IBM Plex Mono.

Run `node --test src/plugins/*.test.mjs` and `pnpm build`. Check the built
HTML, not the dev server. Verify one normal Latin source, no duplicate
download, correct behavior with fonts blocked, and no change to the 404.
Compare first paint, link positions, and ClientRouter navigation on cold and
warm visits. Each fresh HTML response adds about 25 KB compressed, including
client navigations. Recheck gzip and Brotli growth (limit 27,000 bytes per
page); an increase in the distance between copies can double the gzip cost.

ClientRouter can prefetch on hover, so even a page the reader never opens can
incur that transfer. The integration expects Layout’s exact Google stylesheet
tag in each generated directory index. If the template or Astro’s serializer
changes, review the generated head and update the guard and tests together.
