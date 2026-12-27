// Reasons a student can give when reporting a problem with a loan.
// The database accepts the same keys (see safe_handover.sql and pickup_confirm.sql).
export const LOAN_REPORT_REASONS = {
  not_received: "I did not get the item",
  condition_mismatch: "The item does not match the agreement",
  no_show: "The other student did not show up",
  return_not_confirmed: "I returned it, but the lender has not confirmed",
  damaged: "It came back damaged or with missing parts",
  not_returned: "It was not returned on time",
  other: "Something else",
};

export const REASONS_FOR = {
  borrower: ["condition_mismatch", "no_show", "return_not_confirmed", "other"],
  lender: ["damaged", "not_returned", "no_show", "other"],
};
