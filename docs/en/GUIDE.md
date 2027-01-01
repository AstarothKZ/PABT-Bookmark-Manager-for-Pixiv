# User guide

**PABT — Bookmark Manager for Pixiv** · Firefox · 1.0.0

© 2026 Ilya Korobeynikov · `korobeynikia@gmail.com` · [GitHub](https://github.com/AstarothKZ/PABT-Bookmark-Manager-for-Pixiv)

PABT helps you find a work among thousands of Pixiv bookmarks, organize a collection by tag and pick up interrupted edits. You can search the saved list offline. Syncing, viewing originals and submitting changes require access to Pixiv.

## Installation for Firefox

Read the [license](LICENSE.md) and [privacy policy](PRIVACY.md) before first use.

1. Extract the [Firefox branch ZIP](https://github.com/AstarothKZ/PABT-Bookmark-Manager-for-Pixiv/archive/refs/heads/firefox.zip).
2. In Firefox 142 or newer, open `about:debugging#/runtime/this-firefox`.
3. Select **Load Temporary Add-on**, then open `firefox/manifest.json`.
4. Sign in to Pixiv in a regular tab outside a container, open PABT from Extensions, check your Pixiv ID and select **Load bookmarks**. Load novels separately.

> Restarting Firefox removes temporary installations. Back up your collection before changing installations.

For Edge, Chrome or Opera, follow the [Chromium installation guide](https://github.com/AstarothKZ/PABT-Bookmark-Manager-for-Pixiv#installation).


Read the [license](LICENSE.md) and [privacy policy](PRIVACY.md) before first use.

## Load your collection

Check the profile ID and select **Load bookmarks**. Artwork and manga share one collection. Load novels separately. Each collection includes public and private bookmarks. Keep the PABT tab open and stay signed in to the same Pixiv account while a task runs.

Use **Quick refresh** to find new bookmarks. Run a **Full sync** after editing tags or removing older bookmarks on Pixiv. Compare the results under **Settings → Data → Changes**.

## Organize a large collection

1. Filter for bookmarks without personal tags. Use **+** to include a work tag and **−** to exclude another. Narrow the results by creator, date or dimensions.
2. Select a few works. Your selection survives filter changes. Check for selected works hidden by filters or on other pages.
3. Open the tag editor and enter a tag such as **night_sky**. Spaces separate tags. Each bookmark can have up to ten.
4. Review the list before confirming. Confirmation sends the changes to Pixiv. Renaming a bookmark tag globally affects the whole collection, including private bookmarks and items in the local trash.

## Recover after an interruption

Open **History**. If the connection dropped after submission, verify the results first. A batch that was already sent can finish after you pause. **Resume** processes the remaining queue. Stopping a queue keeps completed changes.

> You can undo verified tag additions and removals if the bookmark data is unchanged. Global renames, visibility changes and permanent removals cannot be undone. Moving a bookmark to the trash hides it in PABT. Permanent removal deletes the bookmark and its personal tags on Pixiv.

## View and save works

Click a cover. Use **← →** to switch works, **↑ ↓** to turn pages and **Esc** to close the viewer. Local novel translation depends on your browser and language pair.

Select a subfolder under Downloads in Firefox. When saving works for the first time, allow download management. Save original images, novels as TXT, and animations as WebM or ZIP with JSON. Enable a single ZIP to bundle multiple works. To resume, open download history. If you deleted a file and need it again, turn off the option to skip previous downloads.

## Back up and update

In each collection, open **Settings → Data → Save backup**. PABT saves up to 300 MiB as JSON and automatically uses a **.pabt** file for larger backups. Keep backups private. They exclude original media, pending queues and folder permissions.

Use **Data → Open backup** to preview a backup. A full list can be restored to an empty collection. Restoration leaves Pixiv unchanged. The restored list is read-only until a full sync. Imported history cannot resume a task.

Back up each collection and finish or pause tasks. Reload a temporary installation from the same directory in `about:debugging`. For signed builds, use `about:addons`. Removing the extension can erase local records.

Find more instructions under **Settings → Help**. When requesting support, include the PABT version, browser and steps that led to the problem. Leave your collection backup out of the message.
