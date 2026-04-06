-- Migration: Add AI intake fields to claims table
-- Description: Adds new fields for detailed claim and customer information extracted via AI
-- Date: 2026-01-26

DO $$ 
BEGIN 
    -- Claim Details
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='claims' AND column_name='claim_description') THEN
        ALTER TABLE claims ADD COLUMN claim_description TEXT;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='claims' AND column_name='number_of_claim_items') THEN
        ALTER TABLE claims ADD COLUMN number_of_claim_items INTEGER;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='claims' AND column_name='excess') THEN
        ALTER TABLE claims ADD COLUMN excess NUMERIC(12, 2);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='claims' AND column_name='per_item_limit') THEN
        ALTER TABLE claims ADD COLUMN per_item_limit NUMERIC(12, 2);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='claims' AND column_name='policy_limit') THEN
        ALTER TABLE claims ADD COLUMN policy_limit NUMERIC(12, 2);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='claims' AND column_name='delegated_authority') THEN
        ALTER TABLE claims ADD COLUMN delegated_authority BOOLEAN DEFAULT FALSE;
    END IF;

    -- Insured Person
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='claims' AND column_name='insured_first_name') THEN
        ALTER TABLE claims ADD COLUMN insured_first_name TEXT;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='claims' AND column_name='insured_last_name') THEN
        ALTER TABLE claims ADD COLUMN insured_last_name TEXT;
    END IF;

    -- Contact Person
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='claims' AND column_name='contact_first_name') THEN
        ALTER TABLE claims ADD COLUMN contact_first_name TEXT;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='claims' AND column_name='contact_last_name') THEN
        ALTER TABLE claims ADD COLUMN contact_last_name TEXT;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='claims' AND column_name='relationship_to_insured') THEN
        ALTER TABLE claims ADD COLUMN relationship_to_insured TEXT;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='claims' AND column_name='contact_email') THEN
        ALTER TABLE claims ADD COLUMN contact_email TEXT;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='claims' AND column_name='contact_mobile') THEN
        ALTER TABLE claims ADD COLUMN contact_mobile TEXT;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='claims' AND column_name='contact_home_phone') THEN
        ALTER TABLE claims ADD COLUMN contact_home_phone TEXT;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='claims' AND column_name='preferred_contact') THEN
        ALTER TABLE claims ADD COLUMN preferred_contact TEXT;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='claims' AND column_name='brokerage') THEN
        ALTER TABLE claims ADD COLUMN brokerage TEXT;
    END IF;

END $$;

-- Add comments for the new columns
COMMENT ON COLUMN claims.claim_description IS 'Detailed description of the claim';
COMMENT ON COLUMN claims.number_of_claim_items IS 'Number of items in this claim';
COMMENT ON COLUMN claims.excess IS 'Excess amount for the claim';
COMMENT ON COLUMN claims.per_item_limit IS 'Maximum claim amount per item';
COMMENT ON COLUMN claims.policy_limit IS 'Overall policy limit';
COMMENT ON COLUMN claims.delegated_authority IS 'Whether claim has delegated authority';
COMMENT ON COLUMN claims.insured_first_name IS 'First name of insured person';
COMMENT ON COLUMN claims.insured_last_name IS 'Last name of insured person';
COMMENT ON COLUMN claims.contact_first_name IS 'First name of contact person';
COMMENT ON COLUMN claims.contact_last_name IS 'Last name of contact person';
COMMENT ON COLUMN claims.relationship_to_insured IS 'Relationship of contact to insured';
COMMENT ON COLUMN claims.contact_email IS 'Email address of contact person';
COMMENT ON COLUMN claims.contact_mobile IS 'Mobile phone of contact person';
COMMENT ON COLUMN claims.contact_home_phone IS 'Home phone of contact person';
COMMENT ON COLUMN claims.preferred_contact IS 'Preferred contact method';
COMMENT ON COLUMN claims.brokerage IS 'Insurance brokerage name';
