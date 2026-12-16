import { useId } from 'react';
import Box from '@mui/material/Box';
import ButtonBase from '@mui/material/ButtonBase';
import Typography from '@mui/material/Typography';
import { FOOD_ART, PLATE_ART, PORTION_ART } from './art';
import { FOOD_ICONS } from './foodArt.generated';
import { layoutPlate, visiblePart } from './plateLayout';
import { formatQty, servingsLabel } from './portions';

// Game/Plate Base + Game/Plate Portion. The plate is ~25 cm seen from above.
// Each food is ONE group that grows with its servings the way the real food
// piles up (a bigger mound, more pieces in the cluster, another fillet beside
// the first), placed in its plate-method zone. Layout: plateLayout.js; plan:
// docs/plate-builder-portion-scaling.md.
//
// The rim SVG is 332px for a 300px plate (shadow bleed): inset -4% / -5.33% / -6.67% / -5.33%.
// The well is a 244px circle centred in the 300px plate.
// `foods` is the level's food list (plate ids are only unique within a level).
const MOVE = 'left 220ms ease, top 220ms ease, width 220ms ease, height 220ms ease, transform 220ms ease';
const NO_MOTION = { '@media (prefers-reduced-motion: reduce)': { transition: 'none', animation: 'none' } };

// Hover outline on a food on the plate, so it reads as tappable (user,
// 2026-12-16). It follows the art's own contour, not a box, stands a few
// px off the art's edge, and sits ABOVE every other food, even where this
// one is partly covered. So it isn't drawn on the food itself: an overlay
// layer on top of all the foods redraws the hovered food's art through an
// SVG filter (RingFilter) that keeps only a ring around its shape: the
// alpha dilated by GAP + LINE, minus the alpha dilated by GAP, filled with
// Theme/Primary/Main. The serving badge isn't outlined.
// `highlightId`: the food hovered or focused anywhere (here, or its tray
// card), so the outline shows from either side. `onHover(id | null)`
// reports hovers here.
// About 4px of gap, then a 2.5px line (tuned in RingFilter).
const RING_COLOR = '#de7a2d';
const hoverHandlers = (id, onHover) => ({
  onMouseEnter: () => onHover(id),
  onMouseLeave: () => onHover(null),
  onFocus: () => onHover(id),
  onBlur: () => onHover(null),
});

// The ring: grow the art's shape by GAP and by GAP + LINE, keep what's
// between, fill it with the color. Growing is done by blurring and then
// cutting at a low alpha (a round, antialiased growth); feMorphology's
// square kernel stair-steps every diagonal. Cuts on a blurred straight
// edge: alpha at distance d is ½·erfc(d / σ√2), so with σ = 4, d = 6.5
// sits at ≈ 0.052 and d = 4 at ≈ 0.159; each slope makes the edge well
// under 1px wide there, so the line reads crisp. The first blur-and-cut smooths the art itself (a rice
// mound's grainy edge, a soft shadow), which would make the ring ragged.
function RingFilter({ id }) {
  return (
    <svg width="0" height="0" aria-hidden style={{ position: 'absolute' }}>
      <filter id={id} x="-50%" y="-50%" width="200%" height="200%" colorInterpolationFilters="sRGB">
        <feGaussianBlur in="SourceAlpha" stdDeviation="2" result="soft" />
        <feComponentTransfer in="soft" result="shape">
          <feFuncA type="linear" slope="5" intercept="-2" />
        </feComponentTransfer>
        <feGaussianBlur in="shape" stdDeviation="4" result="spread" />
        <feComponentTransfer in="spread" result="outer">
          <feFuncA type="linear" slope="55" intercept="-2.36" />
        </feComponentTransfer>
        <feComponentTransfer in="spread" result="inner">
          <feFuncA type="linear" slope="24" intercept="-3.32" />
        </feComponentTransfer>
        <feComposite in="outer" in2="inner" operator="out" result="ring" />
        <feFlood floodColor={RING_COLOR} />
        <feComposite in2="ring" operator="in" />
      </filter>
    </svg>
  );
}

