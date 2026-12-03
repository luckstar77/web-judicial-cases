import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { buildCase, CASE_FIXTURE } from '@/test/factories';
import { renderWithProviders } from '@/test/render';
import { CaseCard } from './CaseCard';

describe('CaseCard', () => {
  it('renders the community source badge, masked target and summary info', async () => {
    renderWithProviders(<CaseCard item={buildCase()} />);

    expect(await screen.findByRole('heading', { name: CASE_FIXTURE.title })).toBeInTheDocument();
    expect(screen.getByText('網友回報・未經查證')).toBeInTheDocument();
    expect(screen.getByText('王*明')).toBeInTheDocument();
    expect(screen.getByText('台北市 大安區')).toBeInTheDocument();
    expect(screen.getByText('月租 18,000 元')).toBeInTheDocument();
    expect(screen.getByText(`${CASE_FIXTURE.minutesAgo} 分鐘前`)).toBeInTheDocument();
    expect(screen.getByText('1,234')).toBeInTheDocument();
  });

  it('collapses line breaks in the excerpt and links to the detail page', async () => {
    renderWithProviders(<CaseCard item={buildCase()} />);

    expect(await screen.findByText('【租約期間】2024 年 3 月起 【發生經過】連續三個月未繳房租。')).toBeInTheDocument();
    expect(screen.getByRole('link')).toHaveAttribute('href', '/cases/7');
  });

  it('shows up to three thumbnails with a +N overlay for the rest', async () => {
    renderWithProviders(<CaseCard item={buildCase()} />);

    expect(await screen.findByLabelText('5 張證據照片')).toBeInTheDocument();
    expect(screen.getAllByRole('presentation')).toHaveLength(3);
    expect(screen.getByText('+2')).toBeInTheDocument();
  });

  it('hides thumbnails when there are no images', async () => {
    renderWithProviders(<CaseCard item={buildCase({ imageUrls: [], rent: 0 })} />);

    expect(await screen.findByText('月租 未提供')).toBeInTheDocument();
    expect(screen.queryByLabelText(/張證據照片/)).not.toBeInTheDocument();
  });
});
