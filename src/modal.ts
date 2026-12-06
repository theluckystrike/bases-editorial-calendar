import { Modal, type App } from 'obsidian';
import type { EditorialCalendarReport } from './engine';
import type BasesEditorialCalendarPlugin from './main';
import {
	CHANNEL_SCALE_PRO_LEAD,
	CSV_EXPORT_PRO_LEAD,
	isPro,
	proNotice,
} from './pro';

export function renderEditorialCalendar(
	container: HTMLElement,
	report: EditorialCalendarReport,
): void {
	container.empty();
	const root = container.createDiv({
		cls: 'bec-root',
		attr: {
			role: 'region',
			'aria-label': `${report.viewName} editorial calendar`,
		},
	});

	const header = root.createDiv({ cls: 'bec-header' });
	header.createEl('h3', { text: report.viewName, cls: 'bec-title' });
	header.createSpan({
		text: `As of ${report.referenceDate}`,
		cls: 'bec-subtitle',
	});

	if (report.truncated) {
		root.createDiv({
			cls: 'bec-banner',
			text: `Showing ${report.itemCount} of ${report.totalMatched} matched items under the Free cap (3 channels / 25 items).`,
			attr: {
				role: 'status',
				'aria-live': 'polite',
			},
		});
	}

	const kpiGrid = root.createDiv({
		cls: 'bec-kpi-grid',
		attr: { role: 'list', 'aria-label': 'Editorial metrics' },
	});
	const kpis: Array<[string, string]> = [
		['Items', String(report.itemCount)],
		['Channels', String(report.channelCount)],
		['Scheduled', String(report.scheduledCount)],
		['Avg word target', `${report.avgWordProgressPct}%`],
	];
	for (const [label, value] of kpis) {
		const card = kpiGrid.createDiv({
			cls: 'bec-kpi-card',
			attr: { role: 'listitem', 'aria-label': `${label}: ${value}` },
		});
		card.createDiv({ text: label, cls: 'bec-kpi-label' });
		card.createDiv({ text: value, cls: 'bec-kpi-value' });
	}

	if (report.items.length === 0) {
		root.createDiv({
			cls: 'bec-empty',
			text: 'No editorial notes matched the active scope. Add channel or publish_date properties to your notes.',
			attr: {
				role: 'status',
				'aria-live': 'polite',
			},
		});
		return;
	}

	const laneRow = root.createDiv({
		cls: 'bec-lane-strip',
		attr: { role: 'list', 'aria-label': 'Status lanes' },
	});
	for (const lane of report.statusLanes) {
		const chip = laneRow.createDiv({
			cls: 'bec-lane-chip',
			attr: { role: 'listitem', 'aria-label': `${lane.label}: ${lane.count}` },
		});
		chip.createSpan({ text: lane.label, cls: 'bec-lane-name' });
		chip.createSpan({ text: String(lane.count), cls: 'bec-lane-count' });
	}

	const list = root.createDiv({
		cls: 'bec-item-list',
		attr: { role: 'list', 'aria-label': 'Editorial items' },
	});
	for (const item of report.items) {
		const card = list.createDiv({
			cls: 'bec-item-card',
			attr: { role: 'listitem' },
		});
		const top = card.createDiv({ cls: 'bec-card-top' });
		top.createSpan({ text: item.title, cls: 'bec-item-title' });
		const badgeCls = item.overdue
			? 'bec-badge bec-badge-overdue'
			: `bec-badge bec-badge-${item.status}`;
		top.createSpan({ text: item.badge, cls: badgeCls });

		const metaParts = [
			item.channel,
			item.publishDate || 'Unscheduled',
			`${item.wordCount}/${item.wordTarget} words (${item.wordProgressPct}%)`,
		];
		card.createDiv({ text: metaParts.join(' · '), cls: 'bec-card-meta' });
	}

	const channelSection = root.createDiv({ cls: 'bec-channel-section' });
	channelSection.createEl('h4', { text: 'Channel rollups' });
	for (const ch of report.channelRollups) {
		const row = channelSection.createDiv({ cls: 'bec-channel-row' });
		row.createSpan({ text: ch.channel });
		row.createSpan({
			text: `${ch.total} items · ${ch.scheduled} scheduled · ${ch.overdue} overdue · ${ch.avgWordProgressPct}% target`,
		});
	}
}

