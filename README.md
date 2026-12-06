# Bases Editorial Calendar

Bases Editorial Calendar turns Obsidian Bases `.base` files and regular Markdown drafts into a local-first publishing calendar. You see every article, newsletter issue, video script, and podcast episode grouped by status lane and channel without leaving your vault.

<img src="docs/bases-editorial-calendar.gif" alt="Bases Editorial Calendar walkthrough">

Content teams often scatter deadlines across spreadsheets, Kanban tools, and personal notes. Keeping those views in sync wastes hours every week. Bases Editorial Calendar reads the frontmatter and Markdown bodies you already maintain, computes word-count progress on the fly, and highlights overdue drafts before publish day arrives.

## Features

### Status lanes and Bases calendar views

<img src="docs/editorial-status-lanes.png" alt="Editorial status lanes and overdue badges">

Open the editorial calendar modal from the ribbon icon or command palette, or embed a live `bases-editorial-calendar` code block directly inside your publishing dashboard note. The engine parses standard `.base` YAML snippets for `file.inFolder`, `file.hasTag`, `channel ==`, and `status ==` filters so each view stays focused on one publication or campaign.

Every matched note lands in one of five clear editorial status lanes (Idea, Draft, In review, Scheduled, Published). Common aliases such as `wip`, `editing`, `queued`, and `live` normalize cleanly into those five stages. Any unpublished piece whose `publish_date` sits earlier than today receives an Overdue badge and sorts straight to the top of your queue. Pieces matching today's date carry a Due today badge so nothing slips past your morning check.

### Multi-channel rollups and word-count targets

<img src="docs/editorial-word-targets.png" alt="Channel rollups and word-count progress">

Writers rarely publish on a single platform anymore. A product launch might span a technical blog post, a subscriber newsletter, a YouTube walkthrough, and a podcast recap. Bases Editorial Calendar groups those items by `channel` and builds a per-channel rollup showing total pieces, scheduled items, published counts, overdue drafts, and average word-target completion.

Word counts work with zero extra friction. If your note includes a numeric `word_count` property, the calendar uses it directly. When that field is absent, the engine strips YAML frontmatter and fenced code blocks from the Markdown body and counts the remaining prose words automatically. Each draft compares its live word count against `word_target` (or your configured default target) so you know at a glance whether a draft is ready for editing or still needs another section.

### Pro schedule CSV and iCalendar ICS export

<img src="docs/editorial-pro-export.png" alt="Pro schedule CSV and ICS export">

The free MIT core handles up to 3 channels and 25 content items, including status lanes, channel rollups, word-count progress, overdue detection, embedded `.base` views, and one-click clipboard Markdown summaries. NoteMods Pro raises the ceiling to 50 publishing channels and 2,000 content items across large multi-brand vaults.

Pro also unlocks two vault-native export formats. First, it writes an RFC-4180 editorial schedule CSV containing titles, channels, statuses, badges, publish dates, authors, word counts, targets, completion percentages, and vault paths. Second, it generates a standards-compliant RFC-5545 iCalendar `.ics` file with all-day publishing events that import cleanly into Apple Calendar, Google Calendar, and Outlook. Both files write locally into your chosen export folder with zero cloud servers involved.

## Install

Install through Obsidian Community Plugins once listed, or install immediately with BRAT while the directory review finishes.

1. Install the BRAT community plugin in Obsidian if you don't already have it.
2. Open BRAT settings and select Add Beta plugin.
3. Enter `theluckystrike/bases-editorial-calendar` and confirm the install.
4. Enable Bases Editorial Calendar inside Obsidian Settings under Community plugins.

For manual installation, download `main.js`, `manifest.json`, and `styles.css` from the latest GitHub release and place them inside `<vault>/.obsidian/plugins/bases-editorial-calendar/`. Reload Obsidian and toggle the plugin on.

## Usage

Add lightweight YAML frontmatter to any draft note you want tracked on your publishing calendar.

```yaml
---
type: article
channel: Blog
status: scheduled
publish_date: 2026-12-10
author: Elena
word_target: 1200
---
```

Run `Open editorial calendar` from the command palette to inspect the full modal board, copy a Markdown summary to your clipboard, preview the Pro schedule CSV, or export CSV and ICS files into your vault.

To pin a scoped calendar view inside your weekly planning note, insert a fenced `bases-editorial-calendar` code block containing a `.base` YAML snippet.

```bases-editorial-calendar
views:
  - name: "Q4 Blog Queue"
    filters:
      and:
        - file.inFolder("Content/Blog")
        - file.hasTag("editorial")
        - channel == "Blog"
```

