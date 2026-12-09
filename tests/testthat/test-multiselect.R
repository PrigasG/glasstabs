
choices <- c(Apple = "apple", Banana = "banana", Cherry = "cherry")


test_that("glassMultiSelect() returns an htmltools object", {
  ui <- glassMultiSelect("f", choices)
  expect_true(inherits(ui, c("shiny.tag", "shiny.tag.list")))
})

test_that("glassMultiSelect() can disable the tongue treatment", {
  default <- as.character(glassMultiSelect("f", choices))
  detached <- as.character(glassMultiSelect("f", choices, tongue = FALSE))

  expect_false(grepl("gt-no-tongue", default, fixed = TRUE))
  expect_match(detached, "gt-ms-wrap[^\"]*gt-no-tongue")
  expect_error(
    glassMultiSelect("f", choices, tongue = NA),
    class = "glasstabs_error_bad_argument"
  )
})

test_that("glassMultiSelect() uses bold labels by default and can opt out", {
  default <- as.character(glassMultiSelect("f", choices, label = "Fruit"))
  regular <- as.character(glassMultiSelect(
    "f", choices, label = "Fruit", label_bold = FALSE
  ))

  expect_match(default, 'class="gt-input-label"')
  expect_false(grepl("gt-label-regular", default, fixed = TRUE))
  expect_match(regular, 'class="gt-input-label gt-label-regular"')
  expect_error(
    glassMultiSelect("f", choices, label_bold = NA),
    class = "glasstabs_error_bad_argument"
  )
})

test_that("glassMultiSelect() supports label size and an optional search ring", {
  default <- as.character(glassMultiSelect("f", choices, label = "Fruit"))
  customized <- as.character(glassMultiSelect(
    "f", choices, label = "Fruit", label_size = "16px",
    search_focus_ring = TRUE
  ))

  expect_match(default, "--gt-label-size:14px", fixed = TRUE)
  expect_false(grepl("gt-search-ring", default, fixed = TRUE))
  expect_match(customized, "--gt-label-size:16px", fixed = TRUE)
  expect_match(customized, "gt-ms-wrap[^\"]*gt-search-ring")
  expect_error(
    glassMultiSelect("f", choices, label_size = "large-ish"),
    class = "glasstabs_error_bad_argument"
  )
  expect_error(
    glassMultiSelect("f", choices, search_focus_ring = NA),
    class = "glasstabs_error_bad_argument"
  )
})

test_that("glassMultiSelect() validates and emits custom dark selectors", {
  html <- as.character(glassMultiSelect(
    "f", choices, theme = "light", dark_selector = "body.dark-mode"
  ))

  expect_match(html, "body.dark-mode #f-field", fixed = TRUE)
  for (selector in list("", NA_character_, 123)) {
    expect_error(
      glassMultiSelect("f", choices, dark_selector = selector),
      class = "glasstabs_error_bad_argument"
    )
  }
})

test_that("glassMultiSelect() enables truncation tooltips by default", {
  default <- as.character(glassMultiSelect("f", choices))
  disabled <- as.character(glassMultiSelect(
    "f", choices, overflow_tooltip = "never"
  ))

  expect_match(default, 'data-overflow-tooltip="auto"', fixed = TRUE)
  expect_match(disabled, 'data-overflow-tooltip="never"', fixed = TRUE)
  expect_error(
    glassMultiSelect("f", choices, overflow_tooltip = "always"),
    class = "glasstabs_error_bad_argument"
  )
})

test_that("glassFilterTags() returns an htmltools tag", {
  expect_true(inherits(glassFilterTags("f"), "shiny.tag"))
})


test_that("glassMultiSelect() accepts unnamed choices", {
  expect_no_error(glassMultiSelect("f", c("x", "y", "z")))
})

test_that("glassMultiSelect() renders all option values in HTML", {
  html <- as.character(glassMultiSelect("f", choices))
  expect_match(html, "apple")
  expect_match(html, "banana")
  expect_match(html, "cherry")
})

