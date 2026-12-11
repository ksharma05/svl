import React, { useState, useEffect, useMemo } from 'react';
import {
  Truck,
  FileText,
  Users,
  Settings,
  PlusCircle,
  Printer,
  CheckCircle2,
  Clock,
  Search,
  // ExternalLink,
  Share2,
  RefreshCw,
  Building2,
  MapPin,
  Receipt,
  CheckSquare,
  Square,
  AlertCircle,
  Download,
  BarChart3,
  Plus,
  X,
  Lock,
  Layers,
  UploadCloud
} from 'lucide-react';

// ============================================================================
// CONSTANTS & SELLER PROFILE
// ============================================================================
const SELLER_INFO = {
  tradeName: 'SHREE VINAYAK LOGISTIC',
  legalName: 'DIVYA DANI',
  proprietor: 'Divya Dani',
  gstin: '08CMYPD9409A1ZU',
  pan: 'CMYPD9409A',
  state: 'Rajasthan',
  stateCode: '08',
  address: '437, Kotra, Gyan Vihar Colony, Ajmer, Rajasthan - 305001',
  phone: '+91 8112255306',
  email: 'rkhdani@gmail.com'
};

const GST_STATE_MAP: Record<string, string> = {
  '01': 'Jammu & Kashmir',
  '02': 'Himachal Pradesh',
  '03': 'Punjab',
  '04': 'Chandigarh',
  '05': 'Uttarakhand',
  '06': 'Haryana',
  '07': 'Delhi',
  '08': 'Rajasthan',
  '09': 'Uttar Pradesh',
  '10': 'Bihar',
  '11': 'Sikkim',
  '12': 'Arunachal Pradesh',
  '13': 'Nagaland',
  '14': 'Manipur',
  '15': 'Mizoram',
  '16': 'Tripura',
  '17': 'Meghalaya',
  '18': 'Assam',
  '19': 'West Bengal',
  '20': 'Jharkhand',
  '21': 'Odisha',
  '22': 'Chhattisgarh',
  '23': 'Madhya Pradesh',
  '24': 'Gujarat',
  '26': 'Dadra & Nagar Haveli and Daman & Diu',
  '27': 'Maharashtra',
  '29': 'Karnataka',
  '30': 'Goa',
  '32': 'Kerala',
  '33': 'Tamil Nadu',
  '36': 'Telangana',
  '37': 'Andhra Pradesh'
};

const ENCLOSURE_OPTIONS = [
  { key: 'bilty', label: 'Bilty' },
  { key: 'invoice', label: 'Invoice' },
  { key: 'materialReceived', label: 'Material Received Copy' },
  { key: 'fastag', label: 'FASTag Statement' },
  { key: 'rcCopy', label: 'RC Copy' }
] as const;

type TabId = 'new' | 'clients' | 'summary' | 'invoice' | 'settings';

// ============================================================================
// TYPES
// ============================================================================
interface Client {
  id: string;
  name: string;
  gstin: string;
  address: string;
  state: string;
  stateCode: string;
  email: string;
}

interface Enclosures {
  bilty: boolean;
  invoice: boolean;
  materialReceived: boolean;
  fastag: boolean;
  rcCopy: boolean;
}

interface TripEntry {
  id: string;
  sheetRow?: number;
  billNo: string; // Empty string "" until a consolidated invoice is generated
  invoiceDate?: string;
  tripDate: string;
  clientName: string;
  biltyNo: string;
  partyInvoiceNo: string;
  vehicleNo: string;
  from: string;
  to: string;
  material: string;
  weightMt: number;
  ratePerMt: number;
  gstRate: number; // Reference GST % for RCM display on invoice
  paymentStatus: 'Unpaid' | 'Paid';
  enclosures: Enclosures;
  baseFreight: number; // Weight * Rate (GST-free payable total)
  clientStateCode: string;
  pdfLink?: string;
}

interface AppSettings {
  apiUrl: string;
  apiPin: string;
  bankAccountName: string;
  bankBranch: string;
  bankAccountNo: string;
  bankIfsc: string;
}

// ============================================================================
// UTILITIES: INDIAN RUPEE WORDS & FREIGHT/GST REFERENCE CALCULATIONS
// ============================================================================
function numberToIndianWords(amount: number): string {
  if (amount === null || amount === undefined || isNaN(amount)) return '';
  const value = Math.abs(Number(amount));
  if (value === 0) return 'Rupees Zero Only';

  const units: Record<number, string> = {
    0: '', 1: 'One', 2: 'Two', 3: 'Three', 4: 'Four',
    5: 'Five', 6: 'Six', 7: 'Seven', 8: 'Eight', 9: 'Nine',
    10: 'Ten', 11: 'Eleven', 12: 'Twelve', 13: 'Thirteen', 14: 'Fourteen',
    15: 'Fifteen', 16: 'Sixteen', 17: 'Seventeen', 18: 'Eighteen', 19: 'Nineteen'
  };

  const decades: Record<number, string> = {
    2: 'Twenty', 3: 'Thirty', 4: 'Forty', 5: 'Fifty',
    6: 'Sixty', 7: 'Seventy', 8: 'Eighty', 9: 'Ninety'
  };

  const twoDigitWords = (n: number): string => {
    if (n === 0) return '';
    if (n < 20) return units[n];
    const t = Math.floor(n / 10);
    const u = n % 10;
    return decades[t] + (u ? ' ' + units[u] : '');
  };

  const integerToIndianWords = (num: number): string => {
    if (num === 0) return '';
    const segments: string[] = [];

    const crores = Math.floor(num / 10000000);
    num %= 10000000;
    if (crores > 0) segments.push(integerToIndianWords(crores) + ' Crore');

    const lakhs = Math.floor(num / 100000);
    num %= 100000;
    if (lakhs > 0) segments.push(twoDigitWords(lakhs) + ' Lakh');

    const thousands = Math.floor(num / 1000);
    num %= 1000;
    if (thousands > 0) segments.push(twoDigitWords(thousands) + ' Thousand');

    const hundreds = Math.floor(num / 100);
    const remainder = num % 100;
    if (hundreds > 0) segments.push(units[hundreds] + ' Hundred');

    if (remainder > 0) segments.push(twoDigitWords(remainder));

    return segments.join(' ');
  };

  const wholeRupees = Math.floor(value);
  const paise = Math.round((value - wholeRupees) * 100);

  const rupeeText = wholeRupees > 0 ? integerToIndianWords(wholeRupees) : 'Zero';
  const paiseText = paise > 0 ? ' and ' + twoDigitWords(paise) + ' Paise' : '';

  return `Rupees ${rupeeText}${paiseText} Only`;
}

function formatINR(val: number): string {
  return new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  }).format(val || 0);
}

/**
 * Calculates Base Freight (payable) and Reference GST (for RCM display only).
 * Payable Grand Total is ALWAYS equal to Base Freight (GST is NOT added).
 */
function calculateFreightAndRefGst(
  weightMt: number,
  ratePerMt: number,
  gstRate: number,
  clientStateCode: string
) {
  const baseFreight = Math.round((weightMt * ratePerMt + Number.EPSILON) * 100) / 100;
  const normalizedCode = (clientStateCode || '').trim().padStart(2, '0');
  const isIntraState = normalizedCode === '08';

  let refCgst = 0;
  let refSgst = 0;
  let refIgst = 0;

  if (baseFreight > 0 && gstRate > 0) {
    if (isIntraState) {
      const halfRate = gstRate / 2 / 100;
      refCgst = Math.round((baseFreight * halfRate + Number.EPSILON) * 100) / 100;
      refSgst = Math.round((baseFreight * halfRate + Number.EPSILON) * 100) / 100;
    } else if (normalizedCode && normalizedCode !== '00') {
      refIgst = Math.round((baseFreight * (gstRate / 100) + Number.EPSILON) * 100) / 100;
    }
  }

  const refTotalGst = Math.round((refCgst + refSgst + refIgst + Number.EPSILON) * 100) / 100;
  return {
    baseFreight,
    refCgst,
    refSgst,
    refIgst,
    refTotalGst,
    payableTotal: baseFreight,
    isIntraState
  };
}

function getNextBillNumber(trips: TripEntry[]): string {
  let maxSeq = 0;
  const prefix = 'SVL/26-27/';
  trips.forEach((t) => {
    if (!t.billNo) return;
    const match = t.billNo.match(/(\d+)$/);
    if (match) {
      const num = parseInt(match[1], 10);
      if (!isNaN(num) && num > maxSeq) maxSeq = num;
    }
  });
  return `${prefix}${String(maxSeq + 1).padStart(3, '0')}`;
}

function getEnclosureSummary(enc: Enclosures): string {
  const active = ENCLOSURE_OPTIONS.filter((opt) => enc[opt.key]).map((opt) => opt.label);
  return active.length > 0 ? active.join(', ') : 'None';
}

// ============================================================================
// DEFAULT EMPTY STATE & SETTINGS (NO HARDCODED DUMMY DATA)
// ============================================================================
const INITIAL_CLIENTS: Client[] = [];

const INITIAL_TRIPS: TripEntry[] = [];

const getEnvVar = (viteValue: string | undefined, processKey: string, fallback = ''): string => {
  if (typeof viteValue === 'string' && viteValue.trim()) return viteValue.trim();
  try {
    const pEnv = (globalThis as Record<string, any>).process?.env;
    if (pEnv && typeof pEnv[processKey] === 'string' && pEnv[processKey].trim()) {
      return pEnv[processKey].trim();
    }
  } catch {
    // Ignore when process is unavailable in browser
  }
  return fallback;
};

// Direct property access (without ?.) allows Vite's build-time define plugin to statically inline values
const ENV_API_URL =
  getEnvVar(import.meta.env.VITE_API_URL, 'VITE_API_URL') ||
  getEnvVar(import.meta.env.VITE_APPS_SCRIPT_URL, 'VITE_APPS_SCRIPT_URL') ||
  getEnvVar(import.meta.env.VITE_GOOGLE_SCRIPT_URL, 'VITE_GOOGLE_SCRIPT_URL');

const ENV_API_PIN =
  getEnvVar(import.meta.env.VITE_API_PIN, 'VITE_API_PIN') ||
  getEnvVar(import.meta.env.VITE_API_KEY, 'VITE_API_KEY', 'SVL2026');

const DEFAULT_SETTINGS: AppSettings = {
  apiUrl: ENV_API_URL,
  apiPin: ENV_API_PIN,
  bankAccountName: 'SHREE VINAYAK LOGISTIC',
  bankBranch: 'HDFC, BK KAUL NAGAR',
  bankAccountNo: '50200126535101',
  bankIfsc: 'HDFC0008624'
};

const NAV_TABS: { id: TabId; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'new', label: 'Log Trip', icon: PlusCircle },
  { id: 'clients', label: 'Clients', icon: Users },
  { id: 'summary', label: 'Summary', icon: BarChart3 },
  { id: 'invoice', label: 'Invoice', icon: FileText },
  { id: 'settings', label: 'Settings', icon: Settings }
];

