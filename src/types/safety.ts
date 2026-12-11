import type { IncidentCategory } from './incident';

export type DisasterGuideId =
  | 'flood'
  | 'collapse'
  | 'fire'
  | 'trapped'
  | 'medical'
  | 'cyclone'
  | 'landslide'
  | 'utility'
  | 'supply';

export interface DisasterSafetyGuide {
  id: DisasterGuideId;
  matchedCategories: IncidentCategory[];
  title: string;
  subtitle: string;
  riskLevel: 'EXTREME' | 'HIGH' | 'CRITICAL';
  immediate60Seconds: string[];
  dos: string[];
  donts: string[];
  ifTrappedSteps: string[];
  survivalKitChecklist: string[];
  helplines: string[];
}
