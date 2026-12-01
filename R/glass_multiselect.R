#' Animated glass multi-select dropdown filter
#'
#' A stylized multi-select Shiny input with optional search, style switching,
#' select-all behavior, and programmatic updates via [updateGlassMultiSelect()].
#'
#' The widget registers two Shiny inputs:
#'
#' \itemize{
#'   \item \code{input$<inputId>} : character vector of selected values
#'   \item \code{input$<inputId>_style} : active style string
#'     (\code{"checkbox"}, \code{"check-only"}, or \code{"filled"})
#' }
#'
#' By default, when \code{selected = NULL}, all choices are initially selected.
#' This preserves the existing package behavior.
#'
#' @param inputId Shiny input id.
#' @param choices Named or unnamed character vector of choices, or a named
#'   list for grouped choices (selectInput()-style). A one-element named list
#'   such as `list(Group = "x")` is treated as a flat, ungrouped choice,
#'   mirroring [shiny::selectInput()].
#' @param selected Initially selected values. Defaults to all choices when
#'   \code{NULL}.
#' @param label Optional field label shown above the widget.
#' @param placeholder Trigger label when nothing is selected.
#' @param all_label Label shown when all choices are selected.
#' @param check_style One of \code{"checkbox"} (default),
#'   \code{"check-only"}, or \code{"filled"}.
#' @param show_style_switcher Show the Check / Box / Fill switcher row inside
#'   the dropdown? Default \code{TRUE}.
#' @param show_select_all Show the "Select all" row? Default \code{TRUE}.
#' @param show_clear_all Show the "Clear all" footer link? Default \code{TRUE}.
#' @param theme Color theme. One of \code{"dark"} (default), \code{"light"},
#'   \code{"auto"}, or a [glass_select_theme()] object. \code{"auto"} uses the
#'   light preset by default and switches to the dark preset when an ancestor
#'   carries \code{data-bs-theme="dark"}.
#' @param shape Corner style for the trigger and dropdown. One of
#'   \code{"rounded"} (default) for the signature glass look, or
#'   \code{"square"} for crisp, selectize-style corners so the widget sits
#'   neatly alongside native Shiny \code{selectizeInput()} controls.
#' @param width Optional widget width passed to
#'   \code{shiny::validateCssUnit()}, e.g. \code{100\%} or \code{240px}. When
#'   \code{NULL} (default) the trigger uses a stable compact width of
#'   \code{160px}. Explicit widths continue to be capped by the container.
#' @param disabled Logical. When \code{TRUE} the whole widget is greyed out and
#'   non-interactive. Default \code{FALSE}.
#' @param disabled_choices Optional character vector of choice values to render
#'   as disabled (non-selectable) rows. Default \code{NULL}.
#' @param hues Optional named integer vector of HSL hue angles (0 to 360) for
#'   the \code{"filled"} style when \code{fill_colors = "multi"}.
#'   Auto-assigned if \code{NULL}.
#' @param dark_selector Optional CSS selector that signals dark mode (e.g.
#'   \code{"body.dark-mode"} for bs4Dash). When provided, emits an extra
#'   scoped \code{<style>} block that
#'   reverts colors to the dark-mode defaults whenever that selector is active.
#' @param server Logical. If \code{TRUE}, render only an initial slice of
#'   choices and use [glassMultiSelectServer()] to search the full choice set
#'   from the Shiny server. Default \code{FALSE}.
#' @param server_limit Maximum number of choices rendered initially.
#'   Search results are bounded separately by the \code{limit} argument of
#'   the \code{*Server()} helper. Default \code{50}. Explicitly selected
#'   values that fall outside the initial slice are still rendered as extra
#'   rows so they stay visible and checked.
#' @param server_min_chars Minimum search characters required before server-side
#'   matching filters choices. Default \code{0}.
#' @param searchable Search visibility. Use \code{TRUE} (default) to always
#'   show search, \code{FALSE} to hide it, or \code{"auto"} to show it only
#'   when the choice count reaches \code{search_threshold}.
#' @param search_threshold Choice count at which \code{searchable = "auto"}
#'   shows the search field. Default \code{15}.
#' @param selection_display How partial selections are summarized in the
#'   trigger: \code{"auto"} (the existing behavior), \code{"count"},
#'   \code{"summary"}, or \code{"labels"}.
#' @param selection_max_items Number of labels shown by
#'   \code{selection_display = "summary"} before the remaining count is shown.
#' @param dropdown_max_height Maximum height of the scrolling option area as a
#'   CSS unit, such as \code{"18rem"} or \code{"320px"}. The default is
#'   \code{"260px"}. The open panel further limits this height to the
#'   available viewport space and shows "Scroll for more" while additional
#'   choices remain below.
#' @param no_matches_text Text shown when a search matches no choices.
#'   Default \code{"No matches"}.
#' @param tongue Logical. When \code{TRUE} (default), the dropdown attaches to
#'   the trigger and uses the signature tongue unfurl/retract animation. Set to
#'   \code{FALSE} for a detached panel with a short fade that sits more
#'   naturally beside native Shiny inputs.
#' @param label_bold Logical. Use a semibold field label, matching native Shiny
#'   inputs, when \code{TRUE} (default). Set to \code{FALSE} for regular-weight
#'   label text.
#' @param label_size CSS size for the field label. The default, \code{"14px"},
#'   keeps the title visually distinct from the dropdown options.
#' @param search_focus_ring Logical. When \code{TRUE}, focusing the dropdown
#'   search field adds the accent-colored outline. The default, \code{FALSE},
#'   uses a quieter background and border change without the outer ring.
#' @param overflow_tooltip Tooltip behavior for long option text inside the
#'   open dropdown. \code{"auto"} (default) shows one tooltip for the truncated
#'   option currently under the pointer; \code{"never"} disables it. The
#'   multi-value trigger keeps its complete accessible label without showing a
#'   combined visual tooltip for every selection.
#' @param fill_colors Color treatment for \code{check_style = "filled"}.
#'   \code{"single"} (default) uses the theme accent for every selected row;
#'   \code{"multi"} keeps the categorical per-option colors.
#' @param glass_strength Decorative glass intensity between 0 and 1. The
#'   default retains the original appearance; lower values soften blur,
#'   reflections and shadows without reducing text or focus contrast.
#' @param size Field density: \code{"md"} (original), \code{"sm"}, or \code{"lg"}.
#'
#' @return An \code{htmltools::tagList} containing the trigger button, dropdown
#'   panel, and scoped \code{<style>} block.
#' @family glass select widgets
#'
#' @examples
#' fruits <- c(Apple = "apple", Banana = "banana", Cherry = "cherry")
#'
#' # Minimal
#' fruit_filter <- glassMultiSelect("f", fruits)
#'
#' # Lock style, hide extra controls
#' locked_filter <- glassMultiSelect(
#'   "f",
#'   fruits,
#'   check_style = "check-only",
#'   show_style_switcher = FALSE,
#'   show_select_all = FALSE,
#'   show_clear_all = FALSE
#' )
#'
#' # Light theme
#' light_filter <- glassMultiSelect("f", fruits, theme = "light")
#'
#' @export
glassMultiSelect <- function(
    inputId,
    choices,
    selected            = NULL,
    label               = NULL,
    placeholder         = "Filter by Category",
    all_label           = "All categories",
    check_style         = c("checkbox", "check-only", "filled"),
    show_style_switcher = TRUE,
    show_select_all     = TRUE,
    show_clear_all      = TRUE,
    theme               = "dark",
    shape               = c("rounded", "square"),
    width               = NULL,
    disabled            = FALSE,
    disabled_choices    = NULL,
    hues                = NULL,
    dark_selector       = NULL,
    server              = FALSE,
    server_limit        = 50L,
    server_min_chars    = 0L,
    searchable          = TRUE,
    search_threshold    = 15L,
    selection_display   = c("auto", "count", "summary", "labels"),
    selection_max_items = 2L,
    dropdown_max_height = "260px",
    no_matches_text     = "No matches",
    tongue             = TRUE,
    label_bold         = TRUE,
    fill_colors        = c("single", "multi"),
    label_size         = "14px",
    search_focus_ring  = FALSE,
    overflow_tooltip   = c("auto", "never"),
    glass_strength     = 1,
    size               = c("md", "sm", "lg")
) {
  glass_strength <- .gt_glass_strength(glass_strength)
  size <- .gt_match_arg(size, c("md", "sm", "lg"), "size")
  .gt_check_string(
    inputId,
    "inputId",
    "glassMultiSelect(): `inputId` must be a single non-empty string."
  )
  .gt_check_text(no_matches_text, "no_matches_text", "glassMultiSelect")
  .gt_check_flag(show_style_switcher, "show_style_switcher")
  .gt_check_flag(show_select_all, "show_select_all")
  .gt_check_flag(show_clear_all, "show_clear_all")
  .gt_check_flag(disabled, "disabled")
  .gt_check_flag(server, "server")
  .gt_check_flag(tongue, "tongue")
  .gt_check_flag(label_bold, "label_bold")
  .gt_check_flag(search_focus_ring, "search_focus_ring")
  label_size <- .gt_css_unit(label_size, "label_size")
  overflow_tooltip <- .gt_match_arg(
    overflow_tooltip,
    c("auto", "never"),
    "overflow_tooltip"
  )
  fill_colors <- .gt_match_arg(fill_colors, c("single", "multi"), "fill_colors")
  check_style <- .gt_match_arg(check_style, c("checkbox", "check-only", "filled"), "check_style")
  shape <- .gt_match_arg(shape, c("rounded", "square"), "shape")
  field_width_style <- .gt_field_width_style(width)
  inner_width_style <- if (is.null(width)) NULL else "width:100%;"
  disabled_choices <- if (is.null(disabled_choices)) character(0) else as.character(disabled_choices)
  server_limit <- .gt_positive_int(server_limit, "server_limit")
  server_min_chars <- .gt_nonnegative_int(server_min_chars, "server_min_chars")
  searchable <- .gt_search_mode(searchable)
  search_threshold <- .gt_positive_int(search_threshold, "search_threshold")
  selection_display <- .gt_match_arg(
    selection_display,
    c("auto", "count", "summary", "labels"),
    "selection_display"
  )
  selection_max_items <- .gt_positive_int(selection_max_items, "selection_max_items")
  dropdown_max_height <- .gt_css_unit(dropdown_max_height, "dropdown_max_height")
  colors <- .ms_resolve_theme(theme)
  is_auto <- .is_auto_theme(theme)
  if (is_auto && is.null(dark_selector)) dark_selector <- '[data-bs-theme="dark"]'
  if (!is.null(dark_selector)) .gt_check_string(dark_selector, "dark_selector")

  normalized <- .gt_normalize_choices(choices)
  vals <- normalized$values
  labels <- normalized$labels
  groups <- normalized$groups


  selected_is_default <- is.null(selected)
  if (is.null(selected)) {
    selected <- setdiff(vals, disabled_choices)
  } else {
    .gt_check_no_missing(selected, "selected", "glassMultiSelect")
    selected <- as.character(selected)
  }

  selected <- vals[vals %in% selected]

  has_custom_hues <- !is.null(hues)
  if (is.null(hues)) {
    hues <- .gt_hue_sequence(vals)
  } else {
    hues <- .gt_normalize_hues(hues = hues, vals = vals)
  }

  n_total <- length(vals)
  n_sel <- length(selected)

  # The select-all toggle acts on enabled choices only (see the JS
  # selectableVisibleChoices() scope); the initial indicator must use the
  # same scope, or it disagrees with the first click. At render time no
  # search filter applies, so "visible" is every choice. Explicit selections
  # may include disabled values; they are not part of the toggle set.
  enabled_vals <- setdiff(vals, disabled_choices)
  n_enabled <- length(enabled_vals)
  n_enabled_sel <- length(intersect(selected, enabled_vals))
  init_label <- .ms_label(
    vals        = vals,
    labels      = labels,
    selected    = selected,
    placeholder = placeholder,
    all_label   = all_label,
    display     = selection_display,
    max_items   = selection_max_items
  )
  badge_cls <- if (n_sel < 2 || (n_total > 0 && n_sel == n_total)) {
    "gt-ms-badge hidden"
  } else {
    "gt-ms-badge"
  }

  render_idx <- seq_along(vals)
  if (server) {
    render_idx <- seq_len(min(length(vals), server_limit))
    if (!selected_is_default && length(selected) > 0L) {
      selected_idx <- match(selected, vals)
      selected_idx <- selected_idx[!is.na(selected_idx)]
      render_idx <- unique(c(render_idx, selected_idx))
    }
  }
  render_vals <- vals[render_idx]
  render_labels <- labels[render_idx]
  render_groups <- groups[render_idx]

  field_id <- paste0(inputId, "-field")
  scope_id <- paste0(inputId, "-wrap")

  theme_css <- sprintf(
    "#%s{--ms-bg:%s;--ms-border:%s;--ms-text:%s;--ms-accent:%s;--ms-focus-ring:%s;--ms-label:%s;--gt-label-size:%s;--ms-dropdown-max-height:%s;%s}",
    field_id, colors$bg, colors$border, colors$text, colors$accent, colors$focus, colors$label,
    label_size, dropdown_max_height, .to_rgba_vars(colors)
  )

  dark_override_style <- if (!is.null(dark_selector) && nzchar(dark_selector)) {
    .select_dark_override_style(dark_selector, field_id)
  } else {
    NULL
  }

  check_svg <- shiny::tags$svg(
    width = "10",
    height = "8",
    viewBox = "0 0 10 8",
    fill = "none",
    shiny::tags$path(
      d = "M1 4l2.8 3L9 1",
      stroke = colors$accent,
      `stroke-width` = "1.8",
      `stroke-linecap` = "round",
      `stroke-linejoin` = "round"
    )
  )

  label_tag <- if (!is.null(label)) {
    shiny::tags$label(
      class = trimws(paste(
        "gt-input-label",
        if (!label_bold) "gt-label-regular" else NULL
      )),
      id = paste0(inputId, "-field-label"),
      `for` = paste0(inputId, "-trigger"),
      label
    )
  } else {
    NULL
  }

  style_btns <- if (isTRUE(show_style_switcher)) {
    shiny::div(
      class = "gt-style-switcher",
      role = "group",
      `aria-label` = "Selection style",
      shiny::tags$button(
        type = "button",
        tabindex = "-1",
        class = paste("gt-style-btn", if (check_style == "check-only") "active" else ""),
        `data-style` = "check-only",
        `aria-pressed` = if (check_style == "check-only") "true" else "false",
        shiny::tags$svg(
          class = "gt-sb-icon",
          viewBox = "0 0 14 14",
          fill = "none",
          shiny::tags$path(
            d = "M2 7l3.5 4L12 3",
            stroke = colors$accent,
            `stroke-width` = "1.9",
            `stroke-linecap` = "round",
            `stroke-linejoin` = "round"
          )
        ),
        shiny::tags$span("Check")
      ),
      shiny::tags$button(
        type = "button",
        tabindex = "-1",
        class = paste("gt-style-btn", if (check_style == "checkbox") "active" else ""),
        `data-style` = "checkbox",
        `aria-pressed` = if (check_style == "checkbox") "true" else "false",
        shiny::tags$svg(
          class = "gt-sb-icon",
          viewBox = "0 0 14 14",
          fill = "none",
          shiny::tags$rect(
            x = "1.5",
            y = "1.5",
            width = "11",
            height = "11",
            rx = "3",
            stroke = colors$accent,
            `stroke-width` = "1.6"
          ),
          shiny::tags$path(
            d = "M3.5 7l2.8 3L10.5 4",
            stroke = colors$accent,
            `stroke-width` = "1.7",
            `stroke-linecap` = "round",
            `stroke-linejoin` = "round"
          )
        ),
        shiny::tags$span("Box")
      ),
      shiny::tags$button(
        type = "button",
        tabindex = "-1",
        class = paste("gt-style-btn", if (check_style == "filled") "active" else ""),
        `data-style` = "filled",
        `aria-pressed` = if (check_style == "filled") "true" else "false",
        shiny::tags$svg(
          class = "gt-sb-icon",
          viewBox = "0 0 14 14",
          fill = "none",
          shiny::tags$rect(
            x = "1.5",
            y = "1.5",
            width = "11",
            height = "11",
            rx = "3",
            fill = colors$accent,
            `fill-opacity` = "0.45",
            stroke = colors$accent,
            `stroke-opacity` = "0.75",
            `stroke-width` = "1.4"
          )
        ),
        shiny::tags$span("Fill")
      )
    )
  } else {
    NULL
  }

  all_cls <- paste(
    "gt-ms-all",
    if (n_enabled > 0 && n_enabled_sel == n_enabled) "checked" else if (n_enabled_sel > 0) "indeterminate" else ""
  )
  # Tri-state for the select-all checkbox: checked, mixed (partial), or false.
  # Uses the enabled-only toggle scope above; the JS syncUI() keeps it in
  # step with the same scope.
  all_checked <- if (n_enabled > 0 && n_enabled_sel == n_enabled) {
    "true"
  } else if (n_enabled_sel > 0) {
    "mixed"
  } else {
    "false"
  }

  all_row <- if (isTRUE(show_select_all)) {
    shiny::tags$button(
      type = "button",
      tabindex = "-1",
      class = all_cls,
      id = paste0(inputId, "-all"),
      role = "checkbox",
      `aria-checked` = all_checked,
      shiny::div(class = "gt-ms-check", check_svg),
      shiny::tags$span("Select all")
    )
  } else {
    shiny::tags$button(
      type = "button",
      tabindex = "-1",
      class = all_cls,
      id = paste0(inputId, "-all"),
      style = "display:none;",
      role = "checkbox",
      `aria-checked` = all_checked,
      shiny::div(class = "gt-ms-check", check_svg),
      shiny::tags$span("Select all")
    )
  }

  option_rows <- list()
  prev_group <- ""
  for (i in seq_along(render_vals)) {
    v <- render_vals[[i]]
    lbl <- render_labels[[i]]
    grp <- render_groups[[i]]

    if (nzchar(grp) && !identical(grp, prev_group)) {
      option_rows[[length(option_rows) + 1L]] <- shiny::div(
        class = "gt-ms-optgroup",
        `data-group` = grp,
        role = "presentation",
        grp
      )
    }
    prev_group <- grp

    is_disabled <- v %in% disabled_choices
    cls <- trimws(paste(
      "gt-ms-option",
      if (v %in% selected) "checked" else "",
      if (is_disabled) "disabled" else ""
    ))

    option_rows[[length(option_rows) + 1L]] <- shiny::div(
      class = cls,
      `data-value` = v,
      `data-group` = if (nzchar(grp)) grp else NULL,
      style = paste0("--opt-hue:", unname(hues[v]), ";"),
      role = "option",
      `aria-selected` = if (v %in% selected) "true" else "false",
      `aria-disabled` = if (is_disabled) "true" else NULL,
      shiny::div(class = "gt-ms-check", check_svg),
      shiny::tags$span(lbl)
    )
  }

  footer <- shiny::div(
    class = "gt-ms-footer",
    shiny::tags$span(
      class = "gt-ms-count",
      id = paste0(inputId, "-count"),
      paste0(n_sel, " / ", n_total, " selected")
    ),
    if (isTRUE(show_clear_all)) {
      shiny::tags$button(
        type = "button",
        tabindex = "-1",
        class = "gt-ms-clear",
        id = paste0(inputId, "-clear"),
        "Clear all"
      )
    } else {
      shiny::tags$button(
        type = "button",
        tabindex = "-1",
        class = "gt-ms-clear",
        id = paste0(inputId, "-clear"),
        style = "display:none;",
        "Clear all"
      )
    }
  )

  wrap_cls <- trimws(gsub(
    "[ ]+", " ",
    paste(
      "gt-ms-wrap",
      .gt_select_classes(glass_strength, size, theme),
      paste0("style-", check_style),
      if (identical(fill_colors, "single")) "fill-single" else NULL,
      if (search_focus_ring) "gt-search-ring" else NULL,
      if (!tongue) "gt-no-tongue" else NULL,
      if (identical(shape, "square")) "shape-square" else NULL,
      if (disabled) "gt-disabled" else NULL,
      if (is_auto) "theme-auto" else NULL,
      if (.is_light_theme(theme)) "theme-light" else NULL
    )
  ))

  htmltools::tagList(
    .make_style_tag(theme_css),
    dark_override_style,
    shiny::div(
      class = "gt-ms-field",
      label_tag,
      id = field_id,
      style = field_width_style,
      shiny::div(
        class = wrap_cls,
        id = scope_id,
        style = .gt_css_join(inner_width_style, .gt_select_properties(
          theme, glass_strength
        )),
        `data-gt-dark-selector` = if (.is_light_theme(theme) && !is_auto) dark_selector else
          if (is_auto && !identical(dark_selector, '[data-bs-theme="dark"]')) dark_selector,
        `data-input-id` = inputId,
        `data-placeholder` = placeholder,
        `data-no-matches-text` = no_matches_text,
        `data-all-label` = all_label,
        `data-server` = tolower(as.character(server)),
        `data-server-total` = as.character(n_total),
        `data-server-min-chars` = as.character(server_min_chars),
        `data-searchable` = searchable,
        `data-search-threshold` = as.character(search_threshold),
        `data-selection-display` = selection_display,
        `data-selection-max-items` = as.character(selection_max_items),
        `data-overflow-tooltip` = overflow_tooltip,
        `data-selected-values` = .gt_json_array(selected),
        `data-disabled-values` = if (length(disabled_choices)) {
          .gt_json_array(disabled_choices)
        } else NULL,
        `data-hues` = if (has_custom_hues) {
          as.character(jsonlite::toJSON(as.list(hues), auto_unbox = TRUE))
        } else NULL,

        shiny::div(
          class = "gt-ms-trigger",
          id = paste0(inputId, "-trigger"),
          style = inner_width_style,
          role = "combobox",
          tabindex = if (disabled) "-1" else "0",
          `aria-haspopup` = "listbox",
          `aria-expanded` = "false",
          `aria-disabled` = if (disabled) "true" else NULL,
          `aria-controls` = paste0(inputId, "-dropdown"),
          `aria-labelledby` = if (!is.null(label)) {
            paste0(inputId, "-field-label")
          } else {
            paste0(inputId, "-label")
          },
          shiny::tags$span(id = paste0(inputId, "-label"), init_label),
          shiny::div(
            style = "display:flex;align-items:center;gap:6px;",
            shiny::tags$span(
              class = badge_cls,
              id = paste0(inputId, "-badge"),
              as.character(n_sel)
            ),
            shiny::tags$svg(
              class = "gt-ms-chevron",
              viewBox = "0 0 24 24",
              fill = "none",
              stroke = "currentColor",
              `stroke-width` = "2.2",
              shiny::tags$path(
                `stroke-linecap` = "round",
                `stroke-linejoin` = "round",
                d = "M19 9l-7 7-7-7"
              )
            )
          )
        ),

        shiny::div(
          class = "gt-ms-dropdown",
          id = paste0(inputId, "-dropdown"),
          role = "listbox",
          `aria-multiselectable` = "true",

          shiny::div(
            class = trimws(paste(
              "gt-ms-search",
              if (identical(searchable, "never") ||
                  (identical(searchable, "auto") && n_total < search_threshold)) "hidden" else NULL
            )),
            shiny::tags$svg(
              width = "13",
              height = "13",
              viewBox = "0 0 24 24",
              fill = "none",
              stroke = colors$accent,
              `stroke-width` = "2.2",
              shiny::tags$circle(cx = "11", cy = "11", r = "8"),
              shiny::tags$path(`stroke-linecap` = "round", d = "M21 21l-4.35-4.35")
            ),
            shiny::tags$input(
              type = "text",
              id = paste0(inputId, "-search"),
              placeholder = "Search options...",
              `aria-label` = "Search options",
              autocomplete = "off"
            )
          ),

          style_btns,
          all_row,
          shiny::div(
            id = paste0(inputId, "-options"),
            option_rows
          ),
          footer
        )
      )
    )
  )
}

