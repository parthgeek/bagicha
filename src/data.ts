export type CategoryId =
  | 'leafy'
  | 'daily'
  | 'roots'
  | 'exotic'
  | 'herbs'
  | 'fruits'
  | 'dairy';

export interface Category {
  id: CategoryId;
  name: string;
  image: string;
  tint: string;
}

export interface Product {
  id: string;
  name: string;
  local: string;
  unit: string;
  price: number;
  mrp: number;
  image: string;
  category: CategoryId;
  farm: string;
  harvested: string;
  rating: number;
  tag?: string;
}

const img = (n: string) => `/products/${n}.webp`;

export const STORE = {
  name: 'Bagicha Farm Store',
  area: 'Baner, Pune',
  distanceKm: 1.8,
  eta: 14,
};

export const ADDRESS = {
  label: 'Home',
  line: 'B-1204, Green Valley Apts, Baner Road',
  city: 'Pune 411045',
};

export const categories: Category[] = [
  { id: 'leafy', name: 'Leafy Greens', image: img('spinach'), tint: '#E3F3E1' },
  { id: 'daily', name: 'Daily Veggies', image: img('tomato'), tint: '#FDECE4' },
  { id: 'roots', name: 'Roots & Tubers', image: img('carrot'), tint: '#FFF1DC' },
  { id: 'exotic', name: 'Exotic Picks', image: img('broccoli'), tint: '#E4F1E8' },
  { id: 'herbs', name: 'Herbs & Seasoning', image: img('coriander'), tint: '#EAF5DD' },
  { id: 'fruits', name: 'Seasonal Fruits', image: img('mango'), tint: '#FFF4D6' },
  { id: 'dairy', name: 'Farm Dairy & Eggs', image: img('milk'), tint: '#EEF2F6' },
];

