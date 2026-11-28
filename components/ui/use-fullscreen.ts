"use client";

import * as React from "react";

type FullscreenMode =
  | { kind: "inline" }
  | { kind: "native" }
  | { kind: "viewport"; inlineHeight: number; trigger: HTMLButtonElement };

export function useFullscreen() {
  const containerRef = React.useRef<HTMLDivElement>(null);
  const requestPending = React.useRef(false);
  const [mode, setMode] = React.useState<FullscreenMode>({ kind: "inline" });
  const viewport = mode.kind === "viewport" ? mode : null;

  React.useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    function syncNativeFullscreen() {
      if (document.fullscreenElement === container) {
        setMode({ kind: "native" });
      } else {
        setMode((current) => current.kind === "native" ? { kind: "inline" } : current);
      }
    }

    document.addEventListener("fullscreenchange", syncNativeFullscreen);
    return () => {
      document.removeEventListener("fullscreenchange", syncNativeFullscreen);
      if (document.fullscreenElement === container) {
        void document.exitFullscreen().catch(() => {});
      }
    };
  }, []);

  React.useLayoutEffect(() => {
    if (!viewport || !containerRef.current) return;

    // Keep the media mounted in place and disable everything outside the overlay.
    const background: Element[] = [];
    for (let node: Element = containerRef.current; node.parentElement && node !== document.body; node = node.parentElement) {
      for (const sibling of node.parentElement.children) {
        if (sibling !== node && !sibling.hasAttribute("inert")) {
          sibling.setAttribute("inert", "");
          background.push(sibling);
        }
      }
    }
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    viewport.trigger.focus({ preventScroll: true });

    function handleEscape(event: KeyboardEvent) {
      if (event.key === "Escape" && !event.defaultPrevented) {
        event.preventDefault();
        setMode({ kind: "inline" });
      }
    }
    document.addEventListener("keydown", handleEscape);

    return () => {
      document.removeEventListener("keydown", handleEscape);
      document.body.style.overflow = overflow;
      for (const sibling of background) sibling.removeAttribute("inert");
      if (viewport.trigger.isConnected) viewport.trigger.focus({ preventScroll: true });
    };
  }, [viewport]);

  async function toggleFullscreen(event: React.MouseEvent<HTMLButtonElement>) {
    const container = containerRef.current;
    if (!container) return;

    if (viewport) {
      setMode({ kind: "inline" });
      return;
    }
    if (document.fullscreenElement === container) {
      await document.exitFullscreen().catch(() => {});
      return;
    }
    if (requestPending.current) return;

    const trigger = event.currentTarget;
    if (typeof container.requestFullscreen === "function") {
      requestPending.current = true;
      try {
        await container.requestFullscreen();
        if (document.fullscreenElement === container) {
          trigger.focus({ preventScroll: true });
        }
        return;
      } catch {
        // Some mobile browsers expose the API but reject fullscreen for this element.
      } finally {
        requestPending.current = false;
      }
    }

    if (container.isConnected) {
      setMode({ kind: "viewport", inlineHeight: container.offsetHeight, trigger });
    }
  }

  return {
    containerRef,
    isFullscreen: mode.kind !== "inline",
    isViewportFullscreen: !!viewport,
    inlineHeight: viewport?.inlineHeight,
    fullscreenClassName: viewport
      ? "fixed inset-0 z-[70] h-dvh overflow-hidden overscroll-none bg-black"
      : mode.kind === "native" ? "relative size-full bg-black" : undefined,
    toggleFullscreen,
  };
}