test_that("glassMultiSelect() errors when choices is NULL", {
  expect_error(glassMultiSelect("f", NULL), class = "glasstabs_error_bad_choice")
})

test_that("glassMultiSelect() rejects missing choice values", {
  expect_error(
    glassMultiSelect("f", c(Apple = "apple", Missing = NA_character_)),
    class = "glasstabs_error_bad_choice"
  )
  expect_error(
    glassMultiSelect("f", list(Group = c(Apple = "apple", Missing = NA_character_))),
    class = "glasstabs_error_bad_choice"
  )
})


test_that("glassMultiSelect() defaults to all options checked", {
  html <- as.character(glassMultiSelect("f", choices))
  n <- lengths(regmatches(html, gregexpr("gt-ms-option checked", html)))
  expect_equal(n, 3L)
})

test_that("glassMultiSelect() respects partial initial selection", {
  html <- as.character(glassMultiSelect("f", choices, selected = "apple"))
  n <- lengths(regmatches(html, gregexpr("gt-ms-option checked", html)))
  expect_equal(n, 1L)
})

test_that("glassMultiSelect() respects empty initial selection", {
  html <- as.character(glassMultiSelect("f", choices, selected = character(0)))
  expect_false(grepl("gt-ms-option checked", html))
})

test_that("glassMultiSelect() drops invalid selected values", {
  html <- as.character(glassMultiSelect("f", choices, selected = c("apple", "nope")))
  n <- lengths(regmatches(html, gregexpr("gt-ms-option checked", html)))
  expect_equal(n, 1L)
  expect_match(html, "apple")
})


test_that("glassMultiSelect() renders label when supplied", {
  html <- as.character(glassMultiSelect("f", choices, label = "Pick fruits"))
  expect_match(html, "Pick fruits")
  expect_match(html, 'class="gt-input-label"')
})

test_that("glassMultiSelect() custom placeholder appears when nothing selected", {
  html <- as.character(
    glassMultiSelect(
      "f",
      choices,
      selected = character(0),
      placeholder = "Choose a fruit"
    )
  )
  expect_match(html, "Choose a fruit")
})

test_that("glassMultiSelect() shows default all label when all selected", {
  html <- as.character(glassMultiSelect("f", choices))
  expect_match(html, "All categories")
})

test_that("glassMultiSelect() respects custom all_label", {
  html <- as.character(glassMultiSelect("f", choices, all_label = "Everything"))
  expect_match(html, "Everything")
  expect_match(html, 'data-all-label="Everything"', fixed = TRUE)
})

test_that("glassMultiSelect() supports configurable search visibility", {
  hidden <- as.character(glassMultiSelect("f", choices, searchable = FALSE))
  automatic <- as.character(glassMultiSelect(
    "f", choices, searchable = "auto", search_threshold = 4
  ))
  shown <- as.character(glassMultiSelect(
    "f", choices, searchable = "auto", search_threshold = 3
  ))

  expect_match(hidden, 'data-searchable="never"', fixed = TRUE)
  expect_match(hidden, 'class="gt-ms-search hidden"', fixed = TRUE)
  expect_match(automatic, 'class="gt-ms-search hidden"', fixed = TRUE)
  expect_match(shown, 'class="gt-ms-search"', fixed = TRUE)
})

test_that("glassMultiSelect() validates search settings", {
  expect_error(
    glassMultiSelect("f", choices, searchable = "sometimes"),
    class = "glasstabs_error_bad_argument"
  )
  expect_error(
    glassMultiSelect("f", choices, search_threshold = 0),
    class = "glasstabs_error_bad_argument"
  )
})

test_that("glassMultiSelect() rejects invalid logical arguments", {
  arguments <- c(
    "show_style_switcher", "show_select_all", "show_clear_all",
    "disabled", "server"
  )
  for (argument in arguments) {
    args <- list(inputId = "f", choices = choices)
    args[[argument]] <- "yes"
    expect_error(
      do.call(glassMultiSelect, args),
      class = "glasstabs_error_bad_argument",
      info = argument
    )
  }
})

