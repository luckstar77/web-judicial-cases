import ArrowForwardIcon from '@mui/icons-material/ArrowForward';
import LandslideIcon from '@mui/icons-material/Landslide';
import { Box, Button, Container, Paper, Stack, Typography } from '@mui/material';
import { Link as RouterLink } from 'react-router-dom';
import { BRAND_COLORS } from '@/app/theme';
import { ROUTES } from '@/shared/constants/routes';

/** 首頁的地質風險入口：刻意做成單列小區塊，首頁主角仍是判決查詢。 */
export function GeoHazardTeaser() {
  return (
    <Container maxWidth="lg" component="section" aria-labelledby="geo-hazard-teaser-title" sx={{ pb: { xs: 5, md: 8 } }}>
      <Paper
        variant="outlined"
        sx={{
          p: { xs: 2.5, md: 3 },
          borderRadius: '16px',
          display: 'flex',
          flexDirection: { xs: 'column', sm: 'row' },
          alignItems: { xs: 'flex-start', sm: 'center' },
          gap: 2,
        }}
      >
        <Stack direction="row" spacing={2} sx={{ alignItems: 'flex-start', flex: 1, minWidth: 0 }}>
          <Box
            aria-hidden
            sx={{
              width: 48,
              height: 48,
              flexShrink: 0,
              borderRadius: '12px',
              display: 'grid',
              placeItems: 'center',
              color: BRAND_COLORS.accentDark,
              backgroundColor: BRAND_COLORS.accentLight,
            }}
          >
            <LandslideIcon />
          </Box>
          <Box>
            <Typography id="geo-hazard-teaser-title" variant="h4" component="h2" sx={{ mb: 0.5 }}>
              看房前，也查查地質風險
            </Typography>
            <Typography variant="body2" color="text.secondary">
              輸入地址或在地圖上點一下，就能看到該地點的土壤液化潛勢與鄰近的活動斷層，資料來自政府公開圖資。
            </Typography>
          </Box>
        </Stack>
        <Button component={RouterLink} to={ROUTES.geoHazards} variant="outlined" endIcon={<ArrowForwardIcon />} sx={{ flexShrink: 0 }}>
          查詢地質風險
        </Button>
      </Paper>
    </Container>
  );
}