export class BasesEditorialCalendarModal extends Modal {
	private plugin: BasesEditorialCalendarPlugin;
	private showCsvPreview = false;
	private statusMessage = '';
	private keydownHandler: ((event: KeyboardEvent) => void) | null = null;

	constructor(app: App, plugin: BasesEditorialCalendarPlugin) {
		super(app);
		this.plugin = plugin;
	}

	onOpen(): void {
		this.plugin.openModals.add(this);
		this.keydownHandler = (event: KeyboardEvent) => {
			if (event.metaKey || event.ctrlKey || event.altKey) { return; }
			const target = event.target as HTMLElement | null;
			if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) {
				return;
			}
			const key = event.key.toLowerCase();
			if (key === 'r') {
				event.preventDefault();
				this.statusMessage = 'Refreshed editorial calendar.';
				void this.renderAsync();
			} else if (key === 'p') {
				event.preventDefault();
				this.toggleCsvPreview();
			} else if (key === 'c') {
				event.preventDefault();
				this.statusMessage = 'Copying editorial summary.';
				void this.plugin.copyCurrentCalendarMarkdown();
			}
		};
		this.contentEl.addEventListener('keydown', this.keydownHandler);
		void this.renderAsync();
	}

	onClose(): void {
		if (this.keydownHandler) {
			this.contentEl.removeEventListener('keydown', this.keydownHandler);
			this.keydownHandler = null;
		}
		this.plugin.openModals.delete(this);
		this.contentEl.empty();
	}

	private toggleCsvPreview(): void {
		this.showCsvPreview = !this.showCsvPreview;
		if (this.showCsvPreview && !isPro()) { proNotice(CSV_EXPORT_PRO_LEAD); }
		this.statusMessage = this.showCsvPreview ? 'Schedule CSV preview shown.' : 'Schedule CSV preview hidden.';
		void this.renderAsync();
	}

	private async renderAsync(): Promise<void> {
		const { contentEl } = this;
		contentEl.empty();

		const toolbar = contentEl.createDiv({
			cls: 'bec-toolbar',
			attr: { role: 'toolbar', 'aria-label': 'Editorial calendar actions' },
		});
		const copyBtn = toolbar.createEl('button', {
			text: 'Copy summary',
			attr: { type: 'button', 'aria-label': 'Copy editorial calendar summary to clipboard (shortcut C)' },
		});
		copyBtn.addEventListener('click', () => {
			this.statusMessage = 'Copied editorial summary.';
			void this.plugin.copyCurrentCalendarMarkdown();
		});

		const csvBtn = toolbar.createEl('button', {
			text: 'Preview schedule CSV',
			attr: {
				type: 'button',
				'aria-pressed': String(this.showCsvPreview),
				'aria-label': 'Toggle schedule CSV preview (shortcut P)',
			},
		});
		csvBtn.addEventListener('click', () => {
			this.toggleCsvPreview();
		});

		const exportBtn = toolbar.createEl('button', {
			text: 'Export CSV and ICS',
			attr: { type: 'button', 'aria-label': 'Export schedule CSV and ICS files to vault' },
		});
		exportBtn.addEventListener('click', () => {
			void this.plugin.exportScheduleToVault();
		});

		const statusEl = contentEl.createDiv({
			cls: 'bec-live-status',
			text: this.statusMessage,
			attr: { role: 'status', 'aria-live': 'polite' },
		});
		if (!this.statusMessage) {
			statusEl.setAttr('aria-hidden', 'true');
		}

		const host = contentEl.createDiv();
		const report = await this.plugin.evaluateCurrentVault();
		if (report.truncated && !isPro()) { proNotice(CHANNEL_SCALE_PRO_LEAD); }
		renderEditorialCalendar(host, report);

		if (this.showCsvPreview && isPro() && report.scheduleCsv) {
			contentEl.createEl('pre', {
				text: report.scheduleCsv,
				attr: { 'aria-label': 'Schedule CSV preview' },
			});
		}
	}
}
