'use strict';
/**
 * Movie Trailer auto-post bot for Blogger.
 *
 * Har 6 ghonta por GitHub Actions theke chole. TMDB theke notun movie
 * trailer khuje Blogger API diye post banay. Trailer kokhono re-upload
 * kore na — sudhu official YouTube trailer EMBED kore.
 *
 * Kono API key / secret ekhane lekha nei — sob GitHub Secrets
 * (environment variable) theke ase. Token ba key kokhono log kora hoy na.
 *
 * Zero npm dependencies. Node 18+ (global fetch).
 */

const fs = require('fs');
const path = require('path');

const TMDB_BASE = 'https://api.themoviedb.org/3';
const TOKEN_URL = 'https://oauth2.googleapis.com/token';
const BLOGGER_BASE = 'https://blogger.googleapis.com/v3';
const ROOT = __dirname;
const STATE_FILE = path.join(ROOT, 'state', 'posted.json');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function log(...args) { console.log('[bot]', ...args); }

function requiredEnv(name) {
  const v = process.env[name];
  if (!v) throw new Error('Missing required environment variable: ' + name + ' (add it as a GitHub Secret)');
  return v;
}

function loadConfig() {
  const file = path.join(ROOT, 'config.json');
  let raw;
  try {
    raw = JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch (e) {
    throw new Error('config.json porte parini: ' + e.message);
  }
  const cfg = {
    languages: Array.isArray(raw.languages) && raw.languages.length ? raw.languages : ['en-US', 'hi-IN', 'bn'],
    regions: Array.isArray(raw.regions) && raw.regions.length ? raw.regions : ['US', 'IN', 'BD'],
    maxPostsPerRun: Number(raw.maxPostsPerRun) > 0 ? Number(raw.maxPostsPerRun) : 5,
    checkTrending: raw.checkTrending !== false,
    checkUpcoming: raw.checkUpcoming !== false,
    checkNowPlaying: raw.checkNowPlaying !== false,
    minVoteCount: Number(raw.minVoteCount) || 0,
  };
  return cfg;
}

function loadState() {
  try {
    const data = JSON.parse(fs.readFileSync(STATE_FILE, 'utf8'));
    if (Array.isArray(data)) return new Set(data.map((n) => Number(n)));
  } catch (e) { /* first run — no state yet */ }
  return new Set();
}

function saveState(set) {
  fs.mkdirSync(path.dirname(STATE_FILE), { recursive: true });
  fs.writeFileSync(STATE_FILE, JSON.stringify([...set].sort((a, b) => a - b), null, 2) + '\n');
}

function esc(s) {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * fetch with ONE retry on 429 / 5xx. Retries are the only place we wait;
 * delayMs is injectable so tests can pass 0.
 * Never logs URLs with api_key in them.
 */
async function fetchRetry(url, options, { retries = 1, delayMs = 2000, fetchImpl } = {}) {
  const doFetch = fetchImpl || globalThis.fetch;
  const safeUrl = String(url).replace(/api_key=[^&]*/g, 'api_key=***');
  let lastErr = null;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const res = await doFetch(url, options);
      if ((res.status === 429 || res.status >= 500) && attempt < retries) {
        log('Retry', res.status, 'on', safeUrl, '(attempt ' + (attempt + 1) + ')');
        await sleep(delayMs);
        continue;
      }
      return res;
    } catch (e) {
      lastErr = e;
      if (attempt < retries) {
        log('Network error, retrying:', e.message);
        await sleep(delayMs);
      }
    }
  }
  throw lastErr || new Error('fetch failed: ' + safeUrl);
}

async function fetchJson(url, options, retryOpts) {
  const res = await fetchRetry(url, options, retryOpts);
  if (!res.ok) throw new Error('HTTP ' + res.status + ' from ' + String(url).replace(/api_key=[^&]*/g, 'api_key=***'));
  return res.json();
}

/** Pick the best YouTube trailer: official Trailer first, else any Trailer. */
function pickTrailer(videos) {
  const list = (videos || []).filter((v) => v && v.site === 'YouTube' && v.type === 'Trailer' && v.key);
  if (!list.length) return null;
  const byDate = (a, b) => String(b.published_at || '').localeCompare(String(a.published_at || ''));
  const official = list.filter((v) => v.official === true).sort(byDate);
  if (official.length) return official[0];
  return list.slice().sort(byDate)[0];
}

