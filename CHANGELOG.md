# Changelog

All notable changes to Headlamp Theme Builder are documented here.

## v1.4.0 - 2026-12-23

### Website & Plugin
- Persist website drafts and logos locally, warn when autosave fails, and protect saved drafts when opening share links.
- Improved compatibility of shared editor controls with Headlamp's MUI version.
- Added automated website draft recovery tests and updated website build dependencies.
- Reorganised the editor around colour controls and added prominent light/dark and narrow-screen editor/preview switches.
- Made colour pickers keyboard-accessible, fixed preview styles affecting the editor, and streamlined responsive toolbars.
- Matched the dark-theme link preview and contrast checks to Headlamp 0.47, which overrides the configured link colour.
- Matched automatic terminal and search-hint colours in previews and contrast checks to Headlamp 0.47, and added controls to restore automatic colours.
- Preserved absent and partial terminal overrides through imports, saved plugin state, and new share links.
- Added secondary contrast-text editing, preview, validation and share-link support.
- Updated bundled and public templates to use readable secondary text colours.
- Added adaptive large/small logos for light and dark navbar backgrounds, retaining compatibility with single-logo imports.
- Added an opt-in default theme for downloaded plugins when the user has not selected a theme.
- Fixed single-variant library plugin downloads exporting the unrelated builder theme.
- Fixed edited starter themes named Light or Dark being skipped when applied or downloaded; reserved names receive custom aliases.
- Updated the sidebar preview and generated plugins for Headlamp 0.47 cluster-source text contrast.
- Added quick-swap setup guidance to the installation instructions.

### Plugin only
- Updated the catalog compatibility minimum to Headlamp 0.47, the version verified for this release.
- Improved current-theme import to retain registered theme settings and select the matching light or dark tab.
- Made theme application respect administrator locks and Headlamp's remembered quick-swap and system-appearance choices.
- Added an opt-in option to apply the builder's light and dark themes as the fixed quick-swap pair, respecting administrator theme locks.
- Preserved builder-created quick-swap themes when another library theme is applied.

## v1.3.0 - 2026-07-06

### Website & Plugin
- Added undo/redo history (Ctrl+Z / Ctrl+Y) for all theme edits.
- Added "Contrast check" collapsible panel in the theme editor showing WCAG 2.1 AA/AAA pass/fail ratings and ratios for key colour pairs.
- Added "Submit to library" button that pre-fills a GitHub issue with the theme JSON for community library submission.
- Added GitHub Actions workflow to automatically create a draft PR from theme submission issues.
- Added GitHub issue form template (`theme-submission.yml`) for structured community theme submissions.
- Changed plugin download to offer both light and dark themes in a single plugin when both are valid, with a checkbox to opt out.
- Changed the submit-to-library dialog to choose submitted variants explicitly and removed the redundant submission preview box.
- Changed submit-to-library GitHub issue links to pre-fill issue form fields directly.
- Changed `loadLibraryEntry`, shared-link load, and JSON import to record a single undo history entry instead of one per field.

### Plugin only
- Added "Import current theme" button that seeds the builder from the live Headlamp palette via `useTheme()`.
- Changed current-theme imports to convert live MUI `rgb()`/`rgba()` colours to hex colours for builder validation.
- Changed plugin UI dialog actions to avoid generated MUI icon imports for better Headlamp runtime compatibility.
- Changed selected top-level sidebar item text to auto-calculate contrast against its background for guaranteed readability.
- Changed sidebar preview to show a nested "Pods" indicator item, making `sidebar.selectedColor` (the nested item accent) visually distinct from the selected root item.
- Changed `sidebar.selectedColor` panel label and description to clarify it controls nested items and their indicator stripe.

## v1.2.0 - 2026-06-12

- Added shareable website theme links for the current light/dark theme state.
- Added a share-link dialog and compact share-link format.
- Added Catppuccin Inspired as a community/public library theme.
- Added High Contrast and Kubernetes Classic built-in theme pairs.
- Added a downloaded theme plugin guide for install, upgrade, removal, and compatibility troubleshooting.
- Added library search, mode/source filters, and show-more pagination.
- Added public theme library generation and direct public-library imports.
- Added generated public theme previews, catalog README, contributor guide, and PR validation workflow.
- Added ANSI terminal contrast warnings and community theme contrast checks.
- Added GitHub file URL support for theme library imports.
- Added light/dark preview toggles to paired theme library cards.
- Added delete actions for imported library themes while keeping bundled themes fixed.
- Added a mobile warning dialog on the website to recommend desktop or the Headlamp plugin.
- Added generated plugin metadata controls for name, version, description, and author.
- Added `theme-source.json` and Headlamp Theme Builder provenance metadata to generated theme plugin downloads.
- Added a JSON schema for generated theme source exports and published schema copies with the website build.
- Changed builder plugin downloads to export only the active theme being edited.
- Added builder validation summaries and blocked apply/download when hard theme errors are present.
- Added JSON schemas and runtime validation for imported themes and library entries.
- Added a public roadmap for planned theme schema, validation, preview, library, sharing, and documentation improvements.
- Added website and plugin screenshots to the README files.
- Added example theme JSON files for single-theme and library-entry imports.
- Clarified JSON URL import CORS expectations and older downloaded theme plugin compatibility troubleshooting.
- Renamed library download actions to "Download plugin" for clarity.

## v1.1.0 - 2026-06-11

- Added a bundled theme library to the website and Headlamp plugin.
- Added Pixelrobots, AKS Inspired, EKS Inspired, GKE Inspired, GitHub, Dracula, Nord, Solarized, Monokai, and One Dark Pro library themes.
- Added library preview cards with edit, download, and in-plugin apply actions.
- Added light/dark apply selection for paired library themes in the Headlamp plugin.
- Added JSON file and URL import for theme library entries, saved builder themes, theme arrays, and single theme JSON files.
- Added imported theme library persistence in the Headlamp plugin.
- Moved bundled library themes into repository JSON files under `src/library/themes`.
- Changed website library cards to only offer edit and download actions.
- Changed library apply behavior in the Headlamp plugin so applying a theme does not load it into the builder draft; editing is now the only action that changes the builder state.
- Added separate plugin storage for applied themes and builder draft state.
- Added theme support for Headlamp shape/button settings, navbar search hint, sidebar action background, terminal colors, and terminal ANSI colors.
- Fixed the color picker closing while dragging inside the saturation panel.
- Fixed outside-click handling so the color picker closes when clicking away.
- Fixed local plugin sidebar registration to keep the v1.0.0 route/menu behavior.
- Removed the new icon dependency from the Headlamp plugin library apply button to avoid plugin load failures on Headlamp builds that do not expose those icon components.

## v1.0.0 - 2026-06-10

- Added the Headlamp Theme Builder website with live theme preview.
- Added the embedded Headlamp Theme Builder plugin.
- Added theme plugin downloads containing the runtime files Headlamp needs.
- Added support for applying the current builder theme inside Headlamp.
- Added custom logo support for generated Headlamp theme plugins.
- Added GitHub Pages deployment for the website.
- Added Artifact Hub metadata for publishing the Headlamp plugin.
- Added Pixelrobots branding and PNG logo assets.
