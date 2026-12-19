import {
  AirVent,
  Award,
  Armchair,
  Bath,
  BedDouble,
  Bus,
  Clock,
  Coffee,
  CookingPot,
  Droplets,
  Dumbbell,
  Fence,
  Flower2,
  Gift,
  LockKeyhole,
  type LucideIcon,
  Maximize2,
  Mountain,
  Plane,
  Puzzle,
  Shirt,
  Tag,
  ShowerHead,
  Sprout,
  Tv,
  Users,
  UtensilsCrossed,
  Waves,
  Wifi,
  Wind,
  Wine,
  GlassWater,
} from "lucide-react";

/** One icon set, 1.5px stroke, everywhere (20.5). Keys come from the API. */
export const amenityIcons: Record<string, LucideIcon> = {
  wifi: Wifi,
  air_conditioning: AirVent,
  smart_tv: Tv,
  safe: LockKeyhole,
  coffee_tea: Coffee,
  minibar: Wine,
  bathtub: Bath,
  rain_shower: ShowerHead,
  hair_dryer: Wind,
  bathrobe: Shirt,
  terrace: Sprout,
  balcony: Fence,
  living_room: Armchair,
  kitchenette: CookingPot,
  private_pool: Waves,
  outdoor_shower: Droplets,
};

export const facilityIcons: Record<string, LucideIcon> = {
  infinity_pool: Waves,
  spa: Flower2,
  fitness: Dumbbell,
  kids_club: Puzzle,
  beach_shuttle: Bus,
  airport_transfer: Plane,
};

/** Offer perks, keyed by the API's perk key; unknown keys fall back to a gift. */
export const perkIcons: Record<string, LucideIcon> = {
  upgrade: BedDouble,
  breakfast: UtensilsCrossed,
  spa_credit: Flower2,
  best_rate: Award,
  welcome_drink: GlassWater,
  late_checkout: Clock,
  save: Tag,
};

export const perkIcon = (key?: string): LucideIcon => (key && perkIcons[key]) || Gift;

export const factIcons = { size: Maximize2, view: Mountain, bed: BedDouble, guests: Users };

export const STROKE = 1.5;
