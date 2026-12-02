import { expect } from "vitest";
import type { StartedCore } from "./core-fixture.ts";

export async function browserOwnerSession(core: StartedCore, playback: string) {
  const url = new URL(playback);
  expect(url.search).toBe("");
  const start = await fetch(url, { redirect: "manual" });
  expect(start.status).toBe(303);
  const callback = await core.standIn.signInAsOwner(
    start.headers.get("location") ?? "",
  );
  const cookie = (response: Response, name: string) => {
    const value = response.headers
      .getSetCookie()
      .find((c) => c.startsWith(name + "="));
    if (!value) throw new Error("Expected sign-in cookie");
    return value.split(";")[0] ?? "";
  };
  const end = await fetch(core.url + "/sign-in/return?" + callback.toString(), {
    redirect: "manual",
    headers: { cookie: cookie(start, "admin_sign_in") },
  });
  expect(end.headers.get("location")).toBe(url.pathname);
  return cookie(end, "admin_session");
}

export async function checkClipBytes(
  playback: string,
  cookie: string,
  bytes: Buffer,
) {
  const full = await fetch(playback, { headers: { cookie } });
  expect(full.status).toBe(200);
  expect(full.headers.get("content-type")).toBe("video/mp4");
  expect(Buffer.from(await full.arrayBuffer()).equals(bytes)).toBe(true);
  const seek = await fetch(playback, {
    headers: { cookie, range: "bytes=7-16" },
  });
  expect(seek.status).toBe(206);
  expect(Buffer.from(await seek.arrayBuffer())).toEqual(bytes.subarray(7, 17));
}

/** Optional real-browser probe for the synthetic fixture, with the same owner cookie. */
export async function playInChromium(
  playback: string,
  cookie: string,
  hasSound: boolean,
) {
  const { chromium } = await import("@playwright/test");
  const browser = await chromium.launch();
  try {
    const context = await browser.newContext();
    const [name, value] = cookie.split("=");
    if (!name || !value) throw new Error("Missing owner cookie");
    await context.addCookies([{ name, value, url: new URL(playback).origin }]);
    const page = await context.newPage();
    await page.goto(playback);
    await page
      .locator("video")
      .evaluate(async (video: { muted: boolean; play(): Promise<void> }) => {
        video.muted = true;
        await video.play();
      });
    await expect
      .poll(
        () =>
          page
            .locator("video")
            .evaluate((video: { currentTime: number }) => video.currentTime),
        { timeout: 10000 },
      )
      .toBeGreaterThan(0.1);
    const audioBytes = await page
      .locator("video")
      .evaluate(
        (video: { webkitAudioDecodedByteCount: number }) =>
          video.webkitAudioDecodedByteCount,
      );
    expect(audioBytes > 0).toBe(hasSound);
  } finally {
    await browser.close();
  }
}
