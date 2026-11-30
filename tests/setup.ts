import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach, vi } from "vitest";

const memoryStorage = new Map<string, string>();

afterEach(() => {
  cleanup();
  memoryStorage.clear();
});

// jsdom renders <dialog> but does not implement the modal methods.
if (typeof HTMLDialogElement !== "undefined") {
  HTMLDialogElement.prototype.showModal = function showModal() {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function close() {
    this.open = false;
    this.dispatchEvent(new Event("close"));
  };
}

Object.defineProperty(navigator, "clipboard", {
  configurable: true,
  value: {
    writeText: vi.fn(async () => undefined),
  },
});

Object.defineProperty(window, "localStorage", {
  configurable: true,
  value: {
    getItem: (key: string) => memoryStorage.get(key) ?? null,
    setItem: (key: string, value: string) => {
      memoryStorage.set(key, String(value));
    },
    removeItem: (key: string) => {
      memoryStorage.delete(key);
    },
    clear: () => {
      memoryStorage.clear();
    },
  },
});

Object.defineProperty(window, "print", {
  configurable: true,
  value: vi.fn(),
});

Object.defineProperty(window, "matchMedia", {
  configurable: true,
  value: vi.fn().mockImplementation((query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: vi.fn(),
    removeListener: vi.fn(),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    dispatchEvent: vi.fn(),
  })),
});

Object.defineProperty(URL, "createObjectURL", {
  configurable: true,
  value: vi.fn(() => "blob:shopaged-test"),
});

Object.defineProperty(URL, "revokeObjectURL", {
  configurable: true,
  value: vi.fn(),
});

if (typeof HTMLElement !== "undefined") {
  HTMLElement.prototype.scrollIntoView = vi.fn();
}

if (typeof HTMLAnchorElement !== "undefined") {
  HTMLAnchorElement.prototype.click = vi.fn();
}

// axe-core probes canvas text metrics to detect icon-font ligatures. jsdom has
// no canvas implementation, so provide the small 2D surface axe and PNG export use.
if (typeof HTMLCanvasElement !== "undefined") {
  HTMLCanvasElement.prototype.toDataURL = vi.fn(() => "data:image/png;base64,test");
  HTMLCanvasElement.prototype.getContext = vi.fn(() => {
    const canvas = document.createElement("canvas");
    return {
      canvas,
      fillStyle: "#ffffff",
      strokeStyle: "#000000",
      lineWidth: 1,
      font: "12px sans-serif",
      textAlign: "left",
      fillRect: vi.fn(),
      strokeRect: vi.fn(),
      fillText: vi.fn(),
      beginPath: vi.fn(),
      moveTo: vi.fn(),
      lineTo: vi.fn(),
      stroke: vi.fn(),
      setLineDash: vi.fn(),
      createLinearGradient: vi.fn(() => ({ addColorStop: vi.fn() })),
      measureText: vi.fn(() => ({ width: 20 })),
      getImageData: vi.fn(() => ({ data: new Uint8ClampedArray(4) })),
    };
  }) as unknown as typeof HTMLCanvasElement.prototype.getContext;
}

if (typeof File !== "undefined" && typeof File.prototype.text !== "function") {
  Object.defineProperty(File.prototype, "text", {
    configurable: true,
    value: function readText(this: File) {
      return new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result ?? ""));
        reader.onerror = () => reject(reader.error);
        reader.readAsText(this);
      });
    },
  });
}