// A group's pieces: the copies' own box, centred in the group's box and
// tilted to follow the rim. Shared by the food itself and its outline.
function GroupArt({ g, size, src, sx }) {
  const bw = g.cw;
  const bh = g.ch;
  return (
    <Box
      aria-hidden
      sx={{
        position: 'absolute',
        left: ((g.w - bw) / 2) * size,
        top: ((g.h - bh) / 2) * size,
        width: bw * size,
        height: bh * size,
        rotate: `${g.spin}deg`,
        ...sx,
      }}
    >
      {g.copies.map((c, i) => {
        const { cx, cy, vw, vh } = visiblePart(c);
        return (
          <Box
            key={i}
            sx={{
              position: 'absolute',
              left: (bw / 2 + cx - vw / 2) * size,
              top: (bh / 2 + cy - vh / 2) * size,
              width: vw * size,
              height: vh * size,
              transform: `rotate(${c.rot}deg)`,
              overflow: c.half ? 'hidden' : 'visible',
              // The cut end of a ½ long item (half an ear of corn).
              ...(c.half && { [c.w >= c.h ? 'borderRight' : 'borderBottom']: `${Math.max(1, size * 0.005)}px solid #2D2B29` }),
            }}
          >
            <Box component="img" src={c.src || src} alt="" sx={{ position: 'absolute', left: 0, top: 0, width: c.w * size, height: c.h * size, display: 'block' }} />
          </Box>
        );
      })}
    </Box>
  );
}

const groupBoxSx = (g, size, rounded) => ({
  position: 'absolute',
  left: (g.x - g.w / 2) * size,
  top: (g.y - g.h / 2) * size,
  width: g.w * size,
  height: g.h * size,
  transform: `rotate(${g.rot}deg)`,
  transition: MOVE,
  borderRadius: rounded ? '20%' : '50%',
  ...NO_MOTION,
});

export default function PlateView({ size, plate, foods, onPortionClick, emptyHint, highlightId, onHover = () => {} }) {
  const { groups, drinks } = layoutPlate(plate, foods);
  const ringId = `pb-ring-${useId().replace(/:/g, '')}`;
  const lit = groups.find((g) => g.id === highlightId);

  return (
    <Box sx={{ position: 'relative', width: size, height: size, flexShrink: 0 }}>
      <Box
        component="img"
        src={PLATE_ART.rim}
        alt=""
        sx={{ position: 'absolute', left: '-5.33%', top: '-4%', width: '110.67%', height: '110.67%', display: 'block' }}
      />
      <Box
        component="img"
        src={PLATE_ART.well}
        alt=""
        sx={{ position: 'absolute', left: `${(28 / 300) * 100}%`, top: `${(28 / 300) * 100}%`, width: `${(244 / 300) * 100}%`, height: `${(244 / 300) * 100}%`, display: 'block' }}
      />

      {groups.length === 0 && drinks.length === 0 && emptyHint && (
        <Typography
          variant="caption"
          color="text.secondary"
          sx={{ position: 'absolute', inset: '30%', display: 'flex', alignItems: 'center', justifyContent: 'center', textAlign: 'center' }}
        >
          {emptyHint}
        </Typography>
      )}

      {groups.map((g) => {
        const icon = FOOD_ICONS[g.id];
        const src = icon ? icon.plate : PORTION_ART[g.food.category];
        const sx = groupBoxSx(g, size, Boolean(icon));
        // Keyed on the serving count so each change replays a small "grow"
        // pulse: a mound only gets ~30% wider per serving, and without it
        // a press can look like it did nothing.
        const body = (
          <GroupArt
            key={g.qty}
            g={g}
            size={size}
            src={src}
            sx={{
              animation: 'plateGrow 260ms ease-out',
              '@keyframes plateGrow': { '0%': { transform: 'scale(0.94)' }, '60%': { transform: 'scale(1.04)' }, '100%': { transform: 'scale(1)' } },
              ...NO_MOTION,
            }}
          />
        );
        const badge = g.badge && (
          <Box aria-hidden sx={{ position: 'absolute', top: -4, right: -4, px: 0.5, minWidth: 18, height: 18, borderRadius: 9, bgcolor: 'primary.dark', color: '#fff', fontSize: '0.6875rem', fontWeight: 600, lineHeight: '18px', textAlign: 'center', transform: `rotate(${-g.rot}deg)` }}>
            ×{formatQty(g.qty)}
          </Box>
        );
        return onPortionClick ? (
          <ButtonBase
            key={g.id}
            onClick={(e) => onPortionClick(g.id, e.currentTarget)}
            aria-label={`${g.food.name}, ${servingsLabel(g.qty)} on your plate. Change servings or remove`}
            {...hoverHandlers(g.id, onHover)}
            sx={sx}
          >
            {body}
            {badge}
          </ButtonBase>
        ) : (
          <Box key={g.id} sx={sx} aria-hidden>
            {body}
            {badge}
          </Box>
        );
      })}

      {/* The outline layer: above every food, never takes the pointer. */}
      {onPortionClick && <RingFilter id={ringId} />}
      {/* Keyed on the food: one element per hovered food, so moving the
          pointer to another food swaps the outline instantly instead of
          sliding it there with the groups' MOVE transition. The transition
          still applies while it stays on one food (it follows that food if
          a serving change moves it). */}
      {lit && (
        <Box key={lit.id} aria-hidden sx={{ ...groupBoxSx(lit, size, true), pointerEvents: 'none', zIndex: 1, filter: `url(#${ringId})` }}>
          <GroupArt g={lit} size={size} src={FOOD_ICONS[lit.id] ? FOOD_ICONS[lit.id].plate : PORTION_ART[lit.food.category]} />
        </Box>
      )}

      {drinks.length > 0 && (
        <DrinkCaddy size={size} drinks={drinks} onPortionClick={onPortionClick} highlightId={highlightId} onHover={onHover} ringId={ringId} />
      )}
    </Box>
  );
}

