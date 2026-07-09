import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import QRCode from 'qrcode';
import type { SalarySlip } from '@/types';

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

const formatCurrency = (n: number) => `Rs. ${n.toLocaleString('en-US', { minimumFractionDigits: 0 })}`;
const formatDate = (iso?: string) => (iso ? new Date(iso).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) : '-');

const EARNING_LABELS: Record<string, string> = {
  basicSalary: 'Basic Salary',
  houseRentAllowance: 'House Rent Allowance',
  medicalAllowance: 'Medical Allowance',
  transportAllowance: 'Transport Allowance',
  bonus: 'Bonus',
  overtime: 'Overtime',
  otherAllowances: 'Other Allowances',
};

const DEDUCTION_LABELS: Record<string, string> = {
  tax: 'Tax',
  lateDeductions: 'Late Deductions',
  leaveDeductions: 'Leave Deductions',
  advanceSalary: 'Advance Salary',
  loan: 'Loan',
  providentFund: 'Provident Fund',
  otherDeductions: 'Other Deductions',
};

/**
 * Builds the printable/downloadable salary slip. The verification QR is
 * embedded; the authenticity signature is deliberately NOT drawn here — it
 * only ever appears on the /verify-payslip page reached by scanning the QR,
 * so a forger copying this PDF's visual layout still can't reproduce it.
 */
