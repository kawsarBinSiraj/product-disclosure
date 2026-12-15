export type Vec3 = [number, number, number];

export interface Producer {
  name: string;
  farm: string;
  /** Image URL (local path or remote). */
  avatar: string;
  bio: string;
  yearsFarming: number;
  verified: boolean;
  location?: string;
  memberSince?: string;
  harvestsVerified?: number;
  phone?: string;
  farmPhoto?: string;
}

export interface ProductInfo {
  name: string;
  description: string;
  minOrder: string;
  weightRange: string;
  /**
   * Optional GLB/GLTF model. When missing (or it fails to load), a procedural model is rendered.
   * Models with `Half_Stem` / `Half_Blossom` nodes can be sliced open.
   */
  modelUrl?: string;
  batchId?: string;
  variety?: string;
}

export interface QCInspector {
  id: string;
  name: string;
  role: string;
  avatar: string;
  /** What this inspector checked, e.g. "Sweetness (Brix)". */
  checked: string;
  /** Score out of 10. */
  score: number;
  /** ISO datetime of the inspection. */
  date: string;
  note?: string;
}

export interface Origin {
  place: string;
  district: string;
  division?: string;
  country: string;
  lat: number;
  lng: number;
  availableIn: string[];
}

export type ProductionKind = "Organic" | "Conventional" | "Hydroponic";

export interface ProductionType {
  type: ProductionKind;
  certified: boolean;
  certificateId?: string;
  notes: string[];
}

export interface Hotspot {
  id: string;
  /** Position in viewer world space (the model spans roughly -1..1 on X). */
  position: Vec3;
  title: string;
  detail: string;
}

export interface ProductDisclosure {
  producer: Producer;
  product: ProductInfo;
  qcInspectors: QCInspector[];
  /** ISO datetime with offset. */
  harvestedAt: string;
  /**
   * Demo only: when set, the shown harvest date rolls to this many days
   * before today (Bangladesh time), keeping harvestedAt's time of day.
   */
  harvestedDaysAgo?: number;
  origin: Origin;
  productionType: ProductionType;
  hotspots: Hotspot[];
}