Every time you reopen the note, the block recalculates live word counts, overdue badges, and channel rollups straight from your vault.

## Settings

Open Settings and select Bases Editorial Calendar to tune default scanning behavior.

- Scope folder sets an optional vault path such as `Content` when you open the modal without a `.base` snippet.
- Scope tag filters notes by a single tag (entered without the leading hash) such as `editorial`.
- Default channel narrows the modal to one publishing channel such as `Blog` or `Newsletter`.
- Default word target defines the target word count (default `1000`) used whenever a draft omits `word_target`.
- Export folder chooses where Pro writes dated schedule CSV and `.ics` calendar files (default `Editorial-Exports`).

## FAQ

### Does Bases Editorial Calendar alter my draft notes

No. Every scan is strictly read-only. The plugin inspects frontmatter metadata and Markdown text to build views in memory, and Pro exports only write new dated CSV and `.ics` files into your configured export folder.

### How does word counting handle frontmatter and code snippets

When a note omits an explicit `word_count` property, the engine strips the YAML frontmatter block and any triple-backtick fenced code blocks before counting prose words. Technical tutorials packed with code examples won't inflate your prose target numbers.

### What happens to drafts that don't have a publish date yet

Unscheduled ideas and early drafts still appear in their status lanes, channel rollups, and RFC-4180 CSV exports. They never trigger false Overdue badges, and the RFC-5545 `.ics` exporter skips undated notes cleanly so your external calendar stays uncluttered.

## NoteMods Pro

The free MIT core handles status lanes, channel rollups, word-count progress, overdue detection, embedded `.base` views, and clipboard Markdown summaries for up to 3 channels and 25 items with no account required. NoteMods Pro raises the limit to 50 channels and 2,000 items and writes RFC-4180 schedule CSV and RFC-5545 iCalendar `.ics` files into your vault.

NoteMods Pro costs $29 once (Tier 2, next $49, final $79) or $9 a month, and one sponsorship activates Pro across every NoteMods plugin.

- [Sponsor $29 once on GitHub Sponsors](https://github.com/sponsors/theluckystrike/sponsorships?tier_id=690565&frequency=one-time) for lifetime Tier 2 Pro access.
- [Sponsor $9 a month on GitHub Sponsors](https://github.com/sponsors/theluckystrike/sponsorships?tier_id=690564&frequency=recurring) for monthly Pro access (cancel anytime).

## Payment, account and network

The core features are free. Pro features need a GitHub Sponsors sponsorship of theluckystrike: $9 a month or more, or $29 once. A total payment of $29 meets the payment requirement for Pro without further payment. Sign-in and the checks below still apply. Your notes stay readable and editable with or without Pro.

[One payment turns on Pro in every NoteMods plugin](https://notemods.com/pro/).

GitHub handles the payment. Sponsor at https://notemods.com/pro/go?p=bases-editorial-calendar&s=readme. You need no account for the free features. Pro needs the GitHub account that sponsors.

Until you select "Sign in with GitHub" in the settings, Bases Editorial Calendar makes no network requests. Sign in uses the GitHub device flow. Bases Editorial Calendar sends its public client ID and the scope `read:user` to `https://github.com/login/device/code` and shows you a code. While you enter the code at https://github.com/login/device, it asks `https://github.com/login/oauth/access_token` every few seconds to check the sign-in status. The scope permits profile reads only. GitHub needs this access to show the sponsorship tier. It grants no repository scope and no write access.

After sign in, Bases Editorial Calendar sends one query to `https://api.github.com/graphql`. It checks if the signed-in account sponsors theluckystrike. It asks for the tier and the total payment to theluckystrike. The plugin reuses a successful check for 7 days. Failed checks can retry after 6 hours. Select Refresh to request an earlier check. It sends no note content, file names or other vault data, and it has no telemetry.

After a successful check, Pro can work offline for up to 14 days. Sign out or a negative sponsorship answer turns Pro off. The plugin stores the GitHub token through the secret storage API of Obsidian. It does not put the token in its saved settings or its local sponsorship data. The local storage of this device keeps your GitHub login, the tier and the time of the last check. Sign out clears the token. You can also revoke the access in your GitHub settings, under Applications.

## Support

Report bugs or request calendar features on the [Bases Editorial Calendar GitHub repository](https://github.com/theluckystrike/bases-editorial-calendar/issues). You can also browse the [NoteMods documentation](https://notemods.com/docs/bases-editorial-calendar/) and starter vault templates at [notemods.com](https://notemods.com/starter-vault/).
