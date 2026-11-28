export type SocketType = "LGA1700" | "AM4" | "AM5";
export type RamType = "DDR4" | "DDR5";
export type FormFactor = "ATX" | "mATX" | "ITX";
export type ComponentCategory =
  | "cpu"
  | "mainboard"
  | "ram"
  | "gpu"
  | "storage"
  | "psu"
  | "case";

export interface CpuItem {
  id: string;
  name: string;
  brand: "Intel" | "AMD";
  socket: SocketType;
  generation: number;
  cores: string;
  tdp: number;
  hasIntegratedGpu: boolean;
  tier: number;
  price: number;
  warrantyMonths: number;
  stockQty?: number;
}

export interface MainboardItem {
  id: string;
  name: string;
  brand: string;
  chipset: string;
  socket: SocketType;
  ramType: RamType;
  ramSlots: number;
  maxRamSpeed: number;
  formFactor: FormFactor;
  biosWarningGenerations?: number[];
  vrmTier: "entry" | "mid" | "high";
  price: number;
  warrantyMonths: number;
  stockQty?: number;
}

export interface RamItem {
  id: string;
  name: string;
  brand: string;
  type: RamType;
  capacityGb: number;
  sticks: number;
  speedMhz: number;
  price: number;
  warrantyMonths: number;
  stockQty?: number;
}

export interface GpuItem {
  id: string;
  name: string;
  brand: string;
  vramGb: number;
  tdp: number;
  lengthMm: number;
  tier: number;
  price: number;
  warrantyMonths: number;
  stockQty?: number;
}

export interface StorageItem {
  id: string;
  name: string;
  brand: string;
  interfaceType: "NVMe PCIe Gen4" | "NVMe PCIe Gen3" | "SATA III";
  capacityGb: number;
  price: number;
  warrantyMonths: number;
  stockQty?: number;
}

export interface PsuItem {
  id: string;
  name: string;
  brand: string;
  wattage: number;
  efficiency: string;
  price: number;
  warrantyMonths: number;
  stockQty?: number;
}

export interface CaseItem {
  id: string;
  name: string;
  brand: string;
  supportedFormFactors: FormFactor[];
  maxGpuLengthMm: number;
  price: number;
  warrantyMonths: number;
  stockQty?: number;
}

export interface HardwareComponentRecord {
  id: string;
  category: ComponentCategory;
  name: string;
  brand: string;
  price: number;
  warrantyMonths: number;
  stockQty: number;
  specs: Record<string, unknown>;
}

export interface HardwareCatalog {
  cpus: CpuItem[];
  mainboards: MainboardItem[];
  rams: RamItem[];
  gpus: GpuItem[];
  storages: StorageItem[];
  psus: PsuItem[];
  cases: CaseItem[];
  presets: BuildPreset[];
  allRecords: HardwareComponentRecord[];
}

export interface BuildSelection {
  cpuId: string;
  mainboardId: string;
  ramId: string;
  gpuId: string;
  storageId: string;
  psuId: string;
  caseId: string;
}

export interface BuildPreset {
  id: string;
  name: string;
  description: string;
  category: "office" | "gaming" | "workstation" | "error-demo";
  selection: BuildSelection;
}

export type IssueSeverity = "error" | "warning" | "info";

export interface CompatibilityIssue {
  code: string;
  severity: IssueSeverity;
  title: string;
  detail: string;
  recommendation: string;
}

export interface PowerAnalysis {
  cpuTdp: number;
  gpuTdp: number;
  systemOverhead: number;
  estimatedPeakWatt: number;
  recommendedPsuWatt: number;
  selectedPsuWatt: number;
  loadPercentage: number;
  status: "safe" | "tight" | "insufficient";
}

export interface FpsEstimate {
  game: string;
  resolution: string;
  preset: string;
  minFps: number;
  avgFps: number;
  note: string;
}

export interface CompatibilityReport {
  valid: boolean;
  errorCount: number;
  warningCount: number;
  issues: CompatibilityIssue[];
  power: PowerAnalysis;
  fpsEstimates: FpsEstimate[];
  totalPrice: number;
  items: {
    category: string;
    name: string;
    spec: string;
    warrantyMonths: number;
    stockQty: number;
    price: number;
  }[];
}

export type WarrantyStatus = "active" | "expiring_soon" | "expired";

export interface WarrantyRecord {
  serialNumber: string;
  productName: string;
  category: string;
  brand: string;
  customerName: string;
  customerPhone: string;
  purchaseDate: string;
  warrantyMonths: number;
  expiryDate: string;
  invoiceCode: string;
  previousClaims: {
    date: string;
    issue: string;
    resolution: string;
  }[];
}

export interface WarrantyLookupResult {
  record: WarrantyRecord;
  status: WarrantyStatus;
  remainingDays: number;
}

export interface ChecklistStep {
  id: string;
  title: string;
  detail: string;
  command?: string;
  completed: boolean;
}

export interface SymptomTemplate {
  id: string;
  label: string;
  category: string;
  defaultPriority: TicketPriority;
  summary: string;
  steps: Omit<ChecklistStep, "completed">[];
}

export type TicketStatus =
  | "received"
  | "diagnosing"
  | "waiting_parts"
  | "completed";

export type TicketPriority = "low" | "medium" | "high" | "critical";

export interface TicketLogItem {
  id: number;
  ticketId: string;
  actor: string;
  action: string;
  detail: string;
  createdAt: string;
}

export interface HelpdeskTicket {
  id: string;
  ticketCode: string;
  createdAt: string;
  updatedAt: string;
  customerName: string;
  customerPhone: string;
  deviceModel: string;
  serialNumber: string;
  warrantyStatus: WarrantyStatus | "unknown";
  symptomId: string;
  symptomLabel: string;
  issueDescription: string;
  accessories: string;
  priority: TicketPriority;
  status: TicketStatus;
  technicianName: string;
  technicianNotes: string;
  estimatedCost: number;
  checklist: ChecklistStep[];
  diagnosticSummary?: string;
  logs?: TicketLogItem[];
}
