import type { GeoHazardDataset, GeoHazardDatasetCode } from '@/shared/api/types';

const HTTPS_PREFIX = 'https://';
const REQUIRED_TILE_PLACEHOLDERS = ['{z}', '{x}', '{y}'];

export const findDataset = (datasets: GeoHazardDataset[] | undefined, code: GeoHazardDatasetCode): GeoHazardDataset | undefined =>
  datasets?.find((item) => item.code === code);

/**
 * 液化潛勢圖磚網址樣板。官方改版時網址會變，所以一律由後端提供、不寫死在前端；
 * 不是 https 或缺少 `{z}/{x}/{y}` 時視為無效，不顯示這個圖層（查詢功能照常）。
 */
export const getLiquefactionTileUrl = (datasets: GeoHazardDataset[] | undefined): string | undefined => {
  const template = findDataset(datasets, 'liquefaction')?.tileUrlTemplate;
  if (!template?.startsWith(HTTPS_PREFIX)) {
    return undefined;
  }
  return REQUIRED_TILE_PLACEHOLDERS.every((placeholder) => template.includes(placeholder)) ? template : undefined;
};

const EXTERNAL_LINK_PATTERN = /^https?:\/\//i;

/** 外部連結只接受 http(s)，避免 `javascript:` 之類的網址被渲染成可點的連結。 */
export const isExternalHttpUrl = (url: string | undefined): url is string => Boolean(url && EXTERNAL_LINK_PATTERN.test(url));