#' Label helper for glassMultiSelect
#'
#' @param vals Choice values.
#' @param labels Choice labels.
#' @param selected Selected values.
#' @param placeholder Placeholder label when nothing is selected.
#' @param all_label Label shown when all choices are selected.
#' @param display Selection display mode.
#' @param max_items Maximum labels shown in summary mode.
#'
#' @return A single character string.
#' @noRd
.ms_label <- function(
    vals,
    labels,
    selected,
    placeholder,
    all_label = "All categories",
    display = "auto",
    max_items = 2L
) {
  n <- length(selected)

  if (n == 0) {
    return(placeholder)
  }

  if (n == length(vals)) {
    return(all_label)
  }

  idx <- match(selected, vals)
  selected_labels <- labels[idx[!is.na(idx)]]

  if (identical(display, "count")) {
    return(paste(n, "selected"))
  }
  if (identical(display, "labels")) {
    return(paste(selected_labels, collapse = ", "))
  }
  if (identical(display, "summary")) {
    shown <- utils::head(selected_labels, max_items)
    extra <- n - length(shown)
    return(paste0(paste(shown, collapse = ", "), if (extra > 0) paste0(" +", extra) else ""))
  }
  if (n == 1 && length(selected_labels)) return(selected_labels[[1]])
  if (n == 1) return(placeholder)
  "Multiple selection"
}

