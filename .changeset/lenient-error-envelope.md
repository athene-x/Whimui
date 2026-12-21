---
'@athene-x/whimui': patch
---

`toApiError` reads the API's error envelope with the new `parseApiErrorBody`, which treats a missing `errors` or detail `field` as `null` and drops details without a string `code` and `description`. Before, an API that omits null properties (`JsonIgnoreCondition.WhenWritingNull`) turned every error without validation details into `Web.UnexpectedResponse`, hiding its code from `describeError` and `toSubmitError`. `isApiErrorBody` is unchanged and stays a strict type guard.
