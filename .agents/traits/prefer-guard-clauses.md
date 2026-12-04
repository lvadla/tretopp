---
name: prefer-guard-clauses
subject: Functions, handlers, and loops that check preconditions or handle cases
  with no further work.
requirement: Handle invalid input, unmet preconditions, and other cases with no
  further work using guard clauses as soon as those cases can be decided.
  Return, throw, or continue as appropriate instead of wrapping the main path in
  nested conditionals.
applicability: Use a guard when exiting or skipping is already the intended
  behavior. Keep branching when both paths do meaningful work or an early exit
  would skip required cleanup.
purpose: Keep the main path flat and readable from top to bottom.
---

## Example

Check what would stop the handler first. Once the input passes the check, the main work can read straight down without another level of indentation.

**Before — the valid path is nested:**

```ts
if (isValid(input)) {
  const result = process(input)
  return ok(result)
}
return badRequest()
```

**After — invalid input returns early:**

```ts
if (!isValid(input)) return badRequest()

const result = process(input)
return ok(result)
```

Both versions return the same responses. The guard moves the rejection next to the check and leaves the main path at the top level of the handler.
