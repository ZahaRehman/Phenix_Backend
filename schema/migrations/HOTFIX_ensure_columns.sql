-- HOTFIX: Add missing claim columns directly
-- Run this manualy or via run-migration.sh to fix 500 errors

DO $$ 
DECLARE
    schema_rec RECORD;
BEGIN
    FOR schema_rec IN SELECT schema_name FROM public.tenant_schemas LOOP
        EXECUTE format('SET search_path TO %I, public', schema_rec.schema_name);
        
        -- Claim Details
        IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema=schema_rec.schema_name AND table_name='claims' AND column_name='claim_description') THEN
            ALTER TABLE claims ADD COLUMN claim_description TEXT;
        END IF;

        IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema=schema_rec.schema_name AND table_name='claims' AND column_name='number_of_claim_items') THEN
            ALTER TABLE claims ADD COLUMN number_of_claim_items INTEGER;
        END IF;

        IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema=schema_rec.schema_name AND table_name='claims' AND column_name='excess') THEN
            ALTER TABLE claims ADD COLUMN excess NUMERIC(12, 2);
        END IF;

        IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema=schema_rec.schema_name AND table_name='claims' AND column_name='per_item_limit') THEN
            ALTER TABLE claims ADD COLUMN per_item_limit NUMERIC(12, 2);
        END IF;

        IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema=schema_rec.schema_name AND table_name='claims' AND column_name='policy_limit') THEN
            ALTER TABLE claims ADD COLUMN policy_limit NUMERIC(12, 2);
        END IF;

        IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema=schema_rec.schema_name AND table_name='claims' AND column_name='delegated_authority') THEN
            ALTER TABLE claims ADD COLUMN delegated_authority BOOLEAN DEFAULT FALSE;
        END IF;

        -- Insured Person
        IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema=schema_rec.schema_name AND table_name='claims' AND column_name='insured_first_name') THEN
            ALTER TABLE claims ADD COLUMN insured_first_name TEXT;
        END IF;

        IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema=schema_rec.schema_name AND table_name='claims' AND column_name='insured_last_name') THEN
            ALTER TABLE claims ADD COLUMN insured_last_name TEXT;
        END IF;

        -- Contact Person
        IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema=schema_rec.schema_name AND table_name='claims' AND column_name='contact_first_name') THEN
            ALTER TABLE claims ADD COLUMN contact_first_name TEXT;
        END IF;

        IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema=schema_rec.schema_name AND table_name='claims' AND column_name='contact_last_name') THEN
            ALTER TABLE claims ADD COLUMN contact_last_name TEXT;
        END IF;

        IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema=schema_rec.schema_name AND table_name='claims' AND column_name='relationship_to_insured') THEN
            ALTER TABLE claims ADD COLUMN relationship_to_insured TEXT;
        END IF;

        IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema=schema_rec.schema_name AND table_name='claims' AND column_name='contact_email') THEN
            ALTER TABLE claims ADD COLUMN contact_email TEXT;
        END IF;

        IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema=schema_rec.schema_name AND table_name='claims' AND column_name='contact_mobile') THEN
            ALTER TABLE claims ADD COLUMN contact_mobile TEXT;
        END IF;

        IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema=schema_rec.schema_name AND table_name='claims' AND column_name='contact_home_phone') THEN
            ALTER TABLE claims ADD COLUMN contact_home_phone TEXT;
        END IF;

        IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema=schema_rec.schema_name AND table_name='claims' AND column_name='preferred_contact') THEN
            ALTER TABLE claims ADD COLUMN preferred_contact TEXT;
        END IF;

        IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema=schema_rec.schema_name AND table_name='claims' AND column_name='brokerage') THEN
            ALTER TABLE claims ADD COLUMN brokerage TEXT;
        END IF;

        -- Add comments
        EXECUTE format('COMMENT ON COLUMN %I.claims.claim_description IS %L', schema_rec.schema_name, 'Detailed description of the claim');
        EXECUTE format('COMMENT ON COLUMN %I.claims.number_of_claim_items IS %L', schema_rec.schema_name, 'Number of items in this claim');
        EXECUTE format('COMMENT ON COLUMN %I.claims.excess IS %L', schema_rec.schema_name, 'Excess amount for the claim');
        -- ... and so on
    END LOOP;
END $$;
