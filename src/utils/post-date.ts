const short = new Intl.DateTimeFormat("en-US", {
	timeZone: "UTC",
	month: "short",
	day: "2-digit",
});
const long = new Intl.DateTimeFormat("en-US", {
	timeZone: "UTC",
	month: "short",
	day: "2-digit",
	year: "numeric",
});

export function postDate(date: Date, style: "short" | "long"): string {
	return (style === "short" ? short : long).format(date);
}
