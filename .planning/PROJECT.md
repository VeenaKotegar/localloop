# LOCALLOOP — Project Overview

## Goal
Connect neighbourhood retail stores across **Bangalore City** and **Bengaluru Rural** with nearby shoppers using a warm **Eucalyptus & Sand** interface, transactional PostgreSQL/Supabase inventory locks, flexible payments, loyalty coins, demand prediction, feedback, and a live-data assistant chatbot.

## Stack & Key Invariants
- **Backend**: NestJS 11 TypeScript (`backend/`), `ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true })`, scrypt PIN hashing, JWT `@Roles('customer' | 'retailer')` guards.
- **Frontend**: React 19 + Vite 6 + Tailwind CSS (`frontend/`), `VITE_API_URL` configurable for Vercel deployments.
- **Database**: PostgreSQL / Supabase (`supabase/migrations/001`–`003`) with Row Level Security and atomic PL/pgSQL stock functions (`reserve_product_stock`, `deduct_reserved_stock`, `release_product_stock`).
- **Regions**: `'Bangalore City'` and `'Bengaluru Rural'`.
- **Loyalty Economy**: `10 Loyalty Coins = ₹1` (redeemed in multiples of `10` Coins; starter vouchers `100 Coins = ₹10`, `250 Coins = ₹25`, `500 Coins = ₹50`); orders `< ₹50` earn `0`, orders `>= ₹50` earn `FLOOR(total / 50)`, single orders `>= ₹15,000` earn `+100` bonus coins, and 1st-order invites award up to `200` Coins (`₹20` value).
