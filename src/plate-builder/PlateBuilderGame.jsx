import { useMemo, useState } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Collapse from '@mui/material/Collapse';
import IconButton from '@mui/material/IconButton';
import Popover from '@mui/material/Popover';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';
import AddIcon from '@mui/icons-material/Add';
import RemoveIcon from '@mui/icons-material/Remove';
import InfoOutlinedIcon from '@mui/icons-material/InfoOutlined';
import LightbulbOutlinedIcon from '@mui/icons-material/LightbulbOutlined';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import CloseIcon from '@mui/icons-material/Close';
import DeleteOutlinedIcon from '@mui/icons-material/DeleteOutlined';
import UndoIcon from '@mui/icons-material/Undo';
import { spiceTokens } from '../theme';
import PlateView from './PlateView';
import TargetsWindow from './TargetsWindow';
import FoodTray, { FoodInfoCard } from './FoodTray';
import { ALL_CHALLENGES, KCAL_PER_GRAM, foodById, plateTotals, servingCount } from './plateBuilderData';
import { stepOf, servingsLabel } from './portions';
import { servingAmount } from './servingAmount';

// "Challenge 1 of 3" progress pips for the current level: the current one
// is a 24px bar.
function ProgressPips({ level, index, completed }) {
  return (
    <Box sx={{ display: 'flex', gap: '6px' }} aria-hidden>
      {level.challenges.map((c, i) => (
        <Box
          key={c.id}
          sx={{
            height: 8,
            width: i === index ? 24 : 8,
            borderRadius: '4px',
            bgcolor: i === index ? 'primary.main' : completed.has(c.id) ? spiceTokens.secondaryGreen : 'divider',
          }}
        />
      ))}
    </Box>
  );
}

// The band across the top of the game panel (user, 2026-12-15): navigation
// within this level only (back to the challenge list, where you are in the
// level), kept apart from the chapter footer's navigation at the bottom.
export function GameNavBand({ challenge, completed, onExit, width, padX }) {
  const { level, levelIndex } = challenge;
  return (
    <Box component="nav" aria-label="Plate Builder Game" sx={{ flexShrink: 0, bgcolor: spiceTokens.neutralA[25], borderBottom: '1px solid', borderColor: 'divider' }}>
      <Box sx={{ width, maxWidth: '100%', mx: 'auto', px: padX, minHeight: 48, display: 'flex', alignItems: 'center', gap: 2, flexWrap: 'wrap' }}>
        <Button
          size="small"
          startIcon={<ArrowBackIcon />}
          onClick={onExit}
          sx={{ ml: -1, textTransform: 'none', color: 'text.secondary', '&:hover': { color: 'primary.main' } }}
        >
          All challenges
        </Button>
        <Box sx={{ flex: 1 }} />
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25 }}>
          <Typography variant="h6" component="p" sx={{ color: spiceTokens.orange[900], fontSize: '0.75rem' }}>
            Level {level.number} · Challenge {levelIndex + 1} of {level.challenges.length}
          </Typography>
          <ProgressPips level={level} index={levelIndex} completed={completed} />
        </Box>
      </Box>
    </Box>
  );
}