export const products: Product[] = [
  { id: 'tomato', name: 'Desi Tomato', local: 'Tamatar', unit: '500 g', price: 32, mrp: 40, image: img('tomato'), category: 'daily', farm: 'Kale Farms, Nashik', harvested: '5:40 AM today', rating: 4.8, tag: 'Bestseller' },
  { id: 'spinach', name: 'Organic Spinach', local: 'Palak', unit: '1 bunch (250 g)', price: 25, mrp: 30, image: img('spinach'), category: 'leafy', farm: 'Bagicha Home Farm', harvested: '6:10 AM today', rating: 4.7 },
  { id: 'carrot', name: 'Orange Carrot', local: 'Gajar', unit: '500 g', price: 38, mrp: 48, image: img('carrot'), category: 'roots', farm: 'Shinde Organics, Junnar', harvested: 'Yesterday', rating: 4.6 },
  { id: 'potato', name: 'Farm Potato', local: 'Aloo', unit: '1 kg', price: 42, mrp: 50, image: img('potato'), category: 'roots', farm: 'Pawar Farms, Manchar', harvested: 'Yesterday', rating: 4.5 },
  { id: 'onion', name: 'Red Onion', local: 'Pyaaz', unit: '1 kg', price: 46, mrp: 56, image: img('onion'), category: 'roots', farm: 'Lasalgaon Co-op', harvested: '2 days ago', rating: 4.6, tag: 'Bestseller' },
  { id: 'cucumber', name: 'Green Cucumber', local: 'Kheera', unit: '500 g', price: 28, mrp: 35, image: img('cucumber'), category: 'daily', farm: 'Bagicha Home Farm', harvested: '6:25 AM today', rating: 4.7 },
  { id: 'capsicum', name: 'Green Capsicum', local: 'Shimla Mirch', unit: '250 g', price: 30, mrp: 38, image: img('capsicum'), category: 'daily', farm: 'Kale Farms, Nashik', harvested: '5:55 AM today', rating: 4.6 },
  { id: 'cauliflower', name: 'Cauliflower', local: 'Phool Gobhi', unit: '1 pc (~500 g)', price: 36, mrp: 45, image: img('cauliflower'), category: 'daily', farm: 'Shinde Organics, Junnar', harvested: 'Today', rating: 4.5 },
  { id: 'broccoli', name: 'Broccoli', local: 'Hari Gobhi', unit: '1 pc (~300 g)', price: 79, mrp: 99, image: img('broccoli'), category: 'exotic', farm: 'Bagicha Polyhouse', harvested: '6:00 AM today', rating: 4.8, tag: 'Exotic' },
  { id: 'okra', name: 'Tender Okra', local: 'Bhindi', unit: '250 g', price: 24, mrp: 30, image: img('okra'), category: 'daily', farm: 'Bagicha Home Farm', harvested: '6:15 AM today', rating: 4.7 },
  { id: 'brinjal', name: 'Purple Brinjal', local: 'Baingan', unit: '500 g', price: 34, mrp: 42, image: img('brinjal'), category: 'daily', farm: 'Pawar Farms, Manchar', harvested: 'Today', rating: 4.4 },
  { id: 'coriander', name: 'Fresh Coriander', local: 'Dhaniya', unit: '1 bunch (100 g)', price: 15, mrp: 20, image: img('coriander'), category: 'herbs', farm: 'Bagicha Home Farm', harvested: '6:30 AM today', rating: 4.9, tag: 'Bestseller' },
  { id: 'ginger', name: 'Organic Ginger', local: 'Adrak', unit: '100 g', price: 18, mrp: 24, image: img('ginger'), category: 'herbs', farm: 'Kerala Spice Co-op', harvested: '3 days ago', rating: 4.6 },
  { id: 'garlic', name: 'Desi Garlic', local: 'Lehsun', unit: '100 g', price: 22, mrp: 28, image: img('garlic'), category: 'herbs', farm: 'Mandsaur Farms', harvested: '4 days ago', rating: 4.5 },
  { id: 'chilli', name: 'Green Chilli', local: 'Hari Mirch', unit: '100 g', price: 10, mrp: 14, image: img('chilli'), category: 'herbs', farm: 'Bagicha Home Farm', harvested: '6:20 AM today', rating: 4.6 },
  { id: 'lemon', name: 'Juicy Lemon', local: 'Nimbu', unit: '4 pcs', price: 20, mrp: 25, image: img('lemon'), category: 'herbs', farm: 'Kale Farms, Nashik', harvested: 'Yesterday', rating: 4.7 },
  { id: 'lauki', name: 'Bottle Gourd', local: 'Lauki', unit: '1 pc (~700 g)', price: 29, mrp: 36, image: img('lauki'), category: 'daily', farm: 'Pawar Farms, Manchar', harvested: 'Today', rating: 4.4 },
  { id: 'corn', name: 'Sweet Corn', local: 'Bhutta', unit: '2 pcs', price: 40, mrp: 50, image: img('corn'), category: 'exotic', farm: 'Bagicha Polyhouse', harvested: '5:50 AM today', rating: 4.7 },
  { id: 'microgreens', name: 'Mixed Microgreens', local: 'Living greens', unit: '50 g box', price: 99, mrp: 129, image: img('microgreens'), category: 'exotic', farm: 'Bagicha Polyhouse', harvested: 'Cut on order', rating: 4.9, tag: 'New' },
  { id: 'banana', name: 'Robusta Banana', local: 'Kela', unit: '6 pcs', price: 45, mrp: 55, image: img('banana'), category: 'fruits', farm: 'Jalgaon Farms', harvested: 'Ripened naturally', rating: 4.6 },
  { id: 'apple', name: 'Shimla Apple', local: 'Seb', unit: '4 pcs (~600 g)', price: 149, mrp: 180, image: img('apple'), category: 'fruits', farm: 'Kotgarh Orchards', harvested: 'This week', rating: 4.5 },
  { id: 'mango', name: 'Alphonso Mango', local: 'Hapus', unit: '3 pcs', price: 249, mrp: 320, image: img('mango'), category: 'fruits', farm: 'Devgad Orchards', harvested: 'Carbide-free', rating: 4.9, tag: 'Seasonal' },
  { id: 'pomegranate', name: 'Bhagwa Pomegranate', local: 'Anaar', unit: '2 pcs', price: 119, mrp: 150, image: img('pomegranate'), category: 'fruits', farm: 'Solapur Farms', harvested: 'This week', rating: 4.7 },
  { id: 'paneer', name: 'Fresh Malai Paneer', local: 'Paneer', unit: '200 g', price: 95, mrp: 110, image: img('paneer'), category: 'dairy', farm: 'Bagicha Dairy', harvested: 'Made this morning', rating: 4.8 },
  { id: 'milk', name: 'A2 Desi Cow Milk', local: 'Doodh', unit: '1 L glass bottle', price: 89, mrp: 99, image: img('milk'), category: 'dairy', farm: 'Bagicha Dairy', harvested: 'Milked 4 AM', rating: 4.9, tag: 'Bestseller' },
  { id: 'eggs', name: 'Free-range Brown Eggs', local: 'Ande', unit: '6 pcs', price: 72, mrp: 84, image: img('eggs'), category: 'dairy', farm: 'Mulshi Poultry', harvested: 'Collected today', rating: 4.7 },
  { id: 'honey', name: 'Raw Forest Honey', local: 'Shahad', unit: '250 g jar', price: 199, mrp: 249, image: img('honey'), category: 'dairy', farm: 'Western Ghats Co-op', harvested: 'Unprocessed', rating: 4.8 },
];

export const byId = Object.fromEntries(products.map((p) => [p.id, p])) as Record<string, Product>;

export const rails: { title: string; sub: string; ids: string[] }[] = [
  { title: 'Harvested this morning', sub: 'Picked before sunrise, at your door by breakfast', ids: ['spinach', 'tomato', 'okra', 'cucumber', 'coriander', 'capsicum', 'chilli'] },
  { title: 'Seasonal fruits', sub: 'Naturally ripened, never carbide', ids: ['mango', 'banana', 'pomegranate', 'apple'] },
  { title: 'Farm dairy & eggs', sub: 'From our own dairy, 18 km away', ids: ['milk', 'paneer', 'eggs', 'honey'] },
];

export const coupons = [
  { code: 'FRESH50', title: 'Flat ₹50 off', desc: 'On orders above ₹299', min: 299, off: 50 },
  { code: 'FIRSTHARVEST', title: '20% off first order', desc: 'Up to ₹100 · new users', min: 0, off: 0 },
];

export const pastOrders = [
  { id: 'BG-20481', date: '1 Dec, 7:42 AM', items: ['spinach', 'tomato', 'milk', 'eggs'], total: 268, status: 'Delivered in 13 min' },
  { id: 'BG-20377', date: '28 Nov, 6:15 PM', items: ['mango', 'paneer', 'coriander'], total: 359, status: 'Delivered in 16 min' },
  { id: 'BG-20211', date: '24 Nov, 8:03 AM', items: ['onion', 'potato', 'ginger', 'garlic', 'chilli'], total: 158, status: 'Delivered in 11 min' },
];
