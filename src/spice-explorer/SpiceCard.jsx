import Box from '@mui/material/Box';
import ButtonBase from '@mui/material/ButtonBase';
import Typography from '@mui/material/Typography';
import SpicePhoto from './SpicePhoto';
import { shortScientificName, toneFor } from './spiceData';

// Figma "Spice Card" (instances in Card-Array 1593:50554): a 96px photo over
// a tinted label strip (16px x, 11px y). 4px corners (Radius/Rounded-s),
// drop shadow 0 4 4.15 rgba(0,0,0,.1). Width 180-280px (the component's
// min/max). Hover darkens the whole card with #727272 at 22% (Rectangle 8 on
// the design's hovered Basil card).
export const CARD_MIN_WIDTH = 180;
export const CARD_PHOTO_HEIGHT = 96;

export default function SpiceCard({ spice, onOpen, onHoverStart, onHoverEnd }) {
  const tone = toneFor(spice);
  return (
    <ButtonBase
      onClick={() => onOpen(spice)}
      onMouseEnter={(e) => onHoverStart?.(spice, e.currentTarget)}
      onMouseLeave={() => onHoverEnd?.()}
      onFocus={(e) => onHoverStart?.(spice, e.currentTarget)}
      onBlur={() => onHoverEnd?.()}
      aria-label={`${spice.name}, ${shortScientificName(spice)}`}
      sx={{
        position: 'relative',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'stretch',
        width: '100%',
        textAlign: 'left',
        borderRadius: '4px',
        overflow: 'hidden',
        filter: 'drop-shadow(0px 4px 4.15px rgba(0,0,0,0.1))',
        '&::after': {
          content: '""',
          position: 'absolute',
          inset: 0,
          bgcolor: '#727272',
          opacity: 0,
          transition: 'opacity 120ms',
          pointerEvents: 'none',
        },
        '&:hover::after, &.Mui-focusVisible::after': { opacity: 0.22 },
        '&.Mui-focusVisible': { outline: '2px solid', outlineColor: 'primary.main', outlineOffset: 2 },
      }}
    >
      <SpicePhoto spice={spice} height={CARD_PHOTO_HEIGHT} />
      <Box sx={{ bgcolor: tone.bg, px: 2, py: '11px' }}>
        {/* Typography/Subtitle 2 (Roboto Medium 14, 1.57, 0.1px) */}
        <Typography sx={{ fontSize: '0.875rem', fontWeight: 500, lineHeight: 1.57, letterSpacing: '0.1px', color: tone.primary }} noWrap>
          {spice.name}
        </Typography>
        {/* Typography/Caption (Roboto 12, 1.66, 0.4px) */}
        <Typography sx={{ fontSize: '0.75rem', lineHeight: 1.66, letterSpacing: '0.4px', color: tone.secondary }} noWrap>
          {shortScientificName(spice)}
        </Typography>
      </Box>
    </ButtonBase>
  );
}
