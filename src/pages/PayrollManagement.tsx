import React, { useState } from 'react';
import { Box, Tabs, Tab, Card } from '@mui/material';
import { useAuth } from '@/context/AuthContext';
import { isPrimaryAdmin } from '@/utils/payrollUtils';
import ExecutivePayrollDashboard from '@/components/ExecutivePayrollDashboard';
import SalaryManagement from '@/components/SalaryManagement';
import PayrollGeneration from '@/components/PayrollGeneration';

interface TabPanelProps {
  children?: React.ReactNode;
  index: number;
  value: number;
}

const TabPanel: React.FC<TabPanelProps> = (props) => {
  const { children, value, index, ...other } = props;

  return (
    <div
      role="tabpanel"
      hidden={value !== index}
      id={`payroll-tabpanel-${index}`}
      aria-labelledby={`payroll-tab-${index}`}
      {...other}
    >
      {value === index && <Box>{children}</Box>}
    </div>
  );
};

const PayrollManagement: React.FC = () => {
  const { currentUser } = useAuth();
  const [tabValue, setTabValue] = useState(0);

  const isPrimary = isPrimaryAdmin(currentUser);

  if (!isPrimary) {
    return null; // Component-level guards are handled by child components
  }

  const handleTabChange = (event: React.SyntheticEvent, newValue: number) => {
    setTabValue(newValue);
  };

  return (
    <Box sx={{ width: '100%' }}>
      <Card sx={{ mb: 3 }}>
        <Tabs
          value={tabValue}
          onChange={handleTabChange}
          aria-label="payroll management tabs"
          sx={{
            borderBottom: '1px solid #e0e0e0',
            '& .MuiTab-root': {
              fontSize: '1rem',
              fontWeight: 500,
            },
          }}
        >
          <Tab
            label="Dashboard"
            id="payroll-tab-0"
            aria-controls="payroll-tabpanel-0"
          />
          <Tab
            label="Salary Management"
            id="payroll-tab-1"
            aria-controls="payroll-tabpanel-1"
          />
          <Tab
            label="Generate Payroll"
            id="payroll-tab-2"
            aria-controls="payroll-tabpanel-2"
          />
        </Tabs>
      </Card>

      <TabPanel value={tabValue} index={0}>
        <ExecutivePayrollDashboard />
      </TabPanel>

      <TabPanel value={tabValue} index={1}>
        <SalaryManagement />
      </TabPanel>

      <TabPanel value={tabValue} index={2}>
        <PayrollGeneration />
      </TabPanel>
    </Box>
  );
};

export default PayrollManagement;
