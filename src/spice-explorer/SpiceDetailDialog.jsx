import Box from '@mui/material/Box';
import Chip from '@mui/material/Chip';
import Dialog from '@mui/material/Dialog';
import IconButton from '@mui/material/IconButton';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import useMediaQuery from '@mui/material/useMediaQuery';
import CloseIcon from '@mui/icons-material/Close';
import Paragraph from '../components/Paragraph';
import ComparisonTable from '../components/ComparisonTable';
import ReferenceList from '../components/ReferenceList';
import Reference from '../components/Reference';
import SectionDivider from '../components/SectionDivider';
import SpicePhoto from './SpicePhoto';
import { photoUrl } from './spiceData';

// The spice's full profile. NOT IN THE FIGMA FRAME: the design shows only
// the grid and the hover card, so this is built from existing NEST parts
// (Paragraph label/body pairs, ComparisonTable, ReferenceList) and copies
// every source field verbatim, in the source's order.
const FIELDS = [
  ['alternate_names', 'Alternate names'],
  ['spice_or_herb', 'Spice or herb'],
  ['geography_and_cuisines', 'Geography and cuisines'],
  ['flavor', 'Flavor'],
  ['form', 'Form'],
  ['growing_considerations', 'Growing considerations'],
  ['pairings', 'Pairings'],
  ['health_considerations', 'Health considerations'],
  ['substitutions', 'Substitutions'],
  ['example_recipe', 'Example recipes'],
];

function referenceText(r) {
  return r.url ? `${r.title}. ${r.url}` : r.title;
}

export default function SpiceDetailDialog({ spice, onClose }) {
  const fullScreen = useMediaQuery((t) => t.breakpoints.down('sm'));
  return (
    <Dialog
      open={Boolean(spice)}
      onClose={onClose}
      fullScreen={fullScreen}
      maxWidth="md"
      fullWidth
      scroll="paper"
      aria-labelledby="spice-detail-title"
    >
      {spice && (
        <Box sx={{ overflowY: 'auto' }}>
          <Box sx={{ position: 'relative' }}>
            <SpicePhoto spice={spice} height={photoUrl(spice) ? 240 : 120} />
            <IconButton
              onClick={onClose}
              aria-label="Close"
              sx={{ position: 'absolute', top: 8, right: 8, bgcolor: 'rgba(255,255,255,0.9)', '&:hover': { bgcolor: 'common.white' } }}
            >
              <CloseIcon />
            </IconButton>
          </Box>
          <Stack spacing={4} sx={{ px: { xs: 2.5, sm: 5 }, pt: 3, pb: 5 }}>
            <Box>
              <Typography id="spice-detail-title" variant="h1" component="h2" sx={{ color: '#78350f' }}>
                {spice.name}
              </Typography>
              <Typography sx={{ fontStyle: 'italic', color: 'text.secondary', mt: 0.5 }}>{spice.scientific_name}</Typography>
              <Stack direction="row" useFlexGap sx={{ flexWrap: 'wrap', gap: 1, mt: 2 }}>
                {[...spice.facets.type, ...spice.facets.flavor].map((t) => (
                  <Chip key={t} label={t} size="small" variant="outlined" />
                ))}
              </Stack>
            </Box>
            {FIELDS.map(([key, label]) => {
              if (key === 'pairings' && spice.pairingGroups.length) {
                return (
                  <Stack key={key} spacing={1.5}>
                    <Typography variant="h6">{label}</Typography>
                    <ComparisonTable
                      columnAHeader="Food group"
                      columnBHeader="Pairs well with"
                      emphasizeColumnA
                      rows={spice.pairingGroups.map((g) => ({ a: g.group, b: g.items }))}
                    />
                  </Stack>
                );
              }
              return spice[key] ? (
                <Paragraph key={key} label={label}>{spice[key]}</Paragraph>
              ) : null;
            })}
            {spice.references.length > 0 && (
              <>
                <SectionDivider />
                <ReferenceList title="References">
                  {spice.references.map((r) => (
                    <Reference key={r.title}>{referenceText(r)}</Reference>
                  ))}
                </ReferenceList>
              </>
            )}
          </Stack>
        </Box>
      )}
    </Dialog>
  );
}
