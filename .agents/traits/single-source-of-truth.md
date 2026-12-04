---
name: single-source-of-truth
subject: Domain values and business rules used in more than one place.
requirement: Keep one authoritative definition for each shared fact or rule.
  Consumers must reference that definition or derive their values from it rather
  than maintain separate copies.
applicability: Applies when the uses represent the same fact or rule.
  Independent test expectations and unrelated values that happen to be equal do
  not need to share a definition.
purpose: Make changes in one place and prevent callers from disagreeing as copies drift.
---

For example, define a plan price once in the price list and use it for both the displayed price and the total.
