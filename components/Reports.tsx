
import React, { useState, useMemo, useEffect, useRef } from 'react';
import { 
  BarChart, Bar, PieChart, Pie, Cell, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer 
} from 'recharts';
import { Calendar, Filter, Printer, FileText, Download, CheckCircle, AlertCircle, Info, X, Receipt, MessageSquare } from 'lucide-react';

import { TransactionType, FinanceType, Product, Transaction, FinanceRecord, FinanceStatus } from '../types';

import { api, API_URL } from '../services/api';
import { formatLocalDate, formatLocalTime, getTodayStr } from '../services/dateUtils';

const DetailRow: React.FC<{ label: string, value: string, isLong?: boolean, isHighlight?: boolean }> = ({ label, value, isLong, isHighlight }) => (
  <div className={`flex ${isLong ? 'flex-col gap-1 items-start' : 'justify-between items-center'} pb-3 border-b border-slate-100 dark:border-slate-800 last:border-0`}>
     <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">{label}</span>
     <span className={`text-sm ${isHighlight ? 'font-black text-indigo-600 text-lg' : 'font-bold text-slate-800 dark:text-slate-200'} ${isLong ? 'text-xs whitespace-pre-wrap' : 'text-right'}`}>{value}</span>
  </div>
);

const SummaryBox: React.FC<{ title: string, value: string, color?: string, bg?: string }> = ({ title, value, color, bg }) => (
  <div className={`p-3 sm:p-6 rounded-2xl border border-slate-200 dark:border-slate-700 print:border-black ${bg || 'bg-white dark:bg-slate-800'}`}>
    <p className="text-[9px] sm:text-xs font-bold text-slate-400 uppercase tracking-widest mb-1 print:text-gray-500 leading-tight">{title}</p>
    <p className={`text-base sm:text-2xl font-black ${color || 'text-slate-900 dark:text-white'} print:text-black leading-tight`}>{value}</p>
  </div>
);


