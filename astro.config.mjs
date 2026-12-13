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
	integrations: [
		starlight({ title: "Nartc - Personal Blog" }),
		expressiveCode({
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
	site: "https://nartc.me/",
	vite: {
		plugins: [tailwindcss()],
	},
});