// D3/D4: one challenge. `index` is into ALL_CHALLENGES (every level). `contentWidth` is the reading column's measured
// width; the plate shrinks from 260 to 196px below ~720px (the 900px-window
// design) and the stage stacks on very narrow panes.
export default function PlateBuilderGame({ index, plate, setPlate, onSubmit, onShowBrief, contentWidth }) {
  const challenge = ALL_CHALLENGES[index];
  const { level } = challenge;
  const isMeal = Boolean(challenge.goal); // Level 1 scenario vs Level 2 condition
  const totals = useMemo(() => plateTotals(plate, level.foods), [plate, level.foods]);
  const servings = servingCount(plate);
  const [hintsOpen, setHintsOpen] = useState(false); // inline panel, so the tip stays visible while building
  const [cleared, setCleared] = useState(null); // the plate just cleared, for Undo
  const [portion, setPortion] = useState(null); // { id, anchor }
  const [portionInfo, setPortionInfo] = useState(false); // Nutrition Facts shown in the portion popover

  // Steps are 1 serving, or ½ for foods people routinely split (portions.js).
  // ½-step foods go on as ½ (one bagel half, half an ear of corn: user,
  // 2026-12-15); every tap or + adds one step.
  const stepFor = (id) => stepOf(foodById(id, level.foods));
  // The food under the pointer (or focus), on the plate or in the tray:
  // outlined on the plate, and its tray card darkens while it's on the plate.
  const [hoverId, setHoverId] = useState(null);
  const add = (id) => { setCleared(null); setPlate((p) => ({ ...p, [id]: (p[id] || 0) + stepFor(id) })); };
  const clearPlate = () => { setCleared(plate); setPlate({}); };
  const undoClear = () => { setPlate(cleared); setCleared(null); };
  // `steps` is how many steps to move (±1); `remove` takes the food off.
  const change = (id, steps) =>
    setPlate((p) => {
      const qty = (p[id] || 0) + steps * stepFor(id);
      const next = { ...p };
      if (qty <= 0) delete next[id];
      else next[id] = qty;
      return next;
    });

  const stacked = contentWidth && contentWidth < 520;
  const plateSize = contentWidth >= 720 ? 260 : 196;
  const portionFood = portion && foodById(portion.id, level.foods);
  const portionQty = portion ? plate[portion.id] || 0 : 0;

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.75 }}>
      {/* Challenge header: title with Hints, description, inline hints panel. The back link and progress live in GameNavBand. */}
      <Box>
        {/* Title, with an info button that reopens the challenge brief (its
            targets), then Hints on the right. The brief's story paragraph
            isn't repeated here (user, 2026-12-15: the targets are what matter). */}
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, pb: 1 }}>
          <Box sx={{ flex: 1, minWidth: 0, display: 'flex', alignItems: 'center', gap: 0.5 }}>
            <Typography variant="h2" component="h1" sx={{ minWidth: 0 }}>
              {isMeal ? challenge.name : `${challenge.name} plate`}
            </Typography>
            {onShowBrief && (
              <IconButton
                size="small"
                aria-label="Challenge brief"
                aria-haspopup="dialog"
                onClick={onShowBrief}
                sx={{ color: 'text.secondary', '&:hover': { color: 'primary.main' } }}
              >
                <InfoOutlinedIcon sx={{ fontSize: 22 }} />
              </IconButton>
            )}
          </Box>
          <Button
            variant={hintsOpen ? 'contained' : 'outlined'}
            disableElevation
            startIcon={<LightbulbOutlinedIcon />}
            onClick={() => setHintsOpen((v) => !v)}
            aria-expanded={hintsOpen}
            aria-controls="plate-hints"
            sx={{ flexShrink: 0, textTransform: 'none' }}
          >
            {isMeal ? 'Helpful tip' : 'Hints'}
          </Button>
        </Box>

        {/* Hints: Level 1's Helpful Tip, or the Make's "Healthy Hints". Inline, not a popover, so it stays open while you build. */}
        <Collapse in={hintsOpen} unmountOnExit>
          <Box
            id="plate-hints"
            sx={{ position: 'relative', mt: 1.5, p: 2, pr: 5, borderRadius: 2, bgcolor: spiceTokens.orange[25], border: '1px solid', borderColor: spiceTokens.orange[200] }}
          >
            <IconButton
              size="small"
              aria-label="Close hints"
              onClick={() => setHintsOpen(false)}
              sx={{ position: 'absolute', top: 8, right: 8 }}
            >
              <CloseIcon fontSize="small" />
            </IconButton>
            {isMeal ? (
              <>
                <Typography variant="h6" component="h2" sx={{ color: spiceTokens.orange[900], mb: 0.75 }}>Helpful tip</Typography>
                <Typography variant="body2" sx={{ mb: 1 }}>{challenge.tip}</Typography>
                <Typography variant="caption" color="text.secondary" component="p">
                  The Proportion row shows how your plate&apos;s calories split between carbohydrates, protein and fat,
                  counting {KCAL_PER_GRAM.carbs} calories per gram of carbohydrate or protein and {KCAL_PER_GRAM.fat} per
                  gram of fat. It&apos;s most useful once your plate has a few foods on it.
                </Typography>
              </>
            ) : (
              <>
                <Typography variant="h6" component="h2" sx={{ color: spiceTokens.orange[900], mb: 0.75 }}>Hints</Typography>
                <Typography variant="body2" sx={{ mb: 1 }}>{challenge.description}</Typography>
                <Box component="ul" sx={{ m: 0, pl: 2.5, display: 'flex', flexDirection: 'column', gap: 0.5 }}>
                  {challenge.tips.map((t) => (
                    <Typography component="li" variant="body2" key={t}>{t}</Typography>
                  ))}
                </Box>
              </>
            )}
          </Box>
        </Collapse>
      </Box>

      {/* Stage: plate beside the targets window */}
      <Box sx={{ display: 'flex', flexDirection: stacked ? 'column' : 'row', alignItems: 'center', gap: stacked ? 2 : 5 }}>
        <PlateView
          size={stacked ? 220 : plateSize}
          plate={plate}
          foods={level.foods}
          emptyHint="Tap a food below to add it"
          onPortionClick={(id, anchor) => { setPortion({ id, anchor }); setPortionInfo(false); }}
          highlightId={plate[hoverId] > 0 ? hoverId : null}
          onHover={setHoverId}
        />
        <Box sx={{ width: stacked ? '100%' : 'auto', flex: stacked ? 'none' : 1, minWidth: 0, display: 'flex' }}>
          <TargetsWindow challenge={challenge} totals={totals} servings={servings} />
        </Box>
      </Box>

      <FoodTray plate={plate} onAdd={add} onChange={change} foods={level.foods} categories={level.categories} hoverId={hoverId} onHover={setHoverId} />

      {/* Bottom bar: clear (with undo) on the left, Submit on the right, under the tray where the plate is built. */}
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, flexWrap: 'wrap', pt: 1 }}>
        {cleared && servings === 0 ? (
          <Button startIcon={<UndoIcon />} onClick={undoClear} sx={{ textTransform: 'none' }}>
            Undo Clear
          </Button>
        ) : (
          <Button
            color="inherit"
            startIcon={<DeleteOutlinedIcon />}
            onClick={clearPlate}
            disabled={servings === 0}
            sx={{ textTransform: 'none', color: 'text.secondary' }}
          >
            Clear Plate
          </Button>
        )}
        <Box sx={{ flex: 1 }} />
        {/* Empty plate: Submit looks disabled but stays focusable, and the
            reason only shows on hover, focus or tap (a tooltip), so it
            doesn't compete with the game for attention. */}
        <Tooltip title={servings === 0 ? 'Add at least one food to submit' : ''} arrow describeChild placement="top" enterTouchDelay={0}>
          <Button
            variant="contained"
            size="large"
            disableElevation
            aria-disabled={servings === 0}
            onClick={servings === 0 ? undefined : onSubmit}
            sx={servings === 0 ? { bgcolor: 'action.disabledBackground', color: 'action.disabled', cursor: 'not-allowed', '&:hover': { bgcolor: 'action.disabledBackground' } } : undefined}
          >
            Submit Plate
          </Button>
        </Tooltip>
      </Box>

      {/* Tapping a portion on the plate: change servings or take it off. */}
      <Popover
        open={Boolean(portion) && portionQty > 0}
        anchorEl={portion?.anchor}
        onClose={() => { setPortion(null); setPortionInfo(false); }}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
        transformOrigin={{ vertical: 'top', horizontal: 'center' }}
        slotProps={{ paper: { sx: { p: 2, borderRadius: 2, minWidth: 220, ...(portionInfo && { width: 280 }), maxWidth: 'calc(100vw - 32px)' } } }}
      >
        {portionFood && (
          <>
            {/* Same info button as the tray tiles: shows this food's Nutrition Facts. */}
            <IconButton
              size="small"
              aria-label={`Nutrition facts for ${portionFood.name}`}
              aria-expanded={portionInfo}
              onClick={() => setPortionInfo((v) => !v)}
              sx={{ position: 'absolute', top: 6, right: 6, p: '4px', color: portionInfo ? 'primary.main' : 'text.secondary', '&:hover': { color: 'primary.main' } }}
            >
              <InfoOutlinedIcon sx={{ fontSize: 18 }} />
            </IconButton>
            <Typography sx={{ fontSize: '0.875rem', fontWeight: 500, pr: 3 }}>{portionFood.name}</Typography>
            <Typography variant="caption" component="p" sx={{ color: spiceTokens.orange[900], fontWeight: 600 }} aria-live="polite">
              {servingAmount(portionFood.servingSize, portionQty)} on your plate
            </Typography>
            <Typography variant="caption" component="p" color="text.secondary">{servingAmount(portionFood.servingSize)} per serving</Typography>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mt: 1.5 }}>
              <IconButton size="small" aria-label={`${stepFor(portionFood.id) === 1 ? 'One' : 'Half a serving'} less ${portionFood.name}`} onClick={() => change(portionFood.id, -1)} sx={{ border: '1px solid', borderColor: 'divider' }}>
                <RemoveIcon fontSize="small" />
              </IconButton>
              <Typography sx={{ minWidth: 88, textAlign: 'center', fontSize: '0.875rem' }} aria-live="polite">
                {servingsLabel(portionQty)}
              </Typography>
              <IconButton size="small" aria-label={`${stepFor(portionFood.id) === 1 ? 'One' : 'Half a serving'} more ${portionFood.name}`} onClick={() => change(portionFood.id, 1)} sx={{ border: '1px solid', borderColor: 'divider' }}>
                <AddIcon fontSize="small" />
              </IconButton>
            </Box>
            <Button
              size="small"
              color="error"
              onClick={() => {
                setPlate((p) => { const next = { ...p }; delete next[portionFood.id]; return next; });
                setPortion(null);
                setPortionInfo(false);
              }}
              sx={{ mt: 1, px: 0 }}
            >
              Take it off the plate
            </Button>
            {portionInfo && (
              <Box sx={{ mt: 1.5, pt: 1.5, borderTop: '1px solid', borderColor: 'divider' }}>
                <FoodInfoCard food={portionFood} foods={level.foods} />
              </Box>
            )}
          </>
        )}
      </Popover>
    </Box>
  );
}
