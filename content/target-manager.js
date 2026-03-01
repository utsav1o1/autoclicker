// content/target-manager.js

class TargetManager {
  constructor() {
    this.targets = [];
    this.container = null;
    this.shadow = null;
    this.activePopover = null;

    // Drag state
    this.dragTargetId = null;
    this.dragNodeType = null; // 'click', 'start', 'end'
    this.dragOffset = { x: 0, y: 0 };
    this.isDragging = false;
  }

  async init() {
    if (document.querySelector("[data-ac-targets]")) return;

    this.container = document.createElement("div");
    this.container.setAttribute("data-ac-targets", "true");
    this.container.style.cssText = `
      position: fixed;
      top: 0;
      left: 0;
      width: 100vw;
      height: 100vh;
      pointer-events: none; 
      z-index: 2147483645;
    `;

    this.shadow = this.container.attachShadow({ mode: "open" });
    const cssText = await this.fetchCSS();

    this.shadow.innerHTML = `
      <style>${cssText}</style>
      <svg class="ac-svg-layer" id="svgLayer"></svg>
      <div id="targetLayer"></div>
    `;
    document.documentElement.appendChild(this.container);

    this.attachGlobalEvents();
  }

  async fetchCSS() {
    try {
      const url = chrome.runtime.getURL("content/target.css");
      const response = await fetch(url);
      return await response.text();
    } catch (e) {
      return "";
    }
  }

  loadTargets(targets) {
    this.targets = targets || [];
    this.render();
  }

  getTargets() {
    return this.targets;
  }

  temporarilyHide(targetId) {
    const layer = this.shadow.getElementById("targetLayer");
    const svgLayer = this.shadow.getElementById("svgLayer");

    const els = layer.querySelectorAll(`[data-id="${targetId}"]`);
    els.forEach((el) => {
      el.style.opacity = "0.3";
      el.style.pointerEvents = "none";
    });

    if (svgLayer) {
      const line = svgLayer.querySelector(`#ac-line-${targetId}`);
      if (line) {
        line.style.opacity = "0.3";
        line.style.pointerEvents = "none";
      }
    }
  }

  show(targetId) {
    const layer = this.shadow.getElementById("targetLayer");
    const svgLayer = this.shadow.getElementById("svgLayer");

    const els = layer.querySelectorAll(`[data-id="${targetId}"]`);
    els.forEach((el) => {
      el.style.opacity = "1";
      el.style.pointerEvents = "auto";
    });

    if (svgLayer) {
      const line = svgLayer.querySelector(`#ac-line-${targetId}`);
      if (line) {
        line.style.opacity = "1";
        line.style.pointerEvents = "auto";
      }
    }
  }

  setActiveColor(targetId, isActive) {
    const layer = this.shadow.getElementById("targetLayer");
    const els = layer.querySelectorAll(`[data-id="${targetId}"]`);
    els.forEach((el) => {
      if (isActive) el.classList.add("active-run");
      else el.classList.remove("active-run");
    });
  }

  addClickTarget() {
    const id = Date.now().toString();
    const x = window.innerWidth / 2;
    const y = window.innerHeight / 2;
    this.targets.push({
      id,
      type: "click",
      x,
      y,
      delayMs: 1000,
      createdAt: Date.now(),
    });
    this.render();
    this.save();
  }

  addSwipeTarget() {
    const id = Date.now().toString();
    const cx = window.innerWidth / 2;
    const cy = window.innerHeight / 2;
    this.targets.push({
      id,
      type: "swipe",
      startX: cx,
      startY: cy + 50,
      endX: cx,
      endY: cy - 150,
      durationMs: 500,
      delayMs: 1000,
      createdAt: Date.now(),
    });
    this.render();
    this.save();
  }

  removeLastTarget() {
    if (this.targets.length > 0) {
      if (this.activePopover) this.closePopover();
      this.targets.pop();
      this.render();
      this.save();
    }
  }

  clearAll() {
    this.targets = [];
    if (this.activePopover) this.closePopover();
    this.render();
    this.save();
  }

