import { useEffect, useMemo, useRef, useState } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Checkbox from '@mui/material/Checkbox';
import Chip from '@mui/material/Chip';
import IconButton from '@mui/material/IconButton';
import Paper from '@mui/material/Paper';
import TextField from '@mui/material/TextField';
import ToggleButton from '@mui/material/ToggleButton';
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup';
import Typography from '@mui/material/Typography';
import ChatBubbleOutlineIcon from '@mui/icons-material/ModeCommentOutlined';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutlined';
import EditOutlinedIcon from '@mui/icons-material/EditOutlined';
import LibraryAddCheckOutlinedIcon from '@mui/icons-material/LibraryAddCheckOutlined';
import { REVIEW_VISUALS } from '../plate-builder/foodArt.generated';
import { FOODS, LEVEL_1_FOODS } from '../plate-builder/plateBuilderData';
// formatNumber, not formatQty: some drawn amounts are thirds (bacon "2 slices" = ⅔ of the 3-strip drawing)
import { formatNumber } from '../plate-builder/servingAmount';

// Plate Builder icon review sheet (#/lab/plate-builder/icons), for the user to
// comment on the generated food icons (scripts/plate-builder-art/).
//
// ISOLATED DEV PAGE: nothing links here. Every visual food gets a card with
// its tray icon and its plate portion drawn to scale on a mini plate. Comments
// are either on one card or a "group comment" on any set of checked cards.
// Under `npm run dev` they're saved to
// scripts/plate-builder-art/review-comments.json (vite.config.js) so Claude
// can read them from disk; localStorage is the fallback.

const STORE_KEY = 'nest-plate-icon-review';
const ENDPOINT = `${import.meta.env.BASE_URL}__plate-icon-review`;
const MINI_PLATE = 200; // px = the game's 25 cm plate
const PLATE_CM = 25;

const NAMES = {};
for (const f of [...LEVEL_1_FOODS, ...FOODS]) if (!NAMES[f.id]) NAMES[f.id] = { name: f.name, serving: f.servingSize };

