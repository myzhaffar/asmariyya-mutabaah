// This file is deprecated. Use @/integrations/supabase/client instead.
// Kept for backward compatibility but will be removed in future versions.

// Import the client from the new location
import { supabase as integratedSupabase } from '@/integrations/supabase/client';

// Export the same client instance for backward compatibility
export const supabase = integratedSupabase;