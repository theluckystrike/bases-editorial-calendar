export type EditorialStatus = 'idea' | 'draft' | 'review' | 'scheduled' | 'published';

export const EDITORIAL_STATUS_ORDER: EditorialStatus[] = [
	'idea',
	'draft',
	'review',
	'scheduled',
	'published',
];

export const DEFAULT_WORD_TARGET = 1000;
export const FREE_MAX_CHANNELS = 3;
export const FREE_MAX_ITEMS = 25;
export const PRO_MAX_CHANNELS = 50;
export const PRO_MAX_ITEMS = 2000;

export interface EditorialSourceNote {
	path: string;
	title: string;
	folder?: string;
	tags?: string[];
	properties: Record<string, unknown>;
	body?: string;
}

export interface BaseEditorialConfig {
	viewName: string;
	folder: string;
	tag: string;
	channel: string;
	status: string;
}

export interface EditorialItem {
	path: string;
	title: string;
	channel: string;
	status: EditorialStatus;
	badge: string;
	overdue: boolean;
	dueToday: boolean;
	publishDate: string;
	author: string;
	wordCount: number;
	wordTarget: number;
	wordProgressPct: number;
	targetMet: boolean;
}

export interface StatusLaneSummary {
	status: EditorialStatus;
	label: string;
	count: number;
	totalWords: number;
}

export interface ChannelRollup {
	channel: string;
	total: number;
	scheduled: number;
	published: number;
	overdue: number;
	avgWordProgressPct: number;
	totalWords: number;
}

export interface EditorialCalendarReport {
	viewName: string;
	referenceDate: string;
	isPro: boolean;
	truncated: boolean;
	totalMatched: number;
	itemCount: number;
	channelCount: number;
	scheduledCount: number;
	publishedCount: number;
	overdueCount: number;
	avgWordProgressPct: number;
	items: EditorialItem[];
	statusLanes: StatusLaneSummary[];
	channelRollups: ChannelRollup[];
	summaryMarkdown: string;
	scheduleCsv: string;
	calendarIcs: string;
}

export interface BuildEditorialOptions {
	notes: EditorialSourceNote[];
	baseYaml?: string;
	scopeFolder?: string;
	scopeTag?: string;
	channelFilter?: string;
	statusFilter?: string;
	defaultWordTarget?: number;
	referenceDate?: string;
	isPro?: boolean;
}

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const ISO_DATE_PREFIX_RE = /^(\d{4}-\d{2}-\d{2})(?:[T\s].*)?$/;

export function normalizePublishDate(raw: unknown): string {
	if (raw instanceof Date) {
		return Number.isNaN(raw.getTime()) ? '' : raw.toISOString().slice(0, 10);
	}
	if (typeof raw !== 'string') return '';
	const match = ISO_DATE_PREFIX_RE.exec(raw.trim());
	if (!match?.[1]) return '';
	const datePart = match[1];
	const parsed = new Date(`${datePart}T00:00:00Z`);
	if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== datePart) {
		return '';
	}
	return datePart;
}

export function parseBaseEditorialConfig(baseYaml: string): BaseEditorialConfig {
	const cfg: BaseEditorialConfig = {
		viewName: 'Editorial Calendar',
		folder: '',
		tag: '',
		channel: '',
		status: '',
	};
	if (!baseYaml || !baseYaml.trim()) return cfg;

	const nameMatch = /name:\s*["']?([^"'\n]+)["']?/i.exec(baseYaml);
	if (nameMatch?.[1]) cfg.viewName = nameMatch[1].trim();

	const folderMatch = /file\.inFolder\(\s*["']([^"']+)["']\s*\)/i.exec(baseYaml);
	if (folderMatch?.[1]) cfg.folder = folderMatch[1].trim();

	const tagMatch = /file\.hasTag\(\s*["']#?([^"']+)["']\s*\)/i.exec(baseYaml);
	if (tagMatch?.[1]) cfg.tag = tagMatch[1].trim();

	const channelMatch = /channel\s*==\s*["']([^"']+)["']/i.exec(baseYaml);
	if (channelMatch?.[1]) cfg.channel = channelMatch[1].trim();

	const statusMatch = /status\s*==\s*["']([^"']+)["']/i.exec(baseYaml);
	if (statusMatch?.[1]) cfg.status = statusMatch[1].trim();

	return cfg;
}

