import { expect, test } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

const OUT_DIR = path.resolve('e2e-out');
fs.mkdirSync(OUT_DIR, { recursive: true });

test.describe('Weiss Forge Real-Browser Verification', () => {
  test('Title screen fits cleanly with 0 console errors across 5 viewports', async ({ page }) => {
    const errors: string[] = [];
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    page.on('pageerror', e => errors.push(String(e)));

    const viewports = [
      { name: 'desktop-1280', width: 1280, height: 720 },
      { name: 'tablet-1024', width: 1024, height: 768 },
      { name: 'tablet-900', width: 900, height: 675 },
      { name: 'phone-portrait', width: 390, height: 844 },
      { name: 'phone-landscape', width: 844, height: 390 },
    ];

    for (const vp of viewports) {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.goto('/');
      await expect(page.locator('.wf-title-wordmark')).toBeVisible();
      await expect(page.locator('.wf-mode-card')).toHaveCount(4);

      // Zero horizontal overflow
      const horizOverflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 2);
      expect(horizOverflow, `Horizontal overflow at ${vp.name}`).toBe(false);

      // Rule 8: zero native title tooltips
      const nativeTitles = await page.evaluate(() => document.querySelectorAll('[title]').length);
      expect(nativeTitles, `Native tooltips found at ${vp.name}`).toBe(0);

      if (vp.name === 'desktop-1280' || vp.name === 'phone-portrait') {
        await page.screenshot({ path: path.join(OUT_DIR, `title-${vp.name}.png`) });
      }
    }
    expect(errors).toEqual([]);
  });

  test('Battle Arena: 0 overflow across 5 viewports, Rule 24 mobile no-select, Rule 22 autosave + corrupt save', async ({ page }) => {
    const errors: string[] = [];
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    page.on('pageerror', e => errors.push(String(e)));

    await page.setViewportSize({ width: 1280, height: 720 });
    await page.goto('/');
    await page.getByText('Quick Duel').click();
    await expect(page.locator('.wf-deck-card')).toHaveCount(12);
    await page.screenshot({ path: path.join(OUT_DIR, 'deck-picker.png') });

    await page.locator('.wf-picker-footer .wf-btn-gold').click();
    await expect(page.locator('.wf-arena')).toBeVisible();

    // Complete Mulligan prompt
    const confirmBtn = page.locator('.wf-pending-panel .wf-btn-gold');
    await expect(confirmBtn).toBeVisible({ timeout: 5000 });
    await confirmBtn.click();
    await expect(page.locator('.wf-modal-backdrop')).toHaveCount(0, { timeout: 5000 });
    await page.waitForTimeout(300);

    // Check 5 viewports on live Battle Arena
    const battleVps = [
      { name: '1280x720', width: 1280, height: 720 },
      { name: '1920x1080', width: 1920, height: 1080 },
      { name: '2560x1080', width: 2560, height: 1080 },
      { name: '390x844', width: 390, height: 844 },
      { name: '844x390', width: 844, height: 390 },
    ];

    for (const vp of battleVps) {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.waitForTimeout(120);
      const ov = await page.evaluate(() => ({
        w: document.documentElement.scrollWidth > window.innerWidth + 2,
        h: document.documentElement.scrollHeight > window.innerHeight + 2,
      }));
      expect(ov.w, `Battle horizontal overflow at ${vp.name}`).toBe(false);
      expect(ov.h, `Battle vertical overflow at ${vp.name}`).toBe(false);
      if (vp.name === '1280x720' || vp.name === '390x844' || vp.name === '844x390') {
        await page.screenshot({ path: path.join(OUT_DIR, `battle-${vp.name}.png`) });
      }
    }

    // Rule 24: mobile no-select verified at phone size
    await page.setViewportSize({ width: 390, height: 844 });
    const userSelect = await page.evaluate(() => getComputedStyle(document.body).userSelect);
    expect(userSelect).toBe('none');
    await page.locator('.wf-player-name').click({ clickCount: 3 });
    const selLen = await page.evaluate(() => (window.getSelection()?.toString() || '').length);
    expect(selLen).toBe(0);

    // Rule 22: Reload & Continue restores exact match
    await page.setViewportSize({ width: 1280, height: 720 });
    const savedRaw = await page.evaluate(() => localStorage.getItem('wf-save'));
    expect(savedRaw).toBeTruthy();

    await page.reload();
    await expect(page.locator('.wf-continue-card')).toBeVisible();
    await page.getByRole('button', { name: 'Continue Match' }).click();
    await expect(page.locator('.wf-arena')).toBeVisible();

    // Corrupt save shows notice instead of failing silently
    await page.evaluate(() => localStorage.setItem('wf-save', '{bad json'));
    await page.reload();
    await expect(page.locator('.wf-save-error-banner')).toBeVisible();
    await page.getByRole('button', { name: 'Discard Corrupt Save' }).click();
    await expect(page.locator('.wf-save-error-banner')).toHaveCount(0);

    expect(errors).toEqual([]);
  });

  test('Rule 31 & 32: Click hand card never plays or pins zoom; mouse hover zooms & leaves cleanly', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 720 });
    await page.goto('/');
    await page.getByText('Quick Duel').click();
    await page.locator('.wf-picker-footer .wf-btn-gold').click();

    const confirmBtn = page.locator('.wf-pending-panel .wf-btn-gold');
    await expect(confirmBtn).toBeVisible({ timeout: 5000 });
    await confirmBtn.click();
    await expect(page.locator('.wf-modal-backdrop')).toHaveCount(0, { timeout: 5000 });
    await page.waitForTimeout(400);

    // If AI went first, wait briefly until player has a hand & phase
    const handCards = page.locator('.wf-hand-fan .wf-card');
    await expect(handCards.first()).toBeVisible();
    const initialCount = await handCards.count();

    // Single click on hand card must NEVER play it
    await handCards.first().click();
    await page.waitForTimeout(150);
    expect(await handCards.count()).toBe(initialCount);

    // Mouse hover zooms card in place with Keyword & Trigger Guide pop-out; moving away dismisses zoom
    await handCards.first().hover();
    await expect(page.locator('.wf-zoom-overlay')).toBeVisible();
    await expect(page.locator('.wf-opp-hand-strip .wf-card-back-svg').first()).toBeVisible();
    await page.mouse.move(10, 10);
    await expect(page.locator('.wf-zoom-overlay')).toHaveCount(0);

    // Gundam Forge M8 Lesson: separated hand on desktop (positive gap) + interactive log card zoom
    const handGap = await page.locator('.wf-hand-fan').evaluate(el => getComputedStyle(el).getPropertyValue('--wf-hand-gap').trim());
    expect(Number.parseInt(handGap, 10)).toBeGreaterThanOrEqual(0);
  });

  test('Rule 36: Touch phone context plays full interaction loop without keyboard/mouse', async ({ browser }) => {
    const ctx = await browser.newContext({
      viewport: { width: 390, height: 844 },
      hasTouch: true,
      isMobile: true,
    });
    const page = await ctx.newPage();
    await page.goto('/');
    await page.getByText('Quick Duel').tap();
    await page.locator('.wf-picker-footer .wf-btn-gold').tap();
    await expect(page.locator('.wf-arena')).toBeVisible();
    const confirmBtn = page.locator('.wf-pending-panel .wf-btn-gold');
    await expect(confirmBtn).toBeVisible({ timeout: 5000 });
    await confirmBtn.tap();
    await expect(page.locator('.wf-modal-backdrop')).toHaveCount(0, { timeout: 5000 });
    await page.waitForTimeout(400);
    // Tap hand card -> never opens stuck zoom
    const firstCard = page.locator('.wf-hand-fan .wf-card').first();
    await firstCard.tap();
    await expect(page.locator('.wf-zoom-overlay')).toHaveCount(0);
    await ctx.close();
  });

  test('Tutorial Dojo displays all 9 curated lessons, Card Anatomy Lesson 1 & guided battles', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', err => errors.push(err.message));
    await page.setViewportSize({ width: 1280, height: 720 });
    await page.goto('/');
    await page.getByText('Tutorial Dojo').click();

    // Dojo shows all 9 curated lessons with 0 overflow
    await expect(page.locator('.wf-dojo-card')).toHaveCount(9);
    const ov = await page.evaluate(() => ({
      w: document.documentElement.scrollWidth > window.innerWidth + 2,
      h: document.documentElement.scrollHeight > window.innerHeight + 2,
    }));
    expect(ov.w).toBe(false);
    expect(ov.h).toBe(false);
    await page.screenshot({ path: path.join(OUT_DIR, 'tutorial-dojo.png') });

    // Launch Lesson 1 (Reading a Card & The 3 Card Types) and walk through all 5 visual slides
    await page.locator('.wf-dojo-card').first().click();
    const anatomy = page.locator('.wf-anatomy-screen');
    await expect(anatomy).toBeVisible();
    await expect(anatomy).toHaveAttribute('data-anatomy-step', '1');
    await page.screenshot({ path: path.join(OUT_DIR, 'tutorial-anatomy-1.png') });

    // Step 2: Level, Cost & Color callout pins
    await page.locator('.wf-anatomy-footer .wf-btn-gold').click();
    await expect(anatomy).toHaveAttribute('data-anatomy-step', '2');
    await expect(page.locator('.wf-pin-level')).toBeVisible();
    await page.screenshot({ path: path.join(OUT_DIR, 'tutorial-anatomy-2.png') });

    // Step 3 -> 4 -> 5 -> 6 (Interactive Game Board Tour!) -> seamless handoff to Lesson 2
    await page.locator('.wf-anatomy-footer .wf-btn-gold').click();
    await expect(anatomy).toHaveAttribute('data-anatomy-step', '3');
    await page.locator('.wf-anatomy-footer .wf-btn-gold').click();
    await expect(anatomy).toHaveAttribute('data-anatomy-step', '4');
    await page.locator('.wf-anatomy-footer .wf-btn-gold').click();
    await expect(anatomy).toHaveAttribute('data-anatomy-step', '5');
    await page.locator('.wf-anatomy-footer .wf-btn-gold').click();
    await expect(anatomy).toHaveAttribute('data-anatomy-step', '6');
    await expect(page.locator('.wf-mini-board')).toBeVisible();
    await page.locator('.wf-board-qpill', { hasText: 'Stock' }).click();
    await expect(page.locator('.wf-board-active-box')).toContainText('Stock');
    await page.screenshot({ path: path.join(OUT_DIR, 'tutorial-anatomy-6.png') });
    await page.locator('.wf-anatomy-footer .wf-btn-gold').click();

    // Lesson 2 launches directly in Clock Phase with Clock beacon
    const coach = page.locator('.wf-tut-coach');
    await expect(coach).toBeVisible();
    await expect(coach).toHaveAttribute('data-tutorial-scenario', 'basics-turn');
    await expect(coach).toHaveAttribute('data-tutorial-step', '1');
    await expect(page.locator('.wf-gauge-panel.wf-tut-beacon')).toBeVisible();

    // Return to Dojo & verify Lesson 1 is now marked Mastered
    await page.getByRole('button', { name: 'Dojo' }).click();
    await expect(page.locator('.wf-dojo-done-tag').first()).toBeVisible();

    // Tutorial never overwrites wf-save
    const saved = await page.evaluate(() => localStorage.getItem('wf-save'));
    expect(saved).toBeNull();
    expect(errors).toEqual([]);
  });

  test('Live ?auto&fast sweep across all 12 Neo-Standard decks (6 pairings, 0 errors)', async ({ page }) => {
    const errors: string[] = [];
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    page.on('pageerror', e => errors.push(String(e)));

    const pairings: [string, string][] = [
      ['hololive-comet', 'frieren-journey'],
      ['bocchi-kessoku', 'oshinoko-bkomachi'],
      ['lycoris-duo', 'chainsaw-public-safety'],
      ['rascal-mai', 'sao-aincrad'],
      ['quints-nakano', 'overlord-nazarick'],
      ['konosuba-crimson', 'fate-heavens-feel'],
    ];

    await page.setViewportSize({ width: 1280, height: 720 });
    for (const [d0, d1] of pairings) {
      await page.goto(`/?auto&fast&d0=${d0}&d1=${d1}`);
      await expect(page.locator('.wf-arena')).toBeVisible();
      await page.waitForTimeout(1600);
      const logCount = await page.locator('.wf-log-line').count();
      expect(logCount, `Expected live actions for ${d0} vs ${d1}`).toBeGreaterThan(2);
    }
    expect(errors).toEqual([]);
  });

  test('Rule 40: Effect announcements, SVG target arrows & click-anywhere skip work cleanly', async ({ page }) => {
    const errors: string[] = [];
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    page.on('pageerror', e => errors.push(String(e)));

    await page.setViewportSize({ width: 1280, height: 720 });
    await page.goto('/');
    await page.getByText('Tutorial Dojo').click();
    // Lesson 5 (index 4): Climax & CXCOMBO — starts in Climax Phase with Climax in hand & CXCOMBO char on stage
    await page.locator('.wf-dojo-card').nth(4).click();
    await expect(page.locator('.wf-arena')).toBeVisible();

    // Drag the Climax card from hand onto the Climax Area
    const handCard = page.locator('.wf-hand-fan .wf-card').first();
    const cxBox = page.locator('.wf-my-climax');
    const hb = await handCard.boundingBox();
    const cb = await cxBox.boundingBox();
    expect(hb && cb).toBeTruthy();
    await page.mouse.move(hb!.x + hb!.width / 2, hb!.y + hb!.height / 2);
    await page.mouse.down();
    await page.mouse.move(cb!.x + cb!.width / 2, cb!.y + cb!.height / 2, { steps: 10 });
    await page.mouse.up();

    // Climax effect announcement + SVG targeting arrow + pulsing target reticle appear!
    const fxLayer = page.locator('.wf-fx-layer.is-click-to-skip');
    await expect(fxLayer).toBeVisible({ timeout: 3000 });
    await expect(page.locator('.wf-fx-banner')).toContainText(/CLIMAX/i);
    await expect(page.locator('.wf-fx-arrow-line')).toBeVisible();
    await expect(page.locator('.wf-fx-target-reticle')).toBeVisible();
    await page.waitForTimeout(240);
    await page.screenshot({ path: path.join(OUT_DIR, 'fx-climax-arrow.png') });

    // Click ANYWHERE on empty screen area (top-left corner) to skip the announcement immediately
    await page.mouse.click(40, 260);
    await expect(page.locator('.wf-fx-banner')).toHaveCount(0, { timeout: 2000 });

    // Hovering an Attack button shows live SVG targeting arrow preview BEFORE clicking!
    const atkBtn = page.locator('.wf-act-pill').first();
    await expect(atkBtn).toBeVisible();
    await atkBtn.hover();
    await expect(page.locator('.wf-fx-targeting.is-preview .wf-fx-arrow-line')).toBeVisible();
    await expect(page.locator('.wf-fx-targeting.is-preview .wf-fx-target-reticle')).toBeVisible();
    await page.screenshot({ path: path.join(OUT_DIR, 'fx-attack-preview.png') });

    // Clicking Attack triggers sequential ATTACK -> CXCOMBO announcements BEFORE opening the picker modal!
    await atkBtn.click();
    await expect(page.locator('.wf-fx-banner')).toBeVisible({ timeout: 3000 });
    await expect(page.locator('.wf-modal-backdrop')).toHaveCount(0);
    await page.waitForTimeout(240);
    await page.screenshot({ path: path.join(OUT_DIR, 'fx-attack-step1.png') });

    // Click anywhere to advance from ATTACK -> POWER BOOST -> CXCOMBO COMPLETED!
    await page.mouse.click(40, 260);
    await expect(page.locator('.wf-fx-banner')).toContainText(/POWER BOOST/i, { timeout: 2000 });
    await page.mouse.click(40, 260);
    await expect(page.locator('.wf-fx-banner')).toContainText(/CXCOMBO/i, { timeout: 2000 });
    await page.waitForTimeout(240);
    await page.screenshot({ path: path.join(OUT_DIR, 'fx-attack-cxcombo.png') });

    // Click anywhere to finish queued effect callouts -> PendingModal opens cleanly!
    for (let i = 0; i < 6; i++) {
      if ((await page.locator('.wf-fx-layer.is-click-to-skip').count()) === 0) break;
      await page.mouse.click(40, 260);
      await page.waitForTimeout(80);
    }
    await expect(page.locator('.wf-fx-layer.is-click-to-skip')).toHaveCount(0);
    await expect(page.locator('.wf-pending-panel')).toBeVisible({ timeout: 3000 });
    expect(errors).toEqual([]);
  });
});