test_that("glassMultiSelect() rejects missing selected values", {
  expect_error(
    glassMultiSelect("f", choices, selected = NA_character_),
    class = "glasstabs_error_bad_choice"
  )
})

test_that("glassMultiSelect() renders each selection display", {
  selected <- c("apple", "banana")
  count <- as.character(glassMultiSelect(
    "f", choices, selected = selected, selection_display = "count"
  ))
  summary <- as.character(glassMultiSelect(
    "f", choices, selected = selected, selection_display = "summary",
    selection_max_items = 1
  ))
  labels <- as.character(glassMultiSelect(
    "f", choices, selected = selected, selection_display = "labels"
  ))

  expect_match(count, ">2 selected<", fixed = TRUE)
  expect_match(summary, ">Apple +1<", fixed = TRUE)
  expect_match(labels, ">Apple, Banana<", fixed = TRUE)
})

test_that("glassMultiSelect() validates and emits dropdown height", {
  html <- as.character(glassMultiSelect("f", choices, dropdown_max_height = "18rem"))
  expect_match(html, "--ms-dropdown-max-height:18rem", fixed = TRUE)
  expect_error(
    glassMultiSelect("f", choices, dropdown_max_height = "quite tall"),
    class = "glasstabs_error_bad_argument"
  )
})


test_that("glassMultiSelect() check_style = 'checkbox' adds correct class", {
  html <- as.character(glassMultiSelect("f", choices, check_style = "checkbox"))
  expect_match(html, "style-checkbox")
})

test_that("glassMultiSelect() check_style = 'check-only' adds correct class", {
  html <- as.character(glassMultiSelect("f", choices, check_style = "check-only"))
  expect_match(html, "style-check-only")
})

test_that("glassMultiSelect() check_style = 'filled' adds correct class", {
  html <- as.character(glassMultiSelect("f", choices, check_style = "filled"))
  expect_match(html, "style-filled")
  expect_match(html, "fill-single")
})

test_that("glassMultiSelect() filled colors can be single or categorical", {
  single <- as.character(glassMultiSelect(
    "f", choices, check_style = "filled", fill_colors = "single"
  ))
  multi <- as.character(glassMultiSelect(
    "f", choices, check_style = "filled", fill_colors = "multi"
  ))

  expect_match(single, "fill-single")
  expect_false(grepl("fill-single", multi, fixed = TRUE))
  expect_error(
    glassMultiSelect("f", choices, fill_colors = "rainbow"),
    class = "glasstabs_error_bad_argument"
  )
})

test_that("glassMultiSelect() rejects invalid check_style", {
  expect_error(glassMultiSelect("f", choices, check_style = "dotted"), class = "glasstabs_error_bad_argument")
})


test_that("glassMultiSelect() show_style_switcher = TRUE renders switcher", {
  html <- as.character(glassMultiSelect("f", choices, show_style_switcher = TRUE))
  expect_match(html, "gt-style-switcher")
})

test_that("glassMultiSelect() show_style_switcher = FALSE omits switcher", {
  html <- as.character(glassMultiSelect("f", choices, show_style_switcher = FALSE))
  expect_false(grepl("gt-style-switcher", html))
})

test_that("glassMultiSelect() show_select_all = FALSE keeps element in DOM hidden", {
  html <- as.character(glassMultiSelect("f", choices, show_select_all = FALSE))
  expect_match(html, "gt-ms-all")
  expect_match(html, "display:none")
})

test_that("glassMultiSelect() show_clear_all = FALSE keeps clear link in DOM", {
  html <- as.character(glassMultiSelect("f", choices, show_clear_all = FALSE))
  expect_match(html, "gt-ms-clear")
  expect_match(html, "display:none")
})

test_that("glassMultiSelect() show_clear_all = TRUE renders clear link", {
  html <- as.character(glassMultiSelect("f", choices, show_clear_all = TRUE))
  expect_match(html, "gt-ms-clear")
})


