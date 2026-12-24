# Arezov memories

A single-page scrapbook. The photos are published only in encrypted form;
the page asks for a password and decrypts them in the browser.

## Updating photos

1. Put the (resized) photos in `photos/`. This folder is git-ignored and must never be published.
2. Run `node tools/encrypt-photos.mjs` and type the password. This rewrites `photos.enc/`.
   The password needs at least 8 random characters (letters and digits, not words).
   To get a random one, run `node tools/encrypt-photos.mjs --generate` instead: it
   prints the new password once, so write it down. Re-running either way with a
   different password replaces the old one.
3. Reference a new photo in `index.html` as `<img data-enc="FILENAME.jpg" ...>`.

## Preview locally

The page fetches the encrypted files, so it needs a web server (opening
`index.html` as a file won't work):

    python3 -m http.server 8000

then open http://localhost:8000

## Publishing

Every push to `main` publishes the site with GitHub Pages
(`.github/workflows/pages.yml`). Only `index.html`, `style.css`, `script.js`,
`unlock.js`, `robots.txt` and `photos.enc/` are published, and the workflow
refuses to deploy if any unencrypted image is among them.

One-time setup on GitHub:

1. Repo **Settings → Pages → Source: GitHub Actions**.
2. Same page, **Custom domain**: enter your domain, then tick **Enforce HTTPS**
   once the certificate is ready. (With an Actions workflow a `CNAME` file is
   not used; the domain lives in this setting.)
3. At your DNS provider: for a subdomain add a `CNAME` record pointing to
   `<your-github-username>.github.io`; for the bare domain add GitHub's Pages
   `A`/`AAAA` records (see GitHub's "Managing a custom domain" docs).

The page must be served over https: browsers only allow decryption on secure pages.
