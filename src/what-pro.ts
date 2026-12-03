import type { App } from 'obsidian';
import type { SponsorsManager } from './license/index';
import {
	showWhatProAdds,
	type WhatProDemoFeature,
	type WhatProModal,
} from './license/github-obsidian';
import { buildEditorialCalendarReport, type EditorialSourceNote } from './engine';
import { PRO_UI, SPONSORS } from './pro';
import { PRO_FEATURES } from './pro-features';

const SAMPLE_NOTES: EditorialSourceNote[] = [
	{
		path: 'Content/Q4-Release-Post.md',
		title: 'Q4 Release Announcement',
		folder: 'Content',
		tags: ['editorial'],
		properties: {
			type: 'article',
			channel: 'Blog',
			status: 'scheduled',
			publish_date: '2026-12-08',
			author: 'Elena',
			word_count: 1280,
			word_target: 1200,
		},
	},
	{
		path: 'Content/December-Digest.md',
		title: 'December Reader Digest',
		folder: 'Content',
		tags: ['editorial'],
		properties: {
			type: 'article',
			channel: 'Newsletter',
			status: 'review',
			publish_date: '2026-12-12',
			author: 'Marcus',
			word_count: 640,
			word_target: 800,
		},
	},
];

function demoText(el: HTMLElement, label: string, body: string): void {
	el.createEl('p', { text: label, cls: 'setting-item-description' });
	el.createEl('pre', { text: body });
}

const DEMOS: Record<string, WhatProDemoFeature['demo']> = {
	'editorial-scale': (el) => {
		demoText(
			el,
			'Track up to 50 publishing channels and 2,000 content items across your vault.',
			'Free cap: 3 channels / 25 items | Pro cap: 50 channels / 2,000 items',
		);
	},
	'schedule-csv': (el) => {
		const report = buildEditorialCalendarReport({
			notes: SAMPLE_NOTES,
			referenceDate: '2026-12-03',
			isPro: true,
		});
		demoText(el, 'RFC-4180 editorial schedule CSV ready for spreadsheets.', report.scheduleCsv);
	},
	'calendar-ics': (el) => {
		const report = buildEditorialCalendarReport({
			notes: SAMPLE_NOTES,
			referenceDate: '2026-12-03',
			isPro: true,
		});
		demoText(
			el,
			'RFC-5545 iCalendar ICS feed ready for Apple Calendar, Google Calendar, and Outlook.',
			report.calendarIcs.slice(0, 420),
		);
	},
};

export function whatProFeatures(): WhatProDemoFeature[] {
	return PRO_FEATURES.map((f) => ({
		...f,
		demo: DEMOS[f.id] ?? ((el: HTMLElement) => void el.createEl('p', { text: f.line })),
	}));
}

export function openWhatPro(
	app: App,
	pro: SponsorsManager | null,
	pluginId: string,
	pluginName: string,
): WhatProModal {
	return showWhatProAdds(
		app,
		pro,
		{
			pluginId,
			pluginName,
			features: whatProFeatures(),
			priceText: PRO_UI.priceText,
		},
		SPONSORS,
	);
}
