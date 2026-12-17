/*
 * config.js: the three test sites.
 *
 * All three sites are this same codebase, deployed three times. A page
 * works out which site it is by matching its own URL against `url` below
 * (or, on localhost, against the port of `local`).
 *
 * >>> After deploying, set each `url` to that site's GitHub Pages URL. <<<
 * Keep the trailing slash. For true third-party (cross-site) behaviour,
 * each site must be under a DIFFERENT GitHub account/org, e.g.
 *   https://qa-site-a.github.io/   https://qa-site-b.github.io/   https://qa-site-c.github.io/
 * (github.io is on the Public Suffix List, so each <user>.github.io is its own site.)
 * Three repos under ONE account share an origin and are NOT third party.
 */
window.SITES = {
  a: {
    name: 'Alpha Store',
    tagline: 'Gadgets, gear and everything in between',
    color: '#e4572e',
    url: 'https://wingify-tp-site-a.github.io/',
    local: 'http://localhost:8001/'
  },
  b: {
    name: 'Beta Blog',
    tagline: 'Stories and notes from the team',
    color: '#0f8b8d',
    url: 'https://wingify-tp-site-b.github.io/',
    local: 'http://localhost:8002/'
  },
  c: {
    name: 'Gamma Travel',
    tagline: 'Trips, tours and getaways',
    color: '#6a4c93',
    url: 'https://wingify-tp-site-c.github.io/',
    local: 'http://localhost:8003/'
  }
};

window.PAGES = [
  { file: 'index.html',   label: 'Home' },
  { file: 'about.html',   label: 'About' },
  { file: 'contact.html', label: 'Contact' },
  { file: 'spa.html',     label: 'SPA' },
  { file: 'iframe.html',  label: 'Iframes' },
  // only: the page is linked (and works) on that site alone
  { file: 'recording.html', label: 'Recording', only: 'a' },
  { file: 'forms.html',     label: 'Forms',     only: 'a' }
];

(function () {
  var isLocal = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);

  function baseUrl(id) {
    return isLocal ? window.SITES[id].local : window.SITES[id].url;
  }

  function detect() {
    var best = null, bestLen = 0;
    Object.keys(window.SITES).forEach(function (id) {
      var b = baseUrl(id);
      if (isLocal) {
        if (new URL(b).port === location.port) best = id;
      } else if (location.href.indexOf(b) === 0 && b.length > bestLen) {
        best = id; bestLen = b.length;
      }
    });
    return best;
  }

  var id = detect();
  var matched = !!id;
  if (!matched) {
    console.warn('[test-site] ' + location.href + ' matches no site in config.js; acting as site A');
    id = 'a';
  }

  window.SITE = Object.assign({ id: id, matched: matched, base: baseUrl(id) }, window.SITES[id]);
  window.siteBase = baseUrl;

  // URL of a page on any site, with the test params added.
  window.siteUrl = function (siteId, page, extra) {
    return window.withParams(baseUrl(siteId) + (page || 'index.html'), extra);
  };

  window.unconfiguredSites = Object.keys(window.SITES).filter(function (k) {
    return !isLocal && /YOUR-ACCOUNT/.test(window.SITES[k].url);
  });
})();
