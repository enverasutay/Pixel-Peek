# Pixel Peek – Hover Color Picker

Hover over any color on a web page, see its code, and copy it with one click.
Pixel Peek reads the actual pixel on screen, so it works on images, gradients and videos too.

![Pixel Peek](store/images/screenshot-1.png)

## Features

- Pixel-grid magnifier that shows the color under your cursor up close
- **HEX**, **RGB** and **HSL** formats
- One-click copy to clipboard
- History of your last 30 colors (copy them again from the popup)
- Keyboard shortcut: **Alt+Shift+C**
- No data collection, no network requests

## Usage

| Action | What it does |
|---|---|
| Click | Copy the color and close |
| Shift + click | Copy and keep picking |
| F | Switch between HEX / RGB / HSL |
| Arrow keys | Move 1 pixel |
| Enter | Copy |
| Esc / right-click | Exit |

## Install

### From the Chrome Web Store
_(Link coming soon.)_

### Manually (developer mode)
1. [Download this repository as a ZIP](https://github.com/enverasutay/Pixel-Peek/archive/refs/heads/main.zip) and extract it.
2. Open `chrome://extensions` in Chrome.
3. Turn on **Developer mode** (top right).
4. Click **Load unpacked** and select the extracted folder.

## How it works

When you start the picker, the extension takes a screenshot of the visible part of the tab
(`chrome.tabs.captureVisibleTab`) and reads the pixel under your cursor from it.
The screenshot stays in memory only. It is never saved or sent anywhere.

## Permissions

- `activeTab`: access to the current tab, only when you start the picker
- `scripting`: to add the magnifier to the page
- `storage`: to keep your color history and format preference on your device

## Privacy

See the [privacy policy](PRIVACY.md).

## License

MIT
