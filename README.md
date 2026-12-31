<p align="center">
  <img src="images/pabt.png" width="82" height="82" alt="">
</p>
<h1 align="center">PABT — Bookmark Manager for Pixiv</h1>
<p align="center">Search your collection offline, edit bookmark tags in batches and pick up where you left off.</p>
<p align="center">
  <b><a href="https://github.com/AstarothKZ/PABT-Bookmark-Manager-for-Pixiv/releases/download/v1.0.0/PABT-1.0.0-release.zip">Download PABT 1.0.0</a></b> ·
  <a href="#installation">Installation</a> ·
  <a href="#screenshots">Screenshots</a> ·
  <a href="#documentation">Documentation</a>
</p>
<p align="center">
  <a href="docs/en/GUIDE.md">English</a> ·
  <a href="docs/ru/GUIDE.md">Русский</a> ·
  <a href="docs/ja/GUIDE.md">日本語</a> ·
  <a href="docs/zh/GUIDE.md">简体中文</a>
</p>

![PABT gallery with work types, visibility filters, translated tags and a grid of public bookmarks](images/gallery.png)

## What you can do

**Find a work you saved years ago.** Combine tags, exclude creators, or filter by date, size and visibility. Switch between artwork and novels. After syncing, you can search your local list even when you're offline.

**Organize a large collection in batches.** Start with bookmarks that have no personal tags. Select matching works across pages and review the planned changes before sending them to Pixiv. Pause a long task, check its history and resume the remaining items.

**Keep track of changes.** Compare sync results, look up the last known details of unavailable works and back up each collection. The local trash lets you set bookmarks aside while keeping them on Pixiv.

**Read and save your favorites.** Browse manga pages, play Ugoira animations and read novels. Save images, text or a ZIP archive. Local novel translation depends on browser and language support.

## Installation

PABT is a browser extension for desktop Edge, Chrome and Opera. It is free for personal, non-commercial use.

1. Read the [license](docs/en/LICENSE.md) and [privacy policy](docs/en/PRIVACY.md). Download **PABT-1.0.0-release.zip** from [Releases](https://github.com/AstarothKZ/PABT-Bookmark-Manager-for-Pixiv/releases). The automatic **Source code** archives contain this documentation.
2. Extract the ZIP to a permanent folder. Locate **manifest.json** inside it.
3. Open `edge://extensions`, `chrome://extensions` or `opera://extensions`. Enable **Developer mode**, choose **Load unpacked** and select the folder containing the manifest.
4. Sign in to Pixiv in the same browser profile. Open PABT, check your profile ID and choose **Load bookmarks**. Load artwork and novels separately.

For updates, save a backup of each collection under **Settings → Data**, finish or pause tasks and close PABT tabs. Replace the extension files in the original folder and reload the extension. Keep your browser profile and extension ID.

> **Before a bulk edit**  
> Check the selection across all pages, including works hidden by filters. Keep PABT open and stay signed in to the same account. Undo is limited to verified tag edits. Global renames, visibility changes and permanent removals cannot be undone.

## Screenshots

These examples use a small collection of public bookmarks.

| Search by multiple tags | Filter by personal tags |
| --- | --- |
| [![Combining two tags to find five works](images/tag-search.png)](images/tag-search.png) | [![Using the My tags filter to narrow the gallery](images/filters.png)](images/filters.png) |

<details>
<summary><b>Manage bookmark tags</b></summary>

Review the tags you use, create a new tag or rename one across a collection.

![Bookmark tags with usage counts and a button to create a tag](images/my-tags.png)

</details>

<details>
<summary><b>Review files before downloading</b></summary>

Check the destination, filenames and number of selected works before saving.

![Download dialog showing eight selected works and the browser download folder](images/download.png)

</details>

## Documentation

| Language | Getting started | Data handling | Terms |
| --- | --- | --- | --- |
| English | [User guide](docs/en/GUIDE.md) | [Privacy policy](docs/en/PRIVACY.md) | [License](docs/en/LICENSE.md) |
| Русский | [Руководство](docs/ru/GUIDE.md) | [Конфиденциальность](docs/ru/PRIVACY.md) | [Лицензия](docs/ru/LICENSE.md) |
| 日本語 | [使い方ガイド](docs/ja/GUIDE.md) | [プライバシーポリシー](docs/ja/PRIVACY.md) | [使用許諾契約](docs/ja/LICENSE.md) |
| 简体中文 | [使用指南](docs/zh/GUIDE.md) | [隐私政策](docs/zh/PRIVACY.md) | [许可协议](docs/zh/LICENSE.md) |

Offline copies are available under **Settings → About**. Signing out of Pixiv leaves your local collection in the browser profile. Keep backups private.

## Support

Email **Ilya Korobeynikov** at `korobeynikia@gmail.com`. Include your browser, extension version and steps to reproduce the issue. Please leave out private bookmarks, collection backups, passwords and session data.

PABT is an independent project with no affiliation to Pixiv. The works visible in the screenshots belong to their respective creators.

© 2026 Ilya Korobeynikov · [License terms](LICENSE.txt)