export const generateSalarySlipPdf = async (slip: SalarySlip, logoDataUrl?: string | null): Promise<jsPDF> => {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const marginX = 15;
  let y = 15;

  // ── HEADER ──────────────────────────────────────────────────────────
  if (logoDataUrl) {
    try {
      doc.addImage(logoDataUrl, 'PNG', marginX, y, 20, 20);
    } catch {
      // Bad/unsupported image data — skip silently, header text still renders.
    }
  }
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.text('IT CORP Inc', logoDataUrl ? marginX + 24 : marginX, y + 7);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.text('Nazimabad, Karachi', logoDataUrl ? marginX + 24 : marginX, y + 13);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text('Payroll Salary Slip', logoDataUrl ? marginX + 24 : marginX, y + 19);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text(`${MONTHS[slip.salaryMonth - 1]} ${slip.salaryYear}`, pageWidth - marginX, y + 7, { align: 'right' });
  doc.text(`Status: ${slip.status}`, pageWidth - marginX, y + 13, { align: 'right' });

  y += 26;
  doc.setDrawColor(37, 99, 235);
  doc.setLineWidth(0.5);
  doc.line(marginX, y, pageWidth - marginX, y);
  y += 6;

  // ── EMPLOYEE + PAYROLL INFO ─────────────────────────────────────────
  const employeeInfo = [
    ['Employee Name', slip.employeeName],
    ['Employee ID', slip.employeeId],
    ['Department', slip.department],
    ['Designation', slip.designation || '-'],
    ['Email', slip.email],
    ['Cell Number', slip.cellNumber],
    ['CNIC', slip.cnic],
    ['Joining Date', formatDate(slip.joiningDate)],
  ];
  const payrollInfo = [
    ['Salary Month', MONTHS[slip.salaryMonth - 1]],
    ['Salary Year', String(slip.salaryYear)],
    ['Payroll Slip No.', slip.payrollSlipNumber],
    ['Invoice No.', slip.invoiceNumber],
    ['Generated Date', formatDate(slip.generatedDate)],
    ['Payment Date', formatDate(slip.paymentDate)],
    ['Payment Status', slip.paymentStatus],
  ];

  autoTable(doc, {
    startY: y,
    margin: { left: marginX, right: pageWidth / 2 },
    theme: 'plain',
    styles: { fontSize: 9, cellPadding: 1 },
    columnStyles: { 0: { fontStyle: 'bold', cellWidth: 32 } },
    body: employeeInfo,
  });
  autoTable(doc, {
    startY: y,
    margin: { left: pageWidth / 2, right: marginX },
    theme: 'plain',
    styles: { fontSize: 9, cellPadding: 1 },
    columnStyles: { 0: { fontStyle: 'bold', cellWidth: 32 } },
    body: payrollInfo,
  });

  y = Math.max((doc as any).lastAutoTable.finalY, y + employeeInfo.length * 5) + 8;

  // ── EARNINGS TABLE ──────────────────────────────────────────────────
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text('Earnings', marginX, y);
  y += 3;

  const earningsRows = Object.entries(slip.earnings)
    .filter(([, v]) => v)
    .map(([k, v]) => [EARNING_LABELS[k] || k, formatCurrency(v)]);
  autoTable(doc, {
    startY: y,
    margin: { left: marginX, right: marginX },
    head: [['Earning', 'Amount']],
    body: earningsRows,
    foot: [['Total Earnings', formatCurrency(slip.grossSalary)]],
    theme: 'grid',
    headStyles: { fillColor: [37, 99, 235] },
    footStyles: { fillColor: [239, 244, 255], textColor: [37, 99, 235], fontStyle: 'bold' },
    styles: { fontSize: 9 },
    columnStyles: { 1: { halign: 'right' } },
  });
  y = (doc as any).lastAutoTable.finalY + 8;

  // ── DEDUCTIONS TABLE ────────────────────────────────────────────────
  doc.setFont('helvetica', 'bold');
  doc.text('Deductions', marginX, y);
  y += 3;

  const deductionRows = Object.entries(slip.deductions)
    .filter(([, v]) => v)
    .map(([k, v]) => [DEDUCTION_LABELS[k] || k, formatCurrency(v)]);
  autoTable(doc, {
    startY: y,
    margin: { left: marginX, right: marginX },
    head: [['Deduction', 'Amount']],
    body: deductionRows.length > 0 ? deductionRows : [['-', formatCurrency(0)]],
    foot: [['Total Deductions', formatCurrency(slip.totalDeductions)]],
    theme: 'grid',
    headStyles: { fillColor: [220, 38, 38] },
    footStyles: { fillColor: [254, 226, 226], textColor: [220, 38, 38], fontStyle: 'bold' },
    styles: { fontSize: 9 },
    columnStyles: { 1: { halign: 'right' } },
  });
  y = (doc as any).lastAutoTable.finalY + 8;

  // ── ATTENDANCE SUMMARY ──────────────────────────────────────────────
  doc.setFont('helvetica', 'bold');
  doc.text('Attendance Summary', marginX, y);
  y += 3;

  const a = slip.attendanceSummary;
  autoTable(doc, {
    startY: y,
    margin: { left: marginX, right: marginX },
    head: [['Working Days', 'Present', 'Absent', 'Paid Leaves', 'Unpaid Leaves', 'Overtime Hrs']],
    body: [[a.workingDays, a.present, a.absent, a.paidLeaves, a.unpaidLeaves, a.overtimeHours]],
    theme: 'grid',
    headStyles: { fillColor: [94, 108, 132] },
    styles: { fontSize: 9, halign: 'center' },
  });
  y = (doc as any).lastAutoTable.finalY + 10;

  // ── NET SALARY ──────────────────────────────────────────────────────
  doc.setFillColor(37, 99, 235);
  doc.roundedRect(marginX, y, pageWidth - marginX * 2, 16, 2, 2, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(11);
  doc.text('Net Salary Payable', marginX + 5, y + 10);
  doc.setFontSize(14);
  doc.text(formatCurrency(slip.netSalary), pageWidth - marginX - 5, y + 10.5, { align: 'right' });
  doc.setTextColor(0, 0, 0);
  y += 24;

  // ── APPROVAL SIGNATURES (labels only — no image; see verify page) ──
  const sigWidth = (pageWidth - marginX * 2) / 4;
  const sigLabels = ['HR Signature', 'Accounts Signature', 'CEO Signature', 'Company Stamp'];
  doc.setFontSize(8);
  sigLabels.forEach((label, i) => {
    const x = marginX + i * sigWidth;
    doc.setDrawColor(180, 180, 180);
    doc.line(x + 2, y + 10, x + sigWidth - 2, y + 10);
    doc.text(label, x + sigWidth / 2, y + 14, { align: 'center' });
  });
  y += 22;

  // ── QR VERIFICATION ─────────────────────────────────────────────────
  const verifyUrl = `${window.location.origin}/verify-payslip/${slip.invoiceNumber}/${slip.verificationToken}`;
  try {
    const qrDataUrl = await QRCode.toDataURL(verifyUrl, { margin: 1, width: 200 });
    doc.addImage(qrDataUrl, 'PNG', pageWidth - marginX - 22, y, 22, 22);
    doc.setFontSize(7);
    doc.text('Scan to verify authenticity', pageWidth - marginX - 11, y + 25, { align: 'center' });
  } catch {
    // QR generation failure shouldn't block PDF creation
  }

  // ── FOOTER ──────────────────────────────────────────────────────────
  doc.setFontSize(7.5);
  doc.setTextColor(120, 120, 120);
  doc.text('Generated digitally by IT CORP Inc Employee Management System.', marginX, y + 10);
  doc.text('This document is electronically generated and does not require a handwritten signature.', marginX, y + 14);

  return doc;
};

export const downloadSalarySlipPdf = async (slip: SalarySlip, logoDataUrl?: string | null) => {
  const doc = await generateSalarySlipPdf(slip, logoDataUrl);
  doc.save(`${slip.invoiceNumber}_${slip.employeeName.replace(/\s+/g, '_')}.pdf`);
};

export const printSalarySlipPdf = async (slip: SalarySlip, logoDataUrl?: string | null) => {
  const doc = await generateSalarySlipPdf(slip, logoDataUrl);
  doc.autoPrint();
  window.open(doc.output('bloburl'), '_blank');
};
