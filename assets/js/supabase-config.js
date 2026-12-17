import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const SUPABASE_URL = 'https://dhdjuldbdzbeddsggroh.supabase.co';
const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_JnOpnSKDdp-nxt1ADGlRsQ_PTrzphBn';

// koreadecode 테이블은 schema koreadecode 에 있다
const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
    db: { schema: 'koreadecode' },
});

export { supabase, SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY };
