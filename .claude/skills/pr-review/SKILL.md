---
name: pr-review
description: Run a fresh-eyes review of the current PR or branch diff for real bugs, edge cases, security issues, faked fallbacks, and efficiency, then fix confirmed issues.
context: fork
---

# Scholarly PR Review

Review the current branch diff (or the PR/files specified below) with fresh eyes.
**Skip all style nitpicks, naming bikeshedding, and unsolicited refactors.**

Optional extra emphasis from user: `$ARGUMENTS`
(If an area is named above, go extra deep on it while still checking all categories below.)

## What to Check
1. **Real bugs & broken flows:** Logic errors, wrong routes, state bugs, hydration mismatches, broken mobile/tablet layouts.
2. **Edge cases:** Empty/loading/error states, logged-out vs. logged-in behavior, missing env vars, narrow viewports.
3. **Security:** Exposed secrets or server keys (`NEXT_PUBLIC_` misuse), unsafe BYO API key handling, missing Supabase RLS checks, auth bypasses, unvalidated input.
4. **No faked fallbacks:** Any hardcoded mock arrays, silent `catch` blocks swallowing errors, or stubbed responses pretending a broken feature works.
5. **Efficiency:** Duplicate/redundant API calls (especially OpenAlex credits), N+1 queries, unnecessary re-renders, or missing limits/pagination.
6. Be creative and trust your gut
