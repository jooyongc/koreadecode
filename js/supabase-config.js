import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const supabase = createClient(
    'https://dhdjuldbdzbeddsggroh.supabase.co',
    'sb_publishable_JnOpnSKDdp-nxt1ADGlRsQ_PTrzphBn',
    { db: { schema: 'koreadecode' } }
);

export { supabase };