export function normalizeEditorialStatus(raw: unknown): EditorialStatus {
	const s = typeof raw === 'string' ? raw.trim().toLowerCase().replace(/[\s_]+/g, '-') : '';
	if (s === 'published' || s === 'live' || s === 'shipped' || s === 'done') return 'published';
	if (s === 'scheduled' || s === 'queued' || s === 'ready') return 'scheduled';
	if (s === 'review' || s === 'in-review' || s === 'editing' || s === 'proofread') return 'review';
	if (s === 'draft' || s === 'writing' || s === 'wip' || s === 'in-progress') return 'draft';
	return 'idea';
}

export function statusLabel(status: EditorialStatus): string {
	switch (status) {
		case 'idea':
			return 'Idea';
		case 'draft':
			return 'Draft';
		case 'review':
			return 'In review';
		case 'scheduled':
			return 'Scheduled';
		case 'published':
			return 'Published';
	}
}

export function normalizeChannel(raw: unknown): string {
	if (typeof raw !== 'string' || !raw.trim()) return 'Blog';
	return raw.trim();
}

export function countWords(body: string | undefined): number {
	if (!body) return 0;
	const withoutFrontmatter = body.replace(/^---[\s\S]*?---\s*/, '');
	const withoutCode = withoutFrontmatter.replace(/```[\s\S]*?```/g, ' ');
	const cleaned = withoutCode.replace(/[#*_`>~[\]()]/g, ' ').trim();
	if (!cleaned) return 0;
	return cleaned.split(/\s+/).filter(Boolean).length;
}

export function classifyEditorialBadge(
	status: EditorialStatus,
	publishDate: string,
	referenceDate: string,
): { badge: string; overdue: boolean; dueToday: boolean } {
	if (status === 'published') {
		return { badge: 'Published', overdue: false, dueToday: false };
	}
	if (ISO_DATE_RE.test(publishDate) && ISO_DATE_RE.test(referenceDate)) {
		if (publishDate < referenceDate) {
			return { badge: 'Overdue', overdue: true, dueToday: false };
		}
		if (publishDate === referenceDate) {
			return { badge: 'Due today', overdue: false, dueToday: true };
		}
	}
	return { badge: statusLabel(status), overdue: false, dueToday: false };
}

function isEditorialNote(note: EditorialSourceNote, scopeFolder: string, scopeTag: string): boolean {
	const p = note.properties;
	const typeVal = typeof p.type === 'string' ? p.type.trim().toLowerCase() : '';
	const hasEditorialProps =
		typeVal === 'article' ||
		typeVal === 'content' ||
		typeVal === 'post' ||
		typeVal === 'editorial' ||
		typeof p.channel === 'string' ||
		typeof p.publish_date === 'string' ||
		typeof p.publishDate === 'string';

	if (!hasEditorialProps && !scopeFolder && !scopeTag) return false;

	if (scopeFolder) {
		const folder = (note.folder ?? '').toLowerCase().replace(/^\/+|\/+$/g, '');
		const pathLower = note.path.toLowerCase().replace(/^\/+/, '');
		const target = scopeFolder.toLowerCase().replace(/^\/+|\/+$/g, '');
		const inFolder = folder === target || folder.startsWith(`${target}/`) || pathLower.startsWith(`${target}/`);
		if (!inFolder) {
			return false;
		}
	}

	if (scopeTag) {
		const cleanTag = scopeTag.replace(/^#/, '').toLowerCase();
		const noteTags = (note.tags ?? []).map((t) => t.replace(/^#/, '').toLowerCase());
		if (!noteTags.includes(cleanTag)) return false;
	}

	return true;
}

function csvEscape(value: string | number | boolean): string {
	const text = String(value);
	if (/[",\r\n]/.test(text)) {
		return `"${text.replace(/"/g, '""')}"`;
	}
	return text;
}

function icsEscape(value: string): string {
	return value
		.replace(/\\/g, '\\\\')
		.replace(/;/g, '\\;')
		.replace(/,/g, '\\,')
		.replace(/\r?\n/g, '\\n');
}

function nextIsoDay(isoDate: string): string {
	const dt = new Date(`${isoDate}T00:00:00Z`);
	if (Number.isNaN(dt.getTime())) return isoDate;
	dt.setUTCDate(dt.getUTCDate() + 1);
	return dt.toISOString().slice(0, 10);
}

export function buildScheduleCsv(items: EditorialItem[]): string {
	const header = [
		'title',
		'channel',
		'status',
		'badge',
		'publish_date',
		'author',
		'word_count',
		'word_target',
		'word_progress_pct',
		'path',
	].join(',');
	const rows = items.map((item) =>
		[
			item.title,
			item.channel,
			item.status,
			item.badge,
			item.publishDate,
			item.author,
			item.wordCount,
			item.wordTarget,
			item.wordProgressPct,
			item.path,
		]
			.map(csvEscape)
			.join(','),
	);
	return [header, ...rows].join('\r\n');
}

export function buildCalendarIcs(items: EditorialItem[], referenceDate: string): string {
	const stamp = referenceDate.replace(/-/g, '') + 'T000000Z';
	const lines: string[] = [
		'BEGIN:VCALENDAR',
		'VERSION:2.0',
		'PRODID:-//NoteMods//Bases Editorial Calendar//EN',
		'CALSCALE:GREGORIAN',
	];

	for (const item of items) {
		if (!ISO_DATE_RE.test(item.publishDate)) continue;
		const start = item.publishDate.replace(/-/g, '');
		const end = nextIsoDay(item.publishDate).replace(/-/g, '');
		const uid = `${item.path.replace(/[^a-zA-Z0-9]/g, '-').toLowerCase()}-${start}@notemods.com`;
		const summary = `[${item.channel}] ${item.title}`;
		const desc = `Status: ${item.badge} | Words: ${item.wordCount}/${item.wordTarget} (${item.wordProgressPct}%) | Path: ${item.path}`;
		lines.push('BEGIN:VEVENT');
		lines.push(`UID:${uid}`);
		lines.push(`DTSTAMP:${stamp}`);
		lines.push(`DTSTART;VALUE=DATE:${start}`);
		lines.push(`DTEND;VALUE=DATE:${end}`);
		lines.push(`SUMMARY:${icsEscape(summary)}`);
		lines.push(`DESCRIPTION:${icsEscape(desc)}`);
		lines.push('END:VEVENT');
	}

	lines.push('END:VCALENDAR');
	return lines.join('\r\n');
}

export function buildEditorialCalendarReport(options: BuildEditorialOptions): EditorialCalendarReport {
	const baseCfg = parseBaseEditorialConfig(options.baseYaml ?? '');
	const scopeFolder = baseCfg.folder || options.scopeFolder || '';
	const scopeTag = baseCfg.tag || options.scopeTag || '';
	const channelFilter = (baseCfg.channel || options.channelFilter || '').trim().toLowerCase();
	const statusFilter = (baseCfg.status || options.statusFilter || '').trim().toLowerCase();
	const defaultWordTarget =
		options.defaultWordTarget && options.defaultWordTarget > 0
			? Math.round(options.defaultWordTarget)
			: DEFAULT_WORD_TARGET;
	const referenceDate =
		options.referenceDate && ISO_DATE_RE.test(options.referenceDate)
			? options.referenceDate
			: new Date().toISOString().slice(0, 10);
	const pro = Boolean(options.isPro);

	const maxChannels = pro ? PRO_MAX_CHANNELS : FREE_MAX_CHANNELS;
	const maxItems = pro ? PRO_MAX_ITEMS : FREE_MAX_ITEMS;

	const allItems: EditorialItem[] = [];
	for (const note of options.notes) {
		if (!isEditorialNote(note, scopeFolder, scopeTag)) continue;
		const p = note.properties;
		const channel = normalizeChannel(p.channel);
		if (channelFilter && channel.toLowerCase() !== channelFilter) continue;

		const status = normalizeEditorialStatus(p.status);
		if (statusFilter && status !== normalizeEditorialStatus(statusFilter)) continue;

		const rawDate = p.publish_date ?? p.publishDate ?? p.due_date ?? '';
		const publishDate = normalizePublishDate(rawDate);
		const author = typeof p.author === 'string' ? p.author.trim() : '';

		const propWords = Number(p.word_count ?? p.wordCount);
		const wordCount =
			Number.isFinite(propWords) && propWords >= 0
				? Math.round(propWords)
				: countWords(note.body);
		const propTarget = Number(p.word_target ?? p.wordTarget);
		const wordTarget =
			Number.isFinite(propTarget) && propTarget > 0
				? Math.round(propTarget)
				: defaultWordTarget;
		const wordProgressPct = Math.min(200, Math.round((wordCount / wordTarget) * 100));
		const targetMet = wordCount >= wordTarget;
		const { badge, overdue, dueToday } = classifyEditorialBadge(status, publishDate, referenceDate);

		allItems.push({
			path: note.path,
			title: note.title,
			channel,
			status,
			badge,
			overdue,
			dueToday,
			publishDate,
			author,
			wordCount,
			wordTarget,
			wordProgressPct,
			targetMet,
		});
	}

	allItems.sort((a, b) => {
		if (a.overdue !== b.overdue) return a.overdue ? -1 : 1;
		if (a.publishDate && b.publishDate && a.publishDate !== b.publishDate) {
			return a.publishDate.localeCompare(b.publishDate);
		}
		if (a.publishDate !== b.publishDate) return a.publishDate ? -1 : 1;
		return a.title.localeCompare(b.title);
	});

	const totalMatched = allItems.length;
	const allowedChannels = new Set<string>();
	const items: EditorialItem[] = [];
	let truncated = false;

	for (const item of allItems) {
		if (!allowedChannels.has(item.channel)) {
			if (allowedChannels.size >= maxChannels) {
				truncated = true;
				continue;
			}
			allowedChannels.add(item.channel);
		}
		if (items.length >= maxItems) {
			truncated = true;
			continue;
		}
		items.push(item);
	}

	const statusLanes: StatusLaneSummary[] = EDITORIAL_STATUS_ORDER.map((status) => {
		const laneItems = items.filter((i) => i.status === status);
		return {
			status,
			label: statusLabel(status),
			count: laneItems.length,
			totalWords: laneItems.reduce((sum, i) => sum + i.wordCount, 0),
		};
	});

	const channelMap = new Map<string, EditorialItem[]>();
	for (const item of items) {
		const list = channelMap.get(item.channel) ?? [];
		list.push(item);
		channelMap.set(item.channel, list);
	}

	const channelRollups: ChannelRollup[] = [...channelMap.entries()]
		.map(([channel, list]) => {
			const scheduled = list.filter((i) => i.status === 'scheduled').length;
			const published = list.filter((i) => i.status === 'published').length;
			const overdue = list.filter((i) => i.overdue).length;
			const totalWords = list.reduce((sum, i) => sum + i.wordCount, 0);
			const avgWordProgressPct = list.length
				? Math.round(list.reduce((sum, i) => sum + i.wordProgressPct, 0) / list.length)
				: 0;
			return {
				channel,
				total: list.length,
				scheduled,
				published,
				overdue,
				avgWordProgressPct,
				totalWords,
			};
		})
		.sort((a, b) => b.total - a.total || a.channel.localeCompare(b.channel));

	const scheduledCount = items.filter((i) => i.status === 'scheduled').length;
	const publishedCount = items.filter((i) => i.status === 'published').length;
	const overdueCount = items.filter((i) => i.overdue).length;
	const avgWordProgressPct = items.length
		? Math.round(items.reduce((sum, i) => sum + i.wordProgressPct, 0) / items.length)
		: 0;

	const summaryLines: string[] = [
		`# ${baseCfg.viewName}`,
		'',
		`Snapshot date: ${referenceDate} | Items: ${items.length} | Channels: ${channelRollups.length} | Scheduled: ${scheduledCount} | Overdue: ${overdueCount}`,
		'',
		'## Status lanes',
		'',
		...statusLanes.map((l) => `- ${l.label}: ${l.count} items (${l.totalWords} words)`),
		'',
		'## Channel rollups',
		'',
		...channelRollups.map(
			(c) =>
				`- ${c.channel}: ${c.total} items, ${c.scheduled} scheduled, ${c.published} published, ${c.overdue} overdue, ${c.avgWordProgressPct}% avg target`,
		),
	];

	return {
		viewName: baseCfg.viewName,
		referenceDate,
		isPro: pro,
		truncated,
		totalMatched,
		itemCount: items.length,
		channelCount: channelRollups.length,
		scheduledCount,
		publishedCount,
		overdueCount,
		avgWordProgressPct,
		items,
		statusLanes,
		channelRollups,
		summaryMarkdown: summaryLines.join('\n'),
		scheduleCsv: pro ? buildScheduleCsv(items) : '',
		calendarIcs: pro ? buildCalendarIcs(items, referenceDate) : '',
	};
}
