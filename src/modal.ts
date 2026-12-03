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
	const root = container.createDiv({ cls: 'bec-root' });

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
		});
	}

	const kpiGrid = root.createDiv({ cls: 'bec-kpi-grid' });
	const kpis: Array<[string, string]> = [
		['Items', String(report.itemCount)],
		['Channels', String(report.channelCount)],
		['Scheduled', String(report.scheduledCount)],
		['Avg word target', `${report.avgWordProgressPct}%`],
	];
	for (const [label, value] of kpis) {
		const card = kpiGrid.createDiv({ cls: 'bec-kpi-card' });
		card.createDiv({ text: label, cls: 'bec-kpi-label' });
		card.createDiv({ text: value, cls: 'bec-kpi-value' });
	}

	if (report.items.length === 0) {
		root.createDiv({
			cls: 'bec-empty',
			text: 'No editorial notes matched the active scope. Add channel or publish_date properties to your notes.',
		});
		return;
	}

	const laneRow = root.createDiv({ cls: 'bec-lane-strip' });
	for (const lane of report.statusLanes) {
		const chip = laneRow.createDiv({ cls: 'bec-lane-chip' });
		chip.createSpan({ text: lane.label, cls: 'bec-lane-name' });
		chip.createSpan({ text: String(lane.count), cls: 'bec-lane-count' });
	}

	const list = root.createDiv({ cls: 'bec-item-list' });
	for (const item of report.items) {
		const card = list.createDiv({ cls: 'bec-item-card' });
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

	constructor(app: App, plugin: BasesEditorialCalendarPlugin) {
		super(app);
		this.plugin = plugin;
	}

	onOpen(): void {
		this.plugin.openModals.add(this);
		void this.renderAsync();
	}

	onClose(): void {
		this.plugin.openModals.delete(this);
		this.contentEl.empty();
	}

	private async renderAsync(): Promise<void> {
		const { contentEl } = this;
		contentEl.empty();

		const toolbar = contentEl.createDiv({ cls: 'bec-toolbar' });
		const copyBtn = toolbar.createEl('button', { text: 'Copy summary' });
		copyBtn.addEventListener('click', () => {
			void this.plugin.copyCurrentCalendarMarkdown();
		});

		const csvBtn = toolbar.createEl('button', { text: 'Preview schedule CSV' });
		csvBtn.addEventListener('click', () => {
			this.showCsvPreview = !this.showCsvPreview;
			if (this.showCsvPreview && !isPro()) { proNotice(CSV_EXPORT_PRO_LEAD); }
			void this.renderAsync();
		});

		const exportBtn = toolbar.createEl('button', { text: 'Export CSV and ICS' });
		exportBtn.addEventListener('click', () => {
			void this.plugin.exportScheduleToVault();
		});

		const host = contentEl.createDiv();
		const report = await this.plugin.evaluateCurrentVault();
		if (report.truncated && !isPro()) { proNotice(CHANNEL_SCALE_PRO_LEAD); }
		renderEditorialCalendar(host, report);

		if (this.showCsvPreview && isPro() && report.scheduleCsv) {
			contentEl.createEl('pre', { text: report.scheduleCsv });
		}
	}
}
