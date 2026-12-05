import { describe, expect, it } from 'vitest';
import {
	buildCalendarIcs,
	buildEditorialCalendarReport,
	buildScheduleCsv,
	classifyEditorialBadge,
	countWords,
	FREE_MAX_CHANNELS,
	FREE_MAX_ITEMS,
	normalizeChannel,
	normalizeEditorialStatus,
	normalizePublishDate,
	parseBaseEditorialConfig,
	type EditorialSourceNote,
} from '../src/engine';

function makeNote(
	title: string,
	props: Record<string, unknown> = {},
	body = '',
	folder = 'Content',
	tags: string[] = ['editorial'],
): EditorialSourceNote {
	return {
		path: `${folder}/${title.replace(/\s+/g, '-')}.md`,
		title,
		folder,
		tags,
		properties: { type: 'article', channel: 'Blog', status: 'draft', ...props },
		body,
	};
}

describe('parseBaseEditorialConfig', () => {
	it('returns default editorial view config for empty yaml', () => {
		const cfg = parseBaseEditorialConfig('');
		expect(cfg.viewName).toBe('Editorial Calendar');
		expect(cfg.channel).toBe('');
	});

	it('extracts view name, folder, tag, channel, and status from .base yaml', () => {
		const cfg = parseBaseEditorialConfig(`
views:
  - type: table
    name: "Q4 Blog Pipeline"
    filters:
      and:
        - file.inFolder("Content/Blog")
        - file.hasTag("editorial")
        - channel == "Blog"
        - status == "scheduled"
`);
		expect(cfg.viewName).toBe('Q4 Blog Pipeline');
		expect(cfg.folder).toBe('Content/Blog');
		expect(cfg.tag).toBe('editorial');
		expect(cfg.channel).toBe('Blog');
		expect(cfg.status).toBe('scheduled');
	});
});

describe('status, channel, and word count helpers', () => {
	it('normalizes editorial status aliases cleanly', () => {
		expect(normalizeEditorialStatus('live')).toBe('published');
		expect(normalizeEditorialStatus('queued')).toBe('scheduled');
		expect(normalizeEditorialStatus('editing')).toBe('review');
		expect(normalizeEditorialStatus('wip')).toBe('draft');
		expect(normalizeEditorialStatus('pitch')).toBe('idea');
	});

	it('defaults missing channel to Blog', () => {
		expect(normalizeChannel('')).toBe('Blog');
		expect(normalizeChannel(undefined)).toBe('Blog');
		expect(normalizeChannel(' Newsletter ')).toBe('Newsletter');
	});

	it('counts body words while ignoring frontmatter and fenced code blocks', () => {
		const body = `---
title: Sample
---
Hello world from Obsidian.
\`\`\`ts
const ignored = 42;
\`\`\`
Final two words.`;
		expect(countWords(body)).toBe(7);
	});

	it('marks unpublished items past publish_date as Overdue', () => {
		expect(classifyEditorialBadge('draft', '2026-11-28', '2026-12-03')).toEqual({
			badge: 'Overdue',
			overdue: true,
			dueToday: false,
		});
	});

	it('marks items matching referenceDate as Due today', () => {
		expect(classifyEditorialBadge('scheduled', '2026-12-03', '2026-12-03')).toEqual({
			badge: 'Due today',
			overdue: false,
			dueToday: true,
		});
	});

	it('never marks published items as overdue', () => {
		expect(classifyEditorialBadge('published', '2026-11-01', '2026-12-03')).toEqual({
			badge: 'Published',
			overdue: false,
			dueToday: false,
		});
	});
});

