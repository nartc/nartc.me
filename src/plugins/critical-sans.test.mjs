import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { pathToFileURL } from "node:url";
import { brotliCompressSync, gzipSync } from "node:zlib";
import { criticalSans } from "./critical-sans.mjs";

const fonts =
	'<link href="https://fonts.googleapis.com/css2?family=DM+Sans:ital,wght@0,400..700;1,400..700&family=IBM+Plex+Mono:ital,wght@0,400;0,500;0,700;1,400;1,500;1,700&display=swap" rel="stylesheet">';
const css = '<link rel="stylesheet" href="/_astro/Layout.css">';
const page = `<!doctype html><html><head><title>Test</title>${fonts}${css}</head><body>Text</body></html>`;

async function fixture(t) {
	const root = await mkdtemp(join(tmpdir(), "critical-sans-"));
	t.after(() => rm(root, { recursive: true, force: true }));
	const generate = criticalSans().hooks["astro:build:generated"];
	return {
		write: (name, html) => writeFile(join(root, name), html),
		read: (name) => readFile(join(root, name), "utf8"),
		build: () => generate({ dir: pathToFileURL(root) }),
		root,
	};
}

test("only directory indexes change, and only inside the head", async (t) => {
	const site = await fixture(t);
	await mkdir(join(site.root, "blog/post"), { recursive: true });
	await site.write("index.html", page);
	await site.write("blog/post/index.html", page);
	await site.write("404.html", page);
	await site.write("feed.xml", page);
	await site.build();

	const result = await site.read("index.html");
	assert.equal(await site.read("blog/post/index.html"), result);
	assert.equal(await site.read("404.html"), page);
	assert.equal(await site.read("feed.xml"), page);
	assert.ok(
		result.startsWith(
			`<!doctype html><html><head><title>Test</title>${fonts.replace("0,400..700;", "")}${css}<style>`,
		),
	);
	assert.ok(result.endsWith("</style></head><body>Text</body></html>"));
	assert.equal(result.match(/font-weight: 400 700;/g).length, 2);
	assert.equal(result.match(/font-display: swap;/g).length, 2);
	assert.match(result, /unicode-range: U\+0100-02BA,/);
	assert.match(result, /unicode-range: U\+0000-00FF,/);
	assert.match(
		result,
		/url\(https:\/\/fonts\.gstatic\.com\/s\/dmsans\/v17\/[^)]+XgjU0\.woff2\)/,
	);
	await assert.rejects(site.build(), /Unexpected Layout font/);
});

test("literal head tags in metadata and copied code are not delimiters", async (t) => {
	const site = await fixture(t);
	const meta = '<meta name="description" content="An example <head></head>">';
	const button = '<button data-code="<head></head>">Copy</button>';
	await site.write(
		"index.html",
		page.replace(css, meta + css).replace("Text", button),
	);
	await site.build();
	const result = await site.read("index.html");
	assert.ok(result.includes(meta + css));
	assert.ok(result.endsWith(`</style></head><body>${button}</body></html>`));
});

test("the preload and Latin source share the pinned bytes and gzip window", async (t) => {
	const site = await fixture(t);
	await site.write("index.html", page);
	await site.build();
	const html = await site.read("index.html");
	const [, url, base64] = html.match(
		/<link rel="preload" as="font" type="font\/woff2" crossorigin href="(data:font\/woff2;base64,([^"]+))">/,
	);
	assert.equal(
		createHash("sha256")
			.update(Buffer.from(base64, "base64"))
			.digest("hex"),
		"6ee037eabbe7a0bc5c939fa3ff1bdcb887533d8fd70df2de7b67b2bbf9da94ba",
	);
	assert.equal(html.split(url).length, 3);
	assert.ok(
		html.includes(
			`src: url(${url}) format("woff2"),url(https://fonts.gstatic.com/s/dmsans/v17/`,
		),
	);
	assert.match(html, /Xg\.woff2\) format\('woff2'\);/);
	assert.ok(
		Buffer.byteLength(
			html.slice(html.indexOf(url), html.lastIndexOf(url)),
		) < 32_500,
	);
	for (const compress of [gzipSync, brotliCompressSync]) {
		assert.ok(compress(html).length - compress(page).length <= 27_000);
	}
});

test("rejects ambiguous heads and unknown or duplicate font owners", async (t) => {
	const site = await fixture(t);
	for (const input of [
		page.replace("<head>", ""),
		page.replace("</head>", ""),
		page.replace("<head>", "<head><HEAD>"),
		page.replace("</head>", "</head></head>"),
		page.replace("display=swap", "display=optional"),
		page.replace(fonts, fonts + fonts),
		page.replace(
			css,
			"<style>@font-face {font-family: 'DM Sans';src:local(Arial)}</style>",
		),
		page.replace(fonts, "").replace("Text", fonts),
		page.replace(
			css,
			"<style>@font-face{src:url(data:font/woff2;base64,AA)}</style>",
		),
	]) {
		await site.write("index.html", input);
		await assert.rejects(
			site.build(),
			/Expected one generated head|Unexpected Layout font/,
		);
		assert.equal(await site.read("index.html"), input);
	}
});
