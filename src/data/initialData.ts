import { AssetInfo, InvestmentPlan, PlatformSettings } from '../types';

export const DEFAULT_PLATFORM_SETTINGS: PlatformSettings = {
  siteName: 'Tk Invest',
  tagline: 'Invest Today, Prosper Tomorrow',
  supportPhone: '09612-882026',
  supportEmail: 'support@tkinvest.bd',
  maintenanceMode: false,
  referralBonusAmount: 100,
  referralEnabled: true,
  minDepositAmount: 100,
  minWithdrawAmount: 200,
  bkashNumber: '01700-002026',
  nagadNumber: '01700-002026',
  rocketNumber: '01700-002026',
  bankName: 'Islami Bank PLC',
  bankAccountNumber: '2050-2100-44890',
  bankAccountName: 'Tk Invest Escrow Ltd.',
  bkashEnabled: true,
  nagadEnabled: true,
  rocketEnabled: true,
  bankEnabled: true,
};

export function getDailyEarningBounds(
  plan: Pick<InvestmentPlan, 'investAmount' | 'estimatedPayoutMin' | 'estimatedPayoutMax' | 'durationDays'>
): { minDaily: number; maxDaily: number } {
  const days = Math.max(1, plan.durationDays || 1);
  const minNet = Math.max(0, (plan.estimatedPayoutMin ?? plan.investAmount) - plan.investAmount);
  const maxNet = Math.max(minNet, (plan.estimatedPayoutMax ?? plan.investAmount) - plan.investAmount);
  return {
    minDaily: Number((minNet / days).toFixed(2)),
    maxDaily: Number((maxNet / days).toFixed(2)),
  };
}

export function formatDailyEarningRange(
  plan: Pick<InvestmentPlan, 'investAmount' | 'estimatedPayoutMin' | 'estimatedPayoutMax' | 'durationDays'>
): string {
  const { minDaily, maxDaily } = getDailyEarningBounds(plan);
  const fmt = (val: number) =>
    val >= 100 ? `৳${Math.round(val).toLocaleString()}` : `৳${val.toFixed(2)}`;
  if (Math.abs(maxDaily - minDaily) < 0.01) {
    return fmt(minDaily);
  }
  return `${fmt(minDaily)}–${fmt(maxDaily)}`;
}

