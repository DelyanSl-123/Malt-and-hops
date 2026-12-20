import { TAGS_LIST } from "./tags";
import type { Area } from "../roles";

export type FieldType = "text" | "textarea" | "number" | "boolean" | "select" | "tags" | "image" | "datetime" | "date" | "slug" | "brewery";

export type Field = {
  name: string;
  label: string;
  type: FieldType;
  required?: boolean;
  min?: number;
  max?: number;
  step?: number;
  maxLength?: number;
  options?: { value: string; label: string }[];
  help?: string;
  /** Field the slug is generated from when left empty. */
  from?: string;
  /** Takes the full row width in the form. */
  wide?: boolean;
};

export type Column = { name: string; label: string; kind?: "image" | "bool" | "price" | "datetime" | "date" | "brewery" | "text" };

export type ResourceConfig = {
  key: ResourceKey;
  table: string;
  area: Area;
  title: string;
  singular: string;
  tags: (typeof TAGS_LIST)[number][];
  fields: Field[];
  columns: Column[];
  order: { column: string; ascending: boolean }[];
};

export type ResourceKey = "beers" | "breweries" | "events" | "gallery" | "reviews" | "keg-packages";

const image: Field = { name: "image_url", label: "Снимка", type: "image", required: true, wide: true, help: "Качи файл (JPG, PNG, WebP до 10 MB) или въведи път към вече качена снимка." };
const sort: Field = { name: "sort", label: "Подредба", type: "number", min: 0, max: 9999, step: 1, help: "По-малкото число е по-напред." };

