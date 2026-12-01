(function () {
  'use strict';

  /* UTILITIES */

  /* Monotonic sequence for server searches, shared by every select
     controller. Each search takes the next value; the server echoes it and
     the response handler drops anything older than the latest issued
     response for that widget. One shared counter (rather than one per
     widget) also stays monotonic if a widget is replaced via renderUI,
     so a re-created widget's first response can never look stale next to
     a response in flight from its predecessor. The sequence also replaces
     the old Date.now() nonce: every send differs, so Shiny still
     retriggers on a repeated query. */
  var serverSearchSeq = 0;

  function px(n) { return Math.round(n) + 'px'; }
  function exactPx(n) { return (Math.round(n * 100) / 100) + 'px'; }

  function centerOf(el, container) {
    var r = el.getBoundingClientRect();
    var cr = container.getBoundingClientRect();
    /* Absolutely-positioned children are placed relative to the container's
       padding box, but getBoundingClientRect() measures its border box.
       Subtract clientLeft/clientTop so a border on fallback containers
       (.card-body, .box-body) doesn't shift the halo. */
    return {
      x: r.left + r.width / 2 - cr.left - container.clientLeft + container.scrollLeft,
      y: r.top + r.height / 2 - cr.top - container.clientTop + container.scrollTop,
      w: r.width,
      h: r.height
    };
  }

  function rectOf(el, container) {
    var r = el.getBoundingClientRect();
    var cr = container.getBoundingClientRect();
    var x1 = r.left - cr.left - container.clientLeft + container.scrollLeft;
    var y1 = r.top - cr.top - container.clientTop + container.scrollTop;
    var x2 = r.right - cr.left - container.clientLeft + container.scrollLeft;
    var y2 = r.bottom - cr.top - container.clientTop + container.scrollTop;
    return {
      x: x1,
      y: y1,
      w: Math.max(0, x2 - x1),
      h: Math.max(0, y2 - y1)
    };
  }

  function hasOwn(obj, key) {
    return Object.prototype.hasOwnProperty.call(obj, key);
  }

  function asValueArray(value) {
    if (Array.isArray(value)) return value;
    if (value === null || typeof value === 'undefined') return [];
    return [value];
  }

  function parseBoolAttr(el, name) {
    return String(el.getAttribute(name) || '').toLowerCase() === 'true';
  }

  function parseIntAttr(el, name, fallback) {
    var parsed = parseInt(el.getAttribute(name), 10);
    return isNaN(parsed) ? fallback : parsed;
  }

  function parseJsonArrayAttr(el, name) {
    var raw = el.getAttribute(name);
    if (!raw) return [];
    try {
      var parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed.map(String) : [];
    } catch (e) {
      return [];
    }
  }

  function asChoiceArray(choices) {
    if (Array.isArray(choices)) return choices;
    if (choices && typeof choices === 'object') return Object.values(choices);
    return [];
  }

  function escapeHtml(x) {
    return String(x)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function attrEquals(name, value) {
    var escaped = String(value)
      .replace(/\\/g, '\\\\')
      .replace(/"/g, '\\"')
      .replace(/\r?\n/g, '\\a ');
    return '[' + name + '="' + escaped + '"]';
  }

  function debounce(fn, ms) {
    var timer;
    return function () {
      var ctx = this, args = arguments;
      clearTimeout(timer);
      timer = setTimeout(function () { fn.apply(ctx, args); }, ms);
    };
  }

  function triggerShinyChange(el) {
    if (window.jQuery) {
      window.jQuery(el).trigger('change');
    }
  }

  function reducedMotion() {
    return !!(window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }

  var OVERFLOW_TOOLTIP_MAX_TEXT = 600;
  var OVERFLOW_TOOLTIP_HIDE_EVENT = 'glasstabs:hide-overflow-tooltips';

  function overflowTooltipText(text) {
    text = String(text || '');
    if (text.length <= OVERFLOW_TOOLTIP_MAX_TEXT) return text;
    return text.slice(0, OVERFLOW_TOOLTIP_MAX_TEXT).trimEnd() + '\u2026';
  }

  function hideAllOverflowTooltips() {
    document.dispatchEvent(new Event(OVERFLOW_TOOLTIP_HIDE_EVENT));
  }

  /* Ellipsized trigger labels reveal their complete text on desktop hover or
     keyboard focus. Touch users already get the full wrapped label by opening
     the dropdown, so a tap never has to manage a second overlay. */
  function createOverflowTooltip(trigger, labelEl, id, mode) {
    var enabled = mode === 'auto';
    var tooltip = null;
    var showTimer = null;
    var hideTimer = null;
    var fullText = '';

    function isTruncated() {
      return enabled && labelEl && labelEl.clientWidth > 0 &&
        labelEl.scrollWidth > labelEl.clientWidth + 1;
    }

    function ensureTooltip() {
      if (tooltip) return tooltip;
      tooltip = document.createElement('div');
      tooltip.id = id;
      tooltip.className = 'gt-overflow-tooltip';
      tooltip.setAttribute('role', 'tooltip');
      tooltip.setAttribute('aria-hidden', 'true');
      document.body.appendChild(tooltip);
      return tooltip;
    }

    function position() {
      if (!tooltip) return;
      var triggerRect = trigger.getBoundingClientRect();
      var tipRect = tooltip.getBoundingClientRect();
      var edge = 12;
      var gap = 8;
      var left = triggerRect.left + (triggerRect.width - tipRect.width) / 2;
      left = Math.max(edge, Math.min(left, window.innerWidth - tipRect.width - edge));
      var top = triggerRect.bottom + gap;
      var above = top + tipRect.height > window.innerHeight - edge &&
        triggerRect.top - tipRect.height - gap >= edge;
      if (above) top = triggerRect.top - tipRect.height - gap;
      top = Math.max(edge, Math.min(top, window.innerHeight - tipRect.height - edge));
      tooltip.classList.toggle('gt-tooltip-above', above);
      tooltip.style.left = Math.round(left) + 'px';
      tooltip.style.top = Math.round(top) + 'px';
    }

    function hide() {
      if (showTimer !== null) {
        clearTimeout(showTimer);
        showTimer = null;
      }
      if (hideTimer !== null) {
        clearTimeout(hideTimer);
        hideTimer = null;
      }
      if (!tooltip) return;
      tooltip.classList.remove('visible');
      tooltip.setAttribute('aria-hidden', 'true');
      trigger.removeAttribute('aria-describedby');
    }

    function show() {
      showTimer = null;
      if (!fullText || trigger.classList.contains('open') || !isTruncated()) return;
      var node = ensureTooltip();
      node.textContent = overflowTooltipText(fullText);
      node.setAttribute('data-full-length', String(fullText.length));
      node.setAttribute('aria-hidden', 'false');
      node.classList.add('visible');
      trigger.setAttribute('aria-describedby', id);
      position();
    }

    function schedule(delay) {
      hide();
      if (!isTruncated()) return;
      showTimer = setTimeout(show, delay);
    }

    function scheduleHide() {
      if (showTimer !== null) {
        clearTimeout(showTimer);
        showTimer = null;
      }
      if (hideTimer !== null) clearTimeout(hideTimer);
      hideTimer = setTimeout(hide, 120);
    }

    function hasFineHover() {
      return !window.matchMedia ||
        window.matchMedia('(hover: hover) and (pointer: fine)').matches;
    }

    function focusVisible() {
      if (!trigger.matches) return true;
      try { return trigger.matches(':focus-visible'); }
      catch (e) { return true; }
    }

    function onMouseEnter() {
      if (hasFineHover()) schedule(420);
    }
    function onFocus() {
      if (focusVisible()) schedule(160);
    }
    function onViewportChange() { hide(); }

    trigger.addEventListener('mouseenter', onMouseEnter);
    trigger.addEventListener('mouseleave', scheduleHide);
    trigger.addEventListener('focus', onFocus);
    trigger.addEventListener('blur', hide);
    trigger.addEventListener('click', hide);
    document.addEventListener(OVERFLOW_TOOLTIP_HIDE_EVENT, hide);
    window.addEventListener('scroll', onViewportChange, true);
    window.addEventListener('resize', onViewportChange);

    return {
      refresh: function (text) {
        fullText = String(text || '').trim();
        if (fullText) trigger.setAttribute('aria-label', fullText);
        else trigger.removeAttribute('aria-label');
        if (tooltip && tooltip.classList.contains('visible')) {
          if (!isTruncated()) hide();
          else {
            tooltip.textContent = overflowTooltipText(fullText);
            tooltip.setAttribute('data-full-length', String(fullText.length));
            position();
          }
        }
      },
      hide: hide,
      destroy: function () {
        hide();
        trigger.removeEventListener('mouseenter', onMouseEnter);
        trigger.removeEventListener('mouseleave', scheduleHide);
        trigger.removeEventListener('focus', onFocus);
        trigger.removeEventListener('blur', hide);
        trigger.removeEventListener('click', hide);
        document.removeEventListener(OVERFLOW_TOOLTIP_HIDE_EVENT, hide);
        window.removeEventListener('scroll', onViewportChange, true);
        window.removeEventListener('resize', onViewportChange);
        if (tooltip && tooltip.parentNode) tooltip.parentNode.removeChild(tooltip);
        tooltip = null;
      }
    };
  }

  /* Reveal only the truncated option currently under the pointer or keyboard
     active descendant. One controller owns one tooltip for the panel. */
  function createOptionOverflowTooltip(dropdown, id, mode) {
    var enabled = mode === 'auto';
    var tooltip = null;
    var activeOption = null;
    var activeLabel = null;
    var showTimer = null;
    var hideTimer = null;

    function isTruncated(label) {
      return enabled && label && label.clientWidth > 0 &&
        (label.scrollWidth > label.clientWidth + 1 ||
          label.scrollHeight > label.clientHeight + 1);
    }

    function ensureTooltip() {
      if (tooltip) return tooltip;
      tooltip = document.createElement('div');
      tooltip.id = id;
      tooltip.className = 'gt-overflow-tooltip gt-option-overflow-tooltip';
      tooltip.setAttribute('role', 'tooltip');
      tooltip.setAttribute('aria-hidden', 'true');
      document.body.appendChild(tooltip);
      return tooltip;
    }

    function position() {
      if (!tooltip || !activeOption) return;
      var optionRect = activeOption.getBoundingClientRect();
      var tipRect = tooltip.getBoundingClientRect();
      var edge = 12;
      var gap = 6;
      var left = optionRect.left + (optionRect.width - tipRect.width) / 2;
      left = Math.max(edge, Math.min(left, window.innerWidth - tipRect.width - edge));
      var top = optionRect.bottom + gap;
      var above = top + tipRect.height > window.innerHeight - edge &&
        optionRect.top - tipRect.height - gap >= edge;
      if (above) top = optionRect.top - tipRect.height - gap;
      top = Math.max(edge, Math.min(top, window.innerHeight - tipRect.height - edge));
      tooltip.classList.toggle('gt-tooltip-above', above);
      tooltip.style.left = Math.round(left) + 'px';
      tooltip.style.top = Math.round(top) + 'px';
    }

    function hide() {
      if (showTimer !== null) {
        clearTimeout(showTimer);
        showTimer = null;
      }
      if (hideTimer !== null) {
        clearTimeout(hideTimer);
        hideTimer = null;
      }
      if (activeOption) activeOption.removeAttribute('aria-describedby');
      if (tooltip) {
        tooltip.classList.remove('visible');
        tooltip.setAttribute('aria-hidden', 'true');
      }
      activeOption = null;
      activeLabel = null;
    }

    function show() {
      showTimer = null;
      if (!activeOption || !activeLabel ||
          !dropdown.classList.contains('open') || !isTruncated(activeLabel)) return;
      var text = activeLabel.textContent.trim();
      if (!text) return;
      var node = ensureTooltip();
      node.textContent = overflowTooltipText(text);
      node.setAttribute('data-full-length', String(text.length));
      node.setAttribute('aria-hidden', 'false');
      node.classList.add('visible');
      activeOption.setAttribute('aria-describedby', id);
      position();
    }

    function enter(option) {
      hide();
      if (!enabled || !option) return;
      var label = option.querySelector('span:last-child');
      if (!isTruncated(label)) return;
      activeOption = option;
      activeLabel = label;
      showTimer = setTimeout(show, 180);
    }

    function leave(option) {
      if (option !== activeOption) return;
      if (showTimer !== null) {
        clearTimeout(showTimer);
        showTimer = null;
      }
      hideTimer = setTimeout(hide, 100);
    }

    function onViewportChange() { hide(); }
    document.addEventListener(OVERFLOW_TOOLTIP_HIDE_EVENT, hide);
    window.addEventListener('scroll', onViewportChange, true);
    window.addEventListener('resize', onViewportChange);

    return {
      enter: enter,
      leave: leave,
      hide: hide,
      destroy: function () {
        hide();
        document.removeEventListener(OVERFLOW_TOOLTIP_HIDE_EVENT, hide);
        window.removeEventListener('scroll', onViewportChange, true);
        window.removeEventListener('resize', onViewportChange);
        if (tooltip && tooltip.parentNode) tooltip.parentNode.removeChild(tooltip);
        tooltip = null;
      }
    };
  }

  /* Keep inactive panels out of both keyboard focus and the accessibility
     tree. `inert` is the behavioral guard; ARIA remains useful to older
     assistive technology and makes the panel state explicit. */
  function setPaneActive(pane, isActive) {
    if (!pane) return;
    if (!isActive) {
      pane.querySelectorAll('.gt-gs-wrap.gt-layer-active, .gt-ms-wrap.gt-layer-active')
        .forEach(function (wrap) {
          closeDropdownWrap(wrap);
          var dropdown = wrap._gtDropdown;
          if (dropdown) teleportClose(wrap, dropdown);
        });
    }
    pane.classList.toggle('active', isActive);
    pane.setAttribute('aria-hidden', isActive ? 'false' : 'true');
    pane.setAttribute('tabindex', isActive ? '0' : '-1');
    if (isActive) pane.removeAttribute('inert');
    else pane.setAttribute('inert', '');
  }

  /** Hide group headers whose options are all hidden (e.g. by search).
      Walks the options container once; a header is shown only when at least
      one option between it and the next header is visible. */
  function syncOptgroupHeaders(container) {
    if (!container) return;
    var kids = container.children;
    var header = null;
    var anyVisible = false;
    for (var i = 0; i < kids.length; i++) {
      var el = kids[i];
      var isHeader = el.classList.contains('gt-gs-optgroup') ||
                     el.classList.contains('gt-ms-optgroup');
      var isOption = el.classList.contains('gt-gs-option') ||
                     el.classList.contains('gt-ms-option');
      if (isHeader) {
        if (header) header.classList.toggle('hidden', !anyVisible);
        header = el;
        anyVisible = false;
      } else if (isOption) {
        if (!el.classList.contains('hidden')) anyVisible = true;
      }
    }
    if (header) header.classList.toggle('hidden', !anyVisible);
  }

  function createOptionNavigator(dropdown, selector, owner, idPrefix) {
    var active = null;

    function options() {
      return Array.from(dropdown.querySelectorAll(selector)).filter(function (el) {
        return !el.classList.contains('hidden') && !el.classList.contains('disabled');
      });
    }

    function prepare() {
      Array.from(dropdown.querySelectorAll(selector)).forEach(function (el, index) {
        if (!el.id) el.id = idPrefix + '-' + (index + 1);
      });
      if (active && !options().includes(active)) setActive(null);
    }

    function setActive(el) {
      if (active) active.classList.remove('gt-option-active');
      active = el || null;
      var focusOwner = owner();
      if (active) {
        active.classList.add('gt-option-active');
        if (focusOwner) focusOwner.setAttribute('aria-activedescendant', active.id);
        /* scrollIntoView() also scrolls the document for body-portaled panels.
           Keep the anchor in place and move only the option list. */
        var list = active.closest('.gt-gs-options-scroll, .gt-ms-options-scroll');
        if (list) {
          var itemRect = active.getBoundingClientRect();
          var listRect = list.getBoundingClientRect();
          if (itemRect.top < listRect.top) list.scrollTop -= listRect.top - itemRect.top;
          else if (itemRect.bottom > listRect.bottom) list.scrollTop += itemRect.bottom - listRect.bottom;
        }
      } else if (focusOwner) {
        focusOwner.removeAttribute('aria-activedescendant');
      }
    }

    function move(where) {
      prepare();
      var available = options();
      if (!available.length) {
        setActive(null);
        return null;
      }
      var index = available.indexOf(active);
      if (index < 0) {
        index = available.findIndex(function (el) {
          return el.classList.contains('selected') || el.classList.contains('checked');
        });
      }
      if (where === 'current') index = index < 0 ? 0 : index;
      else if (where === 'first') index = 0;
      else if (where === 'last') index = available.length - 1;
      else if (where > 0) index = index < 0 ? 0 : (index + 1) % available.length;
      else index = index < 0 ? available.length - 1
        : (index - 1 + available.length) % available.length;
      setActive(available[index]);
      return active;
    }

    prepare();
    return {
      current: function () { return active; },
      move: move,
      prepare: prepare,
      clear: function () { setActive(null); },
      set: setActive,
      /* Visible options (hidden/disabled skipped), for chrome-boundary
         checks in the controllers. Identity comparison only; move()
         remains the place that prepares ids. */
      options: options
    };
  }

  /** Build a group-header node for the rebuilt-from-payload path. */
  function buildOptgroupNode(label, cssClass) {
    var h = document.createElement('div');
    h.className = cssClass;
    h.setAttribute('data-group', label);
    h.setAttribute('role', 'presentation');
    h.textContent = label;
    return h;
  }

  /** Lazy-init helper used by Shiny input bindings */
  function ensureInit(el) {
    if (el._gt) return el._gt;
    if (el.classList.contains('gt-gs-wrap')) initGlassSelect(el);
    else if (el.classList.contains('gt-ms-wrap')) initMultiSelect(el);
    return el._gt || null;
  }

  function setDropdownOpenState(wrap, inputId, open) {
    var value = !!open;
    if (wrap._gtOpen === value) return;
    wrap._gtOpen = value;
    if (window.Shiny && window.Shiny.setInputValue && inputId) {
      Shiny.setInputValue(inputId + '_open', value, { priority: 'event' });
    }
  }

  var MS_VARS = [
    '--ms-bg','--ms-border','--ms-text','--ms-accent','--ms-focus-ring','--ms-label',
    '--ms-dropdown-max-height','--gt-glass-strength','--gt-trigger-bg','--gt-panel-bg',
    '--ms-ac-12','--ms-ac-16','--ms-ac-18','--ms-ac-22','--ms-ac-28',
    '--ms-ac-32','--ms-ac-40','--ms-ac-55','--ms-ac-60','--ms-ac-75',
    '--ms-tx-03','--ms-tx-04','--ms-tx-05','--ms-tx-06','--ms-tx-08',
    '--ms-tx-35','--ms-tx-45','--ms-tx-50','--ms-tx-80','--ms-ac-tx-75'
  ];

  var TELEPORT_CLASSES = [
    'style-checkbox','style-check-only','style-filled','fill-single','gt-search-ring',
    'theme-light','shape-square','gt-no-tongue','gt-refined-glass','gt-custom-panel',
    'gt-size-sm','gt-size-lg','gt-no-glass'
  ];

  function refreshPortalTheme(wrap, dropdown) {
    /* Read from the wrapper, including inherited field theme variables and
       local density, glass and surface settings. */
    var cs = getComputedStyle(wrap);
    var isLight = wrap.classList.contains('theme-light');
    var fallbacks = isLight
      ? { '--ms-bg': 'rgba(255,255,255,0.98)', '--ms-border': 'rgba(0,0,0,0.12)',
          '--ms-text': '#111111', '--ms-accent': '#2563eb',
          '--ms-focus-ring': '#1d4ed8', '--ms-label': '#111111',
          '--ms-dropdown-max-height': '260px' }
      : { '--ms-bg': 'rgba(9,20,42,0.97)', '--ms-border': 'rgba(255,255,255,0.10)',
          '--ms-text': '#cfe6ff', '--ms-accent': '#7ec3f7',
          '--ms-focus-ring': '#7ec3f7', '--ms-label': '#cfe6ff',
          '--ms-dropdown-max-height': '260px' };
    MS_VARS.forEach(function (v) {
      var val = cs.getPropertyValue(v).trim();
      if (val) dropdown.style.setProperty(v, val);
      else if (hasOwn(fallbacks, v)) dropdown.style.setProperty(v, fallbacks[v]);
      else dropdown.style.removeProperty(v);
    });
    TELEPORT_CLASSES.forEach(function (cls) {
      dropdown.classList.toggle(cls, wrap.classList.contains(cls));
    });
  }

  /** Escape local clipping while staying inside Bootstrap focus boundaries. */
  function teleportOpen(wrap, dropdown) {
    refreshPortalTheme(wrap, dropdown);
    var host = wrap.closest('.modal.show, .modal.in, .offcanvas.show') || document.body;
    if (dropdown.parentNode === host) return;
    host.appendChild(dropdown);
    if (dropdown._gtPortalHostObserver) dropdown._gtPortalHostObserver.disconnect();
    dropdown._gtPortalHostObserver = null;
    if (host !== document.body && window.MutationObserver) {
      dropdown._gtPortalHostObserver = new MutationObserver(function () {
        if (host.classList.contains('show') || host.classList.contains('showing') ||
            host.classList.contains('in')) return;
        closeDropdownWrap(wrap);
        teleportClose(wrap, dropdown);
      });
      dropdown._gtPortalHostObserver.observe(host, {
        attributes: true, attributeFilter: ['class']
      });
    }
    /* Use absolute positioning so AdminLTE's overflow-x:hidden on body/html
       doesn't clip the dropdown (position:fixed breaks in those scroll contexts) */
    dropdown.style.position = 'absolute';
  }

  function positionTeleportedDropdown(trigger, wrap, dropdown) {
    var rect = trigger.getBoundingClientRect();
    var scrollX = window.pageXOffset || 0;
    var scrollY = window.pageYOffset || 0;
    var portalHost = dropdown.parentNode;
    var hostRect = portalHost === document.body ? null : portalHost.getBoundingClientRect();
    var portalX = hostRect ? portalHost.scrollLeft - hostRect.left - portalHost.clientLeft : scrollX;
    var portalY = hostRect ? portalHost.scrollTop - hostRect.top - portalHost.clientTop : scrollY;
    var vv = window.visualViewport;
    var viewLeft = vv ? vv.offsetLeft : 0, viewTop = vv ? vv.offsetTop : 0;
    var vw = vv ? vv.width : window.innerWidth;
    var vh = vv ? vv.height : window.innerHeight;
    var edge = 8;
    /* Tongue mode overlaps the borders into one continuous surface. Detached
       mode keeps a small native-like gap and skips the unfurl animation. */
    var tongue = !wrap.classList.contains('gt-no-tongue');
    var overlap = tongue ? 1 : -6;
    var maxWidth = Math.max(0, vw - edge * 2);
    var triggerWidth = Math.ceil(rect.width || 160);

    /* The trigger and its panel form one tongue-shaped control, so their
       rendered widths must match. Long labels wrap inside this shared width;
       only a viewport narrower than the trigger may clamp the panel further. */
    var dropdownWidth = Math.min(triggerWidth, maxWidth);
    var preferredMaxWidth = dropdownWidth;
    dropdown.style.maxWidth = dropdownWidth + 'px';
    dropdown.style.width = dropdownWidth + 'px';
    dropdown.style.minWidth = dropdownWidth + 'px';
    dropdown.classList.toggle('gt-compact-controls', dropdownWidth <= 240);

    var optionsBox = dropdown.querySelector('.gt-gs-options-scroll, .gt-ms-options-scroll');
    dropdown.classList.remove('gt-viewport-tight');
    dropdown.style.removeProperty('max-height');
    dropdown.style.removeProperty('--gt-available-options-height');
    var fullHeight = dropdown.offsetHeight || 0;
    var optionsHeight = optionsBox ? optionsBox.offsetHeight : 0;
    var chromeHeight = fullHeight - optionsHeight;
    var below = Math.max(0, viewTop + vh - rect.bottom - edge + overlap);
    var above = Math.max(0, rect.top - viewTop - edge + overlap);
    var flipped = fullHeight > below && above > below;
    var available = flipped ? above : below;
    if (optionsBox) {
      dropdown.style.setProperty('--gt-available-options-height',
        Math.max(0, Math.floor(available - chromeHeight)) + 'px');
    }
    if (available - chromeHeight < 32 && fullHeight > available) {
      dropdown.classList.add('gt-viewport-tight');
      dropdown.style.maxHeight = Math.max(0, vh - edge * 2) + 'px';
    }
    var ddHeight = dropdown.offsetHeight || 0;
    var ddWidth = Math.min(dropdown.offsetWidth || dropdownWidth, preferredMaxWidth);
    var top = flipped ? rect.top + portalY - ddHeight + overlap :
      rect.bottom + portalY - overlap;
    /* Signal the tongue direction so CSS squares the adjoining corners and
       anchors the unfurl animation at the attached edge. This runs before
       `.open` is added, so the opening transition uses the right origin. */
    dropdown.classList.toggle('gt-flip-above', flipped);
    wrap.classList.toggle('gt-flip-above', flipped);

    var docEl = document.documentElement;
    var dirEl = wrap.closest ? wrap.closest('[dir]') : null;
    var isRtl = (dirEl || docEl).getAttribute('dir') === 'rtl';
    /* Follow the document's reading direction: grow toward the trailing edge,
       then clamp only when the viewport does not have enough room. */
    var left = isRtl ? rect.right - ddWidth : rect.left;
    left = Math.max(viewLeft + edge, Math.min(left, viewLeft + vw - ddWidth - edge));
    top = Math.max(viewTop + portalY + edge, Math.min(top, viewTop + vh + portalY - ddHeight - edge));

    dropdown.style.top = top + 'px';
    dropdown.style.left = (left + portalX) + 'px';
    dropdown.style.right = 'auto';
    updateScrollCue(dropdown);
  }

  function detachScrollCue(dropdown, optionsBox) {
    if (dropdown._gtScrollCueObserver) {
      dropdown._gtScrollCueObserver.disconnect();
      dropdown._gtScrollCueObserver = null;
    }
    if (dropdown._gtScrollCueHandler && optionsBox) {
      optionsBox.removeEventListener('scroll', dropdown._gtScrollCueHandler);
      dropdown._gtScrollCueHandler = null;
    }
    dropdown.querySelectorAll(':scope > .gt-scroll-cue').forEach(function (cue) {
      cue.remove();
    });
  }

  function attachScrollCue(dropdown, optionsBox) {
    if (!optionsBox) return;
    detachScrollCue(dropdown, optionsBox);
    var cue = document.createElement('div');
    cue.className = 'gt-scroll-cue hidden';
    cue.setAttribute('aria-hidden', 'true');
    cue.textContent = 'Scroll for more';
    dropdown.appendChild(cue);
    dropdown._gtScrollCueHandler = function () { updateScrollCue(dropdown); };
    optionsBox.addEventListener('scroll', dropdown._gtScrollCueHandler, { passive: true });
    var observer = new MutationObserver(function (mutations) {
      var layoutChanged = mutations.some(function (m) {
        if (m.type === 'childList') return true;
        var wasHidden = /(?:^|\s)hidden(?:\s|$)/.test(m.oldValue || '');
        return wasHidden !== m.target.classList.contains('hidden');
      });
      if (!layoutChanged) return;
      if (dropdown.classList.contains('open')) {
        requestAnimationFrame(function () {
          var wrap = dropdown._gtOwner;
          if (wrap && wrap._gtScrollHandler) wrap._gtScrollHandler();
        });
      }
    });
    observer.observe(optionsBox, { childList: true, subtree: true, attributes: true,
      attributeFilter: ['class'], attributeOldValue: true });
    dropdown._gtScrollCueObserver = observer;
  }

  function updateScrollCue(dropdown) {
    var cue = dropdown.querySelector('.gt-scroll-cue');
    var optionsBox = dropdown.querySelector('.gt-gs-options-scroll, .gt-ms-options-scroll');
    if (!cue || !optionsBox) return;
    var more = optionsBox.scrollHeight > optionsBox.clientHeight + 2 &&
      optionsBox.scrollTop + optionsBox.clientHeight < optionsBox.scrollHeight - 2;
    cue.classList.toggle('hidden', !more);
    var footer = dropdown.querySelector('.gt-ms-footer');
    cue.style.bottom = ((footer ? footer.offsetHeight : 0) + 3) + 'px';
  }

  /** Move a teleported dropdown back to its wrap */
  function teleportClose(wrap, dropdown) {
    /* A direct move cancels any pending delayed move (e.g. destroy runs
       close() and then moves immediately; it must not leave a timer or
       listener behind). */
    cancelPendingTeleportClose(dropdown);
    if (dropdown._gtPortalHostObserver) {
      dropdown._gtPortalHostObserver.disconnect();
      dropdown._gtPortalHostObserver = null;
    }
    if (dropdown.parentNode === wrap) return;
    MS_VARS.forEach(function (v) { dropdown.style.removeProperty(v); });
    dropdown.classList.remove('gt-viewport-tight');
    dropdown.style.removeProperty('max-height');
    dropdown.style.removeProperty('position');
    dropdown.style.removeProperty('top');
    dropdown.style.removeProperty('right');
    dropdown.style.removeProperty('left');
    dropdown.style.removeProperty('width');
    dropdown.style.removeProperty('max-width');
    dropdown.style.removeProperty('min-width');
    dropdown.classList.remove('gt-compact-controls');
    TELEPORT_CLASSES.forEach(function (cls) { dropdown.classList.remove(cls); });
    wrap.appendChild(dropdown);
  }

  /* Keep a closing panel teleported until its retract transition finishes.
     Moving it back to the wrap in the same turn as removing `.open` collapses
     it instantly: the browser treats the re-inserted node as new, so the
     transform transition never runs and the advertised retract/fade is
     invisible. The panel therefore stays under <body>, positioned, while it
     retracts, and only returns to the wrap on the transform transitionend
     (with a timeout fallback if that event never fires). Close runs on the
     base rule (transform 180ms), so the fallback sits comfortably above it. */
  var CLOSE_TELEPORT_FALLBACK_MS = 250;

  function cancelPendingTeleportClose(dropdown) {
    if (dropdown._gtCloseTimer) {
      clearTimeout(dropdown._gtCloseTimer);
      dropdown._gtCloseTimer = null;
    }
    if (dropdown._gtCloseHandler) {
      dropdown.removeEventListener('transitionend', dropdown._gtCloseHandler);
      dropdown._gtCloseHandler = null;
    }
  }

  function scheduleTeleportClose(wrap, dropdown) {
    if (dropdown.parentNode === wrap) {
      teleportClose(wrap, dropdown);
      return;
    }
    cancelPendingTeleportClose(dropdown);
    var done = false;
    function finish() {
      if (done) return;
      done = true;
      cancelPendingTeleportClose(dropdown);
      teleportClose(wrap, dropdown);
    }
    /* Only the panel's own transform end counts: opacity finishes first
       (120ms) and must not cut the 180ms retract short, and transitionend
       bubbles, so a descendant's transform end must not teleport early. */
    dropdown._gtCloseHandler = function (e) {
      if (e.target === dropdown && e.propertyName === 'transform') finish();
    };
    dropdown.addEventListener('transitionend', dropdown._gtCloseHandler);
    dropdown._gtCloseTimer = setTimeout(finish, CLOSE_TELEPORT_FALLBACK_MS);
  }

  function closeDropdownWrap(w) {
    if (!w) return;
    if (w._gt && typeof w._gt.close === 'function') {
      w._gt.close();
      return;
    }

    w.classList.remove('gt-layer-active');
    var dd = w._gtDropdown || w.querySelector('.gt-gs-dropdown, .gt-ms-dropdown');
    if (dd) {
      dd.classList.remove('open');
      teleportClose(w, dd);
    }
    var trig = w.querySelector('.gt-gs-trigger, .gt-ms-trigger');
    if (trig) {
      trig.classList.remove('open');
      trig.setAttribute('aria-expanded', 'false');
    }
    setDropdownOpenState(w, w.getAttribute('data-input-id'), false);
  }

  /** Close every open glasstabs dropdown except the one being opened */
  function closeAllDropdowns(except) {
    document.querySelectorAll('.gt-gs-wrap.gt-layer-active, .gt-ms-wrap.gt-layer-active').forEach(function (w) {
      if (w === except) return;
      closeDropdownWrap(w);
    });
  }

  function closeForHostLayer() {
    hideAllOverflowTooltips();
    closeAllDropdowns();
    document.querySelectorAll('.gt-gs-wrap, .gt-ms-wrap').forEach(function (wrap) {
      var dd = wrap._gtDropdown;
      if (dd && dd.parentNode !== wrap) teleportClose(wrap, dd);
    });
  }

  /* Persist only tab identifiers, not input values or pane HTML. */
  function tabOrderStorage(container, ns) {
    var mode = container.getAttribute('data-gt-persist-order');
    if (mode !== 'session' && mode !== 'local') return null;
    try {
      return { store: mode === 'local' ? window.localStorage : window.sessionStorage,
        key: 'glasstabs:order:v1:' + JSON.stringify([location.pathname,
          container.getAttribute('data-gt-order-key') || ns]) };
    } catch (error) { return null; }
  }

  function restoreTabOrder(navbar, storage) {
    if (navbar._gtOrderRestored || !storage) return;
    navbar._gtOrderRestored = true;
    try {
      var saved = JSON.parse(storage.store.getItem(storage.key));
      if (!Array.isArray(saved)) return;
      var links = Array.from(navbar.querySelectorAll(':scope > .gt-tab-link'));
      var byValue = new Map(links.map(function (link) { return [link.getAttribute('data-value'), link]; }));
      var ordered = [];
      saved.forEach(function (value) {
        if (!byValue.has(value)) return;
        ordered.push(byValue.get(value)); byValue.delete(value);
      });
      links.forEach(function (link) { if (byValue.has(link.getAttribute('data-value'))) ordered.push(link); });
      if (ordered.some(function (link, i) { return link !== links[i]; })) {
        ordered.forEach(function (link) { navbar.appendChild(link); });
      }
    } catch (error) { /* Storage unavailable or invalid; use server order. */ }
  }

  function saveTabOrder(storage, values) {
    if (!storage) return;
    try {
      var json = JSON.stringify(values);
      if (storage.store.getItem(storage.key) !== json) storage.store.setItem(storage.key, json);
    } catch (error) { /* Storage is optional. */ }
  }

  function tabCanClose(link) {
    return !!link && link.getAttribute('data-gt-closable') === 'true' &&
      !link.classList.contains('gt-tab-hidden') && !link.classList.contains('gt-tab-disabled');
  }

  function requestTabClose(navbar, link) {
    if (!tabCanClose(link) || link.parentElement !== navbar || !window.Shiny || !Shiny.setInputValue) return false;
    Shiny.setInputValue(navbar.getAttribute('data-ns') + '-close_request',
      link.getAttribute('data-value'), {priority:'event'});
    return true;
  }

  /* The real button is outside the ARIA tablist. Inline x is a pointer
     shortcut; Delete on the focused tab is the keyboard equivalent. */
  function syncCloseAction(navbar, container) {
    var topbar = container.querySelector(':scope > .gt-topbar');
    if (!topbar) return;
    var button = topbar.querySelector(':scope > .gt-tab-close-active');
    var active = navbar.querySelector(':scope > .gt-tab-link.active');
    var available = tabCanClose(active);
    if (!button && available) {
      button = document.createElement('button');
      button.type = 'button'; button.className = 'gt-tab-close-active';
      button.textContent = 'Close tab';
      button.addEventListener('click', function () {
        requestTabClose(navbar, navbar.querySelector(':scope > .gt-tab-link.active'));
      });
      topbar.appendChild(button);
    }
    if (button) {
      button.hidden = !available;
      var label = available && active.querySelector('.gt-tab-label');
      button.setAttribute('aria-label', label ? 'Close tab: ' + label.textContent.trim() : 'Close tab');
    }
    container.classList.toggle('gt-has-close', available);
  }

  function setupTabReorder(navbar, container, onChange, onMove) {
    var dragged = null;
    var original = null;
    var animations = new Map();
    var suppressClick = false;
    var clickTimer = null;
    function all() { return Array.from(navbar.querySelectorAll(':scope > .gt-tab-link')); }
    function movable(link) {
      return link && link.parentNode === navbar &&
        !link.classList.contains('gt-tab-hidden') && !link.classList.contains('gt-tab-disabled');
    }
    function enabled() { return !container.classList.contains('gt-overflow-menu'); }
    function refresh() {
      all().forEach(function (link) {
        var canMove = enabled() && movable(link);
        link.draggable = canMove;
        var keys = canMove ? 'Alt+Shift+ArrowLeft Alt+Shift+ArrowRight Alt+Shift+ArrowUp Alt+Shift+ArrowDown' : '';
        if (tabCanClose(link)) keys += (keys ? ' ' : '') + 'Delete';
        if (keys) link.setAttribute('aria-keyshortcuts', keys);
        else link.removeAttribute('aria-keyshortcuts');
        var handle = link.querySelector(':scope > .gt-touch-handle');
        if (canMove && touchEnabled() && !handle) {
          handle = document.createElement('span'); handle.className = 'gt-touch-handle';
          handle.setAttribute('aria-hidden','true'); handle.title = 'Drag to reorder';
          handle.textContent = '\u283f'; link.insertBefore(handle, link.firstChild);
        } else if (handle && (!canMove || !touchEnabled())) handle.remove();
      });
    }
    function cancelAnimations() {
      animations.forEach(function (a) { a.cancel(); });
      animations.clear();
    }
    function move(link, reference) {
      if (link === reference || link.nextElementSibling === reference ||
          (!reference && !link.nextElementSibling)) return false;
      var before = new Map();
      all().forEach(function (l) { before.set(l, l.getBoundingClientRect()); });
      cancelAnimations();
      navbar.insertBefore(link, reference);
      if (!reducedMotion()) all().forEach(function (l) {
        if (l === link || !l.animate || !before.has(l)) return;
        var r = l.getBoundingClientRect(), old = before.get(l);
        var dx = old.left - r.left, dy = old.top - r.top;
        if (Math.abs(dx) + Math.abs(dy) < 1) return;
        var animation = l.animate([{transform:'translate(' + dx + 'px,' + dy + 'px)'},
          {transform:'none'}], {duration:140,easing:'ease-out'});
        animations.set(l, animation);
        animation.onfinish = function () {
          if (animations.get(l) === animation) animations.delete(l);
          onMove();
        };
      });
      onMove();
      return true;
    }
    function finish(commit, silent) {
      if (!dragged) return;
      dragged.classList.remove('gt-dragging');
      if (!commit && original) original.slice().reverse().forEach(function (l) {
        if (l.parentNode === navbar) navbar.insertBefore(l, navbar.firstChild);
      });
      dragged = null;
      original = null;
      cancelAnimations();
      if (!silent) onChange();
      suppressClick = true;
      clearTimeout(clickTimer);
      clickTimer = setTimeout(function () { suppressClick = false; }, 0);
    }
    function start(e) {
      var link = e.target.closest && e.target.closest('.gt-tab-link');
      if (touch || (e.target.closest && e.target.closest('.gt-tab-close')) || !enabled() || !movable(link)) { e.preventDefault(); return; }
      dragged = link;
      original = all();
      dragged.classList.add('gt-dragging');
      if (e.dataTransfer) {
        e.dataTransfer.effectAllowed = 'move';
        e.dataTransfer.setData('text/plain', link.getAttribute('data-value'));
      }
    }
    function over(e) {
      if (!dragged) return;
      e.preventDefault();
      if (e.dataTransfer) e.dataTransfer.dropEffect = 'move';
      var target = e.target.closest && e.target.closest('.gt-tab-link');
      if (!target || target.parentNode !== navbar || target === dragged ||
          target.classList.contains('gt-tab-hidden')) return;
      var r = target.getBoundingClientRect();
      var vertical = container.classList.contains('gt-vertical') &&
        getComputedStyle(navbar).flexDirection === 'column';
      var rtl = getComputedStyle(navbar).direction === 'rtl';
      var after = vertical ? e.clientY > r.top + r.height / 2 :
        (rtl ? e.clientX < r.left + r.width / 2 : e.clientX > r.left + r.width / 2);
      move(dragged, after ? target.nextElementSibling : target);
    }
    function drop(e) { if (dragged) { e.preventDefault(); finish(true, false); } }
    function end() { finish(false, false); }
    function key(e, focused) {
      if (!enabled() || !e.altKey || !e.shiftKey || !/^Arrow(Left|Right|Up|Down)$/.test(e.key) || !movable(focused)) return false;
      var vertical = container.classList.contains('gt-vertical') && getComputedStyle(navbar).flexDirection === 'column';
      if (vertical ? !/Up|Down/.test(e.key) : !/Left|Right/.test(e.key)) return false;
      e.preventDefault();
      var visible = all().filter(function (l) { return !l.classList.contains('gt-tab-hidden'); });
      var index = visible.indexOf(focused);
      var forward = /Right|Down/.test(e.key);
      if (!vertical && getComputedStyle(navbar).direction === 'rtl') forward = !forward;
      var other = visible[index + (forward ? 1 : -1)];
      if (other && move(focused, forward ? other.nextElementSibling : other)) {
        onChange();
        focused.focus();
      }
      return true;
    }
    /* The handle reserves only its own touch target. Elsewhere, normal touch
       scrolling and pane swipe are unchanged. One controller owns all moves. */
    var touch = null;
    var touchFrame = null;
    var touchSnap = null;
    var touchViewport = navbar.closest('.gt-tab-viewport');
    function touchEnabled() { return container.getAttribute('data-gt-touch-reorder') === 'true'; }
    function touchDown(e) {
      if (!touchEnabled() || !enabled() || e.pointerType === 'mouse' || !e.isPrimary || touch || dragged) return;
      var handle = e.target.closest && e.target.closest('.gt-touch-handle');
      var link = handle && handle.closest('.gt-tab-link');
      if (!movable(link)) return;
      touch = {id:e.pointerId, link:link, x:e.clientX, y:e.clientY, startX:e.clientX, startY:e.clientY};
      try { navbar.setPointerCapture(e.pointerId); } catch (error) { touch = null; }
      e.preventDefault();
    }
    function touchHit() {
      if (!touch || !dragged || !touchViewport) return;
      var hit = document.elementFromPoint(touch.x, touch.y);
      if (!hit || !navbar.contains(hit)) return;
      over({target:hit,clientX:touch.x,clientY:touch.y,preventDefault:function(){}});
    }
    function edgeScroll() {
      touchFrame = null;
      if (!touch || !dragged || !touchViewport) return;
      var r = touchViewport.getBoundingClientRect();
      var vertical = getComputedStyle(navbar).flexDirection === 'column';
      var point = vertical ? touch.y : touch.x;
      var startEdge = vertical ? r.top : r.left;
      var endEdge = vertical ? r.bottom : r.right;
      var cross = vertical ? touch.x : touch.y;
      var crossStart = vertical ? r.left : r.top;
      var crossEnd = vertical ? r.right : r.bottom;
      if (cross >= crossStart - 12 && cross <= crossEnd + 12) {
        var delta = point < startEdge + 32 ? -Math.min(16, (startEdge + 32 - point) / 2) :
          point > endEdge - 32 ? Math.min(16, (point - endEdge + 32) / 2) : 0;
        if (delta) {
          touchViewport.scrollBy({left:vertical ? 0 : delta,top:vertical ? delta : 0,behavior:'auto'});
          touchHit();
        }
      }
      touchFrame = requestAnimationFrame(edgeScroll);
    }
    function touchMove(e) {
      if (!touch || e.pointerId !== touch.id) return;
      touch.x = e.clientX; touch.y = e.clientY;
      if (!dragged && Math.hypot(touch.x - touch.startX,touch.y - touch.startY) >= 6) {
        dragged = touch.link; original = all(); dragged.classList.add('gt-dragging');
        if (touchViewport) { touchSnap = touchViewport.style.scrollSnapType; touchViewport.style.scrollSnapType = 'none'; }
        touchFrame = requestAnimationFrame(edgeScroll);
      }
      if (dragged) touchHit();
      e.preventDefault();
    }
    function touchFinish(commit, silent) {
      if (!touch) return;
      var pointer = touch.id;
      var moved = !!dragged;
      touch = null;
      if (touchFrame !== null) cancelAnimationFrame(touchFrame);
      touchFrame = null;
      if (touchViewport && touchSnap !== null) touchViewport.style.scrollSnapType = touchSnap;
      touchSnap = null;
      if (navbar.hasPointerCapture(pointer)) navbar.releasePointerCapture(pointer);
      if (moved) {
        finish(commit, silent);
        clearTimeout(clickTimer);
        clickTimer = setTimeout(function () { suppressClick = false; }, 350);
      }
    }
    function touchUp(e) {
      if (!touch || e.pointerId !== touch.id) return;
      var r = (touchViewport || navbar).getBoundingClientRect();
      var inside = e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
      touchFinish(inside, false);
    }
    function touchCancel(e) { if (touch && e.pointerId === touch.id) touchFinish(false, false); }
    function touchEscape(e) { if (touch && e.key === 'Escape') { e.preventDefault(); touchFinish(false, false); } }
    navbar.addEventListener('pointerdown', touchDown);
    navbar.addEventListener('pointermove', touchMove);
    navbar.addEventListener('pointerup', touchUp);
    navbar.addEventListener('pointercancel', touchCancel);
    navbar.addEventListener('lostpointercapture', touchCancel);
    document.addEventListener('keydown', touchEscape);
    navbar.addEventListener('dragstart', start);
    navbar.addEventListener('dragover', over);
    navbar.addEventListener('drop', drop);
    navbar.addEventListener('dragend', end);
    refresh();
    return {
      refresh: refresh, key: key,
      dragging: function () { return dragged !== null; },
      suppressClick: function () { return suppressClick; },
      destroy: function () {
        touchFinish(false, true);
        navbar.removeEventListener('pointerdown', touchDown);
        navbar.removeEventListener('pointermove', touchMove);
        navbar.removeEventListener('pointerup', touchUp);
        navbar.removeEventListener('pointercancel', touchCancel);
        navbar.removeEventListener('lostpointercapture', touchCancel);
        document.removeEventListener('keydown', touchEscape);
        finish(false, true);
        clearTimeout(clickTimer);
        cancelAnimations();
        navbar.removeEventListener('dragstart', start);
        navbar.removeEventListener('dragover', over);
        navbar.removeEventListener('drop', drop);
        navbar.removeEventListener('dragend', end);
        all().forEach(function (l) {
          l.removeAttribute('draggable');
          if (tabCanClose(l)) l.setAttribute('aria-keyshortcuts','Delete'); else l.removeAttribute('aria-keyshortcuts');
          var handle = l.querySelector(':scope > .gt-touch-handle'); if (handle) handle.remove();
        });
      }
    };
  }

  /** Release all listeners, observers, timers, and animations owned by a tab bar. */
  function destroyTabs(navbar) {
    if (!navbar) return;
    if (navbar._gtReorder) navbar._gtReorder.destroy();
    navbar._gtReorder = null;

    if (navbar._gtTabTimers) {
      navbar._gtTabTimers.forEach(function (id) { clearTimeout(id); });
    }
    if (navbar._gtClickHandler) navbar.removeEventListener('click', navbar._gtClickHandler);
    if (navbar._gtKeyHandler) document.removeEventListener('keydown', navbar._gtKeyHandler);
    if (navbar._gtResizeHandler) window.removeEventListener('resize', navbar._gtResizeHandler);
    if (navbar._gtScrollHandler && navbar._gtViewport) {
      navbar._gtViewport.removeEventListener('scroll', navbar._gtScrollHandler);
    }
    if (navbar._gtMenuHandler && navbar._gtMenuSelect) {
      navbar._gtMenuSelect.removeEventListener('change', navbar._gtMenuHandler);
    }
    if (navbar._gtSwipeStart && navbar._gtPaneWrap) {
      navbar._gtPaneWrap.removeEventListener('touchstart', navbar._gtSwipeStart);
      navbar._gtPaneWrap.removeEventListener('touchend', navbar._gtSwipeEnd);
      navbar._gtPaneWrap.removeEventListener('touchcancel', navbar._gtSwipeCancel);
    }
    if (navbar._gtResizeObserver) navbar._gtResizeObserver.disconnect();

    [navbar._gtHalo, navbar._gtTransfer].forEach(function (element) {
      if (element && typeof element.getAnimations === 'function') {
        element.getAnimations().forEach(function (animation) { animation.cancel(); });
      }
    });

    navbar._gtTabTimers = [];
    navbar._gtClickHandler = navbar._gtKeyHandler = navbar._gtResizeHandler = null;
    navbar._gtScrollHandler = navbar._gtMenuHandler = navbar._gtRefresh = null;
    navbar._gtActivate = navbar._gtSwipeStart = navbar._gtSwipeEnd = null;
    navbar._gtSwipeCancel = navbar._gtResizeObserver = null;
    navbar._gtViewport = navbar._gtMenuSelect = navbar._gtPaneWrap = null;
    navbar._gtHalo = navbar._gtTransfer = navbar._gtHaloTarget = null;
    navbar._gtAnimationUntil = 0;
    navbar._gtTabsInit = false;
  }

  /* TAB ENGINE */
  function initTabs(navbar) {
    function clearTabTimers() {
      if (navbar._gtTabTimers) {
        navbar._gtTabTimers.forEach(function (id) { clearTimeout(id); });
      }
      navbar._gtTabTimers = [];
    }

    /* Clean up previous init so dynamic tabs can safely re-initialize. */
    if (navbar._gtTabsInit) destroyTabs(navbar);
    navbar._gtTabTimers = navbar._gtTabTimers || [];

    var ns = navbar.getAttribute('data-ns');

    var container = navbar.closest('.gt-container, .gt-wrap-shell')
      || navbar.closest('.card-body')
      || navbar.closest('.box-body')
      || (navbar.parentElement && navbar.parentElement.parentElement)
      || navbar.parentElement;

    if (!container) return;

    var viewport = navbar.closest('.gt-tab-viewport') || container;
    var indicatorHost = viewport;
    var paneWrap = container.querySelector(':scope > .gt-tab-wrap');
    var menuSelect = document.getElementById(ns + '-menu');
    var halo = viewport.querySelector('.gt-halo') || container.querySelector('.gt-halo');
    var trf = viewport.querySelector('.gt-transfer') || container.querySelector('.gt-transfer');
    var orderStorage = tabOrderStorage(container, ns);
    restoreTabOrder(navbar, orderStorage);
    var links = Array.from(navbar.querySelectorAll('.gt-tab-link'));
    var activeEl = links.find(function (l) { return l.classList.contains('active') && !l.classList.contains('gt-tab-hidden') && !l.classList.contains('gt-tab-disabled'); }) || links.find(function(l){ return !l.classList.contains('gt-tab-hidden') && !l.classList.contains('gt-tab-disabled'); });

    if (container.classList.contains('gt-hide-single')) {
      container.classList.toggle('gt-single-tab', links.filter(function (l) {
        return !l.classList.contains('gt-tab-hidden');
      }).length <= 1);
    }
    if (!halo || !trf || links.length === 0) {
      syncCloseAction(navbar, container);
      if (links.length === 0) {
        saveTabOrder(orderStorage, []);
        if (menuSelect) menuSelect.innerHTML = '';
        if (halo) halo.style.opacity = '0';
        if (trf) trf.style.opacity = '0';
      }
      if (container.classList.contains('gt-reorderable') && window.Shiny && Shiny.setInputValue) {
        Shiny.setInputValue(ns + '-tab_order', [], {priority:'deferred'});
      }
      return;
    }

    navbar._gtTabsInit = true;
    navbar._gtHalo = halo;
    navbar._gtTransfer = trf;

    var active = activeEl ? activeEl.getAttribute('data-value') : null;
    var pending = null;
    var lastNotified = active;
    if (window.Shiny && window.Shiny.setInputValue) {
      Shiny.setInputValue(ns + '-active_tab', active, { priority: 'deferred' });
    }

    /* Repair pane visibility to match link state.  When bootAll() re-runs
       initTabs mid-animation (e.g. triggered by shiny:value on dyn_out),
       clearTabTimers() kills the deferred pane-swap - leaving the active link
       and the visible pane out of sync.  Syncing here makes every re-init
       self-healing regardless of when it fires. */
    links.forEach(function (l) {
      var v = l.getAttribute('data-value');
      var pane = document.getElementById(ns + '-pane-' + v);
      if (!pane) return;
      l.classList.toggle('active', l === activeEl);
      l.setAttribute('aria-selected', l === activeEl ? 'true' : 'false');
      setPaneActive(pane, l === activeEl);
    });

    function isVisible(link) {
      return link && !link.classList.contains('gt-tab-hidden');
    }

    function isAvailable(link) {
      return isVisible(link) &&
        !link.classList.contains('gt-tab-disabled');
    }

    function availableLinks() {
      return Array.from(navbar.querySelectorAll('.gt-tab-link')).filter(isAvailable);
    }

    function navigableLinks() {
      return Array.from(navbar.querySelectorAll('.gt-tab-link')).filter(isVisible);
    }

    function currentVisibleOrder() {
      return Array.from(navbar.querySelectorAll('.gt-tab-link'))
        .filter(function (l) { return !l.classList.contains('gt-tab-hidden'); })
        .map(function (l) { return l.getAttribute('data-value'); });
    }

    function syncTabStops() {
      var available = navigableLinks();
      var activeLink = navbar.querySelector('.gt-tab-link.active');
      var focusable = isVisible(activeLink) ? activeLink : available[0];
      Array.from(navbar.querySelectorAll('.gt-tab-link')).forEach(function (link) {
        link.setAttribute('tabindex', link === focusable ? '0' : '-1');
      });
    }

    /* Horizontal buttons usually shrink to their labels, leaving no visible
       space for left/right text alignment. When a non-centered alignment is
       requested, match every visible button to the widest one. The tab group
       still keeps its own independent alignment and overflow behavior. */
    function syncTextWidths() {
      links.forEach(function (link) { link.style.minWidth = ''; });
      var equal = container.classList.contains('gt-equal-width');
      if (container.classList.contains('gt-vertical') ||
          (!equal && container.classList.contains('gt-text-align-center'))) return;

      var visible = links.filter(function (link) {
        return !link.classList.contains('gt-tab-hidden');
      });
      if (equal) visible.forEach(function (link) { link.style.flex = '0 0 auto'; });
      var widest = visible.reduce(function (width, link) {
        return Math.max(width, link.getBoundingClientRect().width);
      }, 0);
      if (equal) visible.forEach(function (link) { link.style.flex = ''; });
      if (widest <= 0) return;
      visible.forEach(function (link) {
        link.style.minWidth = Math.ceil(widest) + 'px';
      });
    }

    function syncOrder() {
      if (container.classList.contains('gt-hide-single')) {
        container.classList.toggle('gt-single-tab', navigableLinks().length <= 1);
      }
      if (!container.classList.contains('gt-reorderable')) return;
      if (navbar._gtReorder) {
        navbar._gtReorder.refresh();
        if (navbar._gtReorder.dragging()) return;
      }
      var values = Array.from(navbar.querySelectorAll('.gt-tab-link')).map(function (link) {
        return link.getAttribute('data-value');
      });
      saveTabOrder(orderStorage, values);
      var json = JSON.stringify(values);
      if (window.Shiny && Shiny.setInputValue && navbar._gtLastTabOrder !== json) {
        navbar._gtLastTabOrder = json;
        Shiny.setInputValue(ns + '-tab_order', values, {priority:'deferred'});
      }
    }

    function syncMenu() {
      syncOrder();
      syncCloseAction(navbar, container);
      if (!menuSelect) return;
      var previous = menuSelect.value;
      menuSelect.innerHTML = '';
      Array.from(navbar.querySelectorAll('.gt-tab-link')).forEach(function (link) {
        if (link.classList.contains('gt-tab-hidden')) return;
        var option = document.createElement('option');
        option.value = link.getAttribute('data-value');
        var label = link.querySelector('.gt-tab-label');
        option.textContent = (label || link).textContent.trim();
        option.disabled = link.classList.contains('gt-tab-disabled');
        option.selected = link.classList.contains('active');
        menuSelect.appendChild(option);
      });
      var selected = navbar.querySelector('.gt-tab-link.active');
      if (selected) menuSelect.value = selected.getAttribute('data-value');
      else if (previous) menuSelect.value = previous;
    }

    function ensureTabVisible(el, smooth) {
      if (!el || viewport === container || container.classList.contains('gt-vertical')) return;
      if (!container.classList.contains('gt-overflow-scroll')) return;
      var er = el.getBoundingClientRect();
      var vr = viewport.getBoundingClientRect();
      var delta = 0;
      if (er.left < vr.left + 8) delta = er.left - vr.left - 12;
      else if (er.right > vr.right - 8) delta = er.right - vr.right + 12;
      if (delta) {
        viewport.scrollBy({
          left: delta,
          behavior: smooth && !reducedMotion() ? 'smooth' : 'auto'
        });
      }
    }

    var cs = getComputedStyle(container);
    if (cs.position === 'static') container.style.position = 'relative';

    function placeHalo(el, immediate, scale) {
      if (!el || !container.isConnected) return;
      var r = rectOf(el, indicatorHost);
      var s = scale || 1;
      /* Tight fit: derive from the tab's exact rendered edges. This avoids
         center/width rounding mismatches that can leave a visible right spill. */
      var w = r.w * s;
      var h = r.h * s;
      var x = r.x + (r.w - w) / 2;
      var y = r.y + (r.h - h) / 2;
      /* borderRadius can be a percentage ("50%") or a multi-value shorthand;
         only honor plain pixel values, otherwise fall back to the halo default. */
      var brRaw = (getComputedStyle(el).borderRadius || "").trim();
      var br = /^\d+(\.\d+)?px$/.test(brRaw) ? parseFloat(brRaw) : 12;

      /* indicator = "underline": slim bar flush with the tab's bottom edge.
         In vertical orientation it becomes a side bar on the edge adjacent
         to the content pane. */
      if (container.classList.contains('indicator-underline')) {
        br = 2;
        if (container.classList.contains('gt-vertical')) {
          w = 3;
          h = r.h;
          x = r.x + r.w - w;
          y = r.y;
        } else {
          h = 3;
          w = r.w;
          x = r.x;
          y = r.y + r.h - h;
        }
      }

      function set() {
        halo.style.left = exactPx(x);
        halo.style.top = exactPx(y);
        halo.style.width = exactPx(w);
        halo.style.height = exactPx(h);
        halo.style.borderRadius = br + 'px';
      }

      if (immediate) {
        halo.style.transition = 'none';
        set();
        halo.style.opacity = 0.80;
        void halo.offsetWidth;
        halo.style.transition = '';
      } else {
        set();
        halo.style.opacity = 0.92;
      }
    }

    function buildKF(cs2, fw, fh, strength) {
      var f = [];
      var sc = Math.max(1, cs2.length - 1);

      for (var i = 0; i < cs2.length; i++) {
        var p = cs2[i];
        var off = i / sc;
        var nf = off >= 0.7;
        var w = nf ? Math.round(fw * (0.45 + (off - 0.7) / 0.3 * 0.55)) : 40;
        var h = nf ? Math.round(fh * (0.45 + (off - 0.7) / 0.3 * 0.55)) : 14;
        f.push({
          left: px(p.x),
          top: px(p.y),
          width: px(w),
          height: px(h),
          opacity: (nf ? 0.80 : 0.60) * strength,
          offset: off
        });
      }

      var last = cs2[cs2.length - 1];
      f.push({
        left: px(last.x),
        top: px(last.y),
        width: px(fw),
        height: px(fh),
        opacity: 0,
        offset: 1
      });

      return f;
    }

    function animateTransfer(fromEl, toEl) {
      if (!fromEl || !toEl || reducedMotion()) return 0;

      var order = currentVisibleOrder();
      var fi = order.indexOf(fromEl.getAttribute('data-value'));
      var ti = order.indexOf(toEl.getAttribute('data-value'));
      if (fi < 0 || ti < 0) return 200;
      var dur = 200 + Math.max(1, Math.abs(ti - fi)) * 55;
      var strength = parseFloat(container.style.getPropertyValue('--gt-glass-strength'));
      if (!isFinite(strength)) strength = 1;
      if (strength <= 0 || container.classList.contains('indicator-solid') ||
          container.classList.contains('indicator-underline')) return dur;

      var step = ti > fi ? 1 : -1;
      var pts = [];

      for (var i = fi; step > 0 ? i <= ti : i >= ti; i += step) {
        var link = navbar.querySelector('.gt-tab-link' + attrEquals('data-value', order[i]));
        if (link) pts.push(centerOf(link, indicatorHost));
      }

      if (pts.length === 0) return 200;

      var last = pts[pts.length - 1];
      var fw = Math.max(50, last.w);
      var fh = Math.max(22, last.h * 0.70);

      if (trf.getAnimations) {
        trf.getAnimations().forEach(function (a) { a.cancel(); });
      }

      trf.style.opacity = 0;
      trf.style.left = px(pts[0].x);
      trf.style.top = px(pts[0].y);
      trf.style.width = px(32);
      trf.style.height = px(11);

      trf.animate(buildKF(pts, fw, fh, strength), {
        duration: dur,
        easing: 'cubic-bezier(.15,.9,.2,1)',
        fill: 'forwards'
      });

      trf.animate([
        { filter: 'blur(3px)', opacity: 0 },
        { filter: 'blur(2.4px)', opacity: 0.88 * strength, offset: 0.10 },
        { filter: 'blur(2.8px)', opacity: 0.72 * strength, offset: 0.78 },
        { filter: 'blur(7px)', opacity: 0, offset: 1 }
      ], {
        duration: dur,
        easing: 'linear',
        fill: 'forwards'
      });

      return dur;
    }

    function cancelVisualTransfer() {
      if (trf.getAnimations) {
        trf.getAnimations().forEach(function (animation) { animation.cancel(); });
      }
      if (halo.getAnimations) {
        halo.getAnimations().forEach(function (animation) { animation.cancel(); });
      }
      trf.style.opacity = '0';
      halo.classList.remove('gt-arrival-pulse');
      halo.style.opacity = '0.92';
      navbar._gtAnimationUntil = 0;
      navbar._gtHaloTarget = null;
    }

    function pulseArrival(el) {
      placeHalo(el, true, 1.0);
      halo.style.opacity = '0.92';
      if (reducedMotion()) return;
      halo.classList.remove('gt-arrival-pulse');
      void halo.offsetWidth;
      halo.classList.add('gt-arrival-pulse');
    }

    function commitSwitch(target, options) {
      var settings = options || {};
      if (settings.cancelAnimation) cancelVisualTransfer();

      var targetLink = navbar.querySelector(
        '.gt-tab-link' + attrEquals('data-value', target)
      );
      if (!targetLink) return false;

      Array.from(navbar.querySelectorAll('.gt-tab-link')).forEach(function (link) {
        var selected = link === targetLink;
        link.classList.toggle('active', selected);
        link.setAttribute('aria-selected', selected ? 'true' : 'false');
        var value = link.getAttribute('data-value');
        var pane = document.getElementById(ns + '-pane-' + value);
        setPaneActive(pane, selected);
        /* A pane that becomes active must not keep a stale exit offset. */
        if (pane && selected) pane.classList.remove('gt-pane-exit');
      });

      active = target;
      pending = null;
      syncTabStops();
      syncMenu();

      if (settings.notify && lastNotified !== target) {
        lastNotified = target;
        if (window.Shiny) {
          Shiny.setInputValue(ns + '-active_tab', target, { priority: 'event' });
        }
        triggerShinyChange(navbar);
      }
      return true;
    }

    /* Activate a tab by value. skipFromAnim = true skips the transfer
       animation (used when the previous tab is hidden or removed). */
    function activateTab(target, skipFromAnim, moveFocus) {
      var interrupted = pending !== null ||
        (navbar._gtAnimationUntil && Date.now() < navbar._gtAnimationUntil);
      clearTabTimers();

      if (pending !== null) {
        /* Reconcile the abandoned destination without notifying Shiny. The
           next settled destination is the only state the server should see. */
        commitSwitch(pending, { cancelAnimation: true, notify: false });
      } else if (interrupted) {
        cancelVisualTransfer();
      }

      if (interrupted) skipFromAnim = true;

      var toEl = navbar.querySelector('.gt-tab-link' + attrEquals('data-value', target));
      if (!isAvailable(toEl)) return;
      if (container.classList.contains('transition-none')) {
        commitSwitch(target, { cancelAnimation: true, notify: true });
        ensureTabVisible(toEl, false);
        placeHalo(toEl, true, 1.0);
        halo.style.opacity = '0.92';
        if (moveFocus) toEl.focus();
        return;
      }
      if (target === active) {
        if (interrupted) pulseArrival(toEl);
        syncTabStops();
        syncMenu();
        ensureTabVisible(toEl, true);
        if (moveFocus) toEl.focus();
        return;
      }

      var fromEl = skipFromAnim ? null
        : navbar.querySelector('.gt-tab-link' + attrEquals('data-value', active));

      navbar._gtHaloTarget = target;

      navbar.querySelectorAll('.gt-tab-link').forEach(function (t) {
        t.classList.remove('active');
        t.setAttribute('aria-selected', 'false');
        t.setAttribute('tabindex', '-1');
      });
      toEl.classList.add('active');
      toEl.setAttribute('aria-selected', 'true');
      toEl.setAttribute('tabindex', '0');
      syncMenu();

      /* Directional slide: record travel direction for the stylesheet so the
         incoming pane enters from the side being moved toward. The outgoing
         pane keeps a marker so it exits outward instead of sliding back. */
      if (fromEl && fromEl !== toEl) {
        var order = availableLinks();
        var dir = order.indexOf(toEl) > order.indexOf(fromEl)
          ? 'gt-slide-fwd' : 'gt-slide-back';
        container.classList.remove('gt-slide-fwd', 'gt-slide-back');
        container.classList.add(dir);
        Array.from(container.querySelectorAll('.gt-tab-pane.gt-pane-exit'))
          .forEach(function (p) { p.classList.remove('gt-pane-exit'); });
        var fromPane = document.getElementById(
          ns + '-pane-' + fromEl.getAttribute('data-value')
        );
        if (fromPane) fromPane.classList.add('gt-pane-exit');
      }

      ensureTabVisible(toEl, true);
      if (moveFocus) toEl.focus();

      var animated = !reducedMotion() && fromEl && !fromEl.classList.contains('gt-tab-hidden');
      if (animated) {
        placeHalo(fromEl, true, 1.0);
        halo.style.opacity = '0.38';
      }

      var dur = animated ? animateTransfer(fromEl, toEl) : 0;
      if (dur > 0) navbar._gtAnimationUntil = Date.now() + dur;
      pending = target;

      navbar._gtTabTimers.push(setTimeout(function () {
        commitSwitch(target, { notify: true });
      }, dur > 0 ? Math.max(100, dur * 0.50) : 0));

      if (dur > 0) {
        navbar._gtTabTimers.push(setTimeout(function () {
          placeHalo(toEl, false, 0.90);
          navbar._gtTabTimers.push(setTimeout(function () {
            placeHalo(toEl, false, 1.0);
          }, 80));
        }, dur * 0.60));

        navbar._gtTabTimers.push(setTimeout(function () {
          navbar._gtAnimationUntil = 0;
          pulseArrival(toEl);
          navbar._gtHaloTarget = null;
        }, dur));
      } else {
        if (interrupted || skipFromAnim) pulseArrival(toEl);
        else placeHalo(toEl, true, 1.0);
        navbar._gtHaloTarget = null;
        navbar._gtTabTimers.push(setTimeout(function () { placeHalo(toEl, false, 1.0); }, 80));
      }
    }

    navbar._gtActivate = activateTab;

    function initHalo() {
      var el = navbar.querySelector('.gt-tab-link.active');
      if (!el) { halo.style.opacity = '0'; trf.style.opacity = '0'; return; }

      requestAnimationFrame(function () {
        requestAnimationFrame(function () {
          requestAnimationFrame(function () {
            placeHalo(el, true, 1.0);
            ensureTabVisible(el, false);
          });
        });
      });
    }

    if (container.classList.contains('gt-reorderable')) {
      navbar._gtReorder = setupTabReorder(navbar, container, function () {
        links = Array.from(navbar.querySelectorAll('.gt-tab-link'));
        syncTextWidths();
        syncTabStops();
        syncMenu();
        realignHalo();
      }, function () { realignHalo(); });
    }
    syncTextWidths();
    initHalo();
    syncTabStops();
    syncMenu();

    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(function () {
        syncTextWidths();
        initHalo();
      }).catch(function () {});
    }

    /* Single delegated click handler - covers dynamically appended tabs */
    navbar._gtClickHandler = function (e) {
      if (navbar._gtReorder && navbar._gtReorder.suppressClick()) { e.preventDefault(); return; }
      var link = e.target.closest ? e.target.closest('.gt-tab-link') : null;
      if (!link || link.classList.contains('gt-tab-hidden')) return;
      if (link.classList.contains('gt-tab-disabled')) return;
      if (e.target.closest && e.target.closest('.gt-tab-close')) { e.preventDefault(); requestTabClose(navbar, link); return; }
      if (e.target.closest && e.target.closest('.gt-touch-handle')) { e.preventDefault(); return; }
      activateTab(link.getAttribute('data-value'), false, true);
    };
    navbar.addEventListener('click', navbar._gtClickHandler);

    navbar._gtKeyHandler = function (e) {
      if (!navbar.contains(document.activeElement)) return;
      if (e.key === 'Delete' && requestTabClose(navbar, document.activeElement)) { e.preventDefault(); return; }
      if (navbar._gtReorder && navbar._gtReorder.key(e, document.activeElement)) return;

      if (e.key === 'Enter' || e.key === ' ') {
        var focused = document.activeElement && document.activeElement.closest
          ? document.activeElement.closest('.gt-tab-link')
          : null;
        if (isVisible(focused)) {
          e.preventDefault();
          if (isAvailable(focused)) {
            activateTab(focused.getAttribute('data-value'), false, true);
          }
        }
        return;
      }

      var isNext = e.key === 'ArrowRight' || e.key === 'ArrowDown';
      var isPrev = e.key === 'ArrowLeft'  || e.key === 'ArrowUp';
      var isEdge = e.key === 'Home' || e.key === 'End';
      if (!isNext && !isPrev && !isEdge) return;

      /* Up/Down only act in vertical orientation (so they don't hijack
         page scrolling in horizontal layouts); Left/Right always work. */
      var vertical = container.classList.contains('gt-vertical');
      if (!vertical && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) return;

      var choices = navigableLinks();
      if (!choices.length) return;
      var focusedTab = document.activeElement && document.activeElement.closest
        ? document.activeElement.closest('.gt-tab-link') : null;
      var idx = choices.indexOf(focusedTab);
      if (idx < 0) idx = choices.findIndex(function (link) {
        return link.getAttribute('data-value') === active;
      });
      if (idx < 0) return;

      e.preventDefault();

      var destination;
      if (e.key === 'Home') destination = choices[0];
      else if (e.key === 'End') destination = choices[choices.length - 1];
      else if (isNext) destination = choices[(idx + 1) % choices.length];
      else destination = choices[(idx - 1 + choices.length) % choices.length];
      if (isAvailable(destination)) {
        activateTab(destination.getAttribute('data-value'), false, true);
      } else {
        choices.forEach(function (link) {
          link.setAttribute('tabindex', link === destination ? '0' : '-1');
        });
        ensureTabVisible(destination, true);
        destination.focus();
      }
    };
    document.addEventListener('keydown', navbar._gtKeyHandler);

    function realignHalo() {
      /* Pane changes can resize a vertical widget halfway through a tab
         transition. Ignore that temporary geometry change so ResizeObserver
         does not snap the halo before its movement begins. The final animation
         timer places it exactly once the transition completes. */
      if (navbar._gtAnimationUntil && Date.now() < navbar._gtAnimationUntil) return;
      var haloValue = navbar._gtHaloTarget || active;
      var activeLink = navbar.querySelector(
        '.gt-tab-link' + attrEquals('data-value', haloValue)
      );
      if (activeLink) placeHalo(activeLink, true, 1.0);
    }

    navbar._gtResizeHandler = function () {
      syncTextWidths();
      realignHalo();
      syncTabStops();
      syncMenu();
    };
    window.addEventListener('resize', navbar._gtResizeHandler);

    navbar._gtViewport = viewport;
    navbar._gtScrollHandler = debounce(function () {
      realignHalo();
    }, 10);
    viewport.addEventListener('scroll', navbar._gtScrollHandler, { passive: true });

    if (menuSelect) {
      navbar._gtMenuSelect = menuSelect;
      navbar._gtMenuHandler = function () {
        activateTab(menuSelect.value, false, false);
      };
      menuSelect.addEventListener('change', navbar._gtMenuHandler);
    }

    navbar._gtRefresh = function () {
      links = Array.from(navbar.querySelectorAll('.gt-tab-link'));
      syncTextWidths();
      syncTabStops();
      syncMenu();
      navbar._gtResizeHandler();
    };

    function swipeIgnored(target) {
      var node = target;
      var blocked = 'a,button,input,select,textarea,label,[contenteditable="true"],' +
        '[role="button"],[role="slider"],.html-widget,.shiny-bound-output,[data-gt-no-swipe]';
      while (node && node !== paneWrap) {
        if (node.matches && node.matches(blocked)) return true;
        if (node.nodeType === 1 && node.clientWidth > 0 && node.scrollWidth > node.clientWidth + 2) {
          var overflowX = getComputedStyle(node).overflowX;
          if (overflowX === 'auto' || overflowX === 'scroll') return true;
        }
        node = node.parentElement;
      }
      return false;
    }

    if (paneWrap && parseBoolAttr(container, 'data-swipe')) {
      var swipeState = null;
      navbar._gtPaneWrap = paneWrap;
      navbar._gtSwipeStart = function (e) {
        if (e.touches.length !== 1 || swipeIgnored(e.target)) {
          swipeState = null;
          return;
        }
        swipeState = { x: e.touches[0].clientX, y: e.touches[0].clientY, at: Date.now() };
      };
      navbar._gtSwipeEnd = function (e) {
        if (!swipeState || !e.changedTouches.length) return;
        var touch = e.changedTouches[0];
        var dx = touch.clientX - swipeState.x;
        var dy = touch.clientY - swipeState.y;
        var elapsed = Date.now() - swipeState.at;
        swipeState = null;
        if (elapsed > 800 || Math.abs(dx) < 50 || Math.abs(dx) < Math.abs(dy) * 1.25) return;

        var choices = availableLinks();
        var idx = choices.findIndex(function (link) {
          return link.getAttribute('data-value') === active;
        });
        if (idx < 0 || choices.length < 2) return;
        var rtl = getComputedStyle(container).direction === 'rtl';
        var forward = dx < 0;
        if (rtl) forward = !forward;
        var next = forward
          ? choices[(idx + 1) % choices.length]
          : choices[(idx - 1 + choices.length) % choices.length];
        activateTab(next.getAttribute('data-value'), false, false);
      };
      navbar._gtSwipeCancel = function () { swipeState = null; };
      paneWrap.addEventListener('touchstart', navbar._gtSwipeStart, { passive: true });
      paneWrap.addEventListener('touchend', navbar._gtSwipeEnd, { passive: true });
      paneWrap.addEventListener('touchcancel', navbar._gtSwipeCancel, { passive: true });
    }

    /* Re-place the halo whenever tab geometry changes without a window
       resize: badge count updates, label changes via renderUI, font swaps,
       or container reflow (e.g. dashboard sidebar collapse). */
    if (window.ResizeObserver) {
      var realign = debounce(function () { navbar._gtResizeHandler(); }, 20);
      navbar._gtResizeObserver = new ResizeObserver(realign);
      navbar._gtResizeObserver.observe(navbar);
      navbar._gtResizeObserver.observe(container);
      navbar._gtResizeObserver.observe(viewport);
      links.forEach(function (l) { navbar._gtResizeObserver.observe(l); });
    }
  }

  /* SINGLE-SELECT ENGINE */
  function initGlassSelect(wrap) {
    if (wrap._gtSelectInit) return;
    wrap._gtSelectInit = true;

    var inputId = wrap.getAttribute('data-input-id');
    var placeholder = wrap.getAttribute('data-placeholder') || 'Select an option';
    var noMatchesText = wrap.hasAttribute('data-no-matches-text')
      ? wrap.getAttribute('data-no-matches-text')
      : 'No matches';
    var serverMode = parseBoolAttr(wrap, 'data-server');
    var serverMinChars = parseIntAttr(wrap, 'data-server-min-chars', 0);
    var searchMode = wrap.getAttribute('data-searchable') || 'always';
    var searchThreshold = parseIntAttr(wrap, 'data-search-threshold', 15);

    /* DOM refs */
    var trigger = wrap.querySelector('.gt-gs-trigger');
    var dropdown = wrap.querySelector('.gt-gs-dropdown');
    var labelEl = wrap.querySelector('[id$="-label"]');
    var clearBtn = wrap.querySelector('.gt-gs-clear');
    var searchIn = wrap.querySelector('input[type="text"]');
    var searchWrap = wrap.querySelector('.gt-gs-search');
    var optionsBox = wrap.querySelector('[id$="-options"]') || wrap;

    var STYLES = ['check-only', 'checkbox', 'filled'];
    var currentStyle = 'checkbox';
    STYLES.forEach(function (s) {
      if (wrap.classList.contains('style-' + s)) currentStyle = s;
    });

    if (!trigger || !dropdown || !labelEl) return;

    wrap._gtDropdown = dropdown;
    var overflowTip = createOverflowTooltip(
      trigger,
      labelEl,
      inputId + '-overflow-tooltip',
      wrap.getAttribute('data-overflow-tooltip') || 'auto'
    );
    var optionOverflowTip = createOptionOverflowTooltip(
      dropdown,
      inputId + '-option-overflow-tooltip',
      wrap.getAttribute('data-overflow-tooltip') || 'auto'
    );

    /* Capture check SVG template before any rebuilds */
    var checkTemplate = wrap.querySelector('.gt-gs-check');
    var checkHtml = checkTemplate ? checkTemplate.innerHTML : '';

    /* Add scroll class to options container */
    if (optionsBox) optionsBox.classList.add('gt-gs-options-scroll');
    dropdown._gtOwner = wrap;
    attachScrollCue(dropdown, optionsBox);

    var statusRow = document.createElement('div');
    statusRow.className = 'gt-select-status hidden';
    statusRow.setAttribute('role', 'status');
    statusRow.setAttribute('aria-live', 'polite');

    /* Internal state */
    var state = {
      choices: [],     // [{label, value, hidden, _labelLower}]
      selected: null,  // string | null
      selectedLabel: null,
      total: parseIntAttr(wrap, 'data-server-total', null),
      loading: false,
      query: ''
    };
    /* Keep disabled values independently of the visible choice page so a
       choices-only update can remove and later restore a disabled row. */
    var disabledValues = new Set(parseJsonArrayAttr(wrap, 'data-disabled-values'));

    /* Value -> choice index for patchVisibility(): without it, every search
       keystroke scans all choices for every visible row (O(n^2)). Rebuilt
       whenever state.choices is replaced; first occurrence wins, matching
       the old linear findChoice() on duplicate values. */
    var choiceByValue = new Map();
    function rebuildChoiceIndex() {
      choiceByValue = new Map();
      state.choices.forEach(function (ch) {
        if (!choiceByValue.has(ch.value)) choiceByValue.set(ch.value, ch);
      });
    }

    /* Read initial state from R-generated DOM */
    Array.from(wrap.querySelectorAll('.gt-gs-option')).forEach(function (el) {
      var value = el.getAttribute('data-value');
      var span = el.querySelector('span');
      var label = span ? span.textContent : value;
      state.choices.push({
        label: label,
        value: value,
        hidden: false,
        disabled: el.classList.contains('disabled'),
        group: el.getAttribute('data-group') || '',
        _labelLower: label.toLowerCase(),
        _valueLower: value.toLowerCase()
      });
      if (el.classList.contains('disabled')) disabledValues.add(value);
      if (el.classList.contains('selected')) {
        state.selected = value;
        state.selectedLabel = label;
      }
      bindOption(el);
    });
    rebuildChoiceIndex();

    var optionNav = createOptionNavigator(
      dropdown,
      '.gt-gs-option',
      function () { return searchIn && !searchIn.disabled ? searchIn : trigger; },
      inputId + '-option'
    );

    function moveOptionAndReveal(where) {
      var option = optionNav.move(where);
      optionOverflowTip.enter(option);
      return option;
    }

    /* Chrome-row keyboard navigation. The clear button is a real button, but
       it is not a Tab stop: Tab closes the dropdown and exits, per the
       combobox pattern, so arrow keys carry chrome navigation instead.
       Options (DOM order, skipping hidden/disabled) and chrome rows (DOM
       order, skipping hidden) form one cycle in both directions, matching
       the option navigator's existing wrap behavior. chromeIndex is -1
       while navigation sits on options. The focus/blur listeners on the
       button keep chromeIndex in step when it is reached by mouse/touch. */
    var chromeIndex = -1;

    function chromeItems() {
      var items = [];
      if (clearBtn && clearBtn.offsetParent !== null) items.push(clearBtn);
      return items;
    }

    function focusOwnerElement() {
      return (searchIn && !searchIn.disabled) ? searchIn : trigger;
    }

    function enterChrome(index) {
      var items = chromeItems();
      if (!items.length) return;
      index = ((index % items.length) + items.length) % items.length;
      optionNav.clear();
      optionOverflowTip.hide();
      chromeIndex = index;
      items[index].focus();
    }

    function exitChrome(where) {
      chromeIndex = -1;
      var owner = focusOwnerElement();
      if (owner) owner.focus();
      moveOptionAndReveal(where);
    }

    function handleChromeAwareNav(key) {
      var items = chromeItems();
      if (chromeIndex >= 0 && !items.length) chromeIndex = -1;
      if (chromeIndex >= 0) {
        if (key === 'Home') { enterChrome(0); return; }
        if (key === 'End') { enterChrome(items.length - 1); return; }
        if (key === 'ArrowDown') {
          if (chromeIndex < items.length - 1) enterChrome(chromeIndex + 1);
          else exitChrome('first');
          return;
        }
        if (chromeIndex > 0) enterChrome(chromeIndex - 1);
        else exitChrome('last');
        return;
      }
      if (!items.length) {
        if (key === 'Home') moveOptionAndReveal('first');
        else if (key === 'End') moveOptionAndReveal('last');
        else moveOptionAndReveal(key === 'ArrowDown' ? 1 : -1);
        return;
      }
      var before = optionNav.current();
      var opts = optionNav.options();
      if (key === 'Home') { moveOptionAndReveal('first'); return; }
      if (key === 'End') { moveOptionAndReveal('last'); return; }
      if (key === 'ArrowDown' && before && opts.length &&
          before === opts[opts.length - 1]) {
        enterChrome(0);
        return;
      }
      if (key === 'ArrowUp' && before && opts.length && before === opts[0]) {
        enterChrome(items.length - 1);
        return;
      }
      moveOptionAndReveal(key === 'ArrowDown' ? 1 : -1);
    }

    /* State readers */
    function getValue() {
      return state.selected;
    }

    function findChoice(value) {
      if (value === null) return null;
      for (var i = 0; i < state.choices.length; i++) {
        if (state.choices[i].value === value) return state.choices[i];
      }
      return null;
    }

    function visibleChoiceCount() {
      var n = 0;
      state.choices.forEach(function (ch) {
        if (!ch.hidden) n++;
      });
      return n;
    }

    function searchEnabled() {
      var total = state.total === null ? state.choices.length : state.total;
      return searchMode === 'always' || (searchMode === 'auto' && total >= searchThreshold);
    }

    function syncSearchVisibility() {
      var enabled = searchEnabled();
      if (searchWrap) searchWrap.classList.toggle('hidden', !enabled);
      if (searchIn) {
        searchIn.disabled = !enabled;
        searchIn.setAttribute('aria-hidden', enabled ? 'false' : 'true');
      }
      if (!enabled && state.query) {
        state.query = '';
        if (searchIn) searchIn.value = '';
        state.choices.forEach(function (ch) { ch.hidden = false; });
        patchVisibility();
        optionNav.prepare();
      }
    }

    function setStatus(text, active, loading) {
      statusRow.textContent = text || '';
      statusRow.classList.toggle('hidden', !active);
      statusRow.classList.toggle('loading', !!loading);
      if (active && optionsBox && statusRow.parentNode !== optionsBox) {
        optionsBox.appendChild(statusRow);
      }
    }

    function updateStatus() {
      if (state.loading) {
        setStatus('Searching...', true, true);
      } else if (visibleChoiceCount() === 0) {
        setStatus(noMatchesText, true, false);
      } else {
        setStatus('', false, false);
      }
    }

    /* DOM patching */
    function patchOptionClasses() {
      Array.from(dropdown.querySelectorAll('.gt-gs-option')).forEach(function (el) {
        var v = el.getAttribute('data-value');
        var isSelected = state.selected !== null && v === state.selected;
        el.classList.toggle('selected', isSelected);
        el.setAttribute('aria-selected', isSelected ? 'true' : 'false');
      });
    }

    function patchVisibility() {
      Array.from(dropdown.querySelectorAll('.gt-gs-option')).forEach(function (el) {
        var v = el.getAttribute('data-value');
        var ch = choiceByValue.get(v) || null;
        el.classList.toggle('hidden', ch ? ch.hidden : false);
      });
      syncOptgroupHeaders(optionsBox);
    }

    /* UI sync (visual only, no Shiny notification) */
    function syncUI() {
      var ch = findChoice(state.selected);
      labelEl.textContent = ch ? ch.label : (state.selectedLabel || placeholder);
      overflowTip.refresh(labelEl.textContent);
      patchOptionClasses();
      updateStatus();
    }

    /* Shiny notification */
    function commitSelection() {
      triggerShinyChange(wrap);
      if (window.Shiny) {
        Shiny.setInputValue(inputId, state.selected, { priority: 'event' });
      }
    }

    /* setValue with opts */
    function setValue(value, opts) {
      opts = opts || {};
      var doNotify = opts.notify !== false;
      var valueStr = (value === null || typeof value === 'undefined') ? null : String(value);

      if (valueStr !== null && !findChoice(valueStr)) {
        if (opts.preserveMissingSelection) {
          state.selectedLabel = opts.label || state.selectedLabel;
        } else {
          valueStr = null;
        }
      }

      state.selected = valueStr;
      if (valueStr === null) {
        state.selectedLabel = null;
      } else {
        var selectedChoice = findChoice(valueStr);
        if (selectedChoice) state.selectedLabel = selectedChoice.label;
      }
      syncUI();
      if (doNotify) commitSelection();
    }

    /* Option click binding */
    function bindOption(opt) {
      if (!opt || opt._gtBound) return;
      opt._gtBound = true;

      opt.addEventListener('mouseenter', function () {
        optionOverflowTip.enter(opt);
        if (!opt.classList.contains('disabled')) optionNav.set(opt);
      });
      opt.addEventListener('mouseleave', function () {
        optionOverflowTip.leave(opt);
      });
      opt.addEventListener('click', function () {
        if (opt.classList.contains('disabled')) return;
        setValue(opt.getAttribute('data-value'), { notify: true });
        close();
        trigger.focus();
      });
    }

    /* Build a single option DOM node */
    function buildOptionNode(ch) {
      var row = document.createElement('div');
      row.className = 'gt-gs-option';
      row.setAttribute('data-value', ch.value);
      row.setAttribute('role', 'option');
      row.setAttribute('aria-selected', state.selected !== null && ch.value === state.selected ? 'true' : 'false');
      if (ch.disabled) {
        row.classList.add('disabled');
        row.setAttribute('aria-disabled', 'true');
      }
      if (ch.group) row.setAttribute('data-group', ch.group);

      row.innerHTML =
        '<div class="gt-gs-check">' + checkHtml + '</div>' +
        '<span>' + escapeHtml(ch.label) + '</span>';

      bindOption(row);
      return row;
    }

    /* setChoices: rebuild from state */
    function setChoices(choices, opts) {
      opts = opts || {};
      var preserveSel = opts.preserveSelection !== false;
      var preserveMissingSel = opts.preserveMissingSelection === true;
      var doNotify = opts.notify !== false;
      var total = typeof opts.total === 'number' ? opts.total : null;

      var oldSelected = preserveSel ? state.selected : null;
      var oldSelectedLabel = preserveSel ? state.selectedLabel : null;
      choices = asChoiceArray(choices);
      state.loading = false;
      /* The guard timer belongs to the request that armed it. Only the
         response to that request, or a non-server update carrying no
         sequence, may disarm it; a stale response must leave the latest
         request's guard armed. */
      if (state.searchTimeoutId &&
          (opts.seq === undefined || opts.seq === state.searchTimerSeq)) {
        clearTimeout(state.searchTimeoutId);
        state.searchTimeoutId = null;
        state.searchTimerSeq = null;
      }

      /* The synthetic "All" row is a client-side prepend, not part of any
         update payload: without this it vanishes on the first choices
         update. Restore it only when this widget actually has one
         (include_all on, and the row is in the current choices); an update
         that already carries the All value needs no duplicate. */
      var allValue = wrap.getAttribute('data-all-choice-value');
      var hadAll = wrap.getAttribute('data-include-all') === 'true' &&
        state.choices.some(function (ch) { return ch.value === allValue; });

      /* Update state */
      state.choices = choices.map(function (ch) {
        var value = String(ch.value);
        if (typeof ch.disabled === 'boolean') {
          if (ch.disabled) disabledValues.add(value);
          else disabledValues.delete(value);
        }
        return {
          label: String(ch.label),
          value: value,
          hidden: false,
          disabled: disabledValues.has(value),
          group: ch.group ? String(ch.group) : '',
          _labelLower: String(ch.label).toLowerCase(),
          _valueLower: String(ch.value).toLowerCase()
        };
      });
      if (hadAll && !state.choices.some(function (ch) { return ch.value === allValue; })) {
        state.choices.unshift({
          label: wrap.getAttribute('data-all-choice-label') || 'All',
          value: allValue,
          hidden: false,
          disabled: disabledValues.has(allValue),
          group: '',
          _labelLower: (wrap.getAttribute('data-all-choice-label') || 'All').toLowerCase(),
          _valueLower: String(allValue).toLowerCase()
        });
      }
      /* state.total excludes the All row (it is a UI affordance, not a data
         row): subtract it whenever the All row is present -- restored just
         now or already carried by the update -- so the auto search
         threshold keeps counting real choices. */
      state.total = total === null ?
        (hadAll ? state.choices.length - 1 : state.choices.length) : total;
      rebuildChoiceIndex();

      /* Intersect selection */
      if (oldSelected !== null && findChoice(oldSelected)) {
        state.selected = oldSelected;
        state.selectedLabel = findChoice(oldSelected).label;
      } else if (oldSelected !== null && preserveMissingSel) {
        state.selected = oldSelected;
        state.selectedLabel = oldSelectedLabel;
      } else {
        state.selected = null;
        state.selectedLabel = null;
      }

      /* Rebuild DOM */
      var frag = document.createDocumentFragment();
      var prevGroup = '';
      state.choices.forEach(function (ch) {
        if (ch.group && ch.group !== prevGroup) {
          frag.appendChild(buildOptgroupNode(ch.group, 'gt-gs-optgroup'));
        }
        prevGroup = ch.group || '';
        frag.appendChild(buildOptionNode(ch));
      });
      optionsBox.innerHTML = '';
      optionsBox.appendChild(frag);
      optionsBox.appendChild(statusRow);
      optionNav.prepare();
      syncSearchVisibility();

      /* Re-apply search if active */
      if (!serverMode && state.query) {
        applySearchNow(state.query);
      } else {
        syncOptgroupHeaders(optionsBox);
      }

      syncUI();
      if (doNotify) commitSelection();
    }

    /* Search (debounced) */
    function applySearchNow(q) {
      var qq = (q || '').toLowerCase().trim();
      state.query = qq;

      state.choices.forEach(function (ch) {
        ch.hidden = qq !== '' && ch._labelLower.indexOf(qq) === -1 && ch._valueLower.indexOf(qq) === -1;
      });

      patchVisibility();
      optionNav.prepare();
      updateStatus();
    }

    function sendServerSearch(q) {
      var query = (q || '').trim();
      state.query = query.toLowerCase();
      if (!window.Shiny || !window.Shiny.setInputValue) return;
      if (query.length < serverMinChars) query = '';
      state.loading = true;
      updateStatus();
      if (state.searchTimeoutId) clearTimeout(state.searchTimeoutId);
      /* A response normally lands in milliseconds. If none arrives, the
         "Searching..." status must not stick forever (e.g. the session
         stopped responding). Clearing here is benign: the latest
         response still applies through setChoices(), and a stale one is
         dropped by the message handler. */
      state.searchTimeoutId = setTimeout(function () {
        state.searchTimeoutId = null;
        state.searchTimerSeq = null;
        if (state.loading) {
          state.loading = false;
          updateStatus();
        }
      }, 10000);
      Shiny.setInputValue(inputId + '_search', {
        query: query,
        seq: ++serverSearchSeq
      }, { priority: 'event' });
      wrap._gtServerSeqIssued = serverSearchSeq;
      state.searchTimerSeq = serverSearchSeq;
    }

    var debouncedSearch = debounce(function () {
      if (serverMode) sendServerSearch(searchIn ? searchIn.value : '');
      else applySearchNow(searchIn ? searchIn.value : '');
    }, 75);

    /* Position the dropdown below the trigger
       Uses document-space coordinates (viewport + scrollY) to match
       position:absolute on the body-appended teleported element.
       This avoids the position:fixed + overflow:hidden quirk in AdminLTE. */
    function positionDropdown() {
      positionTeleportedDropdown(trigger, wrap, dropdown);
    }

    var openedAt = 0;
    var openFrame = null;
    var focusTimer = null;

    /* Open / Close */
    function open() {
      hideAllOverflowTooltips();
      /* A pending close teleport (panel still retracting under <body>) must
         not yank the panel back mid-reopen. */
      cancelPendingTeleportClose(dropdown);
      overflowTip.hide();
      closeAllDropdowns(wrap);
      wrap.classList.add('gt-layer-active');
      teleportOpen(wrap, dropdown);
      /* rAF ensures the browser has laid out the element in body before we
         read offsetHeight (needed for the upward-flip calculation) */
      openFrame = requestAnimationFrame(function () {
        openFrame = null;
        if (!wrap.classList.contains('gt-layer-active')) return;
        positionDropdown();
        dropdown.classList.add('open');
        trigger.classList.add('open');
        trigger.setAttribute('aria-expanded', 'true');
        /* Focus only after the panel is displayed. A throttled animation frame
           can otherwise let the timer fire while the input is still hidden. */
        focusTimer = setTimeout(function () {
          focusTimer = null;
          if (!wrap.classList.contains('gt-layer-active')) return;
          optionNav.move('current');
          updateScrollCue(dropdown);
          if (searchIn && !searchIn.disabled) searchIn.focus({preventScroll:true});
        }, 100);
      });
      setDropdownOpenState(wrap, inputId, true);
      openedAt = Date.now();
    }

    function close() {
      if (openFrame !== null) {
        cancelAnimationFrame(openFrame);
        openFrame = null;
      }
      if (focusTimer !== null) {
        clearTimeout(focusTimer);
        focusTimer = null;
      }
      wrap.classList.remove('gt-layer-active');
      optionOverflowTip.hide();
      dropdown.classList.remove('open');
      trigger.classList.remove('open');
      trigger.setAttribute('aria-expanded', 'false');
      /* Keep the panel teleported while it retracts; teleportClose() runs
         on the transform transitionend (or a fallback timeout), not here.
         Moving it now would collapse it instantly with no visible retract. */
      scheduleTeleportClose(wrap, dropdown);
      setDropdownOpenState(wrap, inputId, false);
      optionNav.clear();
      chromeIndex = -1;
    }

    function closeAndReturnFocus() {
      if (dropdown.classList.contains('open')) {
        close();
        trigger.focus();
      }
    }

    /* Event listeners */
    trigger.addEventListener('click', function (e) {
      e.stopPropagation();
      if (dropdown.classList.contains('open')) {
        /* Ignore close triggers within 500 ms of opening - prevents synthetic
           re-fires from focus changes (e.g. bs4Dash / AdminLTE environments) */
        if (Date.now() - openedAt < 500) return;
        close();
      } else {
        open();
      }
    });

    trigger.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        if (dropdown.classList.contains('open')) closeAndReturnFocus();
        else open();
      } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp' ||
                 e.key === 'Home' || e.key === 'End') {
        e.preventDefault();
        if (!dropdown.classList.contains('open')) open();
        setTimeout(function () {
          handleChromeAwareNav(e.key);
        }, 110);
      } else if (e.key === 'Escape' || e.key === 'Tab') {
        closeAndReturnFocus();
      }
    });

    dropdown.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp' ||
          e.key === 'Home' || e.key === 'End') {
        e.preventDefault();
        handleChromeAwareNav(e.key);
      } else if (e.key === 'Enter') {
        var option = optionNav.current();
        if (option) {
          e.preventDefault();
          setValue(option.getAttribute('data-value'), { notify: true });
          close();
          trigger.focus();
        }
      } else if (e.key === 'Escape' || e.key === 'Tab') {
        closeAndReturnFocus();
      }
    });

    /* Reposition on scroll/resize while open. Resize follows the trigger
       instead of closing: mobile URL-bar show/hide and the on-screen
       keyboard both fire resize, and closing there strands the user mid-task.
       Only close when the trigger is detached or has no layout box. */
    wrap._gtScrollHandler = function (e) {
      if (!dropdown.classList.contains('open')) return;
      if (e && e.target === optionsBox) return;
      if (e && e.type === 'resize') {
        var r = trigger.getBoundingClientRect();
        if (!document.contains(trigger) || (r.width === 0 && r.height === 0)) {
          close();
          return;
        }
      }
      positionDropdown();
    };
    window.addEventListener('scroll', wrap._gtScrollHandler, true);
    window.addEventListener('resize', wrap._gtScrollHandler);

    if (clearBtn) {
      clearBtn.addEventListener('click', function (e) {
        e.stopPropagation();
        setValue(null, { notify: true });
      });
      /* The clear button lives in the trigger, not the dropdown, so its keys
         never reach the dropdown handler and would bubble to the trigger
         handler, whose Enter/Space branch would open or close the panel
         instead of clearing. Shield it here: Enter/Space keep their native
         button activation in every state (only propagation is stopped, the
         default is not); arrows and Escape/Tab act only while the panel is
         open, since there is nothing to navigate or close otherwise.
         Focus/blur keep chromeIndex in step when the button is reached by
         mouse/touch. */
      clearBtn.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' || e.key === ' ') {
          e.stopPropagation();
          return;
        }
        if (!dropdown.classList.contains('open')) return;
        if (e.key === 'ArrowDown' || e.key === 'ArrowUp' ||
            e.key === 'Home' || e.key === 'End') {
          e.preventDefault();
          e.stopPropagation();
          handleChromeAwareNav(e.key);
        } else if (e.key === 'Escape' || e.key === 'Tab') {
          e.stopPropagation();
          closeAndReturnFocus();
        }
      });
      clearBtn.addEventListener('focus', function () {
        var idx = chromeItems().indexOf(clearBtn);
        if (idx >= 0) {
          optionNav.clear();
          optionOverflowTip.hide();
          chromeIndex = idx;
        }
      });
      clearBtn.addEventListener('blur', function () {
        chromeIndex = -1;
      });
    }

    if (searchIn) {
      searchIn.addEventListener('input', debouncedSearch);
    }

    /* Destroy (lifecycle teardown) */
    function destroy() {
      detachScrollCue(dropdown, optionsBox);
      if (wrap._gtScrollHandler) {
        window.removeEventListener('scroll', wrap._gtScrollHandler, true);
        window.removeEventListener('resize', wrap._gtScrollHandler);
        wrap._gtScrollHandler = null;
      }
      close();
      overflowTip.destroy();
      optionOverflowTip.destroy();
      teleportClose(wrap, dropdown);
      wrap._gtDropdown = null;
      wrap._gt = null;
      wrap._gtSelectInit = false;
    }

    /* Initial UI sync */
    syncSearchVisibility();
    syncUI();

    /* Emit initial value to Shiny */
    if (window.Shiny && window.Shiny.setInputValue) {
      Shiny.setInputValue(inputId, state.selected, { priority: 'deferred' });
      Shiny.setInputValue(inputId + '_open', false, { priority: 'deferred' });
      Shiny.setInputValue(inputId + '_ready', true, { priority: 'deferred' });
    }

    /* Public controller */
    wrap._gt = {
      kind: 'single',
      getValue: getValue,
      setValue: function (v, opts) {
        setValue(v, opts);
      },
      setChoices: function (choices, opts) {
        setChoices(choices, opts);
      },
      getStyle: function () {
        return currentStyle;
      },
      setStyle: function (s, opts) {
        if (STYLES.indexOf(s) === -1) return;
        /* opts is accepted for controller-interface symmetry. A single select
           has no separate _style input, so style changes remain visual-only. */
        STYLES.forEach(function (st) { wrap.classList.remove('style-' + st); dropdown.classList.remove('style-' + st); });
        wrap.classList.add('style-' + s);
        dropdown.classList.add('style-' + s);
        currentStyle = s;
        syncUI();
      },
      setShape: function (sh) {
        var square = (sh === 'square');
        wrap.classList.toggle('shape-square', square);
        if (dropdown) dropdown.classList.toggle('shape-square', square);
      },
      setDisabledChoices: function (vals) {
        var disabled = new Set(asValueArray(vals));
        disabledValues = disabled;
        state.choices.forEach(function (ch) {
          ch.disabled = disabled.has(ch.value);
        });
        Array.from(dropdown.querySelectorAll('.gt-gs-option')).forEach(function (el) {
          var off = disabled.has(el.getAttribute('data-value'));
          el.classList.toggle('disabled', off);
          if (off) el.setAttribute('aria-disabled', 'true');
          else el.removeAttribute('aria-disabled');
        });
        syncUI();
      },
      setDisabled: function (d) {
        var off = !!d;
        wrap.classList.toggle('gt-disabled', off);
        if (off) close();
        if (trigger) {
          trigger.setAttribute('tabindex', off ? '-1' : '0');
          if (off) trigger.setAttribute('aria-disabled', 'true');
          else trigger.removeAttribute('aria-disabled');
        }
      },
      setSearch: function (mode, threshold) {
        if (mode) searchMode = mode;
        if (typeof threshold === 'number') searchThreshold = threshold;
        syncSearchVisibility();
        syncUI();
      },
      setAppearance: function (data) {
        updateSelectAppearance(wrap, dropdown, trigger, data);
      },
      clear: function (opts) {
        setValue(null, opts);
      },
      close: close,
      destroy: destroy,
      commitSelection: commitSelection
    };
  }

  /* MULTI-SELECT ENGINE */
  function initMultiSelect(wrap) {
    if (wrap._gtMultiInit) return;
    wrap._gtMultiInit = true;

    var inputId = wrap.getAttribute('data-input-id');
    var placeholder = wrap.getAttribute('data-placeholder') || 'Filter by Category';
    var allLabel = wrap.getAttribute('data-all-label') || 'All categories';
    var noMatchesText = wrap.hasAttribute('data-no-matches-text')
      ? wrap.getAttribute('data-no-matches-text')
      : 'No matches';
    var serverMode = parseBoolAttr(wrap, 'data-server');
    var serverMinChars = parseIntAttr(wrap, 'data-server-min-chars', 0);
    var searchMode = wrap.getAttribute('data-searchable') || 'always';
    var searchThreshold = parseIntAttr(wrap, 'data-search-threshold', 15);
    var selectionDisplay = wrap.getAttribute('data-selection-display') || 'auto';
    var selectionMaxItems = parseIntAttr(wrap, 'data-selection-max-items', 2);

    /* DOM refs */
    var trigger = wrap.querySelector('.gt-ms-trigger');
    var dropdown = wrap.querySelector('.gt-ms-dropdown');
    var allRow = wrap.querySelector('.gt-ms-all');
    var badge = wrap.querySelector('.gt-ms-badge');
    var labelEl = wrap.querySelector('[id$="-label"]');
    var countEl = wrap.querySelector('.gt-ms-count');
    var clearBtn = wrap.querySelector('.gt-ms-clear');
    var searchIn = wrap.querySelector('input[type="text"]');
    var searchWrap = wrap.querySelector('.gt-ms-search');
    var styleBtns = Array.from(wrap.querySelectorAll('.gt-style-btn'));
    var optionsBox = wrap.querySelector('[id$="-options"]') || wrap;

    wrap._gtDropdown = dropdown;
    var optionOverflowTip = createOptionOverflowTooltip(
      dropdown,
      inputId + '-option-overflow-tooltip',
      wrap.getAttribute('data-overflow-tooltip') || 'auto'
    );

    var STYLES = ['check-only', 'checkbox', 'filled'];
    var currentStyle = 'checkbox';
    STYLES.forEach(function (s) {
      if (wrap.classList.contains('style-' + s)) currentStyle = s;
    });

    /* Capture check SVG template */
    var checkTemplate = wrap.querySelector('.gt-ms-check');
    var checkHtml = checkTemplate ? checkTemplate.innerHTML : '';

    /* Add scroll class */
    if (optionsBox) optionsBox.classList.add('gt-ms-options-scroll');
    dropdown._gtOwner = wrap;
    attachScrollCue(dropdown, optionsBox);

    var statusRow = document.createElement('div');
    statusRow.className = 'gt-select-status hidden';
    statusRow.setAttribute('role', 'status');
    statusRow.setAttribute('aria-live', 'polite');

    /* Internal state */
    var state = {
      choices: [],          // [{label, value, hidden, hue, _labelLower}]
      selected: new Set(),  // Set of value strings
      total: parseIntAttr(wrap, 'data-server-total', null),
      loading: false,
      query: ''
    };
    /* Choice pages can be replaced independently of constructor settings. */
    var disabledValues = new Set(parseJsonArrayAttr(wrap, 'data-disabled-values'));
    var hueByValue = new Map();
    try {
      var initialHues = JSON.parse(wrap.getAttribute('data-hues') || '{}');
      Object.keys(initialHues).forEach(function (value) {
        var hue = Number(initialHues[value]);
        if (isFinite(hue)) hueByValue.set(value, hue);
      });
    } catch (e) { /* Initial rows still provide their own hues. */ }

    /* Value -> choice index for patchVisibility(): without it, every search
       keystroke scans all choices for every visible row (O(n^2)). Rebuilt
       whenever state.choices is replaced; first occurrence wins, matching
       the old linear scan on duplicate values. */
    var choiceByValue = new Map();
    function rebuildChoiceIndex() {
      choiceByValue = new Map();
      state.choices.forEach(function (ch) {
        if (!choiceByValue.has(ch.value)) choiceByValue.set(ch.value, ch);
      });
    }

    /* Read initial state from R-generated DOM */
    Array.from(wrap.querySelectorAll('.gt-ms-option')).forEach(function (el) {
      var value = el.getAttribute('data-value');
      var span = el.querySelector('span');
      var label = span ? span.textContent : value;
      var hue = parseInt(el.style.getPropertyValue('--opt-hue'), 10);
      if (isNaN(hue)) hue = 210;

      state.choices.push({
        label: label,
        value: value,
        hidden: false,
        disabled: el.classList.contains('disabled'),
        group: el.getAttribute('data-group') || '',
        hue: hue,
        _labelLower: label.toLowerCase(),
        _valueLower: value.toLowerCase()
      });
      if (el.classList.contains('disabled')) disabledValues.add(value);
      hueByValue.set(value, hue);

      if (el.classList.contains('checked')) {
        state.selected.add(value);
      }

      bindOption(el);
    });
    rebuildChoiceIndex();

    parseJsonArrayAttr(wrap, 'data-selected-values').forEach(function (v) {
      state.selected.add(v);
    });

    var optionNav = createOptionNavigator(
      dropdown,
      '.gt-ms-option',
      function () { return searchEnabled() && searchIn ? searchIn : trigger; },
      inputId + '-option'
    );

    function moveOptionAndReveal(where) {
      var option = optionNav.move(where);
      optionOverflowTip.enter(option);
      return option;
    }

    /* Chrome-row keyboard navigation. The chrome rows are real buttons, but
       they are not Tab stops: Tab closes the dropdown and exits, per the
       combobox pattern, so arrow keys carry chrome navigation instead.
       Options (DOM order, skipping hidden/disabled) and chrome rows (DOM
       order: style switcher, select-all, clear; skipping hidden) form one
       cycle in both directions, matching the option navigator's existing
       wrap behavior. chromeIndex is -1 while navigation sits on options.
       The focus/blur listeners on the chrome buttons keep chromeIndex in
       step when a row is reached by mouse/touch. */
    var chromeIndex = -1;

    function chromeItems() {
      var items = [];
      styleBtns.forEach(function (btn) {
        if (btn.offsetParent !== null) items.push(btn);
      });
      if (allRow && allRow.offsetParent !== null) items.push(allRow);
      if (clearBtn && clearBtn.offsetParent !== null) items.push(clearBtn);
      return items;
    }

    function focusOwnerElement() {
      return (searchEnabled() && searchIn) ? searchIn : trigger;
    }

    function enterChrome(index) {
      var items = chromeItems();
      if (!items.length) return;
      index = ((index % items.length) + items.length) % items.length;
      optionNav.clear();
      optionOverflowTip.hide();
      chromeIndex = index;
      items[index].focus();
    }

    function exitChrome(where) {
      chromeIndex = -1;
      var owner = focusOwnerElement();
      if (owner) owner.focus();
      moveOptionAndReveal(where);
    }

    function handleChromeAwareNav(key) {
      var items = chromeItems();
      if (chromeIndex >= 0 && !items.length) chromeIndex = -1;
      if (chromeIndex >= 0) {
        if (key === 'Home') { enterChrome(0); return; }
        if (key === 'End') { enterChrome(items.length - 1); return; }
        if (key === 'ArrowDown') {
          if (chromeIndex < items.length - 1) enterChrome(chromeIndex + 1);
          else exitChrome('first');
          return;
        }
        if (chromeIndex > 0) enterChrome(chromeIndex - 1);
        else exitChrome('last');
        return;
      }
      if (!items.length) {
        if (key === 'Home') moveOptionAndReveal('first');
        else if (key === 'End') moveOptionAndReveal('last');
        else moveOptionAndReveal(key === 'ArrowDown' ? 1 : -1);
        return;
      }
      var before = optionNav.current();
      var opts = optionNav.options();
      if (key === 'Home') { moveOptionAndReveal('first'); return; }
      if (key === 'End') { moveOptionAndReveal('last'); return; }
      if (key === 'ArrowDown' && before && opts.length &&
          before === opts[opts.length - 1]) {
        enterChrome(0);
        return;
      }
      if (key === 'ArrowUp' && before && opts.length && before === opts[0]) {
        enterChrome(items.length - 1);
        return;
      }
      moveOptionAndReveal(key === 'ArrowDown' ? 1 : -1);
    }

    /* State readers */
    function getValue() {
      /* Return in choice order, not Set insertion order */
      var out = [];
      var seen = new Set();
      state.choices.forEach(function (ch) {
        if (state.selected.has(ch.value)) {
          out.push(ch.value);
          seen.add(ch.value);
        }
      });
      state.selected.forEach(function (v) {
        if (!seen.has(v)) out.push(v);
      });
      return out;
    }

    function visibleChoices() {
      return state.choices.filter(function (ch) { return !ch.hidden; });
    }

    /* The select-all toggle scope: enabled AND visible. syncUI(),
       applySearchNow(), and the select-all click handler must all use this
       one scope, or the indicator disagrees with the click: a disabled
       choice counted in the indicator but skipped by the click makes the
       indicator read "partial" while the click clears everything. */
    function selectableVisibleChoices() {
      return state.choices.filter(function (ch) {
        return !ch.hidden && !ch.disabled;
      });
    }

    function searchEnabled() {
      var total = state.total === null ? state.choices.length : state.total;
      return searchMode === 'always' || (searchMode === 'auto' && total >= searchThreshold);
    }

    function syncSearchVisibility() {
      var enabled = searchEnabled();
      if (searchWrap) searchWrap.classList.toggle('hidden', !enabled);
      if (searchIn) {
        searchIn.disabled = !enabled;
        searchIn.setAttribute('aria-hidden', enabled ? 'false' : 'true');
      }
      if (!enabled && state.query) {
        state.query = '';
        if (searchIn) searchIn.value = '';
        state.choices.forEach(function (ch) { ch.hidden = false; });
        patchVisibility();
        optionNav.prepare();
      }
    }

    function selectedLabels() {
      var out = [];
      state.choices.forEach(function (ch) {
        if (state.selected.has(ch.value)) out.push(ch.label);
      });
      return out;
    }

    function selectionLabel(total) {
      var n = state.selected.size;
      if (n === 0) return placeholder;
      if (total > 0 && n === total) return allLabel;
      if (selectionDisplay === 'count') return n + ' selected';

      var labels = selectedLabels();
      if (selectionDisplay === 'labels') {
        return labels.length === n ? labels.join(', ') : n + ' selected';
      }
      if (selectionDisplay === 'summary') {
        var shown = labels.slice(0, selectionMaxItems);
        var extra = n - shown.length;
        if (!shown.length) return n + ' selected';
        return shown.join(', ') + (extra > 0 ? ' +' + extra : '');
      }
      if (n === 1) return labels.length ? labels[0] : '1 selected';
      return 'Multiple selection';
    }

    function overflowLabel(total) {
      var visible = selectionLabel(total);
      var n = state.selected.size;
      if (n === 0 || (total > 0 && n === total)) return visible;
      if (selectionDisplay !== 'summary' && selectionDisplay !== 'labels') return visible;
      var labels = selectedLabels();
      return labels.length === n && labels.length ? labels.join(', ') : visible;
    }

    function setStatus(text, active, loading) {
      statusRow.textContent = text || '';
      statusRow.classList.toggle('hidden', !active);
      statusRow.classList.toggle('loading', !!loading);
      if (active && optionsBox && statusRow.parentNode !== optionsBox) {
        optionsBox.appendChild(statusRow);
      }
    }

    function updateStatus() {
      if (state.loading) {
        setStatus('Searching...', true, true);
      } else if (visibleChoices().length === 0) {
        setStatus(noMatchesText, true, false);
      } else {
        setStatus('', false, false);
      }
    }

    /* DOM patching */
    function patchOptionClasses() {
      Array.from(dropdown.querySelectorAll('.gt-ms-option')).forEach(function (el) {
        var v = el.getAttribute('data-value');
        var isSelected = state.selected.has(v);
        el.classList.toggle('checked', isSelected);
        el.setAttribute('aria-selected', isSelected ? 'true' : 'false');
      });
    }

    function patchVisibility() {
      Array.from(dropdown.querySelectorAll('.gt-ms-option')).forEach(function (el) {
        var v = el.getAttribute('data-value');
        var ch = choiceByValue.get(v);
        if (ch) el.classList.toggle('hidden', ch.hidden);
      });
      syncOptgroupHeaders(optionsBox);
    }

    /* syncUI: visual-only update */
    function syncUI() {
      var total = state.total === null ? state.choices.length : state.total;
      var selCount = state.selected.size;
      var visChoices = selectableVisibleChoices();
      var vis = visChoices.length;
      var visSel = visChoices.filter(function (ch) {
        return state.selected.has(ch.value);
      }).length;

      /* All row */
      if (allRow) {
        allRow.classList.remove('checked', 'indeterminate');
        if (visSel > 0 && visSel === vis) {
          allRow.classList.add('checked');
        } else if (visSel > 0) {
          allRow.classList.add('indeterminate');
        }
        allRow.setAttribute('aria-checked', vis > 0 && visSel === vis ? 'true' : (visSel > 0 ? 'mixed' : 'false'));
      }

      /* Badge */
      if (badge) {
        badge.textContent = selCount;
        badge.classList.toggle('hidden', selCount < 2 || selCount === total);
      }

      /* Count */
      if (countEl) {
        countEl.textContent = selCount + ' / ' + total + ' selected';
      }

      if (labelEl) {
        labelEl.textContent = selectionLabel(total);
        trigger.setAttribute('aria-label', overflowLabel(total));
      }
      optionOverflowTip.hide();

      patchOptionClasses();
      syncSearchVisibility();
      updateStatus();
      renderTags();
    }

    /* commitSelection: notify Shiny */
    function commitSelection() {
      triggerShinyChange(wrap);
      if (window.Shiny) {
        Shiny.setInputValue(inputId, getValue(), { priority: 'event' });
        Shiny.setInputValue(inputId + '_style', currentStyle, { priority: 'event' });
      }
    }

    /* renderTags: reads from state, not DOM */
    function renderTags() {
      var tagPanes = document.querySelectorAll(attrEquals('data-tags-for', inputId));
      if (tagPanes.length === 0) return;

      tagPanes.forEach(function (pane) {
        pane.innerHTML = '';

        if (state.selected.size === 0) {
          pane.innerHTML = '<span class="gt-no-filters">No filters active</span>';
          return;
        }

        state.choices.forEach(function (ch) {
          if (!state.selected.has(ch.value)) return;

          var tag = document.createElement('div');
          tag.className = 'gt-filter-tag';

          if (currentStyle === 'filled') {
            tag.style.background = 'hsla(' + ch.hue + ',65%,50%,0.18)';
            tag.style.borderColor = 'hsla(' + ch.hue + ',65%,60%,0.35)';
            tag.style.color = 'hsl(' + ch.hue + ',80%,78%)';
          }

          tag.innerHTML =
            escapeHtml(ch.label) +
            '<span class="gt-remove-tag" data-value="' + escapeHtml(ch.value) + '">&times;</span>';

          var remove = tag.querySelector('.gt-remove-tag');
          if (remove) {
            remove.addEventListener('click', function () {
              state.selected.delete(ch.value);
              syncUI();
              commitSelection();
            });
          }

          pane.appendChild(tag);
        });
      });
    }

    /* setValue with opts */
    function setValue(vals, opts) {
      opts = opts || {};
      var doNotify = opts.notify !== false;
      var preserveMissingSel = opts.preserveMissingSelection === true;
      var arr = Array.isArray(vals) ? vals.map(String) : [];

      state.selected = new Set();
      var validValues = new Set(state.choices.map(function (ch) { return ch.value; }));

      arr.forEach(function (v) {
        if (validValues.has(v) || preserveMissingSel) state.selected.add(v);
      });

      syncUI();
      if (doNotify) commitSelection();
    }

    /* Option click binding */
    function bindOption(opt) {
      if (!opt || opt._gtBound) return;
      opt._gtBound = true;

      opt.addEventListener('mouseenter', function () {
        optionOverflowTip.enter(opt);
        if (!opt.classList.contains('disabled')) optionNav.set(opt);
      });
      opt.addEventListener('mouseleave', function () {
        optionOverflowTip.leave(opt);
      });
      opt.addEventListener('click', function () {
        if (opt.classList.contains('disabled')) return;
        var v = opt.getAttribute('data-value');
        if (state.selected.has(v)) {
          state.selected.delete(v);
        } else {
          state.selected.add(v);
        }
        syncUI();
        commitSelection();
      });
    }

    /* Build a single option DOM node */
    function buildOptionNode(ch) {
      var row = document.createElement('div');
      row.className = 'gt-ms-option';
      row.setAttribute('data-value', ch.value);
      row.setAttribute('role', 'option');
      row.setAttribute('aria-selected', state.selected.has(ch.value) ? 'true' : 'false');
      row.style.setProperty('--opt-hue', String(ch.hue));

      if (state.selected.has(ch.value)) {
        row.className += ' checked';
      }
      if (ch.disabled) {
        row.classList.add('disabled');
        row.setAttribute('aria-disabled', 'true');
      }
      if (ch.group) row.setAttribute('data-group', ch.group);

      row.innerHTML =
        '<div class="gt-ms-check">' + checkHtml + '</div>' +
        '<span>' + escapeHtml(ch.label) + '</span>';

      bindOption(row);
      return row;
    }

    /* setChoices: rebuild from state */
    function setChoices(choices, opts) {
      opts = opts || {};
      var preserveSel = opts.preserveSelection !== false;
      var preserveMissingSel = opts.preserveMissingSelection === true;
      var doNotify = opts.notify !== false;
      var total = typeof opts.total === 'number' ? opts.total : null;

      var oldSelected = preserveSel ? new Set(state.selected) : new Set();
      choices = asChoiceArray(choices);
      state.loading = false;
      /* The guard timer belongs to the request that armed it. Only the
         response to that request, or a non-server update carrying no
         sequence, may disarm it; a stale response must leave the latest
         request's guard armed. */
      if (state.searchTimeoutId &&
          (opts.seq === undefined || opts.seq === state.searchTimerSeq)) {
        clearTimeout(state.searchTimeoutId);
        state.searchTimeoutId = null;
        state.searchTimerSeq = null;
      }

      /* Update state */
      var n = choices.length;
      state.choices = choices.map(function (ch, i) {
        var value = String(ch.value);
        if (typeof ch.disabled === 'boolean') {
          if (ch.disabled) disabledValues.add(value);
          else disabledValues.delete(value);
        }
        var hue = hueByValue.has(value) ? hueByValue.get(value) :
          (typeof ch.hue === 'number' ? ch.hue :
            Math.round((200 + 360 * i / Math.max(1, n)) % 360));
        hueByValue.set(value, hue);
        return {
          label: String(ch.label),
          value: value,
          hidden: false,
          disabled: disabledValues.has(value),
          group: ch.group ? String(ch.group) : '',
          hue: hue,
          _labelLower: String(ch.label).toLowerCase(),
          _valueLower: String(ch.value).toLowerCase()
        };
      });
      state.total = total === null ? state.choices.length : total;
      rebuildChoiceIndex();

      /* Intersect selection */
      var newValues = new Set(state.choices.map(function (ch) { return ch.value; }));
      state.selected = new Set();
      oldSelected.forEach(function (v) {
        if (newValues.has(v) || preserveMissingSel) state.selected.add(v);
      });

      /* Rebuild DOM using fragment */
      var frag = document.createDocumentFragment();
      var prevGroup = '';
      state.choices.forEach(function (ch) {
        if (ch.group && ch.group !== prevGroup) {
          frag.appendChild(buildOptgroupNode(ch.group, 'gt-ms-optgroup'));
        }
        prevGroup = ch.group || '';
        frag.appendChild(buildOptionNode(ch));
      });
      optionsBox.innerHTML = '';
      optionsBox.appendChild(frag);
      optionsBox.appendChild(statusRow);
      optionNav.prepare();
      syncSearchVisibility();

      /* Re-apply search if active */
      if (!serverMode && state.query) {
        applySearchNow(state.query);
      } else {
        syncOptgroupHeaders(optionsBox);
      }

      syncUI();
      if (doNotify) commitSelection();
    }

    /* Search (debounced) */
    function applySearchNow(q) {
      var qq = (q || '').toLowerCase().trim();
      state.query = qq;

      state.choices.forEach(function (ch) {
        ch.hidden = qq !== '' && ch._labelLower.indexOf(qq) === -1 && ch._valueLower.indexOf(qq) === -1;
      });

      patchVisibility();
      optionNav.prepare();
      /* Update allRow and counts without notifying Shiny */
      var visChoices = selectableVisibleChoices();
      var vis = visChoices.length;
      var visSel = visChoices.filter(function (ch) {
        return state.selected.has(ch.value);
      }).length;

      if (allRow) {
        allRow.classList.remove('checked', 'indeterminate');
        if (visSel > 0 && visSel === vis) {
          allRow.classList.add('checked');
        } else if (visSel > 0) {
          allRow.classList.add('indeterminate');
        }
        allRow.setAttribute('aria-checked', vis > 0 && visSel === vis ? 'true' : (visSel > 0 ? 'mixed' : 'false'));
      }
      updateStatus();
    }

    function sendServerSearch(q) {
      var query = (q || '').trim();
      state.query = query.toLowerCase();
      if (!window.Shiny || !window.Shiny.setInputValue) return;
      if (query.length < serverMinChars) query = '';
      state.loading = true;
      updateStatus();
      if (state.searchTimeoutId) clearTimeout(state.searchTimeoutId);
      /* A response normally lands in milliseconds. If none arrives, the
         "Searching..." status must not stick forever (e.g. the session
         stopped responding). Clearing here is benign: the latest
         response still applies through setChoices(), and a stale one is
         dropped by the message handler. */
      state.searchTimeoutId = setTimeout(function () {
        state.searchTimeoutId = null;
        state.searchTimerSeq = null;
        if (state.loading) {
          state.loading = false;
          updateStatus();
        }
      }, 10000);
      Shiny.setInputValue(inputId + '_search', {
        query: query,
        seq: ++serverSearchSeq
      }, { priority: 'event' });
      wrap._gtServerSeqIssued = serverSearchSeq;
      state.searchTimerSeq = serverSearchSeq;
    }

    var debouncedSearch = debounce(function () {
      if (serverMode) sendServerSearch(searchIn ? searchIn.value : '');
      else applySearchNow(searchIn ? searchIn.value : '');
    }, 75);

    /* Position the dropdown below the trigger
       Uses document-space coordinates (viewport + scrollY) to match
       position:absolute on the body-appended teleported element. */
    function positionDropdown() {
      positionTeleportedDropdown(trigger, wrap, dropdown);
    }

    var openedAt = 0;
    var openFrame = null;
    var focusTimer = null;

    /* Open / Close */
    function open() {
      hideAllOverflowTooltips();
      /* A pending close teleport (panel still retracting under <body>) must
         not yank the panel back mid-reopen. */
      cancelPendingTeleportClose(dropdown);
      optionOverflowTip.hide();
      closeAllDropdowns(wrap);
      wrap.classList.add('gt-layer-active');
      teleportOpen(wrap, dropdown);
      openFrame = requestAnimationFrame(function () {
        openFrame = null;
        if (!wrap.classList.contains('gt-layer-active')) return;
        positionDropdown();
        dropdown.classList.add('open');
        trigger.classList.add('open');
        trigger.setAttribute('aria-expanded', 'true');
        /* Keep focus behind the visible opening frame, including under a
           Bootstrap focus trap on a busy browser. */
        focusTimer = setTimeout(function () {
          focusTimer = null;
          if (!wrap.classList.contains('gt-layer-active')) return;
          optionNav.move('current');
          updateScrollCue(dropdown);
          if (searchEnabled() && searchIn) searchIn.focus({preventScroll:true});
        }, 100);
      });
      setDropdownOpenState(wrap, inputId, true);
      openedAt = Date.now();
    }

    function close() {
      if (openFrame !== null) {
        cancelAnimationFrame(openFrame);
        openFrame = null;
      }
      if (focusTimer !== null) {
        clearTimeout(focusTimer);
        focusTimer = null;
      }
      wrap.classList.remove('gt-layer-active');
      optionOverflowTip.hide();
      dropdown.classList.remove('open');
      trigger.classList.remove('open');
      trigger.setAttribute('aria-expanded', 'false');
      /* Keep the panel teleported while it retracts; teleportClose() runs
         on the transform transitionend (or a fallback timeout), not here.
         Moving it now would collapse it instantly with no visible retract. */
      scheduleTeleportClose(wrap, dropdown);
      setDropdownOpenState(wrap, inputId, false);
      optionNav.clear();
      chromeIndex = -1;
    }

    function closeAndReturnFocus() {
      if (dropdown.classList.contains('open')) {
        close();
        trigger.focus();
      }
    }

    /* Event listeners */
    trigger.addEventListener('click', function (e) {
      e.stopPropagation();
      if (dropdown.classList.contains('open')) {
        /* Ignore close triggers within 500 ms of opening - prevents synthetic
           re-fires from focus changes (e.g. bs4Dash / AdminLTE environments) */
        if (Date.now() - openedAt < 500) return;
        close();
      } else {
        open();
      }
    });

    trigger.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        if (dropdown.classList.contains('open')) closeAndReturnFocus();
        else open();
      } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp' ||
                 e.key === 'Home' || e.key === 'End') {
        e.preventDefault();
        if (!dropdown.classList.contains('open')) open();
        setTimeout(function () {
          handleChromeAwareNav(e.key);
        }, 110);
      } else if (e.key === 'Escape' || e.key === 'Tab') {
        closeAndReturnFocus();
      }
    });

    dropdown.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp' ||
          e.key === 'Home' || e.key === 'End') {
        e.preventDefault();
        handleChromeAwareNav(e.key);
      } else if (e.key === 'Enter' || e.key === ' ') {
        var option = optionNav.current();
        if (option) {
          e.preventDefault();
          option.click();
        }
      } else if (e.key === 'Escape' || e.key === 'Tab') {
        closeAndReturnFocus();
      }
    });

    /* Reposition on scroll/resize while open. Resize follows the trigger
       instead of closing: mobile URL-bar show/hide and the on-screen
       keyboard both fire resize, and closing there strands the user mid-task.
       Only close when the trigger is detached or has no layout box. */
    wrap._gtScrollHandler = function (e) {
      if (!dropdown.classList.contains('open')) return;
      if (e && e.target === optionsBox) return;
      if (e && e.type === 'resize') {
        var r = trigger.getBoundingClientRect();
        if (!document.contains(trigger) || (r.width === 0 && r.height === 0)) {
          close();
          return;
        }
      }
      positionDropdown();
    };
    window.addEventListener('scroll', wrap._gtScrollHandler, true);
    window.addEventListener('resize', wrap._gtScrollHandler);

    styleBtns.forEach(function (btn) {
      btn.addEventListener('click', function () {
        var s = btn.getAttribute('data-style');
        if (s === currentStyle || STYLES.indexOf(s) === -1) return;

        styleBtns.forEach(function (b) { b.classList.remove('active'); });
        btn.classList.add('active');
        styleBtns.forEach(function (b) {
          b.setAttribute('aria-pressed', b === btn ? 'true' : 'false');
        });

        STYLES.forEach(function (st) { wrap.classList.remove('style-' + st); dropdown.classList.remove('style-' + st); });
        wrap.classList.add('style-' + s);
        dropdown.classList.add('style-' + s);
        currentStyle = s;

        syncUI();
        commitSelection();
      });
    });

    if (allRow) {
      allRow.addEventListener('click', function () {
        /* Select-all only ever acts on enabled, visible options: the
           shared selectableVisibleChoices() scope, same as the indicator. */
        var vis = selectableVisibleChoices();
        var anyUnchecked = vis.some(function (ch) { return !state.selected.has(ch.value); });

        vis.forEach(function (ch) {
          if (anyUnchecked) {
            state.selected.add(ch.value);
          } else {
            state.selected.delete(ch.value);
          }
        });

        syncUI();
        commitSelection();
      });
    }

    if (clearBtn) {
      clearBtn.addEventListener('click', function () {
        state.selected = new Set();
        syncUI();
        commitSelection();
      });
    }

    /* Keep chrome navigation state in step with DOM focus: a mouse or touch
       tap on a chrome row puts focus there without going through arrow
       navigation, and leaving it must drop chrome mode. The dropdown
       handler covers arrows/Escape/Tab for these buttons (they live inside
       the dropdown), so only focus/blur sync is needed here. */
    var allChromeButtons = styleBtns.slice();
    if (allRow) allChromeButtons.push(allRow);
    if (clearBtn) allChromeButtons.push(clearBtn);
    allChromeButtons.forEach(function (btn) {
      btn.addEventListener('focus', function () {
        var idx = chromeItems().indexOf(btn);
        if (idx >= 0) {
          optionNav.clear();
          optionOverflowTip.hide();
          chromeIndex = idx;
        }
      });
      btn.addEventListener('blur', function () {
        chromeIndex = -1;
      });
    });

    if (searchIn) {
      searchIn.addEventListener('input', debouncedSearch);
    }

    /* Destroy (lifecycle teardown) */
    function destroy() {
      detachScrollCue(dropdown, optionsBox);
      if (wrap._gtScrollHandler) {
        window.removeEventListener('scroll', wrap._gtScrollHandler, true);
        window.removeEventListener('resize', wrap._gtScrollHandler);
        wrap._gtScrollHandler = null;
      }
      close();
      optionOverflowTip.destroy();
      teleportClose(wrap, dropdown);
      wrap._gtDropdown = null;
      wrap._gt = null;
      wrap._gtMultiInit = false;
    }

    /* Initial sync */
    syncSearchVisibility();
    syncUI();

    /* Emit initial value to Shiny */
    if (window.Shiny && window.Shiny.setInputValue) {
      Shiny.setInputValue(inputId, getValue(), { priority: 'deferred' });
      Shiny.setInputValue(inputId + '_style', currentStyle, { priority: 'deferred' });
      Shiny.setInputValue(inputId + '_open', false, { priority: 'deferred' });
      Shiny.setInputValue(inputId + '_ready', true, { priority: 'deferred' });
    }

    /* Public controller */
    wrap._gt = {
      kind: 'multi',
      getValue: getValue,
      setValue: function (vals, opts) {
        setValue(Array.isArray(vals) ? vals : [], opts);
      },
      setChoices: function (choices, opts) {
        setChoices(choices, opts);
      },
      getStyle: function () {
        return currentStyle;
      },
      setStyle: function (s, opts) {
        opts = opts || {};
        if (STYLES.indexOf(s) === -1) return;

        styleBtns.forEach(function (b) {
          b.classList.toggle('active', b.getAttribute('data-style') === s);
          b.setAttribute('aria-pressed', b.getAttribute('data-style') === s ? 'true' : 'false');
        });

        STYLES.forEach(function (st) { wrap.classList.remove('style-' + st); dropdown.classList.remove('style-' + st); });
        wrap.classList.add('style-' + s);
        dropdown.classList.add('style-' + s);
        currentStyle = s;

        syncUI();
        if (opts.notify !== false) commitSelection();
      },
      setShape: function (sh) {
        var square = (sh === 'square');
        wrap.classList.toggle('shape-square', square);
        if (dropdown) dropdown.classList.toggle('shape-square', square);
      },
      setDisabledChoices: function (vals) {
        var disabled = new Set(asValueArray(vals));
        disabledValues = disabled;
        state.choices.forEach(function (ch) {
          ch.disabled = disabled.has(ch.value);
        });
        Array.from(dropdown.querySelectorAll('.gt-ms-option')).forEach(function (el) {
          var off = disabled.has(el.getAttribute('data-value'));
          el.classList.toggle('disabled', off);
          if (off) el.setAttribute('aria-disabled', 'true');
          else el.removeAttribute('aria-disabled');
        });
        syncUI();
      },
      setDisabled: function (d) {
        var off = !!d;
        wrap.classList.toggle('gt-disabled', off);
        if (off) close();
        if (trigger) {
          trigger.setAttribute('tabindex', off ? '-1' : '0');
          if (off) trigger.setAttribute('aria-disabled', 'true');
          else trigger.removeAttribute('aria-disabled');
        }
      },
      setSearch: function (mode, threshold) {
        if (mode) searchMode = mode;
        if (typeof threshold === 'number') searchThreshold = threshold;
        syncSearchVisibility();
        syncUI();
      },
      setSelectionDisplay: function (mode, maxItems) {
        if (mode) selectionDisplay = mode;
        if (typeof maxItems === 'number') selectionMaxItems = maxItems;
        syncUI();
      },
      setAppearance: function (data) {
        updateSelectAppearance(wrap, dropdown, trigger, data);
      },
      clear: function (opts) {
        setValue([], opts);
      },
      close: close,
      destroy: destroy,
      /* Expose for binding - stable reference, not the closure var */
      commitSelection: commitSelection
    };
  }

  function multiSelectSignature(ctrl) {
    return JSON.stringify({ value: ctrl.getValue(), style: ctrl.getStyle() });
  }

  function updateSelectAppearance(wrap, dropdown, trigger, data) {
    if (hasOwn(data, 'size')) {
      wrap.classList.remove('gt-size-sm', 'gt-size-lg');
      if (data.size !== 'md') wrap.classList.add('gt-size-' + data.size);
    }
    if (hasOwn(data, 'glass_strength')) {
      var strength = Number(data.glass_strength);
      wrap.classList.toggle('gt-refined-glass', strength !== 1);
      wrap.classList.toggle('gt-no-glass', strength === 0);
      if (strength === 1) wrap.style.removeProperty('--gt-glass-strength');
      else wrap.style.setProperty('--gt-glass-strength', String(strength));
    }
    if (hasOwn(data, 'dropdown_max_height')) {
      wrap.style.setProperty('--ms-dropdown-max-height', data.dropdown_max_height);
    }
    if (hasOwn(data, 'width')) {
      var field = wrap.closest('.gt-gs-field, .gt-ms-field');
      if (field) {
        field.style.width = data.width;
        field.style.maxWidth = '100%';
      }
      wrap.style.width = '100%';
      trigger.style.width = '100%';
    }
    if (hasOwn(data, 'tongue')) {
      wrap.classList.toggle('gt-no-tongue', !data.tongue);
    }
    /* An open panel may be portaled outside the field. Keep its variables,
       classes and position in sync with the resized trigger. */
    refreshPortalTheme(wrap, dropdown);
    if (dropdown.classList.contains('open') && wrap._gtScrollHandler) {
      wrap._gtScrollHandler();
    }
  }

  function applySingleSelectData(ctrl, data, el) {
    var shouldCommit = false;

    if (hasOwn(data, 'choices')) {
      ctrl.setChoices(data.choices || [], { notify: false });
      shouldCommit = true;
    }
    if (hasOwn(data, 'selected')) {
      var sel = data.selected;
      if (Array.isArray(sel)) sel = sel.length ? sel[0] : null;
      /* "" is an ordinary choice value, not "cleared": the cleared state
         is null (or an empty array from the R updater's character(0)). */
      ctrl.setValue(sel, { notify: false });
      shouldCommit = true;
    }
    if (hasOwn(data, 'style')) {
      ctrl.setStyle(data.style, { notify: false });
      shouldCommit = true;
    }
    if (hasOwn(data, 'shape') && typeof ctrl.setShape === 'function') {
      ctrl.setShape(data.shape);
    }
    if (hasOwn(data, 'disabled') && typeof ctrl.setDisabled === 'function') {
      ctrl.setDisabled(data.disabled);
    }
    if (hasOwn(data, 'disabled_choices') && typeof ctrl.setDisabledChoices === 'function') {
      ctrl.setDisabledChoices(data.disabled_choices);
    }
    if ((hasOwn(data, 'searchable') || hasOwn(data, 'search_threshold')) &&
        typeof ctrl.setSearch === 'function') {
      ctrl.setSearch(data.searchable, data.search_threshold);
    }
    if ((hasOwn(data, 'size') || hasOwn(data, 'glass_strength') ||
         hasOwn(data, 'dropdown_max_height') || hasOwn(data, 'width') ||
         hasOwn(data, 'tongue')) &&
        typeof ctrl.setAppearance === 'function') {
      ctrl.setAppearance(data);
    }
    if (hasOwn(data, 'close') && data.close && typeof ctrl.close === 'function') {
      ctrl.close();
    }

    if (shouldCommit && ctrl.commitSelection) ctrl.commitSelection();
    if (shouldCommit && el) triggerShinyChange(el);
  }

  function applyMultiSelectData(ctrl, data) {
    var before = multiSelectSignature(ctrl);
    var affectsValue = false;

    if (hasOwn(data, 'choices')) {
      ctrl.setChoices(data.choices || [], {
        notify: false,
        preserveSelection: data.preserve_selection !== false,
        preserveMissingSelection: data.drop_invalid === false
      });
      affectsValue = true;
    }
    if (hasOwn(data, 'selected')) {
      ctrl.setValue(asValueArray(data.selected), { notify: false });
      affectsValue = true;
    }
    if (hasOwn(data, 'style')) {
      ctrl.setStyle(data.style, { notify: false });
      affectsValue = true;
    }
    if (hasOwn(data, 'shape') && typeof ctrl.setShape === 'function') {
      ctrl.setShape(data.shape);
    }
    if (hasOwn(data, 'disabled') && typeof ctrl.setDisabled === 'function') {
      ctrl.setDisabled(data.disabled);
    }
    if (hasOwn(data, 'disabled_choices') && typeof ctrl.setDisabledChoices === 'function') {
      ctrl.setDisabledChoices(data.disabled_choices);
    }
    if ((hasOwn(data, 'searchable') || hasOwn(data, 'search_threshold')) &&
        typeof ctrl.setSearch === 'function') {
      ctrl.setSearch(data.searchable, data.search_threshold);
    }
    if ((hasOwn(data, 'selection_display') || hasOwn(data, 'selection_max_items')) &&
        typeof ctrl.setSelectionDisplay === 'function') {
      ctrl.setSelectionDisplay(data.selection_display, data.selection_max_items);
    }
    if ((hasOwn(data, 'size') || hasOwn(data, 'glass_strength') ||
         hasOwn(data, 'dropdown_max_height') || hasOwn(data, 'width') ||
         hasOwn(data, 'tongue')) &&
        typeof ctrl.setAppearance === 'function') {
      ctrl.setAppearance(data);
    }
    if (hasOwn(data, 'close') && data.close && typeof ctrl.close === 'function') {
      ctrl.close();
    }

    var notify = data.notify || 'always';
    var changed = before !== multiSelectSignature(ctrl);
    if (affectsValue && notify !== 'never' && (notify === 'always' || changed)) {
      ctrl.commitSelection();
    }
  }

  /* SHINY INPUT BINDINGS */
  function registerBindings() {
    if (typeof Shiny === 'undefined' || !window.jQuery || registerBindings._done) return;
    registerBindings._done = true;

    var $ = window.jQuery;

    var glassTabsBinding = new Shiny.InputBinding();
    $.extend(glassTabsBinding, {
      find: function (scope) {
        return $(scope).find('.gt-navbar');
      },
      getId: function (el) {
        var ns = el.getAttribute('data-ns');
        return ns ? ns + '-active_tab' : null;
      },
      getValue: function (el) {
        if (!el._gtTabsInit || !el._gtActivate) initTabs(el);
        var activeLink = el.querySelector('.gt-tab-link.active');
        return activeLink ? activeLink.getAttribute('data-value') : null;
      },
      subscribe: function (el, callback) {
        if (!el._gtTabsInit || !el._gtActivate) initTabs(el);
        $(el).on('change.glasstabs', function () {
          callback();
        });
      },
      unsubscribe: function (el) {
        $(el).off('.glasstabs');
        destroyTabs(el);
      }
    });
    Shiny.inputBindings.register(glassTabsBinding, 'glasstabs.glassTabs');

    /* Single-select binding */
    var glassSelectBinding = new Shiny.InputBinding();
    $.extend(glassSelectBinding, {
      find: function (scope) {
        return $(scope).find('.gt-gs-wrap');
      },
      getId: function (el) {
        return el.getAttribute('data-input-id');
      },
      getValue: function (el) {
        var ctrl = ensureInit(el);
        return ctrl ? ctrl.getValue() : null;
      },
      subscribe: function (el, callback) {
        ensureInit(el);
        $(el).on('change.glasstabs', function () {
          callback();
        });
      },
      unsubscribe: function (el) {
        $(el).off('.glasstabs');
        if (el._gt && typeof el._gt.destroy === 'function') {
          el._gt.destroy();
        }
      },
      receiveMessage: function (el, data) {
        var ctrl = ensureInit(el);
        if (!ctrl) return;
        applySingleSelectData(ctrl, data || {}, el);
      }
    });
    Shiny.inputBindings.register(glassSelectBinding, 'glasstabs.glassSelect');

    /* Multi-select binding */
    var glassMultiSelectBinding = new Shiny.InputBinding();
    $.extend(glassMultiSelectBinding, {
      find: function (scope) {
        return $(scope).find('.gt-ms-wrap');
      },
      getId: function (el) {
        return el.getAttribute('data-input-id');
      },
      getValue: function (el) {
        var ctrl = ensureInit(el);
        return ctrl ? ctrl.getValue() : [];
      },
      subscribe: function (el, callback) {
        ensureInit(el);
        $(el).on('change.glasstabs', function () {
          callback();
        });
      },
      unsubscribe: function (el) {
        $(el).off('.glasstabs');
        if (el._gt && typeof el._gt.destroy === 'function') {
          el._gt.destroy();
        }
      },
      receiveMessage: function (el, data) {
        var ctrl = ensureInit(el);
        if (!ctrl) return;
        applyMultiSelectData(ctrl, data || {});
      }
    });
    Shiny.inputBindings.register(glassMultiSelectBinding, 'glasstabs.glassMultiSelect');
  }

  /* THEME AUTO-BRIDGE (theme = "auto")
     Containers carrying .theme-auto follow the Bootstrap 5 / bslib color
     mode: the structural .theme-light class is toggled from the nearest
     data-bs-theme attribute (CSS variables are handled by scoped <style>
     blocks emitted from R). */
  function syncAutoThemes() {
    document.querySelectorAll('.theme-auto, [data-gt-dark-selector]').forEach(function (el) {
      var selector = el.getAttribute('data-gt-dark-selector');
      var dark;
      if (selector && selector !== '[data-bs-theme="dark"]') {
        try { dark = !!el.closest(selector); } catch (error) { dark = false; }
      } else {
        var scope = el.closest('[data-bs-theme]');
        dark = !!scope && scope.getAttribute('data-bs-theme') === 'dark';
      }
      el.classList.toggle('theme-light', !dark);
      var dd = el._gtDropdown;
      if (dd && dd.parentNode !== el) refreshPortalTheme(el, dd);
    });
  }

  var themeAutoObserver = null;
  function watchAutoThemes() {
    if (themeAutoObserver || !window.MutationObserver) return;
    themeAutoObserver = new MutationObserver(function (mutations) {
      var custom = Array.from(document.querySelectorAll('[data-gt-dark-selector]'));
      if (mutations.some(function (m) {
        return m.attributeName === 'data-bs-theme' || custom.some(function (el) {
          return m.target !== el && m.target.contains(el);
        });
      })) syncAutoThemes();
    });
    themeAutoObserver.observe(document.documentElement, {
      attributes: true,
      subtree: true
    });
  }

  /* BOOT */
  var bootTimer = null;

  function scheduleBoot() {
    if (bootTimer !== null) return;
    bootTimer = setTimeout(function () {
      bootTimer = null;
      bootAll();
    }, 0);
  }

  function bootAll() {
    syncAutoThemes();
    watchAutoThemes();

    document.querySelectorAll('.gt-navbar').forEach(function (nb) {
      if (!nb._gtTabsInit) initTabs(nb);
    });

    document.querySelectorAll('.gt-gs-wrap').forEach(function (w) {
      initGlassSelect(w);
    });

    document.querySelectorAll('.gt-ms-wrap').forEach(function (w) {
      initMultiSelect(w);
    });

    registerBindings();
    registerCustomMessageHandlers();
    registerDropdownLifecycleHandlers();
  }

  function registerDropdownLifecycleHandlers() {
    if (registerDropdownLifecycleHandlers._done) return;
    registerDropdownLifecycleHandlers._done = true;

    /* Capture outside presses before overlays or other UI frameworks can stop
       propagation. Dropdowns are teleported to <body>, so check the composed
       event path rather than relying only on widget ancestry. */
    document.addEventListener('pointerdown', function (e) {
      var path = typeof e.composedPath === 'function' ? e.composedPath() : null;
      document.querySelectorAll('.gt-gs-wrap.gt-layer-active, .gt-ms-wrap.gt-layer-active').forEach(function (w) {
        var dd = w._gtDropdown || w.querySelector('.gt-gs-dropdown, .gt-ms-dropdown');
        var insideWrap = path ? path.indexOf(w) !== -1 : w.contains(e.target);
        var insideDropdown = dd && (path ? path.indexOf(dd) !== -1 : dd.contains(e.target));
        if (!insideWrap && !insideDropdown) closeDropdownWrap(w);
      });
    }, true);

    /* Resize is handled per widget: open dropdowns reposition to follow
       their trigger (see wrap._gtScrollHandler) instead of closing. */

    var bootstrapCloseEvents = [
      'hide.bs.tab',
      'hidden.bs.modal',
      'hidden.bs.collapse',
      'show.bs.modal',
      'show.bs.offcanvas'
    ];
    var closeForBootstrapLayer = function () {
      closeForHostLayer();
    };

    /* Bootstrap 5 dispatches native events. Bootstrap 3 and 4 use jQuery
       events, so register through both paths to cover the Shiny ecosystem. */
    bootstrapCloseEvents.forEach(function (eventName) {
      document.addEventListener(eventName, closeForBootstrapLayer);
    });
    if (window.jQuery) {
      window.jQuery(document).on(
        bootstrapCloseEvents.join(' '),
        closeForBootstrapLayer
      );
    }

    document.addEventListener('transitionstart', function (e) {
      var t = e.target;
      if (t && t.matches && t.matches('.sidebar, .main-sidebar, .bslib-sidebar-layout, .offcanvas')) {
        closeAllDropdowns();
      }
    });

    /* A Shiny output updating should only disturb dropdowns anchored inside
       the updated output (e.g. a renderUI replacing the widget itself).
       Closing every dropdown on any output update made dropdowns unusable
       next to live outputs such as timers or previews. */
    document.addEventListener('shiny:value', function (e) {
      var el = e.target || (e.binding && e.binding.el);
      if (!el || !el.contains) return;
      document.querySelectorAll('.gt-gs-wrap.gt-layer-active, .gt-ms-wrap.gt-layer-active').forEach(function (w) {
        var dd = w._gtDropdown || w.querySelector('.gt-gs-dropdown, .gt-ms-dropdown');
        var anchorInside = el === w || el.contains(w);
        var panelInside = !!dd && (el === dd || el.contains(dd));
        if (anchorInside || panelInside) closeDropdownWrap(w);
      });
    });

    document.addEventListener('shiny:disconnected', function () {
      closeAllDropdowns();
    });

    /* Dismiss open dropdowns when a full-screen overlay appears (loading
       screens, waiter veils, custom overlays). The dropdown would otherwise
       float above the veil or linger beneath it. Only elements that actually
       cover the open dropdown trigger a close. */
    function overlayZ(el) {
      var z = parseInt(window.getComputedStyle(el).zIndex, 10);
      return isNaN(z) ? null : z;
    }
    function looksLikeScreenOverlay(el) {
      if (!el || el.nodeType !== 1 || !el.getBoundingClientRect) return false;
      if (el.closest && el.closest('.gt-gs-wrap, .gt-ms-wrap')) return false;
      var cs = window.getComputedStyle(el);
      if (cs.display === 'none' || cs.visibility === 'hidden') return false;
      var op = parseFloat(cs.opacity);
      if (!isNaN(op) && op === 0) return false;
      if (cs.position !== 'fixed' && cs.position !== 'absolute') return false;
      var r = el.getBoundingClientRect();
      var vw = window.innerWidth, vh = window.innerHeight;
      if (!vw || !vh) return false;
      if (r.width < vw * 0.85 || r.height < vh * 0.85) return false;
      if (r.left > vw * 0.1 || r.top > vh * 0.1) return false;
      return true;
    }
    function overlayCoversDropdown(overlay) {
      /* Teleported panels live on document.body; non-teleported ones sit in
         the wrap. Either way compare against the visible panel. */
      var wrap = document.querySelector('.gt-gs-wrap.gt-layer-active, .gt-ms-wrap.gt-layer-active');
      if (!wrap || overlay.contains(wrap)) return false;
      var dd = wrap._gtDropdown || wrap;
      var trigger = wrap.querySelector('.gt-gs-trigger, .gt-ms-trigger');
      if (trigger) {
        var r = trigger.getBoundingClientRect();
        var top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
        if (top && overlay.contains(top)) return true;
      }
      var oz = overlayZ(overlay), dz = overlayZ(dd);
      if (oz === null || dz === null) return true;
      return oz >= dz;
    }
    /* Find a screen-overlay candidate at or below `root`. `root` itself is
       checked first; descendants get a cheap inline-style/class prefilter
       before the expensive computed-style check in looksLikeScreenOverlay,
       so inserting a large subtree stays fast. */
    function findOverlayCandidate(root) {
      if (!root || root.nodeType !== 1) return null;
      if (root.closest && root.closest('.gt-gs-wrap, .gt-ms-wrap')) return null;
      if (looksLikeScreenOverlay(root)) return root;
      var all = root.querySelectorAll ? root.querySelectorAll('*') : [];
      for (var i = 0; i < all.length; i++) {
        var el = all[i];
        if (el.closest && el.closest('.gt-gs-wrap, .gt-ms-wrap')) continue;
        var pos = el.style ? el.style.position : '';
        var cls = el.className && typeof el.className === 'string' ? el.className : '';
        /* Prefilter: inline fixed/absolute positioning or an overlay-ish
           class name. Anything subtler is still caught when it mutates its
           own class/style attributes (see below). */
        if (pos !== 'fixed' && pos !== 'absolute' &&
            !/overlay|veil|modal|backdrop|loading|waiter|spinner/i.test(cls)) continue;
        if (looksLikeScreenOverlay(el)) return el;
      }
      return null;
    }
    function maybeCloseForOverlay(el) {
      var cand = findOverlayCandidate(el);
      if (cand && overlayCoversDropdown(cand)) {
        closeForHostLayer();
        return true;
      }
      return false;
    }
    if (typeof MutationObserver !== 'undefined' && document.body) {
      var overlayObserver = new MutationObserver(function (mutations) {
        var open = document.querySelector(
          '.gt-gs-wrap.gt-layer-active, .gt-ms-wrap.gt-layer-active'
        );
        if (!open) return;
        for (var i = 0; i < mutations.length; i++) {
          var m = mutations[i];
          if (m.type === 'childList') {
            for (var j = 0; j < m.addedNodes.length; j++) {
              /* addedNodes covers the node itself; findOverlayCandidate
                 also scans its descendants, so an overlay nested inside a
                 newly inserted wrapper is caught. */
              if (maybeCloseForOverlay(m.addedNodes[j])) return;
            }
          } else if (m.type === 'attributes') {
            /* With subtree observation this fires for class/style changes
               anywhere, e.g. a hidden overlay made visible by toggling a
               class on itself or on an ancestor wrapper. */
            if (maybeCloseForOverlay(m.target)) return;
          }
        }
      });
      overlayObserver.observe(document.body, {
        childList: true,
        attributes: true,
        attributeFilter: ['style', 'class'],
        subtree: true
      });
    }
  }

  document.addEventListener('click', function (e) {
    var link = e.target && e.target.closest ? e.target.closest('.gt-tab-link') : null;
    if (!link || link.classList.contains('gt-tab-hidden') || link.classList.contains('gt-tab-disabled')) return;
    var navbar = link.closest ? link.closest('.gt-navbar') : null;
    if (!navbar) return;
    /* An initialized navbar already handled this event while it bubbled up.
       Re-initializing here would clear its animation timers and snap the halo
       straight to the destination. Keep this as a fallback only for markup
       that was clicked before bootAll() or the mutation observer reached it. */
    if (navbar._gtClickHandler && navbar._gtActivate) return;
    initTabs(navbar);
    if (navbar._gtActivate) navbar._gtActivate(link.getAttribute('data-value'));
  });

  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    var link = document.activeElement && document.activeElement.closest
      ? document.activeElement.closest('.gt-tab-link')
      : null;
    if (!link || link.classList.contains('gt-tab-hidden') || link.classList.contains('gt-tab-disabled')) return;
    var navbar = link.closest ? link.closest('.gt-navbar') : null;
    if (!navbar) return;
    if (navbar._gtKeyHandler && navbar._gtActivate) return;
    e.preventDefault();
    initTabs(navbar);
    if (navbar._gtActivate) navbar._gtActivate(link.getAttribute('data-value'));
  });

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bootAll);
  } else {
    bootAll();
  }

  window.addEventListener('load', bootAll);

  if (window.MutationObserver) {
    var bootObserver = new MutationObserver(function (mutations) {
      for (var i = 0; i < mutations.length; i++) {
        var nodes = mutations[i].addedNodes || [];
        for (var j = 0; j < nodes.length; j++) {
          var n = nodes[j];
          if (!n || n.nodeType !== 1) continue;
          if (
            (n.matches && n.matches('.gt-navbar, .gt-gs-wrap, .gt-ms-wrap, .gt-choice-family')) ||
            (n.querySelector && n.querySelector('.gt-navbar, .gt-gs-wrap, .gt-ms-wrap, .gt-choice-family'))
          ) {
            scheduleBoot();
            return;
          }
        }
      }
    });
    bootObserver.observe(document.documentElement, { childList: true, subtree: true });
  }

  /* Report the initial active tab for every navbar once the Shiny session
     is ready - so glassTabsServer() is never NULL on first render. */
  document.addEventListener('shiny:sessioninitialized', function () {
    document.querySelectorAll('.gt-navbar').forEach(function (nb) {
      var ns = nb.getAttribute('data-ns');
      var activeLink = nb.querySelector('.gt-tab-link.active');
      if (ns && activeLink && window.Shiny) {
        Shiny.setInputValue(ns + '-active_tab', activeLink.getAttribute('data-value'));
        var root = nb.closest('.gt-container, .gt-wrap-shell');
        if (root && root.classList.contains('gt-reorderable')) {
          var order = Array.from(nb.querySelectorAll('.gt-tab-link')).map(function (l) {
            return l.getAttribute('data-value');
          });
          Shiny.setInputValue(ns + '-tab_order', order);
        }
      }
    });

    document.querySelectorAll('.gt-gs-wrap, .gt-ms-wrap').forEach(function (w) {
      var inputId = w.getAttribute('data-input-id');
      var dd = w._gtDropdown || w.querySelector('.gt-gs-dropdown, .gt-ms-dropdown');
      w._gtOpen = undefined;
      setDropdownOpenState(w, inputId, !!(dd && dd.classList.contains('open')));
    });
  });

  function registerCustomMessageHandlers() {
    if (typeof Shiny === 'undefined' || registerCustomMessageHandlers._done) return;

    function applySingleSelectUpdate(msg, attempt) {
      attempt = attempt || 0;
      var wrap = msg && msg.inputId
        ? document.querySelector('.gt-gs-wrap' + attrEquals('data-input-id', msg.inputId))
        : null;
      var ctrl = wrap ? ensureInit(wrap) : null;

      if (!ctrl) {
        if (attempt < 20) {
          setTimeout(function () { applySingleSelectUpdate(msg, attempt + 1); }, 25);
        }
        return;
      }

      applySingleSelectData(ctrl, msg.data || {}, wrap);
    }

    function applyMultiSelectUpdate(msg, attempt) {
      attempt = attempt || 0;
      var wrap = msg && msg.inputId
        ? document.querySelector('.gt-ms-wrap' + attrEquals('data-input-id', msg.inputId))
        : null;
      var ctrl = wrap ? ensureInit(wrap) : null;

      if (!ctrl) {
        if (attempt < 20) {
          setTimeout(function () { applyMultiSelectUpdate(msg, attempt + 1); }, 25);
        }
        return;
      }

      applyMultiSelectData(ctrl, msg.data || {});
    }

    Shiny.addCustomMessageHandler('glasstabs_reinit', function (msg) {
      bootAll();
    });

    Shiny.addCustomMessageHandler('glasstabs_update_select', function (msg) {
      setTimeout(function () { applySingleSelectUpdate(msg, 0); }, 50);
    });

    Shiny.addCustomMessageHandler('glasstabs_update_multiselect', function (msg) {
      setTimeout(function () { applyMultiSelectUpdate(msg, 0); }, 50);
    });

    Shiny.addCustomMessageHandler('glasstabs_close_selects', function (msg) {
      closeAllDropdowns();
    });

    Shiny.addCustomMessageHandler('glasstabs_server_choices', function (msg) {
      if (!msg || !msg.inputId) return;
      var selector = msg.type === 'multi' ? '.gt-ms-wrap' : '.gt-gs-wrap';
      var wrap = document.querySelector(selector + attrEquals('data-input-id', msg.inputId));
      /* Responses carry the sequence of the search they answer. Only the
         response to the latest issued search for this widget applies: an
         older response arriving after a newer search was sent is dropped,
         so it can neither replace current results nor disarm the latest
         search's loading guard. Messages without a sequence (older
         servers) always apply. */
      if (wrap && typeof msg.seq === 'number') {
        if (wrap._gtServerSeqIssued !== undefined && msg.seq !== wrap._gtServerSeqIssued) return;
        wrap._gtServerSeq = msg.seq;
      }
      var ctrl = wrap ? ensureInit(wrap) : null;
      if (!ctrl || !ctrl.setChoices) return;

      ctrl.setChoices(msg.choices || [], {
        notify: false,
        preserveMissingSelection: true,
        total: typeof msg.total === 'number' ? msg.total : undefined,
        seq: msg.seq
      });
    });

    Shiny.addCustomMessageHandler('glasstabs_update_tabs', function (msg) {
      if (!msg.ns || !msg.selected) return;
      var navbar = document.querySelector('.gt-navbar' + attrEquals('data-ns', msg.ns));
      if (navbar && navbar._gtActivate) navbar._gtActivate(msg.selected);
    });

    Shiny.addCustomMessageHandler('glasstabs_show_tab', function (msg) {
      var navbar = document.querySelector('.gt-navbar' + attrEquals('data-ns', msg.ns));
      if (!navbar) return;
      var link = navbar.querySelector('.gt-tab-link' + attrEquals('data-value', msg.value));
      if (!link) return;
      link.classList.remove('gt-tab-hidden');
      link.style.display = '';
      link.setAttribute('aria-hidden', 'false');
      if (!navbar.querySelector(':scope > .gt-tab-link.active') && !link.classList.contains('gt-tab-disabled')) initTabs(navbar);
      if (navbar._gtRefresh) navbar._gtRefresh();
      if (navbar._gtResizeHandler) {
        setTimeout(function () { navbar._gtResizeHandler(); }, 0);
      }
    });

    Shiny.addCustomMessageHandler('glasstabs_hide_tab', function (msg) {
      var navbar = document.querySelector('.gt-navbar' + attrEquals('data-ns', msg.ns));
      if (!navbar) return;
      var link = navbar.querySelector('.gt-tab-link' + attrEquals('data-value', msg.value));
      if (!link) return;
      var pane = document.getElementById(msg.ns + '-pane-' + msg.value);
      var wasActive = link.classList.contains('active');

      link.classList.remove('active');
      link.classList.add('gt-tab-hidden');
      link.style.display = 'none';
      link.setAttribute('aria-selected', 'false');
      link.setAttribute('aria-hidden', 'true');
      if (pane) {
        setPaneActive(pane, false);
      }

      if (wasActive && navbar._gtActivate) {
        var first = navbar.querySelector(
          '.gt-tab-link:not(.gt-tab-hidden):not(.gt-tab-disabled)'
        );
        if (first) navbar._gtActivate(first.getAttribute('data-value'), true);
        else initTabs(navbar);
      } else if (!wasActive) {
        var currentActive = navbar.querySelector('.gt-tab-link.active:not(.gt-tab-hidden)');
        if (currentActive) {
          var currentPane = document.getElementById(msg.ns + '-pane-' + currentActive.getAttribute('data-value'));
          if (currentPane) {
            setPaneActive(currentPane, true);
          }
        }
      }
      if (!wasActive && navbar._gtResizeHandler) {
        setTimeout(function () { navbar._gtResizeHandler(); }, 0);
      }
      if (navbar._gtRefresh) navbar._gtRefresh();
    });

    async function appendTabMessage(msg) {
      var navbar = document.querySelector('.gt-navbar' + attrEquals('data-ns', msg.ns));
      if (!navbar) return;
      if (navbar.querySelector('.gt-tab-link' + attrEquals('data-value', msg.value))) return;
      var pendingAppends = navbar._gtPendingAppends || (navbar._gtPendingAppends = new Map());
      var existing = pendingAppends.get(msg.value);
      if (existing && !existing.cancelled) return;
      if (existing && existing.pane && existing.pane.isConnected) {
        existing.replacement = msg;
        return;
      }
      var pending = { cancelled: false, pane: null };
      pendingAppends.set(msg.value, pending);

      var container = navbar.closest('.gt-container, .gt-wrap-shell')
        || navbar.closest('.card-body')
        || navbar.closest('.box-body')
        || (navbar.parentElement && navbar.parentElement.parentElement)
        || navbar.parentElement;
      var paneWrap = container && container.querySelector(':scope > .gt-tab-wrap');
      if (!paneWrap) {
        pendingAppends.delete(msg.value);
        return;
      }
      var tmp = document.createElement('div');
      tmp.innerHTML = msg.link_html;
      var newLink = tmp.firstElementChild;
      tmp.innerHTML = msg.pane_html;
      var newPane = tmp.firstElementChild;
      var inserted = false;
      var previousActive = null;
      try {
        if (!newLink || !newPane) throw new Error('Invalid appended tab markup');
        /* Load dependencies before exposing either half of the new tab. */
        if (window.Shiny && msg.pane_deps && msg.pane_deps.length) {
          if (Shiny.renderDependenciesAsync) {
            await Shiny.renderDependenciesAsync(msg.pane_deps);
          } else if (Shiny.renderDependencies) {
            Shiny.renderDependencies(msg.pane_deps);
          }
        }
        if (pending.cancelled || !navbar.isConnected || !paneWrap.isConnected ||
            navbar.querySelector('.gt-tab-link' + attrEquals('data-value', msg.value))) return;
        setPaneActive(newPane, false);
        paneWrap.appendChild(newPane);
        pending.pane = newPane;
        inserted = true;
        if (window.Shiny && Shiny.bindAll) {
          if (Shiny.initializeInputs) Shiny.initializeInputs(newPane);
          await Shiny.bindAll(newPane);
        }
        if (pending.cancelled || !navbar.isConnected || !newPane.isConnected) {
          if (newPane.isConnected && window.Shiny && Shiny.unbindAll) Shiny.unbindAll(newPane);
          newPane.remove();
          return;
        }
        navbar.appendChild(newLink);
        var selectNew = msg.select || !navbar.querySelector(':scope > .gt-tab-link.active');

        if (selectNew) {
          previousActive = navbar.querySelector(':scope > .gt-tab-link.active');
          navbar.querySelectorAll(':scope > .gt-tab-link.active').forEach(function (l) {
            l.classList.remove('active');
            l.setAttribute('aria-selected', 'false');
            /* Deactivate only this namespace's pane, never a nested pane. */
            var v = l.getAttribute('data-value');
            setPaneActive(document.getElementById(msg.ns + '-pane-' + v), false);
          });
          newLink.classList.add('active');
          newLink.setAttribute('aria-selected', 'true');
          setPaneActive(newPane, true);
        }

        initTabs(navbar);
        if (navbar._gtResizeHandler) {
          setTimeout(function () { navbar._gtResizeHandler(); }, 0);
        }

        if (selectNew && window.Shiny) {
          Shiny.setInputValue(msg.ns + '-active_tab', msg.value, { priority: 'event' });
        }
      } catch (error) {
        if (newPane && newPane.isConnected && window.Shiny && Shiny.unbindAll) Shiny.unbindAll(newPane);
        if (newLink) newLink.remove();
        if (newPane) newPane.remove();
        if (previousActive && previousActive.isConnected) {
          previousActive.classList.add('active');
          previousActive.setAttribute('aria-selected', 'true');
          setPaneActive(document.getElementById(msg.ns + '-pane-' +
            previousActive.getAttribute('data-value')), true);
        }
        if (inserted && navbar.isConnected) initTabs(navbar);
        console.error('glasstabs: failed to append tab', error);
      } finally {
        if (pendingAppends.get(msg.value) === pending) {
          pendingAppends.delete(msg.value);
          if (pending.replacement && navbar.isConnected) appendTabMessage(pending.replacement);
        }
      }
    }

    Shiny.addCustomMessageHandler('glasstabs_append_tab', function (msg) {
      appendTabMessage(msg).catch(function (error) {
        console.error('glasstabs: append handler failed', error);
      });
    });

    Shiny.addCustomMessageHandler('glasstabs_remove_tab', function (msg) {
      var navbar = document.querySelector('.gt-navbar' + attrEquals('data-ns', msg.ns));
      if (!navbar) return;
      var pending = navbar._gtPendingAppends && navbar._gtPendingAppends.get(msg.value);
      if (pending) { pending.cancelled = true; pending.replacement = null; }
      var link = navbar.querySelector('.gt-tab-link' + attrEquals('data-value', msg.value));
      if (!link) return;

      var container = navbar.closest('.gt-container, .gt-wrap-shell')
        || navbar.closest('.card-body')
        || navbar.closest('.box-body')
        || (navbar.parentElement && navbar.parentElement.parentElement)
        || navbar.parentElement;

      var wasActive = link.classList.contains('active');
      var nextValue = null;

      if (wasActive) {
        var remaining = Array.from(navbar.querySelectorAll(
          '.gt-tab-link:not(.gt-tab-hidden):not(.gt-tab-disabled)'
        ))
          .filter(function (l) { return l.getAttribute('data-value') !== msg.value; });
        if (remaining.length) {
          nextValue = remaining[0].getAttribute('data-value');
          remaining[0].classList.add('active');
          remaining[0].setAttribute('aria-selected', 'true');
          var ap = document.getElementById(msg.ns + '-pane-' + msg.value);
          setPaneActive(ap, false);
          var nextPane = document.getElementById(msg.ns + '-pane-' + nextValue);
          setPaneActive(nextPane, true);
        }
      }

      var oldPane = document.getElementById(msg.ns + '-pane-' + msg.value);
      var closeButton = container && container.querySelector(':scope > .gt-topbar > .gt-tab-close-active');
      var focused = document.activeElement;
      var restoreFocus = link.contains(focused) || (oldPane && oldPane.contains(focused)) ||
        (wasActive && closeButton === focused);
      link.remove();
      if (container) {
        var pane = document.getElementById(msg.ns + '-pane-' + msg.value);
        if (pane) {
          setPaneActive(pane, false);
          if (window.Shiny && Shiny.unbindAll) Shiny.unbindAll(pane);
          pane.remove();
        }
      }

      initTabs(navbar);
      if (navbar._gtResizeHandler) {
        setTimeout(function () { navbar._gtResizeHandler(); }, 0);
      }

      if (wasActive && window.Shiny) {
        Shiny.setInputValue(msg.ns + '-active_tab', nextValue, { priority: 'event' });
      }
      if (restoreFocus) {
        var focusTarget = navbar.querySelector(':scope > .gt-tab-link.active');
        if (focusTarget && focusTarget.getClientRects().length) focusTarget.focus();
        else if (container) {
          var menu = container.querySelector(':scope > .gt-topbar > .gt-tab-menu-select');
          if (menu && menu.getClientRects().length) menu.focus();
        }
      }
    });

    Shiny.addCustomMessageHandler('glasstabs_disable_tab', function (msg) {
      var navbar = document.querySelector('.gt-navbar' + attrEquals('data-ns', msg.ns));
      if (!navbar) return;
      var link = navbar.querySelector('.gt-tab-link' + attrEquals('data-value', msg.value));
      if (!link) return;
      link.classList.add('gt-tab-disabled');
      link.setAttribute('aria-disabled', 'true');
      link.setAttribute('tabindex', '-1');
      if (link.classList.contains('active') && navbar._gtActivate) {
        var next = Array.from(navbar.querySelectorAll('.gt-tab-link'))
          .find(function (candidate) {
            return candidate !== link &&
              !candidate.classList.contains('gt-tab-hidden') &&
              !candidate.classList.contains('gt-tab-disabled');
          });
        if (next) navbar._gtActivate(next.getAttribute('data-value'), true, false);
        else initTabs(navbar);
      }
      if (navbar._gtRefresh) navbar._gtRefresh();
    });

    Shiny.addCustomMessageHandler('glasstabs_enable_tab', function (msg) {
      var navbar = document.querySelector('.gt-navbar' + attrEquals('data-ns', msg.ns));
      if (!navbar) return;
      var link = navbar.querySelector('.gt-tab-link' + attrEquals('data-value', msg.value));
      if (!link) return;
      link.classList.remove('gt-tab-disabled');
      link.removeAttribute('aria-disabled');
      if (!navbar.querySelector(':scope > .gt-tab-link.active') && !link.classList.contains('gt-tab-hidden')) initTabs(navbar);
      if (navbar._gtRefresh) navbar._gtRefresh();
    });

    Shiny.addCustomMessageHandler('glasstabs_tab_badge', function (msg) {
      var navbar = document.querySelector('.gt-navbar' + attrEquals('data-ns', msg.ns));
      if (!navbar) return;
      var link = navbar.querySelector('.gt-tab-link' + attrEquals('data-value', msg.value));
      if (!link) return;
      var badge = link.querySelector('.gt-tab-badge');
      if (!badge) {
        badge = document.createElement('span');
        badge.className = 'gt-tab-badge';
        link.appendChild(badge);
      }
      var previous = badge.textContent;
      var n = parseInt(msg.count, 10);
      if (isNaN(n) || n <= 0) {
        badge.textContent = '';
        badge.style.display = 'none';
      } else {
        badge.textContent = n > 99 ? '99+' : String(n);
        badge.style.display = '';
      }
      if (badge.textContent !== previous && !reducedMotion()) {
        badge.classList.remove('gt-badge-updated');
        void badge.offsetWidth;
        badge.classList.add('gt-badge-updated');
      }
      if (navbar._gtRefresh) navbar._gtRefresh();
    });

    registerCustomMessageHandlers._done = true;
  }

  /* Re-init glasstabs elements injected by renderGlassTabs / renderUI.
     Only fires bootAll() when the updated output actually contains glasstabs
     nodes, so ordinary Shiny outputs are not affected. */
  document.addEventListener('shiny:value', function (e) {
    var el = e.target || (e.binding && e.binding.el);
    if (!el) return;
    if (el.querySelector('.gt-navbar, .gt-gs-wrap, .gt-ms-wrap')) {
      scheduleBoot();
    }
  });

  registerCustomMessageHandlers();
  document.addEventListener('shiny:sessioninitialized', registerCustomMessageHandlers);
  if (window.jQuery) {
    window.jQuery(document).on('shiny:sessioninitialized.glasstabs', function () {
      registerBindings();
      registerCustomMessageHandlers();
      bootAll();
    });
  }

})();
