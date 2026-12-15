# LOCALLOOP — Project Overview

## Goal
Connect neighbourhood retail stores across **Bangalore City** and **Bengaluru Rural** with nearby shoppers using a warm **Eucalyptus & Sand** interface, transactional PostgreSQL/Supabase inventory locks, flexible payments, loyalty coins, demand prediction, feedback, and a live-data assistant chatbot.

## Stack & Key Invariants
- **Backend**: NestJS 11 TypeScript (`backend/`), `ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true })`, scrypt PIN hashing, JWT `@Roles('customer' | 'retailer')` guards.
- **Frontend**: React 19 + Vite 6 + Tailwind CSS (`frontend/`), `VITE_API_URL` configurable for Vercel deployments.
- **Database**: PostgreSQL / Supabase (`supabase/migrations/001`–`003`) with Row Level Security and atomic PL/pgSQL stock functions (`reserve_product_stock`, `deduct_reserved_stock`, `release_product_stock`).
- **Regions**: `'Bangalore City'` and `'Bengaluru Rural'`.
- **Loyalty Economy**: `1 Loyalty Coin = ₹1`; orders `< ₹50` earn `0`, orders `>= ₹50` earn `FLOOR(total / 50)`, single orders `>= ₹15,000` earn `+100` bonus coins.
