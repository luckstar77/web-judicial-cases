import type { CaseListItem } from '@/shared/api/types';

const MS_PER_MINUTE = 60_000;

export const CASE_FIXTURE = {
  title: '房客連續三個月沒繳房租',
  minutesAgo: 5,
} as const;

/** 建立網友回報測試資料（列表與詳情共用同一型別），可用 overrides 覆寫個別欄位。 */
export const buildCase = (overrides: Partial<CaseListItem> = {}): CaseListItem => ({
  id: 7,
  title: CASE_FIXTURE.title,
  content: '【租約期間】2024 年 3 月起\n\n【發生經過】連續三個月未繳房租。',
  location: '台北市',
  district: '大安區',
  rent: 18000,
  defendantName: '王*明',
  defendantPhone: '09*****678',
  defendantIdNo: '',
  imageUrls: ['https://example.com/1.png', 'https://example.com/2.png', 'https://example.com/3.png', 'https://example.com/4.png', 'https://example.com/5.png'],
  likeCount: 1234,
  commentCount: 3,
  createdAt: new Date(Date.now() - CASE_FIXTURE.minutesAgo * MS_PER_MINUTE).toISOString(),
  updatedAt: new Date().toISOString(),
  ...overrides,
});
