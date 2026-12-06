// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest';
import { App, type PluginManifest } from 'obsidian';
import BasesEditorialCalendarPlugin from '../src/main';
import { buildEditorialCalendarReport } from '../src/engine';
import { renderEditorialCalendar } from '../src/modal';
import { normalizeSettings } from '../src/settings';
import { MONTHLY_SPONSOR_URL, ONE_TIME_SPONSOR_URL, PRO_UI, SPONSORS } from '../src/pro';
import { PRO_MONTHLY_CHECKOUT_URL, PRO_SPONSOR_CHECKOUT_URL, PRO_VALUE_HEADLINE } from '../src/license/pro-value-card';
import { TIER2_CUTOFF_MS } from '../src/license/github';
import { whatProFeatures } from '../src/what-pro';

const MANIFEST: PluginManifest = {
	id: 'bases-editorial-calendar',
	name: 'Bases Editorial Calendar',
	version: '1.0.0',
	minAppVersion: '1.13.4',
	description: 'Bases Editorial Calendar',
	author: 'Michael Lip',
	isDesktopOnly: false,
};

describe('BasesEditorialCalendarPlugin', () => {
	it('aligns Pro thresholds and native tier URLs from Day 1', () => {
		expect(SPONSORS.minMonthlyUsd).toBe(9);
		expect(SPONSORS.oneTimeUsd).toBe(29);
		expect(PRO_UI.priceText).toContain('$29');
		expect(PRO_UI.priceText).toContain('$9/mo');
		expect(ONE_TIME_SPONSOR_URL).toContain('tier_id=690565&frequency=one-time');
		expect(MONTHLY_SPONSOR_URL).toContain('tier_id=690564&frequency=recurring');
		expect(PRO_SPONSOR_CHECKOUT_URL).toContain('tier_id=690565&frequency=one-time');
		expect(PRO_MONTHLY_CHECKOUT_URL).toContain('tier_id=690564&frequency=recurring');
		expect(PRO_VALUE_HEADLINE).toContain('278+');
		expect(Number.isFinite(TIER2_CUTOFF_MS)).toBe(true);
	});

	it('normalizes editorial settings safely', () => {
		const s = normalizeSettings({
			scopeFolder: ' Content ',
			scopeTag: '#editorial',
			defaultChannel: ' Blog ',
			defaultWordTarget: 50,
			exportFolder: '',
		});
		expect(s.scopeFolder).toBe('Content');
		expect(s.scopeTag).toBe('editorial');
		expect(s.defaultChannel).toBe('Blog');
		expect(s.defaultWordTarget).toBe(1000);
		expect(s.exportFolder).toBe('Editorial-Exports');
	});

	it('loads and unloads commands and code block processor cleanly', async () => {
		const app = new App();
		const plugin = new BasesEditorialCalendarPlugin(app, MANIFEST);
		const cmdSpy = vi.spyOn(plugin, 'addCommand');
		const cbSpy = vi.spyOn(plugin, 'registerMarkdownCodeBlockProcessor');
		await plugin.onload();
		expect(cmdSpy).toHaveBeenCalled();
		expect(cbSpy).toHaveBeenCalledWith('bases-editorial-calendar', expect.any(Function));
		plugin.onunload();
		expect(plugin.pro).toBeNull();
	});

	it('renders KPI cards, lane chips, badges, and channel rows into the DOM', () => {
		const report = buildEditorialCalendarReport({
			notes: [
				{
					path: 'Content/Post.md',
					title: 'Product Launch',
					properties: {
						type: 'article',
						channel: 'Blog',
						status: 'scheduled',
						publish_date: '2026-12-10',
						word_count: 1100,
						word_target: 1000,
					},
				},
			],
			referenceDate: '2026-12-03',
		});
		const host = document.createElement('div');
		renderEditorialCalendar(host, report);
		expect(host.querySelectorAll('.bec-kpi-card').length).toBe(4);
		expect(host.querySelectorAll('.bec-lane-chip').length).toBe(5);
		expect(host.querySelectorAll('.bec-badge').length).toBe(1);
		expect(host.querySelectorAll('.bec-channel-row').length).toBe(1);
	});

	it('renders empty state cleanly with ARIA live status when no editorial notes match', () => {
		const report = buildEditorialCalendarReport({ notes: [], referenceDate: '2026-12-03' });
		const host = document.createElement('div');
		renderEditorialCalendar(host, report);
		const empty = host.querySelector('.bec-empty');
		expect(empty).not.toBeNull();
		expect(empty?.getAttribute('role')).toBe('status');
		expect(empty?.getAttribute('aria-live')).toBe('polite');
		expect(host.querySelector('.bec-root')?.getAttribute('role')).toBe('region');
	});

	it('skips unreadable files defensively in collectEditorialNotes', async () => {
		const app = new App();
		const plugin = new BasesEditorialCalendarPlugin(app, MANIFEST);
		const goodFile = { path: 'Content/Good.md', basename: 'Good' };
		const badFile = { path: 'Content/Bad.md', basename: 'Bad' };
		vi.spyOn(app.vault, 'getMarkdownFiles').mockReturnValue([badFile as never, goodFile as never]);
		vi.spyOn(app.metadataCache, 'getFileCache').mockReturnValue(null);
		vi.spyOn(app.vault, 'cachedRead').mockImplementation(async (f) => {
			if ((f as { path: string }).path === 'Content/Bad.md') {
				throw new Error('EACCES');
			}
			return 'Editorial body text';
		});
		const notes = await plugin.collectEditorialNotes();
		expect(notes).toHaveLength(1);
		expect(notes[0]?.title).toBe('Good');
	});

	it('renders What Pro adds demo panels without throwing', () => {
		const features = whatProFeatures();
		expect(features.length).toBe(3);
		for (const f of features) {
			const el = document.createElement('div');
			f.demo(el);
			expect(el.textContent?.length).toBeGreaterThan(10);
		}
	});
});