#' Update a glassMultiSelect widget
#'
#' Update the available choices and/or current selection of an existing
#' [glassMultiSelect()] input.
#'
#' This function now follows Shiny-style update semantics more closely:
#'
#' \itemize{
#'   \item \code{choices = NULL} leaves choices unchanged
#'   \item \code{selected = NULL} leaves selection unchanged
#'   \item \code{selected = character(0)} clears the selection
#' }
#'
#' When \code{choices} is supplied and \code{selected} is not, the browser side
#' keeps the intersection of the current selection and the new set of choices.
#' Tongue mode, size, glass strength, width, and option-list height can change without
#' rebuilding the input. Structural settings such as the field label, theme,
#' and server mode are set by [glassMultiSelect()] when the widget is created;
#' rebuild the widget with [shiny::renderUI()] to change those settings.
#'
#' @param session Shiny session.
#' @param inputId Input id of the widget.
#' @param choices New choices, or \code{NULL} to keep current choices.
#' @param selected New selected values, or \code{NULL} to keep current
#'   selection. Use \code{character(0)} to clear.
#' @param check_style Optional new style string. One of \code{"checkbox"},
#'   \code{"check-only"}, or \code{"filled"}. Defaults to \code{NULL}, which
#'   keeps the current style unchanged.
#' @param shape Optional new corner style. One of \code{"rounded"} or
#'   \code{"square"}. Defaults to \code{NULL}, which keeps the current shape
#'   unchanged.
#' @param disabled Optional logical. \code{TRUE}/\code{FALSE} toggles the
#'   whole-widget disabled state. Defaults to \code{NULL}, which leaves it
#'   unchanged.
#' @param disabled_choices Optional character vector of choice values to render
#'   as disabled. Defaults to \code{NULL}, which leaves disabled choices
#'   unchanged.
#' @param preserve_selection Keep the current selection when choices change.
#'   Default \code{TRUE}. Ignored when \code{selected} is supplied.
#' @param drop_invalid Drop selected values that are absent from new choices.
#'   Default \code{TRUE}. Set to \code{FALSE} for server-backed or staged
#'   choice updates where selected values may be temporarily absent.
#' @param notify When to notify Shiny after the transaction: \code{"changed"}
#'   (default), \code{"always"}, or \code{"never"}.
#' @param searchable Optional new search visibility: \code{TRUE}, \code{FALSE},
#'   or \code{"auto"}. \code{NULL} keeps the current setting.
#' @param search_threshold Optional new threshold used by automatic search.
#' @param selection_display Optional new trigger summary mode.
#' @param selection_max_items Optional new summary label limit.
#' @param dropdown_max_height Optional new option-area maximum height as a CSS
#'   unit. \code{NULL} keeps the current height.
#' @param size Optional field density: \code{"md"}, \code{"sm"}, or
#'   \code{"lg"}. \code{NULL} leaves the current size unchanged.
#' @param glass_strength Optional decorative glass intensity from 0 to 1.
#'   \code{NULL} leaves the current intensity unchanged.
#' @param width Optional CSS width for the widget. \code{NULL} leaves the
#'   current width unchanged.
#' @param tongue Optional logical. \code{TRUE} attaches the dropdown with the
#'   tongue unfurl animation, \code{FALSE} uses a detached panel, and
#'   \code{NULL} leaves the current mode unchanged.
#'
#' @return No return value. Called for its side effect of updating the
#'   client-side widget.
#'
#' @family glass select widgets
#' @export
updateGlassMultiSelect <- function(
    session,
    inputId,
    choices = NULL,
    selected = NULL,
    check_style = NULL,
    shape = NULL,
    disabled = NULL,
    disabled_choices = NULL,
    preserve_selection = TRUE,
    drop_invalid = TRUE,
    notify = c("changed", "always", "never"),
    searchable = NULL,
    search_threshold = NULL,
    selection_display = NULL,
    selection_max_items = NULL,
    dropdown_max_height = NULL,
    size = NULL,
    glass_strength = NULL,
    width = NULL,
    tongue = NULL
) {
  if (is.function(session$sendCustomMessage) && is.function(session$ns)) {
    .gt_check_session(session, "sendCustomMessage")
  } else {
    .gt_check_session(session, "sendInputMessage")
  }
  notify <- .gt_match_arg(notify, c("changed", "always", "never"), "notify")
  preserve_selection <- .gt_check_flag(preserve_selection, "preserve_selection")
  drop_invalid <- .gt_check_flag(drop_invalid, "drop_invalid")
  if (!is.null(check_style)) {
    check_style <- .gt_match_arg(check_style, c("checkbox", "check-only", "filled"), "check_style")
  }
  if (!is.null(shape)) {
    shape <- .gt_match_arg(shape, c("rounded", "square"), "shape")
  }
  if (!is.null(disabled)) .gt_check_flag(disabled, "disabled")
  if (!is.null(searchable)) searchable <- .gt_search_mode(searchable)
  if (!is.null(search_threshold)) {
    search_threshold <- .gt_positive_int(search_threshold, "search_threshold")
  }
  if (!is.null(selection_display)) {
    selection_display <- .gt_match_arg(
      selection_display,
      c("auto", "count", "summary", "labels"),
      "selection_display"
    )
  }
  if (!is.null(selection_max_items)) {
    selection_max_items <- .gt_positive_int(selection_max_items, "selection_max_items")
  }
  if (!is.null(dropdown_max_height)) {
    dropdown_max_height <- .gt_css_unit(dropdown_max_height, "dropdown_max_height")
  }
  if (!is.null(size)) size <- .gt_match_arg(size, c("md", "sm", "lg"), "size")
  if (!is.null(glass_strength)) glass_strength <- .gt_glass_strength(glass_strength)
  if (!is.null(width)) width <- .gt_css_unit(width, "width")
  if (!is.null(tongue)) .gt_check_flag(tongue, "tongue")

  message <- list(
    preserve_selection = preserve_selection,
    drop_invalid = drop_invalid,
    notify = notify
  )

  if (!is.null(choices)) {
    message$choices <- .gt_update_choice_payload(choices, disabled_choices)
  }

  if (!is.null(selected)) {
    .gt_check_no_missing(selected, "selected", "updateGlassMultiSelect")
    message$selected <- unname(as.character(selected))
  }

  if (!is.null(check_style)) {
    message$style <- check_style
  }

  if (!is.null(shape)) {
    message$shape <- shape
  }

  if (!is.null(disabled)) {
    message$disabled <- disabled
  }

  if (!is.null(disabled_choices)) {
    message$disabled_choices <- unname(as.character(disabled_choices))
  }
  if (!is.null(searchable)) message$searchable <- searchable
  if (!is.null(search_threshold)) message$search_threshold <- search_threshold
  if (!is.null(selection_display)) message$selection_display <- selection_display
  if (!is.null(selection_max_items)) message$selection_max_items <- selection_max_items
  if (!is.null(dropdown_max_height)) message$dropdown_max_height <- dropdown_max_height
  if (!is.null(size)) message$size <- size
  if (!is.null(glass_strength)) message$glass_strength <- glass_strength
  if (!is.null(width)) message$width <- width
  if (!is.null(tongue)) message$tongue <- tongue

  if (is.function(session$sendCustomMessage) && is.function(session$ns)) {
    session$sendCustomMessage(
      "glasstabs_update_multiselect",
      list(inputId = session$ns(inputId), data = message)
    )
  } else {
    session$sendInputMessage(inputId, message)
  }
  invisible(NULL)
}

