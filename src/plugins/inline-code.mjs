import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

const inlineParents = new Set(["a", "strong", "b", "em", "i"]);
const prose = new Set([
	"p",
	"li",
	"ol",
	"ul",
	"blockquote",
	"dl",
	"dt",
	"dd",
	"figcaption",
]);
const mdxContainers = new Set(["Tabs", "TabItem", "CardGrid", "Card"]);

// MDX captions use literal <em> and <code> alongside Markdown. Inspect only
// known tags, never raw HTML, custom components or expression values.
function tag(node) {
	if (node.type === "element") return node.tagName;
	if (node.type === "mdxJsxTextElement" || node.type === "mdxJsxFlowElement")
		return node.name;
}

// Keep a code-only link intact: the following comma must not become clickable.
function isCodeUnit(node) {
	while (inlineParents.has(tag(node)) && node.children.length === 1) {
		node = node.children[0];
	}
	return (
		tag(node) === "code" &&
		node.children.every((child) => child.type === "text")
	);
}

function span(name, children) {
	return {
		type: "element",
		tagName: "span",
		properties: { className: [name] },
		children,
	};
}

// Keep the mark outside a mixed link or emphasis. Only its leading words
// may wrap independently of the final code group and that mark.
function withClosingMark(node, next) {
	const endsInCode =
		inlineParents.has(tag(node)) &&
		node.children.length > 1 &&
		isCodeUnit(node.children.at(-1));
	groupChildren(node);
	if (
		!endsInCode ||
		next?.type !== "text" ||
		!/^[.,;:!?\])}]/.test(next.value)
	)
		return node;

	const last = node.children.at(-1);
	const mark = next.value[0];
	next.value = next.value.slice(1);
	node.children = [span("code-lead", node.children.slice(0, -1)), last];
	return span("code-tail", [node, { type: "text", value: mark }]);
}

function groupChildren(parent) {
	const children = [];
	for (let index = 0; index < parent.children.length; index++) {
		const node = parent.children[index];
		if (!isCodeUnit(node)) {
			const name = tag(node);
			if (
				prose.has(name) ||
				inlineParents.has(name) ||
				mdxContainers.has(name)
			) {
				const next = parent.children[index + 1];
				const unit = withClosingMark(node, next);
				if (unit !== node && !next.value) index++;
				children.push(unit);
			} else {
				children.push(node);
			}
			continue;
		}

		const group = [node];
		const prev = children.at(-1);
		let next = parent.children[index + 1];
		const right = parent.children[index + 2];
		if (
			next?.type === "text" &&
			next.value === "/" &&
			right &&
			isCodeUnit(right)
		) {
			group.push(next, right);
			index += 2;
			next = parent.children[index + 1];
		}
		const prefix =
			prev?.type === "text" && prev.value.match(/[(\[{]+$/)?.[0];
		const suffix =
			next?.type === "text" &&
			next.value.match(
				/^(?:[’']?s\b|-[a-zA-Z]+(?=$|[\s.,;:!?\])}]))?[.,;:!?\])}]*/,
			)?.[0];
		if (prefix) {
			prev.value = prev.value.slice(0, -prefix.length);
			if (!prev.value) children.pop();
			group.unshift({ type: "text", value: prefix });
		}
		if (suffix) {
			next.value = next.value.slice(suffix.length);
			if (!next.value) index++;
			group.push({ type: "text", value: suffix });
		}
		children.push(span("code-group", group));
	}
	parent.children = children;
}

export function inlineCode() {
	let blogRoot;
	function rehypeInlineCode() {
		return (tree, file) => {
			if (!file.path || !/\.mdx?$/.test(file.path)) return;
			if (resolve(file.cwd, file.path).startsWith(blogRoot)) {
				groupChildren(tree);
			}
		};
	}

	return {
		name: "blog-inline-code",
		hooks: {
			"astro:config:setup"({ config }) {
				blogRoot = fileURLToPath(
					new URL("src/content/blogs/", config.root),
				);
				// MDX inherits the unified processor's rehype plugins at config:done.
				const processor = config.markdown.processor;
				const plugins = processor?.options?.rehypePlugins;
				if (processor?.name !== "unified" || !Array.isArray(plugins)) {
					throw new Error(
						"blog-inline-code requires Astro's unified Markdown processor",
					);
				}
				if (!plugins.includes(rehypeInlineCode)) {
					plugins.push(rehypeInlineCode);
				}
			},
		},
	};
}
