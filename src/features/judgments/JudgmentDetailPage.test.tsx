import { describe, expect, it } from 'vitest';
import { ROUTES } from '@/shared/constants/routes';
import { SITE_NAME } from '@/shared/constants/site';
import { renderWithProviders } from '@/test/render';
import { JudgmentDetailPage } from './JudgmentDetailPage';

describe('JudgmentDetailPage', () => {
  it('already carries its own page title while the judgment is still loading', () => {
    document.title = `常見問題｜${SITE_NAME}`;

    renderWithProviders(<JudgmentDetailPage />, { route: '/judgments/1', path: ROUTES.judgmentDetail });

    expect(document.title).toBe(`判決詳情｜${SITE_NAME}`);
  });
});
