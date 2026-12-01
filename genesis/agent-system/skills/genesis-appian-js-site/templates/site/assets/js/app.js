/* APP_TITLE — JavaScript site for the PREFIX application (starter from the genesis-appian-js-site skill).
   All data goes through the PREFIX web APIs (same origin, /suite/webapi/<alias>); authorization is enforced on the
   server (web API rules, record-level security, process model security). The DOM is built with createElement and
   textContent only (the CSP allows no inline script or style, and innerHTML is banned by the build check).
   Replace every PREFIX_/APP_TITLE/"item" placeholder with the application's own names. */
(function () {
  "use strict";

  /* ---------------------------------------------------------------- configuration */

  var SITE = "__SITE_BASE__";          /* replaced at build time with /suite/sites/<url stub> */
  var APP_TITLE = "APP_TITLE";
  var PAGE_SIZE = 25;
  var API = {                          /* every web API the site calls: url alias of each */
    session: "PREFIX_session",
    items: "PREFIX_items",
    item: "PREFIX_item",
    itemSave: "PREFIX_item_save"
  };

  var state = { session: null, timers: [], navSeq: 0 };

  /* ---------------------------------------------------------------- DOM helpers */

  /* h("div", {class: "x", text: "y", onclick: fn, "aria-label": "z"}, child, [children]) */
  function h(tag, attrs) {
    var el = document.createElement(tag);
    if (attrs) {
      Object.keys(attrs).forEach(function (k) {
        var v = attrs[k];
        if (v === null || v === undefined || v === false) return;
        if (k === "class") el.className = v;
        else if (k === "text") el.textContent = v;
        else if (k.slice(0, 2) === "on" && typeof v === "function") el.addEventListener(k.slice(2), v);
        else if (k === "value") el.value = v;
        else if (k === "checked" || k === "selected" || k === "disabled") el[k] = !!v;
        else el.setAttribute(k, v === true ? "" : String(v));
      });
    }
    for (var i = 2; i < arguments.length; i++) append(el, arguments[i]);
    return el;
  }
  function append(el, child) {
    if (child === null || child === undefined || child === false) return;
    if (Array.isArray(child)) { child.forEach(function (c) { append(el, c); }); return; }
    el.appendChild(typeof child === "string" || typeof child === "number" ? document.createTextNode(String(child)) : child);
  }
  function clear(el) { while (el.firstChild) el.removeChild(el.firstChild); return el; }
  function uid(prefix) { uid.n = (uid.n || 0) + 1; return prefix + "-" + uid.n; }

  /* ---------------------------------------------------------------- formatting */

  var MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  /* Dates arrive as "YYYY-MM-DD" text and are formatted without new Date() (no time-zone shift). */
  function fmtDate(iso) {
    if (!iso) return "–";
    var p = String(iso).slice(0, 10).split("-");
    return p.length === 3 ? MONTHS[Number(p[1]) - 1] + " " + Number(p[2]) + ", " + p[0] : String(iso);
  }
  /* Date-times arrive as ISO-8601 UTC ("...Z") and are shown in the browser's time zone. */
  var dtFormat = new Intl.DateTimeFormat(undefined, { year: "numeric", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
  function fmtDateTime(iso) {
    if (!iso) return "–";
    var d = new Date(iso);
    return isNaN(d.getTime()) ? String(iso) : dtFormat.format(d);
  }
  function todayIso() { return (state.session && state.session.today) || new Date().toISOString().slice(0, 10); }
  function plural(n, one, many) { return n + " " + (n === 1 ? one : many); }

  /* ---------------------------------------------------------------- API */

  function readCookie(name) {
    var m = document.cookie.match(new RegExp("(?:^|; )" + name.replace(/[.$?*|{}()[\]\\/+^]/g, "\\$&") + "=([^;]*)"));
    return m ? decodeURIComponent(m[1]) : null;
  }
  function ApiError(status, data) {
    this.status = status;
    this.data = data || {};
    this.message = (data && data.message) ||
      (status === 401 ? "Your session has ended. Sign in again." : "Something went wrong. Please try again.");
  }
  /* api(alias, {params: {...}})                 -> GET  /suite/webapi/<alias>?<params>
     api(alias, {method: "POST", body: {...}})   -> POST JSON, with the CSRF header
     Resolves with the parsed JSON body; rejects with an ApiError {status, data, message}. */
  function api(alias, opts) {
    opts = opts || {};
    var url = "/suite/webapi/" + alias;
    if (opts.params) {
      var qs = new URLSearchParams();
      Object.keys(opts.params).forEach(function (k) {
        var v = opts.params[k];
        if (v !== null && v !== undefined && v !== "") qs.set(k, String(v));
      });
      if (qs.toString()) url += "?" + qs.toString();
    }
    var headers = { Accept: "application/json" };
    var init = { method: opts.method || "GET", credentials: "include", cache: "no-store", headers: headers };
    if (opts.body !== undefined) {
      headers["Content-Type"] = "application/json";
      var csrf = readCookie("__appianCsrfToken");
      if (csrf) headers["X-APPIAN-CSRF-TOKEN"] = csrf;
      init.body = JSON.stringify(opts.body);
    }
    return fetch(url, init).then(function (res) {
      return res.text().then(function (text) {
        var data = null;
        try { data = text ? JSON.parse(text) : null; } catch (e) { data = null; }
        if (!res.ok) throw new ApiError(res.status, data);
        return data || {};
      });
    }, function () { throw new ApiError(0, { message: "The server could not be reached. Check your connection and try again." }); });
  }

  /* Links to the regular Appian domain (sign out, Tempo, Designer): the site may be served from another host. */
  function productUrl(path) {
    var base = state.session && state.session.appianBaseUrl;
    return base ? String(base).replace(/\/+$/, "") + path : path;
  }

  /* ---------------------------------------------------------------- roles & routing */

  function roles() { return (state.session && state.session.roles) || {}; }
  function isUser() { return !!(roles().isUser || roles().isAdmin); }
  function isAdmin() { return !!roles().isAdmin; }

  /* Paths are relative to SITE and extensionless; Appian serves index.html for all of them. A guard only hides a
     page; the web API behind it must refuse the same users on its own. */
  var ROUTES = [
    { re: /^\/?$/, page: pageHome },
    { re: /^\/items\/?$/, page: pageItems, nav: "items", guard: isUser },
    { re: /^\/items\/new\/?$/, page: function () { return pageItemForm(null); }, nav: "items", guard: isUser },
    { re: /^\/items\/(\d{1,9})\/edit\/?$/, page: function (m) { return pageItemForm(Number(m[1])); }, nav: "items", guard: isUser },
    { re: /^\/items\/(\d{1,9})\/?$/, page: function (m) { return pageItemDetail(Number(m[1])); }, nav: "items", guard: isUser }
  ];
  var NAV = [
    { key: "items", label: "Items", path: "/items", show: isUser }
  ];

  function currentPath() {
    var p = window.location.pathname;
    if (p.indexOf(SITE) === 0) p = p.slice(SITE.length);
    return p || "/";
  }
  function href(path) { return SITE + path; }
  function navigate(path, replace) {
    if (replace) history.replaceState(null, "", href(path)); else history.pushState(null, "", href(path));
    render();
  }
  function link(path, attrs) {
    attrs = attrs || {};
    attrs.href = href(path);
    attrs["data-link"] = "";
    var args = ["a", attrs];
    for (var i = 2; i < arguments.length; i++) args.push(arguments[i]);
    return h.apply(null, args);
  }
  document.addEventListener("click", function (e) {
    var a = e.target.closest && e.target.closest("a[data-link]");
    if (!a || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    navigate(a.getAttribute("href").slice(SITE.length) || "/");
  });
  window.addEventListener("popstate", render);

  function stopTimers() { state.timers.forEach(function (t) { clearInterval(t); }); state.timers = []; }

  /* A page function returns nodes, or a Promise of nodes. navSeq drops a slow answer for a page already left. */
  function render() {
    stopTimers();
    closeMenus();
    var seq = ++state.navSeq;
    var path = currentPath();
    var route = null, match = null;
    for (var i = 0; i < ROUTES.length; i++) { match = path.match(ROUTES[i].re); if (match) { route = ROUTES[i]; break; } }
    renderHeader(route ? route.nav : null);
    var wrap = h("div", { class: "page-wrap stack" });
    clear(document.getElementById("main")).appendChild(wrap);
    if (!route) { messagePage(wrap, "Page not found", "That page doesn't exist on this site."); return; }
    if (route.guard && !route.guard()) { messagePage(wrap, "You don't have access to this page", "Use the navigation above to find your pages."); return; }
    var result = route.page(match);
    if (result && typeof result.then === "function") {
      append(wrap, h("p", { class: "loading", role: "status", text: "Loading…" }));
      result.then(function (nodes) {
        if (seq !== state.navSeq) return;
        clear(wrap); append(wrap, nodes); focusTitle();
      }, function (err) {
        if (seq !== state.navSeq) return;
        clear(wrap);
        if (err && err.status === 404) messagePage(wrap, "Not found", err.message);
        else if (err && err.status === 403) messagePage(wrap, "You don't have access to this page", err.message);
        else if (err && err.status === 401) messagePage(wrap, "Please sign in", err.message);
        else messagePage(wrap, "Something went wrong", (err && err.message) || "Please try again.");
      });
    } else {
      append(wrap, result);
      focusTitle();
    }
  }
  /* After every page change: move focus to the h1 and set the document title (screen-reader users hear the page). */
  function focusTitle() {
    var t = document.querySelector("#main .page-title");
    if (t) { t.setAttribute("tabindex", "-1"); document.title = t.textContent + " · " + APP_TITLE; t.focus({ preventScroll: true }); }
    window.scrollTo(0, 0);
  }
  function titleBlock(opts) {
    return h("div", { class: "title-block" },
      h("div", { class: "titles" },
        opts.back ? link(opts.back.path, { class: "back-link", text: "← " + opts.back.label }) : null,
        h("h1", { class: "page-title", text: opts.title }),
        opts.subtitle ? h("p", { class: "subtitle", text: opts.subtitle }) : null),
      opts.actions ? h("div", { class: "actions" }, opts.actions) : null);
  }
  function messagePage(wrap, title, text) {
    append(wrap, [titleBlock({ title: title }), h("div", { class: "card card-pad" }, h("p", { text: text }))]);
    focusTitle();
  }

  /* ---------------------------------------------------------------- header, menus, toasts, dialogs */

  var openMenu = null;
  function closeMenus(returnFocus) {
    if (!openMenu) return;
    openMenu.menu.hidden = true;
    openMenu.button.setAttribute("aria-expanded", "false");
    if (returnFocus) openMenu.button.focus();
    openMenu = null;
  }
  function disclosure(button, menu) {
    button.addEventListener("click", function (e) {
      e.stopPropagation();
      var wasOpen = openMenu && openMenu.menu === menu;
      closeMenus();
      if (!wasOpen) { menu.hidden = false; button.setAttribute("aria-expanded", "true"); openMenu = { menu: menu, button: button }; }
    });
  }
  document.addEventListener("click", function (e) { if (openMenu && !openMenu.menu.contains(e.target)) closeMenus(); });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape" && openMenu) closeMenus(true); });

  function renderHeader(activeNav) {
    var header = clear(document.getElementById("shell-header"));
    var s = state.session;
    var nav = h("nav", { class: "main-nav", "aria-label": "Main" },
      h("ul", null, NAV.filter(function (it) { return s && it.show(); }).map(function (it) {
        return h("li", null, link(it.path, { "aria-current": it.key === activeNav ? "page" : null, text: it.label }));
      })));
    var right = h("div", { class: "shell-right" });
    if (s) {
      var menuId = uid("user-menu");
      var userBtn = h("button", { type: "button", class: "icon-btn", "aria-label": "Account: " + s.user.name, "aria-expanded": "false", "aria-controls": menuId, text: s.user.name });
      var userMenu = h("div", { class: "menu", id: menuId, hidden: true },
        h("div", { class: "menu-who" }, h("strong", { text: s.user.name }), h("span", { text: s.user.email || s.user.username })),
        isAdmin() ? h("a", { href: productUrl("/suite/design"), text: "Appian Designer" }) : null,
        h("a", { href: productUrl("/suite/logout"), text: "Sign out" }));
      disclosure(userBtn, userMenu);
      append(right, h("div", { class: "menu-anchor" }, userBtn, userMenu));
    }
    append(header, h("div", { class: "shell-bar" },
      link("/", { class: "shell-app-name", text: APP_TITLE }), nav, right));
  }

  function toast(message, negative) {
    var t = h("div", { class: "toast" + (negative ? " toast-negative" : ""), text: message });
    document.getElementById("toasts").appendChild(t);
    setTimeout(function () { if (t.parentNode) t.parentNode.removeChild(t); }, 6000);
  }
  /* confirmDialog({title, body, confirmLabel}) -> Promise<boolean>; focus starts on Cancel. */
  function confirmDialog(opts) {
    return new Promise(function (resolve) {
      var titleId = uid("dlg-title");
      var okBtn = h("button", { type: "button", class: "btn btn-primary", text: opts.confirmLabel });
      var cancelBtn = h("button", { type: "button", class: "btn btn-text", text: "Cancel" });
      var dlg = h("dialog", { class: "dialog", "aria-labelledby": titleId },
        h("div", { class: "dialog-body" }, h("h2", { class: "dialog-title", id: titleId, text: opts.title }), opts.body),
        h("div", { class: "dialog-footer" }, cancelBtn, okBtn));
      var done = false;
      function finish(v) { if (done) return; done = true; dlg.close(); dlg.remove(); resolve(v); }
      okBtn.addEventListener("click", function () { finish(true); });
      cancelBtn.addEventListener("click", function () { finish(false); });
      dlg.addEventListener("cancel", function (e) { e.preventDefault(); finish(false); });
      document.body.appendChild(dlg);
      dlg.showModal();
      cancelBtn.focus();
    });
  }

  /* ---------------------------------------------------------------- shared building blocks */

  function sortableTh(label, key, sort, onSort) {
    var active = sort.key === key;
    return h("th", { scope: "col", "aria-sort": active ? (sort.dir === "asc" ? "ascending" : "descending") : null },
      h("button", { type: "button", class: "sort-btn", onclick: function () { onSort(key); } },
        label + (active ? (sort.dir === "asc" ? " ▲" : " ▼") : "")));
  }
  function pager(total, startIndex, size, onPage) {
    if (total <= size) return null;
    var to = Math.min(total, startIndex + size - 1);
    return h("nav", { class: "pager", "aria-label": "Pagination" },
      h("span", { text: startIndex + "–" + to + " of " + total }),
      h("button", { type: "button", class: "btn", disabled: startIndex <= 1, text: "Previous", onclick: function () { onPage(Math.max(1, startIndex - size)); } }),
      h("button", { type: "button", class: "btn", disabled: to >= total, text: "Next", onclick: function () { onPage(startIndex + size); } }));
  }
  function emptyState(title, text) { return h("div", { class: "empty" }, h("strong", { text: title }), h("span", { text: text })); }
  function debounce(fn, ms) { var t; return function () { var a = arguments; clearTimeout(t); t = setTimeout(function () { fn.apply(null, a); }, ms); }; }

  /* ---------------------------------------------------------------- pages */

  function pageHome() {
    if (isUser()) { navigate("/items", true); return []; }
    return [titleBlock({ title: "Welcome to " + APP_TITLE, subtitle: "Your account isn't set up for this site yet." }),
      h("div", { class: "card card-pad" }, h("p", { text: "Ask an administrator to add you to the application's users group." }))];
  }

  /* List page: server-side paging, sorting and search. Only the table region is redrawn on a change. */
  function pageItems() {
    var q = { search: "", sort: { key: "updatedAt", dir: "desc" }, startIndex: 1 };
    var region = h("div", { "aria-live": "polite" });
    var searchId = uid("search");
    var searchIn = h("input", { id: searchId, class: "input", type: "search", autocomplete: "off" });
    searchIn.addEventListener("input", debounce(function () { q.search = searchIn.value.trim(); q.startIndex = 1; load(); }, 300));

    function load() {
      var seq = state.navSeq;
      return api(API.items, { params: { q: q.search, sort: q.sort.key, dir: q.sort.dir, startIndex: q.startIndex, batchSize: PAGE_SIZE } })
        .then(function (res) { if (seq === state.navSeq) draw(res); },
          function (err) { if (seq === state.navSeq) { clear(region); append(region, h("div", { class: "banner banner-negative", role: "alert", text: err.message })); } });
    }
    function onSort(key) {
      q.sort = { key: key, dir: q.sort.key === key && q.sort.dir === "asc" ? "desc" : "asc" };
      q.startIndex = 1;
      load();
    }
    function draw(res) {
      var items = res.items || [];
      clear(region);
      if (!items.length) { append(region, emptyState("No items", q.search ? "Nothing matches your search." : "Create the first item.")); return; }
      append(region, [
        h("div", { class: "table-scroll" }, h("table", { class: "data" },
          h("caption", { class: "visually-hidden", text: "Items" }),
          h("thead", null, h("tr", null,
            sortableTh("Name", "name", q.sort, onSort),
            sortableTh("Status", "status", q.sort, onSort),
            sortableTh("Updated", "updatedAt", q.sort, onSort))),
          h("tbody", null, items.map(function (it) {
            return h("tr", null,
              h("td", null, link("/items/" + it.id, { text: it.name })),
              h("td", null, h("span", { class: "pill", text: it.statusName || "–" })),
              h("td", { text: fmtDateTime(it.updatedAt) }));
          })))),
        pager(res.totalCount || 0, res.startIndex || 1, PAGE_SIZE, function (start) { q.startIndex = start; load(); })
      ]);
    }
    return load().then(function () {
      return [
        titleBlock({ title: "Items", actions: link("/items/new", { class: "btn btn-primary", text: "New item" }) }),
        h("div", { class: "field" }, h("label", { class: "field-label", for: searchId, text: "Search items" }), searchIn),
        h("section", { class: "card", "aria-label": "Items" }, region)
      ];
    });
  }

  function pageItemDetail(id) {
    return api(API.item, { params: { id: id } }).then(function (res) {
      var it = res.item;
      return [
        titleBlock({ back: { path: "/items", label: "Items" }, title: it.name,
          actions: it.canEdit ? link("/items/" + id + "/edit", { class: "btn", text: "Edit" }) : null }),
        h("div", { class: "card card-pad" }, h("dl", null,
          h("dt", { text: "Status" }), h("dd", { text: it.statusName || "–" }),
          h("dt", { text: "Due date" }), h("dd", { text: fmtDate(it.dueDate) }),
          h("dt", { text: "Description" }), h("dd", { text: it.description || "–" }),
          h("dt", { text: "Last updated" }), h("dd", { text: fmtDateTime(it.updatedAt) + (it.updatedByName ? " by " + it.updatedByName : "") })))
      ];
    });
  }

  /* The same rules as the server's PREFIX_validateItem; field keys are the JSON payload keys. */
  function validate(v) {
    var errors = {};
    if (!v.name.trim()) errors.name = "Name is required.";
    else if (v.name.trim().length > 255) errors.name = "Name must be 255 characters or fewer.";
    if (!v.statusId) errors.statusId = "Status is required.";
    if (v.dueDate && !/^\d{4}-\d{2}-\d{2}$/.test(v.dueDate)) errors.dueDate = "Due date must be a date in YYYY-MM-DD format.";
    if (v.description.length > 4000) errors.description = "Description must be 4000 characters or fewer.";
    return errors;
  }

  /* Create (id null) or update form: client checks for speed, server checks for truth (422 errors map back by field). */
  function pageItemForm(id) {
    var isUpdate = id !== null;
    return (isUpdate ? api(API.item, { params: { id: id } }) : Promise.resolve(null)).then(function (res) {
      var existing = res ? res.item : null;
      if (existing && !existing.canEdit) throw new ApiError(403, { message: "You can't edit this item." });
      var lookups = state.session.lookups || {};
      var controls = {}, errorEls = {};
      var summary = h("div", { class: "error-summary", role: "alert", tabindex: "-1", hidden: true });
      var serverBanner = h("div", { class: "banner banner-negative", role: "alert", tabindex: "-1", hidden: true });

      function field(key, label, input, opts) {
        opts = opts || {};
        controls[key] = input;
        errorEls[key] = h("p", { class: "error", id: input.id + "-error", hidden: true });
        var helpId = opts.help ? input.id + "-help" : null;
        input.setAttribute("aria-describedby", [helpId, input.id + "-error"].filter(Boolean).join(" "));
        if (opts.required) input.setAttribute("aria-required", "true");
        return h("div", { class: "field" + (opts.span ? " span-2" : "") },
          h("label", { class: "field-label", for: input.id }, label, opts.required ? h("span", { class: "req", "aria-hidden": "true", text: "*" }) : null),
          input,
          opts.help ? h("p", { class: "help", id: helpId, text: opts.help }) : null,
          errorEls[key]);
      }
      function showErrors(errors) {
        Object.keys(controls).forEach(function (k) {
          var msg = errors[k];
          errorEls[k].textContent = msg || "";
          errorEls[k].hidden = !msg;
          if (msg) controls[k].setAttribute("aria-invalid", "true"); else controls[k].removeAttribute("aria-invalid");
        });
      }

      var nameIn = h("input", { id: "f-name", class: "input", type: "text", name: "name", maxlength: "255", value: existing ? existing.name : "" });
      var statusSel = h("select", { id: "f-statusId", class: "select", name: "statusId" },
        h("option", { value: "", text: "Choose a status" }),
        (lookups.statuses || []).map(function (o) { return h("option", { value: String(o.id), text: o.label, selected: existing && existing.statusId === o.id }); }));
      var dueIn = h("input", { id: "f-dueDate", class: "input", type: "date", name: "dueDate", value: existing ? existing.dueDate : "" });
      var descIn = h("textarea", { id: "f-description", class: "textarea", name: "description", maxlength: "4000", rows: "4" });
      descIn.value = existing ? existing.description : "";

      function read() { return { name: nameIn.value, statusId: statusSel.value, dueDate: dueIn.value, description: descIn.value }; }
      var submitBtn = h("button", { type: "submit", class: "btn btn-primary", text: isUpdate ? "Save changes" : "Create item" });
      var cancelPath = isUpdate ? "/items/" + id : "/items";

      var form = h("form", { class: "card", novalidate: true, "aria-labelledby": "form-title" },
        h("div", { class: "card-pad stack" }, summary, serverBanner,
          h("div", { class: "form-grid" },
            field("name", "Name", nameIn, { required: true, span: true }),
            field("statusId", "Status", statusSel, { required: true }),
            field("dueDate", "Due date", dueIn, { help: "Optional. YYYY-MM-DD." }),
            field("description", "Description", descIn, { span: true }))),
        h("div", { class: "form-footer" }, link(cancelPath, { class: "btn btn-text", text: "Cancel" }), submitBtn));

      form.addEventListener("submit", function (e) {
        e.preventDefault();
        var v = read();
        var errors = validate(v);
        showErrors(errors);
        serverBanner.hidden = true;
        clear(summary);
        var keys = Object.keys(errors);
        if (keys.length) {
          append(summary, [h("strong", { text: "Please correct " + plural(keys.length, "field", "fields") + ":" }),
            h("ul", null, keys.map(function (k) {
              return h("li", null, h("a", { href: "#" + controls[k].id, text: errors[k], onclick: function (ev) { ev.preventDefault(); controls[k].focus(); } }));
            }))]);
          summary.hidden = false;
          summary.focus();
          return;
        }
        summary.hidden = true;
        submitBtn.disabled = true;                                   /* one submit per click: no double writes */
        var payload = { name: v.name.trim(), statusId: Number(v.statusId), dueDate: v.dueDate || "", description: v.description.trim() };
        if (isUpdate) payload.id = id;
        api(API.itemSave, { method: "POST", body: payload }).then(function (resp) {
          toast(resp.message || "Saved.");
          navigate(resp.id ? "/items/" + resp.id : "/items");
        }, function (err) {
          submitBtn.disabled = false;
          var serverErrors = {};
          ((err.data && err.data.errors) || []).forEach(function (x) { if (x && x.field && !serverErrors[x.field]) serverErrors[x.field] = x.message; });
          showErrors(serverErrors);
          clear(serverBanner);
          append(serverBanner, [h("strong", { text: isUpdate ? "Your changes were not saved." : "The item was not created." }), h("span", { text: " " + err.message })]);
          serverBanner.hidden = false;
          serverBanner.focus();
        });
      });

      return [titleBlock({ back: { path: cancelPath, label: isUpdate ? "Back to item" : "Items" },
        title: isUpdate ? "Edit item" : "New item", subtitle: "Fields marked with an asterisk are required." }), form];
    });
  }

  /* ---------------------------------------------------------------- start */

  function start() {
    api(API.session).then(function (s) {
      state.session = s;
      render();
    }, function (err) {
      renderHeader(null);
      var wrap = clear(document.getElementById("main")).appendChild(h("div", { class: "page-wrap stack" }));
      messagePage(wrap, err.status === 401 ? "Please sign in" : APP_TITLE + " is unavailable",
        err.status === 403 ? "Your account doesn't have access to this site." : err.message);
    });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();
})();