/** Category label from the movie's original language. null = no category label. */
function categoryLabel(movie) {
  const lang = (movie && movie.original_language) || '';
  if (lang === 'en') return 'Hollywood';
  if (lang === 'hi') return 'Bollywood';
  if (lang === 'bn') return 'Bangla';
  return null;
}

function yearOf(movie) {
  return movie && movie.release_date ? String(movie.release_date).slice(0, 4) : '';
}

/** Build the Blogger post for one movie + its trailer. */
function buildPost(movie, trailer) {
  const title = movie.title + (yearOf(movie) ? ' | Official Trailer (' + yearOf(movie) + ')' : ' | Official Trailer');
  const poster = movie.poster_path ? 'https://image.tmdb.org/t/p/w500' + movie.poster_path : '';
  const rating = typeof movie.vote_average === 'number' ? movie.vote_average.toFixed(1) : '';
  const cat = categoryLabel(movie);
  const labels = ['Trailer'];
  if (cat) labels.unshift(cat);
  const content =
    '<div class="trailer-post">\n' +
    (poster ? '<p><img src="' + poster + '" alt="' + esc(movie.title) + ' poster" style="max-width:520px;width:100%;border-radius:12px;" /></p>\n' : '') +
    '<p>' + esc(movie.overview || '') + '</p>\n' +
    '<p>Release: ' + esc(movie.release_date || 'TBA') + '</p>\n' +
    (rating ? '<p>Rating: ' + rating + '/10' + (movie.vote_count ? ' (' + movie.vote_count + ' votes)' : '') + '</p>\n' : '') +
    '<div style="position:relative;padding-bottom:56.25%;height:0;overflow:hidden;border-radius:12px;">' +
    '<iframe src="https://www.youtube.com/embed/' + trailer.key + '" title="' + esc(movie.title) + ' trailer" ' +
    'style="position:absolute;top:0;left:0;width:100%;height:100%;" frameborder="0" ' +
    'allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen></iframe></div>\n' +
    '<p><small>Trailer: official YouTube embed. Movie data: TMDB — This site uses TMDB and the TMDB APIs but is not endorsed or certified by TMDB.</small></p>\n' +
    '</div>';
  return { title, content, labels };
}

/** Token-exchange request body (kept separate so tests can check its shape). */
function buildTokenRequestBody(clientId, clientSecret, refreshToken) {
  const body = new URLSearchParams();
  body.set('client_id', clientId);
  body.set('client_secret', clientSecret);
  body.set('refresh_token', refreshToken);
  body.set('grant_type', 'refresh_token');
  return body;
}

async function getAccessToken(clientId, clientSecret, refreshToken, fetchImpl) {
  const res = await fetchRetry(TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: buildTokenRequestBody(clientId, clientSecret, refreshToken),
  }, { retries: 1, fetchImpl });
  if (!res.ok) throw new Error('Token exchange failed: HTTP ' + res.status + ' — refresh token ta thik ache kina check korun (README er step 4 dekhun)');
  const data = await res.json();
  if (!data.access_token) throw new Error('Token exchange e access_token paini');
  log('Access token pawa geche.');
  return data.access_token;
}

async function createBloggerPost(blogId, accessToken, post, fetchImpl) {
  const res = await fetchRetry(BLOGGER_BASE + '/blogs/' + encodeURIComponent(blogId) + '/posts', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + accessToken },
    body: JSON.stringify({ kind: 'blogger#post', title: post.title, content: post.content, labels: post.labels }),
  }, { retries: 1, fetchImpl });
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error('Blogger post failed: HTTP ' + res.status + ' ' + text.slice(0, 200));
  }
  return res.json();
}

