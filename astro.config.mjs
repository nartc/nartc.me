import { unified } from "@astrojs/markdown-remark";
import mdx from "@astrojs/mdx";
import starlight from "@astrojs/starlight";
import { pluginLineNumbers } from "@expressive-code/plugin-line-numbers";
import tailwindcss from "@tailwindcss/vite";
import expressiveCode from "astro-expressive-code";
import { defineConfig } from "astro/config";
import { criticalSans } from "./src/plugins/critical-sans.mjs";
import { inlineCode } from "./src/plugins/inline-code.mjs";

// https://astro.build/config
export default defineConfig({
	// Preserve spaces around inline elements in multiline Astro templates.
	compressHTML: true,
	// Starlight 0.40 set this site-wide; 0.43 doesn't, and Astro 7 defaults to "attribute".
	scopedStyleStrategy: "where",
	integrations: [
		starlight({ title: "Nartc - Personal Blog" }),
		expressiveCode({
			// Snippets indent with tabs (.prettierrc useTabs); show each tab 4 wide, not the default 2.
			tabWidth: 4,
			themes: ["github-dark", "github-light"],
			plugins: [pluginLineNumbers()],
			styleOverrides: {
				codeFontFamily: "var(--font-mono)",
				codeFontSize: "1rem",
			},
		}),
		inlineCode(),
		criticalSans(),
		mdx(),
	],
	// inline-code.mjs needs the unified processor; Astro 7 defaults to satteri.
	markdown: { processor: unified() },
	site: "https://nartc.me/",
	vite: {
		plugins: [tailwindcss()],
		build: {
			rolldownOptions: {
				output: {
					codeSplitting: {
						groups: [
							{
								// Posts need the tab and card styles without the docs theme reset.
								name: "starlight-components",
								test: /\/starlight\/dist\/user-components\/.*\?astro&type=style/,
							},
						],
					},
				},
			},
		},
	},
});