describe('buildEditorialCalendarReport golden spec vectors', () => {
	it('Vector 1: classifies status lanes, overdue badges, and word-count target progress', () => {
		const report = buildEditorialCalendarReport({
			notes: [
				makeNote('Release Guide', { status: 'scheduled', publish_date: '2026-12-08', word_count: 1200, word_target: 1000 }),
				makeNote('Late Essay', { status: 'draft', publish_date: '2026-11-25', word_count: 400, word_target: 1000 }),
				makeNote('Shipped Post', { status: 'published', publish_date: '2026-11-20', word_count: 1500, word_target: 1500 }),
			],
			referenceDate: '2026-12-03',
		});
		expect(report.itemCount).toBe(3);
		expect(report.overdueCount).toBe(1);
		expect(report.scheduledCount).toBe(1);
		expect(report.publishedCount).toBe(1);
		expect(report.items[0]?.badge).toBe('Overdue');
		const release = report.items.find((i) => i.title === 'Release Guide');
		expect(release?.wordProgressPct).toBe(120);
		expect(release?.targetMet).toBe(true);
	});

	it('Vector 2: aggregates multi-channel rollups and status lanes accurately', () => {
		const report = buildEditorialCalendarReport({
			notes: [
				makeNote('Blog 1', { channel: 'Blog', status: 'scheduled', word_count: 1000, word_target: 1000 }),
				makeNote('Blog 2', { channel: 'Blog', status: 'published', word_count: 500, word_target: 1000 }),
				makeNote('News 1', { channel: 'Newsletter', status: 'review', word_count: 800, word_target: 800 }),
			],
			referenceDate: '2026-12-03',
		});
		expect(report.channelCount).toBe(2);
		const blog = report.channelRollups.find((c) => c.channel === 'Blog');
		expect(blog?.total).toBe(2);
		expect(blog?.avgWordProgressPct).toBe(75);
		const reviewLane = report.statusLanes.find((l) => l.status === 'review');
		expect(reviewLane?.count).toBe(1);
	});

	it('Vector 3: scopes notes via .base YAML folder, tag, and channel filters', () => {
		const report = buildEditorialCalendarReport({
			notes: [
				makeNote('Match', { channel: 'YouTube' }, '', 'Content/Video', ['video']),
				makeNote('Wrong Folder', { channel: 'YouTube' }, '', 'Archive', ['video']),
				makeNote('Wrong Channel', { channel: 'Blog' }, '', 'Content/Video', ['video']),
			],
			baseYaml: `
views:
  - name: "YouTube Queue"
    filters:
      and:
        - file.inFolder("Content/Video")
        - file.hasTag("video")
        - channel == "YouTube"
`,
			referenceDate: '2026-12-03',
		});
		expect(report.viewName).toBe('YouTube Queue');
		expect(report.itemCount).toBe(1);
		expect(report.items[0]?.title).toBe('Match');
	});

	it('Vector 4: enforces Free cap (3 channels / 25 items) and keeps Pro CSV/ICS empty', () => {
		const notes: EditorialSourceNote[] = [];
		for (let i = 1; i <= 30; i++) {
			notes.push(
				makeNote(`Post ${i}`, {
					channel: `Channel-${(i % 5) + 1}`,
					publish_date: '2026-12-10',
				}),
			);
		}
		const report = buildEditorialCalendarReport({
			notes,
			referenceDate: '2026-12-03',
			isPro: false,
		});
		expect(report.truncated).toBe(true);
		expect(report.channelCount).toBeLessThanOrEqual(FREE_MAX_CHANNELS);
		expect(report.itemCount).toBeLessThanOrEqual(FREE_MAX_ITEMS);
		expect(report.scheduleCsv).toBe('');
		expect(report.calendarIcs).toBe('');
	});

	it('Vector 5: produces RFC-4180 schedule CSV and RFC-5545 iCalendar ICS for Pro users', () => {
		const report = buildEditorialCalendarReport({
			notes: [
				makeNote('Launch, "Part 1"', {
					channel: 'Newsletter',
					status: 'scheduled',
					publish_date: '2026-12-15',
					word_count: 900,
					word_target: 1000,
				}),
			],
			referenceDate: '2026-12-03',
			isPro: true,
		});
		expect(report.scheduleCsv).toContain('"Launch, ""Part 1""' + '"');
		expect(report.scheduleCsv).toContain('Newsletter,scheduled,Scheduled,2026-12-15');
		expect(report.calendarIcs).toContain('BEGIN:VCALENDAR');
		expect(report.calendarIcs).toContain('DTSTART;VALUE=DATE:20261215');
		expect(report.calendarIcs).toContain('DTEND;VALUE=DATE:20261216');
		expect(report.calendarIcs).toContain('END:VCALENDAR');
	});

	it('computes word count from markdown body when word_count property is omitted', () => {
		const report = buildEditorialCalendarReport({
			notes: [makeNote('Draft Note', { word_target: 10 }, 'One two three four five')],
			referenceDate: '2026-12-03',
		});
		expect(report.items[0]?.wordCount).toBe(5);
		expect(report.items[0]?.wordProgressPct).toBe(50);
	});

	it('skips non-editorial notes when no folder or tag scope is provided', () => {
		const report = buildEditorialCalendarReport({
			notes: [
				{ path: 'Misc/Note.md', title: 'Random', properties: { topic: 'notes' } },
			],
			referenceDate: '2026-12-03',
		});
		expect(report.itemCount).toBe(0);
	});

	it('buildScheduleCsv and buildCalendarIcs handle unscheduled notes gracefully', () => {
		const report = buildEditorialCalendarReport({
			notes: [makeNote('Backlog Idea', { status: 'idea' })],
			referenceDate: '2026-12-03',
			isPro: true,
		});
		expect(buildScheduleCsv(report.items)).toContain('Backlog Idea');
		expect(buildCalendarIcs(report.items, '2026-12-03')).not.toContain('BEGIN:VEVENT');
	});

	it('normalizes Date objects and ISO timestamps for publish_date and enforces exact folder boundaries', () => {
		expect(normalizePublishDate(new Date('2026-12-20T14:30:00Z'))).toBe('2026-12-20');
		expect(normalizePublishDate('2026-12-21T09:00:00Z')).toBe('2026-12-21');
		expect(normalizePublishDate('2026-02-30')).toBe('');

		const report = buildEditorialCalendarReport({
			notes: [
				makeNote('Inside Scope', { status: 'scheduled', publish_date: '2026-12-20T08:00:00Z' }, '', 'Content/Blog', ['editorial']),
				makeNote('Sibling Prefix', { status: 'scheduled', publish_date: '2026-12-20' }, '', 'Content-Archive', ['editorial']),
			],
			scopeFolder: 'Content',
			referenceDate: '2026-12-03',
		});
		expect(report.itemCount).toBe(1);
		expect(report.items[0]?.title).toBe('Inside Scope');
		expect(report.items[0]?.publishDate).toBe('2026-12-20');
	});
});