const Reports: React.FC = () => {
  const [reportType, setReportType] = useState<'SALES' | 'FINANCE' | 'INVENTORY' | 'CLIENT' | 'EXPENSE_CATEGORY'>('SALES');
  const [selectedClient, setSelectedClient] = useState('');
  const [clientSearch, setClientSearch] = useState('');
  const [showClientDropdown, setShowClientDropdown] = useState(false);
  const clientSearchRef = useRef<HTMLDivElement>(null);
  const [clientMovement, setClientMovement] = useState<any[]>([]);
  const [clients, setClients] = useState<any[]>([]);
  const [toast, setToast] = useState<{ msg: string; type: 'ok' | 'err' | 'info' } | null>(null);
  const [detailsModal, setDetailsModal] = useState<{show: boolean, data: any} | null>(null);
  const [obsModal, setObsModal] = useState<{show: boolean, item: any, obs: string} | null>(null);
  const [obsLoading, setObsLoading] = useState(false);
  const [settings, setSettings] = useState<any>({});
  const [inventoryFilter, setInventoryFilter] = useState<'ALL' | 'LOW'>('ALL');
  const [expenseCategoryFilter, setExpenseCategoryFilter] = useState<string>('ALL');
  const [clientStatusFilter, setClientStatusFilter] = useState<string>('ALL');
  const [showCost, setShowCost] = useState(true);
  const [showCostInClientReport, setShowCostInClientReport] = useState(false);


  const showToast = (msg: string, type: 'ok' | 'err' | 'info' = 'ok') => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3000);
  };
  // Helper para pegar a data local correta
  // getLocalDateStr removed, using getTodayStr

  // Default start date to the first day of the current month
  const [startDate, setStartDate] = useState(() => {
    const today = getTodayStr();
    const [year, month] = today.split('-').map(Number);
    return `${year}-${month.toString().padStart(2, '0')}-01`;
  });
  const [endDate, setEndDate] = useState(getTodayStr());

  const handlePrint = () => {
    window.print();
  };
  
  // Real data states
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [financeRecords, setFinanceRecords] = useState<FinanceRecord[]>([]);
  const [products, setProducts] = useState<Product[]>([]);

  // Load data when report type changes (or on mount/dates change)
  useEffect(() => {
    if (reportType === 'SALES') {
      api.getTransactions(false, startDate, endDate).then(setTransactions);
    } else if (reportType === 'FINANCE' || reportType === 'EXPENSE_CATEGORY') {
      api.getFinance().then(setFinanceRecords);
    } else if (reportType === 'INVENTORY') {
      api.getTransactions(false, startDate, endDate).then(setTransactions);
      api.getProducts().then(setProducts);
    }
    
    if (clients.length === 0) {
      api.getClients().then(setClients);
    }
    fetch(`${API_URL}/settings`).then(r => r.json()).then(setSettings).catch(console.error);
  }, [reportType, startDate, endDate]);


  useEffect(() => {
    if (reportType === 'CLIENT' && selectedClient) {
        fetch(`${API_URL}/reports/client-movement?clientName=${encodeURIComponent(selectedClient)}&startDate=${startDate}&endDate=${endDate}`)
            .then(r => r.json())
            .then(setClientMovement)
            .catch(err => {
              console.error(err);
              showToast('Erro ao carregar movimentação', 'err');
            });
    } else {
        setClientMovement([]);
    }
  }, [reportType, selectedClient, startDate, endDate]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (clientSearchRef.current && !clientSearchRef.current.contains(e.target as Node)) {
        setShowClientDropdown(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const filteredClients = useMemo(() => {
    const term = clientSearch.toLowerCase();
    const all = [{ id: 'consumidor-final', name: 'Consumidor Final' }, ...clients];
    const filtered = term ? all.filter(c => c.name.toLowerCase().includes(term)) : all;
    return filtered.slice(0, 10);
  }, [clients, clientSearch]);

  const salesData = useMemo(() => {
    if (reportType !== 'SALES') return null;
    const txs = transactions.filter(t => {
      const date = t.createdAt.split('T')[0];
      return t.type === TransactionType.SALE && date >= startDate && date <= endDate;
    });

    const totalSales = txs.length;
    const totalRevenue = txs.reduce((sum, t) => sum + Number(t.total || 0), 0);
    const avgTicket = totalSales > 0 ? totalRevenue / totalSales : 0;

    const byMethod = txs.reduce((acc, t) => {
      const method = t.paymentMethod || 'OUTROS';
      acc[method] = (acc[method] || 0) + Number(t.total || 0);
      return acc;
    }, {} as Record<string, number>);

    const chartData = Object.entries(byMethod).map(([name, value]) => ({ name, value }));

    return { txs, totalSales, totalRevenue, avgTicket, chartData };
  }, [transactions, reportType, startDate, endDate]);

  const financeData = useMemo(() => {
    if (reportType !== 'FINANCE') return null;
    const records = financeRecords.filter(r => {
      const date = r.dueDate.split('T')[0];
      return date >= startDate && date <= endDate && r.status === FinanceStatus.PAID;
    });

    const income = records.filter(r => r.type === FinanceType.RECEIVABLE).reduce((sum, r) => sum + Number(r.amount || 0), 0);
    const expense = records.filter(r => r.type === FinanceType.PAYABLE).reduce((sum, r) => sum + Number(r.amount || 0), 0);

    return { records, income, expense, balance: income - expense };
  }, [financeRecords, reportType, startDate, endDate]);

  const expenseCategoryData = useMemo(() => {
    if (reportType !== 'EXPENSE_CATEGORY') return null;
    const allRecords = financeRecords.filter(r => {
      const date = r.dueDate.split('T')[0];
      return date >= startDate && date <= endDate && r.type === FinanceType.PAYABLE && r.status === FinanceStatus.PAID;
    });

    const uniqueCategories = Array.from(new Set(financeRecords.filter(r => r.type === FinanceType.PAYABLE).map(r => (r.category || 'Não categorizado').toUpperCase()))).sort();

    const records = expenseCategoryFilter === 'ALL'
        ? allRecords
        : allRecords.filter(r => (r.category || 'Não categorizado').toUpperCase() === expenseCategoryFilter.toUpperCase());

    const totalExpense = records.reduce((sum, r) => sum + Number(r.amount || 0), 0);
    
    // Gráfico e resumo agrupam com base nos registros filtrados
    const byCategory = records.reduce((acc, r) => {
      const cat = (r.category || 'NÃO CATEGORIZADO').toUpperCase();
      acc[cat] = (acc[cat] || 0) + Number(r.amount || 0);
      return acc;
    }, {} as Record<string, number>);

    const grouped = Object.entries(byCategory)
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value);

    const transactionCount = records.length;
    const avgTicket = transactionCount > 0 ? totalExpense / transactionCount : 0;

    return { records, totalExpense, grouped, uniqueCategories, transactionCount, avgTicket };
  }, [financeRecords, reportType, startDate, endDate, expenseCategoryFilter]);

  const handleUpdateCategory = async (id: string, newCategory: string) => {
      try {
          await api.updateFinanceCategory(id, newCategory);
          showToast('Categoria atualizada com sucesso', 'ok');
          setFinanceRecords(prev => prev.map(r => r.id === id ? { ...r, category: newCategory } : r));
      } catch (err) {
          showToast('Erro ao atualizar categoria', 'err');
      }
  };

  const inventoryData = useMemo(() => {
    if (reportType !== 'INVENTORY') return null;
    
    // Calculate total outputs (SALES + OUT) for each product
    let filteredProducts = products;
    if (inventoryFilter === 'LOW') {
      filteredProducts = products.filter(p => p.stock <= (p.minStock || 5));
    }

    const productStats = filteredProducts.map(p => {
      const soldQty = transactions
        .filter(t => t.productId === p.id && (t.type === TransactionType.SALE || t.type === TransactionType.OUT))
        .reduce((sum, t) => sum + t.quantity, 0);
      
      return { ...p, soldQty };
    });

    const totalCost = products.reduce((sum, p) => sum + (Number(p.costPrice || 0) * p.stock), 0);
    const totalSale = products.reduce((sum, p) => sum + (Number(p.salePrice || 0) * p.stock), 0);
    const totalStock = filteredProducts.reduce((sum, p) => sum + p.stock, 0);
    const lowStockCount = products.filter(p => p.stock <= (p.minStock || 5)).length;
    const productCount = filteredProducts.length;
    
    return { products: productStats, totalCost, totalSale, totalStock, lowStockCount, productCount };
  }, [products, transactions, reportType, inventoryFilter]);

  const formatCurrency = (val: number) => {
    return `R$ ${Number(val || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`;
  };

  const generateRecordPDF = (data: any) => {
    const fmt = (v: number) => `R$ ${Number(v || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`;
    let bodyHTML = '';

    if (data.source === 'OS') {
      bodyHTML = `
        <div class="header-section">
          <span class="badge badge-os">OS</span>
          <span class="badge badge-status">STATUS: ${data.details?.status || 'ABERTA'}</span>
          <span class="ref">Ref: ${data.id}</span>
        </div>
        <table class="details-table">
          <tr><th>Cliente</th><td>${data.product_name || 'N/A'}</td></tr>
          <tr><th>Equipamento</th><td>${data.details?.equipment || 'N/A'}</td></tr>
          <tr><th>Defeito Relatado</th><td>${data.details?.problem_description || 'N/A'}</td></tr>
          <tr><th>Serviço Realizado</th><td>${data.details?.service_description || 'N/A'}</td></tr>
          <tr><th>Peças Utilizadas</th><td>${data.details?.parts_used || 'Nenhum material registrado.'}</td></tr>
          <tr><th>Técnico</th><td>${data.details?.technician || 'N/A'}</td></tr>
          <tr><th>Data</th><td>${new Date(data.created_at).toLocaleString('pt-BR')}</td></tr>
        </table>
        <div class="values-grid">
          <div class="value-box"><span class="value-label">Mão de Obra</span><span class="value-amount">${fmt(data.details?.labor_cost || 0)}</span></div>
          <div class="value-box"><span class="value-label">Peças / Materiais</span><span class="value-amount">${fmt(data.details?.parts_cost || 0)}</span></div>
        </div>
        <div class="total-row"><span>VALOR TOTAL DA OS</span><span class="total-amount">${fmt(data.total)}</span></div>`;
    } else if (data.source === 'VENDA') {
      bodyHTML = `
        <div class="header-section">
          <span class="badge badge-venda">VENDA</span>
          <span class="ref">Ref: ${data.id}</span>
        </div>
        <table class="details-table">
          <tr><th>Produto/Serviço</th><td>${data.product_name || 'N/A'}</td></tr>
          <tr><th>Quantidade</th><td>${data.quantity} un</td></tr>
          <tr><th>Valor Unitário</th><td>${fmt(data.details?.unit_price || 0)}</td></tr>
          <tr><th>Método de Pagamento</th><td>${data.details?.payment_method || 'N/A'}</td></tr>
          <tr><th>Data</th><td>${new Date(data.created_at).toLocaleString('pt-BR')}</td></tr>
        </table>
        <div class="total-row"><span>VALOR TOTAL</span><span class="total-amount">${fmt(data.total)}</span></div>`;
    } else if (data.source === 'EXPEDIÇÃO') {
      const itemsRows = (data.details?.items || []).map((item: any) =>
        `<tr>
          <td>${item.name}</td>
          <td class="tc">${item.quantity}</td>
          <td class="tr">${fmt(item.costPrice || item.unit_price || item.salePrice || 0)}</td>
          <td class="tr">${fmt((item.quantity || 1) * (item.costPrice || item.unit_price || item.salePrice || 0))}</td>
        </tr>`).join('');
      bodyHTML = `
        <div class="header-section">
          <span class="badge badge-exp">EXPEDIÇÃO</span>
          <span class="ref">Ref: ${data.id}</span>
        </div>
        <table class="details-table">
          <tr><th>Observações</th><td>${data.details?.notes || 'N/A'}</td></tr>
          <tr><th>Data</th><td>${new Date(data.created_at).toLocaleString('pt-BR')}</td></tr>
        </table>
        <h3>Itens da Expedição</h3>
        <table class="items-table">
          <thead><tr><th>Item</th><th class="tc">Qtd</th><th class="tr">Unit.</th><th class="tr">Total</th></tr></thead>
          <tbody>${itemsRows}</tbody>
        </table>
        <div class="total-row"><span>VALOR TOTAL EXPEDIDO</span><span class="total-amount">${fmt(data.total)}</span></div>`;
    }

    const companyLabel = settings?.companyName || 'Sistema ERP';
    const html = `<!DOCTYPE html><html><head><meta charset="UTF-8"><title>Detalhes ${data.id}</title>
    <style>
      *{margin:0;padding:0;box-sizing:border-box}
      body{font-family:Arial,sans-serif;font-size:12px;color:#1e293b;padding:32px}
      .doc-header{border-bottom:2px solid #1e293b;padding-bottom:14px;margin-bottom:20px}
      .doc-header h1{font-size:18px;font-weight:900;text-transform:uppercase;letter-spacing:-0.5px}
      .doc-header p{font-size:10px;color:#64748b;margin-top:4px}
      .header-section{display:flex;align-items:center;gap:8px;margin-bottom:14px}
      .badge{font-size:9px;font-weight:900;padding:3px 8px;border-radius:4px;text-transform:uppercase}
      .badge-os{background:#dbeafe;color:#1d4ed8}
      .badge-venda{background:#d1fae5;color:#065f46}
      .badge-exp{background:#fef3c7;color:#92400e}
      .badge-status{background:#f1f5f9;color:#334155;border:1px solid #e2e8f0}
      .ref{font-size:10px;color:#94a3b8;font-weight:700;margin-left:auto}
      .details-table{width:100%;border-collapse:collapse;margin-bottom:14px}
      .details-table th{text-align:left;font-size:9px;text-transform:uppercase;letter-spacing:.1em;color:#94a3b8;padding:6px 8px;background:#f8fafc;border-bottom:1px solid #e2e8f0;width:35%;vertical-align:top}
      .details-table td{padding:6px 8px;border-bottom:1px solid #f1f5f9;font-weight:600;vertical-align:top}
      .values-grid{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-bottom:14px}
      .value-box{padding:10px 14px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:6px}
      .value-label{display:block;font-size:9px;text-transform:uppercase;letter-spacing:.1em;color:#94a3b8;margin-bottom:4px}
      .value-amount{font-size:14px;font-weight:900;color:#1e293b}
      .total-row{display:flex;justify-content:space-between;align-items:center;padding:12px 16px;background:#f0f4ff;border:1px solid #c7d2fe;border-radius:8px;margin-top:14px}
      .total-row span{font-size:10px;font-weight:900;text-transform:uppercase;letter-spacing:.1em;color:#475569}
      .total-amount{font-size:20px!important;font-weight:900!important;color:#4338ca!important}
      h3{font-size:10px;font-weight:900;text-transform:uppercase;letter-spacing:.1em;color:#64748b;margin:14px 0 8px}
      .items-table{width:100%;border-collapse:collapse}
      .items-table thead tr{background:#f8fafc}
      .items-table th{text-align:left;font-size:9px;text-transform:uppercase;letter-spacing:.1em;color:#94a3b8;padding:6px 8px;border-bottom:2px solid #e2e8f0}
      .items-table td{padding:6px 8px;border-bottom:1px solid #f1f5f9;font-weight:600}
      .tc{text-align:center}.tr{text-align:right}
      .doc-footer{margin-top:28px;padding-top:10px;border-top:1px solid #e2e8f0;font-size:9px;color:#94a3b8;text-align:center}
    </style></head><body>
    <div class="doc-header">
      <h1>Detalhes do Registro</h1>
      <p>Gerado em: ${new Date().toLocaleString('pt-BR')} &nbsp;|&nbsp; ${companyLabel}</p>
    </div>
    ${bodyHTML}
    <div class="doc-footer">${companyLabel} &bull; Documento gerado automaticamente</div>
    </body></html>`;

    const win = window.open('', '_blank', 'width=820,height=640');
    if (win) {
      win.document.write(html);
      win.document.close();
      win.focus();
      setTimeout(() => win.print(), 400);
    }
  };

  const generateOSPrint = async (m: any) => {
    const osDbId = m.os_db_id || m.details?.id;
    if (!osDbId) { showToast('Não foi possível identificar a OS', 'err'); return; }

    let fullOS: any;
    try {
      const res = await fetch(`${API_URL}/service-orders/${osDbId}`);
      if (!res.ok) throw new Error('OS não encontrada');
      fullOS = await res.json();
    } catch {
      showToast('Erro ao buscar dados da OS', 'err');
      return;
    }

    const STATUS_LABELS: Record<string, string> = {
      ABERTA: 'Aberta / Pendente', EM_ANDAMENTO: 'Em Andamento',
      AGUARDANDO_PECA: 'Aguardando Peça', CONCLUIDA_PENDENTE: 'Concluída / Pendente',
      CONCLUIDA: 'Concluída', ENTREGUE: 'Entregue', CANCELADA: 'Cancelada',
    };
    const fmtV = (v: number) => `R$ ${Number(v || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`;
    const fmtDate = (s: string) => s ? new Date(s + 'T00:00:00').toLocaleDateString('pt-BR') : '—';
    const statusLabel = STATUS_LABELS[fullOS.status] || fullOS.status;
    const logoHtml = settings?.logoUrl && !settings.logoUrl.startsWith('icon:')
      ? `<img src="${settings.logoUrl}" style="max-height:70px;object-fit:contain;" />`
      : `<div style="font-size:15px;font-weight:900;color:#4f46e5;text-transform:uppercase;">${settings?.companyName || 'AJ PDV'}</div>`;

    const viaHtml = (title: string) => `
      <div style="display:flex;justify-content:space-between;align-items:center;border-bottom:2px solid #4f46e5;padding-bottom:4px;margin-bottom:6px;">
        <div>${logoHtml}</div>
        <div style="text-align:right;">
          <div style="font-size:12px;font-weight:900;color:#1e293b;">ORDEM DE SERVIÇO</div>
          <div style="font-size:16px;font-weight:900;color:#4f46e5;">${fullOS.number}</div>
          <div style="font-size:8px;color:#94a3b8;">Data da Entrada: ${new Date(fullOS.created_at).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' })}</div>
          ${fullOS.delivery_date ? `<div style="font-size:8px;color:#94a3b8;">Finalizada em: ${(fullOS.status === 'CONCLUIDA' || fullOS.status === 'ENTREGUE') ? new Date(fullOS.updated_at).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' }) : fmtDate(fullOS.delivery_date)}</div>` : ''}
        </div>
      </div>
      <div style="background:#f1f5f9;border:1px dashed #cbd5e1;border-radius:4px;padding:2px 6px;display:inline-block;margin-bottom:4px;font-size:9px;font-weight:700;color:#64748b;">${title}</div>
      <div style="display:grid;grid-template-columns:1.6fr 1fr;gap:8px;margin-bottom:4px;">
        <div style="border:1px solid #e2e8f0;border-radius:6px;padding:6px 8px;">
          <div style="font-size:9px;font-weight:700;color:#4f46e5;border-bottom:1px solid #e2e8f0;padding-bottom:3px;margin-bottom:4px;text-transform:uppercase;">Cliente</div>
          <div style="display:flex;gap:4px;margin-bottom:2px;font-size:10px;"><span style="color:#64748b;min-width:45px;flex-shrink:0;">Nome:</span><span style="font-weight:600;color:#1e293b;">${fullOS.client_name || '—'}</span></div>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:4px;">
            <div style="display:flex;gap:4px;font-size:10px;"><span style="color:#64748b;min-width:50px;flex-shrink:0;">Telefone:</span><span style="font-weight:600;color:#1e293b;">${fullOS.client_phone || '—'}</span></div>
            <div style="display:flex;gap:4px;font-size:10px;"><span style="color:#64748b;min-width:50px;flex-shrink:0;">CPF/CNPJ:</span><span style="font-weight:600;color:#1e293b;">${fullOS.client_cpf || '—'}</span></div>
          </div>
          <div style="display:flex;gap:4px;margin-bottom:2px;font-size:10px;"><span style="color:#64748b;min-width:45px;flex-shrink:0;">Endereço:</span><span style="font-weight:600;color:#1e293b;">${fullOS.client_address || '—'}</span></div>
        </div>
        <div style="border:1px solid #e2e8f0;border-radius:6px;padding:6px 8px;">
          <div style="font-size:9px;font-weight:700;color:#4f46e5;border-bottom:1px solid #e2e8f0;padding-bottom:3px;margin-bottom:4px;text-transform:uppercase;">Equipamento</div>
          <div style="display:flex;gap:4px;margin-bottom:2px;font-size:10px;"><span style="color:#64748b;min-width:45px;flex-shrink:0;">Equip.:</span><span style="font-weight:600;color:#1e293b;overflow:hidden;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;">${fullOS.equipment || '—'}</span></div>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:4px;">
            <div style="display:flex;gap:4px;font-size:10px;"><span style="color:#64748b;min-width:40px;flex-shrink:0;">Marca:</span><span style="font-weight:600;color:#1e293b;">${fullOS.brand || '—'}</span></div>
            <div style="display:flex;gap:4px;font-size:10px;"><span style="color:#64748b;min-width:40px;flex-shrink:0;">Modelo:</span><span style="font-weight:600;color:#1e293b;">${fullOS.model || '—'}</span></div>
          </div>
          <div style="display:flex;gap:4px;margin-bottom:2px;font-size:10px;"><span style="color:#64748b;min-width:45px;flex-shrink:0;">N° Série:</span><span style="font-weight:600;color:#1e293b;">${fullOS.serial_number || '—'}</span></div>
        </div>
      </div>
      <div style="display:grid;grid-template-columns:1.2fr 1fr;gap:6px;margin-bottom:4px;">
        <div style="border:1px solid #e2e8f0;border-radius:6px;padding:4px 8px;">
          <div style="font-weight:700;color:#4f46e5;font-size:9px;margin-bottom:2px;text-transform:uppercase;">Defeito Relatado</div>
          <div style="color:#1e293b;min-height:20px;font-size:10px;line-height:1.2;overflow:hidden;display:-webkit-box;-webkit-line-clamp:4;-webkit-box-orient:vertical;">${fullOS.problem_description || '—'}</div>
        </div>
        <div style="border:1px solid #e2e8f0;border-radius:6px;padding:4px 8px;">
          <div style="font-weight:700;color:#4f46e5;font-size:9px;margin-bottom:2px;text-transform:uppercase;">Peças Utilizadas / Insumos</div>
          <div style="color:#1e293b;min-height:20px;font-size:10px;line-height:1.2;overflow:hidden;display:-webkit-box;-webkit-line-clamp:4;-webkit-box-orient:vertical;">${fullOS.parts_used || '—'}</div>
        </div>
      </div>
      <div style="display:grid;grid-template-columns:2fr 1fr;gap:6px;margin-bottom:4px;align-items:stretch;">
        <div style="border:1px solid #e2e8f0;border-radius:6px;padding:4px 8px;">
          <div style="font-weight:700;color:#4f46e5;font-size:9px;margin-bottom:2px;text-transform:uppercase;">Serviço a realizar / Realizado</div>
          <div style="color:#1e293b;min-height:20px;font-size:10px;line-height:1.2;overflow:hidden;display:-webkit-box;-webkit-line-clamp:8;-webkit-box-orient:vertical;">${fullOS.service_description || '—'}</div>
        </div>
        <div style="border:1px solid #e2e8f0;border-radius:6px;padding:5px 8px;display:flex;flex-direction:column;justify-content:center;">
          <div style="font-size:8px;font-weight:700;color:#4f46e5;border-bottom:1px solid #e2e8f0;padding-bottom:2px;margin-bottom:4px;text-transform:uppercase;">Valores</div>
          <div style="display:flex;justify-content:space-between;font-size:9px;margin-bottom:2px;"><span style="color:#64748b;">Mão de Obra:</span><span style="font-weight:600;">${fmtV(fullOS.labor_cost || 0)}</span></div>
          <div style="display:flex;justify-content:space-between;font-size:9px;margin-bottom:2px;"><span style="color:#64748b;">Peças:</span><span style="font-weight:600;">${fmtV(fullOS.parts_cost || 0)}</span></div>
          ${Number(fullOS.discount) > 0 ? `<div style="display:flex;justify-content:space-between;font-size:9px;margin-bottom:2px;color:#ef4444;"><span style="font-weight:700;">Desconto:</span><span style="font-weight:700;">- ${fmtV(Number(fullOS.discount))}</span></div>` : ''}
          <div style="display:flex;justify-content:space-between;font-size:11px;font-weight:900;border-top:1px solid #e2e8f0;padding-top:3px;margin-top:2px;color:#4f46e5;"><span>TOTAL:</span><span>${fmtV(fullOS.total_cost || 0)}</span></div>
        </div>
      </div>
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;">
        <span style="font-size:10px;color:#64748b;">Status: <strong style="color:#1e293b;">${statusLabel}</strong></span>
        ${fullOS.notes ? `<span style="font-size:9px;color:#64748b;max-width:60%;">Obs: ${fullOS.notes}</span>` : ''}
      </div>
      <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:20px;margin-top:30px;margin-bottom:10px;">
        <div style="border-top:1px solid #1e293b;padding-top:4px;text-align:center;font-size:9px;color:#64748b;font-weight:700;">Responsável Técnico</div>
        <div style="border-top:1px solid #1e293b;padding-top:4px;text-align:center;font-size:9px;color:#64748b;">Data: ____/____/____</div>
        <div style="border-top:1px solid #1e293b;padding-top:4px;text-align:center;font-size:9px;color:#64748b;font-weight:700;">Assinatura do Cliente</div>
      </div>
      <div style="border-top:1px dashed #e2e8f0;padding-top:4px;">
        <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:20px;">
          <p style="font-size:8px;font-weight:800;color:#ef4444;text-transform:uppercase;line-height:1.3;flex:1;">OBS: O cliente tem um prazo de até 90 dias para retirar o equipamento.<br/>Após esse período, o item será destinado ao descarte.</p>
          <p style="font-size:8px;font-weight:800;color:#1e293b;text-transform:uppercase;line-height:1.3;flex:1.2;text-align:center;">Equipamento em análise. Prazo para orçamento: 3 dias úteis.</p>
          <p style="font-size:8px;font-weight:800;color:#1e293b;text-transform:uppercase;line-height:1.3;flex:1;text-align:right;">Garantia de 30 dias para serviços<br/>e 90 dias para peças aplicadas.</p>
        </div>
        <div style="font-size:7px;color:#94a3b8;margin-top:4px;text-align:center;border-top:1px solid #f8fafc;padding-top:2px;">${settings?.address || 'Alameda Imperial nº 51, São José, Castanhal - PA'} | ${settings?.phone || '(91) 98827-1517'}</div>
      </div>`;

    const html = `<!DOCTYPE html><html><head><meta charset="UTF-8"><style>
      *{box-sizing:border-box;margin:0;padding:0;}
      body{background:white;font-family:Arial,sans-serif;}
      .os-page{width:210mm;height:297mm;overflow:hidden;background:white;}
      .print-via{height:148.5mm;padding:10mm 15mm;box-sizing:border-box;display:flex;flex-direction:column;justify-content:flex-start;position:relative;}
      .print-sep{position:absolute;bottom:0;left:0;right:0;border-top:1px dashed #94a3b8;height:0;}
      @media print{@page{size:A4;margin:0;}body{-webkit-print-color-adjust:exact!important;print-color-adjust:exact!important;}}
    </style></head><body>
    <div class="os-page">
      <div class="print-via">${viaHtml('1ª VIA — CLIENTE')}<div class="print-sep"></div></div>
      <div class="print-via">${viaHtml('2ª VIA — EMPRESA')}</div>
    </div>
    <script>window.onload=()=>{window.print();setTimeout(()=>window.close(),400);}</script>
    </body></html>`;

    const win = window.open('', '_blank', 'width=820,height=900');
    if (win) { win.document.write(html); win.document.close(); win.focus(); }
  };

  const generateSaleReceipt = async (m: any) => {
    const saleId = m.id;
    let items: any[] = [];
    try {
      const res = await fetch(`${API_URL}/transactions/sale/${saleId}`);
      if (!res.ok) throw new Error('Venda não encontrada');
      items = await res.json();
    } catch {
      showToast('Erro ao buscar dados da venda', 'err');
      return;
    }
    if (items.length === 0) { showToast('Nenhum item encontrado para esta venda', 'err'); return; }

    const total = items.reduce((sum: number, i: any) => sum + Number(i.total || 0), 0);
    const clientName = items[0].clientName || 'Consumidor Final';
    const paymentMethod = items[0].paymentMethod || 'N/A';
    const now = new Date();
    const date = now.toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' });
    const time = now.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', timeZone: 'America/Sao_Paulo' });

    const toExtenso = (num: number): string => {
      const centavos = Math.round((num % 1) * 100);
      const reais = Math.floor(num);
      const fmtPart = (n: number): string => {
        const un = ['','UM','DOIS','TRÊS','QUATRO','CINCO','SEIS','SETE','OITO','NOVE'];
        const dez19 = ['DEZ','ONZE','DOZE','TREZE','QUATORZE','QUINZE','DEZESSEIS','DEZESSETE','DEZOITO','DEZENOVE'];
        const dez = ['','','VINTE','TRINTA','QUARENTA','CINQUENTA','SESSENTA','SETENTA','OITENTA','NOVENTA'];
        const cent = ['','CENTO','DUZENTOS','TREZENTOS','QUATROCENTOS','QUINHENTOS','SEISCENTOS','SETECENTOS','OITOCENTOS','NOVECENTOS'];
        if (n === 0) return 'ZERO';
        if (n === 100) return 'CEM';
        let r = '';
        if (n >= 100) { r += cent[Math.floor(n/100)]; n %= 100; if (n > 0) r += ' E '; }
        if (n >= 20) { r += dez[Math.floor(n/10)]; n %= 10; if (n > 0) r += ' E '; }
        else if (n >= 10) { r += dez19[n-10]; n = 0; }
        if (n > 0) r += un[n];
        return r;
      };
      const fmtThousands = (n: number): string => {
        if (n === 0) return 'ZERO';
        const mil = Math.floor(n/1000); n %= 1000;
        const parts: string[] = [];
        if (mil > 0) parts.push(mil === 1 ? 'MIL' : fmtPart(mil) + ' MIL');
        if (n > 0) parts.push(fmtPart(n));
        return parts.join(' E ');
      };
      let ext = fmtThousands(reais) + (reais === 1 ? ' REAL' : ' REAIS');
      if (centavos > 0) ext += ' E ' + fmtPart(centavos) + (centavos === 1 ? ' CENTAVO' : ' CENTAVOS');
      return ext;
    };

    const client = clients.find((c: any) => c.name?.toLowerCase() === clientName.toLowerCase());
    const clientCnpjStr = client?.cpf_cnpj
      ? ` <span style="font-size:11pt;color:#475569;">(CNPJ/CPF: ${client.cpf_cnpj})</span>`
      : '';

    const logoHtml = settings?.logoUrl && !settings.logoUrl.startsWith('icon:')
      ? `<img src="${settings.logoUrl}" style="max-height:80px;margin-bottom:5px;" />`
      : '';

    const itemsHtml = items.map((item: any, index: number) => {
      const unitPrice = Number(item.unitPrice || 0);
      const itemTotal = Number(item.total || 0);
      const disc = Number(item.discount || 0);
      const origUnit = (itemTotal + disc) / (item.quantity || 1);
      return `<tr>
        <td style="text-align:center;">${index + 1}</td>
        <td><b>${item.productName || 'N/A'}</b>${disc > 0 ? `<br/><span style="font-size:8pt;color:#ef4444;">Desconto: R$ ${disc.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</span>` : ''}</td>
        <td style="text-align:center;">${item.quantity}</td>
        <td style="text-align:right;">${disc > 0 ? `<span style="text-decoration:line-through;font-size:8pt;color:#94a3b8;">${origUnit.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</span><br/>` : ''}${unitPrice.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</td>
        <td style="text-align:right;font-weight:700;">${itemTotal.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</td>
      </tr>`;
    }).join('');

    const totalDesconto = items.reduce((s: number, i: any) => s + Number(i.discount || 0), 0);
    const subtotal = items.reduce((s: number, i: any) => s + Number(i.total || 0) + Number(i.discount || 0), 0);
    const observation = items[0]?.observation || '';

    const html = `<!DOCTYPE html><html><head><meta charset="UTF-8">
    <title>RECIBO - ${saleId}</title>
    <style>
      @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800;900&display=swap');
      *{box-sizing:border-box;-webkit-print-color-adjust:exact!important;print-color-adjust:exact!important;}
      body{font-family:'Inter',sans-serif;padding:0;margin:0;color:#0f172a;font-size:11pt;background:#fff;}
      .page{padding:1cm;max-width:210mm;margin:0 auto;min-height:297mm;display:flex;flex-direction:column;}
      .header{text-align:center;margin-bottom:15px;}
      .receipt-title{font-size:24pt;font-weight:900;margin:5px 0 15px;}
      .info-grid{display:grid;grid-template-columns:1fr 1fr;border-bottom:2.5px solid #334155;padding-bottom:8px;margin-bottom:15px;}
      .info-label{font-size:8pt;font-weight:800;color:#64748b;text-transform:uppercase;margin-bottom:2px;}
      .info-value{font-size:10pt;font-weight:700;}
      .declaracao-container{border:2px solid #e2e8f0;border-radius:12px;padding:12px 15px;margin-bottom:15px;text-align:center;line-height:1.5;font-size:11pt;background-color:#fbfcfe;}
      .declaracao-container b{color:#000;font-weight:900;}
      table{width:100%;border-collapse:collapse;margin-bottom:20px;}
      th{border-bottom:2.5px solid #334155;padding:8px;text-align:left;font-size:9pt;font-weight:900;text-transform:uppercase;color:#334155;}
      td{padding:8px;border-bottom:1px solid #f1f5f9;font-size:10pt;color:#475569;}
      .flex-bottom{display:flex;justify-content:space-between;gap:20px;margin-top:10px;}
      .pix-section{flex:1;background:#f0f9ff;border:2px dashed #0ea5e9;border-radius:12px;padding:10px;text-align:center;display:flex;flex-direction:column;justify-content:center;}
      .pix-section .label{color:#0369a1;font-weight:900;font-size:7.5pt;text-transform:uppercase;margin-bottom:2px;}
      .pix-section .key{font-size:14pt;font-weight:900;color:#082f49;}
      .pix-section .favorecido{font-size:8.5pt;font-weight:700;color:#0c4a6e;opacity:0.8;}
      .totals-section{flex:0.8;display:flex;flex-direction:column;gap:4px;}
      .total-item{display:flex;justify-content:space-between;padding:4px 10px;border-bottom:1px solid #f1f5f9;}
      .total-item .label{font-size:8pt;font-weight:800;color:#64748b;text-transform:uppercase;}
      .total-item .value{font-size:10pt;font-weight:700;color:#334155;}
      .total-destaque{background:#334155;color:white;padding:10px;border-radius:10px;margin-top:5px;}
      .total-destaque .label{font-size:8.5pt;font-weight:800;opacity:0.8;text-transform:uppercase;}
      .total-destaque .value{font-size:18pt;font-weight:900;}
      .signature-section{margin-top:auto;padding-top:30px;display:flex;justify-content:flex-end;}
      .signature-wrap{width:250px;text-align:center;}
      .signature-line{border-top:2px solid #334155;margin-bottom:6px;}
      .signature-info{font-size:10pt;font-weight:800;color:#1e293b;}
      .footer-info{margin-top:20px;padding-top:10px;border-top:2px solid #e2e8f0;font-size:8.5pt;color:#64748b;text-align:center;line-height:1.4;}
      .footer-info b{color:#334155;font-weight:800;}
      @media print{@page{margin:0;size:A4 portrait;}body{padding:0;}.page{border:none;padding:1cm;height:100vh;}}
    </style></head><body>
    <div class="page">
      <div class="header">
        ${logoHtml}
        <div class="receipt-title" style="color:#000;">RECIBO</div>
      </div>
      <div class="info-grid">
        <div><div class="info-label">Controle de Venda</div><div class="info-value">#${saleId.toUpperCase()}</div></div>
        <div style="text-align:right;"><div class="info-label">Emissão do Documento</div><div class="info-value">${date} às ${time}</div></div>
      </div>
      <div class="declaracao-container">
        Recebemos de <b>${clientName.toUpperCase()}</b>${clientCnpjStr} a importância total de<br/>
        <b style="font-size:16pt;">R$ ${total.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</b><br/>
        <span style="font-size:9.5pt;color:#64748b;font-weight:600;">(${toExtenso(total)})</span>
      </div>
      <table>
        <thead><tr>
          <th style="width:50px;text-align:center;">Item</th>
          <th>Especificação do Produto / Serviço</th>
          <th style="width:80px;text-align:center;">Qtd.</th>
          <th style="width:120px;text-align:right;">Valor Unit.</th>
          <th style="width:120px;text-align:right;">Total Item</th>
        </tr></thead>
        <tbody>${itemsHtml}</tbody>
      </table>
      ${observation ? `<div style="border:2px solid #e2e8f0;border-radius:12px;padding:12px 15px;margin-bottom:15px;font-size:10pt;background:#fbfcfe;"><span style="font-size:8pt;font-weight:800;color:#64748b;text-transform:uppercase;display:block;margin-bottom:3px;">Observação:</span><span style="font-weight:700;color:#1e293b;">${observation}</span></div>` : ''}
      <div class="flex-bottom">
        <div class="pix-section">
          <div class="label">Pagamento Via PIX (Cópia e Cola)</div>
          <div class="key">${settings?.pixKey || '08.859.294/0001-13'}</div>
          <div class="favorecido">Favorecido: ${settings?.pixFavorecido || 'Aj Informatica'}</div>
        </div>
        <div class="totals-section">
          <div class="total-item"><span class="label">Subtotal</span><span class="value">R$ ${subtotal.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</span></div>
          <div class="total-item" style="color:#ef4444;"><span class="label" style="color:#ef4444;">Descontos</span><span class="value" style="color:#ef4444;">- R$ ${totalDesconto.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</span></div>
          <div class="total-item"><span class="label">Forma de Pgto</span><span class="value" style="color:#000;text-transform:uppercase;">${paymentMethod}</span></div>
          <div class="total-destaque"><div class="label">Total Liquidado</div><div class="value">R$ ${total.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</div></div>
        </div>
      </div>
      <div class="signature-section"><div class="signature-wrap"><div class="signature-line"></div><div class="signature-info">${settings?.signatureName || 'Aj Informatica'}</div></div></div>
      <div class="footer-info"><div><b>CNPJ:</b> ${settings?.cnpj || '08.859.294/0001-13'} | <b>Insc. Est:</b> ${settings?.inscEst || '15.271.024-8'} | <b>${settings?.phone || '(91) 98827-1517'}</b> | ${settings?.email || 'alexsantos225@hotmail.com'}<br/>${settings?.address || 'Alameda Imperial nº 51, São José, Castanhal - PA'}</div></div>
    </div>
    <script>window.onload=()=>{window.print();setTimeout(()=>window.close(),400);}</script>
    </body></html>`;

    const win = window.open('', '_blank');
    if (win) { win.document.write(html); win.document.close(); }
  };

  const handleSaveObs = async () => {
    if (!obsModal) return;
    setObsLoading(true);
    try {
      const m = obsModal.item;
      let url = '';
      if (m.source === 'OS') {
        url = `${API_URL}/service-orders/${m.os_db_id}/obs`;
      } else {
        url = `${API_URL}/transactions/${m.id}/obs`;
      }
      const res = await fetch(url, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ obs: obsModal.obs }),
      });
      if (!res.ok) throw new Error('Erro ao salvar');
      setClientMovement(prev => prev.map(item => {
        if (item.id !== m.id) return item;
        if (m.source === 'OS') {
          return { ...item, notes: obsModal.obs, details: { ...item.details, notes: obsModal.obs } };
        }
        return { ...item, observation: obsModal.obs, details: { ...item.details, observation: obsModal.obs } };
      }));
      setObsModal(null);
      showToast('Observação salva com sucesso', 'ok');
    } catch {
      showToast('Erro ao salvar observação', 'err');
    } finally {
      setObsLoading(false);
    }
  };

  const COLORS = ['#0088FE', '#00C49F', '#FFBB28', '#FF8042'];

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* ... Header & Filters ... */}
      <div className="flex flex-col gap-3 print:hidden">
        <div className="hidden sm:block">
          <h1 className="text-3xl font-extrabold text-slate-800 dark:text-white">Relatórios</h1>
          <p className="text-slate-500 dark:text-slate-400">Gere relatórios detalhados para análise.</p>
        </div>
        <div className="flex flex-wrap items-end gap-2 sm:gap-3 bg-white dark:bg-slate-800 p-3 sm:p-4 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm w-full">
           <div className="space-y-1">
             <label className="text-xs font-bold text-slate-400 uppercase">Tipo</label>
             <select 
              value={reportType}
              onChange={(e) => setReportType(e.target.value as any)}
              className="block w-full px-3 py-2 bg-slate-50 dark:bg-slate-700 border border-slate-200 dark:border-slate-600 rounded-lg text-sm font-bold text-slate-700 dark:text-white outline-none focus:ring-2 focus:ring-indigo-500"
             >
               <option value="SALES">Vendas (Período)</option>
               <option value="FINANCE">Financeiro (DRE)</option>
               <option value="INVENTORY">Estoque Atual</option>
               <option value="CLIENT">Extrato por Cliente</option>
               <option value="EXPENSE_CATEGORY">Despesas por Categoria</option>
             </select>
           </div>
           
            {reportType === 'INVENTORY' && (
              <>
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-400 uppercase">Status</label>
                  <select 
                    value={inventoryFilter}
                    onChange={(e) => setInventoryFilter(e.target.value as any)}
                    className="block w-full px-3 py-2 bg-slate-50 dark:bg-slate-700 border border-slate-200 dark:border-slate-600 rounded-lg text-sm font-bold text-slate-700 dark:text-white outline-none focus:ring-2 focus:ring-indigo-500"
                  >
                    <option value="ALL">Todos os Itens</option>
                    <option value="LOW">Somente Reposição</option>
                  </select>
                </div>
                <div className="flex items-center gap-2 mb-1 px-2 py-2 hover:bg-slate-50 dark:hover:bg-slate-700 rounded-xl transition-colors cursor-pointer select-none" onClick={() => setShowCost(!showCost)}>
                  <input 
                    type="checkbox" 
                    checked={showCost}
                    onChange={() => {}} // Handled by div click
                    className="w-4 h-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                  />
                  <span className="text-xs font-bold text-slate-600 dark:text-slate-300 uppercase tracking-widest">Exibir Custo</span>
                </div>
              </>
            )}
           
           {reportType === 'CLIENT' && (
             <>
               <div className="space-y-1 relative" ref={clientSearchRef}>
                 <label className="text-xs font-bold text-slate-400 uppercase">Cliente</label>
                 <div className="relative">
                   <input
                     type="text"
                     value={clientSearch}
                     onChange={(e) => {
                       setClientSearch(e.target.value);
                       setShowClientDropdown(true);
                       if (!e.target.value) setSelectedClient('');
                     }}
                     onFocus={() => setShowClientDropdown(true)}
                     placeholder="Buscar cliente..."
                     className="block w-full min-w-[220px] px-3 py-2 pr-7 bg-slate-50 dark:bg-slate-700 border border-slate-200 dark:border-slate-600 rounded-lg text-sm font-bold text-slate-700 dark:text-white outline-none focus:ring-2 focus:ring-indigo-500"
                   />
                   {clientSearch && (
                     <button
                       onClick={() => { setClientSearch(''); setSelectedClient(''); setShowClientDropdown(false); }}
                       className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                     >
                       <X size={14} />
                     </button>
                   )}
                 </div>
                 {showClientDropdown && filteredClients.length > 0 && (
                   <div className="absolute z-50 top-full mt-1 left-0 w-full min-w-[220px] bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-600 rounded-xl shadow-xl max-h-56 overflow-y-auto">
                     {filteredClients.map(c => (
                       <button
                         key={c.id}
                         onMouseDown={(e) => e.preventDefault()}
                         onClick={() => {
                           setSelectedClient(c.name);
                           setClientSearch(c.name);
                           setShowClientDropdown(false);
                         }}
                         className={`w-full text-left px-3 py-2 text-sm font-bold transition-colors ${
                           selectedClient === c.name
                             ? 'text-indigo-600 bg-indigo-50 dark:bg-indigo-900/20'
                             : 'text-slate-700 dark:text-slate-200 hover:bg-indigo-50 dark:hover:bg-indigo-900/30'
                         }`}
                       >
                         {c.name}
                       </button>
                     ))}
                   </div>
                 )}
               </div>
               <div className="flex items-center gap-2 mb-0.5 px-3 py-2.5 bg-slate-50 dark:bg-slate-700/50 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-xl transition-colors cursor-pointer select-none border border-slate-200 dark:border-slate-600 self-end" style={{ height: '38px' }} onClick={() => setShowCostInClientReport(!showCostInClientReport)}>
                  <input 
                    type="checkbox" 
                    checked={showCostInClientReport}
                    onChange={() => {}} 
                    className="w-4 h-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                  />
                  <span className="text-[10px] font-black text-slate-500 dark:text-slate-300 uppercase tracking-widest">Base Preço de Custo</span>
               </div>
             </>
           )}

           {reportType === 'EXPENSE_CATEGORY' && expenseCategoryData && (
               <div className="space-y-1 w-full max-w-[200px]">
                 <label className="text-xs font-bold text-slate-400 uppercase">Filtrar Categoria</label>
                 <select 
                   value={expenseCategoryFilter}
                   onChange={(e) => setExpenseCategoryFilter(e.target.value)}
                   className="block w-full px-3 py-2 bg-slate-50 dark:bg-slate-700 border border-slate-200 dark:border-slate-600 rounded-lg text-sm font-bold text-slate-700 dark:text-white outline-none focus:ring-2 focus:ring-indigo-500"
                 >
                   <option value="ALL">Todas as Categorias</option>
                   {expenseCategoryData.uniqueCategories.map(cat => (
                     <option key={cat} value={cat}>{cat}</option>
                   ))}
                 </select>
               </div>
           )}
           
           {reportType !== 'INVENTORY' && (
             <div className="flex gap-2 flex-wrap sm:contents">
               <div className="space-y-1 flex-1 min-w-[120px]">
                 <label className="text-xs font-bold text-slate-400 uppercase">Início</label>
                 <input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="block w-full px-2 sm:px-3 py-2 bg-slate-50 dark:bg-slate-700 border border-slate-200 dark:border-slate-600 rounded-lg text-sm font-bold text-slate-700 dark:text-white outline-none focus:ring-2 focus:ring-indigo-500"
                 />
               </div>
               <div className="space-y-1 flex-1 min-w-[120px]">
                 <label className="text-xs font-bold text-slate-400 uppercase">Fim</label>
                 <input
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="block w-full px-2 sm:px-3 py-2 bg-slate-50 dark:bg-slate-700 border border-slate-200 dark:border-slate-600 rounded-lg text-sm font-bold text-slate-700 dark:text-white outline-none focus:ring-2 focus:ring-indigo-500"
                 />
               </div>
             </div>
           )}

           {reportType === 'CLIENT' && (
             <div className="space-y-1 flex-1 min-w-[140px]">
               <label className="text-xs font-bold text-slate-400 uppercase">Filtrar por Status</label>
               <select
                 value={clientStatusFilter}
                 onChange={e => setClientStatusFilter(e.target.value)}
                 className="block w-full px-3 py-2 bg-slate-50 dark:bg-slate-700 border border-slate-200 dark:border-slate-600 rounded-lg text-sm font-bold text-slate-700 dark:text-white outline-none focus:ring-2 focus:ring-indigo-500"
               >
                 <option value="ALL">Todos</option>
                 <option value="VENDA">Vendas</option>
                 <option value="OS">Ordens de Serviço</option>
                 <option value="EXPEDIÇÃO">Expedições</option>
                 <option value="PAGO">Pago</option>
                 <option value="PENDENTE">Pendente</option>
                 <option value="PARCIAL">Parcial</option>
               </select>
             </div>
           )}
           <button
            onClick={handlePrint}
            className="w-full sm:w-auto sm:ml-2 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg font-bold flex items-center justify-center gap-2 transition-all shadow-lg shadow-indigo-200 dark:shadow-none"
           >
             <Printer size={18} /> Imprimir
           </button>
        </div>
      </div>

      {/* Report Content */}
      <div className="bg-white dark:bg-slate-800 p-4 sm:p-8 rounded-3xl border border-slate-200 dark:border-slate-700 shadow-sm print:shadow-none print:border-none print:p-0">
        
        {/* Print Header */}
        <div className="hidden print:flex mb-8 border-b-2 border-black pb-4 items-center gap-6">
           {settings.logoUrl && (
             <img src={settings.logoUrl} alt="Logo" className="h-16 w-auto object-contain" />
           )}
           <div>
             <h1 className="text-xl md:text-2xl font-black uppercase print:text-lg">
               Relatório de {
                 reportType === 'SALES' ? 'Vendas' : 
                 reportType === 'FINANCE' ? 'Financeiro' : 
                 reportType === 'INVENTORY' ? 'Estoque' :
                 reportType === 'EXPENSE_CATEGORY' ? 'Despesas por Categoria' :
                 'Extrato por Cliente'
               }
             </h1>
             <p className="text-xs text-gray-600 print:text-[10px]">
               Gerado em: {new Date().toLocaleString()} 
               {reportType === 'CLIENT' && selectedClient && ` • Cliente: ${selectedClient}`}
               {` • Período: ${formatLocalDate(startDate)} a ${formatLocalDate(endDate)}`}
             </p>
           </div>

        </div>


        {/* SALES REPORT */}
        {reportType === 'SALES' && salesData && (
          <div className="space-y-8">
            <div className="grid grid-cols-3 gap-2 sm:gap-6 print:grid-cols-3">
              <SummaryBox title="Qtd. Vendas" value={salesData.totalSales.toString()} />
              <SummaryBox title="Faturamento" value={formatCurrency(salesData.totalRevenue)} />
              <SummaryBox title="Ticket Médio" value={formatCurrency(salesData.avgTicket)} />
            </div>
            
            {/* Chart and Table (omitted for brevity, only changing formatting) */}
            <div className="print:hidden h-64 w-full">
              <h3 className="text-xs font-bold text-slate-400 uppercase mb-4">Vendas por Pagamento</h3>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={salesData.chartData}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="name" />
                  <YAxis />
                  <Tooltip />
                  <Bar dataKey="value" fill="#6366f1" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>

            <div>
              <h3 className="text-lg font-bold text-slate-800 dark:text-white mb-4 uppercase tracking-tight print:text-black">Detalhamento</h3>
              <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-700 print:border-black">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 dark:bg-slate-700 print:bg-gray-200 text-slate-500 dark:text-slate-300 print:text-black font-bold uppercase text-xs">
                    <tr>
                      <th className="px-4 py-2 print:px-2 print:py-1">Data</th>
                      <th className="px-4 py-2 print:px-2 print:py-1">Cliente</th>
                      <th className="px-4 py-2 print:px-2 print:py-1">Pagamento</th>
                      <th className="px-4 py-2 print:px-2 print:py-1 text-right">Valor</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-700 print:divide-black text-[11px] print:text-[10px]">
                    {salesData.txs.map(tx => (
                      <tr key={tx.id} className="text-slate-700 dark:text-slate-300 print:text-black">
                        <td className="px-4 py-2 print:px-2 print:py-1">{formatLocalDate(tx.createdAt)} {formatLocalTime(tx.createdAt)}</td>
                        <td className="px-4 py-2 print:px-2 print:py-1">Consumidor Final</td>
                        <td className="px-4 py-2 print:px-2 print:py-1">{tx.paymentMethod || 'N/A'}</td>
                        <td className="px-4 py-2 print:px-2 print:py-1 text-right font-bold">{formatCurrency(tx.total)}</td>
                      </tr>
                    ))}
                  </tbody>


                </table>
              </div>
            </div>
          </div>
        )}

        {/* FINANCE REPORT */}
        {reportType === 'FINANCE' && financeData && (
           <div className="space-y-8">
             <div className="grid grid-cols-3 gap-2 sm:gap-6 print:grid-cols-3">
               <SummaryBox title="Total Receitas" value={formatCurrency(financeData.income)} color="text-emerald-600" />
               <SummaryBox title="Total Despesas" value={formatCurrency(financeData.expense)} color="text-rose-600" />
               <SummaryBox 
                 title="Saldo Líquido" 
                 value={formatCurrency(financeData.balance)} 
                 color={financeData.balance >= 0 ? 'text-emerald-600' : 'text-rose-600'} 
                 bg={financeData.balance >= 0 ? 'bg-emerald-50' : 'bg-rose-50'}
               />
             </div>

             <div>
               <h3 className="text-lg font-bold text-slate-800 dark:text-white mb-4 uppercase tracking-tight print:text-black">Extrato do Período (DRE Simplificado)</h3>
               <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-700 print:border-black">
                 <table className="w-full text-left text-sm">
                   <thead className="bg-slate-50 dark:bg-slate-700 print:bg-gray-200 text-slate-500 dark:text-slate-300 print:text-black font-bold uppercase text-xs">
                     <tr>
                       <th className="px-4 py-2 print:px-2 print:py-1">Data</th>
                       <th className="px-4 py-2 print:px-2 print:py-1">Descrição</th>
                       <th className="px-4 py-2 print:px-2 print:py-1">Tipo</th>
                       <th className="px-4 py-2 print:px-2 print:py-1 text-right">Valor</th>
                     </tr>
                   </thead>
                   <tbody className="divide-y divide-slate-100 dark:divide-slate-700 print:divide-black text-[11px] print:text-[10px]">
                     {financeData.records.map(rec => (
                       <tr key={rec.id} className="text-slate-700 dark:text-slate-300 print:text-black">
                          <td className="px-4 py-2 print:px-2 print:py-1">{formatLocalDate(rec.dueDate)}</td>
                         <td className="px-4 py-2 print:px-2 print:py-1">{rec.description}</td>
                         <td className="px-4 py-2 print:px-2 print:py-1">
                           <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded-full uppercase ${
                             rec.type === FinanceType.RECEIVABLE 
                             ? 'bg-emerald-100 text-emerald-700 print:border print:border-black print:text-black print:bg-transparent' 
                             : 'bg-rose-100 text-rose-700 print:border print:border-black print:text-black print:bg-transparent'
                           }`}>
                             {rec.type === FinanceType.RECEIVABLE ? 'Receita' : 'Despesa'}
                           </span>
                         </td>
                         <td className={`px-4 py-2 print:px-2 print:py-1 text-right font-bold ${
                           rec.type === FinanceType.RECEIVABLE ? 'text-emerald-600' : 'text-rose-600'
                         } print:text-black`}>
                           {rec.type === FinanceType.PAYABLE ? '-' : '+'} {formatCurrency(rec.amount)}
                         </td>
                       </tr>
                     ))}
                   </tbody>
                 </table>
               </div>
             </div>
           </div>
        )}

        {/* EXPENSE CATEGORY REPORT */}
        {reportType === 'EXPENSE_CATEGORY' && expenseCategoryData && (
          <div className="space-y-8 print:space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 print:grid-cols-3 print:gap-4">
              <SummaryBox title="Total Gasto no Período" value={formatCurrency(expenseCategoryData.totalExpense)} color="text-rose-600" bg="bg-rose-50 dark:bg-rose-900/20" />
              <SummaryBox title="Total de Lançamentos" value={expenseCategoryData.transactionCount.toString()} />
              <SummaryBox title="Ticket Médio" value={formatCurrency(expenseCategoryData.avgTicket)} />
            </div>

            <div className="print:hidden h-72 w-full">
              <h3 className="text-xs font-bold text-slate-400 uppercase mb-4">Gastos por Categoria</h3>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={expenseCategoryData.grouped} layout="vertical" margin={{ top: 5, right: 30, left: 60, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" horizontal={true} vertical={false} />
                  <XAxis type="number" />
                  <YAxis dataKey="name" type="category" width={100} tick={{ fontSize: 11 }} />
                  <Tooltip formatter={(value: number) => formatCurrency(value)} />
                  <Bar dataKey="value" fill="#e11d48" radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>

            <div>
              <h3 className="text-lg font-bold text-slate-800 dark:text-white mb-4 print:mb-2 uppercase tracking-tight print:text-black">Resumo por Categoria</h3>
              <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-700 print:border-black mb-8 print:mb-4">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 dark:bg-slate-700 print:bg-gray-200 text-slate-500 dark:text-slate-300 print:text-black font-bold uppercase text-xs">
                    <tr>
                      <th className="px-4 py-2 print:px-2 print:py-1">Categoria</th>
                      <th className="px-4 py-2 print:px-2 print:py-1 text-right">Valor Gasto</th>
                      <th className="px-4 py-2 print:px-2 print:py-1 text-right">% do Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-700 print:divide-black text-[12px] print:text-[10px]">
                    {expenseCategoryData.grouped.map((cat: any) => (
                      <tr key={cat.name} className="text-slate-700 dark:text-slate-300 print:text-black font-medium">
                        <td className="px-4 py-2 print:px-2 print:py-1 uppercase">{cat.name}</td>
                        <td className="px-4 py-2 print:px-2 print:py-1 text-right font-bold text-rose-600 print:text-black">{formatCurrency(cat.value)}</td>
                        <td className="px-4 py-2 print:px-2 print:py-1 text-right">
                          {expenseCategoryData.totalExpense > 0 ? ((cat.value / expenseCategoryData.totalExpense) * 100).toFixed(1) + '%' : '0%'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <h3 className="text-lg font-bold text-slate-800 dark:text-white mb-4 print:mb-2 uppercase tracking-tight print:text-black">Detalhamento dos Gastos</h3>
              <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-700 print:border-black">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 dark:bg-slate-700 print:bg-gray-200 text-slate-500 dark:text-slate-300 print:text-black font-bold uppercase text-xs print:text-[10px]">
                    <tr>
                      <th className="px-4 py-2 print:px-2 print:py-1">Data</th>
                      <th className="px-4 py-2 print:px-2 print:py-1">Categoria</th>
                      <th className="px-4 py-2 print:px-2 print:py-1">Descrição</th>
                      <th className="px-4 py-2 print:px-2 print:py-1 text-right">Valor</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-700 print:divide-black text-[11px] print:text-[10px]">
                    {expenseCategoryData.records.sort((a: any, b: any) => new Date(b.dueDate).getTime() - new Date(a.dueDate).getTime()).map((rec: any) => (
                      <tr key={rec.id} className="text-slate-700 dark:text-slate-300 print:text-black">
                        <td className="px-4 py-2 print:px-2 print:py-1 whitespace-nowrap">{formatLocalDate(rec.dueDate)}</td>
                        <td className="px-4 py-2 print:px-2 print:py-1">
                          <span className="hidden print:inline-block font-bold uppercase text-[9px] text-slate-500 print:text-black">{rec.category || 'Não categorizado'}</span>
                          <select
                             value={(rec.category || 'Não categorizado').toUpperCase()}
                             onChange={(e) => handleUpdateCategory(rec.id, e.target.value)}
                             className="print:hidden bg-transparent font-bold text-[10px] text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 p-1 -ml-1 rounded cursor-pointer outline-none w-full max-w-[150px]"
                          >
                             <option value="NÃO CATEGORIZADO">NÃO CATEGORIZADO</option>
                             <option value="MAT. LIMPEZA">MAT. LIMPEZA</option>
                             <option value="GRATIFICAÇÃO">GRATIFICAÇÃO</option>
                             <option value="COMBUSTÍVEL MOTO">COMBUSTÍVEL MOTO</option>
                             <option value="COMBUSTÍVEL PULSE">COMBUSTÍVEL PULSE</option>
                             <option value="COMBUSTÍVEL TITANO">COMBUSTÍVEL TITANO</option>
                             <option value="MAT. EXPEDIENTE">MAT. EXPEDIENTE</option>
                             {expenseCategoryData.uniqueCategories
                                .filter((uc: string) => !["NÃO CATEGORIZADO", "MAT. LIMPEZA", "GRATIFICAÇÃO", "COMBUSTÍVEL MOTO", "COMBUSTÍVEL PULSE", "COMBUSTÍVEL TITANO", "MAT. EXPEDIENTE"].includes(uc))
                                .map((uc: string) => <option key={uc} value={uc}>{uc}</option>)
                             }
                          </select>
                        </td>
                        <td className="px-4 py-2 print:px-2 print:py-1">{rec.description}</td>
                        <td className="px-4 py-2 print:px-2 print:py-1 text-right font-bold text-rose-600 print:text-black whitespace-nowrap">{formatCurrency(rec.amount)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* INVENTORY REPORT */}
        {reportType === 'INVENTORY' && inventoryData && (
          <div className="space-y-8">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 print:grid-cols-3">
              <SummaryBox 
                title="Produtos Cadastrados" 
                value={inventoryData.productCount.toString()} 
              />
              <SummaryBox 
                title="Total de Itens (Un)" 
                value={inventoryData.totalStock.toString()} 
              />
              <SummaryBox 
                title="Reposição Necessária" 
                value={inventoryData.lowStockCount.toString()} 
                color={inventoryData.lowStockCount > 0 ? 'text-rose-600' : 'text-slate-900'} 
                bg={inventoryData.lowStockCount > 0 ? 'bg-rose-50' : 'bg-white'} 
              />
            </div>

            <div>
              <h3 className="text-lg font-bold text-slate-800 dark:text-white mb-4 uppercase tracking-tight print:text-black">Posição de Estoque</h3>
              <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-700 print:border-black">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 dark:bg-slate-700 print:bg-gray-200 text-slate-500 dark:text-slate-300 print:text-black font-bold uppercase text-xs">
                    <tr>
                      <th className="px-6 py-5 print:px-2 print:py-1">Produto</th>
                      {showCost && <th className="px-6 py-5 print:px-2 print:py-1 text-center">Custo</th>}
                      <th className="px-6 py-5 print:px-2 print:py-1 text-center">Mínimo</th>
                      <th className="px-6 py-5 print:px-2 print:py-1 text-center">Disponível</th>
                      <th className="px-6 py-5 print:px-2 print:py-1 text-center">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-700 print:divide-black text-sm print:text-[10px]">
                    {inventoryData.products.sort((a,b) => (a.stock <= (a.minStock||5) ? -1 : 1)).map(prod => (
                      <tr key={prod.id} className={`text-slate-700 dark:text-slate-300 print:text-black hover:bg-slate-50 dark:hover:bg-slate-700/50 ${(prod.stock <= (prod.minStock || 5)) ? 'bg-rose-50/20' : ''}`}>
                        <td className="px-6 py-5 print:px-2 print:py-1">
                          <div className="font-bold text-base">{prod.name}</div>
                          <div className="text-xs text-slate-400 font-bold uppercase tracking-wide">{prod.category}</div>
                        </td>
                        {showCost && (
                          <td className="px-6 py-5 print:px-2 print:py-1 text-center font-black text-slate-500">
                            {formatCurrency(prod.costPrice)}
                          </td>
                        )}
                        <td className="px-6 py-5 print:px-2 print:py-1 text-center font-bold text-slate-400">
                          {prod.minStock || 5}
                        </td>
                        <td className="px-6 py-5 print:px-2 print:py-1 text-center">
                          <span className={`${prod.stock <= (prod.minStock || 5) ? 'text-rose-600 font-black text-xl' : 'text-slate-900 dark:text-white font-black text-lg'} print:text-black`}>
                             {prod.stock}
                          </span>
                        </td>
                        <td className="px-6 py-5 print:px-2 print:py-1 text-center">
                           {prod.stock <= (prod.minStock || 5) ? (
                             <span className="inline-flex items-center gap-2 px-4 py-2 bg-rose-500 text-white rounded-xl text-[10px] font-black uppercase tracking-widest animate-pulse shadow-lg shadow-rose-200 dark:shadow-none">
                               <AlertCircle size={14} /> Reposição
                             </span>
                           ) : (
                             <span className="inline-flex items-center gap-2 px-4 py-2 bg-emerald-500 text-white rounded-xl text-[10px] font-black uppercase tracking-widest shadow-lg shadow-emerald-200 dark:shadow-none">
                               <CheckCircle size={14} /> OK
                             </span>
                           )}
                        </td>
                      </tr>
                    ))}
                  </tbody>


                </table>
              </div>
            </div>
          </div>
        )}
        {/* CLIENT MOVEMENT REPORT */}
        {reportType === 'CLIENT' && (
          <div className="space-y-8">
            <div className="flex justify-between items-center bg-indigo-50 dark:bg-indigo-900/20 p-6 rounded-2xl border border-indigo-100 dark:border-indigo-800">
               <div>
                 <p className="text-xs font-bold text-indigo-400 uppercase tracking-widest mb-1">Extrato do Cliente</p>
                 <h2 className="text-2xl font-black text-slate-800 dark:text-white tracking-tight">{selectedClient || 'Nenhum cliente selecionado'}</h2>
               </div>
               <div className="text-right">
                  <p className="text-xs font-bold text-slate-400 uppercase tracking-widest mb-1">Total Movimentado</p>
                  <p className="text-2xl font-black text-indigo-600 dark:text-indigo-400">
                    {formatCurrency(clientMovement.reduce((sum, m) => {
                      if (m.source === 'EXPEDIÇÃO' && m.details?.items) {
                        const shipmentTotal = m.details.items.reduce((s: number, item: any) => 
                          s + (item.quantity * Number(showCostInClientReport ? (item.cost_price || item.costPrice || 0) : (item.sale_price || item.salePrice || item.unit_price || 0))), 0);
                        return sum + shipmentTotal;
                      }
                      return sum + Number(m.total || 0);
                    }, 0))}
                  </p>
               </div>
            </div>

            <div>
              <h3 className="text-lg font-bold text-slate-800 dark:text-white mb-4 uppercase tracking-tight print:text-black print:text-sm">Movimentação Detalhada</h3>
              <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-700 print:border-black">
                <table className="w-full text-left text-sm print:text-xs">
                  <thead className="bg-slate-50 dark:bg-slate-700 print:bg-gray-200 text-slate-500 dark:text-slate-300 print:text-black font-bold uppercase text-[10px] print:text-[9px]">
                    <tr>
                      <th className="px-4 py-2 print:px-2 print:py-1">Data</th>
                      <th className="px-4 py-2 print:px-2 print:py-1">Origem</th>
                      <th className="px-4 py-2 print:px-2 print:py-1">Descrição / Item</th>
                      <th className="px-4 py-2 print:px-2 print:py-1">OBS</th>
                      <th className="px-4 py-2 print:px-2 print:py-1 text-center">Referência</th>
                      <th className="px-4 py-2 print:px-2 print:py-1 text-center print:hidden">Status</th>
                      <th className="px-4 py-2 print:px-2 print:py-1 text-right">Valor</th>
                      <th className="px-4 py-2 print:px-2 print:py-1 text-center print:hidden">Ações</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-700 print:divide-black text-[11px] print:text-[10px]">
                    {clientMovement.filter(m => {
                      if (clientStatusFilter === 'ALL') return true;
                      if (clientStatusFilter === 'VENDA') return m.source === 'VENDA';
                      if (clientStatusFilter === 'OS') return m.source === 'OS';
                      if (clientStatusFilter === 'EXPEDIÇÃO') return m.source === 'EXPEDIÇÃO';
                      if (clientStatusFilter === 'PAGO') return m.payment_status === 'PAGO' || m.os_status_resolved === 'PAGO';
                      if (clientStatusFilter === 'PENDENTE') return m.payment_status === 'PENDENTE' || m.os_status_resolved === 'PENDENTE';
                      if (clientStatusFilter === 'PARCIAL') return m.payment_status === 'PARCIAL';
                      return true;
                    }).length === 0 ? (
                      <tr>
                        <td colSpan={6} className="px-4 py-8 text-center text-slate-400 italic">Nenhum registro encontrado para este cliente.</td>
                      </tr>
                    ) : (
                      clientMovement.filter(m => {
                        if (clientStatusFilter === 'ALL') return true;
                        if (clientStatusFilter === 'VENDA') return m.source === 'VENDA';
                        if (clientStatusFilter === 'OS') return m.source === 'OS';
                        if (clientStatusFilter === 'EXPEDIÇÃO') return m.source === 'EXPEDIÇÃO';
                        if (clientStatusFilter === 'PAGO') return m.payment_status === 'PAGO';
                        if (clientStatusFilter === 'PENDENTE') return m.payment_status === 'PENDENTE';
                        if (clientStatusFilter === 'PARCIAL') return m.payment_status === 'PARCIAL';
                        return true;
                      }).map((m, idx) => (
                        <tr key={idx} className="text-slate-700 dark:text-slate-300 print:text-black hover:bg-slate-50 dark:hover:bg-slate-700/50">
                          <td className="px-4 py-2 print:px-2 print:py-1 whitespace-nowrap">
                            <span className="print:hidden">{formatLocalDate(m.created_at)} {formatLocalTime(m.created_at)}</span>
                            <span className="hidden print:inline">
                              {(() => {
                                const d = new Date(m.created_at);
                                const dd = d.getDate().toString().padStart(2, '0');
                                const mm = (d.getMonth() + 1).toString().padStart(2, '0');
                                const yy = d.getFullYear().toString().slice(2);
                                const time = d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
                                return `${dd}/${mm}/${yy} ${time}`;
                              })()}
                            </span>
                          </td>
                          <td className="px-4 py-2 print:px-2 print:py-1">
                            <span className={`text-[9px] font-black px-1.5 py-0.5 rounded-lg ${
                              m.source === 'VENDA' ? 'bg-emerald-100 text-emerald-700' :
                              m.source === 'OS' ? 'bg-blue-100 text-blue-700' :
                              'bg-amber-100 text-amber-700'
                            }`}>
                              {m.source}
                            </span>
                          </td>
                          <td className="px-4 py-2 print:px-2 print:py-1 font-medium leading-tight">{m.product_name}</td>
                          <td className="px-4 py-2 print:px-2 print:py-1 max-w-[160px]">
                            {(() => {
                              const obsText = m.source === 'OS' ? m.notes : m.observation;
                              if (!obsText) return <span className="text-slate-300 dark:text-slate-600 text-[10px] italic">—</span>;
                              return (
                                <span className="text-[10px] text-slate-500 dark:text-slate-400 leading-tight block">
                                  {obsText.length > 80 ? obsText.substring(0, 80) + '…' : obsText}
                                </span>
                              );
                            })()}
                          </td>
                          <td className="px-4 py-2 print:px-2 print:py-1 text-center text-[9px] font-bold text-slate-400">{m.id}</td>
                          <td className="px-4 py-2 print:px-2 print:py-1 text-center print:hidden">
                            {m.source === 'OS' ? (() => {
                              const OS_STATUS_LABELS: Record<string, string> = {
                                ABERTA: 'Aberta', EM_ANDAMENTO: 'Em Andamento',
                                AGUARDANDO_PECA: 'Ag. Peça', CONCLUIDA_PENDENTE: 'Conc. / Pendente',
                                CONCLUIDA: 'Concluída', ENTREGUE: 'Entregue', CANCELADA: 'Cancelada',
                              };
                              const OS_STATUS_COLORS: Record<string, string> = {
                                ABERTA: 'bg-slate-100 text-slate-600',
                                EM_ANDAMENTO: 'bg-blue-100 text-blue-700',
                                AGUARDANDO_PECA: 'bg-orange-100 text-orange-700',
                                CONCLUIDA_PENDENTE: 'bg-yellow-100 text-yellow-700',
                                CONCLUIDA: 'bg-emerald-100 text-emerald-700',
                                ENTREGUE: 'bg-green-100 text-green-800',
                                CANCELADA: 'bg-red-100 text-red-700',
                              };
                              const st = m.details?.status || m.status || '';
                              return <span className={`px-2 py-0.5 rounded-full text-[9px] font-black ${OS_STATUS_COLORS[st] || 'bg-slate-100 text-slate-500'}`}>{OS_STATUS_LABELS[st] || st || '—'}</span>;
                            })() : m.payment_status === 'N/A' || !m.payment_status ? (
                              <span className="text-[9px] font-bold text-slate-300">—</span>
                            ) : m.payment_status === 'PAGO' ? (
                              <span className="px-2 py-0.5 rounded-full text-[9px] font-black bg-emerald-100 text-emerald-700">PAGO</span>
                            ) : m.payment_status === 'PARCIAL' ? (
                              <span className="px-2 py-0.5 rounded-full text-[9px] font-black bg-blue-100 text-blue-700">PARCIAL</span>
                            ) : m.payment_status === 'PENDENTE' ? (
                              <span className="px-2 py-0.5 rounded-full text-[9px] font-black bg-amber-100 text-amber-700">PENDENTE</span>
                            ) : (
                              <span className="text-[9px] font-bold text-slate-300">—</span>
                            )}
                          </td>
                          <td className="px-4 py-2 print:px-2 print:py-1 text-right font-black text-slate-900 dark:text-white print:text-black">
                            {(() => {
                              if (m.source === 'EXPEDIÇÃO' && m.details?.items) {
                                const shipmentTotal = m.details.items.reduce((s: number, item: any) => 
                                  s + (item.quantity * (showCostInClientReport ? (item.cost_price || item.costPrice || 0) : (item.sale_price || item.salePrice || item.unit_price || 0))), 0);
                                return formatCurrency(shipmentTotal);
                              }
                              return formatCurrency(m.total);
                            })()}
                          </td>
                          <td className="px-4 py-2 print:px-2 print:py-1 text-center print:hidden">
                            <div className="flex items-center justify-center gap-1">
                              {m.source === 'OS' ? (
                                <button
                                  onClick={() => generateOSPrint(m)}
                                  className="text-blue-400 hover:text-blue-700 p-1.5 bg-blue-50 hover:bg-blue-100 dark:bg-slate-800 dark:hover:bg-slate-700 rounded-lg transition-all"
                                  title="Imprimir OS"
                                >
                                  <Printer size={16} />
                                </button>
                              ) : m.source === 'VENDA' ? (
                                <button
                                  onClick={() => generateSaleReceipt(m)}
                                  className="text-emerald-500 hover:text-emerald-700 p-1.5 bg-emerald-50 hover:bg-emerald-100 dark:bg-slate-800 dark:hover:bg-slate-700 rounded-lg transition-all"
                                  title="Gerar Recibo"
                                >
                                  <Receipt size={16} />
                                </button>
                              ) : (
                                <button
                                  onClick={() => setDetailsModal({show: true, data: m})}
                                  className="text-slate-400 hover:text-indigo-600 p-1.5 bg-slate-50 hover:bg-indigo-50 dark:bg-slate-800 dark:hover:bg-slate-700 rounded-lg transition-all"
                                  title="Ver Detalhes"
                                >
                                  <Info size={16} />
                                </button>
                              )}
                              {(m.source === 'OS' || m.source === 'VENDA') && (
                                <button
                                  onClick={() => setObsModal({
                                    show: true,
                                    item: m,
                                    obs: m.source === 'OS' ? (m.notes || '') : (m.observation || ''),
                                  })}
                                  className={`p-1.5 rounded-lg transition-all ${
                                    (m.source === 'OS' ? m.notes : m.observation)
                                      ? 'text-amber-500 hover:text-amber-700 bg-amber-50 hover:bg-amber-100 dark:bg-amber-900/20 dark:hover:bg-amber-900/40'
                                      : 'text-slate-400 hover:text-amber-600 bg-slate-50 hover:bg-amber-50 dark:bg-slate-800 dark:hover:bg-slate-700'
                                  }`}
                                  title="Observação"
                                >
                                  <MessageSquare size={16} />
                                </button>
                              )}
                            </div>
                          </td>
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
      {/* Premium Toast */}
      {toast && (
        <div className="fixed bottom-8 left-1/2 -translate-x-1/2 z-[300] animate-in fade-in slide-in-from-bottom-4 duration-300">
          <div className={`
            flex items-center gap-3 px-6 py-4 rounded-2xl shadow-2xl border backdrop-blur-md
            ${toast.type === 'ok' ? 'bg-emerald-500/90 border-emerald-400 text-white' : ''}
            ${toast.type === 'err' ? 'bg-rose-500/90 border-rose-400 text-white' : ''}
            ${toast.type === 'info' ? 'bg-indigo-500/90 border-indigo-400 text-white' : ''}
          `}>
            {toast.type === 'ok' && <CheckCircle size={20} className="animate-bounce" />}
            {toast.type === 'err' && <AlertCircle size={20} className="animate-pulse" />}
            {toast.type === 'info' && <Info size={20} />}
            <span className="font-black text-sm uppercase tracking-widest">{toast.msg}</span>
          </div>
        </div>
      )}

      {/* Details Modal */}
      {detailsModal?.show && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-3xl w-full max-w-2xl max-h-[85vh] overflow-hidden flex flex-col shadow-2xl border border-slate-200 dark:border-slate-800">
             <div className="p-6 border-b border-slate-100 dark:border-slate-800 flex justify-between items-center">
                <div>
                   <h3 className="text-xl font-black text-slate-800 dark:text-white uppercase tracking-tighter">Detalhes do Registro</h3>
                   <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-1">Ref: {detailsModal.data.id}</p>
                </div>
                <div className="flex items-center gap-2">
                   <button
                     onClick={() => generateRecordPDF(detailsModal.data)}
                     className="flex items-center gap-2 px-3 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-[10px] font-black uppercase tracking-widest rounded-xl transition-all shadow-lg shadow-indigo-200 dark:shadow-none"
                     title="Gerar PDF"
                   >
                     <FileText size={15} /> PDF
                   </button>
                   <button onClick={() => setDetailsModal(null)} className="p-2 text-slate-400 hover:text-slate-700 dark:hover:text-white bg-slate-100 dark:bg-slate-800 rounded-xl">
                      <X size={20} />
                   </button>
                </div>
             </div>
             
             <div className="flex-1 overflow-y-auto p-6 space-y-6">
                {/* Sale Details */}
                {detailsModal.data.source === 'VENDA' && (
                  <div className="space-y-4">
                     <DetailRow label="Produto/Serviço" value={detailsModal.data.product_name} />
                     <DetailRow label="Quantidade" value={`${detailsModal.data.quantity} un`} />
                     <DetailRow label="Valor Unitário" value={formatCurrency(detailsModal.data.details?.unit_price || 0)} />
                     <DetailRow label="Valor Total" value={formatCurrency(detailsModal.data.total)} isHighlight />
                     <DetailRow label="Método de Pagamento" value={detailsModal.data.details?.payment_method || 'N/A'} />
                     <DetailRow label="Data" value={new Date(detailsModal.data.created_at).toLocaleString('pt-BR')} />
                  </div>
                )}
                
                {/* Shipment Details */}
                {detailsModal.data.source === 'EXPEDIÇÃO' && (
                  <div className="space-y-4">
                     <DetailRow label="Tipo de Registro" value="Expedição / Empréstimo de Material" />
                     <DetailRow label="Responsável / Observações" value={detailsModal.data.details?.notes || 'N/A'} isLong />
                     <DetailRow label="Valor Total Expedido" value={formatCurrency(detailsModal.data.total)} isHighlight />
                     <DetailRow label="Data" value={new Date(detailsModal.data.created_at).toLocaleString('pt-BR')} />
                     
                     <div className="mt-6 pt-6 border-t border-slate-100 dark:border-slate-800">
                        <h4 className="text-xs font-black text-slate-500 uppercase tracking-widest mb-4">Itens da Expedição</h4>
                        <div className="space-y-3">
                           {detailsModal.data.details?.items?.map((item: any, i: number) => (
                             <div key={i} className="flex justify-between items-center p-3 bg-slate-50 dark:bg-slate-800/50 rounded-xl border border-slate-100 dark:border-slate-700/50">
                                <span className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase">{item.name}</span>
                                <div className="text-right">
                                   <span className="text-[10px] font-bold text-slate-400 block">{item.quantity} un x {formatCurrency(item.costPrice || item.unit_price || item.salePrice || 0)}</span>
                                   <span className="text-xs font-black text-slate-900 dark:text-white">{formatCurrency((item.quantity || 1) * (item.costPrice || item.unit_price || item.salePrice || 0))}</span>
                                </div>
                             </div>
                           ))}
                        </div>
                     </div>
                  </div>
                )}
                
                {/* OS Details */}
                {detailsModal.data.source === 'OS' && (
                  <div className="space-y-4">
                     <div className="flex gap-2 mb-4">
                       <span className={`text-[10px] font-black px-2 py-1 rounded-lg ${detailsModal.data.details?.status === 'CONCLUIDA' ? 'bg-emerald-100 text-emerald-700' : 'bg-blue-100 text-blue-700'}`}>
                         STATUS: {detailsModal.data.details?.status || 'ABERTA'}
                       </span>
                     </div>
                     <DetailRow label="Equipamento" value={detailsModal.data.details?.equipment || 'N/A'} />
                     <DetailRow label="Defeito Relatado" value={detailsModal.data.details?.problem_description || 'N/A'} isLong />
                     <DetailRow label="Serviço Realizado" value={detailsModal.data.details?.service_description || 'N/A'} isLong />
                     <DetailRow label="Peças Utilizadas" value={detailsModal.data.details?.parts_used || 'Nenhum material registrado.'} isLong />
                     <DetailRow label="Técnico" value={detailsModal.data.details?.technician || 'N/A'} />
                     
                     <div className="grid grid-cols-2 gap-4 mt-6 p-4 bg-slate-50 dark:bg-slate-800/50 rounded-2xl border border-slate-100 dark:border-slate-700">
                        <div>
                           <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block mb-1">Mão de Obra</span>
                           <span className="text-sm font-black text-slate-700 dark:text-slate-300">{formatCurrency(detailsModal.data.details?.labor_cost || 0)}</span>
                        </div>
                        <div>
                           <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block mb-1">Peças / Materiais</span>
                           <span className="text-sm font-black text-slate-700 dark:text-slate-300">{formatCurrency(detailsModal.data.details?.parts_cost || 0)}</span>
                        </div>
                     </div>
                     <DetailRow label="Valor Total da OS" value={formatCurrency(detailsModal.data.total)} isHighlight />
                  </div>
                )}
             </div>
          </div>
        </div>
      )}
      {/* OBS Modal */}
      {obsModal?.show && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-3xl w-full max-w-lg shadow-2xl border border-slate-200 dark:border-slate-800">
            <div className="p-6 border-b border-slate-100 dark:border-slate-800 flex justify-between items-center">
              <div>
                <h3 className="text-xl font-black text-slate-800 dark:text-white uppercase tracking-tighter">Observação</h3>
                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-1">
                  {obsModal.item.source} • {obsModal.item.id}
                </p>
              </div>
              <button onClick={() => setObsModal(null)} className="p-2 text-slate-400 hover:text-slate-700 dark:hover:text-white bg-slate-100 dark:bg-slate-800 rounded-xl">
                <X size={20} />
              </button>
            </div>
            <div className="p-6">
              <textarea
                value={obsModal.obs}
                onChange={e => setObsModal(prev => prev ? { ...prev, obs: e.target.value } : null)}
                placeholder="Digite uma observação..."
                rows={4}
                className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-700 dark:text-white outline-none focus:ring-2 focus:ring-indigo-500 resize-none"
                autoFocus
              />
              <div className="flex justify-end gap-3 mt-4">
                <button
                  onClick={() => setObsModal(null)}
                  className="px-4 py-2 text-sm font-bold text-slate-500 hover:text-slate-700 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-xl transition-all"
                >
                  Cancelar
                </button>
                <button
                  onClick={handleSaveObs}
                  disabled={obsLoading}
                  className="px-4 py-2 text-sm font-bold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl transition-all disabled:opacity-50 shadow-lg shadow-indigo-200 dark:shadow-none"
                >
                  {obsLoading ? 'Salvando…' : 'Salvar'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};


export default Reports;
