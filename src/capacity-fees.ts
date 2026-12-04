// Elvia residential tariff 1.0 (incl. VAT), in NOK per month for tiers 1–10.
// https://www.elvia.no/nettleie/alt-om-nettleie/dagens-og-historiske-priser-innenfor-elvias-nettomrade/
// List changes to the capacity fee newest first; omit energy-only price changes.
const monthlyFees = [
  ['2027-01', [175, 290, 480, 670, 865, 1_060, 2_010, 2_975, 3_940, 7_790]],
  ['2026-07', [150, 250, 420, 585, 755, 925, 1_760, 2_600, 3_440, 6_800]],
  ['2025-04', [125, 190, 300, 410, 520, 630, 1_175, 1_720, 2_270, 4_570]],
  ['2025-01', [135, 215, 350, 485, 620, 755, 1_425, 2_100, 2_775, 5_605]],
  ['2024-10', [140, 230, 375, 525, 675, 820, 1_560, 2_300, 3_030, 6_050]],
  ['2023-10', [120, 190, 305, 420, 535, 650, 1_225, 1_800, 2_375, 4_750]],
  ['2023-02', [110, 170, 270, 370, 470, 570, 1_070, 1_570, 2_070, 4_140]],
  ['2022-07', [125, 200, 325, 450, 575, 700, 1_325, 1_950, 2_575, 5_150]],
] as const

export function capacityFeesForMonth(month: string): readonly number[] | undefined {
  return monthlyFees.find(([from]) => month >= from)?.[1]
}
