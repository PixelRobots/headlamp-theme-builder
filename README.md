# Headlamp Theme Builder

<img src="public/headlamp-theme-builder.png" alt="Headlamp Theme Builder logo" width="140">

A live theme builder for [Headlamp](https://headlamp.dev) — pick colours in the left panel, see them applied to a real MUI preview on the right, then download a ready-to-install Headlamp plugin zip.

![Headlamp Theme Builder website](docs/screenshots/website-builder.png)

## Features

- Live preview of navbar, sidebar, nested sidebar states, cards, and buttons
- Separate controls for top-level selected sidebar background and nested selected item colour
- Edit light and dark variants independently
- Use the Editor/Preview switch on narrow screens; the preview scrolls horizontally.
- Edit colours with the keyboard and restore automatic colours where available.
- Automatically save the website draft, including logos, in this browser.
- Theme library with bundled palettes and import from JSON files or URLs
- Downloads an installable compiled Headlamp theme plugin zip
- Customise generated plugin name, version, description, and author before download
- Includes an uploaded custom logo in the generated plugin
- Terminal and ANSI colour controls for Headlamp terminal/log views
- Headlamp 0.47 cluster-source text inherits the sidebar item colour for readability; generated plugins include the same compatibility fix.

Headlamp 0.47 also adds a sidebar theme quick-swap and system appearance option. These use registered themes; the release does not add a separate theme colour for the cluster-source subtitle. Re-download previously generated plugins to include the subtitle fix.

To use quick swap with a downloaded plugin, include both variants and install it, then choose the light and dark themes in Headlamp's **Quick swap theme** settings. Select **Custom quick theme choices** for a fixed pair, or enable **Follow system appearance**. The in-Headlamp builder can also set its current pair when applying a theme.
Reserved Headlamp theme names such as `Light` and `Dark` are saved as custom names when themes are applied or downloaded, so edits do not replace Headlamp's built-in themes.

The editor supports Headlamp's secondary text contrast colour and reports its contrast against the secondary background. For branding, upload a default logo and optional large/small variants for light and dark navbar backgrounds; missing variants fall back to the default or another uploaded logo. Existing single-logo JSON files still work. Logo images are included in JSON and plugin exports, but not share links.
Headlamp applies registered logos globally, and the last logo registered by a plugin wins.

In Headlamp 0.47, dark-theme MUI links use `#6CB6F2` regardless of the theme's configured link colour. The preview and contrast checks reflect this; exports retain your configured colour.

Terminal colours and the search hint can use Headlamp's automatic defaults. Their editor fields show **Auto** until customised; use the **Auto** button to remove an override. The dark search-hint swatch shows its translucent colour composited over the search background.

When downloading a plugin, optionally select the current theme as its default for Headlamp 0.47 or later. This does not replace an existing user choice or an administrator-enforced theme.

## Theme library

![Headlamp Theme Builder library](docs/screenshots/website-library.png)

Use **Import JSON** for local theme files, **Import URL** for JSON hosted somewhere public, or **Load public library** to browse importable themes hosted by this project. URL imports run in the browser, so the host must allow CORS. GitHub file URLs and raw GitHub URLs work well.
Use **Save / Load > Copy share link** to share the current light/dark theme state from the website.

Website edits and logos are saved locally in the browser's IndexedDB and restored on reopening.
They are not synced between browsers and may be removed when browser site data is cleared. Multiple
tabs share one draft, so the latest save wins; avoid editing in more than one tab at a time. Export
JSON using **Save / Load** for a portable backup. Opening a share link asks before replacing an
existing saved draft; if storage is unavailable, the builder shows a warning so you can export it.

Example theme JSON files are in [examples/themes](examples/themes/).
JSON schemas are in [schemas](schemas/).
The generated public catalog is in [library](library/).

## Getting started

```bash
npm install
npm run dev
```

Open http://localhost:5173

## Using the downloaded plugin

1. Unzip the downloaded file
2. Copy the generated plugin folder to your Headlamp user-plugins directory:
   - **Windows:** `%APPDATA%\Headlamp\Config\user-plugins\<plugin-name>\`
   - **Linux/macOS:** `~/.config/Headlamp/Config/user-plugins/<plugin-name>/`
3. Restart Headlamp and select your theme in Settings → General → Theme.

The zip includes `main.js` and `package.json` at the plugin root, so it is ready to install without running a build. It also includes `theme-source.json` for re-importing the theme.

If an older downloaded theme plugin shows as incompatible in Headlamp, download it again from the current builder. Newer downloads include the compatibility metadata Headlamp expects.

## Tech stack

- React 19 + TypeScript
- Vite 8
- MUI v9
- react-colorful (colour pickers)
- JSZip + file-saver (plugin download)

## Credits

Logo and project author: [Pixelrobots](https://pixelrobots.co.uk).
