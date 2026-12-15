import { useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Drawer from '@mui/material/Drawer';
import InputBase from '@mui/material/InputBase';
import Tab from '@mui/material/Tab';
import Tabs from '@mui/material/Tabs';
import Typography from '@mui/material/Typography';
import useMediaQuery from '@mui/material/useMediaQuery';
import SearchIcon from '@mui/icons-material/Search';
import TuneIcon from '@mui/icons-material/Tune';
import { HEADER_HEIGHT } from '../layoutConstants';
import { spiceTokens } from '../theme';
import SpiceCard, { CARD_MIN_WIDTH } from '../spice-explorer/SpiceCard';
import SpiceHoverCard from '../spice-explorer/SpiceHoverCard';
import SpiceDetailDialog from '../spice-explorer/SpiceDetailDialog';
import FilterPanel, { FILTER_PANEL_WIDTH } from '../spice-explorer/FilterPanel';
import { FILTER_GROUPS, SPICES, SPICES_BY_ID, matchesFilters, matchesQuery } from '../spice-explorer/spiceData';

// Spice Explorer, Figma "Spice Explorer" (node 1593:50423).
//
// ISOLATED TEST PAGE, like the Plate Builder: reachable only by typing the
// route (#/lab/spice-explorer). Nothing links here (the header's Resources
// button is untouched), and it's outside the progress model. Filter and
// search state live in this component; the open spice is in the URL
// (#/lab/spice-explorer/<id>) so a profile can be linked directly.

const TABS = ['Spice Explorer', 'Your Health Condition', 'Recipe Explorer', 'Favorites'];
const TABS_HEIGHT = 56;
const PAGE_MAX_WIDTH = 1240;
const HOVER_DELAY_MS = 350;

const allSelected = () => Object.fromEntries(FILTER_GROUPS.map((g) => [g.key, new Set(g.options)]));

// Figma "Tabs Container" (1593:50445): centered, 4px vertical padding,
// Components/Button Medium text (Roboto SemiBold 14, 0.4px, uppercase).
// Only Spice Explorer exists; the other three are shown disabled.
function ExplorerTabs() {
  return (
    <Box
      sx={{
        position: 'sticky',
        top: HEADER_HEIGHT,
        zIndex: 2,
        bgcolor: 'background.default',
        display: 'flex',
        justifyContent: 'center',
        py: 0.5,
        height: TABS_HEIGHT,
      }}
    >
      <Tabs
        value={0}
        variant="scrollable"
        scrollButtons={false}
        aria-label="Resources"
        sx={{
          minHeight: 40,
          '& .MuiTabs-indicator': { height: 2 },
          '& .MuiTab-root': {
            minHeight: 40,
            px: '10px',
            py: 1,
            fontWeight: 600,
            fontSize: '0.875rem',
            lineHeight: '24px',
            letterSpacing: '0.4px',
            textTransform: 'uppercase',
            color: 'text.secondary',
            borderBottom: '2px solid',
            borderColor: spiceTokens.borderLight,
          },
          '& .MuiTab-root.Mui-selected': { color: 'text.primary' },
          '& .MuiTab-root.Mui-disabled': { color: 'text.secondary', opacity: 0.6 },
        }}
      >
        {TABS.map((t, i) => (
          <Tab key={t} label={t} disabled={i > 0} title={i > 0 ? 'Not built yet' : undefined} />
        ))}
      </Tabs>
    </Box>
  );
}

// Figma "Search" (1593:50453): a Text Field/Filled with a SearchFilled icon,
// 16px padding, 2px rgba(188,113,0,0.6) underline, placeholder in
// SPICE-Edu-Neutral-A/800.
function SpiceSearch({ value, onChange }) {
  return (
    <InputBase
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder="Search for a Spice"
      inputProps={{ 'aria-label': 'Search for a spice or herb', type: 'search' }}
      startAdornment={<SearchIcon sx={{ color: 'primary.main', mr: 1 }} />}
      sx={{
        width: '100%',
        px: 2,
        py: 2,
        borderBottom: '2px solid rgba(188,113,0,0.6)',
        borderRadius: '4px 4px 0 0',
        fontSize: '1rem',
        letterSpacing: '0.15px',
        '& input': { p: 0, height: 24 },
        '& input::placeholder': { color: spiceTokens.neutralA[800], opacity: 1 },
        '&.Mui-focused': { borderBottomColor: 'primary.main' },
      }}
    />
  );
}

export default function SpiceExplorerLab() {
  const { spiceId } = useParams();
  const navigate = useNavigate();
  const isWide = useMediaQuery((t) => t.breakpoints.up('md'));
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState(allSelected);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [hover, setHover] = useState({ spice: null, anchor: null });
  const hoverTimer = useRef(null);

  const results = useMemo(
    () => SPICES.filter((s) => matchesQuery(s, query) && matchesFilters(s, selected)),
    [query, selected],
  );
  const activeFilters = FILTER_GROUPS.filter((g) => selected[g.key].size !== g.options.length).length;

  const onFilterChange = (key, next) => setSelected((prev) => ({ ...prev, [key]: next }));
  const resetFilters = () => {
    setSelected(allSelected());
    setQuery('');
  };

  // Hover card: mouse only (a tap opens the profile instead), after a short
  // dwell so sweeping across the grid doesn't flash cards.
  const hoverStart = (spice, anchor) => {
    clearTimeout(hoverTimer.current);
    hoverTimer.current = setTimeout(() => setHover({ spice, anchor }), HOVER_DELAY_MS);
  };
  const hoverEnd = () => {
    clearTimeout(hoverTimer.current);
    setHover({ spice: null, anchor: null });
  };

  const openSpice = (spice) => {
    hoverEnd();
    navigate(`/lab/spice-explorer/${spice.id}`);
  };
  const closeSpice = () => navigate('/lab/spice-explorer');

  const filterPanel = <FilterPanel groups={FILTER_GROUPS} selected={selected} onChange={onFilterChange} />;

  return (
    <>
      <ExplorerTabs />
      <Box
        sx={{
          maxWidth: PAGE_MAX_WIDTH,
          mx: 'auto',
          px: 3,
          pt: 3,
          pb: 8,
          display: 'grid',
          gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: `${FILTER_PANEL_WIDTH}px minmax(0, 1fr)` },
          columnGap: 4,
          rowGap: 4,
        }}
      >
        {/* Typography/H4: Vollkorn 40, -2px. #78350f is unbound in the design. */}
        <Typography
          variant="h1"
          sx={{ fontSize: '2.5rem', letterSpacing: '-2px', lineHeight: 1.235, color: '#78350f', alignSelf: 'center' }}
        >
          Spice Explorer
        </Typography>
        <Box sx={{ display: 'flex', gap: 1.5, alignItems: 'center' }}>
          <SpiceSearch value={query} onChange={setQuery} />
          {!isWide && (
            <Button
              variant="outlined"
              startIcon={<TuneIcon />}
              onClick={() => setDrawerOpen(true)}
              sx={{ flexShrink: 0, height: 48 }}
            >
              Filters{activeFilters ? ` (${activeFilters})` : ''}
            </Button>
          )}
        </Box>

        {isWide && (
          <Box
            component="aside"
            aria-label="Filters"
            sx={{
              position: 'sticky',
              top: HEADER_HEIGHT + TABS_HEIGHT + 16,
              alignSelf: 'start',
              maxHeight: `calc(100vh - ${HEADER_HEIGHT + TABS_HEIGHT + 32}px)`,
              overflowY: 'auto',
              borderRadius: '4px',
            }}
          >
            {filterPanel}
          </Box>
        )}

        <Box component="section" aria-label="Spices">
          <Typography role="status" sx={{ color: 'text.secondary', fontSize: '0.875rem', mb: 2 }}>
            {results.length === SPICES.length
              ? `${SPICES.length} spices and herbs`
              : `${results.length} of ${SPICES.length} spices and herbs`}
          </Typography>
          {results.length > 0 ? (
            <Box
              component="ul"
              sx={{
                listStyle: 'none',
                p: 0,
                m: 0,
                display: 'grid',
                gridTemplateColumns: `repeat(auto-fill, minmax(${CARD_MIN_WIDTH}px, 1fr))`,
                columnGap: 3,
                rowGap: 4,
              }}
            >
              {results.map((spice) => (
                <Box component="li" key={spice.id} sx={{ minWidth: 0 }}>
                  <SpiceCard
                    spice={spice}
                    onOpen={openSpice}
                    onHoverStart={isWide ? hoverStart : undefined}
                    onHoverEnd={isWide ? hoverEnd : undefined}
                  />
                </Box>
              ))}
            </Box>
          ) : (
            <Box sx={{ py: 6, textAlign: 'center' }}>
              <Typography sx={{ mb: 2 }}>No spices match these filters.</Typography>
              <Button variant="outlined" onClick={resetFilters}>Clear search and filters</Button>
            </Box>
          )}
        </Box>
      </Box>

      {!isWide && (
        <Drawer anchor="left" open={drawerOpen} onClose={() => setDrawerOpen(false)}>
          <Box sx={{ width: FILTER_PANEL_WIDTH + 16, p: 1 }}>{filterPanel}</Box>
        </Drawer>
      )}

      <SpiceHoverCard spice={hover.spice} anchorEl={hover.anchor} />
      <SpiceDetailDialog spice={spiceId ? SPICES_BY_ID[spiceId] ?? null : null} onClose={closeSpice} />
    </>
  );
}