#' Reactive helpers for glassMultiSelect values
#'
#' Convenience helper for extracting a multi-select widget's value and style
#' from Shiny's \code{input} object without using modules.
#'
#' @param input Shiny \code{input} object.
#' @param inputId Input id used in [glassMultiSelect()].
#' @param choices Optional choices used to resolve an empty selection when
#'   \code{empty_behavior = "all"}. This may be a static choice object or a
#'   zero-argument reactive/function that returns choices.
#' @param empty_behavior Meaning of an empty selection for \code{resolved}:
#'   \code{"none"} keeps \code{character(0)}, \code{"all"} returns every
#'   choice value, and \code{"null"} returns \code{NULL}. The raw
#'   \code{selected} reactive is never changed.
#'
#' @return A named list with four reactives:
#' \describe{
#'   \item{\code{selected}}{Reactive character vector of selected values}
#'   \item{\code{resolved}}{Reactive value after applying empty behavior}
#'   \item{\code{is_empty}}{Reactive logical indicating an empty selection}
#'   \item{\code{style}}{Reactive string for the active style}
#' }
#'
#' @examples
#' if (interactive()) {
#'   library(shiny)
#'
#'   ui <- fluidPage(
#'     useGlassTabs(),
#'     glassMultiSelect("cats", c(A = "a", B = "b", C = "c"))
#'   )
#'
#'   server <- function(input, output, session) {
#'     ms <- glassMultiSelectValue(input, "cats")
#'     observe({
#'       message("Selected: ", paste(ms$selected(), collapse = ", "))
#'       message("Style: ", ms$style())
#'     })
#'   }
#'
#'   shinyApp(ui, server)
#' }
#'
#' @family glass select widgets
#' @export
glassMultiSelectValue <- function(
    input,
    inputId,
    choices = NULL,
    empty_behavior = c("none", "all", "null")
) {
  empty_behavior <- .gt_match_arg(
    empty_behavior,
    c("none", "all", "null"),
    "empty_behavior"
  )
  if (identical(empty_behavior, "all") && is.null(choices)) {
    .gt_abort(
      paste0(
        "`choices` is required when `empty_behavior = \"all\"`.\n",
        "Pass the same choices used by `glassMultiSelect()`, or a reactive that returns them."
      ),
      class = "glasstabs_error_bad_argument",
      argument = "choices",
      value = choices,
      expected = "choices when empty_behavior is 'all'"
    )
  }
  selected <- shiny::reactive(input[[inputId]] %||% character(0))
  list(
    selected = selected,
    resolved = shiny::reactive({
      value <- selected()
      if (length(value)) return(value)
      if (identical(empty_behavior, "null")) return(NULL)
      if (identical(empty_behavior, "all")) {
        current_choices <- if (is.function(choices)) choices() else choices
        return(.gt_normalize_choices(current_choices)$values)
      }
      character(0)
    }),
    is_empty = shiny::reactive(length(selected()) == 0L),
    style = shiny::reactive(input[[paste0(inputId, "_style")]] %||% "checkbox")
  )
}

