import { createClient } from '@supabase/supabase-js';

// Hardcoded for manual ZIP deployment on Cloudflare Pages
const supabaseUrl = 'https://bjgmostqijxqsyntjrpi.supabase.co';
const supabaseAnonKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImJqZ21vc3RxaWp4cXN5bnRqcnBpIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzU1NDYyOTIsImV4cCI6MjA5MTEyMjI5Mn0.uZW1noKcQBjxY3mMJQqfWxbt514QnUhzu3uFKtHIF6A';

export const supabase = createClient(supabaseUrl, supabaseAnonKey);
