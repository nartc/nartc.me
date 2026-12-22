import assert from "node:assert/strict";
import { test } from "node:test";
import { currentSection, revealOffset } from "./outline-spy.mjs";

// A 800px window scrolled into a 5000px page; the line sits at 36px
// (2rem scroll margin plus 4px of slack).
const view = (overrides = {}) => ({
	line: 36,
	height: 800,
	scrollTop: 1000,
	maxScroll: 4200,
	pinId: null,
	...overrides,
});
const headings = (...tops) => tops.map((top, i) => ({ id: `h${i}`, top }));
const atEnd = { scrollTop: 4200 };

const cases = [
	["no headings", [], view(), null],
	["before the first heading", headings(300, 900), view(), null],
	["a heading exactly on the line", headings(36, 900), view(), "h0"],
	[
		"a heading 1px under the line is still next",
		headings(-400, 37),
		view(),
		"h0",
	],
	[
		"a clicked heading lands on the scroll margin",
		headings(-400, 32),
		view(),
		"h1",
	],
	[
		"several short sections on screen: the last one reached",
		headings(-200, 20, 120, 260),
		view(),
		"h1",
	],
	[
		"a long section with no heading on screen",
		headings(-3000, -40, 2400),
		view(),
		"h1",
	],
	// An h2 followed by its h3s is one flat list: the deepest reached wins.
	["an h3 replaces its h2", headings(-600, -10, 500), view(), "h1"],
	[
		"not at the end, a pin is ignored",
		headings(-600, 10, 300),
		view({ pinId: "h2" }),
		"h1",
	],
	[
		"at the end without a pin: the last on screen",
		headings(-600, 10, 300, 600),
		view(atEnd),
		"h3",
	],
	[
		"at the end, a pin below the line wins",
		headings(-600, 10, 300, 600),
		view({ ...atEnd, pinId: "h2" }),
		"h2",
	],
	[
		"at the end, a pin on the passed heading wins",
		headings(-600, 10, 300, 600),
		view({ ...atEnd, pinId: "h1" }),
		"h1",
	],
	[
		"at the end, a pin far above is ignored",
		headings(-600, 10, 300, 600),
		view({ ...atEnd, pinId: "h0" }),
		"h3",
	],
	[
		"at the end, nothing below the line",
		headings(-600, 10),
		view(atEnd),
		"h1",
	],
	[
		"at the end within 1px",
		headings(-600, 10, 300),
		view({ scrollTop: 4199.2 }),
		"h2",
	],
	[
		"2px from the end is not the end",
		headings(-600, 10, 300),
		view({ scrollTop: 4198 }),
		"h1",
	],
	[
		"a heading past the bottom edge is not on screen",
		headings(-600, 10, 300, 800),
		view(atEnd),
		"h2",
	],
	[
		"a page that cannot scroll, no pin",
		headings(100, 300),
		view({ scrollTop: 0, maxScroll: 0 }),
		null,
	],
	[
		"a page that scrolls 1px, at the top: nothing marked",
		headings(100, 300),
		view({ scrollTop: 0, maxScroll: 1 }),
		null,
	],
	[
		"a page that scrolls 2px, at the top, is not at the end",
		headings(100, 300),
		view({ scrollTop: 0, maxScroll: 2 }),
		null,
	],
	[
		"a page that cannot scroll, the pin on screen",
		headings(100, 300),
		view({ scrollTop: 0, maxScroll: 0, pinId: "h1" }),
		"h1",
	],
	[
		"a page that cannot scroll, a pin above the line",
		headings(-50, 30, 300),
		view({ scrollTop: 0, maxScroll: 0, pinId: "h0" }),
		"h0",
	],
	[
		"an unknown pin is ignored",
		headings(-600, 10, 300),
		view({ ...atEnd, pinId: "gone" }),
		"h2",
	],
];

for (const [name, list, v, expected] of cases) {
	test(`currentSection: ${name}`, () => {
		assert.equal(currentSection(list, v), expected);
	});
}

const box = { top: 100, bottom: 500, scrollTop: 200 };
test("revealOffset: an item inside the box needs no scroll", () => {
	assert.equal(revealOffset({ top: 200, bottom: 240 }, box, 8), null);
});
test("revealOffset: an item touching the padded edges needs no scroll", () => {
	assert.equal(revealOffset({ top: 108, bottom: 492 }, box, 8), null);
});
test("revealOffset: an item above the box scrolls up to it", () => {
	assert.equal(revealOffset({ top: 60, bottom: 100 }, box, 8), 152);
});
test("revealOffset: an item below the box scrolls down to it", () => {
	assert.equal(revealOffset({ top: 520, bottom: 560 }, box, 8), 268);
});
