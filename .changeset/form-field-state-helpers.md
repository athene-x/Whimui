---
'@athene-x/whimui': patch
---

Add `useFieldState`, `fieldRootState` and `combinedFieldRootState` to `./form` for wiring TanStack field meta into a Base UI `Field` (`invalid`, `touched`, `dirty`) and `FieldError` (`errors`), plus `resolveSelectedOption` and `groupOptions`. Add `fromIsoDate`, `fromIsoDateRange`, `toIsoDateRange` and `dateRangeFromPreset` to `./i18n`; a month or year preset ends the day before the same date repeats, or on the month end when that date does not exist (31 Jan + 1 month ends 28 Feb).
