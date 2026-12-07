import React from 'react';
import { Flame, CookingPot, CupSoda, Coffee, Croissant } from 'lucide-react';
import { Station } from '../types';

export interface StationMeta {
  id: Station;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

export const STATIONS: StationMeta[] = [
  { id: 'bar', label: 'Bar Kopi', icon: Coffee },
  { id: 'cold', label: 'Minuman Dingin', icon: CupSoda },
  { id: 'pastry', label: 'Pastry', icon: Croissant },
  { id: 'fry', label: 'Camilan', icon: CookingPot },
  { id: 'grill', label: 'Dapur', icon: Flame },
];

export function stationLabel(station: Station): string {
  const found = STATIONS.find((s) => s.id === station);
  return found ? found.label : station;
}

export function stationMeta(station: Station): StationMeta {
  return STATIONS.find((s) => s.id === station) || STATIONS[0];
}
