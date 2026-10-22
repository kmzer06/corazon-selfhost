-- Corazon backend schema
-- One table, deliberately. It mirrors the exact key/value shape the app's
-- window.storage API already uses (STORAGE_KEY = "gymai-state-v1" holds the
-- whole app state as one JSON blob, SESSION_STORAGE_KEY holds the in-progress
-- workout). This means the frontend logic in App.jsx needs zero changes —
-- only the storage.js shim swaps from localStorage to HTTP calls against this.

CREATE TABLE IF NOT EXISTS kv_store (
  store_key   VARCHAR(255) PRIMARY KEY,
  value       LONGTEXT NOT NULL,
  updated_at  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