#' Register server-side search for a glassMultiSelect widget
#'
#' Use this with \code{glassMultiSelect(..., server = TRUE)} when the choice set
#' is large. The browser sends search queries to Shiny and the server returns a
#' bounded list of matching choices.
#'
#' @param inputId Input id used in [glassMultiSelect()].
#' @param choices Named or unnamed character vector of choices, or a named
#'   list for grouped choices (selectInput()-style). A one-element named list
#'   such as `list(Group = "x")` is treated as a flat, ungrouped choice,
#'   mirroring [shiny::selectInput()].
#' @param session Shiny session. Defaults to the current reactive domain.
#' @param limit Maximum number of matching choices returned per search.
#'   Default \code{50}.
#' @param ignore_case Logical. Match labels and values case-insensitively.
#'   Default \code{TRUE}.
#' @param disabled_choices Optional character vector of choice values to
#'   render as disabled in search responses. Default \code{NULL}, which
#'   leaves previously loaded disabled state unchanged. A disabled value
#'   need not appear in any rendered page yet; it takes effect when it
#'   first arrives in a response.
#'
#' @return An observer created by [shiny::observeEvent()].
#'
#' @examples
#' if (interactive()) {
#'   library(shiny)
#'
#'   choices <- stats::setNames(
#'     sprintf("value-%04d", 1:1000),
#'     sprintf("Choice %04d", 1:1000)
#'   )
#'
#'   ui <- fluidPage(
#'     useGlassTabs(),
#'     glassMultiSelect("pick", choices, server = TRUE)
#'   )
#'
#'   server <- function(input, output, session) {
#'     glassMultiSelectServer("pick", choices, session = session)
#'   }
#'
#'   shinyApp(ui, server)
#' }
#'
#' @family glass select widgets
#' @export
glassMultiSelectServer <- function(
    inputId,
    choices,
    session = shiny::getDefaultReactiveDomain(),
    limit = 50L,
    ignore_case = TRUE,
    disabled_choices = NULL
) {
  .gt_register_server_choices(
    inputId = inputId,
    choices = choices,
    session = session,
    limit = limit,
    ignore_case = ignore_case,
    type = "multi",
    disabled_choices = disabled_choices
  )
}

