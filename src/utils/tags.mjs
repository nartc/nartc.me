/**
 * Tag identity. Two spellings are the same tag when their keys are equal.
 * @param {string} name
 * @returns {string}
 */
export function tagKey(name) {
	return name.trim().toLowerCase();
}

/**
 * URL segment for a tag, derived from its key.
 * @param {string} name
 * @returns {string}
 */
export function tagSlug(name) {
	const slug = tagKey(name)
		.normalize("NFKD")
		.replace(/\p{M}/gu, "")
		.replace(/\+/g, "plus")
		.replace(/#/g, "sharp")
		.replace(/(\d)\.(?=\d)/g, "$1-")
		.replace(/[.'’]/g, "")
		.replace(/[^a-z0-9]+/g, "-")
		.replace(/^-+|-+$/g, "");
	if (!slug) {
		throw new Error(
			`Tag "${name}" has no URL slug: a tag needs at least one ASCII letter or digit.`,
		);
	}
	return slug;
}

/**
 * @param {string} name
 * @returns {string}
 */
export function tagHref(name) {
	return `/tag/${tagSlug(name)}/`;
}

/**
 * One page per tag that has a visible post. Checks every post, drafts
 * included, so a bad tag fails while drafting rather than at publish.
 * @template {{ id: string, data: { tags: string[], draft: boolean } }} T
 * @param {T[]} posts in display order
 * @param {{ includeDrafts: boolean }} options
 * @returns {{ slug: string, label: string, posts: T[] }[]}
 */
export function buildTagPages(posts, { includeDrafts }) {
	/** @type {Map<string, Map<string, { label: string, ids: string[] }>>} */
	const keysBySlug = new Map();
	for (const post of posts) {
		for (const tag of post.data.tags) {
			let slug;
			try {
				slug = tagSlug(tag);
			} catch (error) {
				const message =
					error instanceof Error ? error.message : String(error);
				throw new Error(`Post "${post.id}": ${message}`, {
					cause: error,
				});
			}
			const key = tagKey(tag);
			let keys = keysBySlug.get(slug);
			if (!keys) {
				keys = new Map();
				keysBySlug.set(slug, keys);
			}
			const entry = keys.get(key);
			if (entry) {
				if (!entry.ids.includes(post.id)) entry.ids.push(post.id);
			} else {
				keys.set(key, { label: tag, ids: [post.id] });
			}
		}
	}
	for (const [slug, keys] of keysBySlug) {
		if (keys.size > 1) {
			const spellings = [...keys.values()]
				.map(
					({ label, ids }) =>
						`"${label}" (${ids.map((id) => `post "${id}"`).join(", ")})`,
				)
				.join(" and ");
			throw new Error(
				`Tags ${spellings} are different tags but share the URL /tag/${slug}/. Rename one of them.`,
			);
		}
	}

	/** @type {Map<string, { slug: string, label: string, posts: T[] }>} */
	const pages = new Map();
	for (const post of posts) {
		if (post.data.draft && !includeDrafts) continue;
		for (const tag of post.data.tags) {
			const key = tagKey(tag);
			let page = pages.get(key);
			if (!page) {
				page = { slug: tagSlug(tag), label: tag, posts: [] };
				pages.set(key, page);
			}
			if (!page.posts.includes(post)) page.posts.push(post);
		}
	}
	return [...pages.values()];
}
