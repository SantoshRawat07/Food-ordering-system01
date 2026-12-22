import {
  Coffee, CupSoda, Leaf, Milk, Citrus, Cherry, Egg, Wheat, Cookie, Croissant, Utensils, Pizza,
  Salad, Soup, Sandwich, Cake, IceCreamCone, GlassWater, type LucideIcon,
} from 'lucide-react';

const MAP: Record<string, LucideIcon> = {
  coffee: Coffee, cup: CupSoda, leaf: Leaf, milk: Milk, citrus: Citrus, cherry: Cherry, egg: Egg,
  wheat: Wheat, cookie: Cookie, croissant: Croissant, utensils: Utensils, pizza: Pizza, salad: Salad,
  soup: Soup, sandwich: Sandwich, cake: Cake, icecream: IceCreamCone, glass: GlassWater,
};

export function FoodIcon({ name, className }: { name: string; className?: string }) {
  const Icon = MAP[name] || Utensils;
  return <Icon className={className} aria-hidden />;
}
