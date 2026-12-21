import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { buildTagPages, tagHref, tagSlug } from "./tags.mjs";

const post = (id, tags, draft = false) => ({ id, data: { tags, draft } });
const page = (pages, slug) => pages.find((entry) => entry.slug === slug);
const ids = (entry) => entry.posts.map(({ id }) => id);

// Today's tags: [name, old path as today's hrefs request it, new slug].
const urls = [
	["AI", "/tag/ai", "ai"],
	["Analog", "/tag/analog", "analog"],
	["Angular", "/tag/angular", "angular"],
	["Angular Three", "/tag/angular%20three", "angular-three"],
	["Astro", "/tag/astro", "astro"],
	["AutoMapper", "/tag/automapper", "automapper"],
	["Career", "/tag/career", "career"],
	["Docusaurus", "/tag/docusaurus", "docusaurus"],
	["Material", "/tag/material", "material"],
	["NgRx", "/tag/ngrx", "ngrx"],
	["Nx", "/tag/nx", "nx"],
	["Performance", "/tag/performance", "performance"],
	["Programming", "/tag/programming", "programming"],
	["React", "/tag/react", "react"],
	["Three.js", "/tag/three.js", "threejs"],
	["TypeScript", "/tag/typescript", "typescript"],
];

test("today's tags keep their URLs or move to a clean slug", () => {
	assert.equal(urls.length, 16);
	for (const [name, oldPath, slug] of urls) {
		assert.equal(tagSlug(name), slug);
		assert.equal(tagHref(name), "/tag/" + slug + "/");
		assert.equal("/tag/" + encodeURI(name.toLowerCase()), oldPath);
	}
});

test("_redirects has exactly one 301 per changed tag URL", () => {
	const file = readFileSync(
		new URL("../../public/_redirects", import.meta.url),
		"utf8",
	);
	const rules = file
		.split("\n")
		.map((line) => line.trim())
		.filter((line) => line && !line.startsWith("#"))
		.map((line) => line.split(/\s+/));
	const expected = urls
		.filter(([, oldPath, slug]) => oldPath !== `/tag/${slug}`)
		.map(([, oldPath, slug]) => [oldPath, `/tag/${slug}/`, "301"]);
	assert.equal(expected.length, 2);
	assert.deepEqual(rules, expected);
});

test("slugs for other tag shapes", () => {
	for (const [name, slug] of [
		["C++", "cplusplus"],
		["C#", "csharp"],
		["Vue 3.5", "vue-3-5"],
		[".NET", "net"],
		["RxJS/NgRx", "rxjs-ngrx"],
		["Café", "cafe"],
		["(beta)", "beta"],
	]) {
		assert.equal(tagSlug(name), slug);
	}
});

test("a tag without an ASCII letter or digit throws naming the tag", () => {
	for (const name of ["日本語", "!!!"]) {
		assert.throws(
			() => tagSlug(name),
			(error) =>
				error instanceof Error &&
				error.message.includes(`"${name}"`) &&
				error.message.includes("ASCII letter or digit"),
		);
	}
	assert.throws(
		() =>
			buildTagPages([post("japanese", ["日本語"], true)], {
				includeDrafts: false,
			}),
		(error) =>
			error instanceof Error &&
			error.message.includes('"日本語"') &&
			error.message.includes('"japanese"'),
	);
});

test("tags match exactly", () => {
	const pages = buildTagPages(
		[post("ai", ["AI"]), post("email", ["Email"])],
		{ includeDrafts: false },
	);
	assert.deepEqual(ids(page(pages, "ai")), ["ai"]);
});

test("a tag does not match a longer tag that contains it", () => {
	const pages = buildTagPages(
		[post("three", ["Angular Three"]), post("angular", ["Angular"])],
		{ includeDrafts: false },
	);
	assert.deepEqual(ids(page(pages, "angular")), ["angular"]);
	assert.deepEqual(ids(page(pages, "angular-three")), ["three"]);
});

