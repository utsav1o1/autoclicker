# Direct-Manipulation AutoClicker 🖱️🚀

A powerful, intuitive, and modern Chrome extension for automated clicking and scrolling with a direct-manipulation interface. Replicates the best features of popular mobile auto-clickers with a premium glassmorphic UI.

![AutoClicker Preview](https://via.placeholder.com/800x450.png?text=Direct-Manipulation+AutoClicker+Preview)

## ✨ Features

- **Direct-Manipulation UI**: Drag and drop numbered click targets and swipe paths exactly where you need them.
- **Multi-Point Sequencing**: Execute complex patterns involving both individual clicks and multi-directional swipes.
- **Strict Ordering**: Actions are executed in the exact order they were added (1, 2, 3, Swipe 4...).
- **Robust Desktop Scrolling**: Dual-simulation engine combining `WheelEvents` and direct `scrollTop` manipulation for maximum compatibility on desktop sites.
- **Premium Design**: A beautiful, translucent glassmorphic toolbar that can be collapsed or moved.
- **Persistent State**: Toolbar positions, target configurations, and even the "closed" state are persisted across page refreshes.
- **Easy Re-activation**: Closed the toolbar? Just click the extension icon in your browser bar to bring it back.

## 🛠️ Installation

1. Clone this repository or download the source code.
2. Open Chrome and navigate to `chrome://extensions/`.
3. Enable **Developer mode** (toggle in the top right).
4. Click **Load unpacked** and select the project folder.

## 🚀 How to Use

1. Click the **+** button to add a Click Target. Drag it to your desired button.
2. Click the **~** button to add a Swipe Path. Drag the **S** (Start) and **E** (End) nodes.
3. Pulse/Click on a target to open its **Config Popover** (adjust delay/duration).
4. Press the **Play** button to start the sequence.
5. Use the **X** to clear everything and close the toolbar. Re-open it via the extension icon.

## 📁 Technical Architecture

- **Manifest V3**: Modern extension architecture.
- **Shadow DOM**: UI isolation to prevent styling conflicts with websites.
- **Custom Execution Engine**: Cancellable async loop with hit-testing and event dispatching.
- **Storage API**: Persistent settings using `chrome.storage.local`.

## 📜 License

MIT License - feel free to use and modify for your own projects!