  render() {
    const layer = this.shadow.getElementById("targetLayer");
    const svgLayer = this.shadow.getElementById("svgLayer");

    layer.innerHTML = "";
    svgLayer.innerHTML = "";

    let seqNumber = 1;

    this.targets.forEach((t) => {
      if (t.type === "click") {
        const el = document.createElement("div");
        el.className = "ac-target";
        el.dataset.id = t.id;
        el.dataset.nodeType = "click";
        el.style.left = `${t.x}px`;
        el.style.top = `${t.y}px`;
        el.style.pointerEvents = "auto";
        el.textContent = seqNumber++;
        el.addEventListener("pointerdown", (e) =>
          this.onTargetPointerDown(e, t.id, "click"),
        );
        layer.appendChild(el);
      } else if (t.type === "swipe") {
        const seq = seqNumber++;

        // Start Node
        const sEl = document.createElement("div");
        sEl.className = "ac-target ac-target-swipe-start";
        sEl.dataset.id = t.id;
        sEl.dataset.nodeType = "start";
        sEl.style.left = `${t.startX}px`;
        sEl.style.top = `${t.startY}px`;
        sEl.style.pointerEvents = "auto";
        sEl.innerHTML = `<span style="font-size:10px;">S${seq}</span>`;
        sEl.addEventListener("pointerdown", (e) =>
          this.onTargetPointerDown(e, t.id, "start"),
        );
        layer.appendChild(sEl);

        // End Node
        const eEl = document.createElement("div");
        eEl.className = "ac-target ac-target-swipe-end";
        eEl.dataset.id = t.id;
        eEl.dataset.nodeType = "end";
        eEl.style.left = `${t.endX}px`;
        eEl.style.top = `${t.endY}px`;
        eEl.style.pointerEvents = "auto";
        eEl.innerHTML = `<span style="font-size:10px;">E${seq}</span>`;
        eEl.addEventListener("pointerdown", (e) =>
          this.onTargetPointerDown(e, t.id, "end"),
        );
        layer.appendChild(eEl);

        // Connecting Line
        const line = document.createElementNS(
          "http://www.w3.org/2000/svg",
          "line",
        );
        line.setAttribute("x1", t.startX);
        line.setAttribute("y1", t.startY);
        line.setAttribute("x2", t.endX);
        line.setAttribute("y2", t.endY);
        line.setAttribute("class", "ac-swipe-line");
        line.id = `ac-line-${t.id}`;

        // Arrowhead definition
        if (!svgLayer.querySelector("#arrowhead")) {
          const defs = document.createElementNS(
            "http://www.w3.org/2000/svg",
            "defs",
          );
          defs.innerHTML = `
    < marker id = "arrowhead" markerWidth = "10" markerHeight = "7" 
             refX = "9" refY = "3.5" orient = "auto" >
    <polygon points="0 0, 10 3.5, 0 7" fill="rgba(234, 67, 53, 0.8)" />
             </marker >
      `;
          svgLayer.appendChild(defs);
        }
        line.setAttribute("marker-end", "url(#arrowhead)");
        svgLayer.appendChild(line);
      }
    });
  }

  onTargetPointerDown(e, targetId, nodeType) {
    e.preventDefault();
    e.stopPropagation();

    this.dragTargetId = targetId;
    this.dragNodeType = nodeType;
    this.isDragging = false;

    const rect = e.target.getBoundingClientRect();
    const centerX = rect.left + rect.width / 2;
    const centerY = rect.top + rect.height / 2;

    this.dragOffset.x = e.clientX - centerX;
    this.dragOffset.y = e.clientY - centerY;
  }

