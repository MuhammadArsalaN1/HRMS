import React, { useEffect, useState } from 'react';
import { Card, Box, Typography, Button, CircularProgress, Grid } from '@mui/material';
import { TrendingUp as LeadIcon } from '@mui/icons-material';
import { useNavigate } from 'react-router-dom';
import { getAllLeads } from '@/services/leadService';
import type { Lead } from '@/types';

/** Admin dashboard widget — quick pipeline glance across all lead sources. */
const LeadPipelineWidget: React.FC = () => {
  const navigate = useNavigate();
  const [leads, setLeads] = useState<Lead[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getAllLeads()
      .then(setLeads)
      .catch(() => setLeads([]))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <Card sx={{ p: 3, display: 'flex', justifyContent: 'center' }}>
        <CircularProgress size={24} />
      </Card>
    );
  }

  const newCount = leads.filter((l) => l.status === 'New').length;
  const inProgressCount = leads.filter((l) => ['Contacted', 'FollowUp'].includes(l.status)).length;
  const orderPlacedCount = leads.filter((l) => l.status === 'OrderPlaced').length;

  return (
    <Card sx={{ p: 3 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', mb: 2 }}>
        <LeadIcon sx={{ mr: 1.5, color: '#2563EB' }} />
        <Typography variant="h6" sx={{ fontWeight: 700 }}>Lead Pipeline</Typography>
      </Box>
      <Grid container spacing={1} sx={{ mb: 2 }}>
        {[
          { label: 'New', value: newCount, color: '#0284C7' },
          { label: 'In Progress', value: inProgressCount, color: '#7C3AED' },
          { label: 'Order Placed', value: orderPlacedCount, color: '#16A34A' },
        ].map((s) => (
          <Grid item xs={4} key={s.label}>
            <Box sx={{ textAlign: 'center', p: 1, bgcolor: `${s.color}12`, borderRadius: 1 }}>
              <Typography variant="h6" sx={{ fontWeight: 700, color: s.color }}>{s.value}</Typography>
              <Typography variant="caption" color="textSecondary">{s.label}</Typography>
            </Box>
          </Grid>
        ))}
      </Grid>
      <Button variant="outlined" fullWidth onClick={() => navigate('/leads')}>
        View All Leads ({leads.length})
      </Button>
    </Card>
  );
};

export default LeadPipelineWidget;
