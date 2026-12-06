import { Modal, Notice, Plugin, normalizePath } from 'obsidian';
import type { SponsorsManager } from './license/index';
import { WHAT_PRO_TITLE, createGitHubSponsors } from './license/github-obsidian';
import { setupHello, type HelloController } from './hello/index';
import {
	buildEditorialCalendarReport,
	type EditorialCalendarReport,
	type EditorialSourceNote,
} from './engine';
import { BasesEditorialCalendarModal, renderEditorialCalendar } from './modal';
import {
	bindPro,
	bindWhatPro,
	ICS_EXPORT_PRO_LEAD,
	isPro,
	openUpgradePage,
	proNotice,
	resetPro,
	SPONSORS,
	UPGRADE_COMMAND_ID,
	UPGRADE_COMMAND_NAME,
} from './pro';
import {
	BasesEditorialCalendarSettingTab,
	DEFAULT_SETTINGS,
	normalizeSettings,
	type BasesEditorialCalendarSettings,
} from './settings';
import { openWhatPro } from './what-pro';
import whatsNew from './whats-new.json';

const PRO_TICK_MS = 60 * 60 * 1000;

export default class BasesEditorialCalendarPlugin extends Plugin {
	settings: BasesEditorialCalendarSettings = { ...DEFAULT_SETTINGS };
	pro: SponsorsManager | null = null;
	hello: HelloController | null = null;
	private settingTab: BasesEditorialCalendarSettingTab | null = null;
	readonly openModals = new Set<Modal>();

	async onload(): Promise<void> {
		this.hello = setupHello(this, whatsNew);
		await this.loadSettings();

		const pro = createGitHubSponsors(this.app, this.manifest.id, SPONSORS, this);
		pro.init();
		this.pro = pro;
		bindPro(pro);
		bindWhatPro(() => this.openWhatPro());
		this.register(
			pro.onChange(() => {
				this.settingTab?.update();
			}),
		);

		this.settingTab = new BasesEditorialCalendarSettingTab(this.app, this);
		this.addSettingTab(this.settingTab);

		this.addRibbonIcon('calendar-days', 'Open editorial calendar', () => {
			this.openCalendarModal();
		});

		this.addCommand({
			id: 'open-editorial-calendar',
			name: 'Open editorial calendar',
			callback: () => {
				this.openCalendarModal();
			},
		});

		this.addCommand({
			id: 'copy-editorial-summary',
			name: 'Copy editorial calendar Markdown summary',
			callback: () => {
				void this.copyCurrentCalendarMarkdown();
			},
		});

		this.addCommand({
			id: 'export-editorial-schedule',
			name: 'Export editorial schedule CSV and ICS to vault',
			callback: () => {
				void this.exportScheduleToVault();
			},
		});

		this.addCommand({
			id: UPGRADE_COMMAND_ID,
			name: UPGRADE_COMMAND_NAME,
			callback: () => {
				openUpgradePage('command');
			},
		});

		this.addCommand({
			id: 'what-pro-adds',
			name: WHAT_PRO_TITLE,
			callback: () => {
				this.openWhatPro();
			},
		});

		this.registerMarkdownCodeBlockProcessor('bases-editorial-calendar', async (source, el) => {
			const report = await this.evaluateCurrentVault(source.trim() || undefined);
			renderEditorialCalendar(el, report);
		});

		this.registerInterval(
			window.setInterval(() => {
				void this.pro?.refresh();
			}, PRO_TICK_MS),
		);
	}

	onunload(): void {
		for (const modal of [...this.openModals]) {
			modal.close();
		}
		this.openModals.clear();
		resetPro();
		this.pro = null;
		this.hello = null;
		this.settingTab = null;
	}

	openWhatPro(): void {
		const modal = openWhatPro(this.app, this.pro, this.manifest.id, this.manifest.name);
		this.openModals.add(modal);
	}

	openCalendarModal(): void {
		const modal = new BasesEditorialCalendarModal(this.app, this);
		modal.open();
	}

	async collectEditorialNotes(): Promise<EditorialSourceNote[]> {
		const files = this.app.vault.getMarkdownFiles() ?? [];
		const notes: EditorialSourceNote[] = [];
		for (const file of files) {
			if (!file) { continue; }
			const cache = this.app.metadataCache.getFileCache(file);
			const fm = (cache?.frontmatter ?? {}) as Record<string, unknown>;
			const fmTags = Array.isArray(fm.tags)
				? fm.tags.map((t) => String(t).replace(/^#/, ''))
				: typeof fm.tags === 'string'
					? [fm.tags.replace(/^#/, '')]
					: [];
			const inlineTags = (cache?.tags ?? []).map((t) => t.tag.replace(/^#/, ''));
			let body = '';
			try {
				body = (await this.app.vault.cachedRead(file)) ?? '';
			} catch {
				continue;
			}
			const folder = file.path.includes('/')
				? file.path.slice(0, file.path.lastIndexOf('/'))
				: '';

			notes.push({
				path: file.path,
				title: file.basename,
				folder,
				tags: [...new Set([...fmTags, ...inlineTags])],
				properties: fm,
				body,
			});
		}
		return notes;
	}

	async evaluateCurrentVault(baseYaml?: string): Promise<EditorialCalendarReport> {
		const notes = await this.collectEditorialNotes();
		return buildEditorialCalendarReport({
			notes,
			baseYaml,
			scopeFolder: this.settings.scopeFolder,
			scopeTag: this.settings.scopeTag,
			channelFilter: this.settings.defaultChannel,
			defaultWordTarget: this.settings.defaultWordTarget,
			referenceDate: new Date().toISOString().slice(0, 10),
			isPro: isPro(),
		});
	}

	async copyCurrentCalendarMarkdown(): Promise<void> {
		const report = await this.evaluateCurrentVault();
		try {
			if (!navigator.clipboard?.writeText) {
				new Notice('Clipboard access is unavailable in this environment.');
				return;
			}
			await navigator.clipboard.writeText(report.summaryMarkdown);
			new Notice(`Copied editorial calendar summary for ${report.itemCount} items.`);
		} catch {
			new Notice('Could not copy editorial calendar summary to clipboard.');
		}
	}

	async exportScheduleToVault(): Promise<void> {
		if (!isPro()) { proNotice(ICS_EXPORT_PRO_LEAD); return; }
		const report = await this.evaluateCurrentVault();
		const folder = normalizePath(this.settings.exportFolder || DEFAULT_SETTINGS.exportFolder);
		const adapter = this.app.vault.adapter;
		if (!(await adapter.exists(folder))) {
			await this.app.vault.createFolder(folder);
		}
		const stamp = new Date().toISOString().slice(0, 10);
		await adapter.write(normalizePath(`${folder}/editorial-schedule-${stamp}.csv`), report.scheduleCsv);
		await adapter.write(normalizePath(`${folder}/editorial-schedule-${stamp}.ics`), report.calendarIcs);
		new Notice(`Exported editorial schedule CSV and ICS files to ${folder}.`);
	}

	async loadSettings(): Promise<void> {
		const loaded = (await this.loadData()) as Partial<BasesEditorialCalendarSettings> | null;
		this.settings = normalizeSettings(loaded);
	}

	async saveSettings(): Promise<void> {
		await this.saveData(this.settings);
	}
}

export const NOTEMODS_TIER2_META = { cutoff: '2026-12-04T00:00:00Z', oneTimeTier: 690565, monthlyTier: 690564, oneTimeUsd: 29, monthlyUsd: 9 };
