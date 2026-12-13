
CREATE DATABASE IF NOT EXISTS finmind_db;

USE finmind_db;

-- Main receipts table
CREATE TABLE IF NOT EXISTS receipts (
    id INT AUTO_INCREMENT PRIMARY KEY,
    receipt_id VARCHAR(36) NOT NULL UNIQUE,
    image_hash CHAR(64) NOT NULL UNIQUE,
    filename VARCHAR(255),
    merchant_name VARCHAR(255),
    transaction_date DATE,
    currency CHAR(3),
    subtotal DECIMAL(12,2),
    tax_amount DECIMAL(12,2),
    total_amount DECIMAL(12,2),
    category VARCHAR(50),
    payment_method VARCHAR(100),

    -- Currency conversion fields
    exchange_rate DECIMAL(18,8) NULL,
    total_amount_inr DECIMAL(12,2) NULL,
    conversion_updated_at TIMESTAMP NULL,

    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Individual purchased items
CREATE TABLE IF NOT EXISTS receipt_items (
    id INT AUTO_INCREMENT PRIMARY KEY,
    receipt_id VARCHAR(36) NOT NULL,
    item_name VARCHAR(255) NOT NULL,
    quantity DECIMAL(10,2) DEFAULT 1,
    price DECIMAL(12,2) NOT NULL,
    FOREIGN KEY (receipt_id)
        REFERENCES receipts(receipt_id)
        ON DELETE CASCADE
);

-- Indexes for faster queries
CREATE INDEX idx_receipt_date
ON receipts(transaction_date);

CREATE INDEX idx_receipt_category
ON receipts(category);

CREATE INDEX idx_receipt_merchant
ON receipts(merchant_name);
