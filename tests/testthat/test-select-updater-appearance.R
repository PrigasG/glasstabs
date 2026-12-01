test_that("browser: select updates preserve tongue and change live appearance", {
  skip_on_covr()
  skip_if_not_installed("shinytest2")
  old <- Sys.getenv("GLASSTABS_TEST_PKG_ROOT", unset = NA_character_)
  Sys.setenv(GLASSTABS_TEST_PKG_ROOT = normalizePath(test_path("..", "..")))
  on.exit({
    if (is.na(old)) Sys.unsetenv("GLASSTABS_TEST_PKG_ROOT")
    else Sys.setenv(GLASSTABS_TEST_PKG_ROOT = old)
  }, add = TRUE)

  app <- shinytest2::AppDriver$new(
    test_path("apps", "browser-interactions"),
    name = "browser-select-updater-appearance",
    height = 900,
    width = 1000
  )
  on.exit(app$stop(), add = TRUE)
  app$wait_for_idle()

  for (id in c("appearance_single", "appearance_multi")) {
    app$click(selector = paste0("#", id, "-trigger"))
    app$wait_for_js(sprintf("document.getElementById('%s-dropdown').classList.contains('open')", id))
    expect_true(app$get_js(sprintf("!document.getElementById('%s-wrap').classList.contains('gt-no-tongue')", id)))

    # A choices-only update must retain the constructor's tongue mode.
    app$set_inputs(appearance_choices = "click")
    app$wait_for_idle()
    expect_true(app$get_js(sprintf("!document.getElementById('%s-wrap').classList.contains('gt-no-tongue') && !document.getElementById('%s-dropdown').classList.contains('gt-no-tongue')", id, id)))
    expect_true(app$get_js(sprintf("(function() {
      if (matchMedia('(prefers-reduced-motion: reduce)').matches) return true;
      var panel = document.getElementById('%s-dropdown');
      return Math.max.apply(null, getComputedStyle(panel).transitionDuration.split(',').map(parseFloat)) >= 0.24;
    })()", id)))
  }

  app$set_inputs(appearance_compact = "click")
  app$wait_for_js("document.getElementById('appearance_single-wrap').classList.contains('gt-no-tongue') && document.getElementById('appearance_multi-wrap').classList.contains('gt-no-tongue')")
  for (id in c("appearance_single", "appearance_multi")) {
    expect_true(app$get_js(sprintf("(function() {
      var field = document.getElementById('%s-field');
      var wrap = document.getElementById('%s-wrap');
      var panel = document.getElementById('%s-dropdown');
      return Math.abs(field.getBoundingClientRect().width - 130) < 1 &&
        wrap.classList.contains('gt-refined-glass') &&
        panel.classList.contains('gt-no-tongue') &&
        (matchMedia('(prefers-reduced-motion: reduce)').matches ||
          Math.max.apply(null, getComputedStyle(panel).transitionDuration.split(',').map(parseFloat)) <= 0.12) &&
        wrap.style.getPropertyValue('--ms-dropdown-max-height') === '70px';
    })()", id, id, id)), info = id)
  }
  expect_true(app$get_js("document.getElementById('appearance_single-wrap').classList.contains('gt-no-glass') && document.getElementById('appearance_single-wrap').classList.contains('gt-size-sm')"))
  expect_true(app$get_js("document.getElementById('appearance_multi-wrap').classList.contains('gt-size-lg') && document.getElementById('appearance_multi-wrap').style.getPropertyValue('--gt-glass-strength') === '0.25'"))

  app$set_inputs(appearance_reset = "click")
  app$wait_for_js("!document.getElementById('appearance_single-wrap').classList.contains('gt-no-tongue') && !document.getElementById('appearance_multi-wrap').classList.contains('gt-no-tongue')")
  for (id in c("appearance_single", "appearance_multi")) {
    expect_true(app$get_js(sprintf("(function() {
      var field = document.getElementById('%s-field');
      var wrap = document.getElementById('%s-wrap');
      var panel = document.getElementById('%s-dropdown');
      return Math.abs(field.getBoundingClientRect().width - 160) < 1 &&
        !wrap.classList.contains('gt-refined-glass') &&
        !wrap.classList.contains('gt-size-sm') &&
        !wrap.classList.contains('gt-size-lg') &&
        !panel.classList.contains('gt-no-tongue') &&
        (matchMedia('(prefers-reduced-motion: reduce)').matches ||
          Math.max.apply(null, getComputedStyle(panel).transitionDuration.split(',').map(parseFloat)) >= 0.18) &&
        wrap.style.getPropertyValue('--ms-dropdown-max-height') === '260px';
    })()", id, id, id)), info = id)
  }
  expect_equal(app$get_value(input = "appearance_single"), "a")
  expect_equal(app$get_value(input = "appearance_multi"), "a")

  # Apply the same update while the single-select panel is portaled and open.
  app$click(selector = "#appearance_single-trigger")
  app$wait_for_js("document.getElementById('appearance_single-dropdown').classList.contains('open')")
  app$set_inputs(appearance_compact = "click")
  app$wait_for_js("document.getElementById('appearance_single-dropdown').classList.contains('gt-no-tongue')")
  expect_true(app$get_js("(function() {
    var panel = document.getElementById('appearance_single-dropdown');
    var trigger = document.getElementById('appearance_single-trigger');
    return panel.parentElement === document.body &&
      panel.classList.contains('open') &&
      Math.abs(panel.getBoundingClientRect().width - trigger.getBoundingClientRect().width) < 1;
  })()"))
  app$set_inputs(appearance_reset = "click")
  app$wait_for_js("!document.getElementById('appearance_single-dropdown').classList.contains('gt-no-tongue')")
})
