<p align="center">
  <img src="images/pabt.png" width="82" height="82" alt="">
</p>
<h1 align="center">PABT — Bookmark Manager for Pixiv</h1>
<p align="center">
  <b>English</b> ·
  <a href="docs/ru/README.md">Русский</a> ·
  <a href="docs/ja/README.md">日本語</a> ·
  <a href="docs/zh/README.md">简体中文</a>
</p>
<p align="center">Search thousands of Pixiv bookmarks offline, edit tags across pages and resume interrupted batches.</p>
<p align="center">
  <b><a href="https://github.com/AstarothKZ/PABT-Bookmark-Manager-for-Pixiv/releases/download/v1.0.0/PABT-1.0.0-release.zip">Edge / Chrome / Opera (ZIP)</a></b> ·
  <a href="https://github.com/AstarothKZ/PABT-Bookmark-Manager-for-Pixiv/blob/firefox/README.md#installation">Firefox preview</a> ·
  <a href="#installation">Installation</a> ·
  <a href="#features">Features</a> ·
  <a href="#screenshots">Screenshots</a> ·
  <a href="#documentation">Documentation</a> ·
  <a href="SOURCE.md">Source files</a>
</p>

## Installation

Desktop extension for **Microsoft Edge, Google Chrome and Opera**. Free for personal, non-commercial use under the [license](docs/en/LICENSE.md). See the [privacy policy](docs/en/PRIVACY.md) for how PABT handles your data.

