import { z } from "zod";
import { isValidOpeningHours } from "../business";

/** Inputs of the admin actions, checked the same way on the server and in the static demo. */
export const reservationStatus = z.enum(["new", "confirmed", "cancelled"]);
export const kegStatus = z.enum(["new", "confirmed", "delivered", "returned", "cancelled"]);
export const roleSchema = z.enum(["admin", "staff", "client"]);

export const settingsSchema = z.object({
  name: z.string().trim().min(2).max(60),
  tagline: z.string().trim().max(160),
  address: z.string().trim().min(3, "Въведи адрес.").max(120),
  address_note: z.string().trim().max(120),
  city: z.string().trim().min(2).max(60),
  phone: z.string().trim().regex(/^\+?[0-9\s\-()]{7,20}$/, "Невалиден телефон."),
  email: z.string().trim().pipe(z.email("Невалиден имейл.")),
  hours: z.string().trim().min(3).max(60),
  hours_note: z.string().trim().max(80),
  opening_hours: z
    .string()
    .trim()
    .max(200)
    .refine(isValidOpeningHours, "Формат: Tu-Su 16:00-01:00 (дни Mo Tu We Th Fr Sa Su; няколко правила с „;“)."),
  instagram: z
    .string()
    .trim()
    .regex(/^[A-Za-z0-9._]{1,30}$/, "Само потребителското име, без @."),
  facebook_url: z
    .string()
    .trim()
    .max(200)
    .refine((v) => v === "" || /^https:\/\/(www\.|m\.)?facebook\.com\/[^?#\s]+$/.test(v), "Постоянен линк, напр. https://www.facebook.com/malcihmel"),
  google_maps_url: z
    .string()
    .trim()
    .max(200)
    .refine(
      (v) => v === "" || /^https:\/\/(maps\.app\.goo\.gl\/[A-Za-z0-9]+|(www\.)?google\.[a-z.]+\/maps\/place\/[^\s]+|g\.page\/[^\s]+)$/.test(v),
      "Линк „Сподели“ от Google Maps, напр. https://maps.app.goo.gl/…",
    ),
  map_query: z.string().trim().min(3).max(160),
  hero_video_url: z
    .string()
    .trim()
    .max(500)
    .transform((v) => v || null)
    .refine((v) => v === null || v.startsWith("/") || /^https:\/\/[^/]+\.supabase\.co\/storage\/v1\/object\/public\//.test(v), "Качи видеото в галерията и постави адреса му тук."),
  about: z.string().trim().max(2000),
  founded: z.coerce.number().int().min(1900).max(2100),
});
