// content/toolbar.js

class ACToolbar {
  constructor() {
    this.host = null;
    this.shadow = null;
    this.position = { left: 20, top: 100 };
    this.isDragging = false;
    this.dragOffset = { x: 0, y: 0 };
    this.isCollapsed = false;

    // Callbacks provided by main.js
    this.onPlay = null;
    this.onPause = null;
    this.onAddClick = null;
    this.onAddSwipe = null;
    this.onRemoveLast = null;
    this.onSettings = null;
    this.onClose = null;

    this.isPlaying = false;
  }

  async init() {
    if (document.querySelector("[data-ac-toolbar]")) return;

    const data = await window.ACStorage.get([
      "tbPosition",
      "tbCollapsed",
      "acToolbarHidden",
    ]);
    if (data.tbPosition) this.position = data.tbPosition;
    if (data.tbCollapsed !== undefined) this.isCollapsed = data.tbCollapsed;

    // If hidden, don't create DOM unless explicitly called via show()
    if (data.acToolbarHidden) return;

    await this.createDOM();
    this.attachDragEvents();
    this.attachButtonEvents();
    this.applyPosition();
  }

  async show() {
    if (document.querySelector("[data-ac-toolbar]")) {
      // Already there, just make sure it's visible if we move to a display:block/none later
      return;
    }
    await window.ACStorage.set({ acToolbarHidden: false });
    await this.createDOM();
    this.attachDragEvents();
    this.attachButtonEvents();
    this.applyPosition();
  }

  async fetchCSS() {
    try {
      const url = chrome.runtime.getURL("content/toolbar.css");
      const response = await fetch(url);
      return await response.text();
    } catch (err) {
      console.warn("Could not load toolbar CSS", err);
      return "";
    }
  }

