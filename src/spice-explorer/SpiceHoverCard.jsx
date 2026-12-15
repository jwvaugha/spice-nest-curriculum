import Box from '@mui/material/Box';
import Popper from '@mui/material/Popper';
import Typography from '@mui/material/Typography';
import SpicePhoto from './SpicePhoto';
import { flavorSummary, shortScientificName } from './spiceData';
import herbIcon from '../assets/spice-explorer/icon-herb.svg';
import earthIcon from '../assets/spice-explorer/icon-earth.svg';
import speedometerIcon from '../assets/spice-explorer/icon-speedometer-slow.svg';
import forkDrinkIcon from '../assets/spice-explorer/icon-food-fork-drink.svg';

// Figma "Spice Card-HoverPop_up" (1593:50589): 269px wide, 145px photo,
// white body (pt 11, px/pb 16, 16px gap), Elevation/5, 6px corners.
// The design's four rows were bound to the old spreadsheet's columns C, P,
// O and S (Spice/Herb, Region of Origin, Flavor Type, what it seasons).
// The current sources map onto them as: type, cuisines, flavor, example
// recipes. Each row is clamped to 2 lines; the full text is in the detail view.
const ROWS = [
  { icon: herbIcon, label: 'Type', get: (s) => s.spice_or_herb },
  { icon: earthIcon, label: 'Cuisines', get: (s) => s.facets.cuisine.join(', ') },
  { icon: speedometerIcon, label: 'Flavor', get: flavorSummary },
  { icon: forkDrinkIcon, label: 'Example recipes', get: (s) => s.example_recipe },
];

export const HOVER_CARD_WIDTH = 269;

export default function SpiceHoverCard({ spice, anchorEl, onMouseEnter, onMouseLeave }) {
  const open = Boolean(spice && anchorEl);
  return (
    <Popper
      open={open}
      anchorEl={anchorEl}
      placement="right-start"
      modifiers={[
        { name: 'offset', options: { offset: [-24, 12] } },
        { name: 'flip', options: { fallbackPlacements: ['left-start', 'bottom', 'top'] } },
        { name: 'preventOverflow', options: { padding: 8 } },
      ]}
      sx={{ zIndex: 'tooltip', pointerEvents: 'none' }}
    >
      {spice && (
        <Box
          onMouseEnter={onMouseEnter}
          onMouseLeave={onMouseLeave}
          aria-hidden
          sx={{
            width: HOVER_CARD_WIDTH,
            borderRadius: '6px',
            overflow: 'hidden',
            bgcolor: 'common.white',
            boxShadow: '0px 3px 5px -1px rgba(0,0,0,0.2), 0px 5px 8px 0px rgba(0,0,0,0.14), 0px 1px 14px 0px rgba(0,0,0,0.12)',
          }}
        >
          <SpicePhoto spice={spice} height={145} />
          <Box sx={{ pt: '11px', px: 2, pb: 2, display: 'flex', flexDirection: 'column', gap: 2 }}>
            <Box>
              {/* Typography/Subtitle 1 (Roboto 20, 1.57, 0.1px) */}
              <Typography sx={{ fontSize: '1.25rem', lineHeight: 1.57, letterSpacing: '0.1px', color: 'text.primary' }}>
                {spice.name}
              </Typography>
              {/* Typography/Caption */}
              <Typography sx={{ fontSize: '0.75rem', lineHeight: 1.66, letterSpacing: '0.4px', color: 'text.secondary' }}>
                {shortScientificName(spice)}
              </Typography>
            </Box>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              {ROWS.map(({ icon, label, get }) => {
                const text = get(spice);
                if (!text) return null;
                return (
                  <Box key={label} sx={{ display: 'flex', gap: '12px', alignItems: 'flex-start' }}>
                    <Box component="img" src={icon} alt="" title={label} sx={{ width: 24, height: 24, flexShrink: 0, objectFit: 'contain' }} />
                    {/* Subtitle 2_light (Noto Sans Light 14, 1.57, 0.1px) */}
                    <Typography
                      sx={{
                        fontFamily: '"Noto Sans", sans-serif',
                        fontWeight: 300,
                        fontSize: '0.875rem',
                        lineHeight: 1.57,
                        letterSpacing: '0.1px',
                        color: 'text.primary',
                        display: '-webkit-box',
                        WebkitLineClamp: 2,
                        WebkitBoxOrient: 'vertical',
                        overflow: 'hidden',
                        pt: '1px',
                      }}
                    >
                      {text}
                    </Typography>
                  </Box>
                );
              })}
            </Box>
          </Box>
        </Box>
      )}
    </Popper>
  );
}
