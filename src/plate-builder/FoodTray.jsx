import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import ButtonBase from '@mui/material/ButtonBase';
import Chip from '@mui/material/Chip';
import IconButton from '@mui/material/IconButton';
import Link from '@mui/material/Link';
import Paper from '@mui/material/Paper';
import Popover from '@mui/material/Popover';
import Popper from '@mui/material/Popper';
import Typography from '@mui/material/Typography';
import AddIcon from '@mui/icons-material/Add';
import RemoveIcon from '@mui/icons-material/Remove';
import InfoOutlinedIcon from '@mui/icons-material/InfoOutlined';
import { spiceTokens } from '../theme';
import { FOOD_ART } from './art';
import { FOOD_ICONS } from './foodArt.generated';
import PlateNutritionLabel from './PlateNutritionLabel';
import { plateTotals } from './plateBuilderData';
import { servingAmount } from './servingAmount';
import { stepOf, formatQty, servingsLabel } from './portions';

const BORDER_LIGHT = '#e9dbc6'; // Global/borderLight
// A tile whose food is on the plate gets the orange border; while that
// food is hovered (its tile, or the food on the plate) the tile also takes
// a slightly darker warm background (user, 2026-12-16): Theme/Primary/Main
// at 10% over white.
const ON_PLATE_HOVER_BG = '#fcf2ea';

