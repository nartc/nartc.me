import rss from "@astrojs/rss";
import { getCollection } from "astro:content";
import { byDate } from "../utils/sort-by-date";

export async function GET(context) {
	const blogs = await getCollection("blogs");
	return rss({
		title: "Chau Tran blog",
		description: "Personal blog of Chau Tran (nartc)",
		site: context.site,
		items: blogs
			.filter((blog) => !blog.data.draft)
			.sort(byDate)
			.map((blog) => ({
				title: blog.data.title,
				link: context.url.origin + `/blog/${blog.id}`,
				pubDate: blog.data.publishedAt,
				description: blog.data.description,
			})),
		stylesheet: "/rss/styles.xsl",
	});
}
