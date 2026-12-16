# Chrome Web Store — Listing text

Copy and paste these into the Developer Dashboard fields.

---

## Store listing

**Name** (comes from manifest.json): Pixel Peek – Hover Color Picker

**Summary** (max 132 characters):
Hover over any color on a page, see its HEX, RGB or HSL code and copy it with one click.

**Description:**

Pixel Peek finds the exact color code of anything on a web page in seconds.

How to use:
• Click the icon or press Alt+Shift+C
• Hover over any color; the magnifier shows the pixels up close
• Click, and the color code is copied to your clipboard

Features:
• Pixel-grid magnifier for precise picking
• HEX, RGB and HSL formats (press F to switch)
• Works on images, gradients and videos, anything you see on screen
• Shift + click to pick several colors in a row
• Arrow keys for 1-pixel adjustments
• History of your last 30 colors, click to copy again

Privacy:
No data is collected or sent anywhere. Pixel Peek only runs on the current tab, and only when you start it.

**Category:** Developer Tools
**Language:** English

---

## Privacy practices tab

**Single purpose:**
Show the color code of the pixel under the mouse cursor and copy it to the clipboard.

**Permission justifications:**

- **activeTab:**
  Used to capture the visible area of the current tab (chrome.tabs.captureVisibleTab) so the color of the pixel under the cursor can be read. Access is granted only when the user clicks the icon or presses the shortcut.
- **scripting:**
  Used to inject the magnifier overlay into the current tab when the user starts the picker.
- **storage:**
  Used to save the user's recent colors and preferred color format locally on their device.

**Remote code:** No, I am not using remote code.

**Data usage:** Leave every data type unchecked (nothing is collected). Tick the three certification checkboxes at the bottom.

**Privacy policy URL:**
`https://github.com/enverasutay/Pixel-Peek/blob/main/PRIVACY.md`

---

## Graphic assets

| Asset | Size | File |
|---|---|---|
| Store icon | 128×128 | `icons/icon128.png` |
| Screenshot | 1280×800 | `store/images/screenshot-1.png` |
