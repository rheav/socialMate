// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  closeFrameMenu, frameClock, frameFilename, frameLabel, frameMenuPos, frameStamp, grabVideoFrame, openFrameMenu, watchFrameBtn,
} from "./frameGrab.js";

describe("frame names", () => {
  it("stamps the file and labels the button", () => {
    expect(frameStamp(12.4)).toBe("00m12s400");
    expect(frameStamp(95.4004)).toBe("01m35s400");
    expect(frameStamp(-1)).toBe("00m00s000");
    expect(frameClock(12.4)).toBe("00:12,4");
    expect(frameClock(59.96)).toBe("01:00,0");
    expect(frameLabel(6.5, 1080, 1920)).toBe("00:06,5 · 1080×1920");
  });

  it("keeps each network's download name and swaps the extension for the time", () => {
    expect(frameFilename("miriamlewistarot-ig-Df-I4jEOg6g.png", 12.4)).toBe("miriamlewistarot-ig-Df-I4jEOg6g-00m12s400.png");
    expect(frameFilename("Ava Okafor-fb-1541731751060767", 21.7)).toBe("Ava Okafor-fb-1541731751060767-00m21s700.png");
    expect(frameFilename("tt-happymindmentor-7709876679010798870.png", 0)).toBe("tt-happymindmentor-7709876679010798870-00m00s000.png");
  });

  it("opens the menu right of the camera, and left near the window's edge", () => {
    const view = { width: 1400, height: 900 };
    expect(frameMenuPos({ left: 10, right: 40, top: 100 }, view)).toEqual({ left: 50, top: 96 });
    expect(frameMenuPos({ left: 1300, right: 1330, top: 880 }, view)).toEqual({ left: 1054, top: 760 });
  });
});

// happy-dom has no 2D canvas: a context that records what was drawn, and a toBlob that answers.
let drawn;
beforeEach(() => {
  drawn = [];
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(function () {
    const canvas = this;
    return { drawImage: (src, x, y, w, h) => drawn.push([src, w, h]), getImageData: () => ({ data: [0, 0, 0, 0] }), canvas };
  });
  vi.spyOn(HTMLCanvasElement.prototype, "toBlob").mockImplementation(function (cb, type) {
    cb(new Blob([`${this.width}x${this.height}`], { type }));
  });
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
  closeFrameMenu();
  document.body.innerHTML = "";
});

const page = (w = 720, h = 1280, t = 12.4) => ({ currentTime: t, videoWidth: w, videoHeight: h, paused: true });

// The hidden <video> the alt file opens in: loads, seeks, reports its size.
function fakeAltVideo({ w = 1080, h = 1920, fail = false, hang = false } = {}) {
  const v = {
    muted: false, preload: "", crossOrigin: null, duration: NaN, videoWidth: 0, videoHeight: 0, seekedTo: null,
    set src(url) {
      this._src = url;
      if (hang) return;
      setTimeout(() => {
        if (fail) return this.onerror?.();
        Object.assign(this, { duration: 30, videoWidth: w, videoHeight: h });
        this.onloadedmetadata?.();
      });
    },
    set currentTime(t) { this.seekedTo = t; setTimeout(() => this.onseeked?.()); },
    removeAttribute() {}, load() {},
  };
  const make = document.createElement.bind(document);
  vi.spyOn(document, "createElement").mockImplementation((tag) => (tag === "video" ? v : make(tag)));
  return v;
}

describe("grabVideoFrame", () => {
  it("draws the page's video at its own size, at the instant of the call", async () => {
    const video = page();
    const out = await grabVideoFrame(video);
    expect([out.width, out.height, out.time, out.blob.type]).toEqual([720, 1280, 12.4, "image/png"]);
    expect(drawn[0]).toEqual([video, 720, 1280]);
  });

  it("takes the larger alt file at the same instant, offset included, with its crossOrigin", async () => {
    const alt = fakeAltVideo();
    const out = await grabVideoFrame(page(576, 1024), { alt: { src: "https://cdn/hd.mp4", crossOrigin: "use-credentials", offsetS: -0.05 } });
    expect([out.width, out.height]).toEqual([1080, 1920]);
    expect(alt.crossOrigin).toBe("use-credentials");
    expect(alt.seekedTo).toBeCloseTo(12.35);
  });

  it("skips an alt that is known not to be larger", async () => {
    const spy = vi.spyOn(document, "createElement");
    const out = await grabVideoFrame(page(1080, 1920), { alt: { src: "https://cdn/720.mp4", w: 720, h: 1280 } });
    expect(out.width).toBe(1080);
    expect(spy.mock.calls.some(([t]) => t === "video")).toBe(false);
  });

  it("falls back to the page's frame when the alt fails or is slow", async () => {
    fakeAltVideo({ fail: true });
    expect((await grabVideoFrame(page(), { alt: { src: "https://cdn/x.mp4" } })).width).toBe(720);
    vi.restoreAllMocks();
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({ drawImage() {}, getImageData() {} });
    vi.spyOn(HTMLCanvasElement.prototype, "toBlob").mockImplementation((cb) => cb(new Blob(["x"])));
    vi.useFakeTimers();
    fakeAltVideo({ hang: true });
    const slow = grabVideoFrame(page(), { alt: { src: "https://cdn/x.mp4" } });
    await vi.advanceTimersByTimeAsync(8000);
    expect((await slow).width).toBe(720);
  });

  it("fails only when neither video has a frame", async () => {
    await expect(grabVideoFrame(page(0, 0))).rejects.toThrow();
  });
});

describe("the camera on the page", () => {
  const camera = () => {
    const b = document.createElement("button");
    b.className = "sw-rb";
    b.dataset.label = "Baixar este frame";
    b.innerHTML = '<svg></svg><span class="sw-rb-lbl">Baixar este frame</span>';
    document.body.appendChild(b);
    return b;
  };

  it("lights up with the time and size while paused, and goes back when it plays", () => {
    const b = camera();
    const video = document.createElement("video");
    Object.defineProperties(video, { videoWidth: { value: 1080 }, videoHeight: { value: 1920 }, paused: { value: true, writable: true } });
    video.currentTime = 12.4;
    watchFrameBtn(b, video);
    expect(b.classList.contains("sw-frame-on")).toBe(true);
    expect(b.querySelector(".sw-rb-lbl").textContent).toBe("00:12,4 · 1080×1920");
    video.paused = false;
    video.dispatchEvent(new Event("play"));
    expect(b.classList.contains("sw-frame-on")).toBe(false);
    expect(b.querySelector(".sw-rb-lbl").textContent).toBe("Baixar este frame");
  });

  it("opens the menu with only the offered picks and runs the one chosen", () => {
    const b = camera();
    const png = vi.fn();
    const copy = vi.fn();
    openFrameMenu(b, { label: "00:12,4 · 720×1280", png, copy });
    const menu = document.querySelector(".fbw-frame-menu");
    expect(menu.querySelector(".hd").textContent).toBe("Frame 00:12,4 · 720×1280");
    expect([...menu.querySelectorAll("button")].map((x) => x.textContent)).toEqual(["Baixar PNG", "Copiar imagem"]);
    expect(b.classList.contains("sw-menu-open")).toBe(true);
    menu.querySelectorAll("button")[1].click();
    expect(copy).toHaveBeenCalledOnce();
    expect(png).not.toHaveBeenCalled();
    expect(document.querySelector(".fbw-frame-menu")).toBeNull();
    expect(b.classList.contains("sw-menu-open")).toBe(false);
  });
});
