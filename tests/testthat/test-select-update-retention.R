test_that("browser: select updates retain constructor settings across choice pages", {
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
    name = "browser-select-update-retention",
    height = 900,
    width = 1000
  )
  on.exit(app$stop(), add = TRUE)
  app$wait_for_idle()

  expect_setequal(app$get_value(input = "default_selected_multi"),
                  c("apple", "banana", "cherry"))
  app$set_inputs(extend_default_multi = "click")
  app$wait_for_idle()
  expect_setequal(app$get_value(input = "default_selected_multi"),
                  c("apple", "banana", "cherry"))
  expect_false(app$get_js("document.querySelector('#default_selected_multi-options [data-value=date]').classList.contains('checked')"))

  # The custom zero hue and disabled rows start with their requested values.
  expect_equal(app$get_js("document.querySelector('#custom_hue_update-options .gt-ms-option[data-value=apple]').style.getPropertyValue('--opt-hue')"), "0")
  for (id in c("disabled_update_single", "disabled_update_multi")) {
    expect_true(app$get_js(sprintf("document.querySelector('#%s-options [data-value=banana]').classList.contains('disabled')", id)))
  }

  app$set_inputs(hide_disabled_choices = "click")
  app$wait_for_idle()
  app$set_inputs(restore_disabled_choices = "click")
  app$wait_for_idle()

  for (id in c("disabled_update_single", "disabled_update_multi")) {
    expect_true(app$get_js(sprintf("(function() { var row = document.querySelector('#%s-options [data-value=banana]'); return row.classList.contains('disabled') && row.getAttribute('aria-disabled') === 'true'; })()", id)), info = id)
    expect_true(app$get_js(sprintf("!document.getElementById('%s-wrap').classList.contains('gt-no-tongue')", id)), info = id)
  }
  expect_equal(app$get_js("document.querySelector('#custom_hue_update-options .gt-ms-option[data-value=apple]').style.getPropertyValue('--opt-hue')"), "0")
  expect_equal(app$get_js("document.querySelector('#custom_hue_update-options .gt-ms-option[data-value=banana]').style.getPropertyValue('--opt-hue')"), "120")
  expect_equal(app$get_js("document.querySelector('#custom_hue_update-options .gt-ms-option[data-value=cherry]').style.getPropertyValue('--opt-hue')"), "300")
  expect_equal(app$get_value(input = "disabled_update_single"), "apple")
  expect_equal(app$get_value(input = "disabled_update_multi"), "apple")

  # An explicit disabled override still replaces the saved setting.
  app$set_inputs(enable_disabled_choices = "click")
  app$wait_for_idle()
  for (id in c("disabled_update_single", "disabled_update_multi")) {
    expect_false(app$get_js(sprintf("document.querySelector('#%s-options [data-value=banana]').classList.contains('disabled')", id)), info = id)
  }

  # Constructor settings also cover choices that were not in the initial
  # server-rendered page. The search helper need not repeat them.
  for (id in c("server_constructor_single", "server_constructor_multi")) {
    app$click(selector = paste0("#", id, "-trigger"))
    app$wait_for_js(sprintf("document.querySelector('#%s-dropdown.open') !== null", id))
    app$get_js(sprintf("(function() {
      var search = document.querySelector('#%s-dropdown input[type=text]');
      search.focus();
      search.value = 'banana';
      search.dispatchEvent(new Event('input', {bubbles: true}));
      return true;
    })()", id))
    app$wait_for_js(sprintf("document.querySelector('#%s-dropdown [data-value=banana]') !== null", id))
    expect_true(app$get_js(sprintf("(function() {
      var row = document.querySelector('#%s-dropdown [data-value=banana]');
      return row.classList.contains('disabled') && row.getAttribute('aria-disabled') === 'true';
    })()", id)), info = id)
    if (id == "server_constructor_multi") {
      expect_equal(app$get_js("document.querySelector('#server_constructor_multi-dropdown [data-value=banana]').style.getPropertyValue('--opt-hue')"), "120")
    }
    app$click(selector = paste0("#", id, "-trigger"))
  }
})
