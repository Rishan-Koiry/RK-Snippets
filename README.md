<div align="center">

<img src="assets/brand/logo.png" alt="RK Snippets logo" width="96" />

# RK Snippets

**Type a short trigger. Get your full text. Anywhere.**

A fast, private text-expansion extension for Chrome.<br />
Type `/email` and it becomes `you@example.com`. Type `/addr` and your whole address appears.

**Made by [Rishan Koiry](https://rishankoiry.vercel.app)**

### [⬇ Download RK Snippets](https://github.com/Rishan-Koiry/RK-Snippets/releases/latest/download/RK-Snippets.zip)

<sub>Free. Works in Chrome, Edge, Brave, Arc and Opera. [How to install](#install-it-in-chrome) takes about 2 minutes.</sub>

</div>

> [!IMPORTANT]
> **Don't use the green "Code" button** at the top of this page to install. That downloads the *source code*
> (a folder called `RK-Snippets-main`), and Chrome will say **"Manifest file is missing or unreadable"**.
> Download **[RK-Snippets.zip](https://github.com/Rishan-Koiry/RK-Snippets/releases/latest/download/RK-Snippets.zip)** instead: it's the ready-to-use extension.

---

<p align="center">
  <img src="docs/screenshots/popup.png" alt="RK Snippets popup" width="340" />
  &nbsp;
  <img src="docs/screenshots/confetti.png" alt="Confetti at the caret after an expansion" width="340" />
</p>

<p align="center">
  <img src="docs/screenshots/dashboard.png" alt="RK Snippets dashboard" width="860" />
</p>

## Features

- **Works everywhere you type**: Gmail, WhatsApp Web, Slack, Notion, LinkedIn, Discord, ChatGPT, normal forms,
  text areas and rich editors. Multi-line snippets keep their line breaks.
- **Your choice of when it expands**: *As I type* (instantly, no extra key) or *After a key* (Space/Tab/Enter).
  Set it for everything, or per snippet.
- **Undo in one key**: press Backspace right after an expansion to get your trigger back, or Ctrl+Z.
- **A little celebration**: a small confetti pop at the caret and a short sound. Use the built-in sound or upload
  your own. Both can be turned off, and confetti respects your system's reduced-motion setting.
- **Dashboard**: search, sort by recently or most used, categories, a ⋯ menu on every snippet (edit, duplicate,
  copy, move, delete).
- **Quick popup**: search, add and edit snippets, and pause expansion, right from the toolbar.
- **Backup**: export everything to one file and import it on another computer.
- **Light and dark themes**, a configurable prefix (`/`, `;`, `//` or your own), and a list of blocked sites.
- **Private by design**: no account, no server, no tracking. Your snippets never leave your browser.

<p align="center">
  <img src="docs/screenshots/editor.png" alt="Editing a snippet" width="430" />
  &nbsp;
  <img src="docs/screenshots/menu.png" alt="The ⋯ menu on a snippet" width="430" />
</p>

## Install it in Chrome

RK Snippets isn't on the Chrome Web Store, so you add it to Chrome yourself. No coding needed.

### The easy way (about 2 minutes)

1. **Download** [RK-Snippets.zip](https://github.com/Rishan-Koiry/RK-Snippets/releases/latest/download/RK-Snippets.zip) (this link, *not* the green Code button).
2. **Unzip it** into a folder you'll keep, for example `Documents/RK-Snippets`.
   - Windows: right-click the ZIP, choose **Extract All…**, then **Extract**.
   - Mac: double-click the ZIP.

   Don't leave it in Downloads if you tend to clean that folder: Chrome runs the extension from this folder.
3. In Chrome, open a new tab and go to **`chrome://extensions`**.
4. Turn on **Developer mode** (the switch in the top right corner).
5. Click **Load unpacked** and select the **RK-Snippets** folder you just unzipped.
   Open it first to check: you should see `manifest.json` right inside it, next to folders like `icon` and
   `sounds`. If you don't, you have the wrong download (see [Troubleshooting](#troubleshooting)).
6. Click the puzzle-piece icon in Chrome's toolbar and **pin** RK Snippets.

That's it. Click the RK icon, press **+**, and create your first snippet.

> Chrome may sometimes remind you that you have developer-mode extensions turned on. That's normal for
> extensions installed this way. Just close the message.

#### Updating

1. Download the new [RK-Snippets.zip](https://github.com/Rishan-Koiry/RK-Snippets/releases/latest/download/RK-Snippets.zip).
2. Unzip it **into the same folder**, replacing the old files.
3. Go to `chrome://extensions` and click the **reload** icon (↻) on the RK Snippets card.

Your snippets and settings stay as long as you use the same folder. To be safe, use
**Dashboard > Import & export > Download backup** before updating.

### Build it yourself (for developers)

If you'd rather build from the source code:

#### What you need

- **Google Chrome** (or another Chromium browser: Edge, Brave, Arc, Opera).
- **Node.js 20 or newer**. Download the LTS version from [nodejs.org](https://nodejs.org) and install it with the
  default options.

#### Step 1: Get the code

```bash
git clone https://github.com/Rishan-Koiry/RK-Snippets.git
```

(Code > Download ZIP also works here, but only because you'll build it in the next step. That folder can't be
loaded into Chrome as it is.)

#### Step 2: Build the extension

Open a terminal **in the RK-Snippets folder** (on Windows: open the folder, click the address bar, type `cmd`,
press Enter) and run:

```bash
npm install
npm run build
```

When it finishes you'll have a new folder: **`.output/chrome-mv3`**. That's the extension.

> Can't see `.output`? It starts with a dot, so it's hidden. On Windows choose **View > Show > Hidden items**;
> on macOS press **Cmd + Shift + .** in Finder.

#### Step 3: Load it into Chrome

1. Open a new tab and go to **`chrome://extensions`**.
2. Turn on **Developer mode** (the switch in the top right corner).
3. Click **Load unpacked**.
4. Select the **`.output/chrome-mv3`** folder inside RK-Snippets and click **Select Folder**.
5. RK Snippets appears in your list of extensions. Click the puzzle-piece icon in the toolbar and **pin** it.

Done. Click the RK icon to add your first snippet.

> Keep the RK-Snippets folder where it is. Chrome loads the extension from that folder, so deleting or moving it
> removes the extension.

#### Updating a build

1. Download the new code (or run `git pull` in the folder).
2. Run `npm install` and `npm run build` again.
3. Go to `chrome://extensions` and click the **reload** icon (↻) on the RK Snippets card.

Your snippets and settings are kept, and open tabs pick up the new version automatically.

## Troubleshooting

**"Manifest file is missing or unreadable" / "Could not load manifest"**<br />
You selected the source code, not the extension. This happens when the download came from the green **Code**
button (the folder is called `RK-Snippets-main`). Delete that folder, download
**[RK-Snippets.zip](https://github.com/Rishan-Koiry/RK-Snippets/releases/latest/download/RK-Snippets.zip)**, unzip it, and load that folder instead.

**Still the same error with the right download?**<br />
You probably picked a folder one level too high or too low. Open the folder you're selecting: `manifest.json`
must be directly inside it. On Windows, "Extract All" sometimes creates a folder inside a folder; pick the inner
one that contains `manifest.json`.

**The extension disappeared or says "files missing"**<br />
The folder was moved or deleted (often by cleaning Downloads). Unzip it again somewhere permanent, load it again,
and restore your backup from **Dashboard > Import & export**.

**Nothing happens when I type a trigger**<br />
Reload the page you're typing in once after installing. Check that the switch in the RK popup is on, and that the
site isn't in **Settings > Blocked sites**.

## How to use

1. **Create a snippet**: click the RK icon, then **+**. Enter a trigger like `email` and the text it should become.
2. **Type it anywhere**: in any text box, type `/email`.
3. **It expands**: press **Space** (or nothing at all, if you chose *As I type*).
4. **Changed your mind?** Press **Backspace** right away to get `/email` back.

Open the **dashboard** (the gear icon in the popup) for categories, settings, sounds, backups and help.

| Key | When a trigger matches | Otherwise |
|---|---|---|
| Space | expands, keeps a space after the text (you can turn this off) | normal space |
| Tab | expands, no tab added | moves to the next field as usual |
| Enter (off by default) | expands | normal Enter (chat apps still send) |
| Backspace, right after | brings the trigger back | normal |

Triggers only expand at the start of a word, so links such as `site.com/email` are never touched.
Password fields, blocked sites and Google Docs/Sheets/Slides are skipped.

## Privacy and permissions

- Snippets and settings are stored only in your browser (`chrome.storage.local`). Nothing is sent anywhere.
- What you type is never saved or logged. The extension only checks whether you just typed one of your triggers.
- Permissions: `storage` and `unlimitedStorage` (your snippets), `scripting` and access to all sites (so it works
  in every text box and can refresh itself in open tabs after an update).

## For developers

```bash
npm install
npm run dev          # opens Chrome with the extension and hot reload
npm run build        # production build -> .output/chrome-mv3
npm run zip          # release ZIP -> .output/RK-Snippets.zip (includes LICENSE.txt)
npm run compile      # type-check
npm run icons        # regenerate icons from assets/brand/logo.png
```

### Built with

[WXT](https://wxt.dev) (Manifest V3), TypeScript, React 19, Tailwind CSS 4 and Motion for the popup and dashboard.
The content script is plain TypeScript (about 20 KB) with no UI library.

### Testing

Content scripts don't run on `file://` pages, so the test pages are served over HTTP:

```bash
npm run test:page    # http://localhost:5500 (inputs, textarea, contenteditable, React input, iframes, Shadow DOM)
                     # http://localhost:5500/editors (ProseMirror, Lexical, Slate, Quill, Notion-style)
```

The end-to-end suite loads the built extension into Chromium and runs 165 checks: every field type, the rich
editors and their slash menus, both expansion modes, undo, sounds, confetti, the popup, the dashboard, settings,
import/export and migrations. Screenshots go to `.output/e2e/`.

```bash
npx playwright-core install chromium   # once (branded Chrome ignores --load-extension)
npm run build && npm run test:e2e      # add -- --headed to watch
```

### How insertion works

| Target | Method |
|---|---|
| `input` / `textarea` | select the trigger, `execCommand('insertText')` (keeps native undo); fallback: native value setter + `input` event, so React-controlled fields update |
| plain `contenteditable` (Gmail, LinkedIn, Quill) | Range over the trigger, `execCommand('insertText')`; line breaks become paragraphs |
| model editors (Lexical, ProseMirror, Slate, Draft, Notion) | select the trigger, wait for the editor to sync, then a synthetic `paste` the editor handles itself |

The content script loads snippets into a `Map`, keeps it in sync with `storage.onChanged`, and does no work on
ordinary keys.

### Project layout

```
entrypoints/
  content.ts        the expansion engine (runs on web pages)
  background.ts     install, migrations, refreshing open tabs, usage counts
  popup/            toolbar popup (React)
  options/          dashboard: Snippets, Settings, Import & export, Help, Developer
components/         shared React UI (toggle, menu, drawer, modal, toast, icons)
lib/                storage, settings, matcher, insertion, feedback (confetti and sound), import/export
assets/             styles and brand (assets/brand/logo.png)
public/             icons and sounds (public/sounds/default.mp3 is the default expansion sound)
docs/screenshots/   images used in this README
test/               manual test pages
scripts/            e2e test, icon generator
```

## License

**Copyright © 2026 Rishan Koiry. All rights reserved.**

The code is public so you can read it, learn from it and install RK Snippets for yourself. It is **not** open
source. You may not republish it, sell it, put it on an extension store, or present it (or a modified version)
as your own work or under another name, and every copy must keep the "Made by Rishan Koiry" credit.
See [LICENSE](LICENSE) for the full terms.

"RK Snippets", the RK logo and "Made by Rishan Koiry" identify the original work by Rishan Koiry.

## Developer

**Rishan Koiry**, full-stack developer from Dhaka, Bangladesh.

- Portfolio: [rishankoiry.vercel.app](https://rishankoiry.vercel.app)
- GitHub: [@Rishan-Koiry](https://github.com/Rishan-Koiry)

Found a bug or have an idea? [Open an issue](https://github.com/Rishan-Koiry/RK-Snippets/issues).

<p align="center"><sub>Made by Rishan Koiry</sub></p>
