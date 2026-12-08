import { useState, useEffect, FormEvent } from 'react';
import { Job, JobItem, JobStatus, Customer, Employee, InventoryItem, JobMaterial, JobPayment, formatCurrency } from '../types';
import { 
  Plus, 
  Search, 
  Wrench, 
  Calendar, 
  DollarSign, 
  User, 
  Users, 
  Package, 
  CheckCircle2, 
  PlusCircle, 
  Clock, 
  CheckCircle, 
  ChevronRight, 
  CreditCard,
  ShieldAlert,
  FileText,
  Trash2,
  Receipt,
  ListOrdered,
  Edit2,
  X,
  Check,
  AlertCircle,
  FileSpreadsheet,
  Printer
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { printDocument } from '../utils/printHelper';

interface JobManagerProps {
  jobs: Job[];
  customers: Customer[];
  employees: Employee[];
  inventory: InventoryItem[];
  onCreateJob: (job: Omit<Job, 'id' | 'materialsUsed' | 'payments'>) => void;
  onUpdateJob?: (updatedJob: Job) => void;
  onDeleteJob?: (jobId: string) => void;
  onDeleteJobMaterial?: (jobId: string, itemId: string) => void;
  onUpdateJobPayment?: (jobId: string, payment: JobPayment) => void;
  onDeleteJobPayment?: (jobId: string, paymentId: string) => void;
  onUpdateJobStatus: (id: string, status: JobStatus) => void;
  onLogJobMaterial: (jobId: string, material: JobMaterial) => void;
  onRecordJobPayment: (jobId: string, payment: Omit<JobPayment, 'id'>) => void;
  showCreateModalOnLoad?: boolean;
  onCloseCreateModal?: () => void;
  currentUser?: Employee | null;
  onTriggerInvoice?: (jobId: string) => void;
  onTriggerProforma?: (jobId: string) => void;
  onTriggerReceipt?: (jobId: string) => void;
}

export default function JobManager({
  jobs,
  customers,
  employees,
  inventory,
  onCreateJob,
  onUpdateJob,
  onDeleteJob,
  onDeleteJobMaterial,
  onUpdateJobPayment,
  onDeleteJobPayment,
  onUpdateJobStatus,
  onLogJobMaterial,
  onRecordJobPayment,
  showCreateModalOnLoad = false,
  onCloseCreateModal,
  currentUser,
  onTriggerInvoice,
  onTriggerProforma,
  onTriggerReceipt
}: JobManagerProps) {
  const isAuditor = currentUser?.role === 'Auditor';
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<JobStatus | 'All'>('All');
  const [selectedJob, setSelectedJob] = useState<Job | null>(jobs[0] || null);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showMaterialModal, setShowMaterialModal] = useState(false);
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [showEditJobModal, setShowEditJobModal] = useState(false);

  // Form states - Create Job
  const [title, setTitle] = useState('');
  const [customerId, setCustomerId] = useState(customers[0]?.id || '');
  const [description, setDescription] = useState('');
  const [quantity, setQuantity] = useState<number>(1);
  const [assignedStaff, setAssignedStaff] = useState<string[]>([]);
  const [startDate, setStartDate] = useState('2026-07-20');
  const [dueDate, setDueDate] = useState('2026-08-20');
  const [quoteAmount, setQuoteAmount] = useState(5000);
  const [items, setItems] = useState<JobItem[]>([
    { id: '1', description: 'Item 1 - Primary Woodwork Unit', quantity: 1, unitCost: 5000, totalCost: 5000 }
  ]);

  // Form states - Edit Job
  const [editJobTitle, setEditJobTitle] = useState('');
  const [editJobCustomerId, setEditJobCustomerId] = useState('');
  const [editJobDescription, setEditJobDescription] = useState('');
  const [editJobQuantity, setEditJobQuantity] = useState<number>(1);
  const [editJobAssignedStaff, setEditJobAssignedStaff] = useState<string[]>([]);
  const [editJobStartDate, setEditJobStartDate] = useState('');
  const [editJobDueDate, setEditJobDueDate] = useState('');
  const [editJobQuoteAmount, setEditJobQuoteAmount] = useState(5000);
  const [editJobItems, setEditJobItems] = useState<JobItem[]>([]);

  // Form states - Log Material (with Date, Real-Time of Entry & Movement Purpose)
  const [materialItemId, setMaterialItemId] = useState(inventory[0]?.id || '');
  const [materialQty, setMaterialQty] = useState(10);
  const [materialDate, setMaterialDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [materialPurpose, setMaterialPurpose] = useState('');
  const [liveClock, setLiveClock] = useState<Date>(() => new Date());

  useEffect(() => {
    const timer = setInterval(() => setLiveClock(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const liveTimeStr = liveClock.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: true });
  const operatorLabel = currentUser ? `${currentUser.name} (${currentUser.role})` : 'System Admin';

  // Form states - Record Payment
  const [paymentAmount, setPaymentAmount] = useState(2500);
  const [paymentMethod, setPaymentMethod] = useState<'Cash' | 'Bank Transfer' | 'Check' | 'Mobile Money'>('Bank Transfer');

  // Edit and Delete payment states
  const [showEditPaymentModal, setShowEditPaymentModal] = useState(false);
  const [editingPayment, setEditingPayment] = useState<JobPayment | null>(null);
  const [editPaymentAmount, setEditPaymentAmount] = useState<number>(0);
  const [editPaymentMethod, setEditPaymentMethod] = useState<'Cash' | 'Bank Transfer' | 'Check' | 'Mobile Money'>('Cash');
  const [editPaymentDate, setEditPaymentDate] = useState<string>('');
  const [editPaymentNote, setEditPaymentNote] = useState<string>('');
  const [editPaymentError, setEditPaymentError] = useState<string | null>(null);
  const [paymentToDelete, setPaymentToDelete] = useState<JobPayment | null>(null);

  // Multi-item helper handlers for Create Job
  const handleAddItem = () => {
    setItems(prev => [
      ...prev,
      { id: Date.now().toString(), description: `Item ${prev.length + 1} - `, quantity: 1, unitCost: 0, totalCost: 0 }
    ]);
  };

  const handleUpdateItem = (index: number, field: keyof JobItem, value: any) => {
    setItems(prev => {
      const updated = [...prev];
      const item = { ...updated[index] };
      if (field === 'description') {
        item.description = String(value);
      } else if (field === 'quantity') {
        item.quantity = Math.max(1, parseInt(value) || 1);
        item.totalCost = item.quantity * item.unitCost;
      } else if (field === 'unitCost') {
        item.unitCost = Math.max(0, Number(value) || 0);
        item.totalCost = item.quantity * item.unitCost;
      }
      updated[index] = item;
      
      const total = updated.reduce((sum, it) => sum + (it.totalCost || 0), 0);
      setQuoteAmount(total);
      return updated;
    });
  };

  const handleRemoveItem = (index: number) => {
    if (items.length <= 1) return;
    setItems(prev => {
      const updated = prev.filter((_, i) => i !== index);
      const total = updated.reduce((sum, it) => sum + (it.totalCost || 0), 0);
      setQuoteAmount(total);
      return updated;
    });
  };

  // Multi-item helper handlers for Edit Job
  const handleEditAddItem = () => {
    setEditJobItems(prev => [
      ...prev,
      { id: Date.now().toString(), description: `Item ${prev.length + 1} - `, quantity: 1, unitCost: 0, totalCost: 0 }
    ]);
  };

  const handleEditUpdateItem = (index: number, field: keyof JobItem, value: any) => {
    setEditJobItems(prev => {
      const updated = [...prev];
      const item = { ...updated[index] };
      if (field === 'description') {
        item.description = String(value);
      } else if (field === 'quantity') {
        item.quantity = Math.max(1, parseInt(value) || 1);
        item.totalCost = item.quantity * item.unitCost;
      } else if (field === 'unitCost') {
        item.unitCost = Math.max(0, Number(value) || 0);
        item.totalCost = item.quantity * item.unitCost;
      }
      updated[index] = item;
      
      const total = updated.reduce((sum, it) => sum + (it.totalCost || 0), 0);
      setEditJobQuoteAmount(total);
      return updated;
    });
  };

  const handleEditRemoveItem = (index: number) => {
    if (editJobItems.length <= 1) return;
    setEditJobItems(prev => {
      const updated = prev.filter((_, i) => i !== index);
      const total = updated.reduce((sum, it) => sum + (it.totalCost || 0), 0);
      setEditJobQuoteAmount(total);
      return updated;
    });
  };

  // Handle auto modal trigger
  useEffect(() => {
    if (showCreateModalOnLoad) {
      setShowCreateModal(true);
    }
  }, [showCreateModalOnLoad]);

  const handleOpenEditModal = (job: Job) => {
    setEditJobTitle(job.title);
    setEditJobCustomerId(job.customerId);
    setEditJobDescription(job.description);
    setEditJobQuantity(job.quantity || 1);
    setEditJobAssignedStaff(job.assignedEmployees);
    setEditJobStartDate(job.startDate);
    setEditJobDueDate(job.dueDate);
    setEditJobQuoteAmount(job.quoteAmount);
    if (job.items && job.items.length > 0) {
      setEditJobItems(job.items);
    } else {
      setEditJobItems([
        { id: '1', description: job.title || 'Woodwork Item 1', quantity: job.quantity || 1, unitCost: job.quoteAmount, totalCost: job.quoteAmount }
      ]);
    }
    setShowEditJobModal(true);
  };

  const handleEditJobSubmit = (e: FormEvent) => {
    e.preventDefault();
    const activeSelectedJob = jobs.find(j => j.id === selectedJob?.id) || selectedJob;
    if (!activeSelectedJob || !editJobTitle.trim() || !editJobCustomerId) return;

    const customer = customers.find(c => c.id === editJobCustomerId);
    if (!customer) return;

    const validItems = editJobItems.filter(i => i.description.trim().length > 0);
    const calculatedQuote = editJobItems.reduce((sum, i) => sum + (i.totalCost || (i.quantity * i.unitCost) || 0), 0) || editJobQuoteAmount;
    const totalQty = editJobItems.reduce((sum, i) => sum + (i.quantity || 1), 0) || editJobQuantity || 1;

    const updated: Job = {
      ...activeSelectedJob,
      title: editJobTitle,
      customerId: editJobCustomerId,
      customerName: customer.name,
      description: editJobDescription,
      quantity: totalQty,
      items: validItems.length > 0 ? validItems : activeSelectedJob.items,
      assignedEmployees: editJobAssignedStaff,
      startDate: editJobStartDate,
      dueDate: editJobDueDate,
      quoteAmount: calculatedQuote,
      laborCost: activeSelectedJob.laborCost || 0,
      otherCosts: activeSelectedJob.otherCosts || 0
    };

    if (onUpdateJob) {
      onUpdateJob(updated);
    }
    setSelectedJob(updated);
    setShowEditJobModal(false);
  };

  const handleCreateJobSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !customerId) return;

    const customer = customers.find(c => c.id === customerId);
    if (!customer) return;

    const validItems = items.filter(i => i.description.trim().length > 0);
    const calculatedQuote = items.reduce((sum, i) => sum + (i.totalCost || (i.quantity * i.unitCost) || 0), 0) || quoteAmount;
    const totalQty = items.reduce((sum, i) => sum + (i.quantity || 1), 0) || quantity || 1;

    onCreateJob({
      customerId,
      customerName: customer.name,
      title,
      description,
      quantity: totalQty,
      items: validItems.length > 0 ? validItems : [
        { id: '1', description: title, quantity: quantity || 1, unitCost: quoteAmount, totalCost: quoteAmount }
      ],
      assignedEmployees: assignedStaff,
      status: 'Quote',
      startDate,
      dueDate,
      quoteAmount: calculatedQuote,
      laborCost: 0,
      otherCosts: 0
    });

    // Reset Form
    setTitle('');
    setDescription('');
    setQuantity(1);
    setAssignedStaff([]);
    setQuoteAmount(5000);
    setItems([{ id: '1', description: 'Item 1 - Primary Woodwork Unit', quantity: 1, unitCost: 5000, totalCost: 5000 }]);
    
    setShowCreateModal(false);
    if (onCloseCreateModal) onCloseCreateModal();
  };

  const handleLogMaterialSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!selectedJob || !materialItemId || !materialPurpose.trim()) return;

    const item = inventory.find(i => i.id === materialItemId);
    if (!item) return;

    if (item.currentStock < materialQty) {
      alert(`Insufficient Inventory! Only ${item.currentStock} ${item.unit} available for ${item.name}.`);
      return;
    }

    const now = new Date();
    const timeStr = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: true });

    onLogJobMaterial(selectedJob.id, {
      itemId: materialItemId,
      name: item.name,
      quantity: materialQty,
      unitCost: item.unitCost,
      totalCost: materialQty * item.unitCost,
      date: materialDate || now.toISOString().split('T')[0],
      time: timeStr,
      timestamp: now.toISOString(),
      purpose: materialPurpose.trim(),
      recordedBy: operatorLabel
    });

    setShowMaterialModal(false);
    // Refresh selectedJob context manually to reflect the added material
    const updatedJob = jobs.find(j => j.id === selectedJob.id);
    if (updatedJob) setSelectedJob(updatedJob);
  };

  const handleRecordPaymentSubmit = (e: FormEvent, shouldTriggerReceipt: boolean = false) => {
    e.preventDefault();
    if (!selectedJob) return;

    const paid = selectedJob.payments.reduce((sum, p) => sum + p.amount, 0);
    const remaining = selectedJob.quoteAmount - paid;
    const targetJobId = selectedJob.id;

    if (paymentAmount > remaining) {
      alert(`Overpayment warning: Remaining outstanding is only ${formatCurrency(remaining)}. Adjusting payment amount to match exactly.`);
      onRecordJobPayment(targetJobId, {
        amount: remaining,
        date: new Date().toISOString().split('T')[0],
        method: paymentMethod
      });
    } else {
      onRecordJobPayment(targetJobId, {
        amount: paymentAmount,
        date: new Date().toISOString().split('T')[0],
        method: paymentMethod
      });
    }

    setShowPaymentModal(false);
    // Refresh context
    const updatedJob = jobs.find(j => j.id === targetJobId);
    if (updatedJob) setSelectedJob(updatedJob);

    if (shouldTriggerReceipt && onTriggerReceipt) {
      onTriggerReceipt(targetJobId);
    }
  };

  const handleOpenEditPaymentModal = (p: JobPayment) => {
    setEditingPayment(p);
    setEditPaymentAmount(p.amount);
    setEditPaymentMethod((p.method as any) === 'Cheque' ? 'Check' : p.method);
    setEditPaymentDate(p.date || new Date().toISOString().split('T')[0]);
    setEditPaymentNote(p.note || '');
    setEditPaymentError(null);
    setShowEditPaymentModal(true);
  };

  const handleUpdatePaymentSubmit = (e: FormEvent) => {
    e.preventDefault();
    const activeSelectedJob = jobs.find(j => j.id === selectedJob?.id) || selectedJob;
    if (!activeSelectedJob || !editingPayment) return;

    if (editPaymentAmount <= 0) {
      setEditPaymentError('Payment amount must be greater than 0');
      return;
    }

    const updatedPayment: JobPayment = {
      ...editingPayment,
      amount: editPaymentAmount,
      method: editPaymentMethod,
      date: editPaymentDate,
      note: editPaymentNote
    };

    if (onUpdateJobPayment) {
      onUpdateJobPayment(activeSelectedJob.id, updatedPayment);
    } else if (onUpdateJob) {
      const updatedPayments = activeSelectedJob.payments.map(p => p.id === editingPayment.id ? updatedPayment : p);
      onUpdateJob({ ...activeSelectedJob, payments: updatedPayments });
    }

    setShowEditPaymentModal(false);
    setEditingPayment(null);
    setEditPaymentError(null);
  };

  const handleConfirmDeletePayment = () => {
    const activeSelectedJob = jobs.find(j => j.id === selectedJob?.id) || selectedJob;
    if (!activeSelectedJob || !paymentToDelete) return;

    if (onDeleteJobPayment) {
      onDeleteJobPayment(activeSelectedJob.id, paymentToDelete.id);
    } else if (onUpdateJob) {
      const updatedPayments = activeSelectedJob.payments.filter(p => p.id !== paymentToDelete.id);
      onUpdateJob({ ...activeSelectedJob, payments: updatedPayments });
    }
    setPaymentToDelete(null);
  };

  const toggleStaffAssignment = (staffId: string) => {
    if (assignedStaff.includes(staffId)) {
      setAssignedStaff(assignedStaff.filter(id => id !== staffId));
    } else {
      setAssignedStaff([...assignedStaff, staffId]);
    }
  };

  // Filters logic
  const filteredJobs = jobs.filter(j => {
    const matchesSearch = j.title.toLowerCase().includes(searchTerm.toLowerCase()) || j.customerName.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesStatus = statusFilter === 'All' || j.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  const activeSelectedJob = jobs.find(j => j.id === selectedJob?.id) || selectedJob;

  return (
    <div className="space-y-6">
      
      {/* Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 bg-white p-6 rounded-2xl border border-wood-100 shadow-xs">
        <div>
          <h1 className="text-2xl font-display font-bold text-wood-900 tracking-tight">
            Commissions & Job Lists
          </h1>
          <p className="text-sm text-gray-500 mt-1">
            Initiate commissions, allocate artisan hours, update completion pipelines, and log materials consumed.
          </p>
        </div>
        
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => printDocument('jobs')}
            className="flex items-center gap-1.5 px-4 py-2.5 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold transition shadow-xs cursor-pointer"
            title="Print Commissions Queue & Selected Job Dossier"
          >
            <Printer className="w-4 h-4 text-amber-400" />
            <span>Print Job Lists</span>
          </button>

          {!isAuditor ? (
            <button 
              onClick={() => setShowCreateModal(true)}
              className="flex items-center gap-1.5 px-4 py-2.5 bg-wood-600 hover:bg-wood-700 text-white rounded-xl text-xs font-semibold transition shadow-xs self-start sm:self-auto cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>New Job</span>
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
        
        {/* Left Side: Search & Filterable Job Cards */}
        <div className="lg:col-span-1 flex flex-col h-[650px] bg-white rounded-2xl border border-wood-100 shadow-xs overflow-hidden">
          <div className="p-4 border-b border-gray-100 space-y-3">
            <div className="relative">
              <Search className="w-4 h-4 text-gray-400 absolute left-3 top-3" />
              <input
                type="text"
                placeholder="Search job or client..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-9 pr-4 py-2 text-sm bg-gray-50 border border-gray-200 focus:border-wood-300 focus:bg-white rounded-xl outline-hidden font-medium text-gray-800 placeholder-gray-400"
              />
            </div>

            {/* Status Select filter */}
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as JobStatus | 'All')}
              className="w-full px-3 py-2 text-xs font-bold border border-gray-100 rounded-xl bg-gray-50 text-gray-600 focus:outline-hidden"
            >
              <option value="All">All Statuses</option>
              <option value="Quote">Quote / Price estimate</option>
              <option value="In Progress">In Progress (Cutting / Assembly)</option>
              <option value="Ready for Sander">Ready for Sander</option>
              <option value="Ready for Polishing">Ready for Polishing</option>
              <option value="Completed">Completed Work</option>
              <option value="Delivered">Delivered & Set up</option>
            </select>
          </div>

          <div className="flex-1 overflow-y-auto divide-y divide-gray-50">
            {filteredJobs.length === 0 ? (
              <div className="text-center py-12 text-gray-400 text-sm">
                No woodwork jobs logged under this status.
              </div>
            ) : (
              filteredJobs.map(job => {
                const isActive = activeSelectedJob?.id === job.id;
                const paid = job.payments.reduce((sum, p) => sum + p.amount, 0);
                const completePercent = Math.round((paid / job.quoteAmount) * 100);

                return (
                  <div
                    key={job.id}
                    onClick={() => setSelectedJob(job)}
                    className={`w-full text-left p-4 hover:bg-wood-50/20 transition flex flex-col gap-2 cursor-pointer ${isActive ? 'bg-wood-50/50 border-r-4 border-wood-600' : ''}`}
                  >
                    <div className="flex items-start justify-between gap-1 w-full">
                      <h4 className="text-sm font-bold text-gray-800 line-clamp-2 pr-2">{job.title}</h4>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <span className={`text-[9px] font-extrabold px-2 py-0.5 rounded border whitespace-nowrap uppercase ${job.status === 'Completed' || job.status === 'Delivered' ? 'bg-emerald-50 text-emerald-700 border-emerald-100' : 'bg-amber-50 text-amber-700 border-amber-100'}`}>
                          {job.status}
                        </span>
                        {!isAuditor && onDeleteJob && (
                          <button
                            onClick={(evt) => {
                              evt.stopPropagation();
                              if (window.confirm(`Delete job "${job.title}"?`)) {
                                onDeleteJob(job.id);
                                if (selectedJob?.id === job.id) {
                                  setSelectedJob(null);
                                }
                              }
                            }}
                            className="p-1 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition"
                            title="Delete Job"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="flex justify-between items-center text-[11px] font-bold text-gray-400">
                      <span>Client: {job.customerName}</span>
                      <span className="text-[10px] font-extrabold px-1.5 py-0.5 bg-wood-100/70 text-wood-900 rounded font-mono">
                        {job.items && job.items.length > 0 ? `${job.items.length} Line Items` : `Qty: ${job.quantity || 1}`}
                      </span>
                    </div>
                    
                    <div className="flex items-center justify-between mt-1 text-[10px] text-gray-400 font-semibold w-full font-mono">
                      <span>Val: {formatCurrency(job.quoteAmount, 0)}</span>
                      <span>Paid: {completePercent}%</span>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Right Side: Detailed Production & Material Consumables dashboard */}
        <div className="lg:col-span-2 space-y-6">
          {activeSelectedJob ? (
            <div className="space-y-6">
              
              {/* Pipeline Status Stepper Header */}
              <div className="bg-white p-5 rounded-2xl border border-wood-100 shadow-xs space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <h2 className="text-base font-bold text-gray-900 font-display">{activeSelectedJob.title}</h2>
                      {onTriggerInvoice && (
                        <button
                          type="button"
                          onClick={() => onTriggerInvoice(activeSelectedJob.id)}
                          className="px-2.5 py-1 text-[10px] font-black uppercase text-white bg-wood-950 hover:bg-wood-900 rounded-md transition flex items-center gap-1 cursor-pointer"
                          title="Open Official Invoice for this job"
                        >
                          <FileText className="w-3 h-3 text-amber-400" />
                          <span>Invoice</span>
                        </button>
                      )}
                      {onTriggerProforma && (
                        <button
                          type="button"
                          onClick={() => onTriggerProforma(activeSelectedJob.id)}
                          className="px-2.5 py-1 text-[10px] font-black uppercase text-amber-950 bg-amber-300 hover:bg-amber-400 border border-amber-400 rounded-md transition flex items-center gap-1 cursor-pointer"
                          title="Open Proforma Quote for this job"
                        >
                          <FileSpreadsheet className="w-3 h-3 text-amber-950" />
                          <span>Proforma</span>
                        </button>
                      )}
                      {onTriggerReceipt && (
                        <button
                          type="button"
                          onClick={() => onTriggerReceipt(activeSelectedJob.id)}
                          className="px-2.5 py-1 text-[10px] font-black uppercase text-emerald-950 bg-emerald-100 hover:bg-emerald-200 border border-emerald-300 rounded-md transition flex items-center gap-1 cursor-pointer"
                          title="Open Clearance Receipt Desk for this job"
                        >
                          <Receipt className="w-3 h-3 text-emerald-700" />
                          <span>Receipt</span>
                        </button>
                      )}
                      {!isAuditor && (
                        <button
                          onClick={() => handleOpenEditModal(activeSelectedJob)}
                          className="px-2 py-0.5 text-[10px] font-black uppercase text-wood-800 bg-wood-50 hover:bg-wood-100 border border-wood-200 rounded-md transition cursor-pointer"
                        >
                          Edit
                        </button>
                      )}
                      {!isAuditor && onDeleteJob && (
                        <button
                          onClick={() => {
                            if (window.confirm(`Are you sure you want to delete job "${activeSelectedJob.title}"? This action cannot be undone.`)) {
                              onDeleteJob(activeSelectedJob.id);
                              setSelectedJob(null);
                            }
                          }}
                          className="px-2.5 py-0.5 text-[10px] font-extrabold uppercase text-rose-800 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-md transition flex items-center gap-1 shadow-xs cursor-pointer"
                          title="Delete Woodwork Job"
                        >
                          <Trash2 className="w-3 h-3 text-rose-600" />
                          <span>Delete Job</span>
                        </button>
                      )}
                    </div>
                    <p className="text-xs text-gray-400 mt-0.5 flex items-center gap-2 flex-wrap font-medium">
                      <span>Comm ID: {activeSelectedJob.id}</span>
                      <span>&bull;</span>
                      <span>Client: {activeSelectedJob.customerName}</span>
                      <span>&bull;</span>
                      <span className="font-bold text-wood-900 bg-wood-100/80 px-2 py-0.5 rounded text-[11px]">
                        Qty: {activeSelectedJob.quantity || 1} {activeSelectedJob.quantity && activeSelectedJob.quantity > 1 ? 'units' : 'unit'}
                      </span>
                    </p>
                  </div>

                  {/* Status Progression Trigger */}
                  {activeSelectedJob.status !== 'Delivered' && !isAuditor && (
                    <button
                      onClick={() => {
                        const statuses: JobStatus[] = ['Quote', 'In Progress', 'Ready for Sander', 'Ready for Polishing', 'Completed', 'Delivered'];
                        const currentIndex = statuses.indexOf(activeSelectedJob.status);
                        if (currentIndex < statuses.length - 1) {
                          onUpdateJobStatus(activeSelectedJob.id, statuses[currentIndex + 1]);
                        }
                      }}
                      className="flex items-center gap-1 px-3 py-1.5 bg-wood-100 hover:bg-wood-200 border border-wood-200 text-wood-900 rounded-xl text-xs font-extrabold transition shadow-xs"
                    >
                      <span>Advance to: {
                        activeSelectedJob.status === 'Quote' ? 'In Progress' :
                        activeSelectedJob.status === 'In Progress' ? 'Ready for Sander' :
                        activeSelectedJob.status === 'Ready for Sander' ? 'Ready for Polishing' :
                        activeSelectedJob.status === 'Ready for Polishing' ? 'Completed' : 'Delivered'
                      }</span>
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                {/* Stepper Dots/labels */}
                <div className="grid grid-cols-6 gap-1 pt-3 border-t border-gray-50 text-[9px] font-extrabold text-center uppercase tracking-wide">
                  {(['Quote', 'In Progress', 'Ready for Sander', 'Ready for Polishing', 'Completed', 'Delivered'] as JobStatus[]).map((st, idx) => {
                    const statuses = ['Quote', 'In Progress', 'Ready for Sander', 'Ready for Polishing', 'Completed', 'Delivered'];
                    const activeIdx = statuses.indexOf(activeSelectedJob.status);
                    const isDone = idx <= activeIdx;
                    return (
                      <div key={st} className="space-y-1.5">
                        <div className={`h-1.5 rounded-full ${isDone ? 'bg-wood-600' : 'bg-gray-200'}`} />
                        <span className={isDone ? 'text-wood-900' : 'text-gray-300'}>{st.replace('Ready for ', '')}</span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Commission Metadata Grid */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="bg-white p-5 rounded-2xl border border-wood-100 shadow-xs flex items-center justify-between">
                  <div>
                    <span className="text-[10px] text-gray-400 font-bold uppercase block">Timeline</span>
                    <span className="text-xs font-semibold text-gray-700 font-mono block mt-1">{activeSelectedJob.startDate}</span>
                    <span className="text-[10px] text-gray-400 block font-semibold uppercase mt-0.5">to</span>
                    <span className="text-xs font-extrabold text-wood-800 font-mono block">{activeSelectedJob.dueDate}</span>
                  </div>
                  <Calendar className="w-6 h-6 text-wood-500 bg-wood-50 p-1 rounded border border-wood-100" />
                </div>

                <div className="bg-white p-5 rounded-2xl border border-wood-100 shadow-xs flex items-center justify-between">
                  <div>
                    <span className="text-[10px] text-gray-400 font-bold uppercase block">Assigned Artisans</span>
                    <div className="flex flex-col gap-1 mt-1.5">
                      {activeSelectedJob.assignedEmployees.map(empId => {
                        const emp = employees.find(e => e.id === empId);
                        if (!emp) return null;
                        return (
                          <span key={empId} className="text-xs font-semibold text-gray-700">
                            &bull; {emp.name} ({emp.role})
                          </span>
                        );
                      })}
                    </div>
                  </div>
                  <Users className="w-6 h-6 text-blue-500 bg-blue-50 p-1 rounded border border-blue-100" />
                </div>

                {/* Payments Overview Card */}
                <div className="bg-white p-5 rounded-2xl border border-wood-100 shadow-xs flex flex-col justify-between">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] text-gray-400 font-bold uppercase">Payments Clearing</span>
                    <div className="flex items-center gap-2">
                      {!isAuditor && (
                        <button 
                          onClick={() => setShowPaymentModal(true)}
                          className="text-[10px] text-emerald-700 font-extrabold hover:underline cursor-pointer"
                        >
                          Receive Payment
                        </button>
                      )}
                    </div>
                  </div>
                  <div className="mt-2">
                    <p className="text-lg font-bold font-mono text-gray-800">
                      {formatCurrency(activeSelectedJob.payments.reduce((sum, p) => sum + p.amount, 0), 0)} 
                      <span className="text-xs text-gray-400 font-sans font-normal"> / {formatCurrency(activeSelectedJob.quoteAmount, 0)}</span>
                    </p>
                    <p className="text-[10px] text-gray-400 font-medium mt-1">
                      Outstanding: <strong className="font-mono text-gray-600">
                        {formatCurrency(activeSelectedJob.quoteAmount - activeSelectedJob.payments.reduce((sum, p) => sum + p.amount, 0), 0)}
                      </strong>
                    </p>
                  </div>
                </div>
              </div>

              {/* Itemized Production Scope & Line Items Card (Recorded for Invoice Printout) */}
              <div className="bg-white p-5 rounded-2xl border border-wood-100 shadow-xs space-y-4">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <div>
                    <h3 className="font-display font-bold text-gray-900 flex items-center gap-1.5 text-sm">
                      <ListOrdered className="w-4 h-4 text-wood-600" />
                      Recorded Job Line Items ({activeSelectedJob.items?.length || 1})
                    </h3>
                    <p className="text-[11px] text-gray-500 mt-0.5">
                      Itemized carpentry units and specifications recorded under this job commission.
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    {!isAuditor && (
                      <button
                        onClick={() => handleOpenEditModal(activeSelectedJob)}
                        className="flex items-center gap-1 text-[10px] font-bold text-wood-700 bg-wood-50 px-2.5 py-1.5 rounded-lg border border-wood-200 hover:bg-wood-100 transition cursor-pointer"
                      >
                        <PlusCircle className="w-3.5 h-3.5" />
                        <span>Edit / Add Items</span>
                      </button>
                    )}
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="bg-gray-50 text-gray-400 font-bold uppercase text-[10px] border-b border-gray-100">
                        <th className="py-2.5 px-3">Item # & Description</th>
                        <th className="py-2.5 px-3 text-center">Qty</th>
                        <th className="py-2.5 px-3 text-right">Unit Cost (Le)</th>
                        <th className="py-2.5 px-3 text-right">Total Line Cost (Le)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100 text-gray-700">
                      {(!activeSelectedJob.items || activeSelectedJob.items.length === 0) ? (
                        <tr>
                          <td className="py-3 px-3 font-bold text-gray-800">
                            {activeSelectedJob.title}
                            {activeSelectedJob.description && (
                              <span className="block text-[10px] text-gray-400 font-normal italic">{activeSelectedJob.description}</span>
                            )}
                          </td>
                          <td className="py-3 px-3 text-center font-mono font-bold">{activeSelectedJob.quantity || 1}</td>
                          <td className="py-3 px-3 text-right font-mono">{formatCurrency(activeSelectedJob.quoteAmount, 0)}</td>
                          <td className="py-3 px-3 text-right font-mono font-bold text-gray-900">{formatCurrency(activeSelectedJob.quoteAmount, 0)}</td>
                        </tr>
                      ) : (
                        activeSelectedJob.items.map((item, idx) => (
                          <tr key={item.id || idx} className="hover:bg-wood-50/20">
                            <td className="py-2.5 px-3 font-bold text-gray-800">
                              <span className="text-wood-600 font-mono mr-1.5 font-black">#{idx + 1}</span>
                              {item.description}
                            </td>
                            <td className="py-2.5 px-3 text-center font-mono font-bold bg-wood-50/50 rounded">
                              {item.quantity}
                            </td>
                            <td className="py-2.5 px-3 text-right font-mono font-medium text-gray-600">
                              {formatCurrency(item.unitCost, 0)}
                            </td>
                            <td className="py-2.5 px-3 text-right font-mono font-bold text-gray-900">
                              {formatCurrency(item.totalCost || (item.quantity * item.unitCost), 0)}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                    <tfoot>
                      <tr className="bg-wood-50/70 font-bold border-t border-wood-100 text-gray-900">
                        <td colSpan={3} className="py-2.5 px-3 uppercase text-[10px] text-wood-900 font-black">
                          Total Quote Amount ({activeSelectedJob.items?.length || 1} line item{(activeSelectedJob.items?.length || 1) > 1 ? 's' : ''}):
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono text-sm text-wood-900 font-extrabold">
                          {formatCurrency(activeSelectedJob.quoteAmount, 0)}
                        </td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              </div>

              {/* Consumer Materials Card - Live subtraction & real-time audit tracking */}
              <div className="bg-white p-5 rounded-2xl border border-wood-100 shadow-xs space-y-4">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <div>
                    <h3 className="font-display font-bold text-gray-900 flex items-center gap-1.5">
                      <Package className="w-4 h-4 text-wood-600" />
                      Consumed Wood, Hardware &amp; Finishes (Real-Time Stock-Out Audit)
                    </h3>
                    <p className="text-[11px] text-gray-500 mt-0.5">
                      Every stock movement logged here records date, real-time of entry, operator, and movement purpose in the Inventory Audit Trail.
                    </p>
                  </div>
                  {!isAuditor && (
                    <button
                      onClick={() => {
                        setMaterialDate(new Date().toISOString().split('T')[0]);
                        setMaterialPurpose(`Issued to Workshop Job: ${activeSelectedJob.title} (${activeSelectedJob.customerName})`);
                        setShowMaterialModal(true);
                      }}
                      className="flex items-center gap-1 text-[10px] font-bold text-wood-700 bg-wood-50 px-2.5 py-1.5 rounded-lg border border-wood-200 hover:bg-wood-100 transition cursor-pointer"
                    >
                      <PlusCircle className="w-3.5 h-3.5" />
                      <span>Log material used</span>
                    </button>
                  )}
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="bg-gray-50 text-gray-400 font-bold uppercase text-[10px] border-b border-gray-100">
                        <th className="py-2.5 px-3">Date &amp; Real-Time</th>
                        <th className="py-2.5 px-3">Raw Material</th>
                        <th className="py-2.5 px-3">Description / Purpose of Stock Movement</th>
                        <th className="py-2.5 px-3 text-right">Qty Consumed</th>
                        <th className="py-2.5 px-3 text-right">Unit Cost</th>
                        <th className="py-2.5 px-3 text-right">Total Cost</th>
                        {!isAuditor && onDeleteJobMaterial && <th className="py-2.5 px-3 text-center">Action</th>}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-50 text-gray-600">
                      {activeSelectedJob.materialsUsed.length === 0 ? (
                        <tr>
                          <td colSpan={7} className="text-center py-6 text-gray-400 font-medium">
                            No wood, hardware, or polish sheets logged to this commission yet.
                          </td>
                        </tr>
                      ) : (
                        activeSelectedJob.materialsUsed.map((mat, i) => (
                          <tr key={`${mat.itemId}-${i}`}>
                            <td className="py-2 px-3 font-mono text-[11px] whitespace-nowrap">
                              <div className="font-bold text-gray-800">{mat.date || activeSelectedJob.startDate}</div>
                              <div className="text-[10px] text-emerald-700 font-semibold">{mat.time || 'Real-Time Logged'}</div>
                            </td>
                            <td className="py-2 px-3">
                              <div className="font-bold text-gray-800">{mat.name}</div>
                              {mat.recordedBy && (
                                <div className="text-[10px] text-gray-400">By: {mat.recordedBy}</div>
                              )}
                            </td>
                            <td className="py-2 px-3 text-xs text-gray-700 max-w-[220px]">
                              {mat.purpose || `Allocated to Job: ${activeSelectedJob.title}`}
                            </td>
                            <td className="py-2 px-3 text-right font-mono font-semibold">{mat.quantity}</td>
                            <td className="py-2 px-3 text-right font-mono">{formatCurrency(mat.unitCost)}</td>
                            <td className="py-2 px-3 text-right font-mono font-bold text-gray-800">
                              {formatCurrency(mat.totalCost)}
                            </td>
                            {!isAuditor && onDeleteJobMaterial && (
                              <td className="py-2 px-3 text-center">
                                <button
                                  onClick={() => {
                                    if (window.confirm(`Delete material log for "${mat.name}"?`)) {
                                      onDeleteJobMaterial(activeSelectedJob.id, mat.itemId);
                                    }
                                  }}
                                  className="p-1 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded transition cursor-pointer"
                                  title="Delete Material Log"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </td>
                            )}
                          </tr>
                        ))
                      )}
                    </tbody>
                    {activeSelectedJob.materialsUsed.length > 0 && (
                      <tfoot>
                        <tr className="bg-wood-50/50 font-bold border-t border-gray-100 text-gray-800">
                          <td colSpan={5} className="py-2.5 px-3 uppercase text-[10px]">Accumulated Materials Expense:</td>
                          <td className="py-2.5 px-3 text-right font-mono text-sm">
                            {formatCurrency(activeSelectedJob.materialsUsed.reduce((sum, m) => sum + m.totalCost, 0))}
                          </td>
                          {!isAuditor && onDeleteJobMaterial && <td></td>}
                        </tr>
                      </tfoot>
                    )}
                  </table>
                </div>
              </div>

              {/* Payments History Ledger Card */}
              <div className="bg-white p-5 rounded-2xl border border-wood-100 shadow-xs space-y-3">
                <h3 className="font-display font-bold text-gray-900 flex items-center gap-1.5">
                  <CreditCard className="w-4 h-4 text-emerald-600" />
                  Cleared Invoices Ledger
                </h3>

                {activeSelectedJob.payments.length === 0 ? (
                  <p className="text-xs text-gray-400 text-center py-4 bg-gray-50/50 rounded-xl">
                    No payment logs recorded yet.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {activeSelectedJob.payments.map((p, i) => (
                      <div key={p.id} className="p-3 bg-emerald-50/30 rounded-xl border border-emerald-100 flex items-center justify-between text-xs">
                        <div>
                          <span className="font-mono text-gray-500">{p.date}</span>
                          <span className="mx-2 text-gray-300">|</span>
                          <span className="font-bold text-gray-800">{p.method} Clear</span>
                          {p.note && <span className="block text-[10px] text-gray-400 font-medium">{p.note}</span>}
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-bold text-emerald-800">+{formatCurrency(p.amount)}</span>
                          {!isAuditor && (
                            <button
                              onClick={() => handleOpenEditPaymentModal(p)}
                              className="p-1 text-gray-400 hover:text-wood-700 hover:bg-wood-50 rounded transition ml-1 cursor-pointer"
                              title="Edit Payment Record"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                          {!isAuditor && onDeleteJobPayment && (
                            <button
                              onClick={() => setPaymentToDelete(p)}
                              className="p-1 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded transition cursor-pointer"
                              title="Delete Payment Record"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

            </div>
          ) : (
            <div className="text-center py-20 bg-white rounded-2xl border border-wood-100 text-gray-400">
              Please register or select a woodwork commission from the sidebar.
            </div>
          )}
        </div>

      </div>

      {/* MODAL 1: Create Custom Woodwork Job */}
      <AnimatePresence>
        {showCreateModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
            <motion.div 
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-white rounded-2xl border border-wood-100 shadow-xl w-full max-w-xl overflow-hidden"
            >
              <div className="bg-wood-950 p-5 text-white flex items-center justify-between">
                <div>
                  <h3 className="font-display font-bold text-lg">Initiate Job</h3>
                  <p className="text-xs text-wood-200">Register customized carpentry specifications and quote agreements.</p>
                </div>
                <button 
                  onClick={() => {
                    setShowCreateModal(false);
                    if (onCloseCreateModal) onCloseCreateModal();
                  }}
                  className="text-wood-300 hover:text-white font-bold"
                >
                  &times;
                </button>
              </div>

              <form onSubmit={handleCreateJobSubmit} className="p-6 space-y-4 max-h-[500px] overflow-y-auto">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-gray-500 uppercase">Job / Commission Title *</label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. 10-Seat Mahogany Dining Table"
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      className="w-full px-4 py-2 border border-gray-200 rounded-xl focus:border-wood-300 outline-hidden text-sm font-medium"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-bold text-gray-500 uppercase">Select Client *</label>
                    <select
                      value={customerId}
                      onChange={(e) => setCustomerId(e.target.value)}
                      className="w-full px-4 py-2 border border-gray-200 rounded-xl focus:border-wood-300 outline-hidden text-sm font-semibold text-gray-700 bg-white"
                    >
                      {customers.map(c => (
                        <option key={c.id} value={c.id}>{c.name} {c.company ? `(${c.company})` : ''}</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-bold text-gray-500 uppercase">Custom Carpentry Specifications *</label>
                  <textarea
                    rows={2}
                    required
                    placeholder="Specify dimensions, wood types, finishes, joints, or carvings required."
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    className="w-full px-4 py-2 border border-gray-200 rounded-xl focus:border-wood-300 outline-hidden text-sm font-medium resize-none"
                  />
                </div>

                {/* Team assignments checklists */}
                <div className="space-y-1">
                  <label className="text-xs font-bold text-gray-500 uppercase block mb-1">Assign A&A-ENTERPRISE Specialists</label>
                  <div className="grid grid-cols-2 gap-2 max-h-[110px] overflow-y-auto border border-gray-100 p-2 rounded-xl bg-gray-50">
                    {employees.filter(e => e.status === 'Active').map(emp => {
                      const isChecked = assignedStaff.includes(emp.id);
                      return (
                        <label key={emp.id} className="flex items-center gap-2 text-xs font-medium cursor-pointer py-0.5">
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={() => toggleStaffAssignment(emp.id)}
                            className="rounded border-gray-300 text-wood-600 focus:ring-wood-500 w-3.5 h-3.5"
                          />
                          <span className="truncate text-gray-700">{emp.name} ({emp.role})</span>
                        </label>
                      );
                    })}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-gray-500 uppercase">Start Date</label>
                    <input
                      type="date"
                      value={startDate}
                      onChange={(e) => setStartDate(e.target.value)}
                      className="w-full px-4 py-2 border border-gray-200 rounded-xl focus:border-wood-300 outline-hidden text-sm font-semibold font-mono text-gray-700"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-bold text-gray-500 uppercase">Estimated Due Date</label>
                    <input
                      type="date"
                      value={dueDate}
                      onChange={(e) => setDueDate(e.target.value)}
                      className="w-full px-4 py-2 border border-gray-200 rounded-xl focus:border-wood-300 outline-hidden text-sm font-semibold font-mono text-gray-700"
                    />
                  </div>
                </div>

                {/* Itemized Job Line Items (Provision for 2+ items for invoice printouts) */}
                <div className="space-y-2 pt-2 border-t border-gray-100">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-bold text-gray-700 uppercase flex items-center gap-1.5">
                      <ListOrdered className="w-4 h-4 text-wood-600" />
                      Job Line Items (Recorded for Invoice Printout) *
                    </label>
                    <button
                      type="button"
                      onClick={handleAddItem}
                      className="text-xs font-bold text-wood-800 hover:text-wood-950 bg-wood-50 px-2.5 py-1 rounded-lg border border-wood-200 flex items-center gap-1 transition cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Add Another Item</span>
                    </button>
                  </div>
                  
                  <div className="space-y-2 max-h-[220px] overflow-y-auto pr-1">
                    {items.map((item, idx) => (
                      <div key={item.id || idx} className="bg-gray-50 p-2.5 rounded-xl border border-gray-200 flex flex-col sm:flex-row gap-2 items-start sm:items-center">
                        <div className="flex-1 min-w-[140px] space-y-0.5">
                          <span className="text-[10px] font-bold text-gray-400 uppercase block">Item #{idx + 1} Description</span>
                          <input
                            type="text"
                            required
                            placeholder="e.g. 10-Seat Mahogany Table"
                            value={item.description}
                            onChange={(e) => handleUpdateItem(idx, 'description', e.target.value)}
                            className="w-full px-2.5 py-1.5 text-xs font-semibold text-gray-800 bg-white border border-gray-200 rounded-lg focus:border-wood-300 outline-hidden"
                          />
                        </div>
                        
                        <div className="w-20 space-y-0.5">
                          <span className="text-[10px] font-bold text-gray-400 uppercase block text-center">Qty</span>
                          <input
                            type="number"
                            required
                            min={1}
                            value={item.quantity}
                            onChange={(e) => handleUpdateItem(idx, 'quantity', e.target.value)}
                            className="w-full px-2 py-1.5 text-xs font-bold font-mono text-gray-800 bg-white border border-gray-200 rounded-lg text-center focus:border-wood-300 outline-hidden"
                          />
                        </div>
                        
                        <div className="w-28 space-y-0.5">
                          <span className="text-[10px] font-bold text-gray-400 uppercase block text-right">Unit Cost (Le)</span>
                          <input
                            type="number"
                            required
                            min={0}
                            value={item.unitCost}
                            onChange={(e) => handleUpdateItem(idx, 'unitCost', e.target.value)}
                            className="w-full px-2.5 py-1.5 text-xs font-bold font-mono text-gray-800 bg-white border border-gray-200 rounded-lg text-right focus:border-wood-300 outline-hidden"
                          />
                        </div>
                        
                        <div className="w-28 space-y-0.5 text-right">
                          <span className="text-[10px] font-bold text-gray-400 uppercase block">Total Line (Le)</span>
                          <div className="px-2.5 py-1.5 text-xs font-extrabold font-mono text-wood-900 bg-wood-100/70 rounded-lg border border-wood-200/50">
                            {formatCurrency(item.totalCost || (item.quantity * item.unitCost), 0)}
                          </div>
                        </div>

                        {items.length > 1 && (
                          <button
                            type="button"
                            onClick={() => handleRemoveItem(idx)}
                            className="p-1.5 text-rose-500 hover:text-rose-700 hover:bg-rose-50 rounded-lg transition self-center sm:self-end mb-0.5 cursor-pointer"
                            title="Remove Item"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>

                  <div className="flex items-center justify-between px-3 py-2 bg-wood-50 rounded-xl border border-wood-200">
                    <span className="text-xs font-bold text-wood-900">Total Calculated Quote Amount ({items.length} {items.length === 1 ? 'item' : 'items'}):</span>
                    <span className="text-sm font-extrabold font-mono text-wood-900">
                      {formatCurrency(quoteAmount, 0)}
                    </span>
                  </div>
                </div>

                <div className="flex gap-2 pt-4">
                  <button 
                    type="button" 
                    onClick={() => {
                      setShowCreateModal(false);
                      if (onCloseCreateModal) onCloseCreateModal();
                    }}
                    className="flex-1 py-2.5 rounded-xl border border-gray-200 text-gray-500 hover:bg-gray-50 text-sm font-bold transition"
                  >
                    Cancel
                  </button>
                  <button 
                    type="submit" 
                    className="flex-1 py-2.5 rounded-xl bg-wood-600 hover:bg-wood-700 text-white text-sm font-bold transition shadow-xs"
                  >
                    Save Job & Quote
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* MODAL 2: Log Consumed Raw Material to Active Job */}
      <AnimatePresence>
        {showMaterialModal && activeSelectedJob && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
            <motion.div 
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-white rounded-2xl border border-wood-100 shadow-xl w-full max-w-md overflow-hidden"
            >
              <div className="bg-wood-950 p-5 text-white flex items-center justify-between">
                <div>
                  <h3 className="font-display font-bold text-lg">Log Consumed Materials (Stock-Out)</h3>
                  <p className="text-xs text-wood-200 font-mono">
                    Real-Time Entry: {materialDate} &bull; {liveTimeStr} &bull; By {operatorLabel}
                  </p>
                </div>
                <button 
                  onClick={() => setShowMaterialModal(false)}
                  className="text-wood-300 hover:text-white font-bold cursor-pointer"
                >
                  &times;
                </button>
              </div>

              <form onSubmit={handleLogMaterialSubmit} className="p-6 space-y-4">
                <div className="grid grid-cols-2 gap-3 bg-slate-50 p-3 rounded-xl border border-slate-200">
                  <div className="space-y-1">
                    <label className="text-[10px] font-bold text-slate-600 uppercase block">Movement Date *</label>
                    <input
                      type="date"
                      required
                      value={materialDate}
                      onChange={(e) => setMaterialDate(e.target.value)}
                      className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg text-xs font-mono font-bold text-slate-900 outline-hidden"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[10px] font-bold text-slate-600 uppercase block">Real-Time of Entry</label>
                    <div className="px-2.5 py-1.5 bg-white border border-emerald-300 rounded-lg text-xs font-mono font-bold text-emerald-800 flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                      <span>{liveTimeStr}</span>
                    </div>
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-bold text-gray-500 uppercase">Select Material *</label>
                  <select
                    value={materialItemId}
                    onChange={(e) => setMaterialItemId(e.target.value)}
                    className="w-full px-4 py-2 border border-gray-200 rounded-xl focus:border-wood-300 outline-hidden text-sm font-semibold text-gray-700 bg-white"
                  >
                    {inventory.map(i => (
                      <option key={i.id} value={i.id}>
                        {i.name} (In stock: {i.currentStock} {i.unit})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-bold text-gray-500 uppercase">Quantity Consumed *</label>
                  <input
                    type="number"
                    required
                    min={1}
                    value={materialQty}
                    onChange={(e) => setMaterialQty(Number(e.target.value))}
                    className="w-full px-4 py-2 border border-gray-200 rounded-xl focus:border-wood-300 outline-hidden text-sm font-semibold text-gray-700 font-mono"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-bold text-gray-700 uppercase">
                    Description / Purpose of Stock Movement *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Describe purpose of stock movement (e.g., Framing & tabletop joinery)"
                    value={materialPurpose}
                    onChange={(e) => setMaterialPurpose(e.target.value)}
                    className="w-full px-4 py-2 border border-gray-300 rounded-xl focus:border-wood-400 outline-hidden text-xs font-medium text-gray-800"
                  />
                </div>

                <div className="flex gap-2 pt-2">
                  <button 
                    type="button" 
                    onClick={() => setShowMaterialModal(false)}
                    className="flex-1 py-2.5 rounded-xl border border-gray-200 text-gray-500 hover:bg-gray-50 text-sm font-bold transition cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button 
                    type="submit" 
                    className="flex-1 py-2.5 rounded-xl bg-wood-600 hover:bg-wood-700 text-white text-sm font-bold transition shadow-xs cursor-pointer"
                  >
                    Deduct &amp; Log Audit
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* MODAL 3: Receive Customer payment */}
      <AnimatePresence>
        {showPaymentModal && activeSelectedJob && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
            <motion.div 
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-white rounded-2xl border border-wood-100 shadow-xl w-full max-w-md overflow-hidden"
            >
              <div className="bg-emerald-950 p-5 text-white flex items-center justify-between">
                <div>
                  <h3 className="font-display font-bold text-lg">Receive Cleared Invoice Payment</h3>
                  <p className="text-xs text-emerald-200">Receive cash, checks, or transfers for outstanding invoices.</p>
                </div>
                <button 
                  onClick={() => setShowPaymentModal(false)}
                  className="text-emerald-300 hover:text-white font-bold"
                >
                  &times;
                </button>
              </div>

              <form onSubmit={handleRecordPaymentSubmit} className="p-6 space-y-4">
                <div className="space-y-1">
                  <label className="text-xs font-bold text-gray-500 uppercase">Payment Amount (Le) *</label>
                  <input
                    type="number"
                    required
                    min={1}
                    value={paymentAmount}
                    onChange={(e) => setPaymentAmount(Number(e.target.value))}
                    className="w-full px-4 py-2 border border-gray-200 rounded-xl focus:border-wood-300 outline-hidden text-sm font-semibold text-gray-700 font-mono"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-bold text-gray-500 uppercase">Cleared Method *</label>
                  <select
                    value={paymentMethod}
                    onChange={(e) => setPaymentMethod(e.target.value as any)}
                    className="w-full px-4 py-2 border border-gray-200 rounded-xl focus:border-wood-300 outline-hidden text-sm font-semibold text-gray-700 bg-white"
                  >
                    <option value="Bank Transfer">Bank Transfer / wire</option>
                    <option value="Cash">Cash</option>
                    <option value="Check">Check Clearance</option>
                  </select>
                </div>

                <div className="flex flex-col sm:flex-row gap-2 pt-4">
                  <button 
                    type="button" 
                    onClick={() => setShowPaymentModal(false)}
                    className="py-2.5 px-3 rounded-xl border border-gray-200 text-gray-500 hover:bg-gray-50 text-xs font-bold transition cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button 
                    type="submit" 
                    className="flex-1 py-2.5 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition shadow-xs cursor-pointer"
                  >
                    Clear Payment
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}

        {/* MODAL: Edit Existing Payment Record */}
        {showEditPaymentModal && editingPayment && activeSelectedJob && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
            <motion.div 
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-white rounded-2xl border border-wood-100 shadow-xl w-full max-w-md overflow-hidden"
            >
              <div className="bg-wood-950 p-5 text-white flex items-center justify-between">
                <div>
                  <h3 className="font-display font-bold text-lg flex items-center gap-2">
                    <CreditCard className="w-5 h-5 text-emerald-400" />
                    <span>Edit Payment Record</span>
                  </h3>
                  <p className="text-xs text-wood-200">Modify clear date, amount, method, or notes for payment ID: {editingPayment.id}</p>
                </div>
                <button 
                  onClick={() => setShowEditPaymentModal(false)}
                  className="text-wood-300 hover:text-white font-bold p-1 rounded-lg"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleUpdatePaymentSubmit} className="p-6 space-y-4">
                {editPaymentError && (
                  <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-700 font-bold flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0 text-red-500" />
                    <span>{editPaymentError}</span>
                  </div>
                )}

                <div className="space-y-1">
                  <label className="text-xs font-bold text-gray-500 uppercase block mb-1">Payment Amount (Le) *</label>
                  <input
                    type="number"
                    required
                    min={1}
                    step="any"
                    value={editPaymentAmount}
                    onChange={(e) => {
                      setEditPaymentAmount(Number(e.target.value));
                      setEditPaymentError(null);
                    }}
                    className="w-full px-4 py-2 border border-gray-200 rounded-xl focus:border-wood-300 outline-hidden text-sm font-semibold text-emerald-800 font-mono"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-bold text-gray-500 uppercase block mb-1">Cleared Method *</label>
                  <select
                    value={editPaymentMethod}
                    onChange={(e) => setEditPaymentMethod(e.target.value as any)}
                    className="w-full px-4 py-2 border border-gray-200 rounded-xl focus:border-wood-300 outline-hidden text-sm font-semibold text-gray-700 bg-white"
                  >
                    <option value="Cash">Cash</option>
                    <option value="Bank Transfer">Bank Transfer / wire</option>
                    <option value="Check">Check Clearance</option>
                    <option value="Mobile Money">Mobile Money</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-bold text-gray-500 uppercase block mb-1">Payment Date *</label>
                  <input
                    type="date"
                    required
                    value={editPaymentDate}
                    onChange={(e) => setEditPaymentDate(e.target.value)}
                    className="w-full px-4 py-2 border border-gray-200 rounded-xl focus:border-wood-300 outline-hidden text-sm font-semibold text-gray-700"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-bold text-gray-500 uppercase block mb-1">Reference / Note</label>
                  <input
                    type="text"
                    placeholder="e.g. Initial deposit / Milestone clear"
                    value={editPaymentNote}
                    onChange={(e) => setEditPaymentNote(e.target.value)}
                    className="w-full px-4 py-2 border border-gray-200 rounded-xl focus:border-wood-300 outline-hidden text-sm text-gray-700"
                  />
                </div>

                <div className="flex items-center justify-end gap-2 pt-4 border-t border-gray-100">
                  <button 
                    type="button" 
                    onClick={() => {
                      setShowEditPaymentModal(false);
                      setEditPaymentError(null);
                    }}
                    className="py-2.5 px-4 rounded-xl border border-gray-200 text-gray-500 hover:bg-gray-50 text-xs font-bold transition cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button 
                    type="submit" 
                    className="py-2.5 px-5 rounded-xl bg-wood-800 hover:bg-wood-900 text-white text-xs font-bold transition shadow-xs flex items-center gap-1.5 cursor-pointer"
                  >
                    <Check className="w-4 h-4 text-emerald-400" />
                    <span>Save Payment Changes</span>
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}

        {/* MODAL: Delete Payment Record Confirmation */}
        {paymentToDelete && activeSelectedJob && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-white rounded-2xl border border-red-200 shadow-2xl w-full max-w-md overflow-hidden"
            >
              <div className="bg-red-900 p-5 text-white flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Trash2 className="w-5 h-5 text-red-300" />
                  <h3 className="font-display font-bold text-base">Delete Payment Record</h3>
                </div>
                <button
                  onClick={() => setPaymentToDelete(null)}
                  className="text-red-300 hover:text-white font-bold p-1 rounded-lg"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="p-6 space-y-4">
                <p className="text-sm text-gray-700">
                  Are you sure you want to delete payment record{' '}
                  <strong className="font-mono text-red-950 font-bold">#{paymentToDelete.id}</strong>?
                </p>

                <div className="p-3 bg-red-50/70 border border-red-200 rounded-xl text-xs space-y-1.5 font-medium text-gray-700">
                  <div className="flex justify-between">
                    <span className="text-gray-500">Amount:</span>
                    <span className="font-mono font-bold text-red-900">{formatCurrency(paymentToDelete.amount, 0)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-500">Method:</span>
                    <span className="font-bold text-gray-800">{paymentToDelete.method}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-500">Date:</span>
                    <span className="font-mono">{paymentToDelete.date}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-500">Commission:</span>
                    <span className="font-semibold text-gray-800 truncate max-w-[200px]">{activeSelectedJob.title}</span>
                  </div>
                </div>

                <p className="text-[11px] text-gray-500 italic">
                  This action will permanently remove the payment from this commission and recalculate the balance.
                </p>

                <div className="flex items-center justify-end gap-2 pt-3 border-t border-gray-100">
                  <button
                    type="button"
                    onClick={() => setPaymentToDelete(null)}
                    className="py-2.5 px-4 rounded-xl border border-gray-200 text-gray-600 hover:bg-gray-50 text-xs font-bold transition cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleConfirmDeletePayment}
                    className="py-2.5 px-5 rounded-xl bg-red-700 hover:bg-red-800 text-white text-xs font-bold transition shadow-xs flex items-center gap-1.5 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                    <span>Confirm & Delete</span>
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* MODAL: Edit Job Details */}
      <AnimatePresence>
        {showEditJobModal && selectedJob && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
            <motion.div 
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-white rounded-2xl border border-wood-100 shadow-xl w-full max-w-lg overflow-hidden"
            >
              <div className="bg-wood-950 p-5 text-white flex items-center justify-between">
                <div>
                  <h3 className="font-display font-bold text-lg">Modify Job</h3>
                  <p className="text-xs text-wood-200">Update specs, allocated artisans, dates, and pricing parameters.</p>
                </div>
                <button 
                  onClick={() => setShowEditJobModal(false)}
                  className="text-wood-300 hover:text-white font-bold text-xl"
                >
                  &times;
                </button>
              </div>

              <form onSubmit={handleEditJobSubmit} className="p-6 space-y-4 max-h-[80vh] overflow-y-auto">
                <div className="space-y-1">
                  <label className="text-xs font-bold text-gray-500 uppercase">Commission Title *</label>
                  <input
                    type="text"
                    required
                    value={editJobTitle}
                    onChange={(e) => setEditJobTitle(e.target.value)}
                    className="w-full px-4 py-2 border border-gray-200 rounded-xl focus:border-wood-300 outline-hidden text-sm font-semibold text-gray-700"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-gray-500 uppercase">Furniture Client *</label>
                    <select
                      value={editJobCustomerId}
                      onChange={(e) => setEditJobCustomerId(e.target.value)}
                      className="w-full px-4 py-2 border border-gray-200 rounded-xl focus:border-wood-300 outline-hidden text-sm font-bold text-gray-700 bg-white"
                    >
                      {customers.map(c => (
                        <option key={c.id} value={c.id}>{c.name}</option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-bold text-gray-500 uppercase">Description / Aesthetic Tastes</label>
                    <input
                      type="text"
                      value={editJobDescription}
                      onChange={(e) => setEditJobDescription(e.target.value)}
                      className="w-full px-4 py-2 border border-gray-200 rounded-xl focus:border-wood-300 outline-hidden text-sm font-semibold text-gray-700"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-bold text-gray-500 uppercase">Allocate A&A-ENTERPRISE Artisans *</label>
                  <div className="grid grid-cols-2 gap-2 max-h-[120px] overflow-y-auto p-3 bg-gray-50 rounded-xl border border-gray-100">
                    {employees.filter(emp => emp.status === 'Active').map(emp => {
                      const isChecked = editJobAssignedStaff.includes(emp.id);
                      return (
                        <label key={emp.id} className="flex items-center gap-2 text-xs font-semibold text-gray-600 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={() => {
                              if (isChecked) {
                                setEditJobAssignedStaff(prev => prev.filter(id => id !== emp.id));
                              } else {
                                setEditJobAssignedStaff(prev => [...prev, emp.id]);
                              }
                            }}
                            className="rounded text-wood-600 focus:ring-wood-500"
                          />
                          <span>{emp.name} ({emp.role})</span>
                        </label>
                      );
                    })}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-gray-500 uppercase">Commencement Date</label>
                    <input
                      type="date"
                      required
                      value={editJobStartDate}
                      onChange={(e) => setEditJobStartDate(e.target.value)}
                      className="w-full px-4 py-2 border border-gray-200 rounded-xl focus:border-wood-300 outline-hidden text-sm font-semibold text-gray-700 font-mono"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-bold text-gray-500 uppercase">Completion Due Date</label>
                    <input
                      type="date"
                      required
                      value={editJobDueDate}
                      onChange={(e) => setEditJobDueDate(e.target.value)}
                      className="w-full px-4 py-2 border border-gray-200 rounded-xl focus:border-wood-300 outline-hidden text-sm font-semibold text-gray-700 font-mono"
                    />
                  </div>
                </div>

                {/* Itemized Job Line Items (Provision for 2+ items for invoice printouts) */}
                <div className="space-y-2 pt-2 border-t border-gray-100">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-bold text-gray-700 uppercase flex items-center gap-1.5">
                      <ListOrdered className="w-4 h-4 text-wood-600" />
                      Job Line Items (Recorded for Invoice Printout) *
                    </label>
                    <button
                      type="button"
                      onClick={handleEditAddItem}
                      className="text-xs font-bold text-wood-800 hover:text-wood-950 bg-wood-50 px-2.5 py-1 rounded-lg border border-wood-200 flex items-center gap-1 transition cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Add Another Item</span>
                    </button>
                  </div>
                  
                  <div className="space-y-2 max-h-[220px] overflow-y-auto pr-1">
                    {editJobItems.map((item, idx) => (
                      <div key={item.id || idx} className="bg-gray-50 p-2.5 rounded-xl border border-gray-200 flex flex-col sm:flex-row gap-2 items-start sm:items-center">
                        <div className="flex-1 min-w-[140px] space-y-0.5">
                          <span className="text-[10px] font-bold text-gray-400 uppercase block">Item #{idx + 1} Description</span>
                          <input
                            type="text"
                            required
                            placeholder="e.g. Executive Desk"
                            value={item.description}
                            onChange={(e) => handleEditUpdateItem(idx, 'description', e.target.value)}
                            className="w-full px-2.5 py-1.5 text-xs font-semibold text-gray-800 bg-white border border-gray-200 rounded-lg focus:border-wood-300 outline-hidden"
                          />
                        </div>
                        
                        <div className="w-20 space-y-0.5">
                          <span className="text-[10px] font-bold text-gray-400 uppercase block text-center">Qty</span>
                          <input
                            type="number"
                            required
                            min={1}
                            value={item.quantity}
                            onChange={(e) => handleEditUpdateItem(idx, 'quantity', e.target.value)}
                            className="w-full px-2 py-1.5 text-xs font-bold font-mono text-gray-800 bg-white border border-gray-200 rounded-lg text-center focus:border-wood-300 outline-hidden"
                          />
                        </div>
                        
                        <div className="w-28 space-y-0.5">
                          <span className="text-[10px] font-bold text-gray-400 uppercase block text-right">Unit Cost (Le)</span>
                          <input
                            type="number"
                            required
                            min={0}
                            value={item.unitCost}
                            onChange={(e) => handleEditUpdateItem(idx, 'unitCost', e.target.value)}
                            className="w-full px-2.5 py-1.5 text-xs font-bold font-mono text-gray-800 bg-white border border-gray-200 rounded-lg text-right focus:border-wood-300 outline-hidden"
                          />
                        </div>
                        
                        <div className="w-28 space-y-0.5 text-right">
                          <span className="text-[10px] font-bold text-gray-400 uppercase block">Total Line (Le)</span>
                          <div className="px-2.5 py-1.5 text-xs font-extrabold font-mono text-wood-900 bg-wood-100/70 rounded-lg border border-wood-200/50">
                            {formatCurrency(item.totalCost || (item.quantity * item.unitCost), 0)}
                          </div>
                        </div>

                        {editJobItems.length > 1 && (
                          <button
                            type="button"
                            onClick={() => handleEditRemoveItem(idx)}
                            className="p-1.5 text-rose-500 hover:text-rose-700 hover:bg-rose-50 rounded-lg transition self-center sm:self-end mb-0.5 cursor-pointer"
                            title="Remove Item"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>

                  <div className="flex items-center justify-between px-3 py-2 bg-wood-50 rounded-xl border border-wood-200">
                    <span className="text-xs font-bold text-wood-900">Total Calculated Quote Amount ({editJobItems.length} {editJobItems.length === 1 ? 'item' : 'items'}):</span>
                    <span className="text-sm font-extrabold font-mono text-wood-900">
                      {formatCurrency(editJobQuoteAmount, 0)}
                    </span>
                  </div>
                </div>

                <div className="flex gap-2 pt-4">
                  <button 
                    type="button" 
                    onClick={() => setShowEditJobModal(false)}
                    className="flex-1 py-2.5 rounded-xl border border-gray-200 text-gray-500 hover:bg-gray-50 text-sm font-bold transition"
                  >
                    Cancel
                  </button>
                  <button 
                    type="submit" 
                    className="flex-1 py-2.5 rounded-xl bg-wood-600 hover:bg-wood-700 text-white text-sm font-bold transition shadow-xs"
                  >
                    Save Changes
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* DEDICATED PRINT LAYOUT FOR COMMISSIONS & JOB LISTS */}
      <div id="jobs-print-area" className="hidden bg-white text-black p-6 space-y-6">
        <div className="border-b-2 border-slate-900 pb-4 flex items-start justify-between">
          <div>
            <h1 className="text-xl font-black uppercase tracking-tight">SWEDS WOOD ENTERPRISE</h1>
            <p className="text-xs font-bold text-slate-600">2 Swed Free Avenue, Sussex &bull; swedswoodinfo@gmail.com</p>
            <h2 className="text-sm font-black uppercase mt-2">Commissions &amp; Woodwork Job Lists Schedule</h2>
          </div>
          <div className="text-right text-xs font-mono">
            <p><strong>Printed:</strong> {new Date().toLocaleDateString()} {new Date().toLocaleTimeString()}</p>
            <p><strong>Operator:</strong> {operatorLabel}</p>
            <p><strong>Filter:</strong> {statusFilter} &bull; <strong>Count:</strong> {filteredJobs.length} job(s)</p>
          </div>
        </div>

        <div>
          <h3 className="text-xs font-black uppercase tracking-wider mb-2">Commission Queue Summary</h3>
          <table className="w-full text-left border-collapse text-[11px]">
            <thead>
              <tr className="border-y border-slate-400 bg-slate-100">
                <th className="py-2 px-2">Job ID</th>
                <th className="py-2 px-2">Commission Title</th>
                <th className="py-2 px-2">Client</th>
                <th className="py-2 px-2">Status</th>
                <th className="py-2 px-2">Due Date</th>
                <th className="py-2 px-2 text-right">Quote (Le)</th>
                <th className="py-2 px-2 text-right">Paid (Le)</th>
                <th className="py-2 px-2 text-right">Balance (Le)</th>
              </tr>
            </thead>
            <tbody>
              {filteredJobs.map(job => {
                const paid = job.payments.reduce((s, p) => s + p.amount, 0);
                const bal = Math.max(0, job.quoteAmount - paid);
                return (
                  <tr key={job.id} className="border-b border-slate-200">
                    <td className="py-1.5 px-2 font-mono">{job.id}</td>
                    <td className="py-1.5 px-2 font-bold">{job.title}</td>
                    <td className="py-1.5 px-2">{job.customerName}</td>
                    <td className="py-1.5 px-2">{job.status}</td>
                    <td className="py-1.5 px-2 font-mono">{job.dueDate}</td>
                    <td className="py-1.5 px-2 text-right font-mono">{formatCurrency(job.quoteAmount, 0)}</td>
                    <td className="py-1.5 px-2 text-right font-mono">{formatCurrency(paid, 0)}</td>
                    <td className="py-1.5 px-2 text-right font-mono font-bold">{formatCurrency(bal, 0)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {activeSelectedJob && (
          <div className="border-t-2 border-slate-900 pt-4 space-y-4">
            <h3 className="text-xs font-black uppercase tracking-wider">
              Selected Job Dossier: {activeSelectedJob.title} ({activeSelectedJob.id})
            </h3>
            <p className="text-xs">
              <strong>Client:</strong> {activeSelectedJob.customerName} &bull; <strong>Status:</strong> {activeSelectedJob.status} &bull;{' '}
              <strong>Start:</strong> {activeSelectedJob.startDate} &bull; <strong>Due:</strong> {activeSelectedJob.dueDate}
            </p>

            {activeSelectedJob.items && activeSelectedJob.items.length > 0 && (
              <div>
                <h4 className="text-[11px] font-black uppercase mb-1">Line Items</h4>
                <table className="w-full text-left border-collapse text-[10px]">
                  <thead>
                    <tr className="border-y border-slate-300 bg-slate-50">
                      <th className="py-1.5 px-2">Description</th>
                      <th className="py-1.5 px-2 text-right">Qty</th>
                      <th className="py-1.5 px-2 text-right">Unit Cost</th>
                      <th className="py-1.5 px-2 text-right">Line Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {activeSelectedJob.items.map((it, idx) => (
                      <tr key={it.id || idx} className="border-b border-slate-200">
                        <td className="py-1.5 px-2">{it.description}</td>
                        <td className="py-1.5 px-2 text-right font-mono">{it.quantity}</td>
                        <td className="py-1.5 px-2 text-right font-mono">{formatCurrency(it.unitCost, 0)}</td>
                        <td className="py-1.5 px-2 text-right font-mono font-bold">{formatCurrency(it.totalCost, 0)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            <div className="grid grid-cols-2 gap-4">
              <div>
                <h4 className="text-[11px] font-black uppercase mb-1">Materials Consumed ({activeSelectedJob.materialsUsed.length})</h4>
                <table className="w-full text-left border-collapse text-[10px]">
                  <thead>
                    <tr className="border-y border-slate-300 bg-slate-50">
                      <th className="py-1 px-2">Material</th>
                      <th className="py-1 px-2 text-right">Qty</th>
                      <th className="py-1 px-2 text-right">Total Cost</th>
                    </tr>
                  </thead>
                  <tbody>
                    {activeSelectedJob.materialsUsed.length === 0 ? (
                      <tr><td colSpan={3} className="py-2 px-2 text-slate-500">No materials allocated yet.</td></tr>
                    ) : (
                      activeSelectedJob.materialsUsed.map((m, idx) => (
                        <tr key={m.itemId + idx} className="border-b border-slate-200">
                          <td className="py-1 px-2">{m.name}</td>
                          <td className="py-1 px-2 text-right font-mono">{m.quantity}</td>
                          <td className="py-1 px-2 text-right font-mono">{formatCurrency(m.totalCost, 0)}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>

              <div>
                <h4 className="text-[11px] font-black uppercase mb-1">Cleared Payments ({activeSelectedJob.payments.length})</h4>
                <table className="w-full text-left border-collapse text-[10px]">
                  <thead>
                    <tr className="border-y border-slate-300 bg-slate-50">
                      <th className="py-1 px-2">Date</th>
                      <th className="py-1 px-2">Method</th>
                      <th className="py-1 px-2 text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody>
                    {activeSelectedJob.payments.length === 0 ? (
                      <tr><td colSpan={3} className="py-2 px-2 text-slate-500">No payments cleared yet.</td></tr>
                    ) : (
                      activeSelectedJob.payments.map(p => (
                        <tr key={p.id} className="border-b border-slate-200">
                          <td className="py-1 px-2 font-mono">{p.date}</td>
                          <td className="py-1 px-2">{p.method}</td>
                          <td className="py-1 px-2 text-right font-mono font-bold">{formatCurrency(p.amount, 0)}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
      </div>

    </div>
  );
}
