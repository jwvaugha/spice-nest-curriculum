import { useState } from 'react';
import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import ModuleProgressRow from './ModuleProgressRow';
import { MODULES, getLockedModules } from '../moduleData';
import { useViewedChapters } from '../hooks/useViewedChapters';
import { useSequentialMode } from '../hooks/useSequentialMode';

// The splash page's module list: every module in curriculum order, using the
// same ModuleProgressRow rows as the Modules tab. Simplified per the
// 2026-11-02 team meeting -- it used to regroup modules into "This Module" /
// "Up Next" / "Completed", which repeated what the Dive Back In card above
// already says. Each row still shows its own progress, checkmark and lock
// (getLockedModules, the same cascade as the Modules tab), and locked rows
// stay expandable so their chapter titles can be previewed.
export default function HomeModuleStack() {
  const [openModule, setOpenModule] = useState(null);
  const { isViewed } = useViewedChapters();
  const { sequentialMode } = useSequentialMode();
  const locked = getLockedModules(isViewed, sequentialMode);

  return (
    <Box>
      <Typography variant="overline" color="text.secondary" sx={{ display: 'block', mb: 1 }}>
        Modules
      </Typography>
      <Stack spacing={1}>
        {MODULES.map((mod) => (
          <ModuleProgressRow
            key={mod.number}
            moduleNumber={mod.number}
            title={mod.title}
            thumbSrc={mod.thumbSrc}
            chapters={mod.chapters}
            expanded={openModule === mod.number}
            onToggle={() => setOpenModule((cur) => (cur === mod.number ? null : mod.number))}
            locked={locked.has(mod.number)}
          />
        ))}
      </Stack>
    </Box>
  );
}