const title = (visual) => visual.replace(/-/g, ' ').replace(/^./, (c) => c.toUpperCase());
const newId = () => `c${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

function useComments() {
  const [comments, setComments] = useState(() => {
    try { return JSON.parse(localStorage.getItem(STORE_KEY))?.comments ?? []; } catch { return []; }
  });
  const [status, setStatus] = useState('');
  const loaded = useRef(false);

  // The file on disk wins over localStorage when the dev endpoint is there.
  // Re-read it whenever the tab regains focus, so replies Claude writes into
  // the file show up without a reload.
  useEffect(() => {
    const load = () => fetch(ENDPOINT)
      .then((r) => (r.ok && r.headers.get('content-type')?.includes('json') ? r.json() : null))
      .then((data) => {
        if (data?.comments?.length) setComments(data.comments);
        setStatus(data ? 'Saving to scripts/plate-builder-art/review-comments.json' : 'Saving in this browser only');
      })
      .catch(() => setStatus('Saving in this browser only'))
      .finally(() => { loaded.current = true; });
    load();
    window.addEventListener('focus', load);
    return () => window.removeEventListener('focus', load);
  }, []);

  const save = (next) => {
    setComments(next);
    const payload = { updatedAt: new Date().toISOString(), comments: next };
    localStorage.setItem(STORE_KEY, JSON.stringify(payload));
    if (!loaded.current) return;
    fetch(ENDPOINT, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) })
      .then((r) => setStatus(r.ok ? `Saved ${new Date().toLocaleTimeString()} to review-comments.json` : 'Save to file failed; kept in this browser'))
      .catch(() => setStatus('Saving in this browser only'));
  };

  return {
    comments,
    status,
    add: (visuals, text) => save([...comments, { id: newId(), kind: visuals.length > 1 ? 'group' : 'single', visuals, text, createdAt: new Date().toISOString() }]),
    update: (id, text) => save(comments.map((c) => (c.id === id ? { ...c, text, editedAt: new Date().toISOString() } : c))),
    // With `visual`, only that member of a group comment changes status.
    setStatus: (id, st, visual) => save(comments.map((c) => {
      if (c.id !== id) return c;
      const at = new Date().toISOString();
      if (!visual) return { ...c, status: st, statusAt: at };
      return { ...c, members: { ...c.members, [visual]: { ...c.members?.[visual], status: st, statusAt: at } } };
    })),
    // "Still needs work" on one icon of a group: reopen just that member and,
    // if the user wrote one, add a follow-up comment on that icon's card.
    followUp: (id, visual, text) => {
      const at = new Date().toISOString();
      const next = comments.map((c) => (c.id === id ? { ...c, members: { ...c.members, [visual]: { ...c.members?.[visual], status: 'open', statusAt: at } } } : c));
      if (text) next.push({ id: newId(), kind: 'single', visuals: [visual], text, parentId: id, createdAt: at });
      save(next);
    },
    remove: (id) => save(comments.filter((c) => c.id !== id)),
  };
}

function CommentEditor({ initial = '', placeholder, onSave, onCancel, autoFocus = true, saveLabel = 'Save' }) {
  const [text, setText] = useState(initial);
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
      <TextField
        multiline
        minRows={2}
        size="small"
        autoFocus={autoFocus}
        placeholder={placeholder}
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey) && text.trim()) onSave(text.trim()); }}
      />
      <Box sx={{ display: 'flex', gap: 1, justifyContent: 'flex-end' }}>
        <Button size="small" onClick={onCancel}>Cancel</Button>
        <Button size="small" variant="contained" disableElevation disabled={!text.trim()} onClick={() => onSave(text.trim())}>{saveLabel}</Button>
      </Box>
    </Box>
  );
}

// Comment status: open (new) → addressed (Claude changed the art and wrote
// `reply`) → resolved (the user is happy) or back to open ("Still needs work").
const STATUS_CHIP = {
  addressed: { label: 'Changed: check it', color: 'warning' },
  resolved: { label: 'Resolved', color: 'success' },
};

// Status and reply for one icon of a comment. A group comment can carry
// per-icon `members[visual] = {status, statusAt, reply, repliedAt}`; anything
// missing falls back to the comment's own status/reply.
const statusFor = (c, visual) => (visual && c.members?.[visual]?.status) || c.status;
const replyFor = (c, visual) => (visual && c.members?.[visual]?.reply) || c.reply;
const repliedAtFor = (c, visual) => (visual && c.members?.[visual]?.repliedAt) || c.repliedAt;

function CommentItem({ comment, visual, store, showMembers, parentText }) {
  const [editing, setEditing] = useState(false);
  const [followingUp, setFollowingUp] = useState(false);
  const isGroup = comment.kind === 'group';
  const st = statusFor(comment, isGroup ? visual : null);
  const reply = replyFor(comment, isGroup ? visual : null);
  const repliedAt = repliedAtFor(comment, isGroup ? visual : null);
  const setSt = (s2) => store.setStatus(comment.id, s2, isGroup ? visual : undefined);

  if (editing) {
    return <CommentEditor initial={comment.text} onCancel={() => setEditing(false)} onSave={(t) => { store.update(comment.id, t); setEditing(false); }} />;
  }
  const memberCounts = isGroup && showMembers
    ? comment.visuals.reduce((m, v) => ({ ...m, [statusFor(comment, v) || 'open']: (m[statusFor(comment, v) || 'open'] || 0) + 1 }), {})
    : null;

  return (
    <Box sx={{ display: 'flex', gap: 0.5, alignItems: 'flex-start', p: 1, borderRadius: 1, bgcolor: isGroup ? 'rgba(222,122,45,0.08)' : 'action.hover' }}>
      <Box sx={{ flex: 1, minWidth: 0 }}>
        {isGroup && (
          <Typography variant="caption" sx={{ display: 'block', fontWeight: 600, color: 'primary.dark' }}>
            Group comment · {comment.visuals.length} icons
            {memberCounts && ` · ${memberCounts.resolved || 0} resolved, ${memberCounts.addressed || 0} to check, ${memberCounts.open || 0} open`}
          </Typography>
        )}
        {comment.parentId && (
          <Typography variant="caption" sx={{ display: 'block', fontWeight: 600, color: 'text.secondary' }}>
            Follow-up{parentText ? ` to: "${parentText.slice(0, 60)}${parentText.length > 60 ? '…' : ''}"` : ''}
          </Typography>
        )}
        <Typography variant="body2" sx={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere', ...(st === 'resolved' && { color: 'text.secondary' }) }}>{comment.text}</Typography>

        {/* Top-of-page group list: one chip per icon, coloured by its own status. */}
        {isGroup && showMembers && (
          <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5, mt: 0.75 }}>
            {comment.visuals.map((v) => {
              const ms = statusFor(comment, v);
              return (
                <Chip
                  key={v}
                  size="small"
                  label={`${title(v)}${ms === 'resolved' ? ' ✓' : ''}`}
                  color={ms === 'resolved' ? 'success' : ms === 'addressed' ? 'warning' : 'default'}
                  variant={ms === 'resolved' ? 'filled' : 'outlined'}
                  onClick={() => document.getElementById(`card-${v}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' })}
                  sx={{ height: 22, fontSize: '0.72rem' }}
                />
              );
            })}
          </Box>
        )}

        {!showMembers && STATUS_CHIP[st] && (
          <Chip size="small" variant="outlined" color={STATUS_CHIP[st].color} label={isGroup ? `${STATUS_CHIP[st].label} (this icon)` : STATUS_CHIP[st].label} sx={{ mt: 0.75, height: 20, fontSize: '0.7rem' }} />
        )}
        {reply && (
          <Box sx={{ mt: 0.75, pl: 1, borderLeft: '2px solid #d9cfc3' }}>
            <Typography variant="caption" sx={{ fontWeight: 600, color: 'text.secondary' }}>Claude{repliedAt ? ` · ${new Date(repliedAt).toLocaleDateString()}` : ''}</Typography>
            <Typography variant="body2" sx={{ whiteSpace: 'pre-wrap', fontSize: '0.8rem' }}>{reply}</Typography>
          </Box>
        )}

        {/* Resolve controls live on each card, so a group comment is judged icon by icon. */}
        {!showMembers && !followingUp && st === 'addressed' && (
          <Box sx={{ display: 'flex', gap: 1, mt: 0.5 }}>
            <Button size="small" color="success" onClick={() => setSt('resolved')}>Looks good</Button>
            <Button size="small" onClick={() => (isGroup ? setFollowingUp(true) : setSt('open'))}>Still needs work</Button>
          </Box>
        )}
        {!showMembers && !followingUp && st === 'open' && reply && (
          <Button size="small" color="success" onClick={() => setSt('resolved')} sx={{ mt: 0.5 }}>Mark resolved</Button>
        )}
        {!showMembers && st === 'resolved' && (
          <Button size="small" onClick={() => setSt('open')} sx={{ mt: 0.5 }}>Reopen</Button>
        )}
        {followingUp && (
          <Box sx={{ mt: 1 }}>
            <CommentEditor
              placeholder={`What's still wrong with ${title(visual).toLowerCase()}? (optional)`}
              saveLabel="Save note"
              onCancel={() => setFollowingUp(false)}
              onSave={(t) => { store.followUp(comment.id, visual, t); setFollowingUp(false); }}
            />
            <Button size="small" onClick={() => { store.followUp(comment.id, visual, ''); setFollowingUp(false); }}>Reopen without a note</Button>
          </Box>
        )}
      </Box>
      <IconButton size="small" aria-label="Edit comment" onClick={() => setEditing(true)}><EditOutlinedIcon fontSize="inherit" /></IconButton>
      <IconButton size="small" aria-label="Delete comment" onClick={() => { if (window.confirm(isGroup ? 'Delete this group comment for every icon it covers?' : 'Delete this comment?')) store.remove(comment.id); }}><DeleteOutlineIcon fontSize="inherit" /></IconButton>
    </Box>
  );
}

