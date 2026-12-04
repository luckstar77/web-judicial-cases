import { formatNumber } from '@/shared/utils/format-number';

const METERS_PER_KM = 1000;
/** 10 公里以內顯示到小數一位，再遠就只顯示整數公里。 */
const ONE_DECIMAL_BELOW_KM = 10;
const KM_DECIMALS = 1;
const TAIWAN_TIME_ZONE = 'Asia/Taipei';

/** 距離是後端的估算值：公尺取整數、公里最多一位小數。 */
export const formatDistance = (meters: number): string => {
  const roundedMeters = Math.round(meters);
  if (roundedMeters < METERS_PER_KM) {
    return `${formatNumber(roundedMeters)} 公尺`;
  }
  const km = roundedMeters / METERS_PER_KM;
  const oneDecimal = Number(km.toFixed(KM_DECIMALS));
  if (oneDecimal < ONE_DECIMAL_BELOW_KM) {
    return `${oneDecimal} 公里`;
  }
  return `${formatNumber(Math.round(km))} 公里`;
};

const dateTimeFormatter = new Intl.DateTimeFormat('zh-TW', {
  timeZone: TAIWAN_TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

/** 圖資確認、更新時間一律以臺灣時間顯示（使用者與官方圖資都在臺灣），格式 `YYYY/MM/DD HH:mm`。 */
export const formatDateTime = (value: string): string => {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return '';
  }
  const parts = Object.fromEntries(dateTimeFormatter.formatToParts(date).map((part) => [part.type, part.value]));
  return `${parts.year}/${parts.month}/${parts.day} ${parts.hour}:${parts.minute}`;
};

const DAYS_PER_MONTH = 30;
const DAYS_PER_YEAR = 365;

/** 後端給的天數不合理（0、負數、不是數字）時的說法，至少不會顯示「每 0 年」 */
const UNKNOWN_INTERVAL_LABEL = '定期';

const formatEvery = (count: number, unit: string, singular: string): string => (count === 1 ? singular : `每 ${count} ${unit}`);

/** 後端以天數表示確認週期（30＝每月、365＝每年）；湊得成整數的月或年就用月、年來說。 */
export const formatCheckInterval = (days: number): string => {
  if (!Number.isFinite(days) || days < 1) {
    return UNKNOWN_INTERVAL_LABEL;
  }
  if (days % DAYS_PER_YEAR === 0) {
    return formatEvery(days / DAYS_PER_YEAR, '年', '每年');
  }
  if (days % DAYS_PER_MONTH === 0) {
    return formatEvery(days / DAYS_PER_MONTH, '個月', '每月');
  }
  return formatEvery(days, '天', '每天');
};
