# Contributing

Small, focused pull requests are welcome.

- Vanilla JS and Python with numpy only. No bundler, no build step, no new runtime dependencies without a strong reason.
- `lib/*.js` must keep working both as browser `<script>` files and as CommonJS modules (pure helpers testable in Node).
- Add a test for behaviour you change: `npm test` and `python score/test_synth.py` must both exit 0.
- After editing `lib/` or `examples/minimal/film.js`, run `npm run site:sync` so `site/` carries the same files.
- Never hardcode machine paths. Chromium comes from `CHROME_PATH` or Playwright's own install.
- Keep the repo free of secrets, rendered media (mp4, wav) and personal data.
