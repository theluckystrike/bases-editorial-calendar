import type { WhatProFeature } from './license/github-obsidian';

export const PRO_FEATURES: WhatProFeature[] = [
	{
		id: 'editorial-scale',
		line: 'Track up to 50 publishing channels and 2,000 content items instead of the 3-channel / 25-item free cap.',
		gate: {
			file: 'src/modal.ts',
			text: 'if (report.truncated && !isPro()) { proNotice(CHANNEL_SCALE_PRO_LEAD); }',
		},
	},
	{
		id: 'schedule-csv',
		line: 'Export RFC-4180 editorial schedule CSV tables with channel, status, word count, and target completion.',
		gate: {
			file: 'src/modal.ts',
			text: 'if (this.showCsvPreview && !isPro()) { proNotice(CSV_EXPORT_PRO_LEAD); }',
		},
	},
	{
		id: 'calendar-ics',
		line: 'Write RFC-5545 iCalendar ICS and schedule CSV files into your vault for Apple Calendar, Google Calendar, and Outlook.',
		gate: {
			file: 'src/main.ts',
			text: 'if (!isPro()) { proNotice(ICS_EXPORT_PRO_LEAD); return; }',
		},
	},
];
