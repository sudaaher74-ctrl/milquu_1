// The first page arrives as finished HTML, so its text is already on screen when
// React takes over. Playing an entrance animation then would hide that text and
// show it again. Pages opened later in the visit still animate.
let first = true;

export const firstPageShown = () => setTimeout(() => { first = false; }, 1500);

/** Use as `initial={enter({ opacity: 0 })}` on content at the top of a page. */
export const enter = (from) => (first ? false : from);