export function getBdtTodayInfo(nowMs: number = Date.now()): { claimDay: number; claimDate: string } {
  const bdtMs = nowMs + 6 * 60 * 60 * 1000;
  const claimDay = Math.floor(bdtMs / 86400000);
  const d = new Date(bdtMs);
  const yyyy = d.getUTCFullYear();
  const mm = String(d.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(d.getUTCDate()).padStart(2, '0');
  return { claimDay, claimDate: `${yyyy}-${mm}-${dd}` };
}

export function isSameBdtDay(tsMsA: number | undefined, tsMsB: number = Date.now()): boolean {
  if (!tsMsA || !Number.isFinite(tsMsA)) return false;
  return getBdtTodayInfo(tsMsA).claimDay === getBdtTodayInfo(tsMsB).claimDay;
}

export function getInvestmentDailyClaimAmount(inv: {
  investAmount: number;
  estimatedReturnMin: number;
  estimatedReturnMax: number;
  durationDays: number;
}): number {
  const days = Math.max(1, Number(inv.durationDays) || 1);
  const principal = Number(inv.investAmount || 0);
  const minProfit = Math.max(0, Number(inv.estimatedReturnMin ?? principal) - principal);
  const maxProfit = Math.max(minProfit, Number(inv.estimatedReturnMax ?? principal) - principal);
  if (maxProfit <= 0) return 0;
  const rawDaily = ((minProfit + maxProfit) / 2) / days;
  const floored = Math.floor(rawDaily * 100) / 100;
  return floored > 0 ? floored : Number(Math.min(maxProfit / days, 0.01).toFixed(2));
}

export const INVESTMENT_PLANS: InvestmentPlan[] = [
  {
    id: 'starter-gold',
    title: 'Starter Gold Reserve',
    investAmount: 500,
    estimatedAnnualReturn: '8%–11% p.a.',
    estimatedPayoutMin: 520,
    estimatedPayoutMax: 528,
    durationDays: 180,
    backingAsset: 'Gold',
    riskLevel: 'Low–Moderate',
    managementFeePercent: 0.75,
    lockInTerms: '180-day cycle; early exit allowed after 30 days with a 1.5% administrative fee.',
    riskDisclosure:
      'Returns are variable and linked to 24K physical gold spot market pricing. Returns are not guaranteed.',
    conditions: [
      'Minimum participation unit: ৳500 per allocation',
      '0.75% annual vault custody & management fee included in net estimate',
      'Principal & realized return settled to wallet upon cycle maturity',
    ],
    image: '/assets/crops/plan_gold.png',
    popular: true,
    description: 'Accessible fractional participation backed by audited 24K physical gold bullion reserves.',
  },
  {
    id: 'villa-growth',
    title: 'Residential Yield Pool',
    investAmount: 1000,
    estimatedAnnualReturn: '10%–14% p.a.',
    estimatedPayoutMin: 1050,
    estimatedPayoutMax: 1070,
    durationDays: 180,
    backingAsset: 'Flat',
    riskLevel: 'Moderate',
    managementFeePercent: 1.0,
    lockInTerms: '180-day rental lease cycle; early redemption subject to 2% liquidity fee.',
    riskDisclosure:
      'Yields depend on apartment occupancy rates and rental collection. Capital and returns are subject to real estate market risk.',
    conditions: [
      'Minimum participation unit: ৳1,000 per share',
      '1.0% annual property administration & maintenance fee',
      'Distributions reflect actual net rental cashflow after expenses',
    ],
    image: '/assets/crops/plan_house.png',
    description: 'Fractional participation in rental-generating residential apartments and urban villas.',
  },
  {
    id: 'quick-silver',
    title: 'Micro Silver Reserve',
    investAmount: 300,
    estimatedAnnualReturn: '6.5%–9.5% p.a.',
    estimatedPayoutMin: 305,
    estimatedPayoutMax: 308,
    durationDays: 90,
    backingAsset: 'Silver',
    riskLevel: 'Low–Moderate',
    managementFeePercent: 0.75,
    lockInTerms: '90-day starter cycle; early exit allowed after 15 days with a 1.25% administrative fee.',
    riskDisclosure:
      'Silver spot pricing fluctuates with bullion and industrial market demand. Returns are variable and not guaranteed.',
    conditions: [
      'Entry-level participation unit: ৳300',
      '0.75% annual insured depository & custody fee',
      'Short 90-day holding window settled at maturity',
    ],
    image: '/assets/crops/asset_silver.png',
    description: 'Short-duration micro participation backed by 999 fine silver bullion bars.',
  },
  {
    id: 'silver-shield',
    title: 'Silver Bullion Pool',
    investAmount: 2500,
    estimatedAnnualReturn: '7%–12% p.a.',
    estimatedPayoutMin: 2630,
    estimatedPayoutMax: 2720,
    durationDays: 270,
    backingAsset: 'Silver',
    riskLevel: 'Moderate',
    managementFeePercent: 0.85,
    lockInTerms: '270-day term; early exit carries a 1.5% settlement fee.',
    riskDisclosure:
      'Silver commodity prices experience higher short-term volatility than gold. Past performance does not guarantee future returns.',
    conditions: [
      'Minimum participation unit: ৳2,500',
      '0.85% insured depository & audit fee',
      'Settled in BDT based on prevailing market bullion valuation',
    ],
    image: '/assets/crops/asset_silver.png',
    description: 'Industrial and precious metal commodity pool backed by 999 fine silver ingots.',
  },
  {
    id: 'agro-land',
    title: 'Agro & Land Lease Pool',
    investAmount: 5000,
    estimatedAnnualReturn: '11%–16% p.a.',
    estimatedPayoutMin: 5550,
    estimatedPayoutMax: 5800,
    durationDays: 365,
    backingAsset: 'Land',
    riskLevel: 'Moderate–High',
    managementFeePercent: 1.25,
    lockInTerms: '365-day seasonal holding term; early exit available quarterly.',
    riskDisclosure:
      'Agricultural yield and land valuation fluctuate with seasonal harvests and regional demand. Capital is at risk.',
    conditions: [
      'Minimum participation unit: ৳5,000',
      '1.25% land trust management & legal audit fee',
      'Verified mutation & deed registry available in Asset Info',
    ],
    image: '/assets/crops/asset_land.png',
    description: 'Longer-term participation in leased agricultural corridors and developing land plots.',
  },
  {
    id: 'metro-flat',
    title: 'Metro Apartment Trust',
    investAmount: 10000,
    estimatedAnnualReturn: '10%–13.5% p.a.',
    estimatedPayoutMin: 11000,
    estimatedPayoutMax: 11350,
    durationDays: 365,
    backingAsset: 'Flat',
    riskLevel: 'Moderate',
    managementFeePercent: 1.0,
    lockInTerms: '12-month lease cycle; 30-day advance notice required for early redemption.',
    riskDisclosure:
      'Real estate values and tenant occupancy can vary. Projected yields are non-guaranteed estimates.',
    conditions: [
      'Minimum participation unit: ৳10,000',
      '1.0% annual asset servicing & insurance coverage',
      'Quarterly rental yield statements issued to your ledger',
    ],
    image: '/assets/crops/asset_flat.png',
    description: 'Diversified residential flat portfolio across prime Dhaka and Chattogram neighborhoods.',
  },
  {
    id: 'heritage-land',
    title: 'Suburban Land Syndicate',
    investAmount: 15000,
    estimatedAnnualReturn: '11.5%–16.5% p.a.',
    estimatedPayoutMin: 16725,
    estimatedPayoutMax: 17475,
    durationDays: 365,
    backingAsset: 'Land',
    riskLevel: 'Moderate–High',
    managementFeePercent: 1.2,
    lockInTerms: '365-day land holding cycle; quarterly early-redemption review available.',
    riskDisclosure:
      'Land liquidity and valuation depend on regional development and demand. Returns are market-dependent and not guaranteed.',
    conditions: [
      'Minimum participation unit: ৳15,000',
      '1.2% annual legal compliance & land administration fee',
      'Quarterly appraisal & boundary audit summaries',
    ],
    image: '/assets/crops/asset_land.png',
    popular: true,
    description: 'Growth-oriented land plot allocation positioned along expanding peri-urban corridors.',
  },
  {
    id: 'sovereign-gold',
    title: 'Long-Term Gold Custody',
    investAmount: 25000,
    estimatedAnnualReturn: '9%–12.5% p.a.',
    estimatedPayoutMin: 27250,
    estimatedPayoutMax: 28125,
    durationDays: 365,
    backingAsset: 'Gold',
    riskLevel: 'Low–Moderate',
    managementFeePercent: 0.65,
    lockInTerms: '365-day term; reduced 0.65% custody fee for larger holdings.',
    riskDisclosure:
      'Gold prices depend on international bullion benchmarks and currency rates. Returns are not fixed or guaranteed.',
    conditions: [
      'Minimum participation unit: ৳25,000',
      '0.65% annual insured vault custody fee',
      'Quarterly independent weight & purity verification report',
    ],
    image: '/assets/crops/asset_gold.png',
    description: 'Capital-preservation focused gold bullion holding with lowered institutional custody fees.',
  },
  {
    id: 'premier-flat',
    title: 'Premier Flat & Suite Pool',
    investAmount: 50000,
    estimatedAnnualReturn: '11%–15% p.a.',
    estimatedPayoutMin: 55500,
    estimatedPayoutMax: 57500,
    durationDays: 365,
    backingAsset: 'Flat',
    riskLevel: 'Moderate',
    managementFeePercent: 0.9,
    lockInTerms: '365-day commercial & residential lease term; 30-day exit notice window.',
    riskDisclosure:
      'Net yields fluctuate based on tenant occupancy, upkeep costs, and rental demand. Capital is subject to market risk.',
    conditions: [
      'Minimum participation unit: ৳50,000',
      '0.90% annual property administration & servicing fee',
      'Priority allocation to multi-tenant residential suites',
    ],
    image: '/assets/crops/plan_house.png',
    description: 'High-tier residential & serviced apartment pool targeting steady rental cashflow.',
  },
  {
    id: 'royal-bullion',
    title: 'Institutional Gold Vault',
    investAmount: 100000,
    estimatedAnnualReturn: '10%–13.5% p.a.',
    estimatedPayoutMin: 115000,
    estimatedPayoutMax: 120250,
    durationDays: 540,
    backingAsset: 'Gold',
    riskLevel: 'Low–Moderate',
    managementFeePercent: 0.55,
    lockInTerms: '540-day reserve cycle with discounted 0.55% annual vault custody fee.',
    riskDisclosure:
      'Bullion valuations vary with international gold spot prices and FX movements. Returns are variable estimates.',
    conditions: [
      'Minimum participation unit: ৳100,000',
      '0.55% reduced annual institutional vault custody fee',
      'Semi-annual independent reserve audit confirmation',
    ],
    image: '/assets/crops/plan_gold.png',
    description: 'Flagship multi-quarter gold bullion reserve engineered for lower fee drag.',
  },
];

export const ASSETS_DATA: AssetInfo[] = [
  {
    id: 'gold',
    name: 'Gold',
    image: '/assets/crops/asset_gold.png',
    allocationPercent: 34,
    historicalAnnualRange: '8.0% – 12.5% p.a.',
    riskProfile: 'Low–Moderate',
    valuationBasis: 'Prevailing 24K physical bullion market benchmark',
    liquidityProfile: '180–365 day cycle · Early exit after 30 days (1.5% fee)',
    summary: 'Fractional participation pools referencing 24K physical gold bullion categories as a long-term inflation hedge.',
    highlights: [
      'Market-linked pricing without guaranteed fixed return promises',
      'Disclosed 0.65%–0.75% annual custody & vault administration fee',
      'Full risk and lock-in terms shown before every subscription',
    ],
    riskNote: 'Gold spot prices fluctuate with global commodity markets and BDT exchange rates. Capital is at risk.',
  },
  {
    id: 'silver',
    name: 'Silver',
    image: '/assets/crops/asset_silver.png',
    allocationPercent: 21,
    historicalAnnualRange: '7.0% – 12.0% p.a.',
    riskProfile: 'Moderate',
    valuationBasis: 'Fine 999 silver commodity valuation benchmark',
    liquidityProfile: '270-day cycle · Early exit carries 1.5% settlement fee',
    summary: 'Commodity allocation pool referencing fine 999 silver categories combining bullion value with industrial demand exposure.',
    highlights: [
      '0.85% annual depository & insurance administration fee',
      'Settled in BDT at cycle maturity based on realized valuation',
      'Clear early-exit fee and lock-in schedule',
    ],
    riskNote: 'Silver tends to have higher price volatility than gold over short holding periods. Past range does not guarantee future payout.',
  },
  {
    id: 'land',
    name: 'Land',
    image: '/assets/crops/asset_land.png',
    allocationPercent: 25,
    historicalAnnualRange: '11.0% – 16.0% p.a.',
    riskProfile: 'Moderate–High',
    valuationBasis: 'Periodic land lease revenue & regional appraisal',
    liquidityProfile: '365-day seasonal cycle · Quarterly exit notice window',
    summary: 'Real-asset category referencing agricultural lease corridors and developing land plots with longer holding horizons.',
    highlights: [
      '1.25% annual land administration & legal compliance fee',
      'Distributions depend on realized seasonal lease collection',
      'Written title & risk disclosures reviewed prior to allocation',
    ],
    riskNote: 'Land holdings are less liquid than bullion and carry seasonal harvest, valuation, and regional market risks.',
  },
  {
    id: 'flat',
    name: 'Flat',
    image: '/assets/crops/asset_flat.png',
    allocationPercent: 20,
    historicalAnnualRange: '10.0% – 14.0% p.a.',
    riskProfile: 'Moderate',
    valuationBasis: 'Net residential rental cashflow & property assessment',
    liquidityProfile: '180–365 day lease cycle · Early exit subject to notice & 2% fee',
    summary: 'Residential property pool category referencing completed apartment rentals after upkeep and insurance reserves.',
    highlights: [
      '1.0% annual property administration & servicing fee',
      'Payouts reflect net rental performance after maintenance costs',
      'Non-guaranteed projections subject to occupancy conditions',
    ],
    riskNote: 'Rental yields depend on tenant occupancy, upkeep costs, and local housing market conditions.',
  },
];
