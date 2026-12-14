import type { ProductTransparency } from "@/types/product";

/**
 * Sample product transparency data. Shaped so it can be swapped for an API response
 * (e.g. `await fetch("/api/transparency/RB-1212-07").then(r => r.json())`).
 */
export const productTransparency: ProductTransparency = {
  producer: {
    name: "Abdul Karim",
    farm: "Karim Agro Farm",
    avatar: "/avatars/abdul-karim.svg",
    bio: "Third-generation grower on the silt-rich char lands of Rangabali. Abdul rotates watermelon with mung bean to keep the soil alive, uses compost from his own cattle, and irrigates from the tidal canals that border his fields.",
    yearsFarming: 18,
    verified: true,
    location: "Char Montaz, Rangabali, Patuakhali",
    memberSince: "2021",
    harvestsVerified: 46,
    phone: "+8801700000000",
    farmPhoto: "/farm.svg",
  },
  product: {
    name: "Rangabali Sweet Watermelon",
    description:
      "Crisp, deep-red flesh grown in the coastal char soil of Patuakhali. Picked at full ripeness and never ripened with chemicals.",
    minOrder: "1 pc",
    weightRange: "6–8 kg",
    batchId: "RB-1212-07",
    variety: "Coastal Sweet",
    // modelUrl: "/models/watermelon.glb",
  },
  qcInspectors: [
    {
      id: "qc-nasrin",
      name: "Nasrin Akter",
      role: "Senior QC Inspector",
      avatar: "/avatars/nasrin-akter.svg",
      checked: "Sweetness (Brix)",
      score: 9.2,
      date: "2026-12-12T09:10:00+06:00",
      note: "Refractometer: 11.5° Brix at the heart, 9.8° near the rind.",
    },
    {
      id: "qc-tanvir",
      name: "Tanvir Hasan",
      role: "Freshness Analyst",
      avatar: "/avatars/tanvir-hasan.svg",
      checked: "Freshness & firmness",
      score: 9.0,
      date: "2026-12-12T09:40:00+06:00",
      note: "Firm rind, clean hollow-free tap test, no bruising or soft spots.",
    },
    {
      id: "qc-farhana",
      name: "Farhana Rahman",
      role: "Food Safety Officer",
      avatar: "/avatars/farhana-rahman.svg",
      checked: "Pesticide safety",
      score: 9.1,
      date: "2026-12-12T10:15:00+06:00",
      note: "Rapid residue screen: below detection limit for 32 compounds.",
    },
  ],
  harvestedAt: "2026-12-12T06:30:00+06:00",
  // Demo: always show the harvest as yesterday at 6:30 AM.
  harvestedDaysAgo: 1,
  origin: {
    place: "Rangabali",
    district: "Patuakhali",
    division: "Barishal",
    country: "Bangladesh",
    lat: 21.9606,
    lng: 90.4318,
    availableIn: ["Dhaka", "Chattogram", "Khulna"],
  },
  productionType: {
    type: "Organic",
    certified: true,
    certificateId: "ORG-BD-2026-1187",
    notes: ["No chemical fertilizer", "Natural irrigation"],
  },
  hotspots: [
    {
      id: "brix",
      position: [0.35, 0.55, 0.64],
      title: "Sweetness 11.5° Brix",
      detail: "Measured at the heart with a digital refractometer. Anything above 10° is considered very sweet.",
    },
    {
      id: "rind",
      position: [-0.61, 0.36, 0.61],
      title: "Rind: thin & firm",
      detail: "About 1 cm thick, with no cracks. A firm rind keeps the flesh crisp during transport.",
    },
    {
      id: "wax",
      position: [0.71, -0.3, 0.56],
      title: "No wax coating",
      detail: "The natural bloom is left on the skin. No shine wax, no dyes, no ripening agents.",
    },
    {
      id: "harvest",
      position: [-0.86, 0.3, 0.35],
      title: "Harvested 12 Dec",
      detail: "Cut by hand at 6:30 AM, once the tendril by the stem had dried. That is the sign of field ripeness.",
    },
  ],
};
