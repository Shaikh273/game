import { test, expect } from '@playwright/test';

test('driving world boots, loads the BMW, and remains in-frame after entering', async ({ page }) => {
  const consoleErrors: string[] = [];
  const pageErrors: string[] = [];
  const failedRequests: string[] = [];
  const bmwResponses: number[] = [];

  page.on('console', message => {
    if (message.type() === 'error') consoleErrors.push(message.text());
  });
  page.on('pageerror', error => pageErrors.push(error.message));
  page.on('requestfailed', request => {
    failedRequests.push(`${request.method()} ${request.url()} — ${request.failure()?.errorText ?? 'failed'}`);
  });
  page.on('response', response => {
    if (response.url().includes('/assets/cars/bmw-m4-widebody.glb')) {
      bmwResponses.push(response.status());
    }
  });

  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await expect(page.locator('#world')).toBeVisible();
  await expect(page.locator('#loading')).toHaveClass(/done/, { timeout: 30_000 });
  await expect(page.locator('#car-status')).toContainText(/ready|Loading/i);

  // Save the actual rendered menu/vehicle scene before entering the game.
  await page.screenshot({ path: 'test-results/01-before-start.png', fullPage: true });

  await page.locator('#drive').click();
  await expect(page.locator('#hud')).toBeVisible();
  await expect(page.locator('#menu')).toBeHidden();

  // Let physics and the render loop run long enough to expose launch/teleport bugs.
  await page.waitForTimeout(5_000);
  await page.screenshot({ path: 'test-results/02-after-start.png', fullPage: true });

  const diagnostics = {
    canvas: await page.locator('#world').evaluate((canvas: HTMLCanvasElement) => ({
      width: canvas.width,
      height: canvas.height,
      clientWidth: canvas.clientWidth,
      clientHeight: canvas.clientHeight,
    })),
    speed: await page.locator('#speed').innerText(),
    gear: await page.locator('#gear').innerText(),
    bmwResponses,
    consoleErrors,
    pageErrors,
    failedRequests,
  };
  await test.info().attach('driving-diagnostics.json', {
    body: JSON.stringify(diagnostics, null, 2),
    contentType: 'application/json',
  });

  expect(diagnostics.canvas.width).toBeGreaterThan(0);
  expect(diagnostics.canvas.height).toBeGreaterThan(0);
  expect(bmwResponses, 'BMW GLB should load successfully').toContain(200);
  expect(pageErrors, 'uncaught browser errors').toEqual([]);
  expect(failedRequests, 'failed network requests').toEqual([]);
});
