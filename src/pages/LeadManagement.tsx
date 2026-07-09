import React, { useEffect, useState } from 'react';
import { Navigate } from 'react-router-dom';
import {
  Container,
  Box,
  Card,
  Typography,
  Grid,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Chip,
  Button,
  TextField,
  MenuItem,
  IconButton,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  CircularProgress,
  Alert,
  Divider,
  Tooltip,
  Menu,
  ListItemIcon,
  ListItemText,
} from '@mui/material';
import {
  Add as AddIcon,
  Edit as EditIcon,
  Delete as DeleteIcon,
  Visibility as ViewIcon,
  MoreVert as MoreVertIcon,
  PhoneMissed as UnableIcon,
  EventRepeat as FollowUpIcon,
  ShoppingCart as OrderIcon,
  Cancel as CancelIcon,
  MarkEmailRead as ContactedIcon,
} from '@mui/icons-material';
import { useAuth } from '@/context/AuthContext';
import { db } from '@/firebase/config';
import { collection, getDocs } from 'firebase/firestore';
import {
  createLead,
  updateLead,
  deleteLead,
  updateLeadStatus,
  getAllLeads,
  addLeadActivity,
  getLeadActivities,
  markFollowUp,
  CreateLeadInput,
} from '@/services/leadService';
import type { Lead, LeadActivity, LeadSource, LeadStatus, User } from '@/types';

const SOURCES: LeadSource[] = ['Fiverr', 'Upwork', 'Guru', 'SMM', 'Other'];
const STATUSES: LeadStatus[] = ['New', 'Contacted', 'FollowUp', 'UnableToContact', 'OrderPlaced', 'Cancelled'];

const statusLabel: Record<LeadStatus, string> = {
  New: 'New',
  Contacted: 'Contacted',
  FollowUp: 'Follow Up',
  UnableToContact: 'Unable to Contact',
  OrderPlaced: 'Order Placed',
  Cancelled: 'Cancelled',
};

const statusColor: Record<LeadStatus, string> = {
  New: '#2563EB',
  Contacted: '#0284C7',
  FollowUp: '#7C3AED',
  UnableToContact: '#F59E0B',
  OrderPlaced: '#16A34A',
  Cancelled: '#DC2626',
};

const sourceColor: Record<LeadSource, string> = {
  Fiverr: '#1DBF73',
  Upwork: '#14A800',
  Guru: '#6EBE49',
  SMM: '#E1306C',
  Other: '#5E6C84',
};

const emptyForm: CreateLeadInput = {
  source: 'Fiverr',
  accountName: '',
  clientName: '',
  contactEmail: '',
  contactPhone: '',
  projectTitle: '',
  description: '',
  estimatedValue: 0,
  currency: 'USD',
  status: 'New',
  followUpDate: '',
};

