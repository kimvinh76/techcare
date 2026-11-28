import type {
  BuildSelection,
  CaseItem,
  CompatibilityIssue,
  CompatibilityReport,
  CpuItem,
  FpsEstimate,
  GpuItem,
  MainboardItem,
  PsuItem,
  RamItem,
  StorageItem,
} from "@/types/techcare";

export interface CatalogCollections {
  cpus: CpuItem[];
  mainboards: MainboardItem[];
  rams: RamItem[];
  gpus: GpuItem[];
  storages: StorageItem[];
  psus: PsuItem[];
  cases: CaseItem[];
}

export function evaluateBuildCompatibility(
  selection: BuildSelection,
  catalog: CatalogCollections
): CompatibilityReport {
  const cpu =
    catalog.cpus.find((item) => item.id === selection.cpuId) ?? catalog.cpus[0];
  const mainboard =
    catalog.mainboards.find((item) => item.id === selection.mainboardId) ??
    catalog.mainboards[0];
  const ram =
    catalog.rams.find((item) => item.id === selection.ramId) ?? catalog.rams[0];
  const gpu =
    catalog.gpus.find((item) => item.id === selection.gpuId) ?? catalog.gpus[0];
  const storage =
    catalog.storages.find((item) => item.id === selection.storageId) ??
    catalog.storages[0];
  const psu =
    catalog.psus.find((item) => item.id === selection.psuId) ?? catalog.psus[0];
  const pcCase =
    catalog.cases.find((item) => item.id === selection.caseId) ??
    catalog.cases[0];

  const issues: CompatibilityIssue[] = [];

  if (cpu.socket !== mainboard.socket) {
    issues.push({
      code: "SOCKET_MISMATCH",
      severity: "error",
      title: `Không khớp Socket giữa CPU (${cpu.socket}) và Mainboard (${mainboard.socket})`,
      detail: `${cpu.name} sử dụng chuẩn chân cắm ${cpu.socket}, không thể lắp vật lý vào ${mainboard.name} (${mainboard.socket}).`,
      recommendation: `Đổi sang Mainboard hỗ trợ Socket ${cpu.socket} hoặc chọn CPU có Socket ${mainboard.socket}.`,
    });
  }

  if (ram.type !== mainboard.ramType) {
    issues.push({
      code: "RAM_TYPE_MISMATCH",
      severity: "error",
      title: `Sai chuẩn RAM: Chọn ${ram.type} nhưng Mainboard chỉ hỗ trợ ${mainboard.ramType}`,
      detail: `Khe cắm vật lý của ${mainboard.name} chỉ nhận RAM chuẩn ${mainboard.ramType}, không thể cắm ${ram.name}.`,
      recommendation: `Chọn lại bộ RAM chuẩn ${mainboard.ramType} hoặc đổi Mainboard hỗ trợ ${ram.type}.`,
    });
  }

  if (ram.sticks > mainboard.ramSlots) {
    issues.push({
      code: "RAM_SLOTS_EXCEEDED",
      severity: "error",
      title: `Số thanh RAM (${ram.sticks} thanh) vượt quá số khe trên Mainboard (${mainboard.ramSlots} khe)`,
      detail: `${mainboard.name} chỉ có ${mainboard.ramSlots} khe cắm RAM, không lắp đủ kit ${ram.sticks} thanh (${ram.name}).`,
      recommendation: `Chọn kit RAM có tối đa ${mainboard.ramSlots} thanh hoặc nâng cấp Mainboard có 4 khe RAM.`,
    });
  }

  if (ram.type === mainboard.ramType && ram.speedMhz > mainboard.maxRamSpeed) {
    issues.push({
      code: "RAM_SPEED_DOWNCLOCK",
      severity: "warning",
      title: `Bus RAM (${ram.speedMhz}MHz) cao hơn mức tối đa của Mainboard (${mainboard.maxRamSpeed}MHz)`,
      detail: `Hệ thống vẫn khởi động được nhưng RAM sẽ tự hạ xung về tối đa ${mainboard.maxRamSpeed}MHz.`,
      recommendation: `Có thể chọn RAM bus ${mainboard.maxRamSpeed}MHz để tối ưu chi phí.`,
    });
  }

  if (
    cpu.socket === mainboard.socket &&
    mainboard.biosWarningGenerations?.includes(cpu.generation)
  ) {
    const suggestedChipset = cpu.brand === "Intel" ? "B760 / Z790" : "B550";
    issues.push({
      code: "BIOS_UPDATE_REQUIRED",
      severity: "warning",
      title: `Cần cập nhật BIOS cho ${mainboard.chipset} trước khi lắp ${cpu.brand} thế hệ ${cpu.generation}`,
      detail: `Bo mạch chủ chipset ${mainboard.chipset} sản xuất lô cũ có thể chưa có microcode nhận diện sẵn ${cpu.name}, dẫn tới lỗi không lên hình (No POST).`,
      recommendation: `Cập nhật BIOS bằng CPU đời cũ hoặc BIOS Flashback trước khi lắp, hoặc khuyến nghị nâng lên Mainboard ${suggestedChipset}.`,
    });
  }

  if (
    cpu.socket === mainboard.socket &&
    cpu.tdp >= 125 &&
    mainboard.vrmTier === "entry"
  ) {
    issues.push({
      code: "VRM_UNDERSPEC",
      severity: "warning",
      title: `Mạch cấp nguồn (VRM) trên ${mainboard.chipset} quá yếu cho ${cpu.name}`,
      detail: `CPU có mức tiêu thụ điện cao (${cpu.tdp}W), khi tải nặng trên Mainboard phổ thông sẽ gây quá nhiệt VRM và tụt xung nhịp.`,
      recommendation: `Khuyến nghị sử dụng Mainboard dòng trung/cao cấp có tản nhiệt VRM lớn (B760/Z790 hoặc B650).`,
    });
  }

  if (!cpu.hasIntegratedGpu && gpu.tier === 0) {
    issues.push({
      code: "NO_DISPLAY_OUTPUT",
      severity: "error",
      title: `Cấu hình không thể xuất hình ảnh (CPU không có iGPU và chưa chọn VGA rời)`,
      detail: `${cpu.name} không tích hợp nhân đồ họa. Nếu không lắp card đồ họa rời, máy sẽ không thể xuất tín hiệu ra màn hình.`,
      recommendation: `Chọn thêm Card đồ họa rời (VGA) hoặc đổi sang CPU có đồ họa tích hợp.`,
    });
  }

  if (!pcCase.supportedFormFactors.includes(mainboard.formFactor)) {
    issues.push({
      code: "CASE_FORM_FACTOR_MISMATCH",
      severity: "error",
      title: `Vỏ Case không lắp vừa bo mạch chủ kích thước ${mainboard.formFactor}`,
      detail: `${pcCase.name} chỉ hỗ trợ chuẩn ${pcCase.supportedFormFactors.join(", ")}, nhỏ hơn kích thước ${mainboard.formFactor} của ${mainboard.name}.`,
      recommendation: `Chọn vỏ Case chuẩn Mid-Tower hỗ trợ Mainboard ${mainboard.formFactor}.`,
    });
  }

  if (gpu.lengthMm > 0 && gpu.lengthMm > pcCase.maxGpuLengthMm) {
    issues.push({
      code: "GPU_LENGTH_EXCEEDED",
      severity: "error",
      title: `Chiều dài VGA (${gpu.lengthMm}mm) vượt quá giới hạn vỏ Case (${pcCase.maxGpuLengthMm}mm)`,
      detail: `${gpu.name} dài ${gpu.lengthMm}mm sẽ bị cấn khung hoặc quạt mặt trước của ${pcCase.name}.`,
      recommendation: `Đổi sang vỏ Case có khoảng trống VGA tối thiểu ${gpu.lengthMm + 15}mm hoặc chọn bản VGA 2 quạt ngắn hơn.`,
    });
  }

  const systemOverhead = 100;
  const estimatedPeakWatt = cpu.tdp + gpu.tdp + systemOverhead;
  const recommendedPsuWatt = Math.ceil((estimatedPeakWatt * 1.25) / 50) * 50;
  const loadPercentage = Math.round((estimatedPeakWatt / psu.wattage) * 100);

  let powerStatus: "safe" | "tight" | "insufficient" = "safe";
  if (psu.wattage < estimatedPeakWatt) {
    powerStatus = "insufficient";
    issues.push({
      code: "PSU_INSUFFICIENT",
      severity: "error",
      title: `Thiếu công suất nguồn: PSU ${psu.wattage}W thấp hơn mức tải ước tính (${estimatedPeakWatt}W)`,
      detail: `Tổng công suất tải tối đa của CPU (${cpu.tdp}W) + VGA (${gpu.tdp}W) + hệ thống (${systemOverhead}W) là ${estimatedPeakWatt}W.`,
      recommendation: `Bắt buộc nâng cấp bộ nguồn lên tối thiểu ${recommendedPsuWatt}W (chuẩn 80 Plus Bronze hoặc Gold).`,
    });
  } else if (psu.wattage < recommendedPsuWatt) {
    powerStatus = "tight";
    issues.push({
      code: "PSU_TIGHT_HEADROOM",
      severity: "warning",
      title: `Công suất nguồn sát mức tải (${loadPercentage}% công suất danh định)`,
      detail: `Nguồn ${psu.wattage}W đủ khởi động nhưng dư tải thấp so với mức khuyến nghị an toàn ${recommendedPsuWatt}W (hệ số dự phòng 1.25x).`,
      recommendation: `Nên nâng cấp lên nguồn ${recommendedPsuWatt}W để máy chạy mát và ổn định lâu dài.`,
    });
  }

  const selectedWithStock = [
    { label: "CPU", name: cpu.name, qty: cpu.stockQty ?? 1 },
    { label: "Mainboard", name: mainboard.name, qty: mainboard.stockQty ?? 1 },
    { label: "RAM", name: ram.name, qty: ram.stockQty ?? 1 },
    { label: "VGA", name: gpu.name, qty: gpu.stockQty ?? 1 },
    { label: "SSD", name: storage.name, qty: storage.stockQty ?? 1 },
    { label: "PSU", name: psu.name, qty: psu.stockQty ?? 1 },
    { label: "Case", name: pcCase.name, qty: pcCase.stockQty ?? 1 },
  ];

  const outOfStock = selectedWithStock.filter((item) => item.qty <= 0);
  if (outOfStock.length > 0) {
    issues.push({
      code: "OUT_OF_STOCK_ITEMS",
      severity: "warning",
      title: `Có ${outOfStock.length} linh kiện hiện đang hết hàng trong kho`,
      detail: `Danh sách hết hàng: ${outOfStock.map((i) => `${i.label} (${i.name})`).join(", ")}.`,
      recommendation: `Kiểm tra phân hệ Kho linh kiện để nhập thêm hàng hoặc tư vấn mã tương đương cho khách.`,
    });
  }

  if (ram.sticks === 1) {
    issues.push({
      code: "RAM_SINGLE_CHANNEL",
      severity: "info",
      title: "Đang dùng cấu hình RAM đơn kênh (Single Channel)",
      detail: `Bộ RAM ${ram.name} chỉ gồm 1 thanh, hiệu năng băng thông bộ nhớ sẽ thấp hơn Dual Channel.`,
      recommendation: "Nên nâng cấp thêm 1 thanh cùng thông số hoặc chọn kit 2 thanh ngay từ đầu.",
    });
  }

  const fpsEstimates = computeReferenceFps(
    cpu.tier,
    gpu.tier,
    cpu.hasIntegratedGpu
  );

  const items = [
    {
      category: "CPU",
      name: cpu.name,
      spec: `${cpu.socket} | ${cpu.cores} | TDP ${cpu.tdp}W`,
      warrantyMonths: cpu.warrantyMonths,
      stockQty: cpu.stockQty ?? 0,
      price: cpu.price,
    },
    {
      category: "Mainboard",
      name: mainboard.name,
      spec: `${mainboard.chipset} | ${mainboard.ramType} (${mainboard.ramSlots} khe) | ${mainboard.formFactor}`,
      warrantyMonths: mainboard.warrantyMonths,
      stockQty: mainboard.stockQty ?? 0,
      price: mainboard.price,
    },
    {
      category: "RAM",
      name: ram.name,
      spec: `${ram.capacityGb}GB ${ram.type} ${ram.speedMhz}MHz (${ram.sticks} thanh)`,
      warrantyMonths: ram.warrantyMonths,
      stockQty: ram.stockQty ?? 0,
      price: ram.price,
    },
    {
      category: "VGA",
      name: gpu.name,
      spec:
        gpu.tier === 0
          ? "Đồ họa tích hợp trên CPU"
          : `${gpu.vramGb}GB VRAM | TDP ${gpu.tdp}W | Dài ${gpu.lengthMm}mm`,
      warrantyMonths: gpu.warrantyMonths,
      stockQty: gpu.stockQty ?? 0,
      price: gpu.price,
    },
    {
      category: "Ổ cứng SSD",
      name: storage.name,
      spec: `${storage.capacityGb}GB | ${storage.interfaceType}`,
      warrantyMonths: storage.warrantyMonths,
      stockQty: storage.stockQty ?? 0,
      price: storage.price,
    },
    {
      category: "Nguồn (PSU)",
      name: psu.name,
      spec: `${psu.wattage}W | ${psu.efficiency}`,
      warrantyMonths: psu.warrantyMonths,
      stockQty: psu.stockQty ?? 0,
      price: psu.price,
    },
    {
      category: "Vỏ Case",
      name: pcCase.name,
      spec: `Hỗ trợ ${pcCase.supportedFormFactors.join("/")} | VGA tối đa ${pcCase.maxGpuLengthMm}mm`,
      warrantyMonths: pcCase.warrantyMonths,
      stockQty: pcCase.stockQty ?? 0,
      price: pcCase.price,
    },
  ];

  const totalPrice = items.reduce((sum, item) => sum + item.price, 0);
  const errorCount = issues.filter((i) => i.severity === "error").length;
  const warningCount = issues.filter((i) => i.severity === "warning").length;

  return {
    valid: errorCount === 0,
    errorCount,
    warningCount,
    issues,
    power: {
      cpuTdp: cpu.tdp,
      gpuTdp: gpu.tdp,
      systemOverhead,
      estimatedPeakWatt,
      recommendedPsuWatt,
      selectedPsuWatt: psu.wattage,
      loadPercentage,
      status: powerStatus,
    },
    fpsEstimates,
    totalPrice,
    items,
  };
}

