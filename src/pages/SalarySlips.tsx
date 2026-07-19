import React from 'react';
import { Container } from '@mui/material';
import EmployeeSalarySlipViewer from '@/components/EmployeeSalarySlipViewer';

const SalarySlips: React.FC = () => {
  return (
    <Container maxWidth="lg">
      <EmployeeSalarySlipViewer />
    </Container>
  );
};

export default SalarySlips;