// Game/Food Art: the food's tray icon (scripts/plate-builder-art/, all one
// size), or the food group's placeholder while its icon isn't drawn yet.
export function FoodArt({ category, foodId, size = 48 }) {
  const icon = foodId && FOOD_ICONS[foodId];
  const inner = icon ? size * 0.86 : size * (28 / 48);
  return (
    <Box sx={{ width: size, height: size, borderRadius: '12px', bgcolor: spiceTokens.neutralA[25], display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
      <Box component="img" src={icon ? icon.tray : FOOD_ART[category]} alt="" sx={{ width: inner, height: inner }} />
    </Box>
  );
}

// Two-line clamp that also reserves both lines, so every tile is the same
// height whatever its name or serving length (em-based, so it scales with
// the browser font size). The full text stays in `title`.
const clampSx = (lines) => ({
  display: '-webkit-box',
  WebkitLineClamp: lines,
  WebkitBoxOrient: 'vertical',
  overflow: 'hidden',
  minHeight: `calc(${lines} * 1lh)`,
  textAlign: 'center',
});

const STEP_BTN_SX = { width: 28, height: 28, border: '1px solid', borderColor: spiceTokens.orange[200], bgcolor: 'common.white', '&:hover': { bgcolor: spiceTokens.orange[10] } };

// Game/Tray Tile. Tapping the body adds a serving. Once the food is on the
// plate, the tile's footer turns into a − count + stepper in place (the
// footer slot is the same height either way, so tiles never change size).
// The info button opens the food's Nutrition Facts: a mouse hover previews
// it, a click (or tap, or Enter) opens it as a dismissable popover.
// Testing build (user, 2026-12-16): a food whose icon isn't drawn yet is
// shown but disabled, with "Coming soon" in place of "+ Add", so testers
// never see placeholder art on the plate. It enables itself as soon as
// build.mjs adds the food to FOOD_ICONS.
export const isComingSoon = (food) => !FOOD_ICONS[food.id];

function TrayTile({ food, onPlate, hovered, onAdd, onChange, onInfo, onInfoHover, onInfoLeave }) {
  const bodyRef = useRef(null);
  const comingSoon = isComingSoon(food);
  // The serving label: one serving's size, or once the food is on the
  // plate, the amount that's there ("½ medium ear"), in the active color.
  const serving = servingAmount(food.servingSize, onPlate || 1);
  const step = stepOf(food);
  return (
    <Box
      sx={{
        position: 'relative',
        width: 124,
        flexShrink: 0,
        display: 'flex',
        flexDirection: 'column',
        borderRadius: '12px',
        border: onPlate ? '2px solid' : '1px solid',
        borderColor: onPlate ? 'primary.main' : 'divider',
        bgcolor: onPlate && hovered ? ON_PLATE_HOVER_BG : comingSoon ? spiceTokens.neutralA[25] : 'common.white',
        transition: 'border-color 150ms ease, background-color 150ms ease',
        // Keep the tile the same size whether its border is 1 or 2px.
        m: onPlate ? 0 : '1px',
        overflow: 'hidden',
        '&:hover': comingSoon ? {} : { borderColor: 'primary.main' },
      }}
    >
      <ButtonBase
        ref={bodyRef}
        disabled={comingSoon}
        onClick={() => onAdd(food.id)}
        aria-label={comingSoon
          ? `${food.name}: coming soon`
          : `Add ${food.name}, ${servingAmount(food.servingSize)} per serving${onPlate ? `. ${serving} (${servingsLabel(onPlate)}) on plate` : ''}`}
        sx={{
          // Faded and desaturated, the usual "unavailable" look.
          ...(comingSoon && { opacity: 0.55, filter: 'grayscale(1)' }),
          flex: 1,
          flexDirection: 'column',
          justifyContent: 'flex-start',
          gap: '6px',
          px: 1,
          pt: 1.5,
          pb: 1,
          '&:focus-visible': { outline: '2px solid', outlineColor: 'primary.main', outlineOffset: -2, borderRadius: '10px' },
        }}
      >
        <FoodArt category={food.category} foodId={food.id} size={56} />
        <Typography title={food.name} sx={{ fontSize: '0.875rem', fontWeight: 500, lineHeight: 1.57, letterSpacing: '0.1px', ...clampSx(2) }}>
          {food.name}
        </Typography>
        <Typography
          variant="caption"
          title={serving}
          sx={{
            color: onPlate ? spiceTokens.orange[900] : 'text.secondary',
            fontWeight: onPlate ? 600 : 400,
            lineHeight: 1.5,
            transition: 'color 150ms ease',
            ...clampSx(2),
          }}
        >
          {serving}
        </Typography>
        {!onPlate && !comingSoon && (
          <Box aria-hidden sx={{ height: 32, display: 'flex', alignItems: 'center', gap: 0.25, color: 'primary.main', fontSize: '0.8125rem', fontWeight: 500 }}>
            <AddIcon sx={{ fontSize: 16 }} /> Add
          </Box>
        )}
        {comingSoon && (
          <Box aria-hidden sx={{ height: 32, display: 'flex', alignItems: 'center', color: 'text.secondary', fontSize: '0.75rem', fontWeight: 600, letterSpacing: '0.04em', textTransform: 'uppercase' }}>
            Coming soon
          </Box>
        )}
      </ButtonBase>
      {onPlate > 0 && (
        <Box role="group" aria-label={`${food.name} servings`} sx={{ height: 32, mb: '6px', px: 1, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <IconButton
            size="small"
            aria-label={onPlate <= step ? `Take ${food.name} off the plate` : `${step === 1 ? 'One' : 'Half a serving'} less ${food.name}`}
            onClick={() => {
              // The stepper disappears at 0, so hand focus back to the tile.
              if (onPlate <= step) bodyRef.current?.focus();
              onChange(food.id, -1);
            }}
            sx={STEP_BTN_SX}
          >
            <RemoveIcon sx={{ fontSize: 16 }} />
          </IconButton>
          <Typography aria-live="polite" sx={{ fontSize: '0.875rem', fontWeight: 500, color: spiceTokens.orange[900] }}>
            {formatQty(onPlate)}<Box component="span" sx={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0 0 0 0)' }}> on plate</Box>
          </Typography>
          <IconButton size="small" aria-label={`${step === 1 ? 'One' : 'Half a serving'} more ${food.name}`} onClick={() => onChange(food.id, 1)} sx={STEP_BTN_SX}>
            <AddIcon sx={{ fontSize: 16 }} />
          </IconButton>
        </Box>
      )}
      {!comingSoon && (
      <IconButton
        size="small"
        aria-label={`Nutrition facts for ${food.name}`}
        aria-haspopup="dialog"
        onClick={(e) => onInfo(food, e.currentTarget)}
        // Mouse only: a touch "hover" would flash the preview before the tap.
        onPointerEnter={(e) => e.pointerType === 'mouse' && onInfoHover(food, e.currentTarget)}
        onPointerLeave={(e) => e.pointerType === 'mouse' && onInfoLeave()}
        sx={{ position: 'absolute', top: 4, right: 4, p: '4px', color: 'text.secondary', '&:hover': { color: 'primary.main' } }}
      >
        <InfoOutlinedIcon sx={{ fontSize: 18 }} />
      </IconButton>
      )}
    </Box>
  );
}

const PART_LABEL = [['carbsPct', 'Carbs'], ['proteinPct', 'Protein'], ['fatPct', 'Fat']];

// The info card: one serving's Nutrition Facts (same label as the plate's,
// minus the Target column), its calorie split, and where the numbers came
// from. Level 1 foods carry a USDA FoodData Central id; Level 2's values
// are the Make prototype's and have none.
export function FoodInfoCard({ food, foods }) {
  const totals = plateTotals({ [food.id]: 1 }, foods);
  const hasMacros = totals.carbsPct + totals.proteinPct + totals.fatPct > 0;
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.25 }}>
      <Box>
        <Typography component="h2" sx={{ fontSize: '1rem', fontWeight: 500, lineHeight: 1.5 }}>{food.name}</Typography>
        <Typography variant="caption" color="text.secondary">
          One serving: {servingAmount(food.servingSize)}{food.grams ? ` (${food.grams} g)` : ''}
        </Typography>
      </Box>
      <PlateNutritionLabel totals={totals} subtitle="1 serving" amountLabel="Amount per serving" />
      {hasMacros && (
        <Typography variant="caption" component="p" sx={{ lineHeight: 1.5 }}>
          <Box component="span" sx={{ fontWeight: 500 }}>Share of calories:</Box>{' '}
          {PART_LABEL.map(([k, l]) => `${l} ${Math.round(totals[k])}%`).join(' · ')}
        </Typography>
      )}
      <Typography variant="caption" color="text.secondary" component="p" sx={{ lineHeight: 1.5 }}>
        {food.fdcId ? (
          <>
            Source:{' '}
            <Link href={`https://fdc.nal.usda.gov/food-details/${food.fdcId}/nutrients`} target="_blank" rel="noopener noreferrer">
              USDA FoodData Central #{food.fdcId}
            </Link>
          </>
        ) : (
          'Source: the Figma Make prototype (not yet reviewed).'
        )}
      </Typography>
    </Box>
  );
}

const scrollRowSx = {
  display: 'flex',
  overflowX: 'auto',
  scrollbarWidth: 'thin',
  scrollbarColor: `${spiceTokens.neutralB[200]} transparent`,
};

// On my plate, before anything is added: fills the tray body (the same
// height as Food options), a dashed "empty slot" outline with a small empty
// plate, one line of help, and a way back to the foods.
function EmptyPlateState({ onBrowse }) {
  return (
    <Box
      sx={{
        flex: 1, minHeight: 120, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 1,
        border: '1.5px dashed', borderColor: BORDER_LIGHT, borderRadius: '12px', bgcolor: 'rgba(255,255,255,0.5)', px: 2, py: 2, textAlign: 'center',
      }}
    >
      <Box aria-hidden sx={{ width: 44, height: 44, borderRadius: '50%', border: '2px solid', borderColor: BORDER_LIGHT, bgcolor: 'common.white', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <Box sx={{ width: 28, height: 28, borderRadius: '50%', border: '1.5px solid', borderColor: BORDER_LIGHT }} />
      </Box>
      <Typography sx={{ fontSize: '0.9375rem', fontWeight: 500 }}>Your plate is empty</Typography>
      <Typography variant="body2" color="text.secondary" sx={{ maxWidth: 320 }}>
        Foods you add show up here, so you can change servings in one place.
      </Typography>
      <Button size="small" onClick={onBrowse} sx={{ textTransform: 'none', mt: 0.25 }}>Browse food options</Button>
    </Box>
  );
}

// The bottom food tray: a "Food options" / "On my plate" switch, category
// filter chips, and a sideways-scrolling row of foods. `foods` and
// `categories` are the current level's. "On my plate" shows the same tray
// tiles (same steppers, same info button) for just the foods on the plate,
// in the order they were added, so the two views always agree.
// `hoverId` / `onHover(id | null)`: the food hovered or focused, here or on
// the plate. A card on the plate shows it with a darker background, and
// the plate outlines that food (PlateView's `highlightId`).
export default function FoodTray({ plate, onAdd, onChange, foods: allFoods, categories, hoverId = null, onHover = () => {} }) {
  const [category, setCategory] = useState('all');
  const [view, setView] = useState('all'); // 'all' | 'plate'
  const [info, setInfo] = useState(null); // clicked: { food, anchor }
  const [peek, setPeek] = useState(null); // hovered: { food, anchor }
  // A short close delay lets the pointer cross from the button into the
  // preview (to reach the USDA link) without it vanishing.
  const closeTimer = useRef(null);
  const cancelClose = () => clearTimeout(closeTimer.current);
  const closeSoon = () => {
    cancelClose();
    closeTimer.current = setTimeout(() => setPeek(null), 150);
  };
  useEffect(() => cancelClose, []);
  // Switching tabs unmounts the hovered card without a mouseleave.
  useEffect(() => { onHover(null); }, [view, category, onHover]);
  const onPlateIds = Object.keys(plate).filter((id) => plate[id] > 0);
  const foods = view === 'plate'
    ? onPlateIds.map((id) => allFoods.find((f) => f.id === id)).filter(Boolean)
    : (category === 'all' ? allFoods : allFoods.filter((f) => f.category === category))
      // Coming-soon foods go after the playable ones (a stable sort keeps each group's order).
      .slice().sort((a, b) => isComingSoon(a) - isComingSoon(b));
  const chips = [{ id: 'all', label: 'All' }, ...categories];
  const VIEWS = [['all', 'Food options'], ['plate', `On my plate${onPlateIds.length ? ` (${onPlateIds.length})` : ''}`]];
  // The tray keeps one height across both tabs (user, 2026-12-15): the body
  // under the tabs is measured in Food options (filter chips + tile row)
  // and that height is held in On my plate, empty or not.
  const bodyRef = useRef(null);
  const [bodyH, setBodyH] = useState(null);
  useLayoutEffect(() => {
    if (view !== 'all' || !bodyRef.current) return undefined;
    const el = bodyRef.current;
    const measure = () => setBodyH(el.offsetHeight);
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [view]);

  return (
    <Box sx={{ bgcolor: spiceTokens.neutralA[25], borderRadius: 2, px: 1.5, pt: 1.25, pb: 1.5, display: 'flex', flexDirection: 'column', gap: 1.25, minWidth: 0 }}>
      <Box role="tablist" aria-label="Food tray view" sx={{ display: 'flex', gap: 2, borderBottom: `1px solid ${BORDER_LIGHT}` }}>
        {VIEWS.map(([id, label]) => {
          const selected = view === id;
          return (
            <ButtonBase
              key={id}
              role="tab"
              aria-selected={selected}
              onClick={() => setView(id)}
              sx={{
                pb: 0.75, mb: '-1px', fontSize: '0.875rem', fontWeight: 500,
                color: selected ? 'primary.main' : 'text.secondary',
                borderBottom: '2px solid', borderColor: selected ? 'primary.main' : 'transparent',
                '&:focus-visible': { outline: '2px solid', outlineColor: 'primary.main', outlineOffset: 2 },
              }}
            >
              {label}
            </ButtonBase>
          );
        })}
      </Box>
      <Box ref={bodyRef} sx={{ display: 'flex', flexDirection: 'column', gap: 1.25, minWidth: 0, ...(view === 'plate' && bodyH && { minHeight: bodyH }) }}>
      {view === 'all' && (
      <Box role="group" aria-label="Filter foods by group" sx={{ ...scrollRowSx, gap: 1, pb: 0.25 }}>
        {chips.map((c) => {
          const selected = c.id === category;
          return (
            <Chip
              key={c.id}
              label={c.label}
              variant="outlined"
              size="small"
              clickable
              aria-pressed={selected}
              onClick={() => setCategory(c.id)}
              sx={{
                flexShrink: 0,
                bgcolor: 'common.white',
                borderColor: selected ? 'primary.main' : BORDER_LIGHT,
                color: selected ? 'primary.main' : 'text.primary',
                fontSize: '0.8125rem',
              }}
            />
          );
        })}
      </Box>
      )}
      {view === 'plate' && foods.length === 0 && <EmptyPlateState onBrowse={() => setView('all')} />}
      <Box role="list" aria-label={view === 'plate' ? 'Foods on my plate' : 'Foods'} sx={{ ...scrollRowSx, gap: 1.25, pb: 0.75, ...(foods.length === 0 && { display: 'none' }) }}>
        {foods.map((f) => (
          <Box
            role="listitem"
            key={f.id}
            sx={{ display: 'flex' }}
            onMouseEnter={() => onHover(f.id)}
            onMouseLeave={() => onHover(null)}
            onFocus={() => onHover(f.id)}
            onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) onHover(null); }}
          >
            <TrayTile food={f} onPlate={plate[f.id] || 0} hovered={hoverId === f.id} onAdd={onAdd} onChange={onChange} onInfo={(food, anchor) => {
                cancelClose();
                setPeek(null);
                setInfo({ food, anchor });
              }}
              onInfoHover={(food, anchor) => {
                cancelClose();
                if (!info) setPeek({ food, anchor });
              }}
              onInfoLeave={closeSoon}
            />
          </Box>
        ))}
      </Box>
      </Box>
      <Popover
        open={Boolean(info)}
        anchorEl={info?.anchor}
        onClose={() => setInfo(null)}
        anchorOrigin={{ vertical: 'top', horizontal: 'center' }}
        transformOrigin={{ vertical: 'bottom', horizontal: 'center' }}
        slotProps={{ paper: { role: 'dialog', 'aria-label': info ? `Nutrition facts for ${info.food.name}` : undefined, sx: { p: 2, width: 280, maxWidth: 'calc(100vw - 32px)', borderRadius: 2 } } }}
      >
        {info && <FoodInfoCard food={info.food} foods={allFoods} />}
      </Popover>
      {/* Hover preview: a Popper (no backdrop, no focus trap) with the same
          card, so it can open and close under the mouse without flicker. */}
      <Popper
        open={Boolean(peek) && !info}
        anchorEl={peek?.anchor}
        placement="top"
        modifiers={[{ name: 'offset', options: { offset: [0, 8] } }, { name: 'preventOverflow', options: { padding: 16 } }]}
        sx={{ zIndex: (t) => t.zIndex.tooltip }}
      >
        <Paper
          elevation={8}
          onMouseEnter={cancelClose}
          onMouseLeave={closeSoon}
          sx={{ p: 2, width: 280, maxWidth: 'calc(100vw - 32px)', borderRadius: 2 }}
        >
          {peek && <FoodInfoCard food={peek.food} foods={allFoods} />}
        </Paper>
      </Popper>
    </Box>
  );
}