  getIcons() {
    return {
      drag: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="9" cy="5" r="1"/><circle cx="9" cy="12" r="1"/><circle cx="9" cy="19" r="1"/><circle cx="15" cy="5" r="1"/><circle cx="15" cy="12" r="1"/><circle cx="15" cy="19" r="1"/></svg>`,
      play: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="5 3 19 12 5 21 5 3"></polygon></svg>`,
      pause: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="6" y="4" width="4" height="16"></rect><rect x="14" y="4" width="4" height="16"></rect></svg>`,
      plus: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>`,
      swipe: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 19V5"></path><polyline points="5 12 12 5 19 12"></polyline></svg>`,
      minus: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="5" y1="12" x2="19" y2="12"></line></svg>`,
      settings: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"></circle><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"></path></svg>`,
      collapse: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg>`,
      expand: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18l6-6-6-6"/></svg>`,
      close: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>`,
    };
  }

  async createDOM() {
    this.host = document.createElement("div");
    this.host.setAttribute("data-ac-toolbar", "true");
    this.host.style.cssText = `
      position: fixed;
      z-index: 2147483647;
      top: ${this.position.top}px;
      left: ${this.position.left}px;
    `;

    this.shadow = this.host.attachShadow({ mode: "open" });
    const cssText = await this.fetchCSS();
    const icons = this.getIcons();

    this.shadow.innerHTML = `
      <style>${cssText}</style>
      <div class="ac-toolbar ${this.isCollapsed ? "collapsed" : ""}" id="acToolbar">
        <div class="ac-drag-handle" id="acDragBtn" title="Drag to move">${icons.drag}</div>
        <button class="ac-btn" id="acToggleBtn" title="Collapse/Expand">${this.isCollapsed ? icons.expand : icons.collapse}</button>
        <button class="ac-btn danger" id="acCloseBtn" title="Close Toolbar">${icons.close}</button>
        
        <div class="ac-divider"></div>

        <button class="ac-btn primary" id="acPlayBtn" title="Play">${icons.play}</button>
        <button class="ac-btn primary" id="acPauseBtn" title="Pause" style="display:none;">${icons.pause}</button>
        
        <div class="ac-divider"></div>
        
        <button class="ac-btn" id="acAddClickBtn" title="Add Click Target">${icons.plus}</button>
        <button class="ac-btn" id="acAddSwipeBtn" title="Add Swipe Target">${icons.swipe}</button>
        <button class="ac-btn danger" id="acRemoveBtn" title="Remove Last Target">${icons.minus}</button>
        
        <div class="ac-divider"></div>
        
        <button class="ac-btn" id="acSettingsBtn" title="Settings">${icons.settings}</button>
      </div>
    `;

    document.documentElement.appendChild(this.host);
  }

  attachDragEvents() {
    const handle = this.shadow.getElementById("acDragBtn");

    handle.addEventListener("pointerdown", (e) => {
      this.isDragging = true;
      this.dragOffset.x = e.clientX - this.position.left;
      this.dragOffset.y = e.clientY - this.position.top;
      this.shadow.getElementById("acToolbar").classList.add("dragging");
      e.preventDefault();
    });

    window.addEventListener(
      "pointermove",
      (e) => {
        if (!this.isDragging) return;
        this.position.left = e.clientX - this.dragOffset.x;
        this.position.top = e.clientY - this.dragOffset.y;

        this.position.left = Math.max(
          0,
          Math.min(
            this.position.left,
            window.innerWidth - this.host.offsetWidth,
          ),
        );
        this.position.top = Math.max(
          0,
          Math.min(
            this.position.top,
            window.innerHeight - this.host.offsetHeight,
          ),
        );

        this.applyPosition();
      },
      { passive: false },
    );

    window.addEventListener("pointerup", (e) => {
      if (this.isDragging) {
        this.isDragging = false;
        this.shadow.getElementById("acToolbar").classList.remove("dragging");
        window.ACStorage.set({ tbPosition: this.position });
      }
    });
  }

  attachButtonEvents() {
    const playBtn = this.shadow.getElementById("acPlayBtn");
    const pauseBtn = this.shadow.getElementById("acPauseBtn");
    const addClickBtn = this.shadow.getElementById("acAddClickBtn");
    const addSwipeBtn = this.shadow.getElementById("acAddSwipeBtn");
    const removeBtn = this.shadow.getElementById("acRemoveBtn");
    const settingsBtn = this.shadow.getElementById("acSettingsBtn");
    const toggleBtn = this.shadow.getElementById("acToggleBtn");
    const closeBtn = this.shadow.getElementById("acCloseBtn");

    playBtn.addEventListener("click", () => {
      if (this.onPlay) this.onPlay();
    });

    pauseBtn.addEventListener("click", () => {
      if (this.onPause) this.onPause();
    });

    addClickBtn.addEventListener("click", () => {
      if (this.onAddClick) this.onAddClick();
    });

    addSwipeBtn.addEventListener("click", () => {
      if (this.onAddSwipe) this.onAddSwipe();
    });

    removeBtn.addEventListener("click", () => {
      if (this.onRemoveLast) this.onRemoveLast();
    });

    settingsBtn.addEventListener("click", () => {
      if (this.onSettings) this.onSettings();
    });

    toggleBtn.addEventListener("click", () => {
      this.isCollapsed = !this.isCollapsed;
      const t = this.shadow.getElementById("acToolbar");
      t.classList.toggle("collapsed", this.isCollapsed);
      const icons = this.getIcons();
      toggleBtn.innerHTML = this.isCollapsed ? icons.expand : icons.collapse;
      window.ACStorage.set({ tbCollapsed: this.isCollapsed });
    });

    closeBtn.addEventListener("click", () => {
      if (
        confirm(
          "Close AutoClicker toolbar? This will stop any running actions and clear all targets.",
        )
      ) {
        if (this.onPause) this.onPause();
        if (this.onClose) this.onClose();
        window.ACStorage.set({ acToolbarHidden: true });
        this.host.remove();
        this.host = null;
      }
    });
  }

  setPlayingState(isPlaying) {
    this.isPlaying = isPlaying;
    const playBtn = this.shadow.getElementById("acPlayBtn");
    const pauseBtn = this.shadow.getElementById("acPauseBtn");

    if (isPlaying) {
      playBtn.style.display = "none";
      pauseBtn.style.display = "flex";

      // Disable editing while playing
      this.shadow.getElementById("acAddClickBtn").style.opacity = "0.5";
      this.shadow.getElementById("acAddSwipeBtn").style.opacity = "0.5";
      this.shadow.getElementById("acRemoveBtn").style.opacity = "0.5";
      this.shadow.getElementById("acAddClickBtn").style.pointerEvents = "none";
      this.shadow.getElementById("acAddSwipeBtn").style.pointerEvents = "none";
      this.shadow.getElementById("acRemoveBtn").style.pointerEvents = "none";
    } else {
      playBtn.style.display = "flex";
      pauseBtn.style.display = "none";

      this.shadow.getElementById("acAddClickBtn").style.opacity = "1";
      this.shadow.getElementById("acAddSwipeBtn").style.opacity = "1";
      this.shadow.getElementById("acRemoveBtn").style.opacity = "1";
      this.shadow.getElementById("acAddClickBtn").style.pointerEvents = "auto";
      this.shadow.getElementById("acAddSwipeBtn").style.pointerEvents = "auto";
      this.shadow.getElementById("acRemoveBtn").style.pointerEvents = "auto";
    }
  }

  applyPosition() {
    if (this.host) {
      this.host.style.left = `${this.position.left}px`;
      this.host.style.top = `${this.position.top}px`;
    }
  }
}

window.ACToolbar = ACToolbar;
