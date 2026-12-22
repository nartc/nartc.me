/**
 * A heading listed in the post outline, in document order.
 * `top` is its distance from the top of the window, in CSS pixels.
 * @typedef {{ id: string, top: number }} Heading
 */

/**
 * What the window shows. `line` already includes any slack; `height` is the
 * window's height, `scrollTop` the page's scroll position and `maxScroll` the
 * furthest it can scroll. `pinId` is the heading the reader just picked from
 * the outline, if any.
 * @typedef {{ line: number, height: number, scrollTop: number, maxScroll: number, pinId: string | null }} View
 */

/**
 * The section being read: the last heading that has reached the line.
 * At the end of the page, headings below the line that are still on screen
 * can never reach it. Then the one the reader picked wins, else the last.
 * @param {readonly Heading[]} headings
 * @param {View} view
 * @returns {string | null}
 */
export function currentSection(headings, view) {
	let passed = -1;
	while (
		passed + 1 < headings.length &&
		headings[passed + 1].top <= view.line
	)
		passed++;
	const passedId = passed < 0 ? null : headings[passed].id;
	const pinned =
		view.pinId === null
			? -1
			: headings.findIndex(({ id }) => id === view.pinId);
	const onScreen = (/** @type {number} */ index) =>
		headings[index].top >= 0 && headings[index].top < view.height;

	// Within the end tolerance of the top, the page can't really scroll.
	if (view.maxScroll <= 1) {
		return pinned >= 0 && (pinned <= passed || onScreen(pinned))
			? headings[pinned].id
			: passedId;
	}
	if (view.scrollTop < view.maxScroll - 1) return passedId;

	if (
		pinned >= 0 &&
		(pinned === passed || (pinned > passed && onScreen(pinned)))
	)
		return headings[pinned].id;
	let last = passed;
	for (let index = passed + 1; index < headings.length; index++)
		if (onScreen(index)) last = index;
	return last < 0 ? null : headings[last].id;
}

/**
 * Where a scroll box must scroll so an item sits inside it, `pad` pixels
 * from either edge. Both rectangles are relative to the window.
 * @param {{ top: number, bottom: number }} item
 * @param {{ top: number, bottom: number, scrollTop: number }} box
 * @param {number} pad
 * @returns {number | null} the new scrollTop, or null if no scroll is needed
 */
export function revealOffset(item, box, pad) {
	if (item.top < box.top + pad)
		return box.scrollTop + item.top - box.top - pad;
	if (item.bottom > box.bottom - pad)
		return box.scrollTop + item.bottom - box.bottom + pad;
	return null;
}
