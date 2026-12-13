// What counts as a proposal, everywhere on the site (Eric, December 13th, 2026): the live map's own rule
// (hasSupport, 40-vote-on-proposals/20-describe-a-submission.ts). One stands while at least one person is for it;
// when the last + is taken back it leaves the map, the lists and every count.
export const hasSupport = (s) => (s.conditionalVotes ?? 0) > 0 || s.votes.some((v) => v.dir === 1);