const LeadManagement: React.FC = () => {
  const { firebaseUser, currentUser } = useAuth();
  const isAdmin = currentUser?.role === 'Admin';

  const [leads, setLeads] = useState<Lead[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [sourceFilter, setSourceFilter] = useState<string>('All');
  const [statusFilter, setStatusFilter] = useState<string>('All');

  const [openForm, setOpenForm] = useState(false);
  const [editingLead, setEditingLead] = useState<Lead | null>(null);
  const [form, setForm] = useState<CreateLeadInput>(emptyForm);
  const [saving, setSaving] = useState(false);

  const [viewLead, setViewLead] = useState<Lead | null>(null);
  const [activities, setActivities] = useState<LeadActivity[]>([]);
  const [newNote, setNewNote] = useState('');
  const [loadingActivities, setLoadingActivities] = useState(false);

  const [menuAnchor, setMenuAnchor] = useState<null | HTMLElement>(null);
  const [menuLead, setMenuLead] = useState<Lead | null>(null);

  const [followUpLead, setFollowUpLead] = useState<Lead | null>(null);
  const [followUpNote, setFollowUpNote] = useState('');
  const [followUpDateInput, setFollowUpDateInput] = useState('');
  const [savingFollowUp, setSavingFollowUp] = useState(false);

  const getUserName = (uid?: string) => (uid ? users.find((u) => u.uid === uid)?.fullName || 'Unknown' : 'Unknown');

  const load = async () => {
    if (!firebaseUser?.uid) return;
    try {
      setLoading(true);
      const [leadList, usersSnap] = await Promise.all([getAllLeads(), getDocs(collection(db, 'users'))]);
      setLeads(leadList);
      setUsers(usersSnap.docs.map((d) => d.data() as User));
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [firebaseUser?.uid]);

  // Admin-only feature — direct-URL access from any other role bounces to
  // their dashboard (nav hiding alone doesn't stop a typed URL). Placed
  // after all hooks so this never violates the Rules of Hooks.
  if (currentUser && !isAdmin) {
    return <Navigate to="/dashboard" replace />;
  }

  const filteredLeads = leads.filter((l) => {
    if (sourceFilter !== 'All' && l.source !== sourceFilter) return false;
    if (statusFilter !== 'All' && l.status !== statusFilter) return false;
    return true;
  });

  const stats = {
    total: leads.length,
    new: leads.filter((l) => l.status === 'New').length,
    inProgress: leads.filter((l) => ['Contacted', 'FollowUp'].includes(l.status)).length,
    orderPlaced: leads.filter((l) => l.status === 'OrderPlaced').length,
    cancelled: leads.filter((l) => ['Cancelled', 'UnableToContact'].includes(l.status)).length,
    orderValue: leads.filter((l) => l.status === 'OrderPlaced').reduce((sum, l) => sum + (l.estimatedValue || 0), 0),
  };

  const handleOpenCreate = () => {
    setEditingLead(null);
    setForm(emptyForm);
    setOpenForm(true);
  };

  const handleOpenEdit = (lead: Lead) => {
    setEditingLead(lead);
    setForm({
      source: lead.source,
      accountName: lead.accountName,
      clientName: lead.clientName,
      contactEmail: lead.contactEmail,
      contactPhone: lead.contactPhone,
      projectTitle: lead.projectTitle,
      description: lead.description,
      estimatedValue: lead.estimatedValue,
      currency: lead.currency,
      status: lead.status,
      followUpDate: lead.followUpDate,
    });
    setOpenForm(true);
  };

  const handleSaveForm = async () => {
    if (!firebaseUser?.uid || !form.clientName.trim() || !form.projectTitle.trim() || !form.accountName.trim()) {
      setError('Client name, account name, and project title are required');
      return;
    }
    try {
      setSaving(true);
      if (editingLead) {
        await updateLead(firebaseUser.uid, editingLead.id, form);
      } else {
        await createLead(firebaseUser.uid, form);
      }
      setOpenForm(false);
      await load();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (leadId: string) => {
    if (!firebaseUser?.uid || !confirm('Delete this lead permanently?')) return;
    try {
      await deleteLead(firebaseUser.uid, leadId);
      await load();
    } catch (err: any) {
      setError(err.message);
    }
  };

  const handleOpenView = async (lead: Lead) => {
    setViewLead(lead);
    setLoadingActivities(true);
    try {
      const acts = await getLeadActivities(lead.id);
      setActivities(acts);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoadingActivities(false);
    }
  };

  const handleChangeStatus = async (status: LeadStatus) => {
    if (!firebaseUser?.uid || !viewLead) return;
    try {
      await updateLeadStatus(firebaseUser.uid, viewLead.id, status);
      setViewLead({ ...viewLead, status });
      await load();
    } catch (err: any) {
      setError(err.message);
    }
  };

  const handleOpenMenu = (e: React.MouseEvent<HTMLElement>, lead: Lead) => {
    setMenuAnchor(e.currentTarget);
    setMenuLead(lead);
  };

  const handleCloseMenu = () => {
    setMenuAnchor(null);
    setMenuLead(null);
  };

  const handleQuickStatus = async (status: LeadStatus) => {
    if (!firebaseUser?.uid || !menuLead) return;
    try {
      await updateLeadStatus(firebaseUser.uid, menuLead.id, status);
      if (viewLead?.id === menuLead.id) setViewLead({ ...viewLead, status });
      await load();
    } catch (err: any) {
      setError(err.message);
    } finally {
      handleCloseMenu();
    }
  };

  const handleOpenFollowUp = () => {
    if (!menuLead) return;
    setFollowUpLead(menuLead);
    setFollowUpNote('');
    setFollowUpDateInput(menuLead.followUpDate || '');
    handleCloseMenu();
  };

  const handleSaveFollowUp = async () => {
    if (!firebaseUser?.uid || !followUpLead) return;
    try {
      setSavingFollowUp(true);
      await markFollowUp(firebaseUser.uid, followUpLead.id, followUpNote, followUpDateInput);
      if (viewLead?.id === followUpLead.id) {
        setViewLead({ ...viewLead, status: 'FollowUp', followUpDate: followUpDateInput });
        const acts = await getLeadActivities(followUpLead.id);
        setActivities(acts);
      }
      setFollowUpLead(null);
      await load();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSavingFollowUp(false);
    }
  };

  const handleAddNote = async () => {
    if (!firebaseUser?.uid || !viewLead || !newNote.trim()) return;
    try {
      await addLeadActivity(firebaseUser.uid, viewLead.id, newNote.trim());
      setNewNote('');
      const acts = await getLeadActivities(viewLead.id);
      setActivities(acts);
    } catch (err: any) {
      setError(err.message);
    }
  };

  if (loading) {
    return (
      <Container maxWidth="lg" sx={{ py: 4, display: 'flex', justifyContent: 'center' }}>
        <CircularProgress />
      </Container>
    );
  }

  return (
    <Container maxWidth="lg" sx={{ py: 4 }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3, flexWrap: 'wrap', gap: 1 }}>
        <Box>
          <Typography variant="h4" sx={{ fontWeight: 700 }}>Lead Management</Typography>
          <Typography variant="body2" color="textSecondary">
            Fiverr, Upwork, Guru & SMM campaign leads across all accounts
          </Typography>
        </Box>
        {isAdmin && (
          <Button variant="contained" startIcon={<AddIcon />} onClick={handleOpenCreate}>
            Add Lead
          </Button>
        )}
      </Box>

      {error && (
        <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError(null)}>
          {error}
        </Alert>
      )}

      {/* STATS */}
      <Grid container spacing={2} sx={{ mb: 3 }}>
        {[
          { label: 'Total Leads', value: stats.total, color: '#2563EB' },
          { label: 'New', value: stats.new, color: '#0284C7' },
          { label: 'In Progress', value: stats.inProgress, color: '#7C3AED' },
          { label: 'Order Placed', value: stats.orderPlaced, color: '#16A34A' },
          { label: 'Cancelled / Unreachable', value: stats.cancelled, color: '#DC2626' },
          { label: 'Order Value', value: `$${stats.orderValue.toLocaleString()}`, color: '#16A34A' },
        ].map((s) => (
          <Grid item xs={6} sm={4} md={2} key={s.label}>
            <Card sx={{ p: 1.5, textAlign: 'center', bgcolor: `${s.color}12` }}>
              <Typography variant="h6" sx={{ fontWeight: 700, color: s.color }}>{s.value}</Typography>
              <Typography variant="caption" color="textSecondary">{s.label}</Typography>
            </Card>
          </Grid>
        ))}
      </Grid>

      {/* FILTERS */}
      <Card sx={{ p: 2, mb: 3, display: 'flex', gap: 2, flexWrap: 'wrap' }}>
        <TextField select label="Source" size="small" value={sourceFilter} onChange={(e) => setSourceFilter(e.target.value)} sx={{ minWidth: 150 }}>
          <MenuItem value="All">All Sources</MenuItem>
          {SOURCES.map((s) => <MenuItem key={s} value={s}>{s}</MenuItem>)}
        </TextField>
        <TextField select label="Status" size="small" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} sx={{ minWidth: 150 }}>
          <MenuItem value="All">All Statuses</MenuItem>
          {STATUSES.map((s) => <MenuItem key={s} value={s}>{s}</MenuItem>)}
        </TextField>
      </Card>

      {/* TABLE */}
      <Card>
        <TableContainer>
          <Table>
            <TableHead sx={{ backgroundColor: '#f5f5f5' }}>
              <TableRow>
                <TableCell sx={{ fontWeight: 700 }}>Lead #</TableCell>
                <TableCell sx={{ fontWeight: 700 }}>Client</TableCell>
                <TableCell sx={{ fontWeight: 700 }}>Source / Account</TableCell>
                <TableCell sx={{ fontWeight: 700 }}>Project</TableCell>
                <TableCell sx={{ fontWeight: 700 }}>Value</TableCell>
                <TableCell sx={{ fontWeight: 700 }}>Status</TableCell>
                <TableCell sx={{ fontWeight: 700, textAlign: 'right' }}>Actions</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {filteredLeads.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} align="center" sx={{ py: 4, color: 'text.secondary' }}>
                    No leads found.
                  </TableCell>
                </TableRow>
              ) : (
                filteredLeads.map((lead) => (
                  <TableRow key={lead.id} hover>
                    <TableCell sx={{ fontWeight: 700, color: '#2563EB', whiteSpace: 'nowrap' }}>{lead.leadNumber || '-'}</TableCell>
                    <TableCell sx={{ fontWeight: 600 }}>{lead.clientName}</TableCell>
                    <TableCell>
                      <Chip label={lead.source} size="small" sx={{ bgcolor: `${sourceColor[lead.source]}20`, color: sourceColor[lead.source], fontWeight: 600, mr: 0.5 }} />
                      <Typography variant="caption" color="textSecondary">{lead.accountName}</Typography>
                    </TableCell>
                    <TableCell sx={{ maxWidth: 200, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      {lead.projectTitle}
                    </TableCell>
                    <TableCell>{lead.estimatedValue ? `$${lead.estimatedValue.toLocaleString()}` : '-'}</TableCell>
                    <TableCell>
                      <Chip label={statusLabel[lead.status]} size="small" sx={{ bgcolor: `${statusColor[lead.status]}20`, color: statusColor[lead.status], fontWeight: 600 }} />
                    </TableCell>
                    <TableCell sx={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                      <Tooltip title="View / Add Notes">
                        <IconButton size="small" onClick={() => handleOpenView(lead)}><ViewIcon fontSize="small" /></IconButton>
                      </Tooltip>
                      {isAdmin && (
                        <>
                          <Tooltip title="Edit">
                            <IconButton size="small" onClick={() => handleOpenEdit(lead)}><EditIcon fontSize="small" /></IconButton>
                          </Tooltip>
                          <Tooltip title="More Actions">
                            <IconButton size="small" onClick={(e) => handleOpenMenu(e, lead)}><MoreVertIcon fontSize="small" /></IconButton>
                          </Tooltip>
                          <Tooltip title="Delete">
                            <IconButton size="small" color="error" onClick={() => handleDelete(lead.id)}><DeleteIcon fontSize="small" /></IconButton>
                          </Tooltip>
                        </>
                      )}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </TableContainer>
      </Card>

      {/* QUICK ACTIONS MENU (admin only) */}
      <Menu anchorEl={menuAnchor} open={Boolean(menuAnchor)} onClose={handleCloseMenu}>
        <MenuItem onClick={() => handleQuickStatus('Contacted')}>
          <ListItemIcon><ContactedIcon fontSize="small" sx={{ color: statusColor.Contacted }} /></ListItemIcon>
          <ListItemText>Mark Contacted</ListItemText>
        </MenuItem>
        <MenuItem onClick={handleOpenFollowUp}>
          <ListItemIcon><FollowUpIcon fontSize="small" sx={{ color: statusColor.FollowUp }} /></ListItemIcon>
          <ListItemText>Mark Follow Up...</ListItemText>
        </MenuItem>
        <MenuItem onClick={() => handleQuickStatus('UnableToContact')}>
          <ListItemIcon><UnableIcon fontSize="small" sx={{ color: statusColor.UnableToContact }} /></ListItemIcon>
          <ListItemText>Mark Unable to Contact</ListItemText>
        </MenuItem>
        <MenuItem onClick={() => handleQuickStatus('OrderPlaced')}>
          <ListItemIcon><OrderIcon fontSize="small" sx={{ color: statusColor.OrderPlaced }} /></ListItemIcon>
          <ListItemText>Mark Order Placed</ListItemText>
        </MenuItem>
        <MenuItem onClick={() => handleQuickStatus('Cancelled')}>
          <ListItemIcon><CancelIcon fontSize="small" sx={{ color: statusColor.Cancelled }} /></ListItemIcon>
          <ListItemText>Mark Cancelled</ListItemText>
        </MenuItem>
      </Menu>

      {/* FOLLOW-UP DETAILS MODAL (admin only) */}
      <Dialog open={!!followUpLead} onClose={() => setFollowUpLead(null)} maxWidth="xs" fullWidth>
        <DialogTitle>Follow Up — {followUpLead?.clientName}</DialogTitle>
        <DialogContent>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, mt: 1 }}>
            <Typography variant="body2" color="textSecondary">
              Each follow-up gets logged as a new note in this lead's activity timeline.
            </Typography>
            <TextField
              label="Next Follow-up Date"
              type="date"
              value={followUpDateInput}
              onChange={(e) => setFollowUpDateInput(e.target.value)}
              fullWidth
              InputLabelProps={{ shrink: true }}
            />
            <TextField
              label="Follow-up Details"
              placeholder="What happened / what's next..."
              value={followUpNote}
              onChange={(e) => setFollowUpNote(e.target.value)}
              fullWidth
              multiline
              rows={3}
            />
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setFollowUpLead(null)}>Cancel</Button>
          <Button variant="contained" onClick={handleSaveFollowUp} disabled={savingFollowUp}>
            {savingFollowUp ? <CircularProgress size={20} /> : 'Save Follow Up'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* CREATE / EDIT MODAL (admin only) */}
      <Dialog open={openForm} onClose={() => setOpenForm(false)} maxWidth="sm" fullWidth>
        <DialogTitle>{editingLead ? 'Edit Lead' : 'Add Lead'}</DialogTitle>
        <DialogContent>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, mt: 1 }}>
            <Grid container spacing={2}>
              <Grid item xs={6}>
                <TextField select label="Source" value={form.source} onChange={(e) => setForm({ ...form, source: e.target.value as LeadSource })} fullWidth>
                  {SOURCES.map((s) => <MenuItem key={s} value={s}>{s}</MenuItem>)}
                </TextField>
              </Grid>
              <Grid item xs={6}>
                <TextField label="Account Name*" placeholder="e.g. ITCorp Fiverr Pro" value={form.accountName} onChange={(e) => setForm({ ...form, accountName: e.target.value })} fullWidth />
              </Grid>
            </Grid>
            <TextField label="Client Name*" value={form.clientName} onChange={(e) => setForm({ ...form, clientName: e.target.value })} fullWidth />
            <Grid container spacing={2}>
              <Grid item xs={6}>
                <TextField label="Contact Email" value={form.contactEmail} onChange={(e) => setForm({ ...form, contactEmail: e.target.value })} fullWidth />
              </Grid>
              <Grid item xs={6}>
                <TextField label="Contact Phone" value={form.contactPhone} onChange={(e) => setForm({ ...form, contactPhone: e.target.value })} fullWidth />
              </Grid>
            </Grid>
            <TextField label="Project Title*" value={form.projectTitle} onChange={(e) => setForm({ ...form, projectTitle: e.target.value })} fullWidth />
            <TextField label="Description" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} fullWidth multiline rows={2} />
            <Grid container spacing={2}>
              <Grid item xs={6}>
                <TextField label="Estimated Value ($)" type="number" value={form.estimatedValue} onChange={(e) => setForm({ ...form, estimatedValue: Number(e.target.value) || 0 })} fullWidth />
              </Grid>
              <Grid item xs={6}>
                <TextField label="Follow-up Date" type="date" value={form.followUpDate} onChange={(e) => setForm({ ...form, followUpDate: e.target.value })} fullWidth InputLabelProps={{ shrink: true }} />
              </Grid>
            </Grid>
            <TextField select label="Status" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value as LeadStatus })} fullWidth>
              {STATUSES.map((s) => <MenuItem key={s} value={s}>{statusLabel[s]}</MenuItem>)}
            </TextField>
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOpenForm(false)}>Cancel</Button>
          <Button variant="contained" onClick={handleSaveForm} disabled={saving}>
            {saving ? <CircularProgress size={20} /> : editingLead ? 'Save Changes' : 'Add Lead'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* VIEW / NOTES MODAL */}
      <Dialog open={!!viewLead} onClose={() => setViewLead(null)} maxWidth="sm" fullWidth>
        <DialogTitle>{viewLead?.clientName}</DialogTitle>
        <DialogContent dividers>
          {viewLead && (
            <>
              <Grid container spacing={1} sx={{ mb: 2 }}>
                <Grid item xs={6}><Typography variant="caption" color="textSecondary">Lead #</Typography><Typography variant="body2" sx={{ fontWeight: 700, color: '#2563EB' }}>{viewLead.leadNumber || '-'}</Typography></Grid>
                <Grid item xs={6}><Typography variant="caption" color="textSecondary">Source</Typography><Typography variant="body2">{viewLead.source} — {viewLead.accountName}</Typography></Grid>
                <Grid item xs={6}><Typography variant="caption" color="textSecondary">Value</Typography><Typography variant="body2">{viewLead.estimatedValue ? `$${viewLead.estimatedValue.toLocaleString()}` : '-'}</Typography></Grid>
                <Grid item xs={6}><Typography variant="caption" color="textSecondary">Contact</Typography><Typography variant="body2">{viewLead.contactEmail || '-'} {viewLead.contactPhone ? `· ${viewLead.contactPhone}` : ''}</Typography></Grid>
                <Grid item xs={6}><Typography variant="caption" color="textSecondary">Follow-up</Typography><Typography variant="body2">{viewLead.followUpDate || '-'}</Typography></Grid>
                <Grid item xs={12}><Typography variant="caption" color="textSecondary">Project</Typography><Typography variant="body2">{viewLead.projectTitle}</Typography></Grid>
                {viewLead.description && (
                  <Grid item xs={12}><Typography variant="caption" color="textSecondary">Description</Typography><Typography variant="body2">{viewLead.description}</Typography></Grid>
                )}
              </Grid>

              <TextField
                select
                label="Status"
                value={viewLead.status}
                onChange={(e) => {
                  const s = e.target.value as LeadStatus;
                  if (s === 'FollowUp') {
                    setFollowUpLead(viewLead);
                    setFollowUpNote('');
                    setFollowUpDateInput(viewLead.followUpDate || '');
                  } else {
                    handleChangeStatus(s);
                  }
                }}
                fullWidth
                sx={{ mb: 2 }}
              >
                {STATUSES.map((s) => <MenuItem key={s} value={s}>{statusLabel[s]}</MenuItem>)}
              </TextField>

              <Divider sx={{ mb: 2 }} />
              <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1 }}>Activity Notes</Typography>
              {loadingActivities ? (
                <CircularProgress size={20} />
              ) : activities.length === 0 ? (
                <Typography variant="body2" color="textSecondary" sx={{ mb: 2 }}>No notes yet.</Typography>
              ) : (
                <Box sx={{ maxHeight: 200, overflowY: 'auto', mb: 2 }}>
                  {activities.map((a) => (
                    <Box key={a.id} sx={{ mb: 1.5 }}>
                      <Typography variant="body2">{a.note}</Typography>
                      <Typography variant="caption" color="textSecondary">
                        {getUserName(a.addedBy)} — {new Date(a.addedAt).toLocaleString()}
                      </Typography>
                    </Box>
                  ))}
                </Box>
              )}
              <Box sx={{ display: 'flex', gap: 1 }}>
                <TextField placeholder="Add a note..." value={newNote} onChange={(e) => setNewNote(e.target.value)} fullWidth size="small" />
                <Button variant="contained" onClick={handleAddNote} disabled={!newNote.trim()}>Add</Button>
              </Box>
            </>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setViewLead(null)}>Close</Button>
        </DialogActions>
      </Dialog>
    </Container>
  );
};

export default LeadManagement;
