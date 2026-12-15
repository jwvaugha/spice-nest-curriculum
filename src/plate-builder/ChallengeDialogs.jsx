import { useEffect, useState } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import Typography from '@mui/material/Typography';
import { spiceTokens } from '../theme';
import { FOOD_ICONS } from './foodArt.generated';
import { GAME_DISCLAIMER_PARAGRAPHS, PROPORTION_PARTS, formatTarget } from './plateBuilderData';

// Both dialogs sit over the game panel only (user, 2026-12-15: "the game page
// with a scrim on it and a modal"): `container` is the panel, and the dialog
// and its scrim are positioned inside it, so the site header and sidebar stay
// visible around it.
const inPanel = (container) => ({
  container,
  disableScrollLock: true,
  sx: { position: 'absolute' },
  slotProps: {
    backdrop: { sx: { position: 'absolute' } },
    paper: { sx: { borderRadius: 3, p: { xs: 3, sm: 4 }, m: 2, maxWidth: 520, width: '100%' } },
  },
});

// One target, big: the label, then its goal range as the headline.
function TargetLine({ label, goal }) {
  return (
    <Box sx={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 2, py: 1, borderBottom: '1px solid', borderColor: 'divider' }}>
      <Typography sx={{ fontSize: '1rem', fontWeight: 500 }}>{label}</Typography>
      <Typography sx={{ fontSize: '1.25rem', fontWeight: 600, color: spiceTokens.orange[900], textAlign: 'right' }}>{goal}</Typography>
    </Box>
  );
}

// The challenge intro: shown over the game every time a challenge starts.
// It names the challenge and lists the targets to aim for, in larger text
// than the targets panel, then "Let's go".
// `reopened`: opened again from the info button beside the game's title, so
// the button returns to the game rather than starting it.
export function ChallengeIntroDialog({ open, challenge, container, onGo, reopened = false }) {
  const { level, levelIndex } = challenge;
  const isMeal = Boolean(challenge.goal);
  const meters = level.nutrients.filter((n) => n.kind !== 'proportion');
  const hasProportion = meters.length !== level.nutrients.length;
  return (
    <Dialog open={open} onClose={onGo} aria-labelledby="challenge-intro-title" {...inPanel(container)}>
      <Typography variant="h6" component="p" sx={{ color: spiceTokens.orange[900], mb: 0.5 }}>
        Level {level.number} · Challenge {levelIndex + 1} of {level.challenges.length}
      </Typography>
      <Typography id="challenge-intro-title" variant="h2" component="h2" sx={{ mb: 1.5 }}>
        {isMeal ? challenge.name : `${challenge.name} plate`}
      </Typography>
      <Typography variant="body1" sx={{ mb: 2.5 }}>
        {isMeal ? (
          <>
            <Box component="span" sx={{ fontWeight: 500 }}>{challenge.character}.</Box> {challenge.goal}
          </>
        ) : (
          challenge.description
        )}
      </Typography>

      <Typography variant="h6" component="h3" sx={{ fontSize: '0.75rem', color: 'text.secondary', mb: 0.5 }}>
        Your targets
      </Typography>
      <Box sx={{ mb: 3 }}>
        {meters.map((n) => (
          <TargetLine key={n.key} label={n.label} goal={formatTarget(challenge.targets[n.key], n.unit)} />
        ))}
        {hasProportion && (
          // The Proportion target: how the plate's calories split, three ranges
          <Box sx={{ py: 1, borderBottom: '1px solid', borderColor: 'divider' }}>
            <Typography sx={{ fontSize: '1rem', fontWeight: 500, mb: 0.5 }}>Share of calories</Typography>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', gap: 2, flexWrap: 'wrap' }}>
              {PROPORTION_PARTS.map((p) => (
                <Typography key={p.key} sx={{ fontSize: '1rem' }}>
                  {p.label}{' '}
                  <Box component="span" sx={{ fontSize: '1.25rem', fontWeight: 600, color: spiceTokens.orange[900] }}>
                    {challenge.targets[p.key].min}–{challenge.targets[p.key].max}%
                  </Box>
                </Typography>
              ))}
            </Box>
          </Box>
        )}
      </Box>

      <Button variant="contained" size="large" disableElevation fullWidth onClick={onGo} autoFocus>
        {reopened ? 'Return to challenge' : <>Let&apos;s go</>}
      </Button>
    </Dialog>
  );
}