#' @noRd
.gt_normalize_choices <- function(choices) {
  if (is.null(choices)) {
    .gt_abort(
      paste0(
        "`choices` cannot be NULL.\n",
        "Provide a character vector, e.g.:\n",
        "  choices = c(\"Option A\", \"Option B\")\n",
        "  choices = c(Label = \"value\", Other = \"other\")"
      ),
      class = "glasstabs_error_bad_choice",
      argument = "choices",
      value = choices,
      expected = "a character vector or named list of choices"
    )
  }

  if (!length(choices)) {
    return(list(
      values = character(0),
      labels = character(0),
      groups = character(0)
    ))
  }

  if (anyNA(choices)) {
    .gt_abort(
      "`choices` cannot contain `NA`.",
      class = "glasstabs_error_bad_choice",
      argument = "choices",
      value = choices,
      expected = "non-missing choice values"
    )
  }

  # Grouped choices: a named list, selectInput()-style. A top-level element is
  # treated as a group (its name becomes the group header) when it is itself a
  # list or a vector of length > 1; a scalar element is a flat, ungrouped
  # choice (its name is the label).
  if (is.list(choices) && !is.atomic(choices)) {
    nms <- names(choices)
    if (is.null(nms)) nms <- rep("", length(choices))
    nms[is.na(nms)] <- ""

    values <- character(0)
    labels <- character(0)
    groups <- character(0)

    for (i in seq_along(choices)) {
      nm <- nms[[i]]
      el <- choices[[i]]

      if (is.null(el) || length(el) == 0L) {
        next
      }

      if (is.list(el) || length(el) > 1L) {
        sub <- .gt_normalize_choices(el)
        values <- c(values, sub$values)
        labels <- c(labels, sub$labels)
        groups <- c(groups, rep(nm, length(sub$values)))
      } else {
        v <- as.character(el)
        inner <- names(el)
        lbl <- if (!is.null(inner) && nzchar(inner)) {
          inner
        } else if (nzchar(nm)) {
          nm
        } else {
          v
        }
        values <- c(values, v)
        labels <- c(labels, lbl)
        groups <- c(groups, "")
      }
    }

    .gt_check_unique_values(values)

    return(list(
      values = values,
      labels = labels,
      groups = groups
    ))
  }

  orig_names <- names(choices)
  values <- as.character(unname(choices))

  if (is.null(orig_names)) {
    labels <- values
  } else {
    labels <- orig_names
  }

  .gt_check_unique_values(values)

  list(
    values = values,
    labels = labels,
    groups = rep("", length(values))
  )
}

