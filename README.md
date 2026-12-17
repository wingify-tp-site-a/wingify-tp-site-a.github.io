# SmartCode third-party tracking test sites

Three small test sites (**A: Alpha Store**, **B: Beta Blog**, **C: Gamma Travel**) for testing the
Wingify SmartCode across domains. They cover same-tab, new-tab, popup, JS and form navigation, SPA
routing, and iframes (including iframes nested inside iframes).

The **same code is deployed three times**. Each copy works out which site it is by comparing its own
URL with `assets/config.js`.

## URL params

Every page reads these params and keeps them on every link, iframe and SPA route:

| Param       | Values          | Default |
|-------------|-----------------|---------|
| `accountId` | account id      | none (required: without it the SmartCode is not loaded and a banner asks for it) |
| `env`       | `prod` / `test`  | `prod`  |

```
https://<site-a>/index.html?accountId=1315818&env=prod
```

## SmartCode

Every page has this in its `<head>`, right after `params.js`:

```html
<script id="smartcode-loader" type="text/javascript" src="assets/smartcode.js"></script>
```

`assets/smartcode.js` writes the SmartCode tag for the URL's `accountId` and `env`, as a normal
blocking `<script>` at that point in `<head>`:

| `env`  | SmartCode tag |
|--------|---------------|
| `prod` | `<script src="https://edge.wingify.net/tag/<accountId>.js"></script>` |
| `test` | `<script src="https://edge.wingify.net/cloud-run-test/final/<accountId>.js"></script>` |

The SmartCode is skipped when `accountId` is missing or not numeric, or `env` is not `prod` or `test`.
The debug panel shows the SmartCode URL and whether it is `loaded`, `failed` or `skipped`.

## Pages (on each site)

| Page           | What's on it |
|----------------|--------------|
| `index.html`   | Hero, product cards with Add to cart, links to the site's own pages, a **cross-site table** (same tab, new tab, new tab with noopener, popup, JS `location`, SPA deep link, iframe page) and a GET form that submits to any site |
| `about.html`   | Text, image, table with buttons, accordion, links |
| `contact.html` | Form with text, email, select, radio, textarea, checkbox, submit and reset |
| `spa.html`     | Client-side router in **History API** mode (`?route=products`) or **Hash** mode (`#/products`). Routes: home, products, product/:id, cart, checkout, thank-you (via `replaceState`), other-sites. Buttons for back, forward, replaceState and 3 quick route changes. The "Other sites" route links to the other sites' SPA routes and can embed another site's SPA and change its route with `postMessage`. |
| `iframe.html`  | Ready-made iframe setups, a builder for 1–4 nesting levels, and controls to change the route of an SPA inside the frames |

### Behaviour analytics pages (site A only)

| Page                  | What's on it |
|-----------------------|--------------|
| `recording.html`      | Elements a session recording should capture: text and typography (pseudo-elements, RTL, MathML), images (data URI, `<picture>`, CSS backgrounds, lazy, broken, `<object>`/`<embed>`), `<video>` and `<audio>`, SVG (static, SMIL, JS-driven, `<use>`, `<foreignObject>`), canvas (static, animated, drawing pad, game, OffscreenCanvas) and WebGL, shadow DOM (open, closed, nested, slots, `adoptedStyleSheets`), CSS (animations, transitions, 3D, `insertRule`, variables, sticky/fixed), widgets (tabs, carousel, `<dialog>`, popover, context menu, tooltips, cookie banner, fullscreen), every input type and a contenteditable editor, DOM changes (clock, add/remove, show/hide, delayed content, `<template>`, 500-row table), scrolling (containers, infinite, nested, horizontal), mouse and keyboard (trail, click types, HTML5 and pointer drag-and-drop, clipboard, wheel), frustration signals (dead click, rage click, slow action, JS errors, failed fetch, moving target, layout shift) and iframes (srcdoc, same-origin, cross-site, sandboxed) |
| `forms.html`          | 16 forms: standard native submit (full page load), AJAX with custom validation and a failing first request, SPA multi-step wizard (hash per step), link to the multi-page form, custom form with no `<form>` element (div dropdown, ARIA checkboxes, chips, contenteditable), login, checkout/payment (card formatting, coupon, conditional fields), dynamic and conditional fields, every input type, `<dialog>` and exit-intent popup forms, a form injected after load, a form in shadow DOM, forms in same-origin and cross-site iframes, search and newsletter, fields linked with `form=`, and a survey (NPS, matrix) |
| `form-multipage.html` | Three-step form where each step is a separate page load (native GET submit); answers are kept in sessionStorage and summarised at the end |

The code is deployed to all three sites, but these pages are only linked from site A (the `only: 'a'`
entries in `PAGES` in `config.js`, and `data-only-site="a"` on the home-page links). Opened on site B or C, a
page with `<body data-only-site="a">` shows a link to the same page on site A instead of its content.

Every page also has a header with links to the same page on the other two sites, plus a **debug panel**
in the bottom-right corner. The panel shows the site, origin, params, iframe depth, opener, referrer,
SmartCode URL and status, cookies, and an event log. In the top window, the
log also lists every nested frame that loads.

### Nested iframes

`iframe.html?chain=b,c&leaf=about.html` embeds site B's `iframe.html?chain=c&leaf=about.html`, which
embeds site C's `about.html`. Use the **Open this setup as its own page** link to get a URL for the
setup that is loaded. `iframe.html?load=<n>` loads ready-made setup *n* (counting from 0) when the page opens.

## Deploying to GitHub Pages

For real **third-party** behaviour each site needs its own registrable domain. `github.io` is on the
Public Suffix List, so `alice.github.io` and `bob.github.io` are separate sites, but
`alice.github.io/repo1` and `alice.github.io/repo2` are the **same origin**. That means:

1. Use **three different GitHub accounts or organizations** (for example `qa-site-a`, `qa-site-b`, `qa-site-c`).
2. In each one, push this folder to a repo. Either:
   - name the repo `<account>.github.io`, which serves at `https://<account>.github.io/`, or
   - use any repo name, which serves at `https://<account>.github.io/<repo>/`.
3. In each repo, go to **Settings → Pages → Build and deployment**, choose *Deploy from a branch*, then pick `main` and `/ (root)`.
4. Set the three `url` values in `assets/config.js` (keep the trailing `/`), and push the **same**
   config to all three repos.

Every link is relative except the cross-site ones, which come from `config.js`, so a repo sub-path works.
If a page's URL matches nothing in the config, it acts as site A and the debug panel says so.

## Running locally

```sh
./serve-local.sh
# A http://localhost:8001  B http://localhost:8002  C http://localhost:8003
```

Locally, the site is chosen by port. Different ports are different **origins** but the **same site**,
so cookies are shared and the sites are not third parties to each other. Use the GitHub Pages
deployment for real third-party tests.

## Files

```
index.html, about.html, contact.html, spa.html, iframe.html
recording.html, forms.html, form-multipage.html   (site A only)
assets/params.js     reads the URL params, provides withParams()
assets/smartcode.js  <- the SmartCode goes here
assets/config.js     <- the site URLs go here
assets/common.js     header, footer, link params, cross-site table, debug panel
assets/spa.js        SPA router
assets/iframe.js     iframe setups, builder, nesting
assets/recording.js  session recording test page
assets/forms.js      form analytics test page
assets/multipage.js  multi-page form
assets/ba.css        styles for the behaviour analytics pages
assets/sample.svg    image used by <img>, <object>, <embed>
assets/style.css
.nojekyll            stops GitHub Pages from running Jekyll
serve-local.sh
```