// ============================================================================
// MAIN APPLICATION COMPONENT
// ============================================================================
export default function App() {
  const [activeTab, setActiveTab] = useState<TabId>('new');

  // Persistent State (starts clean; syncs live from Google Sheets)
  const [clients, setClients] = useState<Client[]>(() => {
    try {
      const saved = localStorage.getItem('svl_clients_v4');
      return saved ? JSON.parse(saved) : INITIAL_CLIENTS;
    } catch {
      return INITIAL_CLIENTS;
    }
  });

  const [trips, setTrips] = useState<TripEntry[]>(() => {
    try {
      const saved = localStorage.getItem('svl_trips_v4');
      return saved ? JSON.parse(saved) : INITIAL_TRIPS;
    } catch {
      return INITIAL_TRIPS;
    }
  });

  const [settings, setSettings] = useState<AppSettings>(() => {
    try {
      const savedRaw =
        localStorage.getItem('svl_settings_v3') ||
        localStorage.getItem('svl_settings_v2') ||
        localStorage.getItem('svl_settings');
      if (savedRaw) {
        const parsed = JSON.parse(savedRaw);
        return {
          ...DEFAULT_SETTINGS,
          ...parsed,
          // Always fall back to Vercel env vars if saved apiUrl/apiPin is blank
          apiUrl: (parsed.apiUrl || '').trim() || ENV_API_URL,
          apiPin: (parsed.apiPin || '').trim() || ENV_API_PIN
        };
      }
      return DEFAULT_SETTINGS;
    } catch {
      return DEFAULT_SETTINGS;
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem('svl_clients_v4', JSON.stringify(clients));
    } catch (e) {
      console.error(e);
    }
  }, [clients]);

  useEffect(() => {
    try {
      localStorage.setItem('svl_trips_v4', JSON.stringify(trips));
    } catch (e) {
      console.error(e);
    }
  }, [trips]);

  useEffect(() => {
    try {
      localStorage.setItem('svl_settings_v3', JSON.stringify(settings));
    } catch (e) {
      console.error(e);
    }
  }, [settings]);

  // Multi-select state in Summary & Ledger
  const [selectedTripIds, setSelectedTripIds] = useState<string[]>([]);

  // Active Bill # shown in the Consolidated Invoice Tab
  const [activeInvoiceBillNo, setActiveInvoiceBillNo] = useState<string>(() => {
    const firstBilled = INITIAL_TRIPS.find((t) => t.billNo);
    return firstBilled ? firstBilled.billNo : '';
  });

  // Toast Notification
  const [toast, setToast] = useState<{ type: 'success' | 'error' | 'info'; message: string } | null>(
    null
  );
  const showToast = (type: 'success' | 'error' | 'info', message: string) => {
    setToast({ type, message });
    setTimeout(() => setToast(null), 5000);
  };

  const [isSyncing, setIsSyncing] = useState(false);
  const [isPushingLocal, setIsPushingLocal] = useState(false);

  // Automatically pull live Clients & Trips from Google Sheet on app load if configured
  useEffect(() => {
    if (settings.apiUrl.trim()) {
      syncFromGoogleSheet(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ==========================================================================
  // TAB 1: LOG TRIP FORM STATE (NO BILL # ASSIGNED HERE)
  // ==========================================================================
  const todayStr = new Date().toISOString().split('T')[0];
  const [tripDate, setTripDate] = useState<string>(todayStr);
  const [selectedClientName, setSelectedClientName] = useState<string>(clients[0]?.name || '');

  useEffect(() => {
    if (clients.length > 0 && !clients.some((c) => c.name === selectedClientName)) {
      setSelectedClientName(clients[0].name);
    }
  }, [clients, selectedClientName]);
  const [biltyNo, setBiltyNo] = useState<string>('');
  const [partyInvoiceNo, setPartyInvoiceNo] = useState<string>('');
  const [vehicleNo, setVehicleNo] = useState<string>('');
  const [fromLoc, setFromLoc] = useState<string>('Ajmer');
  const [toLoc, setToLoc] = useState<string>('');
  const [material, setMaterial] = useState<string>('');
  const [weightMt, setWeightMt] = useState<string>('25');
  const [ratePerMt, setRatePerMt] = useState<string>('1800');
  const [gstRate, setGstRate] = useState<number>(5);
  const [paymentStatus, setPaymentStatus] = useState<'Unpaid' | 'Paid'>('Unpaid');
  const [enclosures, setEnclosures] = useState<Enclosures>({
    bilty: true,
    invoice: true,
    materialReceived: true,
    fastag: false,
    rcCopy: false
  });
  const [isLoggingTrip, setIsLoggingTrip] = useState(false);

  const activeClientObj = useMemo(
    () => clients.find((c) => c.name === selectedClientName) || clients[0],
    [clients, selectedClientName]
  );

  const liveTripCalc = useMemo(() => {
    const w = parseFloat(weightMt) || 0;
    const r = parseFloat(ratePerMt) || 0;
    const code = activeClientObj?.stateCode || '08';
    return calculateFreightAndRefGst(w, r, gstRate, code);
  }, [weightMt, ratePerMt, gstRate, activeClientObj]);

  // ==========================================================================
  // TAB 2: ADD CLIENT FORM STATE
  // ==========================================================================
  const [showQuickClientModal, setShowQuickClientModal] = useState(false);
  const [newClientName, setNewClientName] = useState('');
  const [newClientGstin, setNewClientGstin] = useState('');
  const [newClientAddress, setNewClientAddress] = useState('');
  const [newClientState, setNewClientState] = useState('Rajasthan');
  const [newClientStateCode, setNewClientStateCode] = useState('08');
  const [newClientEmail, setNewClientEmail] = useState('');
  const [isSavingClient, setIsSavingClient] = useState(false);

  const handleGstinChange = (val: string) => {
    const cleaned = val.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 15);
    setNewClientGstin(cleaned);
    if (cleaned.length >= 2) {
      const code = cleaned.slice(0, 2);
      if (GST_STATE_MAP[code]) {
        setNewClientStateCode(code);
        setNewClientState(GST_STATE_MAP[code]);
      }
    }
  };

  // ==========================================================================
  // TAB 3: SUMMARY & LEDGER FILTERS & MULTI-SELECT LOGIC (NO GST IN TOTALS)
  // ==========================================================================
  const [searchQuery, setSearchQuery] = useState('');
  const [filterClient, setFilterClient] = useState('ALL');
  const [filterBillingStatus, setFilterBillingStatus] = useState<'ALL' | 'Unbilled' | 'Billed'>(
    'ALL'
  );
  const [filterPaymentStatus, setFilterPaymentStatus] = useState<'ALL' | 'Paid' | 'Unpaid'>('ALL');
  const [isGeneratingInvoice, setIsGeneratingInvoice] = useState(false);

  const filteredTrips = useMemo(() => {
    return trips.filter((t) => {
      if (filterClient !== 'ALL' && t.clientName !== filterClient) return false;
      if (filterBillingStatus === 'Unbilled' && t.billNo) return false;
      if (filterBillingStatus === 'Billed' && !t.billNo) return false;
      if (filterPaymentStatus !== 'ALL' && t.paymentStatus !== filterPaymentStatus) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const hit =
          (t.billNo && t.billNo.toLowerCase().includes(q)) ||
          t.clientName.toLowerCase().includes(q) ||
          t.biltyNo.toLowerCase().includes(q) ||
          t.vehicleNo.toLowerCase().includes(q) ||
          t.from.toLowerCase().includes(q) ||
          t.to.toLowerCase().includes(q);
        if (!hit) return false;
      }
      return true;
    });
  }, [trips, filterClient, filterBillingStatus, filterPaymentStatus, searchQuery]);

  // Summary metrics calculated STRICTLY on Base Freight (NO GST)
  const summaryStats = useMemo(() => {
    let totalTrips = trips.length;
    let totalWeight = 0;
    let totalBaseFreight = 0;
    let paidFreight = 0;
    let unpaidFreight = 0;

    trips.forEach((t) => {
      const freight = t.baseFreight || 0;
      totalWeight += t.weightMt || 0;
      totalBaseFreight += freight;
      if (t.paymentStatus === 'Paid') paidFreight += freight;
      else unpaidFreight += freight;
    });

    return { totalTrips, totalWeight, totalBaseFreight, paidFreight, unpaidFreight };
  }, [trips]);

  // Client-Wise Balance Breakdown (STRICTLY Base Freight — NO GST)
  const clientWiseSummary = useMemo(() => {
    const map = new Map<
      string,
      {
        clientName: string;
        trips: number;
        weight: number;
        totalFreight: number;
        paid: number;
        pending: number;
      }
    >();
    trips.forEach((t) => {
      const freight = t.baseFreight || 0;
      const curr = map.get(t.clientName) || {
        clientName: t.clientName,
        trips: 0,
        weight: 0,
        totalFreight: 0,
        paid: 0,
        pending: 0
      };
      curr.trips += 1;
      curr.weight += t.weightMt || 0;
      curr.totalFreight += freight;
      if (t.paymentStatus === 'Paid') curr.paid += freight;
      else curr.pending += freight;
      map.set(t.clientName, curr);
    });
    return Array.from(map.values());
  }, [trips]);

  // Selected Trips & Locked Client Guardrail
  const selectedTripsList = useMemo(
    () => trips.filter((t) => selectedTripIds.includes(t.id)),
    [trips, selectedTripIds]
  );

  const lockedSelectionClient = selectedTripsList[0]?.clientName || null;

  const selectedTripsTotalFreight = useMemo(
    () =>
      selectedTripsList.reduce((acc, t) => Math.round((acc + (t.baseFreight || 0)) * 100) / 100, 0),
    [selectedTripsList]
  );

  const toggleSelectTrip = (trip: TripEntry) => {
    if (selectedTripIds.includes(trip.id)) {
      setSelectedTripIds((prev) => prev.filter((id) => id !== trip.id));
      return;
    }
    if (lockedSelectionClient && lockedSelectionClient !== trip.clientName) {
      showToast(
        'error',
        `Same-client rule: Clear selection first to select trips for ${trip.clientName}.`
      );
      return;
    }
    setSelectedTripIds((prev) => [...prev, trip.id]);
  };

  const selectAllUnbilledForLockedClient = () => {
    if (!lockedSelectionClient) return;
    const unbilledIds = trips
      .filter((t) => t.clientName === lockedSelectionClient && !t.billNo)
      .map((t) => t.id);
    if (unbilledIds.length > 0) {
      setSelectedTripIds(Array.from(new Set([...selectedTripIds, ...unbilledIds])));
    }
  };

  // ==========================================================================
  // TAB 4: CONSOLIDATED INVOICE GROUPING & TOTALS
  // ==========================================================================
  const distinctBills = useMemo(() => {
    const billMap = new Map<
      string,
      { billNo: string; invoiceDate: string; clientName: string; trips: TripEntry[]; totalFreight: number }
    >();
    trips.forEach((t) => {
      if (!t.billNo) return;
      const existing = billMap.get(t.billNo);
      if (existing) {
        existing.trips.push(t);
        existing.totalFreight =
          Math.round((existing.totalFreight + (t.baseFreight || 0)) * 100) / 100;
      } else {
        billMap.set(t.billNo, {
          billNo: t.billNo,
          invoiceDate: t.invoiceDate || t.tripDate,
          clientName: t.clientName,
          trips: [t],
          totalFreight: t.baseFreight || 0
        });
      }
    });
    return Array.from(billMap.values());
  }, [trips]);

  const activeConsolidatedInvoice = useMemo(() => {
    if (distinctBills.length === 0) return null;
    const found = distinctBills.find((b) => b.billNo === activeInvoiceBillNo);
    return found || distinctBills[0];
  }, [distinctBills, activeInvoiceBillNo]);

  const invoiceTotalsBreakdown = useMemo(() => {
    if (!activeConsolidatedInvoice) return null;
    const buyer =
      clients.find((c) => c.name === activeConsolidatedInvoice.clientName) || activeClientObj;
    const stateCode = (
      buyer?.stateCode ||
      activeConsolidatedInvoice.trips[0]?.clientStateCode ||
      '08'
    ).padStart(2, '0');
    const isIntraState = stateCode === '08';

    let subTotalFreight = 0;
    let refCgst = 0;
    let refSgst = 0;
    let refIgst = 0;

    activeConsolidatedInvoice.trips.forEach((t) => {
      const calc = calculateFreightAndRefGst(t.weightMt, t.ratePerMt, t.gstRate, stateCode);
      subTotalFreight = Math.round((subTotalFreight + calc.baseFreight) * 100) / 100;
      refCgst = Math.round((refCgst + calc.refCgst) * 100) / 100;
      refSgst = Math.round((refSgst + calc.refSgst) * 100) / 100;
      refIgst = Math.round((refIgst + calc.refIgst) * 100) / 100;
    });

    const refTotalGst = Math.round((refCgst + refSgst + refIgst) * 100) / 100;
    const effectiveGstRate =
      subTotalFreight > 0
        ? Math.round((refTotalGst / subTotalFreight) * 10000) / 100
        : activeConsolidatedInvoice.trips[0]?.gstRate ?? 5;
    const halfGstRate = Math.round((effectiveGstRate / 2) * 100) / 100;

    const mergedEnclosures: Enclosures = {
      bilty: activeConsolidatedInvoice.trips.some((t) => t.enclosures.bilty),
      invoice: activeConsolidatedInvoice.trips.some((t) => t.enclosures.invoice),
      materialReceived: activeConsolidatedInvoice.trips.some((t) => t.enclosures.materialReceived),
      fastag: activeConsolidatedInvoice.trips.some((t) => t.enclosures.fastag),
      rcCopy: activeConsolidatedInvoice.trips.some((t) => t.enclosures.rcCopy)
    };

    return {
      buyer,
      stateCode,
      isIntraState,
      effectiveGstRate,
      halfGstRate,
      subTotalFreight,
      refCgst,
      refSgst,
      refIgst,
      refTotalGst,
      // Payable Grand Total EXCLUDES GST
      grandTotalPayable: subTotalFreight,
      mergedEnclosures,
      pdfLink: activeConsolidatedInvoice.trips.find((t) => t.pdfLink)?.pdfLink
    };
  }, [activeConsolidatedInvoice, clients, activeClientObj]);

  // ==========================================================================
  // API SYNC & ACTIONS
  // ==========================================================================
  const postToAppsScript = async (payload: Record<string, any>) => {
    if (!settings.apiUrl.trim()) {
      throw new Error('Web App URL is not configured in Settings.');
    }
    const res = await fetch(settings.apiUrl.trim(), {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({
        ...payload,
        key: settings.apiPin.trim(),
        apiKey: settings.apiPin.trim()
      })
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status} (${res.statusText || 'Request failed'})`);
    }
    const text = await res.text();
    let data: any;
    try {
      data = JSON.parse(text);
    } catch {
      throw new Error('Invalid response from Apps Script. Check Web App deployment permissions.');
    }
    if (data.status === 'error') {
      throw new Error(data.message || 'Apps Script returned an error.');
    }
    return data;
  };

  const syncFromGoogleSheet = async (silent = false) => {
    if (!settings.apiUrl.trim()) {
      if (!silent) {
        showToast('info', 'Set your Apps Script Web App URL in Settings first.');
        setActiveTab('settings');
      }
      return;
    }
    setIsSyncing(true);
    try {
      const url = new URL(settings.apiUrl.trim());
      url.searchParams.set('action', 'getAllData');
      if (settings.apiPin.trim()) {
        url.searchParams.set('key', settings.apiPin.trim());
        url.searchParams.set('apiKey', settings.apiPin.trim());
      }

      const res = await fetch(url.toString(), { method: 'GET' });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status} (${res.statusText || 'Fetch failed'})`);
      }
      const data = await res.json();

      if (data.status === 'error' || data.success === false) {
        throw new Error(data.message || data.error || 'API error');
      }

      if (Array.isArray(data.clients)) {
        const dedupedClients: Client[] = [];
        const seenClientNames = new Set<string>();
        data.clients.forEach((c: Client) => {
          const norm = String(c.name || '').trim().toLowerCase();
          if (norm && !seenClientNames.has(norm)) {
            seenClientNames.add(norm);
            dedupedClients.push(c);
          }
        });
        setClients(dedupedClients);
        if (dedupedClients.length > 0 && !selectedClientName) {
          setSelectedClientName(dedupedClients[0].name);
        }
      }
      const rawTrips = data.trips || data.invoices;
      if (Array.isArray(rawTrips)) {
        const seenTripKeys = new Set<string>();
        const normalizedTrips: TripEntry[] = [];

        rawTrips.forEach((item: any, idx: number) => {
          const weightMt = Number(item.weightMt ?? item.weight ?? 0);
          const ratePerMt = Number(item.ratePerMt ?? item.rate ?? 0);
          const baseFreight =
            Number(item.baseFreight) || Math.round((weightMt * ratePerMt + Number.EPSILON) * 100) / 100;
          const clientName = String(item.clientName || '').trim();
          const tripDateVal = String(item.tripDate || item.date || '').trim();
          const biltyVal = String(item.biltyNo || '').trim();
          const vehicleVal = String(item.vehicleNo || '').trim();

          // Skip blank rows or duplicate rows in the sheet
          if (!clientName && !biltyVal && weightMt === 0) return;
          const dedupeKey = `${clientName.toLowerCase()}|${tripDateVal}|${biltyVal.toLowerCase()}|${vehicleVal.toLowerCase()}|${weightMt}`;
          if (seenTripKeys.has(dedupeKey)) return;
          seenTripKeys.add(dedupeKey);

          const encArr = Array.isArray(item.enclosures) ? item.enclosures : null;
          const encObj: Enclosures = encArr
            ? {
                bilty: encArr.includes('Bilty'),
                invoice: encArr.includes('Invoice'),
                materialReceived: encArr.includes('Material Received Copy'),
                fastag: encArr.includes('FASTag Statement'),
                rcCopy: encArr.includes('RC Copy')
              }
            : {
                bilty: Boolean(item.enclosures?.bilty),
                invoice: Boolean(item.enclosures?.invoice),
                materialReceived: Boolean(item.enclosures?.materialReceived),
                fastag: Boolean(item.enclosures?.fastag),
                rcCopy: Boolean(item.enclosures?.rcCopy)
              };
          const matchedClient = (data.clients || clients).find(
            (c: Client) => c.name === clientName
          );
          normalizedTrips.push({
            id: item.id || `row-${item.rowIndex || idx + 2}`,
            sheetRow: Number(item.sheetRow ?? item.rowIndex) || undefined,
            billNo: String(item.billNo || '').trim(),
            invoiceDate: String(item.invoiceDate || item.date || item.tripDate || '').trim(),
            tripDate: tripDateVal,
            clientName,
            biltyNo: biltyVal,
            partyInvoiceNo: String(item.partyInvoiceNo || '').trim(),
            vehicleNo: vehicleVal,
            from: String(item.from || '').trim(),
            to: String(item.to || '').trim(),
            material: String(item.material || '').trim(),
            weightMt,
            ratePerMt,
            gstRate: Number(item.gstRate ?? 5),
            paymentStatus: item.paymentStatus === 'Paid' ? 'Paid' : 'Unpaid',
            enclosures: encObj,
            baseFreight,
            clientStateCode: String(
              item.clientStateCode || matchedClient?.stateCode || '08'
            ).padStart(2, '0'),
            pdfLink: String(item.pdfLink || '').trim() || undefined
          });
        });
        setTrips(normalizedTrips);
        const firstBill = normalizedTrips.find((t: TripEntry) => t.billNo);
        if (firstBill) setActiveInvoiceBillNo(firstBill.billNo);
      }
      showToast('success', 'Synced to Google Sheet: latest clients & trips loaded!');
    } catch (err: any) {
      showToast('error', `Google Sheet sync error: ${err.message || 'Check Web App URL & PIN'}`);
    } finally {
      setIsSyncing(false);
    }
  };

  const resetLocalCacheAndSync = async () => {
    localStorage.removeItem('svl_clients_v3');
    localStorage.removeItem('svl_trips_v3');
    localStorage.removeItem('svl_clients_v4');
    localStorage.removeItem('svl_trips_v4');
    setClients([]);
    setTrips([]);
    setSelectedTripIds([]);
    setActiveInvoiceBillNo('');
    if (settings.apiUrl.trim()) {
      await syncFromGoogleSheet(false);
    } else {
      showToast('info', 'Local cache cleared. Paste your Web App URL above and click Pull from Google Sheet.');
    }
  };

  // Push all locally stored clients, trips, and consolidated bills to Google Sheet
  const pushLocalDataToSheet = async () => {
    if (!settings.apiUrl.trim()) {
      showToast('error', 'Set your Apps Script Web App URL in Settings first.');
      setActiveTab('settings');
      return;
    }

    setIsPushingLocal(true);
    let syncedClientsCount = 0;
    let syncedTripsCount = 0;

    try {
      // 1. Fetch remote state to avoid duplicating existing clients/trips
      const url = new URL(settings.apiUrl.trim());
      url.searchParams.set('action', 'getAllData');
      if (settings.apiPin.trim()) {
        url.searchParams.set('key', settings.apiPin.trim());
        url.searchParams.set('apiKey', settings.apiPin.trim());
      }
      const getRes = await fetch(url.toString(), { method: 'GET' });
      if (!getRes.ok) throw new Error(`HTTP ${getRes.status} while checking Google Sheet`);
      const remoteData = await getRes.json();
      if (remoteData.status === 'error' || remoteData.success === false) {
        throw new Error(remoteData.message || remoteData.error);
      }

      const remoteClientNames = new Set(
        (remoteData.clients || []).map((c: Client) => c.name.trim().toLowerCase())
      );
      const remoteTrips: any[] = remoteData.trips || remoteData.invoices || [];

      // 2. Push any local-only clients
      for (const client of clients) {
        if (!remoteClientNames.has(client.name.trim().toLowerCase())) {
          await postToAppsScript({
            action: 'addClient',
            client
          });
          syncedClientsCount++;
        }
      }

      // 3. Push any local-only trips (not yet assigned a sheetRow or missing on remote)
      const updatedTrips = [...trips];
      for (let i = 0; i < updatedTrips.length; i++) {
        const localTrip = updatedTrips[i];
        const existsRemotely =
          Boolean(localTrip.sheetRow) ||
          remoteTrips.some(
            (rt) =>
              String(rt.clientName || '').trim().toLowerCase() ===
                localTrip.clientName.trim().toLowerCase() &&
              String(rt.biltyNo || '').trim() === localTrip.biltyNo.trim() &&
              String(rt.tripDate || rt.date || '').trim() === localTrip.tripDate.trim()
          );

        if (!existsRemotely) {
          const activeEnclosures = ENCLOSURE_OPTIONS.filter(
            (opt) => localTrip.enclosures[opt.key]
          ).map((opt) => opt.label);
          const addRes = await postToAppsScript({
            action: 'addTrip',
            trip: {
              ...localTrip,
              date: localTrip.tripDate,
              weight: localTrip.weightMt,
              rate: localTrip.ratePerMt,
              enclosures: activeEnclosures
            }
          });
          const assignedRow = addRes.sheetRow || addRes.trip?.rowIndex;
          if (assignedRow) {
            updatedTrips[i] = { ...localTrip, sheetRow: assignedRow };
          }
          syncedTripsCount++;
        }
      }

      // 4. For any locally billed trips whose Bill # isn't linked on remote yet, trigger consolidated upsert
      const localBillsMap = new Map<string, TripEntry[]>();
      updatedTrips.forEach((t) => {
        if (!t.billNo) return;
        const arr = localBillsMap.get(t.billNo) || [];
        arr.push(t);
        localBillsMap.set(t.billNo, arr);
      });

      for (const [billNo, billTrips] of localBillsMap.entries()) {
        const remoteHasBill = remoteTrips.some((rt) => rt.billNo === billNo);
        if (!remoteHasBill && billTrips.length > 0) {
          const invRes = await postToAppsScript({
            action: 'generateConsolidatedInvoice',
            billNo,
            invoiceDate: billTrips[0].invoiceDate || billTrips[0].tripDate,
            clientName: billTrips[0].clientName,
            upsertMissingTrips: true,
            trips: billTrips.map((bt) => ({
              ...bt,
              rowIndex: bt.sheetRow,
              date: bt.tripDate,
              weight: bt.weightMt,
              rate: bt.ratePerMt,
              enclosures: ENCLOSURE_OPTIONS.filter((opt) => bt.enclosures[opt.key]).map(
                (opt) => opt.label
              )
            }))
          });
          if (invRes.pdfUrl) {
            for (let i = 0; i < updatedTrips.length; i++) {
              if (updatedTrips[i].billNo === billNo) {
                updatedTrips[i] = { ...updatedTrips[i], pdfLink: invRes.pdfUrl };
              }
            }
          }
        }
      }

      setTrips(updatedTrips);
      showToast(
        'success',
        `Synced to Google Sheet! (${syncedClientsCount} client(s), ${syncedTripsCount} trip(s) pushed)`
      );
    } catch (err: any) {
      showToast('error', `Push to Google Sheet failed: ${err.message}`);
    } finally {
      setIsPushingLocal(false);
    }
  };

  // Requirement 1: Log Trip adds ONLY to Summary/Ledger (NO Bill # yet)
  const handleLogTripOnly = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedClientName) {
      showToast('error', 'Please select a Client Name.');
      return;
    }
    const w = parseFloat(weightMt);
    const r = parseFloat(ratePerMt);
    if (isNaN(w) || w <= 0 || isNaN(r) || r <= 0) {
      showToast('error', 'Enter valid Weight (MT) and Rate (₹/MT).');
      return;
    }

    const clientStateCode = activeClientObj?.stateCode || '08';
    const baseFreight = Math.round((w * r + Number.EPSILON) * 100) / 100;

    const newTrip: TripEntry = {
      id: 't_' + Date.now(),
      billNo: '', // Intentionally unbilled until selected in Summary
      tripDate,
      clientName: selectedClientName,
      biltyNo: biltyNo.trim(),
      partyInvoiceNo: partyInvoiceNo.trim(),
      vehicleNo: vehicleNo.trim().toUpperCase(),
      from: fromLoc.trim(),
      to: toLoc.trim(),
      material: material.trim(),
      weightMt: w,
      ratePerMt: r,
      gstRate,
      paymentStatus,
      enclosures: { ...enclosures },
      baseFreight,
      clientStateCode
    };

    setIsLoggingTrip(true);

    if (settings.apiUrl.trim()) {
      try {
        const activeEnclosures = ENCLOSURE_OPTIONS.filter((opt) => enclosures[opt.key]).map(
          (opt) => opt.label
        );
        const data = await postToAppsScript({
          action: 'addTrip',
          trip: {
            ...newTrip,
            date: newTrip.tripDate,
            weight: newTrip.weightMt,
            rate: newTrip.ratePerMt,
            enclosures: activeEnclosures
          }
        });
        const assignedRow = data.sheetRow || data.trip?.rowIndex;
        if (assignedRow) newTrip.sheetRow = assignedRow;
        showToast('success', 'Synced to Google Sheet: Trip logged to Invoices_DB & Summary.');
      } catch (err: any) {
        showToast('error', `Saved locally, but Google Sheet sync failed: ${err.message}`);
      }
    } else {
      showToast('info', 'Saved locally only — Set Web App URL in Settings to sync to Sheet.');
    }

    setTrips((prev) => [newTrip, ...prev]);
    setBiltyNo('');
    setPartyInvoiceNo('');
    setToLoc('');
    setMaterial('');
    setIsLoggingTrip(false);
    setActiveTab('summary');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Requirement 4: Generate ONE Consolidated Invoice for Selected Trips in Summary
  const handleGenerateConsolidatedInvoice = async () => {
    if (selectedTripsList.length === 0 || !lockedSelectionClient) return;

    const newBillNo = getNextBillNumber(trips);
    const invDate = new Date().toISOString().split('T')[0];

    setIsGeneratingInvoice(true);
    let drivePdfUrl = '';
    let updatedSheetRows: Record<string, number> = {};

    if (settings.apiUrl.trim()) {
      try {
        // Ensure any local-only selected trips are inserted into Invoices_DB first if sheetRow is missing
        const preparedTrips: any[] = [];
        for (const t of selectedTripsList) {
          const activeEnclosures = ENCLOSURE_OPTIONS.filter((opt) => t.enclosures[opt.key]).map(
            (opt) => opt.label
          );
          if (!t.sheetRow) {
            const addRes = await postToAppsScript({
              action: 'addTrip',
              trip: {
                ...t,
                date: t.tripDate,
                weight: t.weightMt,
                rate: t.ratePerMt,
                enclosures: activeEnclosures
              }
            });
            const assignedRow = addRes.sheetRow || addRes.trip?.rowIndex;
            if (assignedRow) updatedSheetRows[t.id] = assignedRow;
            preparedTrips.push({
              ...t,
              sheetRow: assignedRow,
              rowIndex: assignedRow,
              date: t.tripDate,
              weight: t.weightMt,
              rate: t.ratePerMt,
              enclosures: activeEnclosures
            });
          } else {
            preparedTrips.push({
              ...t,
              rowIndex: t.sheetRow,
              date: t.tripDate,
              weight: t.weightMt,
              rate: t.ratePerMt,
              enclosures: activeEnclosures
            });
          }
        }

        const data = await postToAppsScript({
          action: 'generateConsolidatedInvoice',
          billNo: newBillNo,
          invoiceDate: invDate,
          clientName: lockedSelectionClient,
          upsertMissingTrips: true,
          trips: preparedTrips
        });
        if (data.pdfUrl) drivePdfUrl = data.pdfUrl;
        showToast(
          'success',
          `Synced to Google Sheet: Invoice ${newBillNo} generated for ${preparedTrips.length} trip(s)!`
        );
      } catch (err: any) {
        showToast(
          'error',
          `Invoice ${newBillNo} generated locally, but Google Sheet sync failed: ${err.message}`
        );
      }
    } else {
      showToast(
        'info',
        `Invoice ${newBillNo} generated locally only — Set Web App URL in Settings to sync.`
      );
    }

    setTrips((prev) =>
      prev.map((t) =>
        selectedTripIds.includes(t.id)
          ? {
              ...t,
              sheetRow: updatedSheetRows[t.id] || t.sheetRow,
              billNo: newBillNo,
              invoiceDate: invDate,
              pdfLink: drivePdfUrl || t.pdfLink
            }
          : t
      )
    );

    setActiveInvoiceBillNo(newBillNo);
    setSelectedTripIds([]);
    setIsGeneratingInvoice(false);
    setActiveTab('invoice');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleAddClient = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newClientName.trim()) {
      showToast('error', 'Client Name is required.');
      return;
    }

    const createdClient: Client = {
      id: 'c_' + Date.now(),
      name: newClientName.trim(),
      gstin: newClientGstin.trim().toUpperCase(),
      address: newClientAddress.trim(),
      state: newClientState.trim() || 'Rajasthan',
      stateCode: (newClientStateCode || '08').padStart(2, '0'),
      email: newClientEmail.trim()
    };

    setIsSavingClient(true);

    if (settings.apiUrl.trim()) {
      try {
        await postToAppsScript({
          action: 'addClient',
          client: createdClient
        });
        showToast('success', `Synced to Google Sheet: Client "${createdClient.name}" saved!`);
      } catch (err: any) {
        showToast('error', `Saved locally, but Google Sheet sync failed: ${err.message}`);
      }
    } else {
      showToast('info', `Client "${createdClient.name}" saved locally only (Set Web App URL in Settings).`);
    }

    setClients((prev) => [...prev, createdClient]);
    setSelectedClientName(createdClient.name);
    setNewClientName('');
    setNewClientGstin('');
    setNewClientAddress('');
    setNewClientState('Rajasthan');
    setNewClientStateCode('08');
    setNewClientEmail('');
    setIsSavingClient(false);
    setShowQuickClientModal(false);
  };

  const togglePaymentStatus = async (trip: TripEntry) => {
    const nextStatus: 'Paid' | 'Unpaid' = trip.paymentStatus === 'Paid' ? 'Unpaid' : 'Paid';

    setTrips((prev) =>
      prev.map((item) => (item.id === trip.id ? { ...item, paymentStatus: nextStatus } : item))
    );

    if (settings.apiUrl.trim()) {
      try {
        await postToAppsScript({
          action: 'updatePaymentStatus',
          rowIndex: trip.sheetRow,
          sheetRow: trip.sheetRow,
          billNo: trip.billNo,
          biltyNo: trip.biltyNo,
          paymentStatus: nextStatus
        });
        showToast('success', `Synced to Google Sheet: Marked ${trip.biltyNo || trip.id} as ${nextStatus}.`);
      } catch (err: any) {
        showToast('error', `Updated locally, but Google Sheet sync failed: ${err.message}`);
      }
    } else {
      showToast('info', `Marked as ${nextStatus} locally only.`);
    }
  };

  const shareConsolidatedInvoiceWhatsApp = () => {
    if (!activeConsolidatedInvoice || !invoiceTotalsBreakdown) return;
    const text =
      `*${SELLER_INFO.tradeName}*\n` +
      `Consolidated Tax Invoice (GTA - RCM): *${activeConsolidatedInvoice.billNo}*\n` +
      `Date: ${activeConsolidatedInvoice.invoiceDate}\n` +
      `Client: ${activeConsolidatedInvoice.clientName}\n` +
      `Trips Included: ${activeConsolidatedInvoice.trips.length}\n` +
      `Grand Total Payable (Excl. GST - RCM): *₹${formatINR(invoiceTotalsBreakdown.grandTotalPayable)}*\n` +
      `Ref. GST (Payable by Recipient under RCM): ₹${formatINR(invoiceTotalsBreakdown.refTotalGst)}` +
      (invoiceTotalsBreakdown.pdfLink ? `\nPDF Link: ${invoiceTotalsBreakdown.pdfLink}` : '');

    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank');
  };

  // ==========================================================================
  // RENDER
  // ==========================================================================
  return (
    <div className="min-h-screen bg-slate-100 text-slate-900 pb-28 md:pb-12">
      {/* Custom Styles for Mobile Scrollbar Hide & Clean A4 Print */}
      <style>{`
        .no-scrollbar::-webkit-scrollbar {
          display: none;
        }
        .no-scrollbar {
          -ms-overflow-style: none;
          scrollbar-width: none;
        }
        @media print {
          @page {
            size: A4 portrait;
            margin: 10mm;
          }
          body {
            background: white !important;
          }
          body * {
            visibility: hidden;
          }
          #a4-invoice-sheet, #a4-invoice-sheet * {
            visibility: visible;
          }
          #a4-invoice-sheet {
            position: absolute;
            left: 0;
            top: 0;
            width: 100%;
            max-width: 100% !important;
            margin: 0 !important;
            padding: 0 !important;
            box-shadow: none !important;
            border: none !important;
          }
        }
      `}</style>

      {/* ======================================================================
          STICKY TOP HEADER (MOBILE SCROLLABLE TAB BAR + DESKTOP TAB BAR)
         ====================================================================== */}
      <header className="bg-slate-900 text-white sticky top-0 z-40 shadow-md print:hidden">
        <div className="max-w-6xl mx-auto px-3 sm:px-4 py-2.5 flex items-center justify-between">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="bg-amber-500 text-slate-950 p-2 rounded-lg shrink-0">
              <Truck className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h1 className="font-bold text-sm sm:text-lg tracking-wide truncate">
                Shree Vinayak Logistic
              </h1>
              <p className="text-[11px] text-slate-400 truncate">
                GSTIN: {SELLER_INFO.gstin} • GTA Freight & RCM Billing
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setActiveTab('settings')}
              className={`inline-flex items-center gap-1.5 text-[11px] px-2.5 py-1 rounded-full font-medium transition ${
                settings.apiUrl.trim()
                  ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 hover:bg-emerald-500/30'
                  : 'bg-amber-500/20 text-amber-300 border border-amber-500/30 hover:bg-amber-500/30'
              }`}
              title="Configure Google Sheet Connection"
            >
              <span
                className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                  settings.apiUrl.trim() ? 'bg-emerald-400' : 'bg-amber-400'
                }`}
              />
              <span className="hidden sm:inline">
                {settings.apiUrl.trim()
                  ? 'Sheet Connected'
                  : 'Local Only — Set Web App URL in Settings'}
              </span>
              <span className="sm:hidden">
                {settings.apiUrl.trim() ? 'Sheet Connected' : 'Local Only'}
              </span>
            </button>

            {settings.apiUrl.trim() && (
              <button
                onClick={() => syncFromGoogleSheet(false)}
                disabled={isSyncing}
                className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 transition"
                title="Sync from Google Sheet"
              >
                <RefreshCw className={`w-4 h-4 ${isSyncing ? 'animate-spin' : ''}`} />
              </button>
            )}
          </div>
        </div>

        {/* Mobile Horizontally Scrollable Top Tab Bar */}
        <div className="md:hidden bg-slate-800 border-t border-slate-700/80 px-2 py-1.5">
          <div className="flex overflow-x-auto no-scrollbar gap-1">
            {NAV_TABS.map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition ${
                    active
                      ? 'bg-amber-500 text-slate-950 shadow-sm'
                      : 'text-slate-300 hover:bg-slate-700/70'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Desktop Horizontal Tab Bar */}
        <nav className="hidden md:flex bg-slate-800 border-t border-slate-700">
          <div className="max-w-6xl mx-auto px-4 flex gap-2 w-full">
            {NAV_TABS.map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex items-center gap-2 px-4 py-3 text-sm font-medium border-b-2 transition ${
                    active
                      ? 'border-amber-400 text-amber-400 bg-slate-900/50'
                      : 'border-transparent text-slate-300 hover:text-white'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  {tab.label}
                </button>
              );
            })}
          </div>
        </nav>
      </header>

      {/* Toast Notification */}
      {toast && (
        <div className="fixed top-24 md:top-16 right-3 left-3 sm:left-auto z-50 sm:max-w-sm print:hidden">
          <div
            className={`flex items-start gap-2.5 px-4 py-3 rounded-xl shadow-lg border text-xs sm:text-sm font-medium ${
              toast.type === 'success'
                ? 'bg-emerald-900 text-white border-emerald-700'
                : toast.type === 'error'
                ? 'bg-rose-900 text-white border-rose-700'
                : 'bg-slate-900 text-white border-slate-700'
            }`}
          >
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{toast.message}</span>
          </div>
        </div>
      )}

      {/* ======================================================================
          MAIN CONTENT AREA
         ====================================================================== */}
      <main className="max-w-6xl mx-auto px-3 sm:px-4 py-4 sm:py-6">
        {/* Local-Only / Offline Sync Banner */}
        <div className="mb-4 print:hidden">
          {!settings.apiUrl.trim() ? (
            <div className="bg-amber-50 border border-amber-200 rounded-2xl px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs">
              <div className="flex items-start sm:items-center gap-2 text-amber-950">
                <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5 sm:mt-0" />
                <span>
                  <strong>Local Only Mode:</strong> Entries are saved in this browser only until you
                  connect your Google Apps Script Web App URL.
                </span>
              </div>
              <button
                type="button"
                onClick={() => setActiveTab('settings')}
                className="self-start sm:self-center shrink-0 px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold"
              >
                Set Web App URL →
              </button>
            </div>
          ) : (
            <div className="bg-emerald-50/90 border border-emerald-200 rounded-2xl px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2 text-emerald-950">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>
                  <strong>Sheet Connected:</strong> Auto-syncing clients, trips & consolidated PDFs
                  with Google Sheets.
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={pushLocalDataToSheet}
                  disabled={isPushingLocal}
                  className="px-3 py-1 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white font-semibold inline-flex items-center gap-1.5"
                >
                  <UploadCloud className={`w-3.5 h-3.5 ${isPushingLocal ? 'animate-bounce' : ''}`} />
                  {isPushingLocal ? 'Pushing...' : 'Push Local Data to Sheet'}
                </button>
              </div>
            </div>
          )}
        </div>

        {/* ====================================================================
            TAB 1: LOG TRIP (ADDS ONLY TO SUMMARY / LEDGER — NO BILL # YET)
           ==================================================================== */}
        {activeTab === 'new' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <form
              onSubmit={handleLogTripOnly}
              className="lg:col-span-7 bg-white rounded-2xl shadow-sm border border-slate-200 p-4 sm:p-6 space-y-4"
            >
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div>
                  <h2 className="text-base sm:text-lg font-bold text-slate-900">
                    Log New Trip Entry
                  </h2>
                  <p className="text-xs text-slate-500">
                    Adds trip to Summary & Ledger (select trips in Summary to generate invoice)
                  </p>
                </div>
                <span className="text-[11px] font-semibold bg-slate-100 text-slate-700 px-2.5 py-1 rounded-md border border-slate-200">
                  Unbilled Trip Log
                </span>
              </div>

              {/* Trip Date & Client */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Trip Date *
                  </label>
                  <input
                    type="date"
                    required
                    value={tripDate}
                    onChange={(e) => setTripDate(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm focus:ring-2 focus:ring-amber-500 outline-none"
                  />
                </div>

                <div className="sm:col-span-2">
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-xs font-semibold text-slate-700">
                      Client Name *
                    </label>
                    <button
                      type="button"
                      onClick={() => setShowQuickClientModal(true)}
                      className="text-xs font-semibold text-amber-700 hover:text-amber-800 inline-flex items-center gap-1"
                    >
                      <Plus className="w-3.5 h-3.5" /> Quick Add Client
                    </button>
                  </div>
                  <select
                    value={selectedClientName}
                    onChange={(e) => setSelectedClientName(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm bg-white focus:ring-2 focus:ring-amber-500 outline-none"
                  >
                    {clients.map((c) => (
                      <option key={c.id} value={c.name}>
                        {c.name} ({c.state} - {c.stateCode})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Bilty, Party Invoice, Vehicle */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Bilty / LR No. *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. BLT-1045"
                    value={biltyNo}
                    onChange={(e) => setBiltyNo(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:ring-2 focus:ring-amber-500 outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Party Invoice No.
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. PINV-901"
                    value={partyInvoiceNo}
                    onChange={(e) => setPartyInvoiceNo(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:ring-2 focus:ring-amber-500 outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Vehicle No. *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="RJ-01-GA-1234"
                    value={vehicleNo}
                    onChange={(e) => setVehicleNo(e.target.value.toUpperCase())}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm uppercase font-mono focus:ring-2 focus:ring-amber-500 outline-none"
                  />
                </div>
              </div>

              {/* From, To, Material */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">From *</label>
                  <input
                    type="text"
                    required
                    placeholder="Origin"
                    value={fromLoc}
                    onChange={(e) => setFromLoc(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:ring-2 focus:ring-amber-500 outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">To *</label>
                  <input
                    type="text"
                    required
                    placeholder="Destination"
                    value={toLoc}
                    onChange={(e) => setToLoc(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:ring-2 focus:ring-amber-500 outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Material *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Cement / Steel"
                    value={material}
                    onChange={(e) => setMaterial(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:ring-2 focus:ring-amber-500 outline-none"
                  />
                </div>
              </div>

              {/* Weight, Rate, Reference GST %, Payment Status */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Weight (MT) *
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    required
                    value={weightMt}
                    onChange={(e) => setWeightMt(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:ring-2 focus:ring-amber-500 outline-none"
                  />
                  <span className="text-[10px] text-slate-400">1 = lump-sum trip</span>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Rate (₹/MT) *
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="1"
                    required
                    value={ratePerMt}
                    onChange={(e) => setRatePerMt(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:ring-2 focus:ring-amber-500 outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Ref. GST % (RCM)
                  </label>
                  <select
                    value={gstRate}
                    onChange={(e) => setGstRate(Number(e.target.value))}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white focus:ring-2 focus:ring-amber-500 outline-none"
                  >
                    <option value={5}>5% (GTA RCM)</option>
                    <option value={12}>12%</option>
                    <option value={18}>18%</option>
                    <option value={0}>0%</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Payment Status
                  </label>
                  <select
                    value={paymentStatus}
                    onChange={(e) => setPaymentStatus(e.target.value as 'Unpaid' | 'Paid')}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white focus:ring-2 focus:ring-amber-500 outline-none"
                  >
                    <option value="Unpaid">Unpaid</option>
                    <option value="Paid">Paid</option>
                  </select>
                </div>
              </div>

              {/* Enclosures */}
              <div className="pt-1">
                <div className="flex items-center justify-between mb-2">
                  <label className="text-xs font-semibold text-slate-700">
                    Attached Enclosures
                  </label>
                </div>
                <div className="flex flex-wrap gap-2">
                  {ENCLOSURE_OPTIONS.map((opt) => {
                    const checked = enclosures[opt.key];
                    return (
                      <button
                        key={opt.key}
                        type="button"
                        onClick={() =>
                          setEnclosures((prev) => ({ ...prev, [opt.key]: !prev[opt.key] }))
                        }
                        className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition ${
                          checked
                            ? 'bg-slate-900 text-white border-slate-900'
                            : 'bg-slate-50 text-black-600 border-slate-200 hover:bg-slate-100'
                        }`}
                      >
                        {checked ? (
                          <CheckSquare className="w-3.5 h-3.5 text-amber-400" />
                        ) : (
                          <Square className="w-3.5 h-3.5 text-slate-400" />
                        )}
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <button
                type="submit"
                disabled={isLoggingTrip}
                className="w-full bg-amber-500 hover:bg-amber-600 active:bg-amber-700 text-slate-950 font-bold py-3.5 px-5 rounded-xl shadow-sm transition flex items-center justify-center gap-2 text-sm"
              >
                <PlusCircle className="w-5 h-5" />
                {isLoggingTrip ? 'Adding Trip to Summary...' : 'Add Trip to Summary & Ledger'}
              </button>
            </form>

            {/* Live Base Freight & RCM GST Reference Preview Card */}
            <div className="lg:col-span-5">
              <div className="bg-slate-900 text-white rounded-2xl p-5 sm:p-6 shadow-md space-y-4">
                <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                  <span className="text-xs uppercase tracking-wider text-slate-400 font-semibold">
                    Live Trip Freight Preview
                  </span>
                  <span
                    className={`text-[11px] px-2.5 py-0.5 rounded-full font-semibold ${
                      liveTripCalc.isIntraState
                        ? 'bg-emerald-500/20 text-emerald-300'
                        : 'bg-sky-500/20 text-sky-300'
                    }`}
                  >
                    {liveTripCalc.isIntraState
                      ? 'Intra-State (08)'
                      : `Inter-State (${activeClientObj?.stateCode || 'Out'})`}
                  </span>
                </div>

                {/* Primary Payable Base Freight (Excludes GST) */}
                <div className="bg-slate-800/90 rounded-xl p-4 border border-amber-500/30">
                  <p className="text-[11px] uppercase tracking-wider text-amber-400 font-semibold">
                    Base Freight Payable (Added to Summary)
                  </p>
                  <p className="text-3xl font-bold font-mono text-white mt-1">
                    ₹ {formatINR(liveTripCalc.baseFreight)}
                  </p>
                  <p className="text-xs text-slate-400 mt-1">
                    {weightMt || 0} MT × ₹{ratePerMt || 0}/MT (GST excluded from receivable)
                  </p>
                </div>

                {/* Reference GST Box (Not added to total) */}
                <div className="bg-slate-800/50 rounded-xl p-3.5 border border-slate-700/70 space-y-2 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-slate-300">
                      Reference GST ({gstRate}% RCM)
                    </span>
                    <span className="text-[10px] px-2 py-0.5 rounded bg-slate-700 text-slate-300">
                      Not Added to Total
                    </span>
                  </div>

                  {liveTripCalc.isIntraState ? (
                    <div className="flex justify-between text-slate-400 font-mono">
                      <span>
                        CGST {(gstRate / 2).toFixed(1)}%: ₹{formatINR(liveTripCalc.refCgst)}
                      </span>
                      <span>
                        SGST {(gstRate / 2).toFixed(1)}%: ₹{formatINR(liveTripCalc.refSgst)}
                      </span>
                    </div>
                  ) : (
                    <div className="flex justify-between text-slate-400 font-mono">
                      <span>IGST {gstRate}%:</span>
                      <span>₹{formatINR(liveTripCalc.refIgst)}</span>
                    </div>
                  )}
                  <p className="text-[11px] text-slate-400 leading-relaxed pt-1 border-t border-slate-700/60">
                    Shown on the generated invoice for recipient RCM compliance; excluded from the
                    payable Grand Total.
                  </p>
                </div>

                <div className="text-xs text-slate-400">
                  <strong className="text-slate-300">Enclosures:</strong>{' '}
                  {getEnclosureSummary(enclosures)}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ====================================================================
            TAB 2: CLIENTS DIRECTORY & ADD CLIENT
           ==================================================================== */}
        {activeTab === 'clients' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <form
              onSubmit={handleAddClient}
              className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 shadow-sm p-4 sm:p-6 space-y-4 h-fit"
            >
              <div className="border-b border-slate-100 pb-3">
                <h2 className="text-base font-bold text-slate-900">Add New Client</h2>
                <p className="text-xs text-slate-500">
                  Entering the 15-char GSTIN auto-detects State & State Code
                </p>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Client / Company Name *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Rajasthan Marble Traders"
                  value={newClientName}
                  onChange={(e) => setNewClientName(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:ring-2 focus:ring-amber-500 outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  15-Character GSTIN
                </label>
                <input
                  type="text"
                  maxLength={15}
                  placeholder="08XXXXX0000X1Z5"
                  value={newClientGstin}
                  onChange={(e) => handleGstinChange(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm font-mono uppercase focus:ring-2 focus:ring-amber-500 outline-none"
                />
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div className="col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">State *</label>
                  <input
                    type="text"
                    required
                    value={newClientState}
                    onChange={(e) => setNewClientState(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:ring-2 focus:ring-amber-500 outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    State Code *
                  </label>
                  <input
                    type="text"
                    maxLength={2}
                    required
                    value={newClientStateCode}
                    onChange={(e) => setNewClientStateCode(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-mono focus:ring-2 focus:ring-amber-500 outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Billing Address
                </label>
                <textarea
                  rows={2}
                  placeholder="Street, Industrial Area, City, PIN"
                  value={newClientAddress}
                  onChange={(e) => setNewClientAddress(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:ring-2 focus:ring-amber-500 outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Contact Email
                </label>
                <input
                  type="email"
                  placeholder="accounts@client.com"
                  value={newClientEmail}
                  onChange={(e) => setNewClientEmail(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:ring-2 focus:ring-amber-500 outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={isSavingClient}
                className="w-full bg-slate-900 hover:bg-slate-800 text-white font-semibold py-2.5 px-4 rounded-xl text-sm transition flex items-center justify-center gap-2"
              >
                <PlusCircle className="w-4 h-4 text-amber-400" />
                {isSavingClient ? 'Saving Client...' : 'Save Client'}
              </button>
            </form>

            <div className="lg:col-span-7 space-y-3">
              <h3 className="font-bold text-base text-slate-900">
                Client Directory ({clients.length})
              </h3>
              {clients.map((c) => (
                <div
                  key={c.id}
                  className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <Building2 className="w-4 h-4 text-amber-600 shrink-0" />
                      <h4 className="font-bold text-sm text-slate-900">{c.name}</h4>
                    </div>
                    <p className="text-xs font-mono text-black-600">
                      GSTIN: {c.gstin || 'N/A'} • {c.state} ({c.stateCode})
                    </p>
                    {c.address && (
                      <p className="text-xs text-slate-500 flex items-start gap-1">
                        <MapPin className="w-3.5 h-3.5 shrink-0 mt-0.5 text-slate-400" />
                        <span>{c.address}</span>
                      </p>
                    )}
                  </div>
                  <button
                    onClick={() => {
                      setSelectedClientName(c.name);
                      setActiveTab('new');
                    }}
                    className="self-start sm:self-center shrink-0 px-3 py-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 text-xs font-semibold"
                  >
                    Log Trip →
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ====================================================================
            TAB 3: SUMMARY & LEDGER (GST-FREE TOTALS + MULTI-SELECT BILLING)
           ==================================================================== */}
        {activeTab === 'summary' && (
          <div className="space-y-5">
            {/* Summary Metric Cards — STRICTLY BASE FREIGHT (NO GST) */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
                <p className="text-xs font-semibold text-slate-500">Total Trips Logged</p>
                <p className="text-lg sm:text-2xl font-bold text-slate-900 mt-1">
                  {summaryStats.totalTrips} Trips
                </p>
                <p className="text-xs text-slate-500 mt-0.5">
                  {summaryStats.totalWeight.toFixed(2)} MT Total
                </p>
              </div>

              <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
                <p className="text-xs font-semibold text-slate-500">Total Freight (Excl. GST)</p>
                <p className="text-lg sm:text-2xl font-bold text-slate-900 mt-1 font-mono">
                  ₹{formatINR(summaryStats.totalBaseFreight)}
                </p>
                <p className="text-[11px] text-slate-500 mt-0.5">Base Freight Only</p>
              </div>

              <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
                <p className="text-xs font-semibold text-slate-500">Received / Paid</p>
                <p className="text-lg sm:text-2xl font-bold text-emerald-700 mt-1 font-mono">
                  ₹{formatINR(summaryStats.paidFreight)}
                </p>
                <p className="text-[11px] text-slate-500 mt-0.5">Without GST</p>
              </div>

              <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
                <p className="text-xs font-semibold text-slate-500">Pending / Unpaid</p>
                <p className="text-lg sm:text-2xl font-bold text-amber-700 mt-1 font-mono">
                  ₹{formatINR(summaryStats.unpaidFreight)}
                </p>
                <p className="text-[11px] text-slate-500 mt-0.5">Without GST</p>
              </div>
            </div>

            {/* Client-Wise Balance Breakdown (GST-Free Base Freight) */}
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
              <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
                <h3 className="font-bold text-sm text-slate-900">
                  Client-Wise Freight Summary (Excl. GST)
                </h3>
                <span className="text-[11px] text-slate-500">Base Freight Totals</span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs sm:text-sm">
                  <thead className="bg-slate-50 text-black-600 font-semibold border-b border-slate-200">
                    <tr>
                      <th className="px-4 py-2.5">Client Name</th>
                      <th className="px-3 py-2.5 text-right">Trips</th>
                      <th className="px-3 py-2.5 text-right">Weight (MT)</th>
                      <th className="px-3 py-2.5 text-right">Total Freight (₹)</th>
                      <th className="px-3 py-2.5 text-right">Paid (₹)</th>
                      <th className="px-4 py-2.5 text-right">Pending (₹)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {clientWiseSummary.map((row) => (
                      <tr key={row.clientName} className="hover:bg-slate-50">
                        <td className="px-4 py-2.5 font-medium text-slate-900 whitespace-nowrap">
                          {row.clientName}
                        </td>
                        <td className="px-3 py-2.5 text-right">{row.trips}</td>
                        <td className="px-3 py-2.5 text-right font-mono">
                          {row.weight.toFixed(2)}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono">
                          {formatINR(row.totalFreight)}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono text-emerald-700">
                          {formatINR(row.paid)}
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono font-semibold text-amber-700">
                          {formatINR(row.pending)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Multi-Select Trip Ledger */}
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h3 className="font-bold text-base text-slate-900">
                    Trip Ledger ({filteredTrips.length})
                  </h3>
                  <p className="text-xs text-slate-500">
                    Tick one or more trips for the same client to generate ONE consolidated invoice
                  </p>
                </div>

                <div className="flex flex-wrap gap-2">
                  <div className="relative flex-1 min-w-[160px]">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2" />
                    <input
                      type="text"
                      placeholder="Search LR, Vehicle, Bill #..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="w-full pl-9 pr-3 py-1.5 text-xs rounded-lg border border-slate-300 outline-none focus:border-amber-500"
                    />
                  </div>
                  <select
                    value={filterClient}
                    onChange={(e) => setFilterClient(e.target.value)}
                    className="text-xs rounded-lg border border-slate-300 px-2.5 py-1.5 bg-white"
                  >
                    <option value="ALL">All Clients</option>
                    {clients.map((c) => (
                      <option key={c.id} value={c.name}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                  <select
                    value={filterBillingStatus}
                    onChange={(e) => setFilterBillingStatus(e.target.value as any)}
                    className="text-xs rounded-lg border border-slate-300 px-2.5 py-1.5 bg-white"
                  >
                    <option value="ALL">All Trips</option>
                    <option value="Unbilled">Unbilled Only</option>
                    <option value="Billed">Billed Only</option>
                  </select>
                  <select
                    value={filterPaymentStatus}
                    onChange={(e) => setFilterPaymentStatus(e.target.value as any)}
                    className="text-xs rounded-lg border border-slate-300 px-2.5 py-1.5 bg-white"
                  >
                    <option value="ALL">All Payments</option>
                    <option value="Paid">Paid</option>
                    <option value="Unpaid">Unpaid</option>
                  </select>
                </div>
              </div>

              {/* Same-Client Selection Helper Banner */}
              {lockedSelectionClient && (
                <div className="bg-amber-50 border border-amber-200 rounded-xl px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2 text-amber-950 font-medium">
                    <Layers className="w-4 h-4 text-amber-600 shrink-0" />
                    <span>
                      Selecting trips for <strong>{lockedSelectionClient}</strong> (other clients
                      locked)
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={selectAllUnbilledForLockedClient}
                      className="px-2.5 py-1 rounded-lg bg-amber-200/70 hover:bg-amber-200 text-amber-950 font-semibold"
                    >
                      Select All Unbilled
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectedTripIds([])}
                      className="px-2.5 py-1 rounded-lg bg-white border border-amber-300 text-slate-700 font-semibold"
                    >
                      Clear ({selectedTripIds.length})
                    </button>
                  </div>
                </div>
              )}

              {/* Mobile Trip Cards (md:hidden) */}
              <div className="md:hidden space-y-3 pt-1">
                {filteredTrips.map((t) => {
                  const isChecked = selectedTripIds.includes(t.id);
                  const isDisabled =
                    Boolean(lockedSelectionClient) && lockedSelectionClient !== t.clientName;

                  return (
                    <div
                      key={t.id}
                      onClick={() => !isDisabled && toggleSelectTrip(t)}
                      className={`rounded-xl border p-3.5 space-y-2.5 transition ${
                        isChecked
                          ? 'border-amber-500 bg-amber-50/60 ring-1 ring-amber-500'
                          : isDisabled
                          ? 'border-slate-200 bg-slate-100/70 opacity-60'
                          : 'border-slate-200 bg-slate-50/60'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-start gap-2.5">
                          <button
                            type="button"
                            disabled={isDisabled}
                            onClick={(e) => {
                              e.stopPropagation();
                              toggleSelectTrip(t);
                            }}
                            className="mt-0.5 text-slate-700 disabled:text-slate-400"
                          >
                            {isChecked ? (
                              <CheckSquare className="w-5 h-5 text-amber-600" />
                            ) : isDisabled ? (
                              <Lock className="w-4 h-4 text-slate-400" />
                            ) : (
                              <Square className="w-5 h-5 text-slate-400" />
                            )}
                          </button>
                          <div>
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="font-mono font-bold text-sm text-slate-900">
                                LR: {t.biltyNo || 'N/A'}
                              </span>
                              <span className="text-xs text-slate-500">{t.tripDate}</span>
                              {t.billNo ? (
                                <span className="text-[10px] font-mono font-bold bg-sky-100 text-sky-900 px-2 py-0.5 rounded">
                                  {t.billNo}
                                </span>
                              ) : (
                                <span className="text-[10px] font-semibold bg-slate-200 text-slate-700 px-2 py-0.5 rounded">
                                  Unbilled
                                </span>
                              )}
                            </div>
                            <p className="font-semibold text-xs text-slate-800 mt-0.5">
                              {t.clientName}
                            </p>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            togglePaymentStatus(t);
                          }}
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold shrink-0 ${
                            t.paymentStatus === 'Paid'
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-amber-100 text-amber-800'
                          }`}
                        >
                          {t.paymentStatus === 'Paid' ? (
                            <CheckCircle2 className="w-3.5 h-3.5" />
                          ) : (
                            <Clock className="w-3.5 h-3.5" />
                          )}
                          {t.paymentStatus}
                        </button>
                      </div>

                      <div className="text-xs text-black-600 flex flex-wrap justify-between gap-1 border-t border-slate-200/80 pt-2">
                        <span>
                          {t.from} → {t.to} ({t.vehicleNo})
                        </span>
                        <span className="font-mono font-bold text-slate-900">
                          ₹{formatINR(t.baseFreight)}{' '}
                          <span className="text-[10px] font-normal text-slate-500">(Excl. GST)</span>
                        </span>
                      </div>

                      {t.billNo && (
                        <div className="flex gap-2 pt-1" onClick={(e) => e.stopPropagation()}>
                          <button
                            type="button"
                            onClick={() => {
                              setActiveInvoiceBillNo(t.billNo);
                              setActiveTab('invoice');
                            }}
                            className="flex-1 py-1.5 px-3 bg-slate-900 text-white rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5"
                          >
                            <Printer className="w-3.5 h-3.5" /> Open Invoice {t.billNo}
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
                {filteredTrips.length === 0 && (
                  <p className="text-center text-slate-400 text-xs py-6">
                    No matching trips found.
                  </p>
                )}
              </div>

              {/* Desktop Multi-Select Table (hidden md:block) */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 text-black-600 font-semibold border-b border-slate-200">
                    <tr>
                      <th className="px-3 py-3 w-10 text-center">Select</th>
                      <th className="px-3 py-3">Date / LR #</th>
                      <th className="px-3 py-3">Client</th>
                      <th className="px-3 py-3">Route & Vehicle</th>
                      <th className="px-3 py-3">Billing Status</th>
                      <th className="px-3 py-3 text-right">Freight (Excl. GST)</th>
                      <th className="px-3 py-3">Payment</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredTrips.map((t) => {
                      const isChecked = selectedTripIds.includes(t.id);
                      const isDisabled =
                        Boolean(lockedSelectionClient) && lockedSelectionClient !== t.clientName;

                      return (
                        <tr
                          key={t.id}
                          onClick={() => !isDisabled && toggleSelectTrip(t)}
                          className={`transition cursor-pointer ${
                            isChecked
                              ? 'bg-amber-50/80'
                              : isDisabled
                              ? 'bg-slate-50/50 opacity-55 cursor-not-allowed'
                              : 'hover:bg-slate-50'
                          }`}
                        >
                          <td className="px-3 py-3 text-center">
                            <button
                              type="button"
                              disabled={isDisabled}
                              onClick={(e) => {
                                e.stopPropagation();
                                toggleSelectTrip(t);
                              }}
                              title={isDisabled ? 'Same client only' : 'Select trip for invoice'}
                              className="inline-flex items-center justify-center"
                            >
                              {isChecked ? (
                                <CheckSquare className="w-5 h-5 text-amber-600" />
                              ) : isDisabled ? (
                                <Lock className="w-4 h-4 text-slate-400" />
                              ) : (
                                <Square className="w-5 h-5 text-slate-400 hover:text-slate-700" />
                              )}
                            </button>
                          </td>
                          <td className="px-3 py-3 whitespace-nowrap">
                            <div className="font-mono font-bold text-slate-900">
                              {t.biltyNo || 'No LR'}
                            </div>
                            <div className="text-xs text-slate-500">{t.tripDate}</div>
                          </td>
                          <td className="px-3 py-3">
                            <div className="font-medium text-slate-900">{t.clientName}</div>
                            <div className="text-xs text-slate-500">
                              {t.weightMt} MT @ ₹{t.ratePerMt}
                            </div>
                          </td>
                          <td className="px-3 py-3">
                            <div className="font-medium text-slate-800">
                              {t.from} → {t.to}
                            </div>
                            <div className="text-xs text-slate-500 font-mono">
                              {t.vehicleNo} • {t.material}
                            </div>
                          </td>
                          <td
                            className="px-3 py-3 whitespace-nowrap"
                            onClick={(e) => e.stopPropagation()}
                          >
                            {t.billNo ? (
                              <button
                                type="button"
                                onClick={() => {
                                  setActiveInvoiceBillNo(t.billNo);
                                  setActiveTab('invoice');
                                }}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-sky-50 hover:bg-sky-100 text-sky-900 border border-sky-200 font-mono text-xs font-bold"
                              >
                                <FileText className="w-3.5 h-3.5" /> {t.billNo}
                              </button>
                            ) : (
                              <span className="inline-flex items-center px-2.5 py-1 rounded-md bg-slate-100 text-black-600 text-xs font-semibold">
                                Unbilled
                              </span>
                            )}
                          </td>
                          <td className="px-3 py-3 text-right whitespace-nowrap font-mono font-bold text-slate-900">
                            ₹{formatINR(t.baseFreight)}
                          </td>
                          <td
                            className="px-3 py-3 whitespace-nowrap"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <button
                              type="button"
                              onClick={() => togglePaymentStatus(t)}
                              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold transition ${
                                t.paymentStatus === 'Paid'
                                  ? 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200'
                                  : 'bg-amber-100 text-amber-800 hover:bg-amber-200'
                              }`}
                            >
                              {t.paymentStatus === 'Paid' ? (
                                <CheckCircle2 className="w-3.5 h-3.5" />
                              ) : (
                                <Clock className="w-3.5 h-3.5" />
                              )}
                              {t.paymentStatus}
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                    {filteredTrips.length === 0 && (
                      <tr>
                        <td colSpan={7} className="px-4 py-8 text-center text-slate-400 text-sm">
                          No matching trips found.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* ====================================================================
            TAB 4: CONSOLIDATED A4 TAX INVOICE (SHOWS GST REF, EXCLUDES FROM TOTAL)
           ==================================================================== */}
        {activeTab === 'invoice' && (
          <div className="space-y-4">
            {/* Top Bill Selector & Print Bar (Hidden during print) */}
            <div className="max-w-[210mm] mx-auto bg-white rounded-2xl border border-slate-200 p-3.5 sm:p-4 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3 print:hidden">
              <div className="flex-1 min-w-0">
                <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">
                  Select Consolidated Invoice (Bill #)
                </label>
                {distinctBills.length > 0 ? (
                  <select
                    value={activeConsolidatedInvoice?.billNo || ''}
                    onChange={(e) => setActiveInvoiceBillNo(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-mono bg-white focus:ring-2 focus:ring-amber-500 outline-none"
                  >
                    {distinctBills.map((b) => (
                      <option key={b.billNo} value={b.billNo}>
                        {b.billNo} — {b.clientName} ({b.trips.length} trip
                        {b.trips.length > 1 ? 's' : ''} • ₹{formatINR(b.totalFreight)})
                      </option>
                    ))}
                  </select>
                ) : (
                  <p className="text-xs text-slate-500 py-1.5">
                    No invoices generated yet. Go to <strong>Summary</strong> and select trips to
                    generate one.
                  </p>
                )}
              </div>

              {activeConsolidatedInvoice && invoiceTotalsBreakdown && (
                <div className="flex flex-wrap items-center gap-2 shrink-0 sm:self-end">
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="flex-1 sm:flex-initial px-4 py-2.5 bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold rounded-xl text-xs sm:text-sm inline-flex items-center justify-center gap-1.5 shadow-sm"
                  >
                    <Printer className="w-4 h-4" /> Print / Save A4 PDF
                  </button>

                  {invoiceTotalsBreakdown.pdfLink && (
                    <a
                      href={invoiceTotalsBreakdown.pdfLink}
                      target="_blank"
                      rel="noreferrer"
                      className="px-3.5 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white font-semibold rounded-xl text-xs inline-flex items-center gap-1.5"
                    >
                      <Download className="w-4 h-4" /> Drive PDF
                    </a>
                  )}

                  <button
                    type="button"
                    onClick={shareConsolidatedInvoiceWhatsApp}
                    className="px-3.5 py-2.5 bg-slate-900 hover:bg-slate-800 text-white font-semibold rounded-xl text-xs inline-flex items-center gap-1.5"
                  >
                    <Share2 className="w-4 h-4" /> WhatsApp
                  </button>
                </div>
              )}
            </div>

            {/* Crisp A4 Consolidated Tax Invoice Sheet */}
            {activeConsolidatedInvoice && invoiceTotalsBreakdown ? (
              <div
                id="a4-invoice-sheet"
                className="max-w-[210mm] mx-auto bg-white border border-slate-300 shadow-sm p-4 sm:p-8 text-xs text-slate-900 print:shadow-none print:border-0"
              >
                <div className="border-2 border-slate-900">
                  <div className="bg-slate-900 text-white text-center py-1.5 font-bold tracking-widest text-xs sm:text-sm uppercase">
                    TAX INVOICE (GOODS TRANSPORT AGENCY — REVERSE CHARGE)
                  </div>

                  {/* Seller Block */}
                  <div className="p-3.5 sm:p-4 border-b border-slate-900 flex flex-col sm:flex-row justify-between gap-3">
                    <div>
                      <h2 className="text-lg sm:text-xl font-extrabold tracking-tight text-slate-900">
                        {SELLER_INFO.tradeName}
                      </h2>
                      <p className="text-[11px] font-semibold text-slate-700">
                        Proprietor: {SELLER_INFO.proprietor}
                      </p>
                      <p className="mt-1 text-slate-700">{SELLER_INFO.address}</p>
                      <p className="text-slate-700">
                        Phone: {SELLER_INFO.phone} | Email: {SELLER_INFO.email}
                      </p>
                    </div>
                    <div className="sm:text-right font-mono text-[11px] space-y-1 shrink-0">
                      <p>
                        <strong>GSTIN:</strong> {SELLER_INFO.gstin}
                      </p>
                      <p>
                        <strong>PAN:</strong> {SELLER_INFO.pan}
                      </p>
                      <p>
                        <strong>State:</strong> {SELLER_INFO.state} ({SELLER_INFO.stateCode})
                      </p>
                      <p className="text-[10px] font-sans font-bold uppercase text-slate-800">
                        Tax Payable on Reverse Charge: YES
                      </p>
                    </div>
                  </div>

                  {/* Buyer & Consolidated Invoice Metadata */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 border-b border-slate-900">
                    <div className="p-3.5 sm:border-r border-b sm:border-b-0 border-slate-900 space-y-1">
                      <p className="text-[10px] font-bold uppercase text-slate-500">
                        Billed To (Recipient Liable to Pay GST under RCM):
                      </p>
                      <p className="font-bold text-sm text-slate-900">
                        {activeConsolidatedInvoice.clientName}
                      </p>
                      <p className="text-slate-700">
                        {invoiceTotalsBreakdown.buyer?.address || 'Address on file'}
                      </p>
                      <p className="font-mono text-[11px]">
                        <strong>GSTIN:</strong>{' '}
                        {invoiceTotalsBreakdown.buyer?.gstin || 'Unregistered'}
                      </p>
                      <p className="text-[11px]">
                        <strong>Place of Supply:</strong>{' '}
                        {invoiceTotalsBreakdown.buyer?.state || 'Rajasthan'} (Code:{' '}
                        {invoiceTotalsBreakdown.stateCode})
                      </p>
                    </div>

                    <div className="p-3.5 grid grid-cols-2 gap-y-1.5 text-[11px] content-start">
                      <span className="text-slate-500 font-semibold">Invoice No.:</span>
                      <span className="font-mono font-bold text-slate-900">
                        {activeConsolidatedInvoice.billNo}
                      </span>

                      <span className="text-slate-500 font-semibold">Invoice Date:</span>
                      <span className="font-semibold">
                        {activeConsolidatedInvoice.invoiceDate}
                      </span>

                      <span className="text-slate-500 font-semibold">Trips / Bilties:</span>
                      <span className="font-bold">
                        {activeConsolidatedInvoice.trips.length} Trip(s)
                      </span>

                      <span className="text-slate-500 font-semibold">Supply Type:</span>
                      <span className="font-semibold">
                        {invoiceTotalsBreakdown.isIntraState
                          ? 'Intra-State (08)'
                          : `Inter-State (${invoiceTotalsBreakdown.stateCode})`}
                      </span>
                    </div>
                  </div>

                  {/* Multi-Row Consolidated Freight Particulars Table (No HSN/SAC column) */}
                  <div className="overflow-x-auto">
                    <table className="w-full border-collapse text-[11px] table-fixed">
                      <thead>
                        <tr className="bg-slate-100 border-b border-slate-900 text-slate-900 font-bold">
                          <th className="border-r border-slate-900 p-2 text-center w-[7%]">Sr.</th>
                          <th className="border-r border-slate-900 p-2 text-left w-[34%]">
                            Route, Vehicle & Material
                          </th>
                          <th className="border-r border-slate-900 p-2 text-left w-[25%]">
                            Date & Bilty / Party Inv.
                          </th>
                          <th className="border-r border-slate-900 p-2 text-right w-[10%]">
                            Wt (MT)
                          </th>
                          <th className="border-r border-slate-900 p-2 text-right w-[11%]">
                            Rate (₹)
                          </th>
                          <th className="p-2 text-right w-[13%]">Freight (₹)</th>
                        </tr>
                      </thead>
                      <tbody>
                        {activeConsolidatedInvoice.trips.map((trip, idx) => (
                          <tr
                            key={trip.id}
                            className="border-b border-slate-300 last:border-b-slate-900 align-top"
                          >
                            <td className="border-r border-slate-900 p-2 text-center">{idx + 1}</td>
                            <td className="border-r border-slate-900 p-2 space-y-0.5 break-words">
                              <p className="font-bold text-slate-900">
                                {trip.from} → {trip.to}
                              </p>
                              <p className="text-slate-700">{trip.material}</p>
                              <p className="font-mono text-[10px] text-black-700">
                                Veh: {trip.vehicleNo}
                              </p>
                            </td>
                            <td className="border-r border-slate-900 p-2 space-y-0.5 break-words">
                              <p className="font-semibold">{trip.tripDate}</p>
                              <p className="font-mono text-[10px] text-slate-700">
                                LR: {trip.biltyNo || '-'}
                              </p>
                              {trip.partyInvoiceNo && (
                                <p className="font-mono text-[10px] text-black-600">
                                  P.Inv: {trip.partyInvoiceNo}
                                </p>
                              )}
                            </td>
                            <td className="border-r border-slate-900 p-2 text-right font-mono whitespace-nowrap">
                              {trip.weightMt.toFixed(2)}
                            </td>
                            <td className="border-r border-slate-900 p-2 text-right font-mono whitespace-nowrap">
                              {formatINR(trip.ratePerMt)}
                            </td>
                            <td className="p-2 text-right font-mono font-bold whitespace-nowrap">
                              {formatINR(trip.baseFreight)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {/* Totals & RCM GST Reference Box (GST SHOWN BUT NOT ADDED TO PAYABLE TOTAL) */}
                  <div className="grid grid-cols-1 sm:grid-cols-12 border-b border-slate-900">
                    <div className="sm:col-span-6 p-3.5 sm:border-r border-b sm:border-b-0 border-slate-900 flex flex-col justify-between space-y-3">
                      <div>
                        <p className="text-[10px] font-bold uppercase text-slate-500">
                          Grand Total Payable in Words (INR):
                        </p>
                        <p className="font-bold text-slate-900 mt-0.5">
                          {numberToIndianWords(invoiceTotalsBreakdown.grandTotalPayable)}
                        </p>
                      </div>
                      <div>
                        <p className="text-[10px] font-bold uppercase text-slate-500">
                          Enclosed Documents:
                        </p>
                        <p className="text-slate-800 font-medium mt-0.5">
                          {getEnclosureSummary(invoiceTotalsBreakdown.mergedEnclosures)}
                        </p>
                      </div>
                    </div>

                    <div className="sm:col-span-6 text-[11px]">
                      <div className="flex justify-between px-3 py-2 border-b border-slate-900 font-semibold">
                        <span>Sub-Total (Base Freight)</span>
                        <span className="font-mono">
                          {formatINR(invoiceTotalsBreakdown.subTotalFreight)}
                        </span>
                      </div>

                      {/* Reference GST Breakdown — Not Added to Total */}
                      <div className="bg-slate-50 px-3 py-2 border-b border-slate-900 space-y-1">
                        <p className="text-[10px] font-bold uppercase text-slate-700">
                          GST Reference Calculation (Payable under RCM — Not Added):
                        </p>
                        {invoiceTotalsBreakdown.isIntraState ? (
                          <>
                            <div className="flex justify-between text-slate-700">
                              <span>Ref. CGST ({invoiceTotalsBreakdown.halfGstRate}%)</span>
                              <span className="font-mono">
                                ₹ {formatINR(invoiceTotalsBreakdown.refCgst)}
                              </span>
                            </div>
                            <div className="flex justify-between text-slate-700">
                              <span>Ref. SGST ({invoiceTotalsBreakdown.halfGstRate}%)</span>
                              <span className="font-mono">
                                ₹ {formatINR(invoiceTotalsBreakdown.refSgst)}
                              </span>
                            </div>
                          </>
                        ) : (
                          <div className="flex justify-between text-slate-700">
                            <span>Ref. IGST ({invoiceTotalsBreakdown.effectiveGstRate}%)</span>
                            <span className="font-mono">
                              ₹ {formatINR(invoiceTotalsBreakdown.refIgst)}
                            </span>
                          </div>
                        )}
                        <p className="text-[10px] italic text-black-600 pt-0.5">
                          * GST of ₹{formatINR(invoiceTotalsBreakdown.refTotalGst)} is payable
                          directly by recipient under RCM and excluded from Grand Total.
                        </p>
                      </div>

                      <div className="flex justify-between px-3 py-2.5 bg-slate-100 font-extrabold text-sm">
                        <span>GRAND TOTAL PAYABLE (₹)</span>
                        <span className="font-mono">
                          {formatINR(invoiceTotalsBreakdown.grandTotalPayable)}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Bank Details & Authorized Signatory */}
                  <div className="grid grid-cols-1 sm:grid-cols-12">
                    <div className="sm:col-span-7 p-3.5 sm:border-r border-b sm:border-b-0 border-slate-900 space-y-1 text-[11px]">
                      <p className="font-bold uppercase text-[10px] text-black-600">
                        Bank Details for NEFT / RTGS Payment:
                      </p>
                      <p>
                        <strong>Account Name:</strong> {settings.bankAccountName}
                      </p>
                      <p>
                        <strong>Bank & Branch:</strong> {settings.bankBranch}
                      </p>
                      <p className="font-mono">
                        <strong>A/c No.:</strong> {settings.bankAccountNo} | <strong>IFSC:</strong>{' '}
                        {settings.bankIfsc}
                      </p>
                      <p className="text-[10px] text-slate-500 pt-1">
                        Subject to Ajmer Jurisdiction. E. & O.E.
                      </p>
                    </div>

                    <div className="sm:col-span-5 p-3.5 flex flex-col justify-between text-right min-h-[100px]">
                      <p className="font-bold text-[11px]">For {SELLER_INFO.tradeName}</p>
                      <div className="pt-8">
                        <p className="font-bold text-[11px]">Authorized Signatory</p>
                        <p className="text-[10px] text-black-600">
                          Proprietor: {SELLER_INFO.proprietor}
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center space-y-3">
                <p className="text-black-600 text-sm font-medium">
                  No consolidated invoice selected yet.
                </p>
                <button
                  type="button"
                  onClick={() => setActiveTab('summary')}
                  className="px-4 py-2 bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold rounded-xl text-xs"
                >
                  Go to Summary & Select Trips →
                </button>
              </div>
            )}
          </div>
        )}

        {/* ====================================================================
            TAB 5: SETTINGS (GOOGLE SHEET API & BANK SETUP)
           ==================================================================== */}
        {activeTab === 'settings' && (
          <div className="max-w-2xl mx-auto space-y-5">
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 sm:p-6 space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div>
                  <h2 className="text-base font-bold text-slate-900">
                    Google Sheet & Drive API Connection
                  </h2>
                  <p className="text-xs text-slate-500">
                    Connect your deployed Google Apps Script Web App URL (`/exec`)
                  </p>
                </div>
                <span
                  className={`text-xs px-2.5 py-1 rounded-full font-semibold ${
                    settings.apiUrl
                      ? 'bg-emerald-100 text-emerald-800'
                      : 'bg-amber-100 text-amber-800'
                  }`}
                >
                  {settings.apiUrl ? 'Connected' : 'Not Configured'}
                </span>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Apps Script Web App URL (`/exec`)
                </label>
                <input
                  type="url"
                  placeholder="https://script.google.com/macros/s/.../exec"
                  value={settings.apiUrl}
                  onChange={(e) => setSettings({ ...settings, apiUrl: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-xs font-mono focus:ring-2 focus:ring-amber-500 outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  API Security PIN (Default: SVL2026)
                </label>
                <input
                  type="text"
                  value={settings.apiPin}
                  onChange={(e) => setSettings({ ...settings, apiPin: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm font-mono focus:ring-2 focus:ring-amber-500 outline-none"
                />
              </div>

              <div className="flex flex-wrap gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => syncFromGoogleSheet(false)}
                  disabled={isSyncing}
                  className="px-4 py-2.5 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-semibold inline-flex items-center gap-2"
                >
                  <RefreshCw className={`w-4 h-4 ${isSyncing ? 'animate-spin' : ''}`} />
                  {isSyncing ? 'Pulling...' : 'Pull from Google Sheet'}
                </button>
                <button
                  type="button"
                  onClick={pushLocalDataToSheet}
                  disabled={isPushingLocal}
                  className="px-4 py-2.5 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl text-xs font-semibold inline-flex items-center gap-2"
                >
                  <UploadCloud className={`w-4 h-4 ${isPushingLocal ? 'animate-bounce' : ''}`} />
                  {isPushingLocal ? 'Pushing Local Data...' : 'Push Local Data to Sheet'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    showToast('success', 'Settings saved! Syncing with Google Sheet...');
                    if (settings.apiUrl.trim()) syncFromGoogleSheet();
                  }}
                  className="px-4 py-2.5 bg-amber-500 hover:bg-amber-600 text-slate-950 rounded-xl text-xs font-bold"
                >
                  Save & Sync
                </button>
                <button
                  type="button"
                  onClick={resetLocalCacheAndSync}
                  className="px-4 py-2.5 bg-rose-50 hover:bg-rose-100 text-rose-800 border border-rose-200 rounded-xl text-xs font-semibold"
                >
                  Clear Local Cache & Reload
                </button>
              </div>
            </div>

            {/* Bank Details */}
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 sm:p-6 space-y-4">
              <div className="border-b border-slate-100 pb-3">
                <h2 className="text-base font-bold text-slate-900">
                  Bank Details (Printed on A4 Invoice)
                </h2>
                <p className="text-xs text-slate-500">
                  Saved automatically in browser storage for your A4 tax invoices
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Account Name
                  </label>
                  <input
                    type="text"
                    value={settings.bankAccountName}
                    onChange={(e) => setSettings({ ...settings, bankAccountName: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Bank & Branch
                  </label>
                  <input
                    type="text"
                    value={settings.bankBranch}
                    onChange={(e) => setSettings({ ...settings, bankBranch: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Account No.
                  </label>
                  <input
                    type="text"
                    value={settings.bankAccountNo}
                    onChange={(e) => setSettings({ ...settings, bankAccountNo: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    IFSC Code
                  </label>
                  <input
                    type="text"
                    value={settings.bankIfsc}
                    onChange={(e) =>
                      setSettings({ ...settings, bankIfsc: e.target.value.toUpperCase() })
                    }
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-mono uppercase"
                  />
                </div>
              </div>
            </div>
          </div>
        )}
      </main>

      {/* ======================================================================
          STICKY MULTI-SELECT ACTION BAR (WHEN >= 1 TRIP SELECTED IN SUMMARY)
         ====================================================================== */}
      {selectedTripsList.length > 0 && (
        <div className="fixed bottom-16 md:bottom-4 inset-x-3 sm:inset-x-auto sm:left-1/2 sm:-translate-x-1/2 sm:w-full sm:max-w-2xl z-40 print:hidden">
          <div className="bg-slate-900 text-white rounded-2xl p-3.5 sm:px-5 sm:py-3.5 shadow-2xl border border-slate-700 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs font-bold text-amber-400 truncate">
                {selectedTripsList.length} trip{selectedTripsList.length > 1 ? 's' : ''} selected for{' '}
                {lockedSelectionClient}
              </p>
              <p className="text-xs text-slate-300 font-mono mt-0.5">
                Base Freight Total (Excl. GST):{' '}
                <strong className="text-white">₹{formatINR(selectedTripsTotalFreight)}</strong>
              </p>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setSelectedTripIds([])}
                className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isGeneratingInvoice}
                onClick={handleGenerateConsolidatedInvoice}
                className="flex-1 sm:flex-initial px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs sm:text-sm inline-flex items-center justify-center gap-1.5 shadow-sm"
              >
                <Receipt className="w-4 h-4" />
                {isGeneratingInvoice ? 'Generating...' : 'Generate Consolidated Invoice'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ======================================================================
          FIXED BOTTOM MOBILE NAVIGATION BAR (5 TABS)
         ====================================================================== */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 z-50 bg-white border-t border-slate-200 grid grid-cols-5 py-1.5 shadow-lg print:hidden">
        {NAV_TABS.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => {
                setActiveTab(tab.id);
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className={`flex flex-col items-center justify-center py-1 px-1 text-[11px] font-semibold transition ${
                active ? 'text-amber-600' : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              <Icon className={`w-5 h-5 mb-0.5 ${active ? 'text-amber-600' : 'text-slate-500'}`} />
              <span className="truncate max-w-full">{tab.label}</span>
            </button>
          );
        })}
      </nav>

      {/* ======================================================================
          QUICK ADD CLIENT MODAL
         ====================================================================== */}
      {showQuickClientModal && (
        <div className="fixed inset-0 bg-slate-950/60 z-50 flex items-center justify-center p-4 print:hidden">
          <div className="bg-white rounded-2xl max-w-md w-full p-5 shadow-xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="font-bold text-base text-slate-900">Quick Add Client</h3>
              <button
                onClick={() => setShowQuickClientModal(false)}
                className="p-1 text-slate-400 hover:text-slate-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleAddClient} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Client Name *
                </label>
                <input
                  type="text"
                  required
                  value={newClientName}
                  onChange={(e) => setNewClientName(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">GSTIN</label>
                <input
                  type="text"
                  maxLength={15}
                  value={newClientGstin}
                  onChange={(e) => handleGstinChange(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-mono uppercase"
                />
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div className="col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">State *</label>
                  <input
                    type="text"
                    required
                    value={newClientState}
                    onChange={(e) => setNewClientState(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Code *</label>
                  <input
                    type="text"
                    maxLength={2}
                    required
                    value={newClientStateCode}
                    onChange={(e) => setNewClientStateCode(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-mono"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Billing Address
                </label>
                <input
                  type="text"
                  value={newClientAddress}
                  onChange={(e) => setNewClientAddress(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <button
                type="submit"
                className="w-full bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold py-2.5 rounded-xl text-sm"
              >
                Save & Select Client
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}