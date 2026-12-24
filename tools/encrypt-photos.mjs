#!/usr/bin/env node
// Encrypts every photo in photos/ into photos.enc/ so the page can be hosted
// publicly: only someone with the password can decrypt them in the browser.
//
//   node tools/encrypt-photos.mjs --generate (makes a random password and prints it)
//   node tools/encrypt-photos.mjs            (asks for your own password, hidden)
//   ALBUM_PASSWORD=... node tools/encrypt-photos.mjs
//
// Use at least 8 RANDOM characters (letters and digits), e.g. from --generate.
// The encrypted files are public, so anyone can try guesses offline; 8 random
// characters take centuries to guess, but words or names fall in minutes.
//
// Format (read by script.js):
//   photos.enc/manifest.json  { v, iterations, salt, check, files }
//   photos.enc/<name>.enc     12-byte IV  +  AES-256-GCM ciphertext+tag
// The key is PBKDF2-SHA256(password, salt, iterations). `check` is a known
// string encrypted with the key, so a wrong password is detected instantly.

import { createCipheriv, pbkdf2Sync, randomBytes, randomInt } from "node:crypto";
import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const SRC = join(ROOT, "photos");
const OUT = join(ROOT, "photos.enc");
const ITERATIONS = 600_000;
const CHECK_TEXT = "arezov-memories-ok";
const MIN_LENGTH = 8;
// letters and digits without look-alikes (0/O, 1/l/I), easy to read out loud
const ALPHABET = "abcdefghijkmnopqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";

function generatePassword(length = MIN_LENGTH) {
  let out = "";
  while (out.length < length) out += ALPHABET[randomInt(ALPHABET.length)];
  return out;
}

function askHidden(question) {
  return new Promise((resolve, reject) => {
    const { stdin, stdout } = process;
    if (!stdin.isTTY) return reject(new Error("No terminal to ask for the password. Set ALBUM_PASSWORD instead."));
    stdout.write(question);
    stdin.setRawMode(true);
    stdin.resume();
    stdin.setEncoding("utf8");
    let value = "";
    const onData = (ch) => {
      if (ch === "\r" || ch === "\n") {
        stdin.setRawMode(false); stdin.pause(); stdin.off("data", onData);
        stdout.write("\n"); resolve(value);
      } else if (ch === "\u0003") { // Ctrl+C
        stdout.write("\n"); process.exit(130);
      } else if (ch === "\u007f" || ch === "\b") {
        value = value.slice(0, -1);
      } else {
        value += ch;
      }
    };
    stdin.on("data", onData);
  });
}

function encrypt(key, data) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const body = Buffer.concat([cipher.update(data), cipher.final()]);
  return Buffer.concat([iv, body, cipher.getAuthTag()]);
}

let password = process.env.ALBUM_PASSWORD;
const generated = process.argv.includes("--generate");
if (generated) {
  password = generatePassword();
} else if (!password) {
  password = await askHidden("Album password: ");
  const again = await askHidden("Repeat password: ");
  if (password !== again) { console.error("Passwords don't match."); process.exit(1); }
}
if (password.length < MIN_LENGTH) {
  console.error(`Use at least ${MIN_LENGTH} random characters (or run with --generate): the encrypted files are public, so a short password can be guessed offline.`);
  process.exit(1);
}

const photos = readdirSync(SRC).filter((f) => /\.(jpe?g|png|webp)$/i.test(f)).sort();
if (!photos.length) { console.error(`No photos found in ${SRC}`); process.exit(1); }

const salt = randomBytes(16);
const key = pbkdf2Sync(password, salt, ITERATIONS, 32, "sha256");

rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT);
for (const name of photos) {
  writeFileSync(join(OUT, name + ".enc"), encrypt(key, readFileSync(join(SRC, name))));
}
writeFileSync(join(OUT, "manifest.json"), JSON.stringify({
  v: 1,
  iterations: ITERATIONS,
  salt: salt.toString("base64"),
  check: encrypt(key, Buffer.from(CHECK_TEXT)).toString("base64"),
  files: photos,
}, null, 2) + "\n");

console.log(`Encrypted ${photos.length} photos into photos.enc/`);
if (generated) {
  console.log(`\nYour password:  ${password}\n`);
  console.log("Write it down now: it isn't saved anywhere, and the photos can't be opened without it.");
}