test_that("glassMultiSelect() dark theme injects CSS accent variable", {
  html <- as.character(glassMultiSelect("f", choices, theme = "dark"))
  expect_match(html, "--ms-accent")
})

test_that("glassMultiSelect() light theme injects light accent color", {
  html <- as.character(glassMultiSelect("f", choices, theme = "light"))
  expect_match(html, "#2563eb")
})

test_that("glassMultiSelect() auto theme emits auto class and Bootstrap dark override", {
  html <- as.character(glassMultiSelect("f", choices, theme = "auto"))
  expect_match(html, "theme-auto", fixed = TRUE)
  expect_match(html, "theme-light", fixed = TRUE)
  expect_match(html, 'data-bs-theme="dark"', fixed = TRUE)
})

test_that("glassMultiSelect() glass_select_theme() accent appears in HTML", {
  t <- glass_select_theme(accent_color = "#abcdef")
  html <- as.character(glassMultiSelect("f", choices, theme = t))
  expect_match(html, "#abcdef")
})

test_that("glassMultiSelect() custom focus ring appears in HTML", {
  theme <- glass_select_theme(focus_ring = "#a21caf")
  html <- as.character(glassMultiSelect("f", choices, theme = theme))
  expect_match(html, "--ms-focus-ring:#a21caf", fixed = TRUE)
})

test_that("glassMultiSelect() errors on invalid theme string", {
  expect_error(glassMultiSelect("f", choices, theme = "monokai"), class = "glasstabs_error_bad_theme")
})


test_that("glassMultiSelect() auto-assigns --opt-hue to all options", {
  html <- as.character(glassMultiSelect("f", choices, check_style = "filled"))
  expect_match(html, "--opt-hue")
})

test_that("glassMultiSelect() respects manual named hues", {
  html <- as.character(
    glassMultiSelect(
      "f",
      choices,
      check_style = "filled",
      fill_colors = "multi",
      hues = c(apple = 10L, banana = 50L, cherry = 340L)
    )
  )
  expect_match(html, "--opt-hue:10")
  expect_match(html, "--opt-hue:50")
  expect_match(html, "--opt-hue:340")
})

test_that("glassMultiSelect() accepts unnamed hues of matching length", {
  expect_no_error(
    glassMultiSelect(
      "f",
      choices,
      check_style = "filled",
      hues = c(10L, 50L, 340L)
    )
  )
})

test_that("glassMultiSelect() errors on unnamed hues with wrong length", {
  expect_error(
    glassMultiSelect(
      "f",
      choices,
      check_style = "filled",
      hues = c(10L, 50L)
    ),
    class = "glasstabs_error_bad_argument"
  )
})


test_that("glassMultiSelect() scopes element ids to inputId", {
  html <- as.character(glassMultiSelect("my_filter", choices))
  expect_true(grepl('id="my_filter-wrap"', html, fixed = TRUE))
  expect_true(grepl('id="my_filter-trigger"', html, fixed = TRUE))
  expect_true(grepl('id="my_filter-dropdown"', html, fixed = TRUE))
  expect_true(grepl('id="my_filter-options"', html, fixed = TRUE))
  expect_true(grepl('id="my_filter-count"', html, fixed = TRUE))
  expect_true(grepl('id="my_filter-clear"', html, fixed = TRUE))
})

test_that("glassMultiSelect() sets data-input-id attribute", {
  html <- as.character(glassMultiSelect("my_filter", choices))
  expect_true(grepl('data-input-id="my_filter"', html, fixed = TRUE))
})


test_that("glassFilterTags() sets data-tags-for to inputId", {
  html <- as.character(glassFilterTags("my_filter"))
  expect_true(grepl('data-tags-for="my_filter"', html, fixed = TRUE))
})

test_that("glassFilterTags() includes gt-filter-tags class", {
  html <- as.character(glassFilterTags("f"))
  expect_match(html, "gt-filter-tags")
})

test_that("glassFilterTags() appends extra CSS class", {
  html <- as.character(glassFilterTags("f", class = "my-class"))
  expect_match(html, "my-class")
  expect_match(html, "gt-filter-tags")
})