// Drinks never go on the plate (user, 2026-12-14). They stack in a small
// caddy in the plate box's top-right corner: each drink's tray icon, even
// smaller than in the tray, with a serving-count badge.
function DrinkCaddy({ size, drinks, onPortionClick, highlightId, onHover, ringId }) {
  const icon = Math.round(size * 0.12);
  return (
    <Box
      sx={{
        position: 'absolute', right: -4, top: -4, display: 'flex', flexDirection: 'column', gap: 0.5,
        p: 0.5, borderRadius: 2, bgcolor: '#F4E7D3', border: '1px solid #E6BF87', boxShadow: '0 1px 2px rgba(45,43,41,0.15)',
      }}
      aria-label="Drinks"
    >
      {drinks.map(({ food, qty }) => {
        const art = FOOD_ICONS[food.id]?.tray ?? FOOD_ART[food.category];
        const inner = (
          <>
            <Box component="img" src={art} alt="" sx={{ width: icon, height: icon, display: 'block' }} />
            {food.id === highlightId && (
              <Box component="img" src={art} alt="" sx={{ position: 'absolute', left: 0, top: 0, width: icon, height: icon, pointerEvents: 'none', filter: `url(#${ringId})` }} />
            )}
            {qty !== 1 && (
              <Box sx={{ position: 'absolute', top: -5, right: -6, minWidth: 16, height: 16, px: 0.5, borderRadius: 8, bgcolor: 'primary.dark', color: '#fff', fontSize: '0.625rem', fontWeight: 600, lineHeight: '16px', textAlign: 'center' }}>
                {formatQty(qty)}
              </Box>
            )}
          </>
        );
        const sx = { position: 'relative', borderRadius: 1, bgcolor: '#FFFDFA' };
        return onPortionClick ? (
          <ButtonBase
            key={food.id}
            onClick={(e) => onPortionClick(food.id, e.currentTarget)}
            aria-label={`${food.name}, ${servingsLabel(qty)}. Change servings or remove`}
            {...hoverHandlers(food.id, onHover)}
            sx={sx}
          >
            {inner}
          </ButtonBase>
        ) : (
          <Box key={food.id} sx={sx} aria-hidden>{inner}</Box>
        );
      })}
    </Box>
  );
}
