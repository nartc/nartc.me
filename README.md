# nartc.me

Personal blog of Chau Tran, built with [Astro](https://astro.build) and deployed on Netlify.

## Setup

Use the Node version in `.node-version` (Netlify reads it from `netlify.toml`) and the pnpm version in `package.json`'s `packageManager` field. If your global pnpm is a different version, prefix the commands with `npx pnpm@<that version>` instead of `pnpm`.

```sh
pnpm install --frozen-lockfile
```

## Commands

| Command                              | What it does                                                                   |
| ------------------------------------ | ------------------------------------------------------------------------------ |
| `pnpm dev`                           | Dev server at `localhost:4321`. Drafts show here.                              |
| `pnpm build`                         | `astro check`, then a production build into `dist/`. Draft pages are left out. |
| `pnpm preview`                       | Serves `dist/` locally. Run `pnpm build` first.                                |
| `node --test src/plugins/*.test.mjs` | Tests for the build plugins in `src/plugins/`.                                 |

## Writing a post

1. Add `src/content/blogs/<file>.md` (or `.mdx`) with this frontmatter:

    ```yaml
    ---
    title: My post
    description: One or two sentences for the feed, search results and link previews.
    slug: my-post # the URL becomes /blog/my-post/
    publishedAt: 2026-12-22
    tags: ["Angular"]
    draft: true
    ---
    ```

2. Put images in `src/assets/<slug>/` and reference them with relative paths. `.mdx` posts can also use `BlogImage` and Starlight's `Tabs` and `Card` components.
3. Preview with `pnpm dev`. Drafts show there, but not in the feed or in `pnpm build`. Images a draft imports still get bundled into the build, so don't commit any you need to keep private.
4. When it's ready, set `draft: false` and update `publishedAt` to the publish date.
5. Run `pnpm build` and `pnpm preview` once to check it.
6. Commit and push to `main`. Netlify builds and deploys it, and the post shows up in `/feed.xml`.