test_that("glassMultiSelectValue() returns selected and style reactives", {
  input <- shiny::reactiveValues(
    pick = c("apple", "banana"),
    pick_style = "filled"
  )

  helper <- glassMultiSelectValue(input, "pick")

  expect_true(is.list(helper))
  expect_true(is.function(helper$selected))
  expect_true(is.function(helper$style))

  expect_equal(shiny::isolate(helper$selected()), c("apple", "banana"))
  expect_equal(shiny::isolate(helper$style()), "filled")
})

test_that("glassMultiSelectValue() falls back to empty selection and checkbox style", {
  input <- shiny::reactiveValues()

  helper <- glassMultiSelectValue(input, "pick")

  expect_equal(shiny::isolate(helper$selected()), character(0))
  expect_equal(shiny::isolate(helper$style()), "checkbox")
})

test_that("glassMultiSelectValue() resolves explicit empty behavior", {
  input <- shiny::reactiveValues(pick = character(0))

  none <- glassMultiSelectValue(input, "pick")
  all <- glassMultiSelectValue(input, "pick", choices, empty_behavior = "all")
  null <- glassMultiSelectValue(input, "pick", empty_behavior = "null")

  expect_equal(shiny::isolate(none$resolved()), character(0))
  expect_equal(shiny::isolate(all$resolved()), unname(choices))
  expect_null(shiny::isolate(null$resolved()))
  expect_true(shiny::isolate(none$is_empty()))
  expect_error(
    glassMultiSelectValue(input, "pick", empty_behavior = "all"),
    class = "glasstabs_error_bad_argument"
  )
})

test_that("updateGlassMultiSelect() sends normalized choices", {
  skip_if_not_installed("mockery")
  send_mock <- mockery::mock()
  fake_session <- list(sendInputMessage = send_mock)

  updateGlassMultiSelect(fake_session, "pick", choices = choices)

  mockery::expect_called(send_mock, 1)
  args <- mockery::mock_args(send_mock)[[1]]

  expect_equal(args[[1]], "pick")
  expect_true(is.list(args[[2]]$choices))
  expect_equal(args[[2]]$choices[[1]]$label, "Apple")
  expect_equal(args[[2]]$choices[[1]]$value, "apple")
  expect_false("disabled" %in% names(args[[2]]$choices[[1]]))
  expect_true(args[[2]]$preserve_selection)
  expect_true(args[[2]]$drop_invalid)
  expect_equal(args[[2]]$notify, "changed")
})

test_that("updateGlassMultiSelect() sends disabled state only when requested", {
  skip_if_not_installed("mockery")
  send_mock <- mockery::mock()
  fake_session <- list(sendInputMessage = send_mock)

  updateGlassMultiSelect(
    fake_session,
    "pick",
    choices = choices,
    disabled_choices = "banana"
  )

  rows <- mockery::mock_args(send_mock)[[1]][[2]]$choices
  expect_false(rows[[1]]$disabled)
  expect_true(rows[[2]]$disabled)
})

test_that("updateGlassMultiSelect() sends transaction and display settings", {
  skip_if_not_installed("mockery")
  send_mock <- mockery::mock()
  fake_session <- list(sendInputMessage = send_mock)

  updateGlassMultiSelect(
    fake_session,
    "pick",
    preserve_selection = FALSE,
    drop_invalid = FALSE,
    notify = "never",
    searchable = "auto",
    search_threshold = 20,
    selection_display = "summary",
    selection_max_items = 3,
    dropdown_max_height = "20rem"
  )

  data <- mockery::mock_args(send_mock)[[1]][[2]]
  expect_false(data$preserve_selection)
  expect_false(data$drop_invalid)
  expect_equal(data$notify, "never")
  expect_equal(data$searchable, "auto")
  expect_equal(data$search_threshold, 20L)
  expect_equal(data$selection_display, "summary")
  expect_equal(data$selection_max_items, 3L)
  expect_equal(data$dropdown_max_height, "20rem")
})