#' @noRd
.gt_check_unique_values <- function(values) {
  dup <- unique(values[duplicated(values)])
  if (length(dup)) {
    .gt_abort(
      sprintf(
        paste0(
          "`choices` contains duplicate values: %s.\n",
          "Choice values must be unique - duplicates produce ambiguous selections."
        ),
        paste0('"', dup, '"', collapse = ", ")
      ),
      class = "glasstabs_error_bad_choice",
      argument = "choices",
      value = dup,
      expected = "unique choice values"
    )
  }
  invisible(values)
}

#' @noRd
.gt_normalize_hues <- function(hues, vals) {
  if (is.null(hues)) {
    return(NULL)
  }

  orig_names <- names(hues)
  hues <- as.integer(hues)

  if (is.null(orig_names)) {
    if (length(hues) != length(vals)) {
      .gt_abort(
        "`hues` must either be named by choice values or have the same length as `choices`.",
        class = "glasstabs_error_bad_argument",
        argument = "hues",
        value = hues,
        expected = "names matching choice values or the same length as choices"
      )
    }
    names(hues) <- vals
  } else {
    names(hues) <- as.character(orig_names)
  }

  out <- stats::setNames(rep.int(210L, length(vals)), vals)

  overlap <- intersect(vals, names(hues))
  out[overlap] <- hues[overlap]

  out <- as.integer(pmax(0L, pmin(360L, out)))
  names(out) <- vals

  out
}

#' @noRd
.gt_hue_sequence <- function(values) {
  n <- length(values)
  stats::setNames(
    as.integer(seq(200, 200 + 360 * (n - 1) / max(1, n), length.out = n) %% 360),
    values
  )
}

#' @noRd
.gt_field_width_style <- function(width) {
  if (is.null(width)) {
    return(NULL)
  }
  w <- shiny::validateCssUnit(width)
  paste0("width:", w, ";max-width:100%;")
}

#' @noRd
.gt_css_unit <- function(x, name) {
  if (!is.character(x) || length(x) != 1L || is.na(x) || !nzchar(x)) {
    .gt_abort(
      sprintf("`%s` must be one CSS length, such as \"260px\" or \"18rem\".", name),
      class = "glasstabs_error_bad_argument",
      argument = name,
      value = x,
      expected = "a single CSS length"
    )
  }
  tryCatch(
    shiny::validateCssUnit(x),
    error = function(e) {
      .gt_abort(
        sprintf("`%s` must be one CSS length, such as \"260px\" or \"18rem\".", name),
        class = "glasstabs_error_bad_argument",
        argument = name,
        value = x,
        expected = "a single CSS length"
      )
    }
  )
}

#' @noRd
.gt_search_mode <- function(x) {
  if (is.logical(x) && length(x) == 1L && !is.na(x)) {
    return(if (x) "always" else "never")
  }
  if (is.character(x) && length(x) == 1L && !is.na(x)) {
    return(.gt_match_arg(x, c("auto", "always", "never"), "searchable"))
  }
  .gt_abort(
    "`searchable` must be TRUE, FALSE, \"auto\", \"always\", or \"never\".",
    class = "glasstabs_error_bad_argument",
    argument = "searchable",
    value = x,
    expected = "TRUE, FALSE, 'auto', 'always', or 'never'"
  )
}