// A row of six healthy foods for the disclaimer (user, 2026-12-15): one
// per food group, each a distinct color (vegetable: green broccoli; fruit:
// red strawberries; protein: orange salmon; grain: brown whole-wheat bread;
// dairy: Greek yogurt in its purple bowl). The tray icons, all one size,
// each tipped at its own jaunty but sensible angle and nudged up or down a
// little. Decorative, so aria-hidden.
// A sixth, corn on the cob (yellow), sits after the salmon so the colors
// run green, red, orange, yellow, brown, purple.
const FOOD_ROW = [['broccoli', -9, 2], ['strawberries', 7, -3], ['baked-salmon', -4, 3], ['corn-cob', 12, -1], ['whole-wheat-bread', -7, -2], ['greek-yogurt', 6, 1]];
function FoodRow() {
  return (
    <Box aria-hidden sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 2, my: 4 }}>
      {FOOD_ROW.map(([id, rot, dy]) => (
        <Box key={id} component="img" src={FOOD_ICONS[id].tray} alt="" sx={{ width: 44, height: 44, transform: `translateY(${dy}px) rotate(${rot}deg)` }} />
      ))}
    </Box>
  );
}

// How long "I understand" waits before it can be pressed, so the note gets
// read rather than dismissed straight away (user, 2026-12-15).
const READ_DELAY_MS = 4000;

// The scenario doc's "General Disclaimer (Display Before Gameplay)",
// verbatim, in paragraphs, shown once: just after the first challenge's
// intro (user, 2026-12-15). It has to be acknowledged, so Escape and the
// scrim don't close it, and the button unlocks after READ_DELAY_MS (a small
// bar under its label shows the wait; with reduced motion the bar doesn't
// animate, but the wait still applies).
export function DisclaimerDialog({ open, container, onAccept }) {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    if (!open) return undefined;
    setReady(false);
    const t = setTimeout(() => setReady(true), READ_DELAY_MS);
    return () => clearTimeout(t);
  }, [open]);
  return (
    <Dialog open={open} aria-labelledby="disclaimer-title" aria-describedby="disclaimer-text" {...inPanel(container)}>
      <Typography id="disclaimer-title" variant="h2" component="h2" sx={{ mb: 1.5 }}>
        Before you play...
      </Typography>
      <Box id="disclaimer-text" sx={{ display: 'flex', flexDirection: 'column', gap: 1.25 }}>
        {GAME_DISCLAIMER_PARAGRAPHS.map((t) => (
          <Typography key={t} variant="body2" color="text.secondary">{t}</Typography>
        ))}
      </Box>
      <FoodRow />
      {/* Disabled (the standard disabled look) until the wait is over; a small
          bar under the label fills meanwhile, then the button turns active.
          The bar is absolutely placed so the label never moves, and the
          button doesn't grab focus when it unlocks (that showed MUI's dark
          focus style); keyboard users Tab to it, the dialog's only control. */}
      <Button
        variant="contained"
        size="large"
        disableElevation
        fullWidth
        disabled={!ready}
        onClick={onAccept}
        sx={{ position: 'relative', minHeight: 52 }}
      >
        I understand
        {!ready && (
          <Box
            role="progressbar"
            aria-label="Available in a moment"
            sx={{ position: 'absolute', left: '50%', bottom: 7, transform: 'translateX(-50%)', width: 96, height: 4, borderRadius: '2px', bgcolor: 'rgba(0,0,0,0.08)', overflow: 'hidden' }}
          >
            <Box
              sx={{
                height: '100%', borderRadius: '2px', bgcolor: spiceTokens.orange[700],
                animation: `readFill ${READ_DELAY_MS}ms linear forwards`,
                '@keyframes readFill': { from: { width: 0 }, to: { width: '100%' } },
                '@media (prefers-reduced-motion: reduce)': { animation: 'none', width: 0 },
              }}
            />
          </Box>
        )}
      </Button>
    </Dialog>
  );
}