test_that("updateGlassMultiSelect() validates and sends live appearance settings", {
  skip_if_not_installed("mockery")
  send_mock <- mockery::mock()
  fake_session <- list(sendInputMessage = send_mock)

  updateGlassMultiSelect(fake_session, "pick", size = "lg", glass_strength = 0.25,
                         dropdown_max_height = "180px", width = "100%", tongue = FALSE)
  data <- mockery::mock_args(send_mock)[[1]][[2]]
  expect_equal(data$size, "lg")
  expect_equal(data$glass_strength, "0.25")
  expect_equal(data$dropdown_max_height, "180px")
  expect_equal(data$width, "100%")
  expect_false(data$tongue)

  expect_error(updateGlassMultiSelect(fake_session, "pick", size = "tiny"),
               class = "glasstabs_error_bad_argument")
  expect_error(updateGlassMultiSelect(fake_session, "pick", glass_strength = -1),
               class = "glasstabs_error_bad_argument")
  expect_error(updateGlassMultiSelect(fake_session, "pick", width = "nope"),
               class = "glasstabs_error_bad_argument")
  expect_error(updateGlassMultiSelect(fake_session, "pick", tongue = "yes"),
               class = "glasstabs_error_bad_argument")
})

test_that("updateGlassMultiSelect() sends selected values unchanged", {
  skip_if_not_installed("mockery")
  send_mock <- mockery::mock()
  fake_session <- list(sendInputMessage = send_mock)

  updateGlassMultiSelect(
    fake_session,
    "pick",
    selected = c("apple", "cherry")
  )

  args <- mockery::mock_args(send_mock)[[1]]
  expect_equal(args[[1]], "pick")
  expect_equal(args[[2]]$selected, c("apple", "cherry"))
})

test_that("updateGlassMultiSelect() uses retryable custom messages for Shiny sessions", {
  sent <- list()
  fake_session <- list(
    sendCustomMessage = function(type, message) {
      sent[[length(sent) + 1L]] <<- list(type = type, message = message)
    },
    ns = shiny::NS("module")
  )

  updateGlassMultiSelect(fake_session, "pick", selected = "apple")

  expect_length(sent, 1L)
  expect_equal(sent[[1]]$type, "glasstabs_update_multiselect")
  expect_equal(sent[[1]]$message$inputId, "module-pick")
  expect_equal(sent[[1]]$message$data$selected, "apple")
})

test_that("updateGlassMultiSelect() falls back to input messages when ns() is unavailable", {
  skip_if_not_installed("mockery")
  custom_mock <- mockery::mock()
  input_mock <- mockery::mock()
  fake_session <- list(
    sendCustomMessage = custom_mock,
    sendInputMessage = input_mock
  )

  updateGlassMultiSelect(fake_session, "pick", selected = "apple")

  expect_length(mockery::mock_args(custom_mock), 0)
  mockery::expect_called(input_mock, 1)
  args <- mockery::mock_args(input_mock)[[1]]
  expect_equal(args[[1]], "pick")
  expect_equal(args[[2]]$selected, "apple")
})

test_that("updateGlassMultiSelect() allows clearing with character(0)", {
  skip_if_not_installed("mockery")
  send_mock <- mockery::mock()
  fake_session <- list(sendInputMessage = send_mock)

  updateGlassMultiSelect(
    fake_session,
    "pick",
    selected = character(0)
  )

  args <- mockery::mock_args(send_mock)[[1]]
  expect_equal(args[[2]]$selected, character(0))
})

test_that("updateGlassMultiSelect() sends style when provided", {
  skip_if_not_installed("mockery")
  send_mock <- mockery::mock()
  fake_session <- list(sendInputMessage = send_mock)

  updateGlassMultiSelect(
    fake_session,
    "pick",
    check_style = "filled"
  )

  args <- mockery::mock_args(send_mock)[[1]]
  expect_equal(args[[2]]$style, "filled")
})

