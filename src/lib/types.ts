export type Brewery = {
  id: string;
  slug: string;
  name: string;
  city: string;
  description: string;
  image_url: string;
  website: string | null;
  founded: number | null;
  sort: number;
};

export type Beer = {
  id: string;
  slug: string;
  name: string;
  brewery_id: string;
  style: string;
  flavors: string[];
  abv: number;
  ibu: number;
  price_eur: number;
  volume_ml: number;
  description: string;
  image_url: string;
  on_tap: boolean;
  available: boolean;
  featured: boolean;
  sort: number;
};

export type BeerWithBrewery = Beer & { brewery: Pick<Brewery, "id" | "slug" | "name" | "city"> | null };

export type BarEvent = {
  id: string;
  slug: string;
  title: string;
  starts_at: string;
  description: string;
  image_url: string;
  price_note: string;
  capacity: number | null;
  seats_left: number | null;
  published: boolean;
};

export type ReservationStatus = "new" | "confirmed" | "cancelled";

export type Reservation = {
  id: string;
  name: string;
  phone: string;
  email: string | null;
  date: string;
  time: string;
  guests: number;
  note: string | null;
  event_id: string | null;
  status: ReservationStatus;
  created_at: string;
};

export type KegPackage = {
  id: string;
  name: string;
  volume_l: number;
  price_eur: number;
  deposit_eur: number;
  servings: number;
  description: string;
  includes: string[];
  image_url: string;
  sort: number;
  active: boolean;
};

export type KegRequestStatus = "new" | "confirmed" | "delivered" | "returned" | "cancelled";

export type KegRequest = {
  id: string;
  name: string;
  phone: string;
  email: string | null;
  event_date: string;
  package_id: string;
  quantity: number;
  beer_preference: string | null;
  delivery: boolean;
  address: string | null;
  note: string | null;
  status: KegRequestStatus;
  created_at: string;
};

export type GalleryCategory = "events" | "bar" | "beers";

export type GalleryItem = {
  id: string;
  kind: "photo" | "video";
  url: string;
  poster_url: string | null;
  alt: string;
  category: GalleryCategory;
  sort: number;
  published: boolean;
};

export type ContactMessage = {
  id: string;
  email: string;
  message: string;
  handled: boolean;
  created_at: string;
};

export type Settings = {
  name: string;
  tagline: string;
  address: string;
  address_note: string;
  city: string;
  phone: string;
  email: string;
  hours: string;
  hours_note: string;
  instagram: string;
  map_query: string;
  hero_video_url: string | null;
  about: string;
  founded: number;
};

export type InstagramPost = {
  id: string;
  image: string;
  permalink: string;
  caption: string;
  isVideo: boolean;
};
