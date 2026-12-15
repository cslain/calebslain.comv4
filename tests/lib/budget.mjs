// Memory budgets for the test browser, in MB held (proportional size of all the browser's processes, shared pages counted once).
// enter: the peak from the Enter click to 8 s after it. total: the peak over the whole run of that group.
// Set from measurements on this build machine plus about 15%, comments below (tests/README.md, "Memory"). A page change that goes over
// fails with a message naming the figure instead of crashing the browser. Raise a number only when a person has looked at why.
export const BUDGET_MB = {
  live: { enter: 3300, total: 3800 },          // measured Dec 15: 2,855 at Enter, 3,290 peak
  lab: { enter: 4300, total: 6100 },           // lab at 3188ba4: 3,742 / 4,193. dev (71bf623): 3,627 / 5,345 (the extra is the headless pointer-lock pile-up, which grows with run time; the page frees what a quality change makes)
  'lab films': { enter: 4700, total: 5100 },   // 3188ba4: 3,999 / 3,999. dev: 4,073 / 4,394
  phone: { enter: 2100, total: 2300 },         // measured Dec 15: 1,796 / 1,856
};