function computeReferenceFps(
  cpuTier: number,
  gpuTier: number,
  hasIntegratedGpu: boolean
): FpsEstimate[] {
  if (gpuTier === 0 && !hasIntegratedGpu) {
    return [];
  }

  const effectiveGpu = gpuTier === 0 ? 1.5 : gpuTier;
  const esportScore = cpuTier * 0.55 + effectiveGpu * 0.45;
  const aaaScore = cpuTier * 0.25 + effectiveGpu * 0.75;

  const valorantAvg = Math.round(60 + esportScore * 42);
  const cs2Avg = Math.round(45 + esportScore * 30);
  const gtaVAvg = Math.round(35 + aaaScore * 19);
  const lolAvg = Math.round(80 + esportScore * 44);
  const cyberpunkAvg = gpuTier === 0 ? 22 : Math.round(25 + aaaScore * 13);

  return [
    {
      game: "Valorant",
      resolution: "1080p",
      preset: gpuTier === 0 ? "Low" : "Competitive High",
      minFps: Math.round(valorantAvg * 0.78),
      avgFps: valorantAvg,
      note: "Phụ thuộc nhiều vào xung nhịp đơn nhân CPU",
    },
    {
      game: "Counter-Strike 2 (CS2)",
      resolution: "1080p",
      preset: gpuTier === 0 ? "Low" : "Medium - High",
      minFps: Math.round(cs2Avg * 0.75),
      avgFps: cs2Avg,
      note: "Ước tính trên bản đồ thi đấu tiêu chuẩn",
    },
    {
      game: "GTA V",
      resolution: "1080p",
      preset: gpuTier === 0 ? "Normal" : "Very High",
      minFps: Math.round(gtaVAvg * 0.8),
      avgFps: gtaVAvg,
      note: "Ổn định khi trang bị tối thiểu 16GB RAM",
    },
    {
      game: "Liên Minh Huyền Thoại",
      resolution: "1080p",
      preset: gpuTier === 0 ? "Medium" : "Very High",
      minFps: Math.round(lolAvg * 0.8),
      avgFps: lolAvg,
      note: "Nhẹ, chạy mượt trên đa số cấu hình",
    },
    {
      game: "Cyberpunk 2077",
      resolution: "1080p",
      preset: gpuTier === 0 ? "Low (Khuyến nghị nâng VGA)" : "High (No RT)",
      minFps: Math.round(cyberpunkAvg * 0.76),
      avgFps: cyberpunkAvg,
      note: "Game AAA nặng, phụ thuộc lớn vào GPU",
    },
  ];
}
