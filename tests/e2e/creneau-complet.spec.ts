import { expect, test } from '@playwright/test';

test('le bouton d’un créneau complet est désactivé', async ({ page }) => {
  await page.goto('/?espace=rhone&date=2026-12-07');

  const complet = page.getByTestId('creneau-10:00');
  await expect(complet).toContainText('Complet');
  await expect(complet.getByRole('button', { name: 'Réserver' })).toBeDisabled();
});