test_that("updateGlassMultiSelect() sends shape when provided", {
  skip_if_not_installed("mockery")
  send_mock <- mockery::mock()
  fake_session <- list(sendInputMessage = send_mock)

  updateGlassMultiSelect(fake_session, "pick", shape = "square")

  args <- mockery::mock_args(send_mock)[[1]]
  expect_equal(args[[2]]$shape, "square")
})

test_that("updateGlassMultiSelect() routes shape through retryable custom messages", {
  sent <- list()
  fake_session <- list(
    sendCustomMessage = function(type, message) {
      sent[[length(sent) + 1L]] <<- list(type = type, message = message)
    },
    ns = function(id) paste0("module-", id)
  )

  updateGlassMultiSelect(fake_session, "pick", shape = "square")

  expect_equal(sent[[1]]$type, "glasstabs_update_multiselect")
  expect_equal(sent[[1]]$message$inputId, "module-pick")
  expect_equal(sent[[1]]$message$data$shape, "square")
})

test_that("updateGlassMultiSelect() rejects an invalid shape", {
  fake_session <- list(sendInputMessage = function(...) NULL)
  expect_error(updateGlassMultiSelect(fake_session, "pick", shape = "oval"), class = "glasstabs_error_bad_argument")
})

test_that("updateGlassMultiSelect() rejects invalid style", {
  fake_session <- list(sendInputMessage = function(...) NULL)

  expect_error(
    updateGlassMultiSelect(
      fake_session,
      "pick",
      check_style = "bad-style"
    ),
    class = "glasstabs_error_bad_argument"
  )
})

test_that("updateGlassMultiSelect() validates session, disabled, and selection", {
  expect_error(
    updateGlassMultiSelect(list(), "pick", selected = "apple"),
    class = "glasstabs_error_no_session"
  )
  fake_session <- list(sendInputMessage = function(...) NULL)
  expect_error(
    updateGlassMultiSelect(fake_session, "pick", disabled = "yes"),
    class = "glasstabs_error_bad_argument"
  )
  expect_error(
    updateGlassMultiSelect(fake_session, "pick", selected = NA_character_),
    class = "glasstabs_error_bad_choice"
  )
})

test_that("updateGlassMultiSelect() sends transaction defaults when no fields change", {
  skip_if_not_installed("mockery")
  send_mock <- mockery::mock()
  fake_session <- list(sendInputMessage = send_mock)

  updateGlassMultiSelect(fake_session, "pick")

  args <- mockery::mock_args(send_mock)[[1]]
  expect_equal(args[[1]], "pick")
  expect_equal(
    args[[2]],
    list(preserve_selection = TRUE, drop_invalid = TRUE, notify = "changed")
  )
})


test_that("glassMultiSelect() with empty choices does not mark select-all as checked", {
  html <- as.character(glassMultiSelect("f", character(0)))
  expect_false(grepl("gt-ms-all checked", html, fixed = TRUE))
})

test_that("glassMultiSelect() accepts empty choices", {
  expect_no_error(glassMultiSelect("f", character(0)))
})

test_that("glassMultiSelect() with empty choices shows placeholder", {
  html <- as.character(glassMultiSelect("f", character(0), placeholder = "Choose"))
  expect_true(grepl("Choose", html, fixed = TRUE))
})

test_that("glassMultiSelect() with empty choices renders no option rows", {
  html <- as.character(glassMultiSelect("f", character(0)))
  expect_false(grepl("gt-ms-option", html, fixed = TRUE))
})

test_that("glassMultiSelect(server = TRUE) renders a bounded initial option set", {
  many <- stats::setNames(sprintf("value-%03d", 1:100), sprintf("Choice %03d", 1:100))
  html <- as.character(glassMultiSelect("remote", many, server = TRUE, server_limit = 10))

  n <- lengths(regmatches(html, gregexpr("gt-ms-option", html, fixed = TRUE)))
  checked <- lengths(regmatches(html, gregexpr("gt-ms-option checked", html, fixed = TRUE)))

  expect_equal(n, 10L)
  expect_equal(checked, 10L)
  expect_true(grepl('data-server="true"', html, fixed = TRUE))
  expect_true(grepl('data-server-total="100"', html, fixed = TRUE))
  expect_true(grepl("100 / 100 selected", html, fixed = TRUE))
  expect_true(grepl("value-010", html, fixed = TRUE))
  expect_false(grepl('data-value="value-011"', html, fixed = TRUE))
})