1. Download **[PABT-1.0.0-release.zip](https://github.com/AstarothKZ/PABT-Bookmark-Manager-for-Pixiv/releases/download/v1.0.0/PABT-1.0.0-release.zip)** and extract it to a permanent folder. The **Source code** archives for v1.0.0 contain only documentation and screenshots.
2. Open `edge://extensions`, `chrome://extensions` or `opera://extensions` in the address bar.
3. Enable **Developer mode**, choose **Load unpacked** and select the folder containing `manifest.json`.
4. Sign in to Pixiv in the same browser profile. Open PABT, check your profile ID and choose **Load bookmarks**. Use the book icon to load novels separately.

English is the default. To switch languages, open **Settings → General → Interface language**.

![PABT gallery showing search, translated tags, filters and a grid of public bookmarks](images/gallery.png)

PABT keeps a searchable copy of your Pixiv bookmarks in your browser profile. Artwork and novels have separate collections, each with public and private bookmarks.

Looking for a sunset you saved years ago? Combine tags and narrow the results by artist or date. To organize a large collection, start with **Without my tags**, select matches across pages and review the changes before sending them to Pixiv.

## Features

| Feature | What you can do |
| --- | --- |
| **Collections** | Browse saved lists of public and private bookmarks offline. Keep artwork and novels separate and switch between Pixiv profiles. |
| **Sync** | Pick up new bookmarks with a quick refresh or run a full sync to compare changes across the collection. |
| **Search** | Include or exclude tags and creators. Use exact or partial matches, tag translations and custom synonyms. Search titles and descriptions too. |
| **Filters** | Narrow results by work type, visibility, availability, AI label, age rating, date, orientation, resolution, page count or novel length. |
| **Sorting and selection** | Shuffle results or sort by bookmark order, publication date, title or length. Select across pages and share selections between tabs. |
| **Bookmark tags** | Filter by personal tags, find untagged works, create or rename tags and preview bulk additions and removals. |
| **Edit history** | Pause, verify, resume or retry batches. Review skipped items, export logs and undo eligible tag edits. |
| **Visibility and trash** | Make bookmarks public or private in bulk. Set them aside locally, restore them or remove them permanently from Pixiv. |
| **Viewer and reader** | Zoom into illustrations, flip through manga, preview Ugoira animations and read novels with on-device translation where supported. |
| **Downloads** | Save originals, TXT novels and WebM or ZIP animations. Group files by creator, build a ZIP, resume queues and skip duplicates. |
| **Backups and recovery** | Export and restore JSON or `.pabt` backups, look up unavailable works in the archive and save diagnostic reports. |
| **Preferences** | Choose from four languages, switch themes, resize cards, hide sensitive covers and manage the preview cache. |

## Screenshots

The examples below use a small collection of public bookmarks. Click any screenshot to see the details.

### Find a work again

Combine work tags with **All tags** or **Any tag**. Exclude unwanted results with the minus button. Search for creators by name or ID, or click a creator’s name on a card to see their other bookmarked works.

| Combine work tags | Browse several creators |
| --- | --- |
| [![Five works matching a pair of tags](images/tag-search.png)](images/tag-search.png) | [![Gallery filtered by three selected creators](images/creators.png)](images/creators.png) |

Use your own bookmark tags independently of the tags on the work. Filter by visibility, publication date, work type, dimensions or Pixiv’s AI label. For a landscape wallpaper, try a minimum width of **1920** and height of **1080**. For novels, filter by character count.

| Filter by personal tags | Include or exclude AI-generated works |
| --- | --- |
| [![My tags panel with counts for Manga and AI](images/filters.png)](images/filters.png) | [![The AI-generated filter showing three matching works](images/ai-filter.png)](images/ai-filter.png) |

### Edit tags in batches

Select a page, individual works or all matching bookmarks. Open **Edit tags** and choose **Add** or **Remove**. The preview shows how many bookmarks will change, which ones will be skipped and how many requests PABT expects to send. In this example, four public bookmarks will receive the `Manga` tag.

[![Preview of a batch edit adding Manga to four bookmarks, with public and private counts and an estimated duration](images/bulk-edit.png)](images/bulk-edit.png)

> [!IMPORTANT]
> Selections persist when you change filters. Review hidden selections and other pages before confirming a bulk edit. Keep the PABT tab open and stay signed in to the same Pixiv account while a task runs.

**History** records completed and skipped items. If the connection drops, verify the last submission before resuming the remaining queue. You can undo verified tag additions and removals when the bookmark data still matches. Global renames, visibility changes and permanent removals cannot be undone.

| Manage personal tags | Check a completed batch |
| --- | --- |
| [![Bookmark tag manager with usage counts and a Create a tag button](images/my-tags.png)](images/my-tags.png) | [![History showing three verified tag additions and the undo option](images/history.png)](images/history.png) |

### View artwork and read novels

Open a cover to view a work alongside its tags and creator details. Use **← →** to switch works, **↑ ↓** to turn manga pages and **Esc** to return to the gallery. Play Ugoira animations in the viewer or preview them on hover.

The novel reader loads text on demand. On supported browsers, you can translate a novel locally, switch back to the original and enable automatic translation for the next one. Availability depends on the language pair.

| Artwork viewer | Novel reader with on-device translation |
| --- | --- |
| [![Illustration beside its resolution, creator, public tags and bookmark controls](images/viewer.png)](images/viewer.png) | [![Novel reader displaying an English translation with controls for the Japanese original](images/novels.png)](images/novels.png) |

### Set works aside or save copies

**Trash** hides a bookmark locally while keeping it on Pixiv. Restore it at any time or choose **Remove permanently** to delete the bookmark and its personal tags on Pixiv.

**Downloads** can save original images, manga pages, novel text as TXT and animations as WebM or ZIP with JSON. Bundle several works in one ZIP or organize them into folders by creator. Download history lets you resume an interrupted queue or skip previously saved files.

| Restore items from local trash | Review a download queue |
| --- | --- |
| [![Three bookmarks in the local trash with restore and permanent removal controls](images/trash.png)](images/trash.png) | [![Download preview listing eight selected works and their destination](images/download.png)](images/download.png) |

## Sync and backups

| When you want to… | Use |
| --- | --- |
| Pick up newly saved works | **Quick refresh** |
| Find edits or removals among older bookmarks | **Full sync**, then **Settings → Data → Changes** |
| Look up the last known details of an unavailable work | **Settings → Data → Work archive** |
| Move a collection to another browser profile | **Settings → Data → Save backup** in the old profile, then **Open backup** in the new one |

A restored collection is read-only until a full sync. Backups exclude original media, folder permissions and unfinished queues. Signing out of Pixiv leaves your local copy in place. Keep your browser profile and exported files private.

**Updating PABT** — Back up each collection, finish or pause active tasks and close PABT tabs. Replace the extension files in the original folder and reload the extension in the same browser profile. Uninstalling can erase local history and queues.

## Documentation

| Language | Getting started | Data handling | Terms |
| --- | --- | --- | --- |
| English | [User guide](docs/en/GUIDE.md) | [Privacy policy](docs/en/PRIVACY.md) | [License](docs/en/LICENSE.md) |
| Русский | [Руководство](docs/ru/GUIDE.md) | [Конфиденциальность](docs/ru/PRIVACY.md) | [Лицензия](docs/ru/LICENSE.md) |
| 日本語 | [使い方ガイド](docs/ja/GUIDE.md) | [プライバシーポリシー](docs/ja/PRIVACY.md) | [使用許諾契約](docs/ja/LICENSE.md) |
| 简体中文 | [使用指南](docs/zh/GUIDE.md) | [隐私政策](docs/zh/PRIVACY.md) | [许可协议](docs/zh/LICENSE.md) |

Open **Settings → About** for offline copies of these documents. **Settings → Help** includes searchable instructions for individual tools.

## Support

Email **Ilya Korobeynikov** at `korobeynikia@gmail.com`. Include your browser, extension version and steps to reproduce the issue. Please leave out private bookmarks, collection backups, passwords and session data.

PABT is an independent project with no affiliation to Pixiv. The works visible in the screenshots belong to their respective creators.

© 2026 Ilya Korobeynikov · [License terms](LICENSE.txt)
