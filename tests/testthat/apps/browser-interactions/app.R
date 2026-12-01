library(shiny)

pkg_root <- Sys.getenv("GLASSTABS_TEST_PKG_ROOT", unset = "")
if (!nzchar(pkg_root)) {
  pkg_root <- normalizePath(file.path(getwd(), "..", "..", ".."), mustWork = FALSE)
}
if (file.exists(file.path(pkg_root, "DESCRIPTION")) &&
    requireNamespace("pkgload", quietly = TRUE)) {
  pkgload::load_all(pkg_root, quiet = TRUE)
} else {
  library(glasstabs)
}

choices <- c(Apple = "apple", Banana = "banana", Cherry = "cherry")
server_full_choices <- c(
  Alpha = "alpha", Beta = "beta", Gamma = "gamma", Delta = "delta",
  Epsilon = "epsilon", Zeta = "zeta", Eta = "eta", Theta = "theta",
  Iota = "iota", Kappa = "kappa"
)
five_choices <- stats::setNames(letters[1:5], paste("Category", 1:5))
short_field_choices <- c(
  One = "one",
  "A longer option label that should wrap cleanly" = "long_words",
  "FacilityIdentifierWithoutNaturalBreakPoints123456789" = "long_token",
  stats::setNames("pathological", paste(rep("Very long label ", 700), collapse = ""))
)