test_that("glassMultiSelect(server = TRUE) preserves full selected state outside DOM", {
  many <- stats::setNames(sprintf("value-%03d", 1:100), sprintf("Choice %03d", 1:100))
  html <- as.character(glassMultiSelect("remote", many, server = TRUE, server_limit = 10))

  expect_true(grepl('data-selected-values="[&quot;value-001&quot;', html, fixed = TRUE))
  expect_true(grepl('&quot;value-100&quot;]"', html, fixed = TRUE))
})

test_that("glassMultiSelect(server = TRUE) renders explicit selected values outside the slice", {
  many <- stats::setNames(sprintf("value-%03d", 1:100), sprintf("Choice %03d", 1:100))
  html <- as.character(
    glassMultiSelect(
      "remote",
      many,
      selected = sprintf("value-%03d", c(1:5, 95:100)),
      server = TRUE,
      server_limit = 10
    )
  )

  n <- lengths(regmatches(html, gregexpr("gt-ms-option", html, fixed = TRUE)))
  checked <- lengths(regmatches(html, gregexpr("gt-ms-option checked", html, fixed = TRUE)))

  # 10 slice rows + 6 explicit selections outside the slice (95:100)
  expect_equal(n, 16L)
  expect_true(grepl('data-value="value-095"', html, fixed = TRUE))
  expect_true(grepl('data-value="value-100"', html, fixed = TRUE))
  # all 11 selected values render checked (5 in the slice + 6 extra rows)
  expect_equal(checked, 11L)
})

test_that("glassMultiSelect(server = TRUE) renders a single explicit selection outside the slice", {
  many <- stats::setNames(sprintf("value-%03d", 1:100), sprintf("Choice %03d", 1:100))
  html <- as.character(
    glassMultiSelect(
      "remote",
      many,
      selected = "value-095",
      server = TRUE,
      server_limit = 10
    )
  )

  n <- lengths(regmatches(html, gregexpr("gt-ms-option", html, fixed = TRUE)))
  expect_equal(n, 11L)
  expect_true(grepl('data-value="value-095"', html, fixed = TRUE))
})



test_that("glassMultiSelect() defaults to rounded corners (no shape-square class)", {
  html <- as.character(glassMultiSelect("f", choices))
  expect_false(grepl("shape-square", html, fixed = TRUE))
})

test_that("glassMultiSelect(shape = 'square') adds the shape-square wrap class", {
  html <- as.character(glassMultiSelect("f", choices, shape = "square"))
  expect_match(html, "gt-ms-wrap[^\"]*shape-square")
})

test_that("glassMultiSelect() rejects an invalid shape", {
  expect_error(glassMultiSelect("f", choices, shape = "circle"), class = "glasstabs_error_bad_argument")
})

test_that("glassMultiSelect() renders a configurable no-matches text", {
  html <- as.character(
    glassMultiSelect("m", c(a = "x", b = "y"), no_matches_text = "Rien trouvé")
  )
  expect_true(grepl('data-no-matches-text="Rien trouvé"', html, fixed = TRUE))
})

test_that("glassMultiSelect() defaults no-matches text to 'No matches'", {
  html <- as.character(glassMultiSelect("m", c(a = "x", b = "y")))
  expect_true(grepl('data-no-matches-text="No matches"', html, fixed = TRUE))
})

test_that("glassMultiSelect() rejects a non-string no_matches_text", {
  expect_error(
    glassMultiSelect("m", c(a = "x"), no_matches_text = c("a", "b")),
    class = "glasstabs_error_bad_argument"
  )
})
