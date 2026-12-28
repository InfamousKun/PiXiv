<p align="center"><img src="extension/icon128.png" alt="" width="96"></p>
<h1 align="center">PiXiv</h1>
<p align="center">Chrome extension that saves photos, videos and artwork from X, Pixiv and Instagram in the best quality the site serves, and remembers what you already have.</p>
<p align="center">
  <a href="https://github.com/InfamousKun/InstPiXiv/actions/workflows/test.yml"><img src="https://github.com/InfamousKun/InstPiXiv/actions/workflows/test.yml/badge.svg" alt="Tests"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-blue" alt="MIT license"></a>
</p>
<p align="center"><img src="docs/buttons.png" alt="The four button states: Download, Saving, Saved and Retry, on light and dark pages" width="480"></p>

## What it does

- **A button below the media.** One click saves the file to your Downloads folder.
- **Best quality.** It fetches the largest file the site offers and never re-encodes it.
- **Remembers what you saved.** Saved media is marked wherever it appears again, even after you restart Chrome.
- **Whole posts at once.** Save every page of a Pixiv work, or every item of an Instagram carousel. Items you already have are skipped.

<p align="center"><img src="docs/instagram.png" alt="A NASA carousel post on Instagram with a Saved all button and one button per image below it" width="700"></p>

| Site | What you can save | What you get |
|---|---|---|
| **X** | Images, videos, GIFs | The original upload for images, the highest-bitrate MP4 for videos and GIFs |
| **Pixiv** | Illustrations, manga, animations | The original files. Animations become a ZIP of the original frames, with their timing in `animation.json` |
| **Instagram** | Photos, videos, reels, carousels, stories | The largest version Instagram serves |

## Install

You need Google Chrome 120 or newer.

1. Download the ZIP from the [latest release](https://github.com/InfamousKun/InstPiXiv/releases/latest), right-click it and choose **Extract All**. Put the folder somewhere it can stay.
2. In Chrome, open `chrome://extensions` and turn on **Developer mode** at the top right.
3. Click **Load unpacked** and choose the **`extension`** folder.
4. Refresh any X, Pixiv or Instagram tabs that were already open.

**Don't move the folder later.** Chrome ties your saved history to its location.

## Good to know

- **Instagram** compresses photos when they are uploaded, so the photographer's own file is not available. Some videos may also have a sharper stream with separate sound, which PiXiv does not use.
- **Live broadcasts** on X, and **story highlights, direct messages and profile pictures** on Instagram, are not supported.
- **Saving a lot from Instagram quickly** can make it ask you to wait a few minutes.
- These sites change often. If a button goes missing, [open an issue](https://github.com/InfamousKun/InstPiXiv/issues).

## Privacy

- PiXiv has no server, no analytics and no account. It talks only to X, Pixiv and Instagram.
- Your saved history stays in Chrome on your computer.
- It uses the login you already have in Chrome and never reads your password.

| Permission | Why |
|---|---|
| Downloads | Saves the files and checks that they finished |
| Storage | Remembers what you saved |
| Access to the three sites | Adds the buttons and finds the files |
| Request rules and offscreen page | Pixiv only hands out originals to requests that come from its own site |

## Something not working?

| Problem | Try this |
|---|---|
| No button | Refresh the tab. Buttons do not appear in tabs that were open before you installed or updated PiXiv. |
| The button says **Retry** | Hover over it to see why, then click to try again. |
| "Log in and try again" | Log in to the site in the same Chrome window. |
| Saved marks are gone | They are lost if you remove the extension or move its folder. Your files are not affected. |

## Update or uninstall

**Update:** download the new version, replace the folder's contents, and click the reload arrow on PiXiv's card in `chrome://extensions`.

**Uninstall:** remove it in `chrome://extensions`, then delete the folder.

## How it works

- **`x.js`, `pixiv.js`, `instagram.js`** find the media on each site and work out where the best file is.
- **`x-page.js`, `instagram-page.js`** read the media details the site itself loads.
- **`buttons.js`** draws the buttons and keeps their state up to date.
- **`background.js`** downloads the files and records each one once Chrome says it is complete.
- **`fetcher.js`, `zip.js`** fetch Pixiv originals and pack animation frames.

There are no dependencies to install. To run the tests with [Node.js](https://nodejs.org):

```bash
node --test
```

Want to help? See [CONTRIBUTING.md](CONTRIBUTING.md).

## Support

[Support me on Ko-fi](https://ko-fi.com/infamouskun)

## License

The code is [MIT](LICENSE) licensed. The icon is an AI-generated image made by InfamousKun.

Save only what you have the right to save, and respect the creators' wishes. PiXiv is not affiliated with X, pixiv Inc. or Instagram.
