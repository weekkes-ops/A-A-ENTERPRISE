import { useState, useEffect, FormEvent } from 'react';
import { Employee, EmployeeRole, EmployeeStatus, Job, RegistrationRequest, WarningLetter, formatCurrency } from '../types';
import { 
  Plus, 
  Search, 
  UserCheck, 
  Phone, 
  Mail, 
  ShieldCheck, 
  Briefcase, 
  Calendar, 
  CheckCircle, 
  XCircle, 
  Wrench,
  WrenchIcon,
  ShieldAlert,
  UserPlus,
  Check,
  X,
  Users,
  Trash2,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  Printer,
  KeyRound,
  Eye,
  EyeOff,
  Download,
  FileText
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { jsPDF } from 'jspdf';
import { printDocument } from '../utils/printHelper';
import { getLogoDataUrl } from '../utils/pdfGenerator';
import { getRoleDefaultPassword, isUsingDefaultPassword } from './PasswordManager';

interface EmployeeManagerProps {
  employees: Employee[];
  jobs: Job[];
  onAddEmployee: (employee: Omit<Employee, 'id' | 'hireDate'>) => void;
  onUpdateEmployee?: (employee: Employee) => void;
  onDeleteEmployee?: (id: string) => void;
  onUpdateEmployeeStatus: (id: string, status: EmployeeStatus) => void;
  showRegisterModalOnLoad?: boolean;
  onCloseRegisterModal?: () => void;
  currentUser?: Employee | null;
  registrationRequests?: RegistrationRequest[];
  onApproveRequest?: (requestId: string) => void;
  onRejectRequest?: (requestId: string) => void;
  onDeleteRegistrationRequest?: (id: string) => void;
  warningLetters?: WarningLetter[];
  onAddWarningLetter?: (warning: Omit<WarningLetter, 'id'>) => void;
  onDeleteWarningLetter?: (id: string) => void;
}

export default function EmployeeManager({
  employees,
  jobs,
  onAddEmployee,
  onUpdateEmployee,
  onDeleteEmployee,
  onUpdateEmployeeStatus,
  showRegisterModalOnLoad = false,
  onCloseRegisterModal,
  currentUser,
  registrationRequests = [],
  onApproveRequest,
  onRejectRequest,
  onDeleteRegistrationRequest,
  warningLetters = [],
  onAddWarningLetter,
  onDeleteWarningLetter
}: EmployeeManagerProps) {
  const isAuditor = currentUser?.role === 'Auditor';
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedEmployee, setSelectedEmployee] = useState<Employee | null>(employees[0] || null);
  const [showRegisterModal, setShowRegisterModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [showWarningModal, setShowWarningModal] = useState(false);
  const [subTab, setSubTab] = useState<'employees' | 'requests'>('employees');
  const [selectedRequestId, setSelectedRequestId] = useState<string>(
    registrationRequests.length > 0 ? registrationRequests[0].id : ''
  );
  const selectedReq = registrationRequests.find(r => r.id === selectedRequestId);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [isDownloadingPdf, setIsDownloadingPdf] = useState(false);

  // Form states - Register Employee
  const [name, setName] = useState('');
  const [role, setRole] = useState<EmployeeRole>('Carpenter');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [initialPassword, setInitialPassword] = useState('');
  const [showInitialPassword, setShowInitialPassword] = useState(false);

  // Form states - Edit Employee
  const [editName, setEditName] = useState('');
  const [editRole, setEditRole] = useState<EmployeeRole>('Carpenter');
  const [editPhone, setEditPhone] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [editPassword, setEditPassword] = useState('');
  const [showEditPassword, setShowEditPassword] = useState(false);

  // Form states - Warning Letter
  const [warnType, setWarnType] = useState('First Written Warning');
  const [warnReason, setWarnReason] = useState('');
  const [warnSeverity, setWarnSeverity] = useState<'Low' | 'Medium' | 'High'>('Medium');
  const [warnIssuer, setWarnIssuer] = useState(currentUser?.name || 'Mohamed Kamara');
  const [warnDate, setWarnDate] = useState(new Date().toISOString().split('T')[0]);

  // Handle auto-triggering modal
  useEffect(() => {
    if (showRegisterModalOnLoad) {
      setShowRegisterModal(true);
    }
  }, [showRegisterModalOnLoad]);

  const handleOpenEditModal = (emp: Employee) => {
    setEditName(emp.name);
    setEditRole(emp.role);
    setEditPhone(emp.phone);
    setEditEmail(emp.email);
    setEditPassword('');
    setShowEditPassword(false);
    setShowEditModal(true);
  };

  const canManageEmployeePassword = (emp: Employee): boolean => {
    if (!currentUser) return false;
    if (currentUser.role === 'Admin') return true;
    if (currentUser.role === 'Manager') return emp.role !== 'Admin';
    return currentUser.id === emp.id;
  };

  const handleEditSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!selectedEmployee || !editName.trim()) return;

    const hasNewPassword = editPassword.trim().length > 0 && canManageEmployeePassword(selectedEmployee);
    if (hasNewPassword && editPassword.trim().length < 4) {
      return;
    }

    const updated: Employee = {
      ...selectedEmployee,
      name: editName,
      role: editRole,
      phone: editPhone,
      email: editEmail,
      ...(hasNewPassword
        ? {
            password: editPassword.trim(),
            passwordUpdatedAt: new Date().toISOString(),
            passwordUpdatedBy: currentUser ? `${currentUser.name} (${currentUser.role})` : 'Admin'
          }
        : {})
    };

    if (onUpdateEmployee) {
      onUpdateEmployee(updated);
    }
    setSelectedEmployee(updated);
    setEditPassword('');
    setShowEditModal(false);
  };

  const handleWarningSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!selectedEmployee || !warnReason.trim()) return;

    if (onAddWarningLetter) {
      onAddWarningLetter({
        employeeId: selectedEmployee.id,
        employeeName: selectedEmployee.name,
        date: warnDate,
        type: warnType,
        reason: warnReason,
        severity: warnSeverity,
        issuedBy: warnIssuer
      });
    }

    setWarnReason('');
    setWarnType('First Written Warning');
    setWarnSeverity('Medium');
    setShowWarningModal(false);
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !phone.trim() || !email.trim()) return;

    const resolvedPassword = initialPassword.trim().length >= 4
      ? initialPassword.trim()
      : getRoleDefaultPassword(role);

    onAddEmployee({
      name,
      role,
      phone,
      email,
      status: 'Active',
      password: resolvedPassword,
      passwordUpdatedAt: new Date().toISOString(),
      passwordUpdatedBy: currentUser ? `${currentUser.name} (${currentUser.role})` : 'Admin'
    });

    // Reset Form
    setName('');
    setRole('Carpenter');
    setPhone('');
    setEmail('');
    setInitialPassword('');
    setShowInitialPassword(false);

    setShowRegisterModal(false);
    if (onCloseRegisterModal) onCloseRegisterModal();
  };

  const handleCloseModal = () => {
    setShowRegisterModal(false);
    if (onCloseRegisterModal) onCloseRegisterModal();
  };

  // Sorting states for Staff Directory
  const [empSortField, setEmpSortField] = useState<'name' | 'role' | 'status' | 'date'>('name');
  const [empSortDirection, setEmpSortDirection] = useState<'asc' | 'desc'>('asc');

  const handleEmpSort = (field: 'name' | 'role' | 'status' | 'date') => {
    if (empSortField === field) {
      setEmpSortDirection(prev => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setEmpSortField(field);
      setEmpSortDirection(field === 'date' ? 'desc' : 'asc');
    }
  };

  // Filter employees
  const filteredEmployees = employees.filter(e => {
    const searchString = `${e.name} ${e.role} ${e.email}`.toLowerCase();
    return searchString.includes(searchTerm.toLowerCase());
  });

  const sortedEmployees = [...filteredEmployees].sort((a, b) => {
    let valA: any = a.name;
    let valB: any = b.name;

    if (empSortField === 'role') {
      valA = a.role;
      valB = b.role;
    } else if (empSortField === 'status') {
      valA = a.status;
      valB = b.status;
    } else if (empSortField === 'date') {
      valA = a.hireDate || '';
      valB = b.hireDate || '';
    }

    if (typeof valA === 'string') {
      const comp = (valA || '').localeCompare(valB || '');
      return empSortDirection === 'asc' ? comp : -comp;
    }

    if (valA < valB) return empSortDirection === 'asc' ? -1 : 1;
    if (valA > valB) return empSortDirection === 'asc' ? 1 : -1;
    return 0;
  });

  // Calculate worker's assignments
  const employeeJobs = selectedEmployee ? jobs.filter(j => j.assignedEmployees.includes(selectedEmployee.id)) : [];
  const activeAssignments = employeeJobs.filter(j => j.status !== 'Completed' && j.status !== 'Delivered');

  // Export Employees or Registration Requests to CSV
  const csvEscape = (value: unknown): string => {
    const str = value === null || value === undefined ? '' : String(value);
    if (/[",\r\n]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const handleExportCsv = () => {
    const today = new Date().toISOString().split('T')[0];

    if (subTab === 'requests') {
      const headers = [
        'Request ID',
        'Candidate Name',
        'Requested Role',
        'Status',
        'Phone',
        'Email',
        'Request Date'
      ];
      const rows = registrationRequests.map((req) => [
        req.id,
        req.name,
        req.role,
        req.status,
        req.phone,
        req.email,
        req.requestDate
      ]);
      const csvBody =
        '\uFEFF' +
        [headers.map(csvEscape).join(','), ...rows.map((r) => r.map(csvEscape).join(','))].join('\r\n');
      const blob = new Blob([csvBody], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `SwedsWood_Employee_Requests_${today}.csv`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      return;
    }

    const headers = [
      'Employee ID',
      'Staff Name',
      'Specialist Role',
      'Status',
      'Phone',
      'Email',
      'Hire Date',
      'Total Assigned Jobs',
      'Active Jobs',
      'Completed Jobs',
      'Assigned Commissions',
      'Warning Letters Count',
      'Latest Warning Date',
      'Login PIN Status'
    ];

    const rows = sortedEmployees.map((emp) => {
      const empJobs = jobs.filter((j) => j.assignedEmployees.includes(emp.id));
      const activeCount = empJobs.filter((j) => j.status !== 'Completed' && j.status !== 'Delivered').length;
      const completedCount = empJobs.length - activeCount;
      const empWarnings = warningLetters.filter((w) => w.employeeId === emp.id);
      const latestWarnDate = empWarnings.length > 0
        ? [...empWarnings].sort((a, b) => b.date.localeCompare(a.date))[0].date
        : '';

      return [
        emp.id,
        emp.name,
        emp.role,
        emp.status,
        emp.phone,
        emp.email,
        emp.hireDate,
        empJobs.length,
        activeCount,
        completedCount,
        empJobs.map((j) => `${j.title} (${j.status})`).join('; '),
        empWarnings.length,
        latestWarnDate,
        isUsingDefaultPassword(emp) ? 'Default PIN' : 'Custom Set'
      ];
    });

    const csvBody =
      '\uFEFF' +
      [headers.map(csvEscape).join(','), ...rows.map((r) => r.map(csvEscape).join(','))].join('\r\n');
    const blob = new Blob([csvBody], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `SwedsWood_Employees_Registry_${today}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  // Export Workforce Roster & Compliance Register PDF
  const handleDownloadWorkforcePdf = async () => {
    setIsDownloadingPdf(true);
    try {
      const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
      const logoDataUrl = await getLogoDataUrl('/logo.svg');
      const todayStr = new Date().toISOString().split('T')[0];

      const drawHeader = (isCont = false) => {
        doc.setDrawColor(203, 213, 225);
        doc.setLineWidth(0.35);
        doc.rect(10, 10, 190, 277, 'S');
        doc.setFillColor(15, 23, 42);
        doc.rect(10, 10, 190, 25, 'F');
        if (logoDataUrl) {
          try {
            doc.setFillColor(255, 255, 255);
            doc.roundedRect(13, 12.5, 20, 20, 2, 2, 'F');
            doc.addImage(logoDataUrl, 'PNG', 14, 13.5, 18, 18);
          } catch {}
        }
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(13.5);
        doc.setTextColor(255, 255, 255);
        doc.text('SWEDS WOOD ENTERPRISE', 37, 18.5);
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(6.8);
        doc.setTextColor(203, 213, 225);
        doc.text('Custom Hardwood Carpentry, Bespoke Furniture & Timber Logistics', 37, 23.5);
        doc.text('2 Swed Free Avenue, Sussex • Tel: +232 76 442590 • Email: swedswoodinfo@gmail.com', 37, 28);

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(9.5);
        doc.setTextColor(245, 158, 11);
        doc.text(isCont ? 'WORKFORCE & STAFF REGISTRY (CONT.)' : 'WORKFORCE & STAFF REGISTRY', 195, 18, { align: 'right' });
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(7.5);
        doc.setTextColor(248, 250, 252);
        doc.text(`Staff Count: ${sortedEmployees.length} • Search: ${searchTerm.trim() || 'All'}`, 195, 23.5, { align: 'right' });
        doc.text(`Prepared By: ${currentUser?.name || 'System Admin'}`, 195, 28, { align: 'right' });
      };

      drawHeader(false);

      const activeStaffCount = sortedEmployees.filter((e) => e.status === 'Active').length;
      const onLeaveCount = sortedEmployees.filter((e) => e.status === 'On Leave').length;
      const pendingReqCount = registrationRequests.filter((r) => r.status === 'Pending').length;

      const kpiCards = [
        { label: 'TOTAL STAFF', val: String(sortedEmployees.length) },
        { label: 'ACTIVE ARTISANS', val: String(activeStaffCount) },
        { label: 'ON LEAVE / INACTIVE', val: `${onLeaveCount} / ${sortedEmployees.length - activeStaffCount - onLeaveCount}` },
        { label: 'WARNINGS / REQUESTS', val: `${warningLetters.length} / ${pendingReqCount}` }
      ];
      kpiCards.forEach((card, idx) => {
        const x = 14 + idx * 46;
        doc.setFillColor(248, 250, 252);
        doc.setDrawColor(203, 213, 225);
        doc.roundedRect(x, 40, 44, 14, 1.5, 1.5, 'FD');
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(6);
        doc.setTextColor(100, 116, 139);
        doc.text(card.label, x + 2.5, 44.5);
        doc.setFontSize(8.5);
        doc.setTextColor(15, 23, 42);
        doc.text(card.val, x + 2.5, 50.5);
      });

      const drawStaffTableHead = (y: number) => {
        doc.setFillColor(15, 23, 42);
        doc.rect(14, y, 182, 7, 'F');
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(6.8);
        doc.setTextColor(255, 255, 255);
        doc.text('Staff Name', 16, y + 4.7);
        doc.text('Role', 58, y + 4.7);
        doc.text('Status', 84, y + 4.7);
        doc.text('Phone', 105, y + 4.7);
        doc.text('Email', 134, y + 4.7);
        doc.text('Hire Date', 171, y + 4.7);
        doc.text('Jobs', 194, y + 4.7, { align: 'right' });
        return y + 7;
      };

      let curY = drawStaffTableHead(58);

      if (sortedEmployees.length === 0) {
        doc.setFont('helvetica', 'italic');
        doc.setFontSize(8.5);
        doc.setTextColor(100, 116, 139);
        doc.text('No employees match the current filter.', 105, curY + 10, { align: 'center' });
        curY += 16;
      } else {
        sortedEmployees.forEach((emp, idx) => {
          const nameLines = doc.splitTextToSize(emp.name, 40);
          const emailLines = doc.splitTextToSize(emp.email || '-', 35);
          const rowH = Math.max(7.2, Math.max(nameLines.length, emailLines.length) * 3.5 + 3);
          if (curY + rowH > 264) {
            doc.addPage();
            drawHeader(true);
            curY = drawStaffTableHead(42);
          }
          if (idx % 2 === 1) {
            doc.setFillColor(248, 250, 252);
            doc.rect(14, curY, 182, rowH, 'F');
          }
          const jobCount = jobs.filter((j) => j.assignedEmployees.includes(emp.id)).length;
          doc.setFont('helvetica', 'bold');
          doc.setFontSize(6.8);
          doc.setTextColor(15, 23, 42);
          doc.text(nameLines, 16, curY + 4.4);

          doc.setFont('helvetica', 'normal');
          doc.text(doc.splitTextToSize(emp.role, 24)[0], 58, curY + 4.4);

          doc.setFont('helvetica', 'bold');
          doc.setTextColor(
            emp.status === 'Active' ? 5 : emp.status === 'On Leave' ? 180 : 100,
            emp.status === 'Active' ? 120 : emp.status === 'On Leave' ? 83 : 116,
            emp.status === 'Active' ? 85 : emp.status === 'On Leave' ? 9 : 139
          );
          doc.text(emp.status, 84, curY + 4.4);

          doc.setTextColor(15, 23, 42);
          doc.setFont('helvetica', 'normal');
          doc.text(doc.splitTextToSize(emp.phone || '-', 27)[0], 105, curY + 4.4);
          doc.text(emailLines, 134, curY + 4.4);
          doc.text(emp.hireDate || '-', 171, curY + 4.4);
          doc.setFont('helvetica', 'bold');
          doc.text(String(jobCount), 194, curY + 4.4, { align: 'right' });

          doc.setDrawColor(226, 232, 240);
          doc.setLineWidth(0.15);
          doc.line(14, curY + rowH, 196, curY + rowH);
          curY += rowH;
        });
      }

      if (warningLetters.length > 0) {
        if (curY + 28 > 264) {
          doc.addPage();
          drawHeader(true);
          curY = 42;
        } else {
          curY += 8;
        }

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(8.5);
        doc.setTextColor(153, 27, 27);
        doc.text(`DISCIPLINARY WARNING REGISTER (${warningLetters.length})`, 14, curY);
        curY += 3;

        const drawWarnHead = (y: number) => {
          doc.setFillColor(127, 29, 29);
          doc.rect(14, y, 182, 6.5, 'F');
          doc.setFont('helvetica', 'bold');
          doc.setFontSize(6.5);
          doc.setTextColor(255, 255, 255);
          doc.text('Date', 16, y + 4.3);
          doc.text('Employee', 38, y + 4.3);
          doc.text('Type / Severity', 72, y + 4.3);
          doc.text('Reason', 112, y + 4.3);
          doc.text('Issued By', 168, y + 4.3);
          return y + 6.5;
        };

        curY = drawWarnHead(curY);
        warningLetters.forEach((w, idx) => {
          const reasonLines = doc.splitTextToSize(w.reason || '-', 54);
          const rowH = Math.max(7, reasonLines.length * 3.4 + 3);
          if (curY + rowH > 264) {
            doc.addPage();
            drawHeader(true);
            curY = drawWarnHead(42);
          }
          if (idx % 2 === 1) {
            doc.setFillColor(254, 242, 242);
            doc.rect(14, curY, 182, rowH, 'F');
          }
          doc.setFont('helvetica', 'normal');
          doc.setFontSize(6.5);
          doc.setTextColor(15, 23, 42);
          doc.text(w.date, 16, curY + 4.2);
          doc.setFont('helvetica', 'bold');
          doc.text(doc.splitTextToSize(w.employeeName, 32)[0], 38, curY + 4.2);
          doc.setFont('helvetica', 'normal');
          doc.text(doc.splitTextToSize(`${w.type} (${w.severity})`, 38)[0], 72, curY + 4.2);
          doc.text(reasonLines, 112, curY + 4.2);
          doc.text(doc.splitTextToSize(w.issuedBy, 26)[0], 168, curY + 4.2);
          doc.setDrawColor(226, 232, 240);
          doc.line(14, curY + rowH, 196, curY + rowH);
          curY += rowH;
        });
      }

      const totalPages = doc.getNumberOfPages();
      const generatedAt = new Date().toLocaleString();
      for (let p = 1; p <= totalPages; p++) {
        doc.setPage(p);
        doc.setDrawColor(148, 163, 184);
        doc.setLineWidth(0.3);
        doc.line(14, 274, 196, 274);
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(6.8);
        doc.setTextColor(15, 23, 42);
        doc.text('SWEDS WOOD ENTERPRISE — 2 Swed Free Avenue, Sussex • Email: swedswoodinfo@gmail.com', 14, 278.5);
        doc.setFont('helvetica', 'normal');
        doc.setTextColor(71, 85, 105);
        doc.text(`Official Workforce & Artisans Registry • Printed ${generatedAt}`, 14, 282.5);
        doc.text(`Page ${p} of ${totalPages}`, 196, 280.5, { align: 'right' });
      }

      doc.save(`SwedsWood_Employees_Register_${todayStr}.pdf`);
    } catch (err) {
      console.error('Error generating Employees PDF:', err);
      alert('Failed to generate Workforce Register PDF.');
    } finally {
      setIsDownloadingPdf(false);
    }
  };

  // Export single selected Employee Dossier PDF
  const handleExportEmployeeDossierPdf = async (emp: Employee) => {
    setIsDownloadingPdf(true);
    try {
      const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
      const logoDataUrl = await getLogoDataUrl('/logo.svg');
      const todayStr = new Date().toISOString().split('T')[0];

      const drawHeader = (isCont = false) => {
        doc.setDrawColor(203, 213, 225);
        doc.setLineWidth(0.35);
        doc.rect(10, 10, 190, 277, 'S');
        doc.setFillColor(15, 23, 42);
        doc.rect(10, 10, 190, 25, 'F');
        if (logoDataUrl) {
          try {
            doc.setFillColor(255, 255, 255);
            doc.roundedRect(13, 12.5, 20, 20, 2, 2, 'F');
            doc.addImage(logoDataUrl, 'PNG', 14, 13.5, 18, 18);
          } catch {}
        }
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(13.5);
        doc.setTextColor(255, 255, 255);
        doc.text('SWEDS WOOD ENTERPRISE', 37, 18.5);
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(6.8);
        doc.setTextColor(203, 213, 225);
        doc.text('Custom Hardwood Carpentry, Bespoke Furniture & Timber Logistics', 37, 23.5);
        doc.text('2 Swed Free Avenue, Sussex • Tel: +232 76 442590 • Email: swedswoodinfo@gmail.com', 37, 28);

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(9.5);
        doc.setTextColor(245, 158, 11);
        doc.text(isCont ? 'EMPLOYEE PERSONNEL DOSSIER (CONT.)' : 'EMPLOYEE PERSONNEL DOSSIER', 195, 18, { align: 'right' });
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(7.5);
        doc.setTextColor(248, 250, 252);
        doc.text(`Employee ID: ${emp.id}`, 195, 23.5, { align: 'right' });
        doc.text(`Prepared By: ${currentUser?.name || 'System Admin'}`, 195, 28, { align: 'right' });
      };

      drawHeader(false);

      // Profile summary box
      doc.setFillColor(248, 250, 252);
      doc.setDrawColor(203, 213, 225);
      doc.roundedRect(14, 41, 182, 30, 2, 2, 'FD');

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(12);
      doc.setTextColor(15, 23, 42);
      doc.text(emp.name, 18, 49);

      doc.setFontSize(8);
      doc.setTextColor(180, 83, 9);
      doc.text(`${emp.role.toUpperCase()} SPECIALIST • STATUS: ${emp.status.toUpperCase()}`, 18, 54.5);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(51, 65, 85);
      doc.text(`Phone: ${emp.phone || '-'}`, 18, 61.5);
      doc.text(`Email: ${emp.email || '-'}`, 85, 61.5);
      doc.text(`Hire Date: ${emp.hireDate || '-'}`, 18, 66.5);
      doc.text(`PIN Status: ${isUsingDefaultPassword(emp) ? 'Default PIN' : 'Custom PIN Set'}`, 85, 66.5);

      // Assigned jobs
      const empJobs = jobs.filter((j) => j.assignedEmployees.includes(emp.id));
      let curY = 80;
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9);
      doc.setTextColor(15, 23, 42);
      doc.text(`ASSIGNED COMMISSIONS & PROJECTS (${empJobs.length})`, 14, curY);
      curY += 3;

      doc.setFillColor(15, 23, 42);
      doc.rect(14, curY, 182, 7, 'F');
      doc.setFontSize(6.8);
      doc.setTextColor(255, 255, 255);
      doc.text('Commission Title', 16, curY + 4.7);
      doc.text('Customer', 92, curY + 4.7);
      doc.text('Status', 142, curY + 4.7);
      doc.text('Due Date', 194, curY + 4.7, { align: 'right' });
      curY += 7;

      if (empJobs.length === 0) {
        doc.setFont('helvetica', 'italic');
        doc.setFontSize(8);
        doc.setTextColor(100, 116, 139);
        doc.text('No commissions currently assigned to this employee.', 16, curY + 6);
        curY += 12;
      } else {
        empJobs.forEach((job, idx) => {
          const titleLines = doc.splitTextToSize(job.title, 72);
          const rowH = Math.max(7, titleLines.length * 3.5 + 3);
          if (curY + rowH > 264) {
            doc.addPage();
            drawHeader(true);
            curY = 42;
          }
          if (idx % 2 === 1) {
            doc.setFillColor(248, 250, 252);
            doc.rect(14, curY, 182, rowH, 'F');
          }
          doc.setFont('helvetica', 'bold');
          doc.setFontSize(6.8);
          doc.setTextColor(15, 23, 42);
          doc.text(titleLines, 16, curY + 4.4);
          doc.setFont('helvetica', 'normal');
          doc.text(doc.splitTextToSize(job.customerName || '-', 46)[0], 92, curY + 4.4);
          doc.text(job.status, 142, curY + 4.4);
          doc.text(job.dueDate || '-', 194, curY + 4.4, { align: 'right' });
          doc.setDrawColor(226, 232, 240);
          doc.line(14, curY + rowH, 196, curY + rowH);
          curY += rowH;
        });
      }

      // Warning letters
      const empWarnings = warningLetters.filter((w) => w.employeeId === emp.id);
      if (curY + 24 > 264) {
        doc.addPage();
        drawHeader(true);
        curY = 42;
      } else {
        curY += 10;
      }

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9);
      doc.setTextColor(153, 27, 27);
      doc.text(`WARNING LETTERS & COMPLIANCE LOG (${empWarnings.length})`, 14, curY);
      curY += 4;

      if (empWarnings.length === 0) {
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8);
        doc.setTextColor(5, 120, 85);
        doc.text('Clean compliance record — no warning letters logged.', 14, curY + 4);
      } else {
        empWarnings.forEach((w) => {
          const reasonLines = doc.splitTextToSize(w.reason || '-', 174);
          const blockH = reasonLines.length * 3.6 + 10;
          if (curY + blockH > 264) {
            doc.addPage();
            drawHeader(true);
            curY = 42;
          }
          doc.setFillColor(254, 242, 242);
          doc.setDrawColor(254, 202, 202);
          doc.roundedRect(14, curY, 182, blockH, 1.5, 1.5, 'FD');
          doc.setFont('helvetica', 'bold');
          doc.setFontSize(7.2);
          doc.setTextColor(153, 27, 27);
          doc.text(`${w.type} (${w.severity} Severity)`, 17, curY + 5);
          doc.setFont('helvetica', 'normal');
          doc.setTextColor(71, 85, 105);
          doc.text(`${w.date} • Issued by: ${w.issuedBy}`, 193, curY + 5, { align: 'right' });
          doc.setTextColor(15, 23, 42);
          doc.text(reasonLines, 17, curY + 9.5);
          curY += blockH + 3;
        });
      }

      const totalPages = doc.getNumberOfPages();
      const generatedAt = new Date().toLocaleString();
      for (let p = 1; p <= totalPages; p++) {
        doc.setPage(p);
        doc.setDrawColor(148, 163, 184);
        doc.line(14, 274, 196, 274);
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(6.8);
        doc.setTextColor(15, 23, 42);
        doc.text('SWEDS WOOD ENTERPRISE — 2 Swed Free Avenue, Sussex • Email: swedswoodinfo@gmail.com', 14, 278.5);
        doc.setFont('helvetica', 'normal');
        doc.setTextColor(71, 85, 105);
        doc.text(`Employee Personnel Dossier: ${emp.name} • Printed ${generatedAt}`, 14, 282.5);
        doc.text(`Page ${p} of ${totalPages}`, 196, 280.5, { align: 'right' });
      }

      const safeName = emp.name.replace(/[^a-zA-Z0-9_-]+/g, '_');
      doc.save(`SwedsWood_Employee_Dossier_${safeName}_${todayStr}.pdf`);
    } catch (err) {
      console.error('Error generating Employee Dossier PDF:', err);
      alert('Failed to generate Employee Dossier PDF.');
    } finally {
      setIsDownloadingPdf(false);
    }
  };

  return (
    <div className="space-y-6">
      
      {/* Title Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 bg-white p-6 rounded-2xl border border-wood-100 shadow-xs">
        <div>
          <h1 className="text-2xl font-display font-bold text-wood-900 tracking-tight">
            Employees Registry
          </h1>
          <p className="text-sm text-gray-500 mt-1">
            Register and manage A&A-ENTERPRISE craftsmen, designers, and polishing specialists.
          </p>
        </div>
        
        <div className="flex flex-wrap items-center gap-2.5 self-start sm:self-auto">
          <button
            type="button"
            onClick={handleExportCsv}
            className="flex items-center gap-1.5 px-3.5 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-200 rounded-xl text-xs font-bold transition shadow-xs cursor-pointer"
            title={subTab === 'requests' ? 'Export Pending Requests as CSV' : 'Export Staff Directory as CSV'}
          >
            <Download className="w-4 h-4 text-slate-600" />
            <span>Export CSV</span>
          </button>

          <button
            type="button"
            disabled={isDownloadingPdf}
            onClick={handleDownloadWorkforcePdf}
            className="flex items-center gap-1.5 px-3.5 py-2.5 bg-wood-50 hover:bg-wood-100 text-wood-900 border border-wood-200 rounded-xl text-xs font-bold transition shadow-xs cursor-pointer disabled:opacity-50"
            title="Download Workforce & Compliance Register as PDF"
          >
            <FileText className="w-4 h-4 text-wood-700" />
            <span>{isDownloadingPdf ? 'Generating PDF...' : 'Download PDF'}</span>
          </button>

          <button
            type="button"
            onClick={() => printDocument('employees')}
            className="flex items-center gap-1.5 px-4 py-2.5 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold transition shadow-xs cursor-pointer"
          >
            <Printer className="w-4 h-4 text-amber-400" />
            <span>Print Workforce</span>
          </button>

          {!isAuditor ? (
            <button 
              onClick={() => setShowRegisterModal(true)}
              className="flex items-center gap-1.5 px-4 py-2.5 bg-wood-600 hover:bg-wood-700 text-white rounded-xl text-xs font-semibold transition shadow-xs cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Register New Employee</span>
            </button>
          ) : (
            <div className="flex items-center gap-1.5 px-3.5 py-2 bg-slate-100 border border-slate-200 text-slate-600 rounded-xl text-xs font-bold font-mono">
              <ShieldAlert className="w-4 h-4 text-slate-500" />
              <span>Auditor (Read-Only)</span>
            </div>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Left Hand: Worker list & Requests queue */}
        <div className="lg:col-span-1 bg-white rounded-2xl border border-wood-100 shadow-xs flex flex-col h-[650px] overflow-hidden">
          {/* Sub-tabs toggle */}
          <div className="grid grid-cols-2 border-b border-gray-100 bg-gray-50/50">
            <button
              onClick={() => {
                setSubTab('employees');
                if (employees.length > 0) {
                  setSelectedEmployee(employees[0]);
                }
              }}
              className={`py-3 text-xs font-bold transition flex items-center justify-center gap-2 border-b-2 ${subTab === 'employees' ? 'border-wood-600 text-wood-900 bg-white' : 'border-transparent text-gray-400 hover:text-gray-600'}`}
            >
              <Users className="w-4 h-4" />
              <span>Active Staff ({employees.length})</span>
            </button>
            <button
              onClick={() => {
                setSubTab('requests');
                setSelectedEmployee(null);
                if (registrationRequests.length > 0 && !selectedRequestId) {
                  setSelectedRequestId(registrationRequests[0].id);
                }
              }}
              className={`py-3 text-xs font-bold transition flex items-center justify-center gap-2 border-b-2 relative ${subTab === 'requests' ? 'border-wood-600 text-wood-900 bg-white' : 'border-transparent text-gray-400 hover:text-gray-600'}`}
            >
              <UserPlus className="w-4 h-4" />
              <span>Pending Requests</span>
              {registrationRequests.filter(r => r.status === 'Pending').length > 0 && (
                <span className="absolute right-2 top-2 h-4 w-4 rounded-full bg-amber-500 text-[9px] font-black text-white flex items-center justify-center animate-pulse">
                  {registrationRequests.filter(r => r.status === 'Pending').length}
                </span>
              )}
            </button>
          </div>

          {subTab === 'employees' ? (
            <>
              <div className="p-4 border-b border-gray-100">
                <div className="relative">
                  <Search className="w-4 h-4 text-gray-400 absolute left-3 top-3" />
                  <input
                    type="text"
                    placeholder="Search staff & specialists..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="w-full pl-9 pr-4 py-2 text-sm bg-gray-50 border border-gray-200 focus:border-wood-300 focus:bg-white rounded-xl outline-hidden font-medium text-gray-800 placeholder-gray-400"
                  />
                </div>
              </div>

              {/* Staff Directory Column Header Sorting Bar */}
              <div className="px-4 py-2 bg-gray-50/80 border-b border-gray-100 flex items-center justify-between text-[11px] font-bold text-gray-500 uppercase select-none">
                <button 
                  onClick={() => handleEmpSort('name')} 
                  className="flex items-center gap-1 hover:text-wood-800 transition cursor-pointer"
                  title="Click to sort by Employee Name"
                >
                  <span>Name</span>
                  {empSortField === 'name' ? (
                    empSortDirection === 'asc' ? <ArrowUp className="w-3 h-3 text-wood-700" /> : <ArrowDown className="w-3 h-3 text-wood-700" />
                  ) : <ArrowUpDown className="w-3 h-3 text-gray-300 hover:text-gray-500" />}
                </button>
                <div className="flex items-center gap-3">
                  <button 
                    onClick={() => handleEmpSort('role')} 
                    className="flex items-center gap-1 hover:text-wood-800 transition cursor-pointer"
                    title="Click to sort by Role"
                  >
                    <span>Role</span>
                    {empSortField === 'role' ? (
                      empSortDirection === 'asc' ? <ArrowUp className="w-3 h-3 text-wood-700" /> : <ArrowDown className="w-3 h-3 text-wood-700" />
                    ) : <ArrowUpDown className="w-3 h-3 text-gray-300 hover:text-gray-500" />}
                  </button>
                  <button 
                    onClick={() => handleEmpSort('status')} 
                    className="flex items-center gap-1 hover:text-wood-800 transition cursor-pointer"
                    title="Click to sort by Status"
                  >
                    <span>Status</span>
                    {empSortField === 'status' ? (
                      empSortDirection === 'asc' ? <ArrowUp className="w-3 h-3 text-wood-700" /> : <ArrowDown className="w-3 h-3 text-wood-700" />
                    ) : <ArrowUpDown className="w-3 h-3 text-gray-300 hover:text-gray-500" />}
                  </button>
                </div>
              </div>

              <div className="flex-1 overflow-y-auto divide-y divide-gray-50">
                {sortedEmployees.length === 0 ? (
                  <div className="text-center py-12 text-gray-400 text-sm">
                    No employees found.
                  </div>
                ) : (
                  sortedEmployees.map(e => {
                    const isActive = selectedEmployee?.id === e.id;
                    const activeJobsCount = jobs.filter(j => j.assignedEmployees.includes(e.id) && j.status !== 'Completed' && j.status !== 'Delivered').length;
                    
                    return (
                      <div
                        key={e.id}
                        onClick={() => {
                          setSelectedEmployee(e);
                          setSelectedRequestId('');
                        }}
                        className={`w-full text-left p-4 hover:bg-wood-50/20 transition flex items-start justify-between gap-3 cursor-pointer ${isActive ? 'bg-wood-50/50 border-r-4 border-wood-600' : ''}`}
                      >
                        <div className="flex gap-3 min-w-0 flex-1">
                          <div className="p-2.5 bg-wood-100 text-wood-700 rounded-xl font-display font-bold text-xs whitespace-nowrap shrink-0">
                            {e.role.substring(0, 4).toUpperCase()}
                          </div>
                          <div className="min-w-0 flex-1">
                            <h4 className="text-sm font-bold text-gray-800 truncate">{e.name}</h4>
                            <p className="text-[11px] text-gray-400 font-bold">{e.role}</p>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <div className="text-right whitespace-nowrap">
                            <span className={`inline-block w-2.5 h-2.5 rounded-full ${e.status === 'Active' ? 'bg-emerald-500' : e.status === 'On Leave' ? 'bg-amber-500' : 'bg-gray-300'}`} />
                            <p className="text-[10px] text-gray-400 mt-1 font-semibold">{activeJobsCount} active jobs</p>
                          </div>
                          {!isAuditor && onDeleteEmployee && (
                            <button
                              onClick={(evt) => {
                                evt.stopPropagation();
                                if (window.confirm(`Are you sure you want to delete worker "${e.name}"?`)) {
                                  onDeleteEmployee(e.id);
                                  if (selectedEmployee?.id === e.id) {
                                    setSelectedEmployee(employees.find(item => item.id !== e.id) || null);
                                  }
                                }
                              }}
                              className="p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition"
                              title="Delete Worker"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </>
          ) : (
            <div className="flex-1 overflow-y-auto divide-y divide-gray-50">
              {registrationRequests.length === 0 ? (
                <div className="text-center py-12 text-gray-400 text-sm">
                  No registration requests found.
                </div>
              ) : (
                registrationRequests.map(req => {
                  const isActive = selectedRequestId === req.id;
                  
                  return (
                    <div
                      key={req.id}
                      onClick={() => {
                        setSelectedRequestId(req.id);
                        setSelectedEmployee(null);
                      }}
                      className={`w-full text-left p-4 hover:bg-wood-50/20 transition flex items-start justify-between gap-3 cursor-pointer ${isActive ? 'bg-wood-50/50 border-r-4 border-wood-600' : ''}`}
                    >
                      <div className="flex gap-3 min-w-0 flex-1">
                        <div className="p-2.5 bg-amber-50 text-amber-700 rounded-xl font-display font-bold text-xs whitespace-nowrap shrink-0">
                          REQ
                        </div>
                        <div className="min-w-0 flex-1">
                          <h4 className="text-sm font-bold text-gray-800 truncate">{req.name}</h4>
                          <p className="text-[11px] text-gray-400 font-bold">{req.role}</p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <div className="text-right whitespace-nowrap">
                          <span className={`inline-block px-1.5 py-0.5 rounded-full text-[9px] font-bold ${
                            req.status === 'Pending' ? 'bg-amber-100 text-amber-800' :
                            req.status === 'Approved' ? 'bg-emerald-100 text-emerald-800' :
                            'bg-red-100 text-red-800'
                          }`} />
                          <p className="text-[10px] text-gray-400 mt-1 font-semibold">{req.status}</p>
                        </div>
                        {!isAuditor && onDeleteRegistrationRequest && (
                          <button
                            onClick={(evt) => {
                              evt.stopPropagation();
                              if (window.confirm(`Delete registration request for "${req.name}"?`)) {
                                onDeleteRegistrationRequest(req.id);
                                if (selectedRequestId === req.id) {
                                  setSelectedRequestId('');
                                }
                              }
                            }}
                            className="p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition"
                            title="Delete Request"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          )}
        </div>

        {/* Right Hand: Worker dossier & Wage specifications */}
        <div className="lg:col-span-2 space-y-6">
          {selectedEmployee ? (
            <div className="space-y-6">
              
              {/* Detailed Card */}
              <div className="bg-white p-6 rounded-2xl border border-wood-100 shadow-xs space-y-6">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="flex gap-4 items-center">
                    <div className="w-14 h-14 bg-wood-900 rounded-2xl text-white flex items-center justify-center font-display font-bold text-xl shadow-md shadow-wood-950/20">
                      {selectedEmployee.name.split(' ').map(n => n[0]).join('')}
                    </div>
                    <div>
                      <h3 className="text-lg font-bold font-display text-gray-900">{selectedEmployee.name}</h3>
                      <p className="text-xs font-semibold text-wood-600 uppercase tracking-wide mt-0.5 flex items-center gap-1">
                        <ShieldCheck className="w-3.5 h-3.5" />
                        SWED {selectedEmployee.role} specialist
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={isDownloadingPdf}
                      onClick={() => handleExportEmployeeDossierPdf(selectedEmployee)}
                      className="px-2.5 py-1.5 text-xs font-black uppercase text-slate-700 bg-slate-100 hover:bg-slate-200 border border-slate-200 rounded-xl transition flex items-center gap-1 cursor-pointer disabled:opacity-50"
                      title="Export this employee's dossier as PDF"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Export PDF</span>
                    </button>
                    {!isAuditor && (
                      <button
                        onClick={() => handleOpenEditModal(selectedEmployee)}
                        className="px-2.5 py-1.5 text-xs font-black uppercase text-wood-800 bg-wood-50 hover:bg-wood-100 border border-wood-200 rounded-xl transition cursor-pointer"
                      >
                        Edit Details
                      </button>
                    )}
                    {!isAuditor && onDeleteEmployee && (
                      confirmDeleteId === selectedEmployee.id ? (
                        <div className="flex items-center gap-1.5 bg-red-50 border border-red-200 p-1.5 rounded-xl">
                          <span className="text-[10px] font-bold text-red-700 uppercase px-1">Confirm?</span>
                          <button
                            onClick={() => {
                              onDeleteEmployee(selectedEmployee.id);
                              setConfirmDeleteId(null);
                              setSelectedEmployee(employees.find(emp => emp.id !== selectedEmployee.id) || null);
                            }}
                            className="px-2 py-1 text-[10px] font-black uppercase text-white bg-red-600 hover:bg-red-700 rounded-lg transition cursor-pointer"
                          >
                            Yes, Delete
                          </button>
                          <button
                            onClick={() => setConfirmDeleteId(null)}
                            className="px-2 py-1 text-[10px] font-black uppercase text-gray-500 hover:text-gray-700 cursor-pointer"
                          >
                            No
                          </button>
                        </div>
                      ) : (
                        <button
                          onClick={() => setConfirmDeleteId(selectedEmployee.id)}
                          className="px-2.5 py-1.5 text-xs font-black uppercase text-red-600 bg-red-50 hover:bg-red-100 border border-red-100 rounded-xl transition flex items-center gap-1 cursor-pointer"
                          title="Delete this worker permanently"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Delete Worker</span>
                        </button>
                      )
                    )}
                    <span className="text-xs text-gray-400 font-bold uppercase">Status:</span>
                    <select
                      value={selectedEmployee.status}
                      disabled={isAuditor}
                      onChange={(e) => onUpdateEmployeeStatus(selectedEmployee.id, e.target.value as EmployeeStatus)}
                      className={`text-xs font-extrabold px-3 py-1.5 rounded-xl border outline-hidden bg-white ${isAuditor ? 'cursor-not-allowed opacity-80' : 'cursor-pointer'} ${selectedEmployee.status === 'Active' ? 'text-emerald-800 bg-emerald-50 border-emerald-200' : selectedEmployee.status === 'On Leave' ? 'text-amber-800 bg-amber-50 border-amber-200' : 'text-gray-800 bg-gray-50 border-gray-200'}`}
                    >
                      <option value="Active">Active</option>
                      <option value="On Leave">On Leave</option>
                      <option value="Inactive">Inactive</option>
                    </select>
                  </div>
                </div>

                {/* Worker specifications contact info */}
                <div className="grid grid-cols-1 md:grid-cols-4 gap-4 py-4 border-y border-gray-50 text-sm">
                  <div className="space-y-1">
                    <span className="text-[10px] text-gray-400 font-bold uppercase tracking-wider flex items-center gap-1">
                      <Phone className="w-3 h-3 text-wood-600" /> Phone number
                    </span>
                    <p className="font-mono text-gray-700 font-semibold">{selectedEmployee.phone}</p>
                  </div>
                  <div className="space-y-1">
                    <span className="text-[10px] text-gray-400 font-bold uppercase tracking-wider flex items-center gap-1">
                      <Mail className="w-3 h-3 text-wood-600" /> Email address
                    </span>
                    <p className="text-gray-700 font-medium truncate">{selectedEmployee.email}</p>
                  </div>
                  <div className="space-y-1">
                    <span className="text-[10px] text-gray-400 font-bold uppercase tracking-wider flex items-center gap-1">
                      <Calendar className="w-3 h-3 text-wood-600" /> Hire Date
                    </span>
                    <p className="text-gray-700 font-mono text-xs font-semibold">{selectedEmployee.hireDate}</p>
                  </div>
                  <div className="space-y-1">
                    <span className="text-[10px] text-gray-400 font-bold uppercase tracking-wider flex items-center gap-1">
                      <KeyRound className="w-3 h-3 text-wood-600" /> Login Password
                    </span>
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                          isUsingDefaultPassword(selectedEmployee)
                            ? 'bg-amber-50 text-amber-800 border-amber-200'
                            : 'bg-emerald-50 text-emerald-800 border-emerald-200'
                        }`}
                      >
                        {isUsingDefaultPassword(selectedEmployee) ? 'Default PIN' : 'Custom Set'}
                      </span>
                      {!isAuditor && canManageEmployeePassword(selectedEmployee) && (
                        <button
                          type="button"
                          onClick={() => handleOpenEditModal(selectedEmployee)}
                          className="text-[10px] font-bold text-amber-700 hover:underline cursor-pointer"
                        >
                          Change PIN
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {/* Assignments / Project portfolio */}
              <div className="bg-white p-5 rounded-2xl border border-wood-100 shadow-xs space-y-4">
                <h3 className="font-display font-bold text-gray-900 flex items-center gap-1.5">
                  <Wrench className="w-4 h-4 text-wood-600" />
                  Assigned A&A-ENTERPRISE Commissions
                </h3>

                {employeeJobs.length === 0 ? (
                  <p className="text-sm text-gray-400 text-center py-6">
                    This woodworker is not currently assigned to any active jobs.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {employeeJobs.map(job => (
                      <div key={job.id} className="p-4 rounded-xl border border-gray-100 bg-gray-50/50 flex flex-col justify-between">
                        <div>
                          <p className="text-xs font-bold text-gray-800">{job.title}</p>
                          <p className="text-[10px] text-gray-400 mt-0.5">Customer: {job.customerName}</p>
                        </div>
                        <div className="flex items-center justify-between mt-3 pt-2 border-t border-dashed border-gray-100 text-[10px] font-semibold text-wood-700 uppercase">
                          <span>{job.status}</span>
                          <span className="font-mono text-gray-500">{job.dueDate}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Warning Letters Log section */}
              <div className="bg-white p-5 rounded-2xl border border-red-100 shadow-xs space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="font-display font-bold text-gray-900 flex items-center gap-1.5">
                    <ShieldAlert className="w-4 h-4 text-red-600" />
                    Warning Letters & Compliance Log
                  </h3>
                  {!isAuditor && (
                    <button
                      onClick={() => setShowWarningModal(true)}
                      className="px-2.5 py-1 text-[10px] font-black uppercase text-red-700 bg-red-50 hover:bg-red-100 border border-red-200 rounded-md transition"
                    >
                      Record Warning Letter
                    </button>
                  )}
                </div>

                {warningLetters.filter(w => w.employeeId === selectedEmployee.id).length === 0 ? (
                  <p className="text-sm text-gray-400 text-center py-6">
                    This employee has a clean compliance record. No warning letters logged.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {warningLetters.filter(w => w.employeeId === selectedEmployee.id).map(warn => (
                      <div key={warn.id} className="p-4 rounded-xl border border-red-100/50 bg-red-50/20 text-xs">
                        <div className="flex items-center justify-between mb-1.5">
                          <span className="font-bold text-red-900">{warn.type}</span>
                          <span className={`px-2 py-0.5 rounded text-[9px] font-bold ${
                            warn.severity === 'High' ? 'bg-red-200 text-red-800' :
                            warn.severity === 'Medium' ? 'bg-amber-100 text-amber-800' :
                            'bg-blue-100 text-blue-800'
                          }`}>
                            {warn.severity} Severity
                          </span>
                        </div>
                        <p className="text-gray-700 leading-relaxed font-medium mb-2">{warn.reason}</p>
                        <div className="flex flex-wrap items-center justify-between text-[10px] text-gray-400 font-semibold border-t border-red-100/30 pt-1.5 mt-1.5 font-mono">
                          <span>Issued by: <strong className="text-gray-600">{warn.issuedBy}</strong></span>
                          <div className="flex items-center gap-2">
                            <span>{warn.date}</span>
                            {!isAuditor && onDeleteWarningLetter && (
                              <button
                                onClick={() => {
                                  if (window.confirm(`Delete this warning letter issued on ${warn.date}?`)) {
                                    onDeleteWarningLetter(warn.id);
                                  }
                                }}
                                className="p-1 text-gray-400 hover:text-red-600 rounded transition"
                                title="Delete Warning Letter"
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

            </div>
          ) : selectedReq ? (
            <div className="space-y-6">
              {/* Registration Request Dossier */}
              <div className="bg-white p-6 rounded-2xl border border-wood-100 shadow-xs space-y-6">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="flex gap-4 items-center">
                    <div className="w-14 h-14 bg-amber-500/10 border border-amber-500/30 rounded-2xl text-amber-600 flex items-center justify-center font-display font-bold text-xl shadow-xs">
                      {selectedReq.name.split(' ').map(n => n[0]).join('')}
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="text-lg font-bold font-display text-gray-900">{selectedReq.name}</h3>
                        <span className="text-[10px] font-bold bg-amber-500/10 text-amber-700 border border-amber-200/50 px-2 py-0.5 rounded-full">🇸🇱 Sierra Leonean</span>
                      </div>
                      <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mt-0.5 flex items-center gap-1">
                        <UserPlus className="w-3.5 h-3.5 text-amber-500" />
                        Requested Workshop Access: <span className="text-wood-600 font-extrabold">{selectedReq.role}</span>
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <span className="text-xs text-gray-400 font-bold uppercase">Status:</span>
                    <span className={`inline-block px-3 py-1.5 rounded-xl text-xs font-extrabold border ${
                      selectedReq.status === 'Pending' ? 'text-amber-800 bg-amber-50 border-amber-200' :
                      selectedReq.status === 'Approved' ? 'text-emerald-800 bg-emerald-50 border-emerald-200' :
                      'text-red-800 bg-red-50 border-red-200'
                    }`}>
                      {selectedReq.status.toUpperCase()}
                    </span>
                  </div>
                </div>

                <div className="border-t border-b border-gray-100 py-5 grid grid-cols-1 sm:grid-cols-2 gap-y-4 gap-x-6 text-sm">
                  <div className="space-y-1">
                    <span className="text-[10px] text-gray-400 font-bold uppercase tracking-wider flex items-center gap-1">
                      <Phone className="w-3 h-3 text-wood-600" /> Phone number
                    </span>
                    <p className="font-mono text-gray-700 font-semibold">{selectedReq.phone}</p>
                  </div>
                  <div className="space-y-1">
                    <span className="text-[10px] text-gray-400 font-bold uppercase tracking-wider flex items-center gap-1">
                      <Mail className="w-3 h-3 text-wood-600" /> Email address
                    </span>
                    <p className="text-gray-700 font-medium truncate">{selectedReq.email}</p>
                  </div>
                  <div className="space-y-1">
                    <span className="text-[10px] text-gray-400 font-bold uppercase tracking-wider flex items-center gap-1">
                      <Calendar className="w-3 h-3 text-wood-600" /> Submitted on
                    </span>
                    <p className="text-gray-700 font-mono text-xs font-semibold">{selectedReq.requestDate}</p>
                  </div>
                  <div className="space-y-1">
                    <span className="text-[10px] text-gray-400 font-bold uppercase tracking-wider flex items-center gap-1">
                      <ShieldCheck className="w-3 h-3 text-wood-600" /> Security password PIN
                    </span>
                    <p className="text-gray-700 font-mono text-xs font-semibold">•••••• (Provided by candidate)</p>
                  </div>
                </div>

                {/* Workflow Actions */}
                <div className="pt-2">
                  {selectedReq.status === 'Pending' ? (
                    <div className="space-y-3">
                      {!isAuditor ? (
                        <div className="flex gap-3">
                          <button
                            onClick={() => onApproveRequest && onApproveRequest(selectedReq.id)}
                            className="flex-1 py-3 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold transition flex items-center justify-center gap-1.5 shadow-sm"
                          >
                            <Check className="w-4 h-4" />
                            <span>Approve Profile & Onboard to Registry</span>
                          </button>
                          <button
                            onClick={() => onRejectRequest && onRejectRequest(selectedReq.id)}
                            className="px-6 py-3 border border-red-200 text-red-600 hover:bg-red-50 rounded-xl text-xs font-bold transition flex items-center justify-center gap-1.5"
                          >
                            <X className="w-4 h-4" />
                            <span>Reject Request</span>
                          </button>
                        </div>
                      ) : (
                        <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-500 font-medium flex items-center gap-2">
                          <ShieldAlert className="w-4 h-4 text-slate-400 shrink-0" />
                          <span>As an Auditor, registration request actions are read-only.</span>
                        </div>
                      )}
                    </div>
                  ) : selectedReq.status === 'Approved' ? (
                    <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-2xl flex items-start gap-3 text-xs text-emerald-800 leading-relaxed">
                      <CheckCircle className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                      <div>
                        <p className="font-bold">Onboarded Successfully!</p>
                        <p className="mt-1">
                          This candidate has been added to the A&A-ENTERPRISE Artisans Registry as a {selectedReq.role}. They can now sign in using their selected profile credentials.
                        </p>
                      </div>
                    </div>
                  ) : (
                    <div className="p-4 bg-red-50 border border-red-200 rounded-2xl flex items-start gap-3 text-xs text-red-800 leading-relaxed">
                      <XCircle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
                      <div>
                        <p className="font-bold">Request Rejected</p>
                        <p className="mt-1">
                          This candidate registration request has been marked as Rejected and denied system access.
                        </p>
                      </div>
                    </div>
                  )}
                </div>

              </div>
            </div>
          ) : (
            <div className="text-center py-20 bg-white rounded-2xl border border-wood-100 text-gray-400">
              Please register or select an artisan from the ledger.
            </div>
          )}
        </div>

      </div>

      {/* MODAL: Edit Employee Details */}
      <AnimatePresence>
        {showEditModal && selectedEmployee && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
            <motion.div 
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-white rounded-2xl border border-wood-100 shadow-xl w-full max-w-lg overflow-hidden"
            >
              <div className="bg-wood-950 p-5 text-white flex items-center justify-between">
                <div>
                  <h3 className="font-display font-bold text-lg">Edit Artisan Details</h3>
                  <p className="text-xs text-wood-200">Modify artisan details, role, and contact information.</p>
                </div>
                <button 
                  onClick={() => setShowEditModal(false)}
                  className="text-wood-300 hover:text-white font-bold text-xl"
                >
                  &times;
                </button>
              </div>

              <form onSubmit={handleEditSubmit} className="p-6 space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-gray-500 uppercase">Artisan Name</label>
                    <input
                      type="text"
                      required
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                      className="w-full px-4 py-2 border border-gray-200 rounded-xl focus:border-wood-300 outline-hidden text-sm font-medium"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-bold text-gray-500 uppercase">Specialist Role</label>
                    <select
                      value={editRole}
                      onChange={(e) => setEditRole(e.target.value as EmployeeRole)}
                      className="w-full px-4 py-2 border border-gray-200 rounded-xl focus:border-wood-300 outline-hidden text-sm font-semibold text-gray-700 bg-white"
                    >
                      <option value="Carpenter">Carpenter (Joints & Framing)</option>
                      <option value="Carver">Carver (Ornamental Reliefs)</option>
                      <option value="Designer">Designer (Blueprints & CAD)</option>
                      <option value="Sander">Sander (Sanding & Softness)</option>
                      <option value="Polisher">Polisher (Lacquers & French Polish)</option>
                      <option value="Supervisor">Supervisor (Workshop & Production)</option>
                      <option value="Welder">Welder (Metalwork & Framing)</option>
                      <option value="Driver">Driver (Logistics & Deliveries)</option>
                      <option value="Security">Security (Facility & Assets)</option>
                      <option value="Marketer">Marketer (Sales & Marketing)</option>
                      <option value="Contractor">Contractor (Subcontractor & Specialist)</option>
                      <option value="Manager">Manager (Operations & Estimates)</option>
                      <option value="Apprentice">Apprentice (General Assistant)</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-gray-500 uppercase">Contact Phone</label>
                    <input
                      type="tel"
                      required
                      value={editPhone}
                      onChange={(e) => setEditPhone(e.target.value)}
                      className="w-full px-4 py-2 border border-gray-200 rounded-xl focus:border-wood-300 outline-hidden text-sm font-semibold font-mono text-gray-700"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-bold text-gray-500 uppercase">Email Address</label>
                    <input
                      type="email"
                      required
                      value={editEmail}
                      onChange={(e) => setEditEmail(e.target.value)}
                      className="w-full px-4 py-2 border border-gray-200 rounded-xl focus:border-wood-300 outline-hidden text-sm font-medium"
                    />
                  </div>
                </div>

                {canManageEmployeePassword(selectedEmployee) && (
                  <div className="space-y-1 pt-1">
                    <label className="text-xs font-bold text-gray-500 uppercase flex items-center gap-1.5">
                      <KeyRound className="w-3.5 h-3.5 text-amber-600" />
                      <span>Set New Login Password / PIN (Optional)</span>
                    </label>
                    <div className="relative">
                      <input
                        type={showEditPassword ? 'text' : 'password'}
                        minLength={4}
                        placeholder="Leave blank to keep current password..."
                        value={editPassword}
                        onChange={(e) => setEditPassword(e.target.value)}
                        className="w-full pl-4 pr-10 py-2 border border-gray-200 rounded-xl focus:border-wood-300 outline-hidden text-sm font-mono"
                      />
                      <button
                        type="button"
                        onClick={() => setShowEditPassword((v) => !v)}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-gray-400 hover:text-gray-700 cursor-pointer"
                      >
                        {showEditPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>
                )}

                <div className="flex gap-2 pt-4">
                  <button 
                    type="button" 
                    onClick={() => setShowEditModal(false)}
                    className="flex-1 py-2.5 rounded-xl border border-gray-200 text-gray-500 hover:bg-gray-50 text-sm font-bold transition"
                  >
                    Cancel
                  </button>
                  <button 
                    type="submit" 
                    className="flex-1 py-2.5 rounded-xl bg-wood-600 hover:bg-wood-700 text-white text-sm font-bold transition shadow-xs"
                  >
                    Save Details
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* MODAL: Record warning letter */}
      <AnimatePresence>
        {showWarningModal && selectedEmployee && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
            <motion.div 
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-white rounded-2xl border border-red-100 shadow-xl w-full max-w-md overflow-hidden"
            >
              <div className="bg-red-950 p-5 text-white flex items-center justify-between">
                <div>
                  <h3 className="font-display font-bold text-lg">Record Warning Letter</h3>
                  <p className="text-xs text-red-200">Record a formal warning for {selectedEmployee.name}.</p>
                </div>
                <button 
                  onClick={() => setShowWarningModal(false)}
                  className="text-red-200 hover:text-white font-bold text-xl"
                >
                  &times;
                </button>
              </div>

              <form onSubmit={handleWarningSubmit} className="p-6 space-y-4">
                <div className="space-y-1">
                  <label className="text-xs font-bold text-gray-500 uppercase">Warning Type</label>
                  <select
                    value={warnType}
                    onChange={(e) => setWarnType(e.target.value)}
                    className="w-full px-4 py-2 border border-gray-200 rounded-xl focus:border-red-300 outline-hidden text-sm font-semibold text-gray-700 bg-white"
                  >
                    <option value="First Written Warning">First Written Warning</option>
                    <option value="Second Written Warning">Second Written Warning</option>
                    <option value="Final Written Warning">Final Written Warning</option>
                    <option value="Suspension Notice">Suspension Notice</option>
                    <option value="Verbal warning logged">Verbal Warning Logged</option>
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-gray-500 uppercase">Date of Issue</label>
                    <input
                      type="date"
                      required
                      value={warnDate}
                      onChange={(e) => setWarnDate(e.target.value)}
                      className="w-full px-4 py-2 border border-gray-200 rounded-xl focus:border-red-300 outline-hidden text-sm font-semibold text-gray-700 font-mono"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-bold text-gray-500 uppercase">Severity Level</label>
                    <select
                      value={warnSeverity}
                      onChange={(e) => setWarnSeverity(e.target.value as 'Low' | 'Medium' | 'High')}
                      className="w-full px-4 py-2 border border-gray-200 rounded-xl focus:border-red-300 outline-hidden text-sm font-semibold text-gray-700 bg-white"
                    >
                      <option value="Low">Low</option>
                      <option value="Medium">Medium</option>
                      <option value="High">High (Immediate Action)</option>
                    </select>
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-bold text-gray-500 uppercase">Issuer Name</label>
                  <input
                    type="text"
                    required
                    value={warnIssuer}
                    onChange={(e) => setWarnIssuer(e.target.value)}
                    className="w-full px-4 py-2 border border-gray-200 rounded-xl focus:border-red-300 outline-hidden text-sm font-semibold text-gray-700"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-bold text-gray-500 uppercase">Reason & Details</label>
                  <textarea
                    required
                    rows={4}
                    placeholder="Provide specific details of the warning letter reason, e.g. unexcused absence, damage to materials, safety violation..."
                    value={warnReason}
                    onChange={(e) => setWarnReason(e.target.value)}
                    className="w-full px-4 py-2 border border-gray-200 rounded-xl focus:border-red-300 outline-hidden text-sm font-medium resize-none"
                  />
                </div>

                <div className="flex gap-2 pt-2">
                  <button 
                    type="button" 
                    onClick={() => setShowWarningModal(false)}
                    className="flex-1 py-2.5 rounded-xl border border-gray-200 text-gray-500 hover:bg-gray-50 text-sm font-bold transition"
                  >
                    Cancel
                  </button>
                  <button 
                    type="submit" 
                    className="flex-1 py-2.5 rounded-xl bg-red-800 hover:bg-red-900 text-white text-sm font-bold transition shadow-xs"
                  >
                    Record Warning Letter
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* MODAL: Register New Employee */}
      <AnimatePresence>
        {showRegisterModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
            <motion.div 
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-white rounded-2xl border border-wood-100 shadow-xl w-full max-w-lg overflow-hidden"
            >
              <div className="bg-wood-950 p-5 text-white flex items-center justify-between">
                <div>
                  <h3 className="font-display font-bold text-lg">Add A&A-ENTERPRISE Craftsman</h3>
                  <p className="text-xs text-wood-200">Submit employee specifications, roles, and workshop details.</p>
                </div>
                <button 
                  onClick={handleCloseModal}
                  className="text-wood-300 hover:text-white font-bold"
                >
                  &times;
                </button>
              </div>

              <form onSubmit={handleSubmit} className="p-6 space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-gray-500 uppercase">Artisan Name *</label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. Yao Mensah"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      className="w-full px-4 py-2 border border-gray-200 rounded-xl focus:border-wood-300 outline-hidden text-sm font-medium"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-bold text-gray-500 uppercase">Specialist Role *</label>
                    <select
                      value={role}
                      onChange={(e) => setRole(e.target.value as EmployeeRole)}
                      className="w-full px-4 py-2 border border-gray-200 rounded-xl focus:border-wood-300 outline-hidden text-sm font-semibold text-gray-700 bg-white"
                    >
                      <option value="Carpenter">Carpenter (Joints & Framing)</option>
                      <option value="Carver">Carver (Ornamental Reliefs)</option>
                      <option value="Designer">Designer (Blueprints & CAD)</option>
                      <option value="Sander">Sander (Sanding & Softness)</option>
                      <option value="Polisher">Polisher (Lacquers & French Polish)</option>
                      <option value="Supervisor">Supervisor (Workshop & Production)</option>
                      <option value="Welder">Welder (Metalwork & Framing)</option>
                      <option value="Driver">Driver (Logistics & Deliveries)</option>
                      <option value="Security">Security (Facility & Assets)</option>
                      <option value="Marketer">Marketer (Sales & Marketing)</option>
                      <option value="Contractor">Contractor (Subcontractor & Specialist)</option>
                      <option value="Manager">Manager (Operations & Estimates)</option>
                      <option value="Apprentice">Apprentice (General Assistant)</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-gray-500 uppercase">Contact Phone *</label>
                    <input
                      type="tel"
                      required
                      placeholder="+232 76 333 444"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      className="w-full px-4 py-2 border border-gray-200 rounded-xl focus:border-wood-300 outline-hidden text-sm font-semibold font-mono text-gray-700"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-bold text-gray-500 uppercase">Email Address *</label>
                    <input
                      type="email"
                      required
                      placeholder="yao@aa-enterprise.com"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full px-4 py-2 border border-gray-200 rounded-xl focus:border-wood-300 outline-hidden text-sm font-medium"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-bold text-gray-500 uppercase flex items-center gap-1.5">
                    <KeyRound className="w-3.5 h-3.5 text-amber-600" />
                    <span>Initial Login Password / PIN (Defaults to {getRoleDefaultPassword(role)})</span>
                  </label>
                  <div className="relative">
                    <input
                      type={showInitialPassword ? 'text' : 'password'}
                      minLength={4}
                      placeholder={`Leave blank for default PIN (${getRoleDefaultPassword(role)})`}
                      value={initialPassword}
                      onChange={(e) => setInitialPassword(e.target.value)}
                      className="w-full pl-4 pr-10 py-2 border border-gray-200 rounded-xl focus:border-wood-300 outline-hidden text-sm font-mono"
                    />
                    <button
                      type="button"
                      onClick={() => setShowInitialPassword((v) => !v)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-gray-400 hover:text-gray-700 cursor-pointer"
                    >
                      {showInitialPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <div className="flex gap-2 pt-4">
                  <button 
                    type="button" 
                    onClick={handleCloseModal}
                    className="flex-1 py-2.5 rounded-xl border border-gray-200 text-gray-500 hover:bg-gray-50 text-sm font-bold transition"
                  >
                    Cancel
                  </button>
                  <button 
                    type="submit" 
                    className="flex-1 py-2.5 rounded-xl bg-wood-600 hover:bg-wood-700 text-white text-sm font-bold transition shadow-xs"
                  >
                    Register employee
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* ==========================================
          PRINT AREA: ARTISAN & STAFF WORKFORCE ROSTER
         ========================================== */}
      <div id="employees-print-area" className="hidden bg-white text-black p-6 space-y-6">
        <div className="print-header">
          <div className="flex items-center gap-3">
            <img src="/logo.svg" alt="Swedswood Logo" className="w-12 h-12 object-contain" />
            <div>
              <h1 className="text-xl font-black uppercase tracking-tight">SWEDS WOOD ENTERPRISE</h1>
              <p className="text-xs text-gray-600">2 Swed Free Avenue, Sussex &bull; Artisan &amp; Staff Workforce Registry</p>
            </div>
          </div>
          <div className="text-right text-xs font-mono">
            <p className="font-bold">Generated: {new Date().toLocaleDateString()}</p>
            <p>Total Staff: {sortedEmployees.length} &bull; Pending Requests: {registrationRequests.filter(r => r.status === 'Pending').length}</p>
          </div>
        </div>

        <div>
          <h2 className="text-sm font-black uppercase mb-2">Staff Roster ({sortedEmployees.length})</h2>
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-100 border-b border-slate-300 uppercase text-[10px]">
                <th className="py-2 px-2">Staff Name</th>
                <th className="py-2 px-2">Role</th>
                <th className="py-2 px-2">Status</th>
                <th className="py-2 px-2">Phone</th>
                <th className="py-2 px-2">Email</th>
                <th className="py-2 px-2">Hire Date</th>
                <th className="py-2 px-2 text-right">Assigned Jobs</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {sortedEmployees.map((emp) => {
                const jobCount = jobs.filter(j => j.assignedEmployees.includes(emp.id)).length;
                return (
                  <tr key={emp.id}>
                    <td className="py-1.5 px-2 font-bold">{emp.name}</td>
                    <td className="py-1.5 px-2">{emp.role}</td>
                    <td className="py-1.5 px-2">{emp.status}</td>
                    <td className="py-1.5 px-2 font-mono">{emp.phone}</td>
                    <td className="py-1.5 px-2">{emp.email}</td>
                    <td className="py-1.5 px-2 font-mono">{emp.hireDate}</td>
                    <td className="py-1.5 px-2 text-right font-mono">{jobCount}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {warningLetters.length > 0 && (
          <div>
            <h2 className="text-sm font-black uppercase mb-2">Disciplinary Warning Register ({warningLetters.length})</h2>
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-100 border-b border-slate-300 uppercase text-[10px]">
                  <th className="py-2 px-2">Date</th>
                  <th className="py-2 px-2">Employee</th>
                  <th className="py-2 px-2">Type</th>
                  <th className="py-2 px-2">Severity</th>
                  <th className="py-2 px-2">Reason</th>
                  <th className="py-2 px-2">Issued By</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {warningLetters.map((w) => (
                  <tr key={w.id}>
                    <td className="py-1.5 px-2 font-mono">{w.date}</td>
                    <td className="py-1.5 px-2 font-bold">{w.employeeName}</td>
                    <td className="py-1.5 px-2">{w.type}</td>
                    <td className="py-1.5 px-2">{w.severity}</td>
                    <td className="py-1.5 px-2">{w.reason}</td>
                    <td className="py-1.5 px-2">{w.issuedBy}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
