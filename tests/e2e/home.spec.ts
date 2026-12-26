import { expect, test } from '@playwright/test';

test('the home page loads without errors', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));

  const response = await page.goto('/');

  expect(response?.status()).toBe(200);
  await expect(page.getByRole('heading', { level: 1, name: 'Jason Hong' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Resume' })).toHaveAttribute('href', '/resume.pdf');
  expect(errors).toEqual([]);
});

// The landing page specs depend on this. If it fails, fix the browser flags first.
test('the test browser can draw WebGL', async ({ page }) => {
  await page.goto('/');
  const hasWebGL = await page.evaluate(
    () => document.createElement('canvas').getContext('webgl2') !== null
  );
  expect(hasWebGL).toBe(true);
});
