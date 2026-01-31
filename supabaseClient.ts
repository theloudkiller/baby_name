
import { createClient } from '@supabase/supabase-js';

// Access environment variables provided by Vercel or your local environment
// In Vite (browser) use VITE_* variables via import.meta.env. Fall back to process.env for SSR/node.
const supabaseUrl = (import.meta.env.VITE_SUPABASE_URL as string) || process.env.SUPABASE_URL;
const supabaseAnonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY as string) || process.env.SUPABASE_ANON_KEY; 

// Create the client only if keys are present to avoid immediate crash
// If keys are missing, we export null and handle it in the UI
export const supabase = (supabaseUrl && supabaseAnonKey) 
  ? createClient(supabaseUrl, supabaseAnonKey) 
  : null;

/**
 * SQL SCHEMA FOR SUPABASE (Copy and run this in your Supabase SQL Editor):
 * 
 * -- Enable UUID extension for unique identifiers
 * CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
 * 
 * -- 1. Create users table to track family members by phone
 * CREATE TABLE users (
 *   id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
 *   phone TEXT UNIQUE NOT NULL,
 *   name TEXT NOT NULL,
 *   created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
 * );
 * 
 * -- 2. Create baby names table
 * CREATE TABLE names (
 *   id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
 *   name TEXT NOT NULL,
 *   gender TEXT CHECK (gender IN ('boy', 'girl', 'unisex')),
 *   meaning TEXT,
 *   added_by_id UUID REFERENCES users(id) ON DELETE CASCADE,
 *   added_by_name TEXT NOT NULL,
 *   created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
 * );
 * 
 * -- 3. Create votes table with unique constraint per user/name
 * CREATE TABLE votes (
 *   id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
 *   name_id UUID REFERENCES names(id) ON DELETE CASCADE,
 *   user_id UUID REFERENCES users(id) ON DELETE CASCADE,
 *   vote_type INTEGER CHECK (vote_type IN (1, -1)),
 *   UNIQUE(name_id, user_id)
 * );
 */
