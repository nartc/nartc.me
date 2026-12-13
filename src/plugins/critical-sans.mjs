import { createHash } from "node:crypto";
import { readdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";

const fontFile = new URL("../fonts/dm-sans-latin.woff2", import.meta.url);
const fontHash =
	"6ee037eabbe7a0bc5c939fa3ff1bdcb887533d8fd70df2de7b67b2bbf9da94ba";
const stylesheet =
	'<link href="https://fonts.googleapis.com/css2?family=DM+Sans:ital,wght@0,400..700;1,400..700&family=IBM+Plex+Mono:ital,wght@0,400;0,500;0,700;1,400;1,500;1,700&display=swap" rel="stylesheet">';
const remainingFaces = stylesheet.replace(
	"0,400..700;1,400..700",
	"1,400..700",
);

// Keep Google's original Latin-ext and Latin ranges and source order. A
// second upright face in the Google sheet can cause a second load in WebKit.
function fontTags(bytes) {
	if (createHash("sha256").update(bytes).digest("hex") !== fontHash) {
		throw new Error("Unexpected DM Sans asset; see src/fonts/README.md");
	}

	const url = "data:font/woff2;base64," + bytes.toString("base64");
	const tags = `<style>@font-face {
  font-family: 'DM Sans';
  font-style: normal;
  font-weight: 400 700;
  font-display: swap;
  src: url(https://fonts.gstatic.com/s/dmsans/v17/rP2Yp2ywxg089UriI5-g4vlH9VoD8Cmcqbu6-K6z9mXgjU0.woff2) format('woff2');
  unicode-range: U+0100-02BA, U+02BD-02C5, U+02C7-02CC, U+02CE-02D7, U+02DD-02FF, U+0304, U+0308, U+0329, U+1D00-1DBF, U+1E00-1E9F, U+1EF2-1EFF, U+2020, U+20A0-20AB, U+20AD-20C4, U+2113, U+2C60-2C7F, U+A720-A7FF;
}</style><link rel="preload" as="font" type="font/woff2" crossorigin href="${url}"><style>@font-face {
  font-family: 'DM Sans';
  font-style: normal;
  font-weight: 400 700;
  font-display: swap;
  src: url(${url}) format("woff2"),url(https://fonts.gstatic.com/s/dmsans/v17/rP2Yp2ywxg089UriI5-g4vlH9VoD8Cmcqbu0-K6z9mXg.woff2) format('woff2');
  unicode-range: U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD;
}</style>`;

	// The preload gets decoding started before layout. Keep both copies
	// close enough for gzip to encode the second as a back-reference.
	const first = tags.indexOf(url);
	const last = tags.lastIndexOf(url);
	if (
		first === last ||
		Buffer.byteLength(tags.slice(first, last)) >= 32_500
	) {
		throw new Error("DM Sans preload and face must share a gzip window");
	}
	return tags;
}

function transform(html, tags) {
	// Astro leaves angle brackets in quoted meta values and Expressive
	// Code's data-code attributes. Scan whole tags, stopping at the body.
	const boundaries = [];
	const markup = /<!--[\s\S]*?-->|<(?:[^<>"']|"[^"]*"|'[^']*')+>/g;
	for (const match of html.matchAll(markup)) {
		if (/^<body\b/i.test(match[0])) break;
		if (/^<\/?head\b/i.test(match[0])) boundaries.push(match);
	}
	const [open, close, extra] = boundaries;
	if (open?.[0] !== "<head>" || close?.[0] !== "</head>" || extra) {
		throw new Error("Expected one generated head");
	}

	const start = open.index + open[0].length;
	const head = html.slice(start, close.index);
	if (
		!head.includes(stylesheet) ||
		head.match(/fonts\.googleapis\.com\/css/g)?.length !== 1 ||
		head.includes("data:font/woff2") ||
		head.includes("fonts.gstatic.com/s/dmsans/") ||
		/@font-face\s*\{[^}]*font-family:\s*["']?DM Sans\b/i.test(head)
	) {
		throw new Error(
			"Unexpected Layout font configuration; see src/fonts/README.md",
		);
	}

	// Astro emits its generated styles after Layout's explicit head tags.
	// Inserting the data earlier delays discovery of those styles.
	return (
		html.slice(0, start) +
		head.replace(stylesheet, remainingFaces) +
		tags +
		html.slice(close.index)
	);
}

export function criticalSans() {
	return {
		name: "critical-sans",
		hooks: {
			async "astro:build:generated"({ dir }) {
				const tags = fontTags(await readFile(fontFile));
				const files = await readdir(dir, {
					recursive: true,
					withFileTypes: true,
				});
				for (const entry of files) {
					// Layout pages are directory indexes. Starlight emits 404.html.
					if (!entry.isFile() || entry.name !== "index.html")
						continue;
					const file = join(entry.parentPath, entry.name);
					const html = await readFile(file, "utf8");
					try {
						await writeFile(file, transform(html, tags));
					} catch (cause) {
						throw new Error(
							`critical-sans: ${file}: ${cause.message}`,
							{ cause },
						);
					}
				}
			},
		},
	};
}
