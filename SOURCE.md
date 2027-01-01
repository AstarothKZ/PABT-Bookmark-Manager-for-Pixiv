# PABT 1.0.0 | Browser extension source files

Each branch contains one complete Manifest V3 extension. All JavaScript, HTML, CSS, icons and offline documentation are stored in the same layout as the release package. No build step, dependencies or remote scripts are required.

## Chromium

**Edge, Chrome and Opera** · [Download the release ZIP](https://github.com/AstarothKZ/PABT-Bookmark-Manager-for-Pixiv/releases/download/v1.0.0/PABT-1.0.0-release.zip) · [Browse the source](https://github.com/AstarothKZ/PABT-Bookmark-Manager-for-Pixiv/tree/main/chromium)

For local development, enable developer mode on the extensions page and select **Load unpacked**. Choose the `chromium/` folder containing `manifest.json`. Its background script runs as a service worker.

## Firefox

**Firefox desktop 142+** · [Download the Firefox branch ZIP](https://github.com/AstarothKZ/PABT-Bookmark-Manager-for-Pixiv/archive/refs/heads/firefox.zip) · [Browse the source](https://github.com/AstarothKZ/PABT-Bookmark-Manager-for-Pixiv/tree/firefox/firefox)

1. Extract the Firefox branch ZIP.
2. Open `about:debugging#/runtime/this-firefox` and click **Load Temporary Add-on**.
3. Choose `firefox/manifest.json` in the extracted folder. The panel runs in a new tab and uses a background event page.

Temporary installations expire when Firefox restarts. Regular installation requires [Mozilla signing](https://extensionworkshop.com/documentation/publish/signing-and-distribution-overview/). Back up each collection before switching installations.

## Firefox notes

Use the normal Firefox profile where you are signed in to Pixiv, outside Multi-Account Containers. Allow access to www.pixiv.net and i.pximg.net. Open the extension and verify the profile ID before synchronization or bulk editing. Each browser stores its own catalog. Back up your artwork and novels separately before switching installations.

Downloads use the browser’s Downloads folder and optional subfolders. Local novel translation requires the browser Translator API. Private windows and Android are outside the scope of this build.

## Packaging

To package one platform, archive the **contents** of its extension directory so that `manifest.json` sits at the root of the ZIP. Keep the extension’s own `docs/` subdirectory. Repository screenshots and top-level documentation are separate from the add-on.

The original [v1.0.0 release](https://github.com/AstarothKZ/PABT-Bookmark-Manager-for-Pixiv/releases/tag/v1.0.0) predates the source upload. Its automatically generated **Source code** archives contain the original documentation and images. Install the attached **PABT-1.0.0-release.zip** for Chromium.

## Terms

PABT is free for personal non-commercial use under the [end user license](LICENSE.txt). Publication of the source does not grant a general right to modify, redistribute or use the program commercially. [Firefox privacy information](https://github.com/AstarothKZ/PABT-Bookmark-Manager-for-Pixiv/blob/firefox/PRIVACY-FIREFOX.md) is also included in the add-on under Settings → About.

© 2026 Ilya Korobeynikov
