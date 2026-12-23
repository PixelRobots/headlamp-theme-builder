# Headlamp Theme Builder Plugin

<img src="https://raw.githubusercontent.com/PixelRobots/headlamp-theme-builder/main/public/headlamp-theme-builder.png" alt="Headlamp Theme Builder logo" width="140">

[![Artifact Hub](https://img.shields.io/endpoint?url=https://artifacthub.io/badge/repository/headlamp-theme-builder)](https://artifacthub.io/packages/search?repo=headlamp-theme-builder)

Build, preview, apply, and export Headlamp themes from inside Headlamp.

![Headlamp Theme Builder plugin](https://raw.githubusercontent.com/PixelRobots/headlamp-theme-builder/main/docs/screenshots/plugin-builder.png)

The plugin embeds the Headlamp Theme Builder as a Headlamp route. It can:

- Preview theme changes in a Headlamp-like UI.
- Apply the current builder theme to the current Headlamp session.
- Download a compiled theme plugin zip.
- Customise generated plugin metadata before download.
- Export and import theme JSON for sharing or later editing.
- Keep the Headlamp 0.47 cluster-source subtitle readable on sidebar selections.
- Switch light/dark variants above the workspace and use Editor/Preview on narrow screens.

This release targets Headlamp 0.47 or later; earlier versions have not been verified.

Colour swatches can be opened with the keyboard. Use Escape to close the picker; use the
preview's horizontal scrollbar to explore it in narrow layouts. Import, help, submission,
and reset actions are available from **More**.

![Headlamp Theme Builder library](https://raw.githubusercontent.com/PixelRobots/headlamp-theme-builder/main/docs/screenshots/plugin-library.png)

Theme JSON can be imported from a file, URL, or the public library. URL imports run in the browser, so the host must allow CORS. GitHub file URLs and raw GitHub URLs work well.
JSON schemas are available in the
[schemas folder](https://github.com/PixelRobots/headlamp-theme-builder/tree/main/schemas).

If an older downloaded theme plugin shows as incompatible in Headlamp, download it again from the current builder. Newer downloads include the compatibility metadata Headlamp expects.
Re-download generated plugins to include the Headlamp 0.47 cluster-source colour fix.

In Headlamp 0.47 or later, select **On apply, use these themes as the fixed quick-swap pair** and apply. The two themes must have different names; reserved built-in names are automatically given custom names. This selects custom quick-swap choices without changing whether quick swap or system appearance is enabled. The pair remains available when applying another library theme. Administrator theme locks prevent this option. For downloaded plugins, select the installed pair in Headlamp's **Quick swap theme** settings instead.

Applying a theme respects administrator locks and Headlamp's remembered quick-swap and system-appearance choices. The logo editor supports a default image plus optional light/dark navbar and large/small variants. Imported and exported theme JSON preserves these images. Downloaded plugins can optionally register the selected theme as the default when no user preference exists.

**Import current theme** copies the active registered theme into its matching light or dark editor tab, including terminal overrides. Headlamp logos are global components and cannot be imported this way. Colours the editor cannot represent remain visible as validation errors.

Headlamp 0.47 overrides dark-theme MUI links to `#6CB6F2`; the preview and contrast checks show that colour while exports retain the configured link colour.

Artifact Hub and the Headlamp Plugin Catalog can take time to refresh after a new release.

For maintainer release steps, see the
[release guide](https://github.com/PixelRobots/headlamp-theme-builder/blob/main/headlamp-plugin/DEPLOYMENT.md).

For installing or troubleshooting a generated theme plugin downloaded from the builder, see the
[downloaded theme plugin guide](https://github.com/PixelRobots/headlamp-theme-builder/blob/main/headlamp-plugin/THEME_PLUGIN_GUIDE.md).

## Install from Headlamp Desktop

1. Open Headlamp Desktop.
2. Go to **Plugin Catalog**.
3. Search for **Headlamp Theme Builder**.
4. Open the plugin detail page and click **Install**.
5. Restart Headlamp if prompted.
6. Open **Theme Builder** from the sidebar.

Artifact Hub package URL:

```text
https://artifacthub.io/packages/headlamp/headlamp-theme-builder/headlamp-theme-builder
```

## Development

```bash
cd headlamp-plugin
npm install
npm run start
```

For tests, install dependencies in both the repository root and `headlamp-plugin`, then run
`npm run test -- --run` from `headlamp-plugin`. The UI tests use the shared website components.

## Build

```bash
cd headlamp-plugin
npm run build
```

## Release

```bash
cd headlamp-plugin
npm run build
npm run package
```

The v1.4.0 release tarball is `headlamp-theme-builder-1.4.0.tar.gz`.

Logo and project author: [Pixelrobots](https://pixelrobots.co.uk).