#' @noRd
.gt_positive_int <- function(x, name) {
  if (!is.numeric(x) || length(x) != 1L || is.na(x) ||
      !is.finite(x) || x < 1 || x > .Machine$integer.max || x != floor(x)) {
    .gt_abort(
      sprintf("`%s` must be a single positive integer.", name),
      class = "glasstabs_error_bad_argument",
      argument = name,
      value = x,
      expected = "a single positive integer"
    )
  }
  as.integer(x)
}

#' @noRd
.gt_nonnegative_int <- function(x, name) {
  if (!is.numeric(x) || length(x) != 1L || is.na(x) ||
      !is.finite(x) || x < 0 || x > .Machine$integer.max || x != floor(x)) {
    .gt_abort(
      sprintf("`%s` must be a single non-negative integer.", name),
      class = "glasstabs_error_bad_argument",
      argument = name,
      value = x,
      expected = "a single non-negative integer"
    )
  }
  as.integer(x)
}

#' @noRd
.gt_json_array <- function(x) {
  x <- unname(as.character(x %||% character(0)))
  as.character(jsonlite::toJSON(x, auto_unbox = FALSE))
}

#' @noRd
.gt_choice_payload <- function(labels, values, hues = NULL, groups = NULL, disabled_choices = NULL) {
  groups <- groups %||% rep("", length(values))
  # NULL means "not specified": omit the field so the client keeps its
  # previously loaded disabled state. An explicit
  # set, even character(0), is authoritative per row.
  disabled_set <- if (is.null(disabled_choices)) {
    NULL
  } else {
    as.character(disabled_choices)
  }
  add_disabled <- function(choice, value) {
    if (!is.null(disabled_set)) {
      choice$disabled <- value %in% disabled_set
    }
    choice
  }
  if (is.null(hues)) {
    unname(Map(
      f = function(label, value, group) {
        add_disabled(
          list(label = label, value = value, group = group),
          value
        )
      },
      label = labels,
      value = values,
      group = groups
    ))
  } else {
    unname(Map(
      f = function(label, value, hue, group) {
        add_disabled(
          list(label = label, value = value, hue = unname(as.integer(hue)), group = group),
          value
        )
      },
      label = labels,
      value = values,
      hue = hues,
      group = groups
    ))
  }
}

#' Build the choice rows used by both select update messages
#' @noRd
.gt_update_choice_payload <- function(choices, disabled_choices = NULL) {
  normalized <- .gt_normalize_choices(choices)
  disabled_choices <- if (is.null(disabled_choices)) {
    NULL
  } else {
    as.character(disabled_choices)
  }

  lapply(seq_along(normalized$values), function(i) {
    choice <- list(
      label = normalized$labels[[i]],
      value = normalized$values[[i]],
      group = normalized$groups[[i]]
    )
    if (!is.null(disabled_choices)) {
      choice$disabled <- normalized$values[[i]] %in% disabled_choices
    }
    choice
  })
}

#' @noRd
.gt_filter_choices <- function(choices, query = "", limit = 50L, ignore_case = TRUE, normalized = NULL) {
  if (is.null(normalized)) {
    normalized <- .gt_normalize_choices(choices)
  }
  limit <- .gt_positive_int(limit, "limit")
  query <- paste(as.character(query %||% ""), collapse = " ")
  query <- trimws(query)

  labels <- normalized$labels
  values <- normalized$values
  groups <- normalized$groups
  keep <- seq_along(values)

  if (nzchar(query)) {
    label_haystack <- labels
    value_haystack <- values
    if (isTRUE(ignore_case)) {
      label_haystack <- tolower(label_haystack)
      value_haystack <- tolower(value_haystack)
      query <- tolower(query)
    }
    keep <- which(
      grepl(query, label_haystack, fixed = TRUE) |
        grepl(query, value_haystack, fixed = TRUE)
    )
  }

  total <- length(keep)
  keep <- utils::head(keep, limit)

  list(
    labels = labels[keep],
    values = values[keep],
    groups = groups[keep],
    indices = keep,
    total = total
  )
}

#' @noRd
.gt_register_server_choices <- function(
    inputId,
    choices,
    session,
    limit,
    ignore_case,
    type,
    disabled_choices = NULL
) {
  if (is.null(session)) {
    .gt_abort(
      "A Shiny session is required for server-side glass choice search.",
      class = "glasstabs_error_no_session",
      argument = "session",
      value = session,
      expected = "a Shiny session"
    )
  }
  .gt_check_string(inputId, "inputId")
  limit <- .gt_positive_int(limit, "limit")
  # No membership validation: a disabled value may first appear in a later
  # search response, so it need not be in any page rendered so far.
  disabled_choices <- if (is.null(disabled_choices)) {
    NULL
  } else {
    as.character(disabled_choices)
  }
  normalized <- .gt_normalize_choices(choices)
  hues <- NULL
  if (identical(type, "multi")) {
    hues <- .gt_hue_sequence(normalized$values)
  }

  shiny::observeEvent(
    session$input[[paste0(inputId, "_search")]],
    {
      search <- session$input[[paste0(inputId, "_search")]]
      query <- if (is.list(search) && !is.null(search$query)) search$query else search
      # Echo the client's search sequence (NULL when the client did not send
      # one); the browser applies only the response to the latest issued
      # search for the widget and drops older ones.
      # list() drops NULL elements, so the field is simply absent then.
      seq <- if (is.list(search)) search$seq else NULL
      filtered <- .gt_filter_choices(
        choices = choices,
        query = query,
        limit = limit,
        ignore_case = ignore_case,
        normalized = normalized
      )
      payload_hues <- if (is.null(hues)) NULL else hues[filtered$values]
      session$sendCustomMessage(
        "glasstabs_server_choices",
        list(
          inputId = session$ns(inputId),
          type = type,
          seq = seq,
          choices = .gt_choice_payload(
            filtered$labels,
            filtered$values,
            payload_hues,
            filtered$groups,
            disabled_choices
          ),
          total = length(normalized$values),
          matched = filtered$total
        )
      )
    },
    ignoreInit = TRUE
  )
}
