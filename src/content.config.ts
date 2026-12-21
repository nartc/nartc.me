import { i18nLoader } from "@astrojs/starlight/loaders";
import { i18nSchema } from "@astrojs/starlight/schema";
import { glob } from "astro/loaders";
import { z } from "astro/zod";
import { defineCollection } from "astro:content";

const blogsCollection = defineCollection({
	loader: glob({ base: "./src/content/blogs", pattern: "**/*.{md,mdx}" }),
	schema: z.object({
		title: z.string(),
		description: z.string(),
		publishedAt: z.date(),
		tags: z.array(z.string()).default([]),
		draft: z.boolean().default(false),
	}),
});

// Starlight reads `i18n` and `docs` on every build. `en.json` is `{}`, so every
// default string stays; a key added there overrides Starlight's UI text.
// `docs` stays undefined on purpose (posts live in `blogs`). Starlight's
// routing/index.js still calls getCollection("docs"), so the build logs one
// "collection docs does not exist or is empty" warning. Recheck on each Starlight
// upgrade: if that call becomes guarded, drop this note.
export const collections = {
	blogs: blogsCollection,
	i18n: defineCollection({ loader: i18nLoader(), schema: i18nSchema() }),
};