/** Collect candidate movies from TMDB (trending + upcoming + now playing). */
async function collectCandidates(config, tmdbKey, fetchImpl) {
  const seen = new Map();
  const add = (m) => { if (m && m.id && !seen.has(m.id)) seen.set(m.id, m); };
  const pairs = config.languages.map((lang, i) => ({ language: lang, region: config.regions[i] || config.regions[0] }));

  if (config.checkTrending) {
    const data = await fetchJson(TMDB_BASE + '/trending/movie/week?api_key=' + encodeURIComponent(tmdbKey) + '&language=en-US', {}, { fetchImpl });
    (data.results || []).forEach(add);
    log('Trending theke', (data.results || []).length, 'ta movie pelam.');
  }
  for (const p of pairs) {
    if (config.checkUpcoming) {
      const data = await fetchJson(TMDB_BASE + '/movie/upcoming?api_key=' + encodeURIComponent(tmdbKey) + '&language=' + encodeURIComponent(p.language) + '&region=' + encodeURIComponent(p.region) + '&page=1', {}, { fetchImpl });
      (data.results || []).forEach(add);
      log('Upcoming (' + p.language + '/' + p.region + ') theke', (data.results || []).length, 'ta pelam.');
    }
    if (config.checkNowPlaying) {
      const data = await fetchJson(TMDB_BASE + '/movie/now_playing?api_key=' + encodeURIComponent(tmdbKey) + '&language=' + encodeURIComponent(p.language) + '&region=' + encodeURIComponent(p.region) + '&page=1', {}, { fetchImpl });
      (data.results || []).forEach(add);
      log('Now playing (' + p.language + '/' + p.region + ') theke', (data.results || []).length, 'ta pelam.');
    }
  }
  return [...seen.values()];
}

/** Candidates theke age post kora gulo bad deya (dedupe). */
function filterFresh(candidates, postedSet) {
  return (candidates || []).filter((m) => m && m.id && !postedSet.has(Number(m.id)));
}

async function main() {
  const tmdbKey = requiredEnv('TMDB_API_KEY');
  const blogId = requiredEnv('BLOGGER_BLOG_ID');
  const clientId = requiredEnv('BLOGGER_CLIENT_ID');
  const clientSecret = requiredEnv('BLOGGER_CLIENT_SECRET');
  const refreshToken = requiredEnv('BLOGGER_REFRESH_TOKEN');
  const config = loadConfig();
  const posted = loadState();
  log('Start. Config:', JSON.stringify({ languages: config.languages, regions: config.regions, maxPostsPerRun: config.maxPostsPerRun }), '| age post kora ache:', posted.size);

  const candidates = await collectCandidates(config, tmdbKey);
  // Notun gulo age: popularity onujayi sajano, age theke post kora bad
  candidates.sort((a, b) => (b.popularity || 0) - (a.popularity || 0));
  const fresh = filterFresh(candidates, posted);
  log('Mot candidate:', candidates.length, '| notun (age post hoyni):', fresh.length);

  const accessToken = await getAccessToken(clientId, clientSecret, refreshToken);
  let published = 0;
  let changed = false;
  for (const movie of fresh) {
    if (published >= config.maxPostsPerRun) break;
    if (!movie.poster_path || !movie.overview) { log('Skip (poster/overview nei):', movie.title); continue; }
    if (config.minVoteCount && (movie.vote_count || 0) < config.minVoteCount) { log('Skip (vote kom):', movie.title); continue; }
    const videos = await fetchJson(TMDB_BASE + '/movie/' + movie.id + '/videos?api_key=' + encodeURIComponent(tmdbKey) + '&language=en-US', {});
    const trailer = pickTrailer(videos.results);
    if (!trailer) { log('Skip (trailer paini):', movie.title); continue; }
    const post = buildPost(movie, trailer);
    const created = await createBloggerPost(blogId, accessToken, post);
    posted.add(Number(movie.id));
    changed = true;
    published++;
    log('Published:', post.title, '| post id:', created.id || '(unknown)');
  }
  if (changed) saveState(posted);
  log('Ses. Ebar publish holo:', published, 'ta. Mot posted:', posted.size);
}

if (require.main === module) {
  main().catch((e) => {
    console.error('[bot] ERROR:', e.message);
    process.exitCode = 1;
  });
}

module.exports = {
  pickTrailer, categoryLabel, buildPost, buildTokenRequestBody,
  fetchRetry, fetchJson, loadConfig, loadState, collectCandidates, filterFresh,
  getAccessToken, createBloggerPost,
  TMDB_BASE, TOKEN_URL, BLOGGER_BASE,
};
