// content/engine.js

class ACEngine {
  constructor(targetManager) {
    this.tm = targetManager;
    this.isRunning = false;
    this.currentIndex = 0;
    this.timerId = null;
  }

  start() {
    const targets = this.tm.getTargets();
    if (targets.length === 0) return false;

    if (this.isRunning) this.stop();
    this.isRunning = true;
    this.currentIndex = 0;

    // Global safety timer logic could be added here later if needed
    console.log("[AC] Engine started");
    this.runNext();
    return true;
  }

  stop() {
    if (this.timerId) {
      clearTimeout(this.timerId);
      this.timerId = null;
    }

    // Reset any active target UI states
    const targets = this.tm.getTargets();
    targets.forEach((t) => this.tm.setActiveColor(t.id, false));

    this.isRunning = false;
    console.log("[AC] Engine stopped");
  }

  async runNext() {
    if (!this.isRunning) return;

    let targets = this.tm.getTargets();
    // Strictly sort by creation time so 1, 2, 3, Swipe 4... always follow the order they were added
    targets = [...targets].sort(
      (a, b) => (a.createdAt || 0) - (b.createdAt || 0),
    );

    if (targets.length === 0) {
      this.stop();
      return;
    }

    const t = targets[this.currentIndex];

    // Visual cue
    this.tm.setActiveColor(t.id, true);

    try {
      if (t.type === "click") {
        await this.executeClick(t);
      } else if (t.type === "swipe") {
        await this.executeSwipe(t);
      }
    } catch (e) {
      console.error("[AC] Error executing target", t, e);
    }

    if (!this.isRunning) {
      this.tm.setActiveColor(t.id, false);
      return;
    }

    // Done executing, wait for delay
    this.tm.setActiveColor(t.id, false);

    const delay = Math.max(50, t.delayMs || 1000);
    this.currentIndex = (this.currentIndex + 1) % targets.length;

    this.timerId = setTimeout(() => {
      this.runNext();
    }, delay);
  }

  async executeClick(target) {
    return new Promise((resolve) => {
      this.tm.temporarilyHide(target.id);

      // We use a small timeout to ensure the browser has processed the "display: none"
      // before we perform the hit test with elementFromPoint.
      setTimeout(() => {
        if (!this.isRunning) {
          this.tm.show(target.id);
          return resolve();
        }

        const el = document.elementFromPoint(target.x, target.y);

        if (el) {
          const isIframe = el.tagName && el.tagName.toLowerCase() === "iframe";
          if (!isIframe) {
            const opts = {
              bubbles: true,
              cancelable: true,
              view: window,
              clientX: target.x,
              clientY: target.y,
            };

            // Dispatch sequence
            el.dispatchEvent(new MouseEvent("mousedown", opts));
            el.dispatchEvent(new MouseEvent("mouseup", opts));
            el.dispatchEvent(new MouseEvent("click", opts));

            // Proactive focus for inputs
            if (typeof el.focus === "function") el.focus();

            // Fallback for some specific elements
            if (el.tagName === "BUTTON" || el.tagName === "A") {
              el.click();
            }
          }
        }

        this.tm.show(target.id);
        resolve();
      }, 10);
    });
  }

  async executeSwipe(target) {
    return new Promise((resolve) => {
      this.tm.temporarilyHide(target.id);

      requestAnimationFrame(() => {
        if (!this.isRunning) {
          this.tm.show(target.id);
          return resolve();
        }

        const startEl =
          document.elementFromPoint(target.startX, target.startY) ||
          document.body;

        // Find the actual scrollable element
        let scrollParent = this.getScrollParent(startEl);

        const opts = {
          bubbles: true,
          cancelable: true,
          view: window,
          clientX: target.startX,
          clientY: target.startY,
        };

        startEl.dispatchEvent(new MouseEvent("mousedown", opts));

        const steps = 30;
        const duration = target.durationMs || 500;
        const stepTime = duration / steps;

        // Total distance to scroll
        const totalDeltaX = target.endX - target.startX;
        const totalDeltaY = target.endY - target.startY;

        let currentStep = 0;
        const moveInterval = setInterval(() => {
          currentStep++;
          if (!this.isRunning || currentStep > steps) {
            clearInterval(moveInterval);

            const endX =
              target.startX +
              (totalDeltaX * Math.min(currentStep, steps)) / steps;
            const endY =
              target.startY +
              (totalDeltaY * Math.min(currentStep, steps)) / steps;

            const endEl = document.elementFromPoint(endX, endY) || startEl;
            endEl.dispatchEvent(
              new MouseEvent("mouseup", {
                ...opts,
                clientX: endX,
                clientY: endY,
              }),
            );

            this.tm.show(target.id);
            resolve();
            return;
          }

          const progress = currentStep / steps;
          const x = target.startX + totalDeltaX * progress;
          const y = target.startY + totalDeltaY * progress;

          const moveOpts = { ...opts, clientX: x, clientY: y };

          // 1. Dispatch move events
          document.dispatchEvent(new MouseEvent("mousemove", moveOpts));
          if (startEl && startEl !== document.body) {
            startEl.dispatchEvent(new MouseEvent("mousemove", moveOpts));
          }

          // 2. Dispatch WheelEvent
          const deltaX = totalDeltaX / steps;
          const deltaY = totalDeltaY / steps;
          const wheelEl = document.elementFromPoint(x, y) || startEl;
          wheelEl.dispatchEvent(
            new WheelEvent("wheel", {
              ...moveOpts,
              deltaX: -deltaX,
              deltaY: -deltaY,
              deltaMode: 0,
            }),
          );

          // 3. Direct DOM Scroll Manipulation (Robust Desktop Scroll)
          // We negate the deltas because swiping UP scrolls DOWN (scrollTop increases)
          if (scrollParent) {
            if (
              scrollParent === document.body ||
              scrollParent === document.documentElement
            ) {
              window.scrollBy(-deltaX, -deltaY);
            } else {
              scrollParent.scrollLeft -= deltaX;
              scrollParent.scrollTop -= deltaY;
            }
          }
        }, stepTime);
      });
    });
  }

  getScrollParent(el) {
    if (!el) return null;
    let node = el;
    while (node && node !== document.documentElement) {
      const style = window.getComputedStyle(node);
      const overflowY = style.overflowY;
      const overflowX = style.overflowX;

      const isScrollable =
        (overflowY === "auto" || overflowY === "scroll") &&
        node.scrollHeight > node.clientHeight;
      const isScrollableX =
        (overflowX === "auto" || overflowX === "scroll") &&
        node.scrollWidth > node.clientWidth;

      if (isScrollable || isScrollableX) return node;
      node = node.parentElement;
    }
    return document.documentElement;
  }
}

window.ACEngine = ACEngine;
