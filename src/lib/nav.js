// Go anywhere in the app from anywhere, without passing callbacks down: go({ tab, skillFocus, course, gym,
// focus, settings }). Shell registers its goTo (which also remembers where you came from for the back pill and
// closes whatever was open in the tab you left). settings = the id of a Settings section to open.
let handler = null;
export const setNavHandler = (fn) => { handler = fn; };
export const go = (place, from) => { handler?.(place, from); };
