import { useState } from 'react';
import Box from '@mui/material/Box';
import Checkbox from '@mui/material/Checkbox';
import Collapse from '@mui/material/Collapse';
import IconButton from '@mui/material/IconButton';
import InputBase from '@mui/material/InputBase';
import Typography from '@mui/material/Typography';
import RemoveIcon from '@mui/icons-material/Remove';
import AddIcon from '@mui/icons-material/Add';
import { spiceTokens } from '../theme';

// Figma "Filters" (1593:50454): a 263px panel on SPICE-Edu-Orange/25. Each
// group is a ListItem/Simple header (Noto Sans SemiBold 14, inset bottom
// divider, a minus/plus toggle), an optional outlined search field, a
// "Select/Deselect All" row (Noto Sans 14), then the options as
// ListItem/With Checkbox rows (Roboto 16) inside an inset #fffdfa
// (SPICE-Edu-Orange/10) box with 7px corners.
export const FILTER_PANEL_WIDTH = 263;

const headerTextSx = {
  fontFamily: '"Noto Sans", sans-serif',
  fontWeight: 600,
  fontSize: '0.875rem',
  lineHeight: 1.57,
  letterSpacing: '0.1px',
  color: 'rgba(0,0,0,0.87)',
};

function CheckRow({ label, checked, indeterminate, onChange, labelSx, pl }) {
  return (
    <Box
      component="label"
      sx={{ display: 'flex', alignItems: 'center', pl, pr: 2, cursor: 'pointer', minHeight: 42 }}
    >
      <Checkbox
        size="medium"
        checked={checked}
        indeterminate={indeterminate}
        onChange={onChange}
        sx={{ p: '9px', color: 'action.active' }}
      />
      <Typography sx={{ py: 0.5, color: 'text.primary', ...labelSx }}>{label}</Typography>
    </Box>
  );
}

function FilterGroup({ group, selected, onChange, defaultOpen }) {
  const [open, setOpen] = useState(defaultOpen);
  const [query, setQuery] = useState('');
  const { key, label, options, searchPlaceholder } = group;
  const visible = query.trim()
    ? options.filter((o) => o.toLowerCase().includes(query.trim().toLowerCase()))
    : options;
  const allChecked = selected.size === options.length;
  const noneChecked = selected.size === 0;
  const bodyId = `spice-filter-${key}`;

  const toggle = (option) => {
    const next = new Set(selected);
    if (next.has(option)) next.delete(option);
    else next.add(option);
    onChange(key, next);
  };

  return (
    <Box component="section" aria-label={`${label} filter`}>
      <Box
        sx={{
          display: 'flex',
          alignItems: 'center',
          pl: 2,
          pr: 1,
          py: 0.5,
          boxShadow: 'inset 0px -1px 0px 0px rgba(0,0,0,0.12)',
        }}
      >
        <Typography component="h2" sx={{ ...headerTextSx, flex: 1, py: 0.5 }}>{label}</Typography>
        <IconButton
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          aria-controls={bodyId}
          aria-label={open ? `Collapse ${label}` : `Expand ${label}`}
          sx={{ width: 40, height: 40, color: 'text.primary' }}
        >
          {open ? <RemoveIcon /> : <AddIcon />}
        </IconButton>
      </Box>
      <Collapse in={open} id={bodyId}>
        {searchPlaceholder && (
          <Box sx={{ px: 1, py: '6px' }}>
            <InputBase
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={searchPlaceholder}
              inputProps={{ 'aria-label': searchPlaceholder }}
              sx={{
                width: '100%',
                px: 1.5,
                py: 0,
                border: '1px solid',
                borderColor: spiceTokens.borderMild,
                borderRadius: '4px',
                fontSize: '1rem',
                letterSpacing: '0.15px',
                '& input': { py: 1, height: 24 },
                '& input::placeholder': { color: 'text.secondary', opacity: 1 },
                '&.Mui-focused': { borderColor: 'primary.main', boxShadow: (t) => `inset 0 0 0 1px ${t.palette.primary.main}` },
              }}
            />
          </Box>
        )}
        <CheckRow
          label="Select/Deselect All"
          checked={allChecked}
          indeterminate={!allChecked && !noneChecked}
          onChange={() => onChange(key, allChecked ? new Set() : new Set(options))}
          labelSx={{ fontFamily: '"Noto Sans", sans-serif', fontSize: '0.875rem', lineHeight: 1.43, letterSpacing: '0.2px' }}
          pl={0}
        />
        <Box sx={{ px: 1, pb: 1 }}>
          <Box
            sx={{
              bgcolor: spiceTokens.orange[10],
              borderRadius: '7px',
              overflow: 'hidden',
              ...(options.length > 8 ? { maxHeight: 42 * 6.5, overflowY: 'auto' } : null),
            }}
          >
            {visible.map((option) => (
              <CheckRow
                key={option}
                label={option}
                checked={selected.has(option)}
                onChange={() => toggle(option)}
                labelSx={{ fontSize: '1rem', lineHeight: 1.5, letterSpacing: '0.15px' }}
                pl={1}
              />
            ))}
            {visible.length === 0 && (
              <Typography sx={{ px: 2, py: 1.5, color: 'text.secondary', fontSize: '0.875rem' }}>
                No matches
              </Typography>
            )}
          </Box>
        </Box>
      </Collapse>
    </Box>
  );
}

export default function FilterPanel({ groups, selected, onChange }) {
  return (
    <Box sx={{ bgcolor: spiceTokens.orange25Card, borderRadius: '4px', pt: 1.5 }}>
      {groups.map((g) => (
        <FilterGroup key={g.key} group={g} selected={selected[g.key]} onChange={onChange} defaultOpen />
      ))}
    </Box>
  );
}