test("draft-only tags get a page only when drafts are included", () => {
	const posts = [
		post("draft", ["Draft Only"], true),
		post("angular", ["Angular"]),
	];
	const published = buildTagPages(posts, { includeDrafts: false });
	assert.equal(page(published, "draft-only"), undefined);
	for (const entry of published) {
		assert.ok(!ids(entry).includes("draft"));
	}
	const all = buildTagPages(posts, { includeDrafts: true });
	assert.deepEqual(ids(page(all, "draft-only")), ["draft"]);
});

test("case variants share one page labelled with the first spelling", () => {
	const pages = buildTagPages(
		[
			post("first", ["Angular"]),
			post("second", ["angular"]),
			post("twice", ["Angular", "ANGULAR"]),
		],
		{ includeDrafts: false },
	);
	assert.equal(pages.length, 1);
	assert.equal(pages[0].slug, "angular");
	assert.equal(pages[0].label, "Angular");
	assert.deepEqual(ids(pages[0]), ["first", "second", "twice"]);
});

test("different tags with one slug throw, even on a hidden draft", () => {
	const check = (error) =>
		error instanceof Error &&
		error.message.includes("Three.js") &&
		error.message.includes("ThreeJS") &&
		error.message.includes("/tag/threejs/");
	assert.throws(
		() =>
			buildTagPages([post("a", ["Three.js"]), post("b", ["ThreeJS"])], {
				includeDrafts: false,
			}),
		check,
	);
	assert.throws(
		() =>
			buildTagPages(
				[post("a", ["Three.js"]), post("b", ["ThreeJS"], true)],
				{ includeDrafts: false },
			),
		check,
	);
});

test("regex characters in tags are plain text", () => {
	const pages = buildTagPages(
		[post("cpp", ["C++"]), post("beta", ["(beta)"])],
		{ includeDrafts: false },
	);
	assert.deepEqual(ids(page(pages, "cplusplus")), ["cpp"]);
	assert.deepEqual(ids(page(pages, "beta")), ["beta"]);
});

test("the input is not mutated", () => {
	const posts = [
		post("b", ["Angular", "ANGULAR"]),
		post("a", ["React"], true),
		post("c", ["angular"]),
	];
	const before = structuredClone(posts);
	const order = [...posts];
	buildTagPages(posts, { includeDrafts: false });
	buildTagPages(posts, { includeDrafts: true });
	assert.deepEqual(posts, before);
	assert.ok(posts.every((entry, index) => entry === order[index]));
});

test("a draft sharing a published tag stays hidden and doesn't set the label", () => {
	const posts = [
		post("newer-draft", ["ANGULAR"], true),
		post("older", ["Angular"]),
	];
	const published = buildTagPages(posts, { includeDrafts: false });
	assert.equal(published.length, 1);
	assert.equal(published[0].label, "Angular");
	assert.deepEqual(ids(published[0]), ["older"]);
	const all = buildTagPages(posts, { includeDrafts: true });
	assert.equal(all.length, 1);
	assert.equal(all[0].label, "ANGULAR");
	assert.deepEqual(ids(all[0]), ["newer-draft", "older"]);
});

test("whitespace, apostrophes, version numbers and symbol-only tags", () => {
	for (const [name, slug] of [
		[" Angular ", "angular"],
		["What's New", "whats-new"],
		["What’s New", "whats-new"],
		["1.2.3", "1-2-3"],
		["+", "plus"],
		["#", "sharp"],
	]) {
		assert.equal(tagSlug(name), slug);
	}
	const pages = buildTagPages(
		[post("a", ["Angular"]), post("b", [" angular "])],
		{ includeDrafts: false },
	);
	assert.equal(pages.length, 1);
	assert.deepEqual(ids(pages[0]), ["a", "b"]);
});

test("a collision names every post that uses each spelling", () => {
	assert.throws(
		() =>
			buildTagPages(
				[
					post("one", ["Three.js"]),
					post("two", ["ThreeJS"]),
					post("three", ["three.js"]),
				],
				{ includeDrafts: false },
			),
		(error) =>
			error instanceof Error &&
			['"one"', '"two"', '"three"'].every((id) =>
				error.message.includes(id),
			),
	);
});