export const RESOURCES: Record<ResourceKey, ResourceConfig> = {
  beers: {
    key: "beers",
    table: "beers",
    area: "beers",
    title: "Бири",
    singular: "бира",
    tags: ["beers"],
    order: [{ column: "sort", ascending: true }, { column: "name", ascending: true }],
    columns: [
      { name: "image_url", label: "", kind: "image" },
      { name: "name", label: "Име" },
      { name: "brewery_id", label: "Пивоварна", kind: "brewery" },
      { name: "style", label: "Стил" },
      { name: "price_eur", label: "Цена", kind: "price" },
      { name: "on_tap", label: "На кран", kind: "bool" },
      { name: "available", label: "Налична", kind: "bool" },
    ],
    fields: [
      { name: "name", label: "Име", type: "text", required: true, maxLength: 80 },
      { name: "slug", label: "Адрес (slug)", type: "slug", from: "name", help: "Оставѝ празно за автоматичен." },
      { name: "brewery_id", label: "Пивоварна", type: "brewery", required: true },
      { name: "style", label: "Стил", type: "text", required: true, maxLength: 40, help: "Напр. IPA, Стаут, Сауър, Лагер, Пшенична, Портър, Пилзнер." },
      { name: "abv", label: "Алкохол (ABV %)", type: "number", required: true, min: 0, max: 70, step: 0.1 },
      { name: "ibu", label: "Горчивина (IBU)", type: "number", required: true, min: 0, max: 150, step: 1 },
      { name: "price_eur", label: "Цена (€)", type: "number", required: true, min: 0, max: 999, step: 0.01 },
      { name: "volume_ml", label: "Количество (мл)", type: "number", required: true, min: 50, max: 5000, step: 10 },
      { name: "flavors", label: "Вкусове", type: "tags", help: "Разделени със запетая: цитрус, бор, горчиво", wide: true },
      { name: "description", label: "Описание", type: "textarea", maxLength: 600, wide: true },
      image,
      { name: "on_tap", label: "На кран (иначе бутилка)", type: "boolean" },
      { name: "available", label: "Налична (показва се в менюто)", type: "boolean" },
      { name: "featured", label: "В „Топ на седмицата“", type: "boolean" },
      sort,
    ],
  },
  breweries: {
    key: "breweries",
    table: "breweries",
    area: "breweries",
    title: "Пивоварни",
    singular: "пивоварна",
    tags: ["breweries", "beers"],
    order: [{ column: "sort", ascending: true }, { column: "name", ascending: true }],
    columns: [
      { name: "image_url", label: "", kind: "image" },
      { name: "name", label: "Име" },
      { name: "city", label: "Град" },
      { name: "founded", label: "Основана" },
    ],
    fields: [
      { name: "name", label: "Име", type: "text", required: true, maxLength: 80 },
      { name: "slug", label: "Адрес (slug)", type: "slug", from: "name", help: "Оставѝ празно за автоматичен." },
      { name: "city", label: "Град", type: "text", required: true, maxLength: 60 },
      { name: "founded", label: "Основана (година)", type: "number", min: 1800, max: 2100, step: 1 },
      { name: "website", label: "Сайт", type: "text", maxLength: 200, help: "https://…" },
      { name: "description", label: "Описание", type: "textarea", maxLength: 1000, wide: true },
      image,
      sort,
    ],
  },
  events: {
    key: "events",
    table: "events",
    area: "events",
    title: "Събития",
    singular: "събитие",
    tags: ["events"],
    order: [{ column: "starts_at", ascending: false }],
    columns: [
      { name: "image_url", label: "", kind: "image" },
      { name: "title", label: "Заглавие" },
      { name: "starts_at", label: "Начало", kind: "datetime" },
      { name: "price_note", label: "Вход" },
      { name: "seats_left", label: "Свободни места" },
      { name: "published", label: "Публикувано", kind: "bool" },
    ],
    fields: [
      { name: "title", label: "Заглавие", type: "text", required: true, maxLength: 80 },
      { name: "slug", label: "Адрес (slug)", type: "slug", from: "title", help: "Оставѝ празно за автоматичен." },
      { name: "starts_at", label: "Начало (час в София)", type: "datetime", required: true },
      { name: "price_note", label: "Вход / цена", type: "text", maxLength: 60, help: "Напр. „Вход свободен“ или „€15 с 5 бири“." },
      { name: "capacity", label: "Капацитет", type: "number", min: 1, max: 1000, step: 1 },
      { name: "seats_left", label: "Свободни места", type: "number", min: 0, max: 1000, step: 1 },
      { name: "description", label: "Описание", type: "textarea", maxLength: 1000, wide: true },
      image,
      { name: "published", label: "Публикувано на сайта", type: "boolean" },
    ],
  },
  gallery: {
    key: "gallery",
    table: "gallery_items",
    area: "gallery",
    title: "Галерия",
    singular: "снимка/видео",
    tags: ["gallery", "instagram"],
    order: [{ column: "sort", ascending: true }],
    columns: [
      { name: "url", label: "", kind: "image" },
      { name: "alt", label: "Описание" },
      { name: "kind", label: "Вид" },
      { name: "category", label: "Категория" },
      { name: "published", label: "Публикувано", kind: "bool" },
    ],
    fields: [
      {
        name: "kind",
        label: "Вид",
        type: "select",
        required: true,
        options: [
          { value: "photo", label: "Снимка" },
          { value: "video", label: "Видео" },
        ],
      },
      {
        name: "category",
        label: "Категория",
        type: "select",
        required: true,
        options: [
          { value: "events", label: "Събития" },
          { value: "bar", label: "Бар" },
          { value: "beers", label: "Бири" },
        ],
      },
      { name: "url", label: "Файл (снимка или видео)", type: "image", required: true, wide: true, help: "За видео качи MP4/WebM до 50 MB и добави корица." },
      { name: "poster_url", label: "Корица за видео", type: "image", wide: true },
      { name: "alt", label: "Описание (за незрящи и Google)", type: "text", required: true, maxLength: 140, wide: true },
      { name: "published", label: "Публикувано", type: "boolean" },
      sort,
    ],
  },
  reviews: {
    key: "reviews",
    table: "reviews",
    area: "reviews",
    title: "Отзиви",
    singular: "отзив",
    tags: ["reviews"],
    order: [{ column: "sort", ascending: true }, { column: "review_date", ascending: false }],
    columns: [
      { name: "author", label: "Автор" },
      { name: "body", label: "Текст", kind: "text" },
      { name: "source", label: "Източник" },
      { name: "review_date", label: "Дата", kind: "date" },
      { name: "published", label: "Публикуван", kind: "bool" },
    ],
    fields: [
      { name: "author", label: "Име на госта", type: "text", required: true, maxLength: 80 },
      {
        name: "source",
        label: "Източник",
        type: "select",
        required: true,
        options: [
          { value: "facebook", label: "Facebook" },
          { value: "google", label: "Google" },
          { value: "other", label: "Друг" },
        ],
      },
      { name: "body", label: "Текст на отзива", type: "textarea", required: true, maxLength: 1000, wide: true, help: "Копирай текста дословно, без редакции." },
      { name: "tags", label: "Акценти", type: "tags", wide: true, help: "По желание, разделени със запетая: Live music, Craft beer" },
      { name: "review_date", label: "Дата на отзива", type: "date" },
      sort,
      { name: "published", label: "Показва се на сайта", type: "boolean" },
    ],
  },
  "keg-packages": {
    key: "keg-packages",
    table: "keg_packages",
    area: "kegPackages",
    title: "Пакети кегове",
    singular: "пакет",
    tags: ["kegs"],
    order: [{ column: "sort", ascending: true }],
    columns: [
      { name: "image_url", label: "", kind: "image" },
      { name: "name", label: "Име" },
      { name: "volume_l", label: "Литри" },
      { name: "price_eur", label: "Цена", kind: "price" },
      { name: "deposit_eur", label: "Депозит", kind: "price" },
      { name: "active", label: "Активен", kind: "bool" },
    ],
    fields: [
      { name: "name", label: "Име", type: "text", required: true, maxLength: 60 },
      { name: "volume_l", label: "Обем (литри)", type: "number", required: true, min: 1, max: 200, step: 1 },
      { name: "servings", label: "Халби по 0,5 л (прибл.)", type: "number", required: true, min: 1, max: 1000, step: 1 },
      { name: "price_eur", label: "Цена (€)", type: "number", required: true, min: 0, max: 9999, step: 0.01 },
      { name: "deposit_eur", label: "Депозит (€)", type: "number", required: true, min: 0, max: 9999, step: 0.01 },
      { name: "description", label: "Кратко описание", type: "text", maxLength: 160, wide: true },
      { name: "includes", label: "Включено", type: "tags", help: "Разделени със запетая: Охладител с кран, CO₂ бутилка", wide: true },
      image,
      { name: "active", label: "Показва се на сайта", type: "boolean" },
      sort,
    ],
  },
};

export function isResourceKey(key: string): key is ResourceKey {
  return key in RESOURCES;
}
