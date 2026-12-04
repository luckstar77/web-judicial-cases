import CheckBoxIcon from '@mui/icons-material/CheckBox';
import CheckBoxOutlineBlankIcon from '@mui/icons-material/CheckBoxOutlineBlank';
import { Box, Stack, ToggleButton, Typography } from '@mui/material';
import type { ReactNode } from 'react';
import { FAULT_CATEGORY_COLORS, FAULT_LEGEND, INFERRED_FAULT_DASH, LIQUEFACTION_LEGEND, LIQUEFACTION_LEVEL_STYLES, MAP_CONFIG } from '../constants';

const LINE_SAMPLE_WIDTH = 28;
const LINE_SAMPLE_HEIGHT = 10;
const SWATCH_SIZE = 14;

interface MapLegendProps {
  hasLiquefactionLayer: boolean;
  showLiquefaction: boolean;
  onShowLiquefactionChange: (value: boolean) => void;
  showFaults: boolean;
  onShowFaultsChange: (value: boolean) => void;
  faultStatus?: string;
}

function LineSample({ color, dashed = false }: { color: string; dashed?: boolean }) {
  const middle = LINE_SAMPLE_HEIGHT / 2;
  return (
    <svg width={LINE_SAMPLE_WIDTH} height={LINE_SAMPLE_HEIGHT} aria-hidden>
      <line
        x1={0}
        y1={middle}
        x2={LINE_SAMPLE_WIDTH}
        y2={middle}
        stroke={color}
        strokeWidth={MAP_CONFIG.faultLineWeight}
        strokeDasharray={dashed ? INFERRED_FAULT_DASH : undefined}
      />
    </svg>
  );
}

const TOUCH_TARGET_MIN_HEIGHT_PX = 44;

/** 用 ToggleButton（全站已載入）當開關，不另外把 Switch 拉進共用的 MUI chunk；aria-pressed 由 MUI 處理。 */
function LayerToggle({ label, selected, onChange }: { label: string; selected: boolean; onChange: (value: boolean) => void }) {
  return (
    <ToggleButton
      value={label}
      selected={selected}
      onChange={() => onChange(!selected)}
      size="small"
      sx={{
        border: 0,
        px: 0.5,
        py: 0.25,
        gap: 0.75,
        // 手機上要夠高，手指才好點；桌機維持精簡
        minHeight: { xs: TOUCH_TARGET_MIN_HEIGHT_PX, md: 0 },
        color: 'text.primary',
        '&.Mui-selected': { backgroundColor: 'transparent', color: 'text.primary' },
      }}
    >
      {selected ? <CheckBoxIcon fontSize="small" color="primary" aria-hidden /> : <CheckBoxOutlineBlankIcon fontSize="small" aria-hidden />}
      <Typography variant="body2" component="span">
        {label}
      </Typography>
    </ToggleButton>
  );
}

function LegendItem({ sample, label }: { sample: ReactNode; label: string }) {
  return (
    <Stack component="li" direction="row" spacing={0.75} sx={{ alignItems: 'center' }}>
      {sample}
      <Typography variant="caption">{label}</Typography>
    </Stack>
  );
}

const legendListSx = { m: 0, p: 0, listStyle: 'none', display: 'flex', flexWrap: 'wrap', columnGap: 2, rowGap: 0.5 } as const;

/** 圖層開關與圖例：放在地圖外面，用一般按鈕元件，鍵盤與讀屏都能操作。 */
export function MapLegend({ hasLiquefactionLayer, showLiquefaction, onShowLiquefactionChange, showFaults, onShowFaultsChange, faultStatus }: MapLegendProps) {
  return (
    <Stack spacing={1}>
      {hasLiquefactionLayer && (
        <Box>
          <LayerToggle label="土壤液化潛勢圖層" selected={showLiquefaction} onChange={onShowLiquefactionChange} />
          {showLiquefaction && (
            <Box component="ul" aria-label="土壤液化潛勢圖例" sx={legendListSx}>
              {LIQUEFACTION_LEGEND.map((item) => (
                <LegendItem
                  key={item.level}
                  label={item.label}
                  sample={
                    <Box
                      aria-hidden
                      sx={{ width: SWATCH_SIZE, height: SWATCH_SIZE, borderRadius: '3px', backgroundColor: LIQUEFACTION_LEVEL_STYLES[item.level].color }}
                    />
                  }
                />
              ))}
            </Box>
          )}
        </Box>
      )}
      <Box>
        <LayerToggle label="活動斷層圖層" selected={showFaults} onChange={onShowFaultsChange} />
        {showFaults && (
          <Box component="ul" aria-label="活動斷層圖例" sx={legendListSx}>
            {FAULT_LEGEND.map((item) => (
              <LegendItem key={item.category} label={item.label} sample={<LineSample color={FAULT_CATEGORY_COLORS[item.category]} />} />
            ))}
            <LegendItem label="虛線：推測或隱伏" sample={<LineSample color={FAULT_CATEGORY_COLORS.first} dashed />} />
          </Box>
        )}
        {showFaults && faultStatus && (
          <Typography variant="caption" color="text.secondary" component="p" aria-live="polite">
            {faultStatus}
          </Typography>
        )}
      </Box>
    </Stack>
  );
}
