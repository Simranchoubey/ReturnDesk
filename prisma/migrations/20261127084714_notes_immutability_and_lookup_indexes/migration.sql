-- CreateIndex
CREATE INDEX "idx_return_requests_order_id" ON "return_requests"("order_id");

-- CreateIndex
CREATE INDEX "idx_return_requests_customer_email" ON "return_requests"("customer_email");

-- Enforce database-level append-only protection for notes (BR-06)
CREATE OR REPLACE FUNCTION trg_prevent_notes_mutation()
RETURNS TRIGGER AS $$
BEGIN
  RAISE EXCEPTION 'Notes are append-only: UPDATE and DELETE operations are forbidden.';
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS "trg_notes_immutable" ON "notes";

CREATE TRIGGER "trg_notes_immutable"
BEFORE UPDATE OR DELETE ON "notes"
FOR EACH ROW
EXECUTE FUNCTION trg_prevent_notes_mutation();
