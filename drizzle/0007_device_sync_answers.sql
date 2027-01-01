CREATE TRIGGER device_sync_application_answers_insert AFTER INSERT ON application_answers BEGIN UPDATE device_sync_meta SET generation=generation+1 WHERE id=1; END;
CREATE TRIGGER device_sync_application_answers_update AFTER UPDATE ON application_answers BEGIN UPDATE device_sync_meta SET generation=generation+1 WHERE id=1; END;
CREATE TRIGGER device_sync_application_answers_delete AFTER DELETE ON application_answers BEGIN UPDATE device_sync_meta SET generation=generation+1 WHERE id=1; END;
