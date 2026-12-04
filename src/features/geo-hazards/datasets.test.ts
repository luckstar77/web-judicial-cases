import { describe, expect, it } from 'vitest';
import type { GeoHazardDataset } from '@/shared/api/types';
import { findDataset, getLiquefactionTileUrl, isExternalHttpUrl } from './datasets';

const OFFICIAL_TEMPLATE = 'https://gis.liquid.net.tw/arcgis/rest/services/P04032/Soil_cgs_2026/MapServer/tile/{z}/{y}/{x}';

const dataset = (overrides: Partial<GeoHazardDataset>): GeoHazardDataset => ({
  code: 'liquefaction',
  name: '土壤液化潛勢圖',
  provider: '經濟部地質調查及礦業管理中心',
  license: '政府資料開放授權條款－第1版',
  referenceUrl: 'https://www.liquid.net.tw/',
  notice: '僅供參考',
  featureCount: 1,
  checkIntervalDays: 30,
  isAvailable: true,
  isLastSyncFailed: false,
  ...overrides,
});

describe('findDataset', () => {
  it('finds a dataset by code', () => {
    const fault = dataset({ code: 'active_fault' });
    expect(findDataset([dataset({}), fault], 'active_fault')).toBe(fault);
    expect(findDataset(undefined, 'active_fault')).toBeUndefined();
  });
});

describe('getLiquefactionTileUrl', () => {
  it('returns the template from the liquefaction dataset', () => {
    expect(getLiquefactionTileUrl([dataset({ tileUrlTemplate: OFFICIAL_TEMPLATE })])).toBe(OFFICIAL_TEMPLATE);
  });

  it.each([
    ['missing', undefined],
    ['not https', 'http://gis.liquid.net.tw/tile/{z}/{y}/{x}'],
    ['javascript scheme', 'javascript:alert(1)//{z}/{y}/{x}'],
    ['missing placeholders', 'https://gis.liquid.net.tw/tile.png'],
  ])('returns undefined when the template is %s', (_case, tileUrlTemplate) => {
    expect(getLiquefactionTileUrl([dataset({ tileUrlTemplate })])).toBeUndefined();
  });

  it('ignores a template on the active fault dataset', () => {
    expect(getLiquefactionTileUrl([dataset({ code: 'active_fault', tileUrlTemplate: OFFICIAL_TEMPLATE })])).toBeUndefined();
  });

  it('returns undefined when the datasets are not loaded', () => {
    expect(getLiquefactionTileUrl(undefined)).toBeUndefined();
  });
});

describe('isExternalHttpUrl', () => {
  it.each([
    ['https://www.geologycloud.tw', true],
    ['http://example.gov.tw', true],
    ['javascript:alert(1)', false],
    ['/relative', false],
    ['', false],
    [undefined, false],
  ])('%s → %s', (url, expected) => {
    expect(isExternalHttpUrl(url)).toBe(expected);
  });
});