  attachGlobalEvents() {
    window.addEventListener(
      "pointermove",
      (e) => {
        if (!this.dragTargetId) return;
        this.isDragging = true;
        if (this.activePopover) this.closePopover();

        const target = this.targets.find((t) => t.id === this.dragTargetId);
        if (!target) return;

        let newX = e.clientX - this.dragOffset.x;
        let newY = e.clientY - this.dragOffset.y;
        newX = Math.max(0, Math.min(newX, window.innerWidth));
        newY = Math.max(0, Math.min(newY, window.innerHeight));

        const layer = this.shadow.getElementById("targetLayer");

        if (target.type === "click") {
          target.x = newX;
          target.y = newY;
          const el = layer.querySelector(`[data-id="${target.id}"]`);
          if (el) {
            el.style.left = `${target.x}px`;
            el.style.top = `${target.y}px`;
          }
        } else if (target.type === "swipe") {
          const svgLayer = this.shadow.getElementById("svgLayer");
          const line = svgLayer.querySelector(`#ac-line-${target.id}`);

          if (this.dragNodeType === "start") {
            target.startX = newX;
            target.startY = newY;
            const el = layer.querySelector(
              `[data-id="${target.id}"][data-node-type="start"]`,
            );
            if (el) {
              el.style.left = `${newX}px`;
              el.style.top = `${newY}px`;
            }
            if (line) {
              line.setAttribute("x1", newX);
              line.setAttribute("y1", newY);
            }
          } else if (this.dragNodeType === "end") {
            target.endX = newX;
            target.endY = newY;
            const el = layer.querySelector(
              `[data-id="${target.id}"][data-node-type="end"]`,
            );
            if (el) {
              el.style.left = `${newX}px`;
              el.style.top = `${newY}px`;
            }
            if (line) {
              line.setAttribute("x2", newX);
              line.setAttribute("y2", newY);
            }
          }
        }
      },
      { passive: false },
    );

    window.addEventListener("pointerup", () => {
      if (this.dragTargetId) {
        if (!this.isDragging) {
          this.openPopover(this.dragTargetId);
        } else {
          this.save();
        }
        this.dragTargetId = null;
        this.dragNodeType = null;
        this.isDragging = false;
      }
    });

    window.addEventListener("pointerdown", (e) => {
      if (this.activePopover && !e.target.closest("[data-ac-targets]")) {
        this.closePopover();
      }
    });
  }

  openPopover(targetId) {
    this.closePopover();

    const target = this.targets.find((t) => t.id === targetId);
    if (!target) return;

    let popX, popY;
    if (target.type === "click") {
      popX = target.x;
      popY = target.y;
    } else {
      // Middle of swipe
      popX = (target.startX + target.endX) / 2;
      popY = (target.startY + target.endY) / 2;
    }

    const layer = this.shadow.getElementById("targetLayer");
    const pop = document.createElement("div");
    pop.className = "ac-popover";
    pop.style.pointerEvents = "auto";
    pop.style.left = `${popX + 25}px`;
    pop.style.top = `${popY - 25}px`;

    const seqHtml = target.type === "click" ? `Click Config` : `Swipe Config`;

    let extraInputs = "";
    if (target.type === "swipe") {
      extraInputs = `
        <div class="ac-input-row">
          <label>Swipe Duration (ms)</label>
          <input type="number" id="acDurationInput" class="ac-input" value="${target.durationMs}" min="100" step="100">
        </div>
      `;
    }

    pop.innerHTML = `
      <div class="ac-popover-title">${seqHtml}</div>
      ${extraInputs}
      <div class="ac-input-row">
        <label>Wait After (ms)</label>
        <input type="number" id="acDelayInput" class="ac-input" value="${target.delayMs}" min="50" step="100">
      </div>
      <button class="ac-popover-close" id="acPopClose">Done</button>
    `;

    layer.appendChild(pop);
    this.activePopover = pop;

    const delayInput = pop.querySelector("#acDelayInput");
    delayInput.addEventListener("change", (e) => {
      let val = parseInt(e.target.value, 10);
      if (isNaN(val) || val < 50) val = 50;
      target.delayMs = val;
      e.target.value = val;
      this.save();
    });

    if (target.type === "swipe") {
      const durInput = pop.querySelector("#acDurationInput");
      durInput.addEventListener("change", (e) => {
        let val = parseInt(e.target.value, 10);
        if (isNaN(val) || val < 100) val = 100;
        target.durationMs = val;
        e.target.value = val;
        this.save();
      });
    }

    pop.querySelector("#acPopClose").addEventListener("click", () => {
      this.closePopover();
    });
  }

  closePopover() {
    if (this.activePopover) {
      this.activePopover.remove();
      this.activePopover = null;
    }
  }

  save() {
    window.ACStorage.set({ acTargets: this.targets }).catch(console.error);
  }
}

window.ACTargetManager = TargetManager;
