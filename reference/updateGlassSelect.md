# Update a glassSelect widget

Update the available choices, current selection, and/or selection-marker
style of an existing
[`glassSelect()`](https://prigasg.github.io/glasstabs/reference/glassSelect.md)
input.

## Usage

``` r
updateGlassSelect(
  session,
  inputId,
  choices = NULL,
  selected = NULL,
  check_style = NULL,
  shape = NULL,
  disabled = NULL,
  disabled_choices = NULL,
  searchable = NULL,
  search_threshold = NULL,
  size = NULL,
  glass_strength = NULL,
  dropdown_max_height = NULL,
  width = NULL,
  tongue = NULL
)
```

## Arguments

- session:

  Shiny session.

- inputId:

  Input id of the widget.

- choices:

  New choices, or `NULL` to keep current choices.

- selected:

  New selected value, or `NULL` to keep the current selection. Use
  `character(0)` to clear.

- check_style:

  Optional new style string. One of `"checkbox"`, `"check-only"`, or
  `"filled"`. Defaults to `NULL`, which keeps the current style
  unchanged.

- shape:

  Optional new corner style. One of `"rounded"` or `"square"`. Defaults
  to `NULL`, which keeps the current shape unchanged.

- disabled:

  Optional logical. `TRUE`/`FALSE` toggles the whole-widget disabled
  state. Defaults to `NULL`, which leaves it unchanged.

- disabled_choices:

  Optional character vector of choice values to render as disabled.
  Defaults to `NULL`, which leaves disabled choices unchanged.

- searchable:

  Optional new search visibility: `TRUE`, `FALSE`, or `"auto"`. `NULL`
  keeps the current setting.

- search_threshold:

  Optional new choice-count threshold used when `searchable = "auto"`.
  `NULL` keeps the current threshold.

- size:

  Optional field density: `"md"`, `"sm"`, or `"lg"`. `NULL` leaves the
  current size unchanged.

- glass_strength:

  Optional decorative glass intensity from 0 to 1. `NULL` leaves the
  current intensity unchanged.

- dropdown_max_height:

  Optional CSS length for the scrollable option list. `NULL` leaves the
  current height unchanged.

- width:

  Optional CSS width for the widget. `NULL` leaves the current width
  unchanged.

- tongue:

  Optional logical. `TRUE` attaches the dropdown with the tongue unfurl
  animation, `FALSE` uses a detached panel, and `NULL` leaves the
  current mode unchanged.

## Value

No return value. Called for its side effect of updating the client-side
widget.

## Details

This function follows Shiny-style update semantics:

- `choices = NULL` leaves choices unchanged

- `selected = NULL` leaves selection unchanged

- `selected = character(0)` clears the selection

- `check_style = NULL` leaves the current style unchanged

When `choices` is supplied and `selected` is not, the browser side keeps
the current selection if it is still present in the new choices.

Tongue mode, size, glass strength, width, and option-list height can
change without rebuilding the input. Structural settings such as the
field label, theme, and server mode are set by
[`glassSelect()`](https://prigasg.github.io/glasstabs/reference/glassSelect.md)
when the widget is created; rebuild the widget with
[`shiny::renderUI()`](https://rdrr.io/pkg/shiny/man/renderUI.html) to
change those settings.

## See also

Other glass select widgets:
[`glassMultiSelect()`](https://prigasg.github.io/glasstabs/reference/glassMultiSelect.md),
[`glassMultiSelectServer()`](https://prigasg.github.io/glasstabs/reference/glassMultiSelectServer.md),
[`glassMultiSelectValue()`](https://prigasg.github.io/glasstabs/reference/glassMultiSelectValue.md),
[`glassSelect()`](https://prigasg.github.io/glasstabs/reference/glassSelect.md),
[`glassSelectServer()`](https://prigasg.github.io/glasstabs/reference/glassSelectServer.md),
[`glassSelectValue()`](https://prigasg.github.io/glasstabs/reference/glassSelectValue.md),
[`updateGlassMultiSelect()`](https://prigasg.github.io/glasstabs/reference/updateGlassMultiSelect.md)
