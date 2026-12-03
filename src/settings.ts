import { PluginSettingTab, type App, type Setting, type SettingDefinitionItem } from 'obsidian';
import { helloSettingItems } from './hello/settings';
import {
	proNoticeKind,
	renderProValueCard,
	sponsorsSettingItemsWithWhatPro,
} from './license/github-obsidian';
import { DEFAULT_WORD_TARGET } from './engine';
import type BasesEditorialCalendarPlugin from './main';
import { PLUGIN_ID, PRO_UI } from './pro';

export interface BasesEditorialCalendarSettings {
	scopeFolder: string;
	scopeTag: string;
	defaultChannel: string;
	defaultWordTarget: number;
	exportFolder: string;
}

export const DEFAULT_SETTINGS: BasesEditorialCalendarSettings = {
	scopeFolder: '',
	scopeTag: '',
	defaultChannel: '',
	defaultWordTarget: DEFAULT_WORD_TARGET,
	exportFolder: 'Editorial-Exports',
};

export function normalizeSettings(
	raw: Partial<BasesEditorialCalendarSettings> | null | undefined,
): BasesEditorialCalendarSettings {
	const parsedTarget = Number(raw?.defaultWordTarget);
	return {
		scopeFolder: typeof raw?.scopeFolder === 'string' ? raw.scopeFolder.trim() : '',
		scopeTag: typeof raw?.scopeTag === 'string' ? raw.scopeTag.trim().replace(/^#/, '') : '',
		defaultChannel: typeof raw?.defaultChannel === 'string' ? raw.defaultChannel.trim() : '',
		defaultWordTarget:
			Number.isFinite(parsedTarget) && parsedTarget >= 100
				? Math.round(parsedTarget)
				: DEFAULT_SETTINGS.defaultWordTarget,
		exportFolder:
			typeof raw?.exportFolder === 'string' && raw.exportFolder.trim()
				? raw.exportFolder.trim()
				: DEFAULT_SETTINGS.exportFolder,
	};
}

export class BasesEditorialCalendarSettingTab extends PluginSettingTab {
	private plugin: BasesEditorialCalendarPlugin;

	constructor(app: App, plugin: BasesEditorialCalendarPlugin) {
		super(app, plugin);
		this.plugin = plugin;
	}

	getSettingDefinitions(): SettingDefinitionItem[] {
		return [
			...(this.plugin.hello ? helloSettingItems(this.plugin.hello) : []),
			{
				name: 'Editorial calendar defaults',
				items: [
					{
						name: 'Scope folder',
						desc: 'Optional folder path to scan when no .base snippet is supplied.',
						control: { type: 'text', key: 'scopeFolder', placeholder: 'Content' },
					},
					{
						name: 'Scope tag',
						desc: 'Optional tag filter without the leading hash.',
						control: { type: 'text', key: 'scopeTag', placeholder: 'editorial' },
					},
					{
						name: 'Default channel',
						desc: 'Optional publishing channel to filter by default.',
						control: { type: 'text', key: 'defaultChannel', placeholder: 'Blog' },
					},
					{
						name: 'Default word target',
						desc: 'Target word count used when a note omits word_target.',
						control: { type: 'text', key: 'defaultWordTarget', placeholder: '1000' },
					},
					{
						name: 'Export folder',
						desc: 'Vault folder where Pro writes schedule CSV and ICS files.',
						control: { type: 'text', key: 'exportFolder', placeholder: 'Editorial-Exports' },
					},
				],
			},
			{
				name: 'Pro catalog value',
				visible: () => !this.plugin.pro || proNoticeKind(this.plugin.pro) === 'pitch',
				render: (setting: Setting) => {
					setting.settingEl.empty();
					renderProValueCard(setting.settingEl, {
						pluginId: PLUGIN_ID,
						surface: 'settings',
						detail: PRO_UI.proSummary,
					});
				},
			},
			...(this.plugin.pro
				? sponsorsSettingItemsWithWhatPro(this.plugin.pro, PRO_UI, () => this.plugin.openWhatPro())
				: []),
		];
	}

	getControlValue(key: string): unknown {
		return (this.plugin.settings as unknown as Record<string, unknown>)[key];
	}

	async setControlValue(key: string, value: unknown): Promise<void> {
		const next: Record<string, unknown> = { ...this.plugin.settings, [key]: value };
		this.plugin.settings = normalizeSettings(next);
		await this.plugin.saveSettings();
	}
}
