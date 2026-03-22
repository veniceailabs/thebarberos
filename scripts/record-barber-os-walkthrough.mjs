import { mkdir, rm, writeFile, copyFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import puppeteer from "puppeteer-core";

const execFileAsync = promisify(execFile);
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const root = path.resolve(__dirname, "..");
const outDir = path.join(root, "demo-assets", "barber-os-demo");
const frameDir = path.join(outDir, "puppeteer-frames");
const narration = path.join(outDir, "barber_os_walkthrough_andrew.m4a");
const rawVideo = path.join(outDir, "barber_os_walkthrough_puppeteer.mp4");
const cleanAlias = "/Users/DRA/Desktop/barber-os-walkthrough-clean.mp4";
const chromePath = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const siteUrl = "https://thebarberos.vercel.app";
const viewport = { width: 1920, height: 1080, deviceScaleFactor: 2 };

const shots = [
  { file: "01-landing.png", action: "landing", duration: 4.2 },
  { file: "02-login-blank.png", action: "login-blank", duration: 3.0 },
  { file: "03-login-filled.png", action: "login-filled", duration: 3.7 },
  { file: "04-dashboard.png", action: "dashboard", duration: 4.196 },
];

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function capture() {
  await mkdir(frameDir, { recursive: true });
  const browser = await puppeteer.launch({
    executablePath: chromePath,
    headless: "new",
    defaultViewport: viewport,
    args: ["--no-sandbox", "--disable-dev-shm-usage"],
  });

  try {
    const page = await browser.newPage();
    await page.goto(siteUrl, { waitUntil: "domcontentloaded" });
    await page.waitForSelector('a[href="/client/login"]', { timeout: 15000 });
    await wait(1000);

    await page.screenshot({ path: path.join(frameDir, shots[0].file) });

    await Promise.all([
      page.waitForNavigation({ waitUntil: "domcontentloaded" }),
      page.click('a[href="/client/login"]'),
    ]);

    await page.waitForSelector('input[name="email"]', { timeout: 15000 });
    await wait(800);
    await page.screenshot({ path: path.join(frameDir, shots[1].file) });

    await page.type('input[name="email"]', "kutzbytallen@icloud.com", { delay: 30 });
    await page.type('input[name="password"]', "Barber123!", { delay: 30 });
    await page.select('select[name="vertical"]', "barber");
    await wait(700);
    await page.screenshot({ path: path.join(frameDir, shots[2].file) });

    await Promise.all([
      page.waitForFunction(() => location.pathname === "/client/dashboard", {
        timeout: 15000,
      }),
      page.click("button"),
    ]);

    await page.waitForFunction(
      () => document.body.innerText.includes("The system is already working"),
      { timeout: 15000 }
    );
    await wait(1400);
    await page.screenshot({ path: path.join(frameDir, shots[3].file) });
  } finally {
    await browser.close();
  }
}

async function assemble() {
  const ffconcat = [
    "ffconcat version 1.0",
    ...shots.flatMap((shot, index) => {
      const lines = [`file '${path.join(frameDir, shot.file).replace(/'/g, "\\'")}'`];
      if (index < shots.length - 1) {
        lines.push(`duration ${shot.duration.toFixed(3)}`);
      }
      return lines;
    }),
    `file '${path.join(frameDir, shots.at(-1).file).replace(/'/g, "\\'")}'`,
    "",
  ].join("\n");

  const listPath = path.join(frameDir, "slides.ffconcat");
  await writeFile(listPath, ffconcat);

  await execFileAsync("ffmpeg", [
    "-y",
    "-f",
    "concat",
    "-safe",
    "0",
    "-i",
    listPath,
    "-i",
    narration,
    "-c:v",
    "libx264",
    "-preset",
    "slow",
    "-tune",
    "stillimage",
    "-crf",
    "12",
    "-pix_fmt",
    "yuv420p",
    "-r",
    "30",
    "-vf",
    "scale=3840:2160:flags=lanczos,setsar=1",
    "-c:a",
    "aac",
    "-b:a",
    "192k",
    "-shortest",
    "-movflags",
    "+faststart",
    rawVideo,
  ]);

  await copyFile(rawVideo, cleanAlias);
}

await rm(frameDir, { recursive: true, force: true });
await capture();
await assemble();

console.log(`Wrote ${rawVideo}`);
console.log(`Copied clean alias to ${cleanAlias}`);