function IconCard({ v, comments, selecting, selected, onToggle, store }) {
  const [writing, setWriting] = useState(false);
  const firstId = v.ids[0];
  const [w, d] = v.footprint[firstId];
  // Serving amount shown on the mini plate: each amount has its own drawing
  // (v.variants: [q, src, width mm, height mm]), sized from its viewBox.
  const [amount, setAmount] = useState(1);
  const variant = v.variants.find(([q]) => q === amount) || v.variants.find(([q]) => q === 1);
  const pw = variant ? (variant[2] / (PLATE_CM * 10)) * MINI_PLATE : (w / PLATE_CM) * MINI_PLATE;
  const ph = variant ? (variant[3] / (PLATE_CM * 10)) * MINI_PLATE : (d / PLATE_CM) * MINI_PLATE;
  const plateSrc = variant ? variant[1] : v.plate;
  const drawn = !!v.tray;

  return (
    <Paper
      id={`card-${v.visual}`}
      variant="outlined"
      onClick={selecting ? onToggle : undefined}
      sx={{
        position: 'relative', width: 300, p: 1.5, display: 'flex', flexDirection: 'column', gap: 1, borderRadius: 2,
        cursor: selecting ? 'pointer' : 'default',
        borderColor: selected ? 'primary.main' : undefined, boxShadow: selected ? (t) => `0 0 0 2px ${t.palette.primary.main}` : 'none',
        opacity: drawn ? 1 : 0.7,
      }}
    >
      {selecting && (
        <Checkbox checked={selected} onClick={(e) => e.stopPropagation()} onChange={onToggle} sx={{ position: 'absolute', top: 2, right: 2, bgcolor: 'background.paper' }} slotProps={{ input: { 'aria-label': `Include ${title(v.visual)}` } }} />
      )}
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
        <Box sx={{ width: 76, height: 76, flexShrink: 0, borderRadius: '12px', bgcolor: '#FFFDFA', border: '1px solid #eee5d8', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          {drawn ? <Box component="img" src={v.tray} alt="" sx={{ width: 66, height: 66 }} /> : <Typography variant="caption" color="text.secondary">not drawn</Typography>}
        </Box>
        <Box
          title={`Mini plate = the game's 25 cm plate; the portion is drawn to scale (${w} × ${d} cm)`}
          sx={{ width: MINI_PLATE, height: MINI_PLATE, flexShrink: 0, borderRadius: '50%', bgcolor: '#fff', boxShadow: 'inset 0 0 0 1px #d9cfc3, inset 0 0 0 14px #faf7f3', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
        >
          {v.plate ? (
            <Box component="img" src={plateSrc} alt="" sx={{ width: pw, height: ph }} />
          ) : v.caddy ? (
            <Box sx={{ textAlign: 'center' }}>
              {drawn && <Box component="img" src={v.tray} alt="" sx={{ width: MINI_PLATE * 0.12, height: MINI_PLATE * 0.12, display: 'block', mx: 'auto', bgcolor: '#FFFDFA', borderRadius: 1 }} />}
              <Typography variant="caption" color="text.secondary">drink: shown in the<br />caddy, at this size</Typography>
            </Box>
          ) : (
            <Box sx={{ width: pw, height: ph, border: '1.5px dashed #c9bfb3', borderRadius: '30%' }} />
          )}
        </Box>
      </Box>

      {v.variants.length > 1 && (
        <Box role="group" aria-label={`${title(v.visual)} servings shown`} sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5, alignItems: 'center' }}>
          <Typography variant="caption" color="text.secondary" sx={{ mr: 0.5 }}>Servings</Typography>
          {v.variants.map(([q]) => (
            <Chip
              key={q}
              size="small"
              label={formatNumber(q)}
              color={q === amount ? 'primary' : 'default'}
              variant={q === amount ? 'filled' : 'outlined'}
              onClick={() => setAmount(q)}
              sx={{ minWidth: 32 }}
            />
          ))}
        </Box>
      )}

      <Box>
        <Typography sx={{ fontWeight: 600, fontSize: '0.95rem' }}>{title(v.visual)}</Typography>
        <Typography variant="caption" color="text.secondary" component="div">
          {v.ids.map((id) => `${NAMES[id]?.name ?? id}${NAMES[id]?.serving ? ` (${NAMES[id].serving})` : ''}`).join(' · ')}
        </Typography>
        <Typography variant="caption" component="div">As served: {v.asServed || '—'}</Typography>
        <Typography variant="caption" color="text.secondary" component="div">
          {v.caddy ? 'Glass beside the plate' : `Footprint ${w} × ${d} cm`} · tray {v.trayBucket.filter(Boolean).join(' ← ')} · plate {v.plateBucket.filter(Boolean).join(' ← ')}
        </Typography>
      </Box>

      {comments.map((c) => <CommentItem key={c.id} comment={c} visual={v.visual} store={store} parentText={c.parentId ? store.comments.find((x) => x.id === c.parentId)?.text : undefined} />)}

      {!selecting && (writing ? (
        <CommentEditor placeholder={`What should change about ${title(v.visual).toLowerCase()}?`} onCancel={() => setWriting(false)} onSave={(t) => { store.add([v.visual], t); setWriting(false); }} />
      ) : (
        <Button size="small" startIcon={<ChatBubbleOutlineIcon />} onClick={() => setWriting(true)} sx={{ alignSelf: 'flex-start' }}>
          Comment
        </Button>
      ))}
    </Paper>
  );
}

export default function PlateIconReviewLab() {
  const store = useComments();
  const [selecting, setSelecting] = useState(false);
  const [selected, setSelected] = useState(() => new Set());
  const [filter, setFilter] = useState('all');

  const byVisual = useMemo(() => {
    const m = {};
    for (const c of store.comments) for (const v of c.visuals) (m[v] ||= []).push(c);
    return m;
  }, [store.comments]);

  const visible = REVIEW_VISUALS.filter((v) => (filter === 'all' ? true : filter === 'commented' ? byVisual[v.visual]?.length : filter === 'check' ? byVisual[v.visual]?.some((c) => statusFor(c, v.visual) === 'addressed') : !byVisual[v.visual]?.length));
  const groups = [...new Set(visible.map((v) => v.group))];
  const drawnCount = REVIEW_VISUALS.filter((v) => v.tray).length;
  const groupComments = store.comments.filter((c) => c.kind === 'group');

  const toggle = (visual) => setSelected((s) => { const n = new Set(s); n.has(visual) ? n.delete(visual) : n.add(visual); return n; });
  const toggleGroup = (g) => {
    const members = visible.filter((v) => v.group === g).map((v) => v.visual);
    const all = members.every((m) => selected.has(m));
    setSelected((s) => { const n = new Set(s); members.forEach((m) => (all ? n.delete(m) : n.add(m))); return n; });
  };
  const endGroup = () => { setSelecting(false); setSelected(new Set()); };

  return (
    <Box sx={{ minHeight: '100vh', bgcolor: '#f6f2ec', pb: selecting ? 28 : 6 }}>
      <Box sx={{ position: 'sticky', top: 0, zIndex: 5, bgcolor: '#f6f2ec', borderBottom: '1px solid #e9dbc6', px: 3, py: 1.5, display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 2 }}>
        <Box sx={{ flex: 1, minWidth: 260 }}>
          <Typography sx={{ fontWeight: 700, fontSize: '1.15rem' }}>Plate Builder food icons: review</Typography>
          <Typography variant="caption" color="text.secondary">
            {drawnCount} of {REVIEW_VISUALS.length} visual foods drawn · {store.comments.length} comments · {store.status}
          </Typography>
        </Box>
        <ToggleButtonGroup size="small" exclusive value={filter} onChange={(_, v) => v && setFilter(v)}>
          <ToggleButton value="all">All</ToggleButton>
          <ToggleButton value="commented">Commented</ToggleButton>
          <ToggleButton value="uncommented">No comments</ToggleButton>
          <ToggleButton value="check">Changed: check</ToggleButton>
        </ToggleButtonGroup>
        {!selecting && (
          <Button variant="contained" disableElevation startIcon={<LibraryAddCheckOutlinedIcon />} onClick={() => setSelecting(true)}>
            Start group comment
          </Button>
        )}
      </Box>

      <Box sx={{ px: 3, pt: 2 }}>
        <Typography variant="body2" color="text.secondary" sx={{ maxWidth: 900 }}>
          Left: the tray icon (every food the same size). Right: one serving on a mini plate that stands for the game&apos;s 25 cm plate, drawn to scale. Drinks never go on the plate; they show in the caddy beside it.
        </Typography>

        {groupComments.length > 0 && (
          <Box sx={{ mt: 2, display: 'flex', flexDirection: 'column', gap: 1, maxWidth: 900 }}>
            <Typography variant="overline" color="text.secondary">Group comments</Typography>
            {groupComments.map((c) => <CommentItem key={c.id} comment={c} store={store} showMembers />)}
          </Box>
        )}

        {groups.map((g) => {
          const members = visible.filter((v) => v.group === g);
          const allSel = members.every((m) => selected.has(m.visual));
          return (
            <Box key={g} component="section" sx={{ mt: 3 }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, mb: 1.5 }}>
                <Typography sx={{ fontWeight: 600, fontSize: '1rem' }}>{g}</Typography>
                <Chip size="small" label={members.length} />
                {selecting && (
                  <Button size="small" onClick={() => toggleGroup(g)}>{allSel ? 'Clear section' : 'Select section'}</Button>
                )}
              </Box>
              <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 2 }}>
                {members.map((v) => (
                  <IconCard key={v.visual} v={v} comments={(byVisual[v.visual] || []).filter((c) => c.kind === 'single' || !selecting)} selecting={selecting} selected={selected.has(v.visual)} onToggle={() => toggle(v.visual)} store={store} />
                ))}
              </Box>
            </Box>
          );
        })}
      </Box>

      {selecting && (
        <Paper elevation={8} sx={{ position: 'fixed', left: 0, right: 0, bottom: 0, zIndex: 10, px: 3, py: 2, borderRadius: 0, borderTop: '2px solid', borderColor: 'primary.main' }}>
          <Box sx={{ maxWidth: 900, mx: 'auto' }}>
            <Typography sx={{ fontWeight: 600, mb: 0.5 }}>
              Group comment · {selected.size} icon{selected.size === 1 ? '' : 's'} selected
            </Typography>
            <Typography variant="caption" color="text.secondary" component="div" sx={{ mb: 1, maxHeight: 40, overflow: 'auto' }}>
              {selected.size ? [...selected].map(title).join(', ') : 'Click cards (or "Select section") to choose which icons this applies to.'}
            </Typography>
            <CommentEditor
              autoFocus={false}
              placeholder="What should change about the selected icons?"
              saveLabel={`Save for ${selected.size} icon${selected.size === 1 ? '' : 's'}`}
              onCancel={endGroup}
              onSave={(t) => { if (!selected.size) return; store.add([...selected], t); endGroup(); }}
            />
          </Box>
        </Paper>
      )}
    </Box>
  );
}
