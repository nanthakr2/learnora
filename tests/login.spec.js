const { test, expect } = require('@playwright/test');

function requiredEnv(name) {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is not set`);
  return value;
}

async function signIn(page, path, emailEnv, passwordEnv) {
  await page.goto(path);
  await page.locator('input[name="email"]').fill(requiredEnv(emailEnv));
  await page.locator('input[name="password"]').fill(requiredEnv(passwordEnv));
  await page.getByRole('button', { name: 'Sign in' }).click();
}

test('admin can sign in', async ({ page }) => {
  await signIn(page, '/admin-login', 'TEST_ADMIN_EMAIL', 'TEST_ADMIN_PASSWORD');
  await expect(page).toHaveURL(/\/admin\/dashboard$/);
});

test('student can sign in', async ({ page }) => {
  await signIn(page, '/login', 'TEST_STUDENT_EMAIL', 'TEST_STUDENT_PASSWORD');
  await expect(page).toHaveURL(/\/student\/dashboard$/);
});
