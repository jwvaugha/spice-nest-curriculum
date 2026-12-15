import Box from '@mui/material/Box';
import { photoUrl } from './spiceData';
import herbIcon from '../assets/spice-explorer/icon-herb.svg';

// A spice card's photo slot. Spices without a real photo get a flagged
// placeholder (dashed orange, per the project's stand-in convention) rather
// than a stock or generated image.
export default function SpicePhoto({ spice, height }) {
  const url = photoUrl(spice);
  if (url) {
    return (
      <Box
        component="img"
        src={url}
        alt=""
        loading="lazy"
        sx={{ display: 'block', width: '100%', height, objectFit: 'cover', bgcolor: 'common.white' }}
      />
    );
  }
  return (
    <Box
      role="img"
      aria-label="Photo needed"
      title="Placeholder: no photo for this spice yet"
      sx={{
        height,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        bgcolor: 'action.selected',
        outline: '1.5px dashed',
        outlineColor: 'primary.main',
        outlineOffset: -6,
      }}
    >
      <Box component="img" src={herbIcon} alt="" sx={{ width: 28, opacity: 0.7 }} />
    </Box>
  );
}
