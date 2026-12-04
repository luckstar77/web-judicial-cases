import WavesIcon from '@mui/icons-material/Waves';
import { Box, Stack, Typography } from '@mui/material';
import type { GeoPoint } from '@/shared/api/types';
import { LIQUEFACTION_LEVEL_STYLES } from '../constants';
import { useLiquefaction } from '../hooks';
import { ResultCard } from './ResultCard';

const UNAVAILABLE_MESSAGE = '土壤液化潛勢圖資正在準備中（系統還在向官方下載第一份圖資），請稍後再查詢。活動斷層的結果不受影響。';

export function LiquefactionResult({ point }: { point: GeoPoint }) {
  const query = useLiquefaction(point);

  return (
    <ResultCard title="土壤液化潛勢" icon={<WavesIcon aria-hidden />} query={query} unavailableMessage={UNAVAILABLE_MESSAGE}>
      {(result) => {
        const style = LIQUEFACTION_LEVEL_STYLES[result.level];
        return (
          <Stack spacing={1.25}>
            <Box>
              {/* 等級以文字呈現，顏色只是輔助 */}
              <Box
                component="span"
                sx={{
                  display: 'inline-block',
                  px: 1.5,
                  py: 0.5,
                  borderRadius: '8px',
                  fontWeight: 700,
                  fontSize: '1.0625rem',
                  backgroundColor: style.color,
                  color: style.textColor,
                }}
              >
                {result.label || style.fallbackLabel}
              </Box>
            </Box>
            <Typography variant="body2">{result.description}</Typography>
            {result.surveyYear && (
              <Typography variant="caption" color="text.secondary">
                圖資年份：{result.surveyYear}
              </Typography>
            )}
          </Stack>
        );
      }}
    </ResultCard>
  );
}