ui <- fluidPage(
  useGlassTabs(),
  tags$style(HTML("
    body { padding: 24px; }
    .test-row { max-width: 700px; display: grid; gap: 18px; }
    .mobile-frame { width: 300px; }
    .alignment-frame { width: 480px; }
  ")),
  tags$div(
    class = "test-row",
    glassSelect(
      "fruit",
      choices,
      selected = "apple",
      clearable = TRUE,
      shape = "rounded",
      search_focus_ring = TRUE,
      theme = glass_select_theme(focus_ring = "#a21caf")
    ),
    glassSelect(
      "auto_single",
      five_choices,
      label = "Automatic single search",
      searchable = "auto",
      search_threshold = 6
    ),
    actionButton("auto_single_show", "Show automatic single search"),
    actionButton("auto_single_hide", "Hide automatic single search"),
    glassSelect(
      "appearance_single", five_choices, selected = "a",
      width = "160px", dropdown_max_height = "260px"
    ),
    glassMultiSelect(
      "appearance_multi", five_choices, selected = "a",
      width = "160px", dropdown_max_height = "260px"
    ),
    actionButton("appearance_compact", "Update select appearance"),
    actionButton("appearance_reset", "Reset select appearance"),
    actionButton("appearance_choices", "Update choices only"),
    glassSelect(
      "disabled_update_single",
      choices,
      selected = "apple",
      disabled_choices = "banana"
    ),
    glassMultiSelect(
      "disabled_update_multi",
      choices,
      selected = "apple",
      disabled_choices = "banana",
      show_style_switcher = FALSE
    ),
    actionButton("refresh_disabled_choices", "Refresh choices without disabled override"),
    actionButton("hide_disabled_choices", "Temporarily remove disabled choices"),
    actionButton("restore_disabled_choices", "Restore disabled choices"),
    actionButton("enable_disabled_choices", "Enable formerly disabled choices"),
    glassMultiSelect(
      "custom_hue_update", choices, selected = "apple",
      check_style = "filled", fill_colors = "multi",
      hues = c(apple = 0, banana = 120, cherry = 300)
    ),
    glassMultiSelect("default_selected_multi", choices),
    actionButton("extend_default_multi", "Add an option to default multiselect"),
    glassSelect(
      "server_constructor_single", choices, selected = "apple",
      server = TRUE, server_limit = 1, disabled_choices = "banana"
    ),
    glassMultiSelect(
      "server_constructor_multi", choices, selected = "apple",
      server = TRUE, server_limit = 1, disabled_choices = "banana",
      check_style = "filled", fill_colors = "multi",
      hues = c(apple = 0, banana = 120, cherry = 300)
    ),
    glassSelect(
      "all_update_single",
      choices,
      selected = "apple",
      include_all = TRUE
    ),
    actionButton("all_update_single_change", "Update all-row choices"),
    glassMultiSelect(
      "server_disabled",
      server_full_choices,
      server = TRUE,
      server_limit = 3,
      selected = "alpha"
    ),
    glassMultiSelect(
      "scope_check",
      c(A = "a", B = "b", C = "c", D = "d", E = "e"),
      selected = c("a", "b", "c", "d"),
      disabled_choices = "e",
      show_style_switcher = FALSE
    ),
    glassSelect(
      "value_search",
      c("Red fruit" = "apple", "Yellow fruit" = "banana", "Green fruit" = "cherry"),
      selected = "apple"
    ),
    glassMultiSelect(
      "value_search_multi",
      c("Red fruit" = "apple", "Yellow fruit" = "banana", "Green fruit" = "cherry"),
      selected = "apple",
      show_style_switcher = FALSE
    ),
    # Intentionally unregistered: searches for this widget never receive a
    # response, which exercises the loading-timeout guard (the "Searching..."
    # status must clear on its own instead of sticking forever).
    glassSelect(
      "server_hung",
      choices,
      server = TRUE
    ),
    # Stale-response fixture: searches for "alpha" answer late, searches
    # for "beta" never answer (see the server observer below).
    glassSelect(
      "server_stale",
      c(One = "one", Two = "two"),
      server = TRUE,
      server_limit = 2,
      selected = "one"
    ),
    # Empty-string fixture: "" is a real choice value, distinct from
    # clearing the field (which yields NULL).
    glassSelect(
      "empty_val",
      c("All statuses" = "", "Active" = "active"),
      selected = "",
      clearable = TRUE
    ),
    actionButton("empty_val_update_empty", "Set empty via update"),
    glassMultiSelect(
      "cats",
      choices,
      selected = "apple",
      show_style_switcher = FALSE,
      shape = "rounded"
    ),
    glassMultiSelect(
      "adaptive",
      choices,
      selected = c("apple", "banana"),
      searchable = "auto",
      search_threshold = 4,
      selection_display = "summary",
      selection_max_items = 1,
      dropdown_max_height = "120px",
      show_style_switcher = FALSE
    ),
    actionButton("adaptive_expand", "Expand adaptive choices"),
    actionButton("adaptive_silent", "Silently select cherry"),
    actionButton("adaptive_show_search", "Show adaptive search"),
    actionButton("adaptive_hide_search", "Hide adaptive search"),
    tags$div(
      style = "width:600px;max-width:100%",
      glassSelect(
        "short_single",
        short_field_choices,
        selected = "one",
        searchable = FALSE
      )
    ),
    tags$div(
      style = "width:176px",
      glassMultiSelect(
        "short_multi",
        short_field_choices,
        selected = "one",
        selection_display = "summary",
        selection_max_items = 1,
        show_style_switcher = TRUE
      )
    ),
    tags$div(
      style = "width:100px",
      glassSelect("narrow_single", choices, width = "100%"),
      glassMultiSelect("narrow_multi", choices, width = "100%")
    ),
    glassSelect("explicit_month", stats::setNames(month.abb, month.abb),
                selected = "Jan", label = "Month", width = "130px", size = "sm"),
    tags$div(
      style = "width:176px",
      glassSelect(
        "never_single",
        short_field_choices,
        selected = "pathological",
        searchable = FALSE,
        overflow_tooltip = "never"
      ),
      glassMultiSelect(
        "never_multi",
        short_field_choices,
        selected = "one",
        show_style_switcher = FALSE,
        overflow_tooltip = "never"
      )
    ),
    glassSelect(
      "detached_single",
      short_field_choices,
      label = "Detached single",
      selected = "one",
      searchable = FALSE,
      tongue = FALSE,
      label_bold = FALSE,
      width = "240px"
    ),
    glassMultiSelect(
      "detached_multi",
      choices,
      label = "Detached multi",
      selected = "apple",
      show_style_switcher = FALSE,
      tongue = FALSE,
      width = "240px"
    ),
    radioButtons(
      "shape",
      "Shape",
      choices = c(Rounded = "rounded", Square = "square"),
      selected = "rounded",
      inline = TRUE
    ),
    verbatimTextOutput("fruit_open_state"),
    actionButton("ping_output", "Ping unrelated output"),
    textOutput("ping_text"),
    glassSelect(
      "shape_single",
      choices,
      selected = "apple",
      shape = "rounded"
    ),
    glassSelect(
      "fruit_light",
      choices,
      selected = "apple",
      shape = "rounded",
      theme = "light"
    ),
    tags$div(
      class = "mobile-frame",
      glassTabsUI(
        "mobile_tabs",
        glassTabPanel("summary", "Summary", p("Summary content")),
        glassTabPanel(
          "activity",
          "Recent activity",
          actionButton("inactive_action", "Inactive action")
        ),
        glassTabPanel("quality", "Data quality", p("Quality content")),
        glassTabPanel("settings", "Team settings", p("Settings content")),
        overflow = "scroll",
        swipe = TRUE,
        theme = glass_tab_theme(focus_ring = "#f97316")
      )
    ),
    glassTabsUI(
      "menu_tabs",
      glassTabPanel("queue", "Queue", p("Queue content")),
      glassTabPanel("complete", "Complete", p("Complete content")),
      overflow = "menu"
    ),
    glassTabsUI(
      "vertical_tabs",
      glassTabPanel("first", "First", p("First vertical pane")),
      glassTabPanel("second", "Second", p("Second vertical pane")),
      glassTabPanel("third", "Third", p("Third vertical pane")),
      orientation = "vertical",
      tab_align = "right",
      text_align = "left"
    ),
    glassTabsUI(
      "special_tabs",
      glassTabPanel("plain", "Plain", p("Plain content")),
      glassTabPanel('team"review', "Quoted value", p("Quoted value content"))
    ),
    glassTabsUI(
      "race_return",
      glassTabPanel("a", "Return A", p("Return A pane")),
      glassTabPanel("b", "Return B", p("Return B pane"))
    ),
    glassTabsUI(
      "race_forward",
      glassTabPanel("a", "Forward A", p("Forward A pane")),
      glassTabPanel("b", "Forward B", p("Forward B pane")),
      glassTabPanel("c", "Forward C", p("Forward C pane"))
    ),
    tags$div(
      style = "display:none",
      textOutput("race_return_events"),
      textOutput("race_forward_events"),
      textOutput("adaptive_events")
    ),
    tags$div(
      class = "alignment-frame",
      glassTabsUI(
        "right_tabs",
        glassTabPanel("one", "One", p("One")),
        glassTabPanel("two", "A longer label", p("Two")),
        tab_align = "right",
        text_align = "left"
      ),
      glassTabsUI(
        "center_tabs",
        glassTabPanel("one", "One", p("One")),
        glassTabPanel("two", "Two", p("Two")),
        tab_align = "center"
      )
    ),
    glassTabsUI(
      "instant_tabs",
      glassTabPanel("a", "Instant A", textInput("instant_text", "Text", "initial")),
      glassTabPanel("b", "Instant B", p("Instant B pane")),
      transition = "none"
    ),
    glassTabsUI(
      "modern_tabs",
      glassTabPanel("a", "A", textInput("modern_text", "Retain", "initial"),
                    glassSelect("modern_pane_select", choices)),
      glassTabPanel("b", "Longer B", p("B")),
      glassTabPanel("c", "C", p("C")),
      style = "segmented", indicator = "solid", transition = "none",
      reorderable = TRUE, equal_width = TRUE, glass_strength = 0.25,
      tab_gap = "4px", tab_padding = "8px 12px"
    ),
    glassTabsUI("one_tab", glassTabPanel("a", "Only", p("Visible")), hide_single = TRUE),
    actionButton("modern_append", "Append modern tab"),
    actionButton("modern_remove", "Remove modern tab"),
    actionButton("modern_append_dep", "Append dependency probe"),
    actionButton("modern_remove_dep", "Remove dependency probe"),
    actionButton("modern_switch", "Server: modern B"),
    actionButton("unrelated_glass_build", "Rebuild unrelated glass UI"),
    uiOutput("unrelated_glass_ui"),
    glassTabsUI("scope_outer",
                glassTabPanel("a", "Outer A",
                              glassTabsUI("scope_middle",
                                          glassTabPanel("a", "Middle A",
                                                        glassTabsUI("scope_inner",
                                                                    glassTabPanel("a", "Inner A", p("Nested")),
                                                                    glassTabPanel("b", "Inner B", p("Nested B")),
                                                                    theme = "dark", orientation = "vertical",
                                                                    indicator = "glass")),
                                          glassTabPanel("b", "Middle B", p("Middle B")),
                                          theme = "light", indicator = "solid",
                                          style = "segmented", transition = "none")),
                glassTabPanel("b", "Outer B", p("Outer B")),
                theme = "light", indicator = "underline", overflow = "menu",
                shape = "square",
                transition = "slide"),
    tagList(lapply(c(0, 0.25, 0.99, 1), function(strength) {
      id <- paste0("effect_", gsub("\\.", "_", as.character(strength)))
      glassTabsUI(id,
                  glassTabPanel("a", "Effect A", p("A")),
                  glassTabPanel("b", "Effect B", p("B")),
                  glass_strength = strength)
    })),
    glassSelect("modern_small", choices, theme = "auto", size = "sm", glass_strength = 0,
                dropdown_max_height = "180px"),
    glassMultiSelect("modern_large", choices, size = "lg", glass_strength = 0.25,
                     theme = glass_select_theme(mode = "light", trigger_bg = "#f8fafc", dropdown_bg = "#ffffff")),
    glassSelect("modern_custom_selector", choices, theme = "light",
                dark_selector = "[data-review-dark=true]"),
    glassSelect("scroll_single", stats::setNames(as.character(seq_len(30)),
                paste("County", seq_len(30))), dropdown_max_height = "150px"),
    glassMultiSelect("scroll_multi", stats::setNames(as.character(seq_len(30)),
                     paste("County", seq_len(30))), dropdown_max_height = "150px"),
    actionButton("append_tab", "Append tab"),
    actionButton("show_test_modal", "Show test modal")
  )
)

server <- function(input, output, session) {
  observeEvent(input$modern_append, {
    appendGlassTab(session, "modern_tabs",
                   glassTabPanel("d", "D",
                                 textInput("dynamic_text", "Dynamic text", "before"),
                                 numericInput("dynamic_number", "Dynamic number", 1),
                                 glassSelect("dynamic_select", choices),
                                 plotOutput("dynamic_plot", height = "220px"),
                                 glassTabsUI("dynamic_nested",
                                             glassTabPanel("a", "Nested A", p("A")),
                                             glassTabPanel("b", "Nested B", p("B")))),
                   select = TRUE)
  }, once = TRUE)
  output$dynamic_plot <- renderPlot(plot(1:5, 1:5, type = "b"))
  observeEvent(input$modern_remove, removeGlassTab(session, "modern_tabs", "d"))
  observeEvent(input$modern_append_dep, {
    dependency <- htmltools::htmlDependency(
      "glasstabs-append-probe", "1.0.0", src = c(href = "."), script = "probe.js"
    )
    pane <- htmltools::attachDependencies(div("Dependency probe"), dependency)
    appendGlassTab(session, "modern_tabs", glassTabPanel("dep", "Dependency", pane), select = TRUE)
  })
  observeEvent(input$modern_remove_dep, removeGlassTab(session, "modern_tabs", "dep"))
  observeEvent(input$modern_switch, updateGlassTabsUI(session, "modern_tabs", "b"))
  output$unrelated_glass_ui <- renderUI({
    glassSelect(paste0("unrelated_glass_", input$unrelated_glass_build), choices)
  })
  session$onFlushed(function() {
    disableGlassTab(session, "mobile_tabs", "activity")
  }, once = TRUE)

  observe({
    req(input$shape)
    updateGlassSelect(session, "shape_single", shape = input$shape)
  })

  observeEvent(input$auto_single_show, {
    updateGlassSelect(session, "auto_single", search_threshold = 5)
  })

  observeEvent(input$auto_single_hide, {
    updateGlassSelect(session, "auto_single", search_threshold = 6)
  })

  observeEvent(input$appearance_compact, {
    updateGlassSelect(session, "appearance_single", size = "sm", glass_strength = 0,
                      dropdown_max_height = "70px", width = "130px", tongue = FALSE)
    updateGlassMultiSelect(session, "appearance_multi", size = "lg", glass_strength = 0.25,
                           dropdown_max_height = "70px", width = "130px", tongue = FALSE)
  })

  observeEvent(input$appearance_reset, {
    updateGlassSelect(session, "appearance_single", size = "md", glass_strength = 1,
                      dropdown_max_height = "260px", width = "160px", tongue = TRUE)
    updateGlassMultiSelect(session, "appearance_multi", size = "md", glass_strength = 1,
                           dropdown_max_height = "260px", width = "160px", tongue = TRUE)
  })

  observeEvent(input$appearance_choices, {
    updateGlassSelect(session, "appearance_single", choices = five_choices)
    updateGlassMultiSelect(session, "appearance_multi", choices = five_choices)
  })

  observeEvent(input$refresh_disabled_choices, {
    refreshed <- c(Apple = "apple", Banana = "banana", Cherry = "cherry", Date = "date")
    updateGlassSelect(session, "disabled_update_single", choices = refreshed)
    updateGlassMultiSelect(session, "disabled_update_multi", choices = refreshed)
  })

  observeEvent(input$hide_disabled_choices, {
    remaining <- choices[c("Apple", "Cherry")]
    updateGlassSelect(session, "disabled_update_single", choices = remaining)
    updateGlassMultiSelect(session, "disabled_update_multi", choices = remaining)
    updateGlassMultiSelect(session, "custom_hue_update", choices = remaining)
  })

  observeEvent(input$restore_disabled_choices, {
    updateGlassSelect(session, "disabled_update_single", choices = choices)
    updateGlassMultiSelect(session, "disabled_update_multi", choices = choices)
    updateGlassMultiSelect(session, "custom_hue_update", choices = choices)
  })

  observeEvent(input$enable_disabled_choices, {
    updateGlassSelect(session, "disabled_update_single", disabled_choices = character(0))
    updateGlassMultiSelect(session, "disabled_update_multi", disabled_choices = character(0))
  })

  observeEvent(input$extend_default_multi, {
    updateGlassMultiSelect(
      session, "default_selected_multi",
      choices = c(choices, Date = "date")
    )
  })

  observeEvent(input$all_update_single_change, {
    updateGlassSelect(
      session,
      "all_update_single",
      choices = c(Durian = "durian", Elderberry = "elderberry", Fig = "fig")
    )
  })

  glassMultiSelectServer(
    "server_disabled",
    choices = server_full_choices,
    session = session,
    disabled_choices = "zeta"
  )
  glassSelectServer("server_constructor_single", choices = choices, session = session)
  glassMultiSelectServer("server_constructor_multi", choices = choices, session = session)

  # Stale-response fixture: the first search answers after a 2 s delay,
  # the second never answers. The client must drop the late first
  # response (it no longer matches the latest issued search) and keep
  # the second search's loading guard armed until it fires.
  observeEvent(session$input$server_stale_search, {
    search <- session$input$server_stale_search
    query <- if (is.list(search) && !is.null(search$query)) search$query else search
    seq <- if (is.list(search)) search$seq else NULL
    if (identical(query, "beta")) return()
    if (identical(query, "alpha")) Sys.sleep(2)
    session$sendCustomMessage(
      "glasstabs_server_choices",
      list(
        inputId = session$ns("server_stale"),
        type = "single",
        seq = seq,
        choices = glasstabs:::.gt_choice_payload(
          c("Alpha stale"),
          c("alpha_stale")
        ),
        total = 2L,
        matched = 1L
      )
    )
  }, ignoreInit = TRUE)

  observeEvent(input$empty_val_update_empty, {
    updateGlassSelect(session, "empty_val", selected = "")
  })

  output$fruit_open_state <- renderText({
    if (isTRUE(input$fruit_open)) "open" else "closed"
  })

  # Unrelated output used to prove that ordinary Shiny updates do not disturb
  # open select dropdowns (regression: a global shiny:value handler used to
  # close every dropdown on any output update).
  ping_n <- reactiveVal(0L)
  observeEvent(input$ping_output, {
    ping_n(ping_n() + 1L)
  })
  output$ping_text <- renderText(paste("ping", ping_n()))

  adaptive_events <- reactiveVal(0L)
  observeEvent(input$adaptive, {
    adaptive_events(adaptive_events() + 1L)
  }, ignoreInit = TRUE)
  output$adaptive_events <- renderText(as.character(adaptive_events()))
  outputOptions(output, "adaptive_events", suspendWhenHidden = FALSE)

  observeEvent(input$adaptive_expand, {
    updateGlassMultiSelect(
      session,
      "adaptive",
      choices = c(
        Apple = "apple", Banana = "banana", Cherry = "cherry",
        Date = "date", Elderberry = "elderberry"
      ),
      notify = "changed"
    )
  })

  observeEvent(input$adaptive_silent, {
    updateGlassMultiSelect(
      session,
      "adaptive",
      selected = "cherry",
      notify = "never"
    )
  })

  observeEvent(input$adaptive_show_search, {
    updateGlassMultiSelect(session, "adaptive", search_threshold = 3)
  })

  observeEvent(input$adaptive_hide_search, {
    updateGlassMultiSelect(session, "adaptive", search_threshold = 4)
  })

  race_return_events <- reactiveVal(character())
  observeEvent(input[["race_return-active_tab"]], {
    race_return_events(c(race_return_events(), input[["race_return-active_tab"]]))
  }, ignoreInit = TRUE)
  output$race_return_events <- renderText(paste(race_return_events(), collapse = ","))
  outputOptions(output, "race_return_events", suspendWhenHidden = FALSE)

  race_forward_events <- reactiveVal(character())
  observeEvent(input[["race_forward-active_tab"]], {
    race_forward_events(c(race_forward_events(), input[["race_forward-active_tab"]]))
  }, ignoreInit = TRUE)
  output$race_forward_events <- renderText(paste(race_forward_events(), collapse = ","))
  outputOptions(output, "race_forward_events", suspendWhenHidden = FALSE)

  observeEvent(input$append_tab, {
    appendGlassTab(
      session,
      "mobile_tabs",
      glassTabPanel("archive", "Archive", p("Archive content")),
      select = TRUE
    )
  }, once = TRUE)

  observeEvent(input$show_test_modal, {
    showModal(modalDialog(
      title = "Lifecycle test modal",
      "An open glasstabs dropdown should close before this modal appears.",
      easyClose = TRUE
    ))
  })
}

shinyApp(ui, server)
