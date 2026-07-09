import React from 'react';
import { Container, Box, Typography, Grid, Card } from '@mui/material';
import { useAuth } from '@/context/AuthContext';

const Dashboard: React.FC = () => {
  const { currentUser, firebaseUser } = useAuth();

  return (
    <Container maxWidth="lg" sx={{ py: 4 }}>
      <Box sx={{ mb: 4 }}>
        <Typography variant="h3" sx={{ fontWeight: 700, mb: 1 }}>
          Welcome, {currentUser?.fullName || firebaseUser?.email}!
        </Typography>
        <Typography variant="body1" color="textSecondary">
          Here's your dashboard overview
        </Typography>
      </Box>

      <Grid container spacing={3}>
        {/* Placeholder cards */}
        {[1, 2, 3, 4].map((item) => (
          <Grid item xs={12} sm={6} md={3} key={item}>
            <Card
              sx={{
                p: 3,
                textAlign: 'center',
                cursor: 'pointer',
                transition: 'all 0.3s ease',
                '&:hover': {
                  transform: 'translateY(-4px)',
                  boxShadow: '0 8px 24px rgba(0,0,0,0.12)',
                },
              }}
            >
              <Typography variant="h6" sx={{ mb: 2 }}>
                Module {item}
              </Typography>
              <Typography variant="body2" color="textSecondary">
                Coming soon...
              </Typography>
            </Card>
          </Grid>
        ))}
      </Grid>
    </Container>
  );
};

export default Dashboard;
