import { expect, test } from '@playwright/test';

test('un créneau complet mène à une inscription en liste d’attente puis confirmée', async ({ page }) => {
  await page.goto('/?espace=rhone&date=2026-12-07');

  const complet = page.getByTestId('creneau-10:00');
  await expect(complet).toContainText('Complet');
  await complet.getByRole('button', { name: 'Liste d’attente' }).click();
  await expect(page.getByRole('status')).toContainText('liste d’attente');

  const annulation = await page.evaluate(async () => (await fetch('/api/reservations/r-001', { method: 'DELETE' })).status);
  expect(annulation).toBe(204);
  await page.getByRole('button', { name: 'Actualiser la liste d’attente' }).click();
  await expect(page.getByRole('status')).toContainText('promue');
  await page.getByRole('button', { name: 'Confirmer l’inscription' }).click();
  await expect(page.getByRole('status')).toContainText('inscription confirmée');

  const reservations = await page.evaluate(async () => {
    const reponse = await fetch('/api/members/m-moi/reservations');
    return { ok: reponse.ok, json: await reponse.json() };
  });
  expect(reservations.ok).toBeTruthy();
  expect(reservations.json).toEqual(
    expect.arrayContaining([expect.objectContaining({ membreId: 'm-moi', statut: 'confirmee', places: 1 })]),
  );
});
