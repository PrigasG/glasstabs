## Release summary

This is glasstabs 0.4.2. The previous CRAN release is 0.4.1.

## Changes in this version

- Add optional browser persistence for tab order, server-approved tab close
  requests, and touch or pen reorder handles.
- Add glass-styled switches, radio groups, and checkbox groups that retain
  standard Shiny input bindings and update functions.
- Improve dropdown placement in tight visible viewports and repair tab state
  when the last available tab is hidden, disabled, or removed.
- Let both select update helpers change tongue mode, size, glass strength,
  width, and dropdown height without recreating the input.
- Expand examples, reference material, vignettes, and the PDF cheatsheet.

See NEWS.md for the full release history.

## Resubmission

The December 9, 2026 incoming pretests reported two NOTEs. The DESCRIPTION
sentence containing "closable" has been rephrased, and the relative changelog
URL in the 0.4.2 vignette has been replaced with a working absolute URL.

## Checks

- Local Windows 11 x64, R 4.5.1: `R CMD check --as-cran --no-manual` on the
  rebuilt source archive completed with 0 errors, 0 warnings, and 1 note
  (December 9, 2026). The note was "unable to verify current time" in the
  future-file-timestamps check; all package, documentation, vignette, example,
  and test checks passed.
