import assert from "node:assert/strict";
import { test } from "node:test";
import { inlineCode } from "./inline-code.mjs";

const text = (value) => ({ type: "text", value });
const element = (tagName, ...children) => ({
	type: "element",
	tagName,
	properties: {},
	children,
});
const code = (value) => element("code", text(value));
const group = (...children) => ({
	...element("span", ...children),
	properties: { className: ["code-group"] },
});

function setup(
	processor = { name: "unified", options: { rehypePlugins: [] } },
) {
	const hook = inlineCode().hooks["astro:config:setup"];
	const config = { root: new URL("file:///site/"), markdown: { processor } };
	hook({ config });
	hook({ config });
	const plugins = processor.options.rehypePlugins;
	assert.equal(plugins.length, 1);
	return plugins[0]();
}

function render(node, path = "src/content/blogs/example.md") {
	const tree = { type: "root", children: [node] };
	const transform = setup();
	transform(tree, { cwd: "/site", path });
	const first = structuredClone(tree);
	transform(tree, { cwd: "/site", path });
	assert.deepEqual(tree, first);
	return tree.children[0];
}

test("only blog Markdown and MDX use the grouping pass", () => {
	assert.throws(() => setup({ name: "other" }), /unified/);
	for (const path of [
		"src/content/blogs/example.md",
		"/site/src/content/blogs/nested/example.mdx",
	]) {
		assert.deepEqual(
			render(element("p", code("x")), path),
			element("p", group(code("x"))),
		);
	}
	for (const path of [
		"",
		"src/content/blogs-old/a.md",
		"src/content/blogs/../other/a.md",
		"src/content/blogs/a.txt",
		"/other/src/content/blogs/a.md",
	]) {
		assert.deepEqual(
			render(element("p", code("x")), path),
			element("p", code("x")),
		);
	}
});

test("groups touching marks without changing whitespace or swallowing neighboring code", () => {
	const p = element(
		"p",
		text("Use  (["),
		code("<ng-template />"),
		text("]), ("),
		code("item"),
		text(")!\n"),
		code("a"),
		code("b"),
	);
	assert.deepEqual(
		render(p),
		element(
			"p",
			text("Use  "),
			group(text("(["), code("<ng-template />"), text("]),")),
			text(" "),
			group(text("("), code("item"), text(")!")),
			text("\n"),
			group(code("a")),
			group(code("b")),
		),
	);
});

test("only a touching plural or possessive joins the code", () => {
	for (const affix of ["s", "'s", "’s:"]) {
		assert.deepEqual(
			render(element("li", code("Set"), text(`${affix}  here`))),
			element("li", group(code("Set"), text(affix)), text("  here")),
		);
	}
	assert.deepEqual(
		render(element("p", code("item"), text("state"))),
		element("p", group(code("item")), text("state")),
	);
});

test("punctuation stays outside a code-only link, mixed links keep their own words", () => {
	const link = element("a", element("em", element("strong", code("mitata"))));
	link.properties.href = "https://example.org/";
	const expected = structuredClone(link);
	const mixed = element("a", text("Read "), code("inject()"));
	assert.deepEqual(
		render(element("p", link, text(", then "), mixed)),
		element(
			"p",
			group(expected, text(",")),
			text(" then "),
			element("a", text("Read "), group(code("inject()"))),
		),
	);
});

test("keeps one closing mark outside a mixed link or emphasis ending in code", () => {
	for (const tag of ["a", "strong", "em", "b", "i"]) {
		const mixed = element(tag, text("Read "), code("inject()"));
		const parent = render(element("p", mixed, text("?! then")));
		const [tail, rest] = parent.children;
		assert.deepEqual(tail.properties.className, ["code-tail"]);
		assert.equal(tail.children[0], mixed);
		assert.deepEqual(tail.children[1], text("?"));
		assert.deepEqual(rest, text("! then"));
		assert.deepEqual(mixed.children[0].properties.className, ["code-lead"]);
		assert.deepEqual(mixed.children[0].children, [text("Read ")]);
		assert.deepEqual(mixed.children[1], group(code("inject()")));
	}
	const link = element("a", text("Read "), code("x"));
	assert.deepEqual(render(element("p", link, text(" ."))).children, [
		element("a", text("Read "), group(code("x"))),
		text(" ."),
	]);
});

test("only groups a touching hyphen-word or two code units separated by one slash", () => {
	assert.deepEqual(
		render(element("p", code("any"), text("-typed, here"))),
		element("p", group(code("any"), text("-typed,")), text(" here")),
	);
	assert.deepEqual(
		render(element("p", code("Date"), text("/"), code("File"), text("."))),
		element("p", group(code("Date"), text("/"), code("File"), text("."))),
	);
	for (const separator of [" / ", "//", "/", "-123", "-typed-name", "”"]) {
		assert.deepEqual(
			render(element("p", code("x"), text(separator), text("word"))),
			element("p", group(code("x")), text(separator), text("word")),
		);
	}
});

test("groups literal and Markdown code in an MDX caption without evaluating expressions", () => {
	const jsxCode = {
		type: "mdxJsxTextElement",
		name: "code",
		children: [text("Alert")],
	};
	const expression = { type: "mdxTextExpression", value: "prop" };
	const opaque = { ...jsxCode, children: [expression] };
	const caption = {
		type: "mdxJsxFlowElement",
		name: "em",
		children: [
			element(
				"p",
				jsxCode,
				text(", "),
				opaque,
				text(" and "),
				code("severity"),
				text("."),
			),
		],
	};
	assert.deepEqual(
		render(caption, "src/content/blogs/inputs-service.mdx").children,
		[
			element(
				"p",
				group(jsxCode, text(",")),
				text(" "),
				opaque,
				text(" and "),
				group(code("severity"), text(".")),
			),
		],
	);
});

test("preserves headings, blocks, tables, existing groups and opaque nodes", () => {
	const nodes = [
		...["h1", "h2", "h6", "pre", "table", "custom"].map((tag) =>
			element(tag, code("a")),
		),
		group(code("b")),
		element("code", element("span", text("highlighted"))),
		{ type: "raw", value: "<code>raw</code>" },
		{ type: "mdxTextExpression", value: "1+1" },
		{
			type: "mdxJsxFlowElement",
			name: "Custom",
			children: [element("p", code("x"))],
		},
	];
	const expected = structuredClone(nodes);
	assert.deepEqual(
		render(element("blockquote", ...nodes)).children,
		expected,
	);
});
