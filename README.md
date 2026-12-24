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

Upload everything except `photos/`, `tools/` and `changes.md`: `index.html`,
`style.css`, `script.js`, `unlock.js`, `robots.txt` and `photos.enc/`.
It must be served over https (browsers only allow decryption on secure pages).
