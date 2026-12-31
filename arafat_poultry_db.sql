-- phpMyAdmin SQL Dump
-- version 5.2.3
-- https://www.phpmyadmin.net/
--
-- Host: localhost
-- Generation Time: Dec 31, 2026 at 01:43 PM
-- Server version: 8.0.45
-- PHP Version: 8.3.36

SET SQL_MODE = "NO_AUTO_VALUE_ON_ZERO";
START TRANSACTION;
SET time_zone = "+00:00";


/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;
/*!40101 SET @OLD_CHARACTER_SET_RESULTS=@@CHARACTER_SET_RESULTS */;
/*!40101 SET @OLD_COLLATION_CONNECTION=@@COLLATION_CONNECTION */;
/*!40101 SET NAMES utf8mb4 */;

--
-- Database: `arafat_poultry_db`
--

-- --------------------------------------------------------

--
-- Table structure for table `audit_logs`
--

CREATE TABLE `audit_logs` (
  `id` bigint UNSIGNED NOT NULL,
  `user_id` bigint UNSIGNED DEFAULT NULL,
  `action` varchar(50) COLLATE utf8mb4_unicode_ci NOT NULL,
  `entity_type` varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL,
  `entity_id` varchar(100) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `old_values` longtext COLLATE utf8mb4_unicode_ci,
  `new_values` longtext COLLATE utf8mb4_unicode_ci,
  `ip_address` varchar(45) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `user_agent` text COLLATE utf8mb4_unicode_ci,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `audit_logs`
--

INSERT INTO `audit_logs` (`id`, `user_id`, `action`, `entity_type`, `entity_id`, `old_values`, `new_values`, `ip_address`, `user_agent`, `created_at`) VALUES
(1, 4, 'LOGIN', 'Auth & Sessions', NULL, NULL, '{\"description\":\"User \\\"Mahti Mahmud Sayem\\\" (sayem@arafatpoultry.com) logged in successfully with role \\\"manager\\\"\"}', '103.153.155.41', 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.2 Mobile/15E148 Safari/604.1', '2026-12-01 04:01:32'),
(2, 4, 'CREATE', 'Suppliers', '1', NULL, '{\"description\":\"Created supplier \\\"Imam Hasmi\\\" (M/S IMAM HASMI, SUPP-0001, Mobile: 1, Initial Payable: ৳ 0)\"}', '103.153.155.41', 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.2 Mobile/15E148 Safari/604.1', '2026-12-01 04:02:59'),
(3, 4, 'CREATE', 'POULTRY_FLOCK', '1', NULL, '{\"flock_code\":\"FLK-20261201-3843\",\"shed_name\":\"লেয়ার শেড ১\",\"breed\":\"লেয়ার (ব্রাউন)\",\"initial_count\":6677}', NULL, NULL, '2026-12-01 08:13:19'),
(4, 4, 'CREATE', 'Poultry & Sheds', NULL, NULL, '{\"description\":\"Created poultry shed flock \\\"লেয়ার শেড ১\\\" (লেয়ার (ব্রাউন), 6677 birds)\"}', '103.153.155.41', 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.2 Mobile/15E148 Safari/604.1', '2026-12-01 08:13:19'),
(5, 4, 'CREATE', 'EGG_COLLECTION', '1', NULL, '{\"collection_no\":\"EGG-20261201-2315\",\"total_collected\":5700,\"rejected\":0,\"accepted\":5700,\"cost_per_egg\":0}', NULL, NULL, '2026-12-01 08:20:41'),
(6, 4, 'CREATE', 'Poultry & Egg', NULL, NULL, '{\"description\":\"Recorded daily egg collection: 5700 eggs (Breakage: 0) for Flock #1\"}', '103.153.155.41', 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.2 Mobile/15E148 Safari/604.1', '2026-12-01 08:20:41'),
(7, 3, 'LOGIN', 'Auth & Sessions', NULL, NULL, '{\"description\":\"User \\\"CodeNext IT\\\" (dev@arafatpoultry.com) logged in successfully with role \\\"super_admin\\\"\"}', '103.81.29.27', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36', '2026-12-01 10:38:07'),
(8, 4, 'LOGIN', 'Auth & Sessions', NULL, NULL, '{\"description\":\"User \\\"Mahti Mahmud Sayem\\\" (sayem@arafatpoultry.com) logged in successfully with role \\\"manager\\\"\"}', '103.153.155.41', 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.2 Mobile/15E148 Safari/604.1', '2026-12-02 09:30:46'),
(9, 4, 'CREATE', 'EGG_COLLECTION', '2', NULL, '{\"collection_no\":\"EGG-20261202-1138\",\"total_collected\":5730,\"rejected\":0,\"accepted\":5730,\"cost_per_egg\":0}', NULL, NULL, '2026-12-02 09:32:06'),
(10, 4, 'CREATE', 'Poultry & Egg', NULL, NULL, '{\"description\":\"Recorded daily egg collection: 5730 eggs (Breakage: 0) for Flock #1\"}', '103.153.155.41', 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.2 Mobile/15E148 Safari/604.1', '2026-12-02 09:32:06'),
(11, 4, 'CREATE', 'Customers', '1', NULL, '{\"description\":\"Created customer \\\"Imam Hasmi\\\" (CUST-0001, Mobile: 1, Initial Due: ৳ 0)\"}', '103.153.155.41', 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.2 Mobile/15E148 Safari/604.1', '2026-12-02 09:36:05'),
(12, 4, 'CREATE', 'POS / Sales', '1', NULL, '{\"description\":\"Created sales invoice \\\"ORD-20261202-2761\\\" for ৳ 100,710 (Paid: ৳ 100710, Due: ৳ 0)\",\"order_no\":\"ORD-20261202-2761\",\"total\":100710,\"paid\":100710,\"customer_id\":1}', NULL, NULL, '2026-12-02 09:36:11'),
(13, 3, 'CREATE', 'FEED', NULL, NULL, '{\"description\":\"Feed stock added: বড় ডিম (Grade A) (20.00 bags / 1000.00 kg)\"}', '103.153.155.41', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36', '2026-12-02 10:00:15'),
(14, 3, 'CREATE', 'FISH_POND', '1', NULL, '{\"pond_code\":\"POND 1\",\"pond_name\":\"boro pukur\"}', NULL, NULL, '2026-12-02 10:15:28'),
(15, 3, 'CREATE', 'Fish Farming', '1', NULL, '{\"description\":\"Created fish pond \\\"boro pukur\\\" (POND 1, Area: 40 decimal, Depth: 6 ft)\"}', '103.153.155.41', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36', '2026-12-02 10:15:28'),
(16, 3, 'CREATE', 'FISH', NULL, NULL, '{\"description\":\"New fish species added: pangash\"}', '103.153.155.41', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36', '2026-12-02 10:15:43'),
(17, 3, 'CREATE', 'FISH_BATCH', '1', NULL, '{\"batch_no\":\"BATCH-P1-202612-589\",\"count\":5000,\"unit_cost\":2.5,\"total_cost\":12500}', NULL, NULL, '2026-12-02 10:15:49'),
(18, 3, 'CREATE', 'Fish Farming', '1', NULL, '{\"description\":\"Created fish batch (BATCH-P1-202612-589): 5000 fingerlings in Pond #1 (Unit Cost: ৳ 2.5)\"}', '103.153.155.41', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36', '2026-12-02 10:15:49'),
(19, 3, 'CREATE', 'POS / Sales', '2', NULL, '{\"description\":\"Created sales invoice \\\"ORD-20261202-9133\\\" for ৳ 210 (Paid: ৳ 10, Due: ৳ 200)\",\"order_no\":\"ORD-20261202-9133\",\"total\":210,\"paid\":10,\"customer_id\":1}', NULL, NULL, '2026-12-02 10:19:03'),
(20, 4, 'UPDATE', 'Suppliers', '1', NULL, '{\"description\":\"Updated supplier \\\"Imam Hasmi\\\" (M/S IMAM HASMI, Mobile: 1, Payable: ৳ 829505)\"}', '103.153.155.41', 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.2 Mobile/15E148 Safari/604.1', '2026-12-03 04:38:00'),
(21, 4, 'ADJUST', 'POS / Sales', 'EXC-20261203-1023', NULL, '{\"description\":\"Feed & Egg Multi-Settlement (EXC-20261203-1023) with SUPPLIER: Total settlement ৳ 0 (Remaining: ৳ 536,000)\"}', '103.153.155.41', 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.2 Mobile/15E148 Safari/604.1', '2026-12-03 04:41:54'),
(22, 4, 'CREATE', 'FEED', NULL, NULL, '{\"description\":\"Feed stock added: বড় ডিম (Grade A) (200.00 bags / 10000.00 kg)\"}', '103.153.155.41', 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.2 Mobile/15E148 Safari/604.1', '2026-12-03 04:44:53'),
(23, 4, 'DUE_COLLECTION', 'Suppliers', '1', NULL, '{\"description\":\"Paid supplier due ৳ 1,365,505 to \\\"Imam Hasmi\\\". Remaining Payable: ৳ 0. Method: Bank.\"}', '103.153.155.41', 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.2 Mobile/15E148 Safari/604.1', '2026-12-03 04:47:31'),
(24, 4, 'UPDATE', 'Suppliers', '1', NULL, '{\"description\":\"Updated supplier \\\"Imam Hasmi\\\" (M/S IMAM HASMI, Mobile: 1, Payable: ৳ 1365505)\"}', '103.153.155.41', 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.2 Mobile/15E148 Safari/604.1', '2026-12-03 04:50:14'),
(25, 4, 'DUE_COLLECTION', 'Suppliers', '2', NULL, '{\"description\":\"Paid supplier due ৳ 1,365,505 to \\\"Imam Hasmi\\\". Remaining Payable: ৳ 0. Method: Bank.\"}', '103.153.155.41', 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.2 Mobile/15E148 Safari/604.1', '2026-12-03 04:51:24'),
(26, 3, 'LOGIN', 'Auth & Sessions', NULL, NULL, '{\"description\":\"User \\\"CodeNext IT\\\" (dev@arafatpoultry.com) logged in successfully with role \\\"super_admin\\\"\"}', '103.31.179.122', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36', '2026-12-04 22:14:03'),
(27, 4, 'LOGIN', 'Auth & Sessions', NULL, NULL, '{\"description\":\"User \\\"Mahti Mahmud Sayem\\\" (sayem@arafatpoultry.com) logged in successfully with role \\\"manager\\\"\"}', '37.111.224.104', 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.2 Mobile/15E148 Safari/604.1', '2026-12-05 09:25:57'),
(28, 4, 'CREATE', 'EGG_COLLECTION', '1', NULL, '{\"collection_no\":\"EGG-20261205-3231\",\"added_pieces\":11370,\"new_total_pieces\":11830}', NULL, NULL, '2026-12-05 09:26:57'),
(29, 4, 'CREATE', 'Poultry & Egg', NULL, NULL, '{\"description\":\"Collected 11370 eggs into unified egg stock (New Total: 11830 pcs)\"}', '37.111.224.104', 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.2 Mobile/15E148 Safari/604.1', '2026-12-05 09:26:57'),
(30, 4, 'CREATE', 'POS / Sales', '3', NULL, '{\"description\":\"Created sales invoice \\\"ORD-20261205-9525\\\" for ৳ 105,172.5 (Paid: ৳ 0, Due: ৳ 105172.5)\",\"order_no\":\"ORD-20261205-9525\",\"total\":105172.5,\"paid\":0,\"customer_id\":1}', NULL, NULL, '2026-12-05 09:28:06'),
(31, 3, 'DELETE', 'DELETED_INVOICE', '1', '{\"id\":1,\"order_no\":\"ORD-20261202-2761\",\"invoice_date\":\"2026-12-02\",\"created_at\":\"2026-12-02T10:36:10.000Z\",\"deleted_at\":\"2026-12-05T12:12:27.453Z\",\"deleted_by_id\":3,\"deleted_by_name\":\"CodeNext IT\",\"deleted_by_role\":\"super_admin\",\"customer_id\":1,\"customer_name\":\"Imam Hasmi\",\"customer_mobile\":\"1\",\"customer_address\":\"meril baypas\",\"cashier\":\"Mahti Mahmud Sayem\",\"sub_total\":100710,\"delivery_charge\":0,\"discount_amount\":0,\"return_adjustment_amount\":0,\"net_payable\":100710,\"paid_amount\":100710,\"due_amount\":0,\"payment_method\":\"CASH\",\"payment_status\":\"Paid\",\"total_items\":11190,\"order_note\":null,\"details\":[{\"id\":1,\"product_id\":1,\"product_name\":\"ডিম\",\"category\":\"ডিম (Poultry Eggs)\",\"surface_finish\":\"EGG_UNIFIED\",\"quantity\":5730,\"price\":0,\"selling_price\":9,\"unit\":\"পিস (Piece)\",\"line_total\":51570},{\"id\":2,\"product_id\":1,\"product_name\":\"ডিম\",\"category\":\"ডিম (Poultry Eggs)\",\"surface_finish\":\"EGG_UNIFIED\",\"quantity\":5460,\"price\":0,\"selling_price\":9,\"unit\":\"পিস (Piece)\",\"line_total\":49140}],\"payments\":[{\"id\":1,\"paid_amount\":100710,\"payment_method\":\"CASH\",\"payment_status\":\"Paid\",\"transaction_id\":null,\"date\":\"2026-12-02\"}]}', '{\"description\":\"Deleted invoice #ORD-20261202-2761 (Imam Hasmi, Total: ৳100710, Paid reversed: ৳100710, Due reversed: ৳0) and restored all stock/accounts\",\"order_no\":\"ORD-20261202-2761\",\"net_payable\":100710,\"paid_reversed\":100710,\"due_reversed\":0,\"financial_reversed\":100710}', NULL, NULL, '2026-12-05 11:12:28'),
(32, 3, 'DELETE', 'Sales & Invoicing', 'ORD-20261202-2761', NULL, '{\"description\":\"Deleted invoice #ORD-20261202-2761 (Imam Hasmi, ৳100710) and reversed stock, customer ledger & accounts\"}', '103.81.29.31', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36', '2026-12-05 11:12:28'),
(33, 3, 'DELETE', 'DELETED_INVOICE', '2', '{\"id\":2,\"order_no\":\"ORD-20261202-9133\",\"invoice_date\":\"2026-12-02\",\"created_at\":\"2026-12-02T11:19:02.000Z\",\"deleted_at\":\"2026-12-05T12:12:44.979Z\",\"deleted_by_id\":3,\"deleted_by_name\":\"CodeNext IT\",\"deleted_by_role\":\"super_admin\",\"customer_id\":1,\"customer_name\":\"Imam Hasmi\",\"customer_mobile\":\"1\",\"customer_address\":\"meril baypas\",\"cashier\":\"CodeNext IT\",\"sub_total\":210,\"delivery_charge\":0,\"discount_amount\":0,\"return_adjustment_amount\":0,\"net_payable\":210,\"paid_amount\":10,\"due_amount\":200,\"payment_method\":\"CASH\",\"payment_status\":\"Partial Paid\",\"total_items\":1,\"order_note\":null,\"details\":[{\"id\":3,\"product_id\":2,\"product_name\":\"মাঝারি মাছ - pangash (boro pukur)\",\"category\":\"মাছ (Fisheries)\",\"surface_finish\":\"FISH_BATCH:1\",\"quantity\":1,\"price\":0,\"selling_price\":210,\"unit\":\"কেজি (Kg)\",\"line_total\":210}],\"payments\":[{\"id\":2,\"paid_amount\":10,\"payment_method\":\"CASH\",\"payment_status\":\"Due\",\"transaction_id\":null,\"date\":\"2026-12-02\"}]}', '{\"description\":\"Deleted invoice #ORD-20261202-9133 (Imam Hasmi, Total: ৳210, Paid reversed: ৳10, Due reversed: ৳200) and restored all stock/accounts\",\"order_no\":\"ORD-20261202-9133\",\"net_payable\":210,\"paid_reversed\":10,\"due_reversed\":200,\"financial_reversed\":10}', NULL, NULL, '2026-12-05 11:12:45'),
(34, 3, 'DELETE', 'Sales & Invoicing', 'ORD-20261202-9133', NULL, '{\"description\":\"Deleted invoice #ORD-20261202-9133 (Imam Hasmi, ৳210) and reversed stock, customer ledger & accounts\"}', '103.81.29.31', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36', '2026-12-05 11:12:45'),
(35, 4, 'LOGIN', 'Auth & Sessions', NULL, NULL, '{\"description\":\"User \\\"Mahti Mahmud Sayem\\\" (sayem@arafatpoultry.com) logged in successfully with role \\\"manager\\\"\"}', '37.111.231.101', 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.2 Mobile/15E148 Safari/604.1', '2026-12-06 09:52:09'),
(36, 4, 'CREATE', 'EGG_COLLECTION', '1', NULL, '{\"collection_no\":\"EGG-20261206-5377\",\"added_pieces\":5910,\"new_total_pieces\":12100}', NULL, NULL, '2026-12-06 09:53:15'),
(37, 4, 'CREATE', 'Poultry & Egg', NULL, NULL, '{\"description\":\"Collected 5910 eggs into unified egg stock (New Total: 12100 pcs)\"}', '37.111.231.101', 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.2 Mobile/15E148 Safari/604.1', '2026-12-06 09:53:15'),
(38, 4, 'CREATE', 'POS / Sales', '4', NULL, '{\"description\":\"Created sales invoice \\\"ORD-20261206-3901\\\" for ৳ 115,200 (Paid: ৳ 0, Due: ৳ 115200)\",\"order_no\":\"ORD-20261206-3901\",\"total\":115200,\"paid\":0,\"customer_id\":1}', NULL, NULL, '2026-12-06 09:54:16'),
(39, 4, 'CREATE', 'EGG_COLLECTION', '1', NULL, '{\"collection_no\":\"EGG-20261207-7831\",\"added_pieces\":5955,\"new_total_pieces\":6055}', NULL, NULL, '2026-12-07 09:19:14'),
(40, 4, 'CREATE', 'Poultry & Egg', NULL, NULL, '{\"description\":\"Collected 5955 eggs into unified egg stock (New Total: 6055 pcs)\"}', '103.153.155.40', 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.2 Mobile/15E148 Safari/604.1', '2026-12-07 09:19:14'),
(41, 3, 'LOGIN', 'Auth & Sessions', NULL, NULL, '{\"description\":\"User \\\"CodeNext IT\\\" (dev@arafatpoultry.com) logged in successfully with role \\\"super_admin\\\"\"}', '103.81.29.31', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36', '2026-12-08 04:16:24'),
(42, 4, 'LOGIN', 'Auth & Sessions', NULL, NULL, '{\"description\":\"User \\\"Mahti Mahmud Sayem\\\" (sayem@arafatpoultry.com) logged in successfully with role \\\"manager\\\"\"}', '37.111.227.96', 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.2 Mobile/15E148 Safari/604.1', '2026-12-08 10:00:12'),
(43, 4, 'CREATE', 'EGG_COLLECTION', '1', NULL, '{\"collection_no\":\"EGG-20261208-6232\",\"added_pieces\":5940,\"new_total_pieces\":11995}', NULL, NULL, '2026-12-08 10:00:34'),
(44, 4, 'CREATE', 'Poultry & Egg', NULL, NULL, '{\"description\":\"Collected 5940 eggs into unified egg stock (New Total: 11995 pcs)\"}', '37.111.227.96', 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.2 Mobile/15E148 Safari/604.1', '2026-12-08 10:00:34'),
(45, 4, 'CREATE', 'POS / Sales', '5', NULL, '{\"description\":\"Created sales invoice \\\"ORD-20261208-8196\\\" for ৳ 111,639 (Paid: ৳ 0, Due: ৳ 111639)\",\"order_no\":\"ORD-20261208-8196\",\"total\":111639,\"paid\":0,\"customer_id\":1}', NULL, NULL, '2026-12-08 10:01:35'),
(46, 4, 'CREATE', 'EGG_COLLECTION', '1', NULL, '{\"collection_no\":\"EGG-20261209-5348\",\"added_pieces\":5985,\"new_total_pieces\":6040}', NULL, NULL, '2026-12-09 09:34:49'),
(47, 4, 'CREATE', 'Poultry & Egg', NULL, NULL, '{\"description\":\"Collected 5985 eggs into unified egg stock (New Total: 6040 pcs)\"}', '37.111.229.71', 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.2 Mobile/15E148 Safari/604.1', '2026-12-09 09:34:49'),
(48, 3, 'LOGIN', 'Auth & Sessions', NULL, NULL, '{\"description\":\"User \\\"CodeNext IT\\\" (dev@arafatpoultry.com) logged in successfully with role \\\"super_admin\\\"\"}', '103.31.179.120', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36', '2026-12-09 11:19:43'),
(49, 4, 'LOGIN', 'Auth & Sessions', NULL, NULL, '{\"description\":\"User \\\"Mahti Mahmud Sayem\\\" (sayem@arafatpoultry.com) logged in successfully with role \\\"manager\\\"\"}', '103.153.155.40', 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.2 Mobile/15E148 Safari/604.1', '2026-12-10 09:36:56'),
(50, 4, 'CREATE', 'Expenses', '1', NULL, '{\"description\":\"Recorded expense of ৳ 8,400 (General Expense) via Cash\"}', '103.153.155.40', 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.2 Mobile/15E148 Safari/604.1', '2026-12-10 09:37:41'),
(51, 4, 'CREATE', 'EGG_COLLECTION', '1', NULL, '{\"collection_no\":\"EGG-20261210-1242\",\"added_pieces\":5970,\"new_total_pieces\":12010}', NULL, NULL, '2026-12-10 10:58:39'),
(52, 4, 'CREATE', 'Poultry & Egg', NULL, NULL, '{\"description\":\"Collected 5970 eggs into unified egg stock (New Total: 12010 pcs)\"}', '103.153.155.40', 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.2 Mobile/15E148 Safari/604.1', '2026-12-10 10:58:39'),
(53, 4, 'CREATE', 'POS / Sales', '6', NULL, '{\"description\":\"Created sales invoice \\\"ORD-20261210-7218\\\" for ৳ 111,358.5 (Paid: ৳ 0, Due: ৳ 111358.5)\",\"order_no\":\"ORD-20261210-7218\",\"total\":111358.5,\"paid\":0,\"customer_id\":1}', NULL, NULL, '2026-12-10 10:59:29'),
(54, 3, 'LOGIN', 'Auth & Sessions', NULL, NULL, '{\"description\":\"User \\\"CodeNext IT\\\" (dev@arafatpoultry.com) logged in successfully with role \\\"super_admin\\\"\"}', '37.111.229.15', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36', '2026-12-10 11:48:03'),
(55, 3, 'LOGOUT', 'Auth & Sessions', NULL, NULL, '{\"description\":\"User \\\"CodeNext IT\\\" (dev@arafatpoultry.com) logged out\"}', '37.111.229.15', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36', '2026-12-10 12:05:16'),
(56, 3, 'LOGIN', 'Auth & Sessions', NULL, NULL, '{\"description\":\"User \\\"CodeNext IT\\\" (dev@arafatpoultry.com) logged in successfully with role \\\"super_admin\\\"\"}', '37.111.229.128', 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Mobile Safari/537.36', '2026-12-10 12:05:40'),
(57, 3, 'LOGIN', 'Auth & Sessions', NULL, NULL, '{\"description\":\"User \\\"CodeNext IT\\\" (dev@arafatpoultry.com) logged in successfully with role \\\"super_admin\\\"\"}', '37.111.229.15', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36', '2026-12-10 12:18:26'),
(58, 4, 'LOGIN', 'Auth & Sessions', NULL, NULL, '{\"description\":\"User \\\"Mahti Mahmud Sayem\\\" (sayem@arafatpoultry.com) logged in successfully with role \\\"manager\\\"\"}', '37.111.224.63', 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.2 Mobile/15E148 Safari/604.1', '2026-12-12 08:24:34'),
(59, 4, 'CREATE', 'EGG_COLLECTION', '1', NULL, '{\"collection_no\":\"EGG-20261212-3633\",\"added_pieces\":5940,\"new_total_pieces\":6040}', NULL, NULL, '2026-12-12 08:26:46'),
(60, 4, 'CREATE', 'Poultry & Egg', NULL, NULL, '{\"description\":\"Collected 5940 eggs into unified egg stock (New Total: 6040 pcs)\"}', '37.111.224.63', 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.2 Mobile/15E148 Safari/604.1', '2026-12-12 08:26:46'),
(61, 4, 'CREATE', 'EGG_COLLECTION', '1', NULL, '{\"collection_no\":\"EGG-20261212-6439\",\"added_pieces\":6030,\"new_total_pieces\":12070}', NULL, NULL, '2026-12-12 08:27:00'),
(62, 4, 'CREATE', 'Poultry & Egg', NULL, NULL, '{\"description\":\"Collected 6030 eggs into unified egg stock (New Total: 12070 pcs)\"}', '37.111.224.63', 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.2 Mobile/15E148 Safari/604.1', '2026-12-12 08:27:00'),
(63, 4, 'CREATE', 'POS / Sales', '7', NULL, '{\"description\":\"Created sales invoice \\\"ORD-20261212-1808\\\" for ৳ 108,553.5 (Paid: ৳ 0, Due: ৳ 108553.5)\",\"order_no\":\"ORD-20261212-1808\",\"total\":108553.5,\"paid\":0,\"customer_id\":1}', NULL, NULL, '2026-12-12 08:28:41'),
(64, 3, 'LOGIN', 'Auth & Sessions', NULL, NULL, '{\"description\":\"User \\\"CodeNext IT\\\" (dev@arafatpoultry.com) logged in successfully with role \\\"super_admin\\\"\"}', '103.81.29.28', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36', '2026-12-12 09:25:15'),
(65, 3, 'LOGIN', 'Auth & Sessions', NULL, NULL, '{\"description\":\"User \\\"CodeNext IT\\\" (dev@arafatpoultry.com) logged in successfully with role \\\"super_admin\\\"\"}', '103.31.179.122', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36', '2026-12-13 06:41:34'),
(66, 3, 'DELETE', 'Suppliers', '1', NULL, '{\"description\":\"[SUPER ADMIN] Deleted supplier due payment #1 (Brack Bank Plc) of ৳ 1,365,505 for \\\"Imam Hasmi\\\". Payable: ৳ 0 → ৳ 0.\"}', '103.31.179.122', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36', '2026-12-13 09:34:48'),
(67, 4, 'LOGIN', 'Auth & Sessions', NULL, NULL, '{\"description\":\"User \\\"Mahti Mahmud Sayem\\\" (sayem@arafatpoultry.com) logged in successfully with role \\\"manager\\\"\"}', '103.153.155.40', 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.2 Mobile/15E148 Safari/604.1', '2026-12-13 10:02:28'),
(68, 4, 'DUE_COLLECTION', 'Customers & Dues', '1', NULL, '{\"description\":\"Collected customer due: ৳ 400,000 from \\\"Imam Hasmi\\\" (CUST-0001). Remaining Due: ৳ 151923.5. Method: Cash.\"}', '103.153.155.40', 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.2 Mobile/15E148 Safari/604.1', '2026-12-13 10:03:28'),
(69, 3, 'LOGIN', 'Auth & Sessions', NULL, NULL, '{\"description\":\"User \\\"CodeNext IT\\\" (dev@arafatpoultry.com) logged in successfully with role \\\"super_admin\\\"\"}', '103.81.29.31', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36', '2026-12-13 10:32:59'),
(70, 4, 'CREATE', 'EGG_COLLECTION', '1', NULL, '{\"collection_no\":\"EGG-20261214-8163\",\"added_pieces\":6000,\"new_total_pieces\":6460}', NULL, NULL, '2026-12-14 09:43:01'),
(71, 4, 'CREATE', 'Poultry & Egg', NULL, NULL, '{\"description\":\"Collected 6000 eggs into unified egg stock (New Total: 6460 pcs)\"}', '37.111.227.68', 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.2 Mobile/15E148 Safari/604.1', '2026-12-14 09:43:01'),
(72, 4, 'CREATE', 'EGG_COLLECTION', '1', NULL, '{\"collection_no\":\"EGG-20261214-5576\",\"added_pieces\":5970,\"new_total_pieces\":12430}', NULL, NULL, '2026-12-14 09:43:17'),
(73, 4, 'CREATE', 'Poultry & Egg', NULL, NULL, '{\"description\":\"Collected 5970 eggs into unified egg stock (New Total: 12430 pcs)\"}', '37.111.227.68', 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.2 Mobile/15E148 Safari/604.1', '2026-12-14 09:43:17'),
(74, 4, 'CREATE', 'POS / Sales', '8', NULL, '{\"description\":\"Created sales invoice \\\"ORD-20261214-7715\\\" for ৳ 111,162 (Paid: ৳ 0, Due: ৳ 111162.00000000001)\",\"order_no\":\"ORD-20261214-7715\",\"total\":111162.00000000001,\"paid\":0,\"customer_id\":1}', NULL, NULL, '2026-12-14 09:44:04'),
(75, 4, 'LOGIN', 'Auth & Sessions', NULL, NULL, '{\"description\":\"User \\\"Mahti Mahmud Sayem\\\" (sayem@arafatpoultry.com) logged in successfully with role \\\"manager\\\"\"}', '103.153.155.40', 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.2 Mobile/15E148 Safari/604.1', '2026-12-15 11:36:34'),
(76, 3, 'LOGIN', 'Auth & Sessions', NULL, NULL, '{\"description\":\"User \\\"CodeNext IT\\\" (dev@arafatpoultry.com) logged in successfully with role \\\"super_admin\\\"\"}', '103.31.179.123', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Safari/537.36', '2026-12-15 18:44:47'),
(77, 4, 'CREATE', 'EGG_COLLECTION', '1', NULL, '{\"collection_no\":\"EGG-20261216-7341\",\"added_pieces\":5950,\"new_total_pieces\":6740}', NULL, NULL, '2026-12-16 09:19:05'),
(78, 4, 'CREATE', 'Poultry & Egg', NULL, NULL, '{\"description\":\"Collected 5950 eggs into unified egg stock (New Total: 6740 pcs)\"}', '103.153.155.40', 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.2 Mobile/15E148 Safari/604.1', '2026-12-16 09:19:05'),
(79, 4, 'CREATE', 'EGG_COLLECTION', '1', NULL, '{\"collection_no\":\"EGG-20261216-5378\",\"added_pieces\":5970,\"new_total_pieces\":12710}', NULL, NULL, '2026-12-16 09:19:12'),
(80, 4, 'CREATE', 'Poultry & Egg', NULL, NULL, '{\"description\":\"Collected 5970 eggs into unified egg stock (New Total: 12710 pcs)\"}', '103.153.155.40', 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.2 Mobile/15E148 Safari/604.1', '2026-12-16 09:19:12'),
(81, 4, 'CREATE', 'POS / Sales', '9', NULL, '{\"description\":\"Created sales invoice \\\"ORD-20261216-5550\\\" for ৳ 117,216 (Paid: ৳ 0, Due: ৳ 117216)\",\"order_no\":\"ORD-20261216-5550\",\"total\":117216,\"paid\":0,\"customer_id\":1}', NULL, NULL, '2026-12-16 09:20:02'),
(82, 4, 'DUE_COLLECTION', 'Customers & Dues', '1', NULL, '{\"description\":\"Collected customer due: ৳ 300,000 from \\\"Imam Hasmi\\\" (CUST-0001). Remaining Due: ৳ 80301.5. Method: Cash.\"}', '103.153.155.40', 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.2 Mobile/15E148 Safari/604.1', '2026-12-16 09:21:32'),
(83, 4, 'LOGIN', 'Auth & Sessions', NULL, NULL, '{\"description\":\"User \\\"Mahti Mahmud Sayem\\\" (sayem@arafatpoultry.com) logged in successfully with role \\\"manager\\\"\"}', '103.153.155.40', 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.2 Mobile/15E148 Safari/604.1', '2026-12-19 10:35:48'),
(84, 4, 'CREATE', 'EGG_COLLECTION', '1', NULL, '{\"collection_no\":\"EGG-20261219-1745\",\"added_pieces\":6000,\"new_total_pieces\":6500}', NULL, NULL, '2026-12-19 10:36:09'),
(85, 4, 'CREATE', 'Poultry & Egg', NULL, NULL, '{\"description\":\"Collected 6000 eggs into unified egg stock (New Total: 6500 pcs)\"}', '103.153.155.40', 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.2 Mobile/15E148 Safari/604.1', '2026-12-19 10:36:09'),
(86, 4, 'CREATE', 'EGG_COLLECTION', '1', NULL, '{\"collection_no\":\"EGG-20261219-5898\",\"added_pieces\":6060,\"new_total_pieces\":12560}', NULL, NULL, '2026-12-19 10:36:32'),
(87, 4, 'CREATE', 'Poultry & Egg', NULL, NULL, '{\"description\":\"Collected 6060 eggs into unified egg stock (New Total: 12560 pcs)\"}', '103.153.155.40', 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.2 Mobile/15E148 Safari/604.1', '2026-12-19 10:36:32'),
(88, 4, 'CREATE', 'POS / Sales', '10', NULL, '{\"description\":\"Created sales invoice \\\"ORD-20261219-2632\\\" for ৳ 111,435 (Paid: ৳ 0, Due: ৳ 111435)\",\"order_no\":\"ORD-20261219-2632\",\"total\":111435,\"paid\":0,\"customer_id\":1}', NULL, NULL, '2026-12-19 10:38:00'),
(89, 4, 'LOGIN', 'Auth & Sessions', NULL, NULL, '{\"description\":\"User \\\"Mahti Mahmud Sayem\\\" (sayem@arafatpoultry.com) logged in successfully with role \\\"manager\\\"\"}', '103.153.155.40', 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.2 Mobile/15E148 Safari/604.1', '2026-12-20 10:57:10'),
(90, 4, 'CREATE', 'EGG_COLLECTION', '1', NULL, '{\"collection_no\":\"EGG-20261220-7940\",\"added_pieces\":6060,\"new_total_pieces\":6890}', NULL, NULL, '2026-12-20 11:09:31'),
(91, 4, 'CREATE', 'Poultry & Egg', NULL, NULL, '{\"description\":\"Collected 6060 eggs into unified egg stock (New Total: 6890 pcs)\"}', '103.153.155.40', 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.2 Mobile/15E148 Safari/604.1', '2026-12-20 11:09:31'),
(92, 4, 'CREATE', 'EGG_COLLECTION', '1', NULL, '{\"collection_no\":\"EGG-20261220-5818\",\"added_pieces\":6030,\"new_total_pieces\":12920}', NULL, NULL, '2026-12-20 11:09:46'),
(93, 4, 'CREATE', 'Poultry & Egg', NULL, NULL, '{\"description\":\"Collected 6030 eggs into unified egg stock (New Total: 12920 pcs)\"}', '103.153.155.40', 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.2 Mobile/15E148 Safari/604.1', '2026-12-20 11:09:46'),
(94, 4, 'CREATE', 'POS / Sales', '11', NULL, '{\"description\":\"Created sales invoice \\\"ORD-20261220-5421\\\" for ৳ 113,274 (Paid: ৳ 0, Due: ৳ 113274.00000000001)\",\"order_no\":\"ORD-20261220-5421\",\"total\":113274.00000000001,\"paid\":0,\"customer_id\":1}', NULL, NULL, '2026-12-20 11:10:52'),
(95, 4, 'LOGIN', 'Auth & Sessions', NULL, NULL, '{\"description\":\"User \\\"Mahti Mahmud Sayem\\\" (sayem@arafatpoultry.com) logged in successfully with role \\\"manager\\\"\"}', '103.153.155.40', 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.2 Mobile/15E148 Safari/604.1', '2026-12-22 09:17:10'),
(96, 4, 'CREATE', 'EGG_COLLECTION', '1', NULL, '{\"collection_no\":\"EGG-20261222-6443\",\"added_pieces\":6030,\"new_total_pieces\":6770}', NULL, NULL, '2026-12-22 09:17:40'),
(97, 4, 'CREATE', 'Poultry & Egg', NULL, NULL, '{\"description\":\"Collected 6030 eggs into unified egg stock (New Total: 6770 pcs)\"}', '103.153.155.40', 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.2 Mobile/15E148 Safari/604.1', '2026-12-22 09:17:40'),
(98, 4, 'CREATE', 'EGG_COLLECTION', '1', NULL, '{\"collection_no\":\"EGG-20261222-2859\",\"added_pieces\":6060,\"new_total_pieces\":12830}', NULL, NULL, '2026-12-22 09:18:06'),
(99, 4, 'CREATE', 'Poultry & Egg', NULL, NULL, '{\"description\":\"Collected 6060 eggs into unified egg stock (New Total: 12830 pcs)\"}', '103.153.155.40', 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.2 Mobile/15E148 Safari/604.1', '2026-12-22 09:18:06'),
(100, 4, 'CREATE', 'POS / Sales', '12', NULL, '{\"description\":\"Created sales invoice \\\"ORD-20261222-1781\\\" for ৳ 112,716 (Paid: ৳ 0, Due: ৳ 112716.00000000001)\",\"order_no\":\"ORD-20261222-1781\",\"total\":112716.00000000001,\"paid\":0,\"customer_id\":1}', NULL, NULL, '2026-12-22 09:18:46'),
(101, 3, 'LOGIN', 'Auth & Sessions', NULL, NULL, '{\"description\":\"User \\\"CodeNext IT\\\" (dev@arafatpoultry.com) logged in successfully with role \\\"super_admin\\\"\"}', '103.81.29.31', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Safari/537.36', '2026-12-23 05:58:30'),
(102, 2, 'LOGIN', 'Auth & Sessions', NULL, NULL, '{\"description\":\"User \\\"Arafat Hossain\\\" (admin2@arafatpoultry.com) logged in successfully with role \\\"admin\\\"\"}', '103.153.155.40', 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.2 Mobile/15E148 Safari/604.1', '2026-12-24 08:37:34'),
(103, 4, 'LOGIN', 'Auth & Sessions', NULL, NULL, '{\"description\":\"User \\\"Mahti Mahmud Sayem\\\" (sayem@arafatpoultry.com) logged in successfully with role \\\"manager\\\"\"}', '103.153.155.40', 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.2 Mobile/15E148 Safari/604.1', '2026-12-24 10:54:56'),
(104, 4, 'CREATE', 'EGG_COLLECTION', '1', NULL, '{\"collection_no\":\"EGG-20261224-3228\",\"added_pieces\":6030,\"new_total_pieces\":6740}', NULL, NULL, '2026-12-24 10:56:16'),
(105, 4, 'CREATE', 'Poultry & Egg', NULL, NULL, '{\"description\":\"Collected 6030 eggs into unified egg stock (New Total: 6740 pcs)\"}', '103.153.155.40', 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.2 Mobile/15E148 Safari/604.1', '2026-12-24 10:56:16'),
(106, 4, 'CREATE', 'EGG_COLLECTION', '1', NULL, '{\"collection_no\":\"EGG-20261224-7708\",\"added_pieces\":6060,\"new_total_pieces\":12800}', NULL, NULL, '2026-12-24 10:56:32'),
(107, 4, 'CREATE', 'Poultry & Egg', NULL, NULL, '{\"description\":\"Collected 6060 eggs into unified egg stock (New Total: 12800 pcs)\"}', '103.153.155.40', 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.2 Mobile/15E148 Safari/604.1', '2026-12-24 10:56:32'),
(108, 4, 'CREATE', 'POS / Sales', '13', NULL, '{\"description\":\"Created sales invoice \\\"ORD-20261224-7534\\\" for ৳ 111,555 (Paid: ৳ 0, Due: ৳ 111555)\",\"order_no\":\"ORD-20261224-7534\",\"total\":111555,\"paid\":0,\"customer_id\":1}', NULL, NULL, '2026-12-24 10:58:56'),
(109, 4, 'LOGIN', 'Auth & Sessions', NULL, NULL, '{\"description\":\"User \\\"Mahti Mahmud Sayem\\\" (sayem@arafatpoultry.com) logged in successfully with role \\\"manager\\\"\"}', '103.153.155.40', 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Mobile Safari/537.36', '2026-12-26 03:13:29'),
(110, 4, 'CREATE', 'EGG_COLLECTION', '1', NULL, '{\"collection_no\":\"EGG-20261226-2761\",\"added_pieces\":6030,\"new_total_pieces\":6770}', NULL, NULL, '2026-12-26 03:14:14'),
(111, 4, 'CREATE', 'Poultry & Egg', NULL, NULL, '{\"description\":\"Collected 6030 eggs into unified egg stock (New Total: 6770 pcs)\"}', '103.153.155.40', 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Mobile Safari/537.36', '2026-12-26 03:14:14'),
(112, 4, 'CREATE', 'EGG_COLLECTION', '1', NULL, '{\"collection_no\":\"EGG-20261226-2639\",\"added_pieces\":6660,\"new_total_pieces\":13430}', NULL, NULL, '2026-12-26 03:15:38'),
(113, 4, 'CREATE', 'Poultry & Egg', NULL, NULL, '{\"description\":\"Collected 6660 eggs into unified egg stock (New Total: 13430 pcs)\"}', '103.153.155.40', 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Mobile Safari/537.36', '2026-12-26 03:15:38'),
(114, 4, 'CREATE', 'FEED', NULL, NULL, '{\"description\":\"Feed stock added from Imam Hasmi: মুরগির ফিড (Poultry Feed) (215.00 bags / 10750.00 kg, Bill: ৳576200, Paid: ৳0, Egg Credit: ৳0, Due: ৳576200)\"}', '103.153.155.40', 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Mobile Safari/537.36', '2026-12-26 03:19:34'),
(115, 4, 'UPDATE', 'FEED', '1', NULL, '{\"description\":\"Updated feed stock #FEED-20261222-2119 (Imam Hasmi): 215.00 bags, Bill: ৳576200\"}', '103.153.155.40', 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Mobile Safari/537.36', '2026-12-26 03:20:20'),
(116, 4, 'DUE_COLLECTION', 'Suppliers', '3', NULL, '{\"description\":\"Paid supplier due ৳ 529,281 to \\\"Imam Hasmi\\\". Remaining Payable: ৳ 46,919. Method: Cash.\"}', '103.153.155.40', 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Mobile Safari/537.36', '2026-12-26 03:21:33'),
(117, 4, 'DUE_COLLECTION', 'Customers & Dues', '1', NULL, '{\"description\":\"Collected customer due: ৳ 529,281.5 from \\\"Imam Hasmi\\\" (CUST-0001). Remaining Due: ৳ 0. Method: Cash.\"}', '103.153.155.40', 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Mobile Safari/537.36', '2026-12-26 03:21:48'),
(118, 4, 'CREATE', 'Expenses', '2', NULL, '{\"description\":\"Recorded expense of ৳ 60,000 (General Expense) via Cash\"}', '103.153.155.40', 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Mobile Safari/537.36', '2026-12-26 03:26:54'),
(119, 4, 'CREATE', 'POS / Sales', '14', NULL, '{\"description\":\"Created sales invoice \\\"ORD-20261226-5907\\\" for ৳ 111,780 (Paid: ৳ 0, Due: ৳ 111779.99999999999)\",\"order_no\":\"ORD-20261226-5907\",\"total\":111779.99999999999,\"paid\":0,\"customer_id\":1}', NULL, NULL, '2026-12-26 09:57:33'),
(120, 4, 'DUE_COLLECTION', 'Suppliers', '4', NULL, '{\"description\":\"Paid supplier due ৳ 46,919 to \\\"Imam Hasmi\\\". Remaining Payable: ৳ 0. Method: Cash.\"}', '37.111.231.131', 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Mobile Safari/537.36', '2026-12-26 10:00:14'),
(121, 4, 'DUE_COLLECTION', 'Customers & Dues', '1', NULL, '{\"description\":\"Collected customer due: ৳ 46,919 from \\\"Imam Hasmi\\\" (CUST-0001). Remaining Due: ৳ 64861. Method: Cash.\"}', '37.111.231.131', 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Mobile Safari/537.36', '2026-12-26 10:01:00'),
(122, 4, 'CREATE', 'EGG_COLLECTION', '1', NULL, '{\"collection_no\":\"EGG-20261226-9535\",\"added_pieces\":6180,\"new_total_pieces\":7460}', NULL, NULL, '2026-12-26 10:02:09'),
(123, 4, 'CREATE', 'Poultry & Egg', NULL, NULL, '{\"description\":\"Collected 6180 eggs into unified egg stock (New Total: 7460 pcs)\"}', '37.111.231.131', 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Mobile Safari/537.36', '2026-12-26 10:02:09'),
(124, 4, 'LOGIN', 'Auth & Sessions', NULL, NULL, '{\"description\":\"User \\\"Mahti Mahmud Sayem\\\" (sayem@arafatpoultry.com) logged in successfully with role \\\"manager\\\"\"}', '37.111.231.177', 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Mobile Safari/537.36', '2026-12-27 09:42:28'),
(125, 4, 'CREATE', 'EGG_COLLECTION', '1', NULL, '{\"collection_no\":\"EGG-20261227-2839\",\"added_pieces\":6150,\"new_total_pieces\":13610}', NULL, NULL, '2026-12-27 09:42:55'),
(126, 4, 'CREATE', 'Poultry & Egg', NULL, NULL, '{\"description\":\"Collected 6150 eggs into unified egg stock (New Total: 13610 pcs)\"}', '37.111.231.177', 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Mobile Safari/537.36', '2026-12-27 09:42:55'),
(127, 3, 'LOGIN', 'Auth & Sessions', NULL, NULL, '{\"description\":\"User \\\"CodeNext IT\\\" (dev@arafatpoultry.com) logged in successfully with role \\\"super_admin\\\"\"}', '103.31.179.120', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Safari/537.36', '2026-12-28 05:11:19'),
(128, 4, 'CREATE', 'EGG_COLLECTION', '1', NULL, '{\"collection_no\":\"EGG-20261228-7809\",\"added_pieces\":6120,\"new_total_pieces\":19730}', NULL, NULL, '2026-12-28 09:42:16'),
(129, 4, 'CREATE', 'Poultry & Egg', NULL, NULL, '{\"description\":\"Collected 6120 eggs into unified egg stock (New Total: 19730 pcs)\"}', '37.111.229.10', 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Mobile Safari/537.36', '2026-12-28 09:42:16'),
(130, 1, 'CREATE', 'POS / Sales', '15', NULL, '{\"description\":\"Created sales invoice \\\"ORD-20261228-1577\\\" for ৳ 112,270.5 (Paid: ৳ 0, Due: ৳ 112270.5)\",\"order_no\":\"ORD-20261228-1577\",\"total\":112270.5,\"paid\":0,\"customer_id\":1}', NULL, NULL, '2026-12-28 09:44:32'),
(131, 4, 'LOGIN', 'Auth & Sessions', NULL, NULL, '{\"description\":\"User \\\"Mahti Mahmud Sayem\\\" (sayem@arafatpoultry.com) logged in successfully with role \\\"manager\\\"\"}', '37.111.229.10', 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Mobile Safari/537.36', '2026-12-28 09:44:40'),
(132, 4, 'CREATE', 'EGG_COLLECTION', '1', NULL, '{\"collection_no\":\"EGG-20261229-3460\",\"added_pieces\":6030,\"new_total_pieces\":13490}', NULL, NULL, '2026-12-29 09:38:42'),
(133, 4, 'CREATE', 'Poultry & Egg', NULL, NULL, '{\"description\":\"Collected 6030 eggs into unified egg stock (New Total: 13490 pcs)\"}', '37.111.229.219', 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Mobile Safari/537.36', '2026-12-29 09:38:42'),
(134, 3, 'LOGIN', 'Auth & Sessions', NULL, NULL, '{\"description\":\"User \\\"CodeNext IT\\\" (dev@arafatpoultry.com) logged in successfully with role \\\"super_admin\\\"\"}', '103.31.179.120', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Safari/537.36', '2026-12-29 16:31:24'),
(135, 3, 'CREATE', 'Users & Roles', '5', NULL, '{\"description\":\"Created new user account for \\\"Naeam\\\" (naeam@arafatpoultry.com) with role \\\"staff\\\"\"}', '103.31.179.120', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Safari/537.36', '2026-12-29 16:32:28'),
(136, 3, 'CREATE', 'Users & Roles', '6', NULL, '{\"description\":\"Created new user account for \\\"Badhon\\\" (badhon@arafatpoultry.com) with role \\\"staff\\\"\"}', '103.31.179.120', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Safari/537.36', '2026-12-29 16:32:59'),
(137, 3, 'LOGOUT', 'Auth & Sessions', NULL, NULL, '{\"description\":\"User \\\"CodeNext IT\\\" (dev@arafatpoultry.com) logged out\"}', '103.31.179.120', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Safari/537.36', '2026-12-29 16:33:06'),
(138, 6, 'LOGIN', 'Auth & Sessions', NULL, NULL, '{\"description\":\"User \\\"Badhon\\\" (badhon@arafatpoultry.com) logged in successfully with role \\\"staff\\\"\"}', '103.31.179.120', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Safari/537.36', '2026-12-29 16:33:10'),
(139, 3, 'LOGIN', 'Auth & Sessions', NULL, NULL, '{\"description\":\"User \\\"CodeNext IT\\\" (dev@arafatpoultry.com) logged in successfully with role \\\"super_admin\\\"\"}', '103.31.179.120', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Safari/537.36', '2026-12-29 16:33:32'),
(140, 6, 'LOGOUT', 'Auth & Sessions', NULL, NULL, '{\"description\":\"User \\\"Badhon\\\" (badhon@arafatpoultry.com) logged out\"}', '103.31.179.120', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Safari/537.36', '2026-12-29 16:38:05'),
(141, 3, 'LOGIN', 'Auth & Sessions', NULL, NULL, '{\"description\":\"User \\\"CodeNext IT\\\" (dev@arafatpoultry.com) logged in successfully with role \\\"super_admin\\\"\"}', '103.31.179.120', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Safari/537.36', '2026-12-29 16:38:10'),
(142, 3, 'LOGOUT', 'Auth & Sessions', NULL, NULL, '{\"description\":\"User \\\"CodeNext IT\\\" (dev@arafatpoultry.com) logged out\"}', '103.81.29.31', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Safari/537.36', '2026-12-30 08:58:37'),
(143, 3, 'LOGIN', 'Auth & Sessions', NULL, NULL, '{\"description\":\"User \\\"CodeNext IT\\\" (dev@arafatpoultry.com) logged in successfully with role \\\"super_admin\\\"\"}', '103.81.29.31', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Safari/537.36', '2026-12-30 08:58:41'),
(144, 3, 'LOGOUT', 'Auth & Sessions', NULL, NULL, '{\"description\":\"User \\\"CodeNext IT\\\" (dev@arafatpoultry.com) logged out\"}', '103.81.29.31', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Safari/537.36', '2026-12-30 08:59:02'),
(145, 6, 'LOGIN', 'Auth & Sessions', NULL, NULL, '{\"description\":\"User \\\"Badhon\\\" (badhon@arafatpoultry.com) logged in successfully with role \\\"staff\\\"\"}', '103.81.29.31', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Safari/537.36', '2026-12-30 08:59:07'),
(146, 6, 'LOGOUT', 'Auth & Sessions', NULL, NULL, '{\"description\":\"User \\\"Badhon\\\" (badhon@arafatpoultry.com) logged out\"}', '103.81.29.26', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Safari/537.36', '2026-12-30 08:59:53'),
(147, 3, 'LOGIN', 'Auth & Sessions', NULL, NULL, '{\"description\":\"User \\\"CodeNext IT\\\" (dev@arafatpoultry.com) logged in successfully with role \\\"super_admin\\\"\"}', '103.81.29.26', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Safari/537.36', '2026-12-30 08:59:59'),
(148, 4, 'LOGIN', 'Auth & Sessions', NULL, NULL, '{\"description\":\"User \\\"Mahti Mahmud Sayem\\\" (sayem@arafatpoultry.com) logged in successfully with role \\\"manager\\\"\"}', '37.111.224.158', 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Mobile Safari/537.36', '2026-12-30 09:20:14'),
(149, 4, 'CREATE', 'EGG_COLLECTION', '3', NULL, '{\"collection_id\":3,\"collection_no\":\"EGG-20261230-2047\",\"added_pieces\":6120,\"new_total_pieces\":19610}', NULL, NULL, '2026-12-30 09:20:46'),
(150, 4, 'CREATE', 'Poultry & Egg', NULL, NULL, '{\"description\":\"Collected 6120 eggs into unified egg stock (New Total: 19610 pcs)\"}', '37.111.224.158', 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Mobile Safari/537.36', '2026-12-30 09:20:46'),
(151, 4, 'CREATE', 'POS / Sales', '16', NULL, '{\"description\":\"Created sales invoice \\\"ORD-20261230-5529\\\" for ৳ 108000.00 (Paid: ৳ 0.00, Due: ৳ 108000.00)\",\"order_no\":\"ORD-20261230-5529\",\"sub_total\":108000,\"discount_amount\":0,\"delivery_charge\":0,\"total\":108000,\"paid\":0,\"due\":108000,\"customer_id\":1}', NULL, NULL, '2026-12-30 09:22:20');

-- --------------------------------------------------------

--
-- Table structure for table `brands`
--

CREATE TABLE `brands` (
  `id` bigint UNSIGNED NOT NULL,
  `name` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  `logo` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `status` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  `user_id` bigint UNSIGNED NOT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `brands`
--

INSERT INTO `brands` (`id`, `name`, `logo`, `status`, `user_id`, `created_at`, `updated_at`) VALUES
(1, 'General', NULL, 'active', 1, '2026-11-29 10:40:14', '2026-11-29 10:40:14');

-- --------------------------------------------------------

--
-- Table structure for table `business_units`
--

CREATE TABLE `business_units` (
  `id` bigint UNSIGNED NOT NULL,
  `code` varchar(50) COLLATE utf8mb4_unicode_ci NOT NULL,
  `name` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  `status` varchar(50) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'active',
  `user_id` bigint UNSIGNED NOT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `business_units`
--

INSERT INTO `business_units` (`id`, `code`, `name`, `status`, `user_id`, `created_at`, `updated_at`) VALUES
(1, 'FEED', 'পোল্ট্রি ও মাছের খাদ্য ব্যবসা', 'active', 1, '2026-11-28 03:45:42', '2026-11-28 03:45:42'),
(2, 'POULTRY', 'পোল্ট্রি ও লেয়ার ফার্ম (Poultry & Layer Operations)', 'active', 1, '2026-11-29 10:40:15', '2026-11-29 10:40:15'),
(3, 'EGG', 'ডিম উৎপাদন ও খামার (Egg Production & Sales)', 'active', 1, '2026-11-29 10:40:15', '2026-11-29 10:40:15'),
(4, 'FISH', 'পুকুরে মাছ চাষ (Own-Pond Fish Farming)', 'active', 1, '2026-11-29 10:40:15', '2026-11-29 10:40:15'),
(5, 'GENERAL', 'সাধারণ ও কেন্দ্রীয় পরিচালনা (General Operations)', 'active', 1, '2026-11-29 10:40:15', '2026-11-29 10:40:15');

-- --------------------------------------------------------

--
-- Table structure for table `cache`
--

CREATE TABLE `cache` (
  `key` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  `value` mediumtext COLLATE utf8mb4_unicode_ci NOT NULL,
  `expiration` int NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `cache`
--

INSERT INTO `cache` (`key`, `value`, `expiration`) VALUES
('medication_schedules_v1', '[]', 2147483647),
('STAGE_AGE_CONFIG_POULTRY', '{\"stage1MaxDays\":90,\"stage2MaxDays\":119,\"stage1WeightG\":45,\"stage2WeightG\":850,\"stage3WeightG\":1600,\"customWeightsEnabled\":true}', 2147483647);

-- --------------------------------------------------------

--
-- Table structure for table `cache_locks`
--

CREATE TABLE `cache_locks` (
  `key` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  `owner` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  `expiration` int NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------

--
-- Table structure for table `cancelled_tiles`
--

CREATE TABLE `cancelled_tiles` (
  `id` bigint UNSIGNED NOT NULL,
  `order_id` bigint UNSIGNED NOT NULL,
  `order_no` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  `customer_id` bigint UNSIGNED DEFAULT NULL,
  `customer_name` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `customer_mobile` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `items_data` json NOT NULL,
  `total_amount` decimal(10,2) NOT NULL DEFAULT '0.00',
  `total_items` decimal(10,2) NOT NULL DEFAULT '0.00',
  `reason` text COLLATE utf8mb4_unicode_ci,
  `cancelled_by` bigint UNSIGNED DEFAULT NULL,
  `cancelled_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------

--
-- Table structure for table `categories`
--

CREATE TABLE `categories` (
  `id` bigint UNSIGNED NOT NULL,
  `category_name` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  `img_url` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `status` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  `user_id` bigint UNSIGNED NOT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `categories`
--

INSERT INTO `categories` (`id`, `category_name`, `img_url`, `status`, `user_id`, `created_at`, `updated_at`) VALUES
(1, 'পোল্ট্রি ফিড (Feed)', NULL, 'active', 1, '2026-11-29 10:40:14', '2026-11-29 10:40:14'),
(2, 'ডিম (Poultry Eggs)', NULL, 'active', 1, '2026-11-29 10:40:15', '2026-11-29 10:40:15'),
(3, 'মাছ (Fisheries)', NULL, 'active', 1, '2026-11-29 10:40:15', '2026-11-29 10:40:15'),
(4, 'মুরগি ও বাচ্চা (Poultry)', NULL, 'active', 1, '2026-11-29 10:40:15', '2026-11-29 10:40:15');

-- --------------------------------------------------------

--
-- Table structure for table `challans`
--

CREATE TABLE `challans` (
  `id` bigint UNSIGNED NOT NULL,
  `challan_no` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  `order_id` bigint UNSIGNED NOT NULL,
  `customer_id` bigint UNSIGNED NOT NULL,
  `challan_date` date NOT NULL DEFAULT (curdate()),
  `delivery_address` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `driver_name` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `driver_phone` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `vehicle_no` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `status` varchar(50) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'DELIVERED',
  `note` text COLLATE utf8mb4_unicode_ci,
  `user_id` bigint UNSIGNED NOT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------

--
-- Table structure for table `challan_items`
--

CREATE TABLE `challan_items` (
  `id` bigint UNSIGNED NOT NULL,
  `challan_id` bigint UNSIGNED NOT NULL,
  `order_detail_id` bigint UNSIGNED DEFAULT NULL,
  `product_id` bigint UNSIGNED NOT NULL,
  `product_name` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  `product_code` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `quantity` decimal(12,2) NOT NULL,
  `unit` varchar(50) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------

--
-- Table structure for table `customers`
--

CREATE TABLE `customers` (
  `id` bigint UNSIGNED NOT NULL,
  `customer_id` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  `customer_name` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  `address_details` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `date` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `mobile` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  `email` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `img_url` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `nid` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `previous_due_amount` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `district_id` bigint UNSIGNED DEFAULT NULL,
  `upazila_id` bigint UNSIGNED DEFAULT NULL,
  `thana_id` bigint UNSIGNED DEFAULT NULL,
  `user_id` bigint UNSIGNED NOT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `location_id` bigint UNSIGNED DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `customers`
--

INSERT INTO `customers` (`id`, `customer_id`, `customer_name`, `address_details`, `date`, `mobile`, `email`, `img_url`, `nid`, `previous_due_amount`, `district_id`, `upazila_id`, `thana_id`, `user_id`, `created_at`, `updated_at`, `location_id`) VALUES
(1, 'CUST-0001', 'Imam Hasmi', 'meril baypas', NULL, '1', NULL, NULL, NULL, '285131.50', NULL, NULL, NULL, 4, '2026-12-02 09:36:05', '2026-12-02 09:36:05', NULL);

-- --------------------------------------------------------

--
-- Table structure for table `customer_payment_details`
--

CREATE TABLE `customer_payment_details` (
  `id` bigint UNSIGNED NOT NULL,
  `paid_amount` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `discount_amount` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `due_amount` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `previous_due_amount` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `due_collection_date` date DEFAULT NULL,
  `payment_method` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `transaction_id` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `payment_status` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `customer_id` bigint UNSIGNED NOT NULL,
  `user_id` bigint UNSIGNED NOT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `customer_payment_details`
--

INSERT INTO `customer_payment_details` (`id`, `paid_amount`, `discount_amount`, `due_amount`, `previous_due_amount`, `due_collection_date`, `payment_method`, `transaction_id`, `payment_status`, `customer_id`, `user_id`, `created_at`, `updated_at`) VALUES
(1, '400000', '0', '151923.5', '551923.5', '2026-12-13', 'Cash', NULL, 'Partial', 1, 4, '2026-12-13 10:03:28', '2026-12-13 10:03:28'),
(2, '300000', '0', '80301.5', '380301.5', '2026-12-15', 'Cash', NULL, 'Partial', 1, 4, '2026-12-16 09:21:32', '2026-12-16 09:21:32'),
(3, '529281.5', '0', '0', '529281.5', '2026-12-26', 'Cash', NULL, 'Paid', 1, 4, '2026-12-26 03:21:48', '2026-12-26 03:21:48'),
(4, '46919', '0', '64861', '111780', '2026-12-26', 'Cash', NULL, 'Partial', 1, 4, '2026-12-26 10:00:59', '2026-12-26 10:00:59');

-- --------------------------------------------------------

--
-- Table structure for table `districts`
--

CREATE TABLE `districts` (
  `id` bigint UNSIGNED NOT NULL,
  `district_name` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  `status` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  `user_id` bigint UNSIGNED NOT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------

--
-- Table structure for table `egg_collections`
--

CREATE TABLE `egg_collections` (
  `id` bigint UNSIGNED NOT NULL,
  `collection_no` varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL,
  `flock_id` bigint UNSIGNED NOT NULL,
  `collection_date` date NOT NULL DEFAULT (curdate()),
  `total_collected` int NOT NULL DEFAULT '0',
  `rejected_breakage` int NOT NULL DEFAULT '0',
  `accepted_quantity` int NOT NULL DEFAULT '0',
  `allocated_expenses` decimal(15,2) NOT NULL DEFAULT '0.00',
  `cost_per_accepted_egg` decimal(10,4) NOT NULL DEFAULT '0.0000',
  `status` varchar(50) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'COMPLETED',
  `note` text COLLATE utf8mb4_unicode_ci,
  `user_id` bigint UNSIGNED NOT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `egg_collections`
--

INSERT INTO `egg_collections` (`id`, `collection_no`, `flock_id`, `collection_date`, `total_collected`, `rejected_breakage`, `accepted_quantity`, `allocated_expenses`, `cost_per_accepted_egg`, `status`, `note`, `user_id`, `created_at`, `updated_at`) VALUES
(1, 'EGG-20261201-2315', 1, '2026-12-01', 240, 0, 240, 0.00, 0.0000, 'COMPLETED', 'নষ্ট/ফাটা ডিম: 0 টি', 4, '2026-12-01 08:20:40', '2026-12-01 08:20:40'),
(2, 'EGG-20261202-1138', 1, '2026-12-02', 0, 0, 0, 0.00, 0.0000, 'COMPLETED', 'নষ্ট/ফাটা ডিম: 0 টি', 4, '2026-12-02 09:32:06', '2026-12-02 09:32:06'),
(3, 'EGG-20261230-2047', 1, '2026-12-30', 6120, 0, 6120, 0.00, 0.0000, 'COMPLETED', NULL, 4, '2026-12-30 09:20:46', '2026-12-30 09:20:46');

-- --------------------------------------------------------

--
-- Table structure for table `egg_collection_grades`
--

CREATE TABLE `egg_collection_grades` (
  `id` bigint UNSIGNED NOT NULL,
  `collection_id` bigint UNSIGNED NOT NULL,
  `product_id` bigint UNSIGNED NOT NULL,
  `grade_name` varchar(50) COLLATE utf8mb4_unicode_ci NOT NULL,
  `quantity_pieces` int NOT NULL DEFAULT '0',
  `tray_capacity` int NOT NULL DEFAULT '30',
  `trays_equivalent` decimal(10,2) NOT NULL DEFAULT '0.00',
  `unit_cost` decimal(10,4) NOT NULL DEFAULT '0.0000',
  `total_cost` decimal(15,2) NOT NULL DEFAULT '0.00',
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `egg_collection_grades`
--

INSERT INTO `egg_collection_grades` (`id`, `collection_id`, `product_id`, `grade_name`, `quantity_pieces`, `tray_capacity`, `trays_equivalent`, `unit_cost`, `total_cost`, `created_at`) VALUES
(1, 1, 1, 'Grade A (Large)', 240, 30, 8.00, 0.0000, 0.00, '2026-12-01 08:20:41'),
(2, 2, 1, 'Grade A (Large)', 0, 30, 0.00, 0.0000, 0.00, '2026-12-02 09:32:06'),
(3, 3, 1, 'Unified Egg Stock', 6120, 30, 204.00, 0.0000, 0.00, '2026-12-30 09:20:46');

-- --------------------------------------------------------

--
-- Table structure for table `egg_regradings`
--

CREATE TABLE `egg_regradings` (
  `id` bigint UNSIGNED NOT NULL,
  `regrade_no` varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL,
  `source_product_id` bigint UNSIGNED NOT NULL,
  `destination_product_id` bigint UNSIGNED NOT NULL,
  `quantity_pieces` int NOT NULL DEFAULT '0',
  `date` date NOT NULL DEFAULT (curdate()),
  `note` text COLLATE utf8mb4_unicode_ci,
  `user_id` bigint UNSIGNED NOT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------

--
-- Table structure for table `expenses`
--

CREATE TABLE `expenses` (
  `id` bigint UNSIGNED NOT NULL,
  `expense_type_id` bigint UNSIGNED NOT NULL,
  `staff_id` bigint UNSIGNED DEFAULT NULL,
  `expense_amount` decimal(10,2) NOT NULL,
  `expense_details` longtext COLLATE utf8mb4_unicode_ci,
  `date` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  `user_id` bigint UNSIGNED NOT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `expenses`
--

INSERT INTO `expenses` (`id`, `expense_type_id`, `staff_id`, `expense_amount`, `expense_details`, `date`, `user_id`, `created_at`, `updated_at`) VALUES
(1, 2, NULL, 8400.00, NULL, '2026-12-10', 4, '2026-12-10 09:37:41', '2026-12-10 09:37:41'),
(2, 3, NULL, 60000.00, NULL, '2026-12-26', 4, '2026-12-26 03:26:54', '2026-12-26 03:26:54');

-- --------------------------------------------------------

--
-- Table structure for table `expense_types`
--

CREATE TABLE `expense_types` (
  `id` bigint UNSIGNED NOT NULL,
  `type_name` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  `status` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  `user_id` bigint UNSIGNED NOT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `expense_types`
--

INSERT INTO `expense_types` (`id`, `type_name`, `status`, `user_id`, `created_at`, `updated_at`) VALUES
(1, 'খাবার ও ফিড', 'active', 1, '2026-11-29 10:40:15', '2026-11-29 10:40:15'),
(2, 'ওষুধ ও ভ্যাকসিন', 'active', 1, '2026-11-29 10:40:15', '2026-11-29 10:40:15'),
(3, 'কর্মচারী বেতন ও মজুরি', 'active', 1, '2026-11-29 10:40:15', '2026-11-29 10:40:15'),
(4, 'বিদ্যুৎ ও পানি বিল', 'active', 1, '2026-11-29 10:40:15', '2026-11-29 10:40:15'),
(5, 'পরিবহন ও যাতায়াত', 'active', 1, '2026-11-29 10:40:15', '2026-11-29 10:40:15'),
(6, 'সাধারণ ও অন্যান্য খরচ', 'active', 1, '2026-11-29 10:40:15', '2026-11-29 10:40:15');

-- --------------------------------------------------------

--
-- Table structure for table `failed_jobs`
--

CREATE TABLE `failed_jobs` (
  `id` bigint UNSIGNED NOT NULL,
  `uuid` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  `connection` text COLLATE utf8mb4_unicode_ci NOT NULL,
  `queue` text COLLATE utf8mb4_unicode_ci NOT NULL,
  `payload` longtext COLLATE utf8mb4_unicode_ci NOT NULL,
  `exception` longtext COLLATE utf8mb4_unicode_ci NOT NULL,
  `failed_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------

--
-- Table structure for table `feed_products`
--

CREATE TABLE `feed_products` (
  `id` bigint UNSIGNED NOT NULL,
  `product_id` bigint UNSIGNED NOT NULL,
  `feed_type` varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL,
  `target_type` varchar(50) COLLATE utf8mb4_unicode_ci NOT NULL,
  `bag_weight_kg` decimal(8,2) NOT NULL DEFAULT '50.00',
  `manufacturer` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `protein_percent` decimal(5,2) DEFAULT NULL,
  `batch_no` varchar(100) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `expiry_date` date DEFAULT NULL,
  `user_id` bigint UNSIGNED NOT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `feed_products`
--

INSERT INTO `feed_products` (`id`, `product_id`, `feed_type`, `target_type`, `bag_weight_kg`, `manufacturer`, `protein_percent`, `batch_no`, `expiry_date`, `user_id`, `created_at`, `updated_at`) VALUES
(1, 3, 'Poultry Feed', 'POULTRY', 50.00, NULL, NULL, NULL, NULL, 4, '2026-12-26 03:19:34', '2026-12-26 03:19:34');

-- --------------------------------------------------------

--
-- Table structure for table `financial_accounts`
--

CREATE TABLE `financial_accounts` (
  `id` bigint UNSIGNED NOT NULL,
  `account_name` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  `account_type` varchar(50) COLLATE utf8mb4_unicode_ci NOT NULL,
  `account_number` varchar(100) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `bank_name` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `branch_name` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `balance` decimal(15,2) NOT NULL DEFAULT '0.00',
  `status` varchar(50) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'active',
  `user_id` bigint UNSIGNED NOT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `financial_accounts`
--

INSERT INTO `financial_accounts` (`id`, `account_name`, `account_type`, `account_number`, `bank_name`, `branch_name`, `balance`, `status`, `user_id`, `created_at`, `updated_at`) VALUES
(1, 'নগদ ক্যাশ (Main Cash)', 'CASH', NULL, NULL, NULL, 631600.50, 'active', 1, '2026-11-29 10:40:15', '2026-11-29 10:40:15'),
(2, 'বিকাশ অ্যাকাউন্ট (bKash)', 'MFS', NULL, NULL, NULL, 0.00, 'active', 1, '2026-11-29 10:40:15', '2026-11-29 10:40:15'),
(3, 'নগদ অ্যাকাউন্ট (Nagad)', 'MFS', NULL, NULL, NULL, 0.00, 'active', 1, '2026-11-29 10:40:15', '2026-11-29 10:40:15'),
(4, 'ব্যাংক হিসাব (Bank Account)', 'BANK', NULL, NULL, NULL, -1365505.00, 'active', 1, '2026-11-29 10:40:15', '2026-11-29 10:40:15');

-- --------------------------------------------------------

--
-- Table structure for table `financial_transactions`
--

CREATE TABLE `financial_transactions` (
  `id` bigint UNSIGNED NOT NULL,
  `account_id` bigint UNSIGNED NOT NULL,
  `business_unit_id` bigint UNSIGNED DEFAULT NULL,
  `transaction_type` varchar(50) COLLATE utf8mb4_unicode_ci NOT NULL,
  `amount` decimal(15,2) NOT NULL,
  `reference_type` varchar(50) COLLATE utf8mb4_unicode_ci NOT NULL,
  `reference_id` bigint UNSIGNED DEFAULT NULL,
  `reference_no` varchar(100) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `balance_after` decimal(15,2) NOT NULL,
  `date` date NOT NULL DEFAULT (curdate()),
  `note` text COLLATE utf8mb4_unicode_ci,
  `user_id` bigint UNSIGNED NOT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `financial_transactions`
--

INSERT INTO `financial_transactions` (`id`, `account_id`, `business_unit_id`, `transaction_type`, `amount`, `reference_type`, `reference_id`, `reference_no`, `balance_after`, `date`, `note`, `user_id`, `created_at`) VALUES
(4, 4, NULL, 'OUTFLOW', 1365505.00, 'PURCHASE_PAYMENT', 2, 'BRAC BANK PLC', -1365505.00, '2026-12-03', 'Supplier Due Payment to Imam Hasmi', 4, '2026-12-03 04:51:24'),
(5, 1, NULL, 'OUTFLOW', 8400.00, 'EXPENSE', 1, 'EXP-1', -8400.00, '2026-12-10', 'Expense: 2', 4, '2026-12-10 09:37:41'),
(6, 1, NULL, 'INFLOW', 400000.00, 'DUE_COLLECTION', 1, 'DUE-1', 391600.00, '2026-12-13', 'Customer Due Collection from Imam Hasmi | ইনভয়েস: ORD-20261205-9525, ORD-20261206-3901, ORD-20261208-8196, ORD-20261210-7218', 4, '2026-12-13 10:03:28'),
(7, 1, NULL, 'INFLOW', 300000.00, 'DUE_COLLECTION', 2, 'DUE-2', 691600.00, '2026-12-15', 'Customer Due Collection from Imam Hasmi | ইনভয়েস: ORD-20261210-7218, ORD-20261212-1808, ORD-20261214-7715, ORD-20261216-5550', 4, '2026-12-16 09:21:32'),
(8, 1, NULL, 'OUTFLOW', 529281.00, 'PURCHASE_PAYMENT', 3, 'SUP-PAY-3', 162319.00, '2026-12-26', 'Supplier Due Payment to Imam Hasmi | ক্রয় মেমো: FEED-20261222-2119', 4, '2026-12-26 03:21:33'),
(9, 1, NULL, 'INFLOW', 529281.50, 'DUE_COLLECTION', 3, 'DUE-3', 691600.50, '2026-12-26', 'Customer Due Collection from Imam Hasmi | ইনভয়েস: ORD-20261216-5550, ORD-20261219-2632, ORD-20261220-5421, ORD-20261222-1781, ORD-20261224-7534', 4, '2026-12-26 03:21:48'),
(10, 1, NULL, 'OUTFLOW', 60000.00, 'EXPENSE', 2, 'EXP-2', 631600.50, '2026-12-26', 'Expense: 3', 4, '2026-12-26 03:26:54'),
(11, 1, NULL, 'OUTFLOW', 46919.00, 'PURCHASE_PAYMENT', 4, 'SUP-PAY-4', 584681.50, '2026-12-26', 'Supplier Due Payment to Imam Hasmi | ক্রয় মেমো: FEED-20261222-2119', 4, '2026-12-26 10:00:14'),
(12, 1, NULL, 'INFLOW', 46919.00, 'DUE_COLLECTION', 4, 'DUE-4', 631600.50, '2026-12-26', 'Customer Due Collection from Imam Hasmi | ইনভয়েস: ORD-20261226-5907', 4, '2026-12-26 10:00:59');

-- --------------------------------------------------------

--
-- Table structure for table `fish_batches`
--

CREATE TABLE `fish_batches` (
  `id` bigint UNSIGNED NOT NULL,
  `batch_no` varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL,
  `pond_id` bigint UNSIGNED NOT NULL,
  `species_id` bigint UNSIGNED NOT NULL,
  `product_id` bigint UNSIGNED DEFAULT NULL,
  `stocking_date` date NOT NULL DEFAULT (curdate()),
  `fingerling_count` int NOT NULL DEFAULT '0',
  `fingerling_unit_cost` decimal(10,2) NOT NULL DEFAULT '0.00',
  `fingerling_total_cost` decimal(15,2) NOT NULL DEFAULT '0.00',
  `total_mortality_count` int NOT NULL DEFAULT '0',
  `current_fish_count` int NOT NULL DEFAULT '0',
  `latest_avg_weight_g` decimal(10,2) NOT NULL DEFAULT '0.00',
  `estimated_biomass_kg` decimal(15,3) NOT NULL DEFAULT '0.000',
  `accumulated_feed_cost` decimal(15,2) NOT NULL DEFAULT '0.00',
  `accumulated_other_expenses` decimal(15,2) NOT NULL DEFAULT '0.00',
  `total_harvested_count` int NOT NULL DEFAULT '0',
  `total_harvested_kg` decimal(15,3) NOT NULL DEFAULT '0.000',
  `total_harvested_cost` decimal(15,2) NOT NULL DEFAULT '0.00',
  `status` varchar(50) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'ACTIVE',
  `note` text COLLATE utf8mb4_unicode_ci,
  `user_id` bigint UNSIGNED NOT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `fish_batches`
--

INSERT INTO `fish_batches` (`id`, `batch_no`, `pond_id`, `species_id`, `product_id`, `stocking_date`, `fingerling_count`, `fingerling_unit_cost`, `fingerling_total_cost`, `total_mortality_count`, `current_fish_count`, `latest_avg_weight_g`, `estimated_biomass_kg`, `accumulated_feed_cost`, `accumulated_other_expenses`, `total_harvested_count`, `total_harvested_kg`, `total_harvested_cost`, `status`, `note`, `user_id`, `created_at`, `updated_at`) VALUES
(1, 'BATCH-P1-202612-589', 1, 5, NULL, '2026-10-07', 5000, 2.50, 12500.00, 0, 5000, 338.00, 1690.000, 0.00, 0.00, 0, 0.000, 0.00, 'ACTIVE', 'ওজন: 20g', 3, '2026-12-02 10:15:49', '2026-12-02 10:15:49');

-- --------------------------------------------------------

--
-- Table structure for table `fish_harvests`
--

CREATE TABLE `fish_harvests` (
  `id` bigint UNSIGNED NOT NULL,
  `harvest_no` varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL,
  `batch_id` bigint UNSIGNED NOT NULL,
  `product_id` bigint UNSIGNED NOT NULL,
  `harvest_type` varchar(50) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'PARTIAL',
  `fish_count` int NOT NULL DEFAULT '0',
  `total_weight_kg` decimal(15,3) NOT NULL DEFAULT '0.000',
  `avg_weight_kg` decimal(8,3) NOT NULL DEFAULT '0.000',
  `cost_allocated` decimal(15,2) NOT NULL DEFAULT '0.00',
  `cost_per_kg` decimal(10,2) NOT NULL DEFAULT '0.00',
  `date` date NOT NULL DEFAULT (curdate()),
  `note` text COLLATE utf8mb4_unicode_ci,
  `user_id` bigint UNSIGNED NOT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------

--
-- Table structure for table `fish_mortalities`
--

CREATE TABLE `fish_mortalities` (
  `id` bigint UNSIGNED NOT NULL,
  `batch_id` bigint UNSIGNED NOT NULL,
  `mortality_count` int NOT NULL DEFAULT '0',
  `date` date NOT NULL DEFAULT (curdate()),
  `reason` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `user_id` bigint UNSIGNED NOT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------

--
-- Table structure for table `fish_ponds`
--

CREATE TABLE `fish_ponds` (
  `id` bigint UNSIGNED NOT NULL,
  `pond_code` varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL,
  `pond_name` varchar(150) COLLATE utf8mb4_unicode_ci NOT NULL,
  `area_decimal` decimal(8,2) NOT NULL DEFAULT '0.00',
  `water_depth_feet` decimal(5,2) NOT NULL DEFAULT '5.00',
  `location` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `status` varchar(50) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'ACTIVE',
  `note` text COLLATE utf8mb4_unicode_ci,
  `user_id` bigint UNSIGNED NOT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `fish_ponds`
--

INSERT INTO `fish_ponds` (`id`, `pond_code`, `pond_name`, `area_decimal`, `water_depth_feet`, `location`, `status`, `note`, `user_id`, `created_at`, `updated_at`) VALUES
(1, 'POND 1', 'boro pukur', 40.00, 6.00, NULL, 'ACTIVE', NULL, 3, '2026-12-02 10:15:28', '2026-12-02 10:15:28');

-- --------------------------------------------------------

--
-- Table structure for table `fish_samplings`
--

CREATE TABLE `fish_samplings` (
  `id` bigint UNSIGNED NOT NULL,
  `batch_id` bigint UNSIGNED NOT NULL,
  `sample_date` date NOT NULL DEFAULT (curdate()),
  `sample_count` int NOT NULL DEFAULT '0',
  `sample_weight_kg` decimal(10,3) NOT NULL DEFAULT '0.000',
  `avg_weight_g` decimal(10,2) NOT NULL DEFAULT '0.00',
  `estimated_biomass_kg` decimal(15,3) NOT NULL DEFAULT '0.000',
  `note` text COLLATE utf8mb4_unicode_ci,
  `user_id` bigint UNSIGNED NOT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------

--
-- Table structure for table `fish_species`
--

CREATE TABLE `fish_species` (
  `id` bigint UNSIGNED NOT NULL,
  `species_name` varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL,
  `scientific_name` varchar(150) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `default_culture_days` int NOT NULL DEFAULT '180',
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `fish_species`
--

INSERT INTO `fish_species` (`id`, `species_name`, `scientific_name`, `default_culture_days`, `created_at`, `updated_at`) VALUES
(1, 'রুই ও কাতলা (Indian Major Carp)', 'Labeo rohita / Gibelion catla', 180, '2026-11-29 10:40:15', '2026-11-29 10:40:15'),
(2, 'মনোসেক্স তেলাপিয়া (GIFT Tilapia)', 'Oreochromis niloticus', 120, '2026-11-29 10:40:15', '2026-11-29 10:40:15'),
(3, 'থাই পাঙ্গাস (Striped Catfish)', 'Pangasianodon hypophthalmus', 150, '2026-11-29 10:40:15', '2026-11-29 10:40:15'),
(4, 'pabdaaaa', 'sdffdf', 180, '2026-11-30 06:34:15', '2026-11-30 06:34:15'),
(5, 'pangash', 'test', 180, '2026-12-02 10:15:43', '2026-12-02 10:15:43');

-- --------------------------------------------------------

--
-- Table structure for table `internal_feed_issues`
--

CREATE TABLE `internal_feed_issues` (
  `id` bigint UNSIGNED NOT NULL,
  `issue_no` varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL,
  `product_id` bigint UNSIGNED NOT NULL,
  `source_business_unit_id` bigint UNSIGNED NOT NULL,
  `destination_type` varchar(50) COLLATE utf8mb4_unicode_ci NOT NULL,
  `destination_id` bigint UNSIGNED DEFAULT NULL,
  `destination_name` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `bags` decimal(10,2) NOT NULL DEFAULT '0.00',
  `bag_weight_kg` decimal(8,2) NOT NULL DEFAULT '50.00',
  `total_kg` decimal(15,3) NOT NULL,
  `unit_cost_per_kg` decimal(15,2) NOT NULL,
  `total_cost` decimal(15,2) NOT NULL,
  `date` date NOT NULL DEFAULT (curdate()),
  `note` text COLLATE utf8mb4_unicode_ci,
  `user_id` bigint UNSIGNED NOT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------

--
-- Table structure for table `jobs`
--

CREATE TABLE `jobs` (
  `id` bigint UNSIGNED NOT NULL,
  `queue` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  `payload` longtext COLLATE utf8mb4_unicode_ci NOT NULL,
  `attempts` tinyint UNSIGNED NOT NULL,
  `reserved_at` int UNSIGNED DEFAULT NULL,
  `available_at` int UNSIGNED NOT NULL,
  `created_at` int UNSIGNED NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------

--
-- Table structure for table `job_batches`
--

CREATE TABLE `job_batches` (
  `id` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  `name` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  `total_jobs` int NOT NULL,
  `pending_jobs` int NOT NULL,
  `failed_jobs` int NOT NULL,
  `failed_job_ids` longtext COLLATE utf8mb4_unicode_ci NOT NULL,
  `options` mediumtext COLLATE utf8mb4_unicode_ci,
  `cancelled_at` int DEFAULT NULL,
  `created_at` int NOT NULL,
  `finished_at` int DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------

--
-- Table structure for table `locations`
--

CREATE TABLE `locations` (
  `id` bigint UNSIGNED NOT NULL,
  `name` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  `status` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  `user_id` bigint UNSIGNED NOT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------

--
-- Table structure for table `migrations`
--

CREATE TABLE `migrations` (
  `id` int UNSIGNED NOT NULL,
  `migration` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  `batch` int NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------

--
-- Table structure for table `opening_balances`
--

CREATE TABLE `opening_balances` (
  `id` bigint UNSIGNED NOT NULL,
  `amount` decimal(15,2) NOT NULL DEFAULT '0.00',
  `date` date NOT NULL,
  `note` text COLLATE utf8mb4_unicode_ci,
  `user_id` bigint UNSIGNED NOT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------

--
-- Table structure for table `orders`
--

CREATE TABLE `orders` (
  `id` bigint UNSIGNED NOT NULL,
  `order_no` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `sub_total` decimal(10,2) DEFAULT NULL,
  `return_adjustment_amount` decimal(10,2) NOT NULL DEFAULT '0.00',
  `paid_amount` decimal(10,2) DEFAULT NULL,
  `delivery_charge` decimal(10,2) DEFAULT '0.00',
  `discount_amount` decimal(10,2) DEFAULT NULL,
  `due_amount` decimal(10,2) DEFAULT NULL,
  `previous_due_amount` decimal(10,2) DEFAULT NULL,
  `order_note` longtext COLLATE utf8mb4_unicode_ci,
  `customer_id` bigint UNSIGNED DEFAULT NULL,
  `invoice_date` date DEFAULT NULL,
  `user_id` bigint UNSIGNED NOT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `challan_status` varchar(50) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'NOT_REQUIRED'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `orders`
--

INSERT INTO `orders` (`id`, `order_no`, `sub_total`, `return_adjustment_amount`, `paid_amount`, `delivery_charge`, `discount_amount`, `due_amount`, `previous_due_amount`, `order_note`, `customer_id`, `invoice_date`, `user_id`, `created_at`, `updated_at`, `challan_status`) VALUES
(3, 'ORD-20261205-9525', 105172.50, 0.00, 105172.50, 0.00, 0.00, 0.00, 200.00, NULL, 1, '2026-12-05', 4, '2026-12-05 09:28:06', '2026-12-05 09:28:06', 'NOT_REQUIRED'),
(4, 'ORD-20261206-3901', 115200.00, 0.00, 115200.00, 0.00, 0.00, 0.00, 105172.50, NULL, 1, '2026-12-06', 4, '2026-12-06 09:54:16', '2026-12-06 09:54:16', 'NOT_REQUIRED'),
(5, 'ORD-20261208-8196', 111639.00, 0.00, 111639.00, 0.00, 0.00, 0.00, 220372.50, NULL, 1, '2026-12-08', 4, '2026-12-08 10:01:35', '2026-12-08 10:01:35', 'NOT_REQUIRED'),
(6, 'ORD-20261210-7218', 111358.50, 0.00, 111358.50, 0.00, 0.00, 0.00, 332011.50, NULL, 1, '2026-12-10', 4, '2026-12-10 10:59:28', '2026-12-10 10:59:28', 'NOT_REQUIRED'),
(7, 'ORD-20261212-1808', 108553.50, 0.00, 108553.50, 0.00, 0.00, 0.00, 443370.00, NULL, 1, '2026-12-12', 4, '2026-12-12 08:28:40', '2026-12-12 08:28:40', 'NOT_REQUIRED'),
(8, 'ORD-20261214-7715', 111162.00, 0.00, 111162.00, 0.00, 0.00, 0.00, 151923.50, NULL, 1, '2026-12-14', 4, '2026-12-14 09:44:04', '2026-12-14 09:44:04', 'NOT_REQUIRED'),
(9, 'ORD-20261216-5550', 117216.00, 0.00, 117216.00, 0.00, 0.00, 0.00, 263085.50, NULL, 1, '2026-12-16', 4, '2026-12-16 09:20:02', '2026-12-16 09:20:02', 'NOT_REQUIRED'),
(10, 'ORD-20261219-2632', 111435.00, 0.00, 111435.00, 0.00, 0.00, 0.00, 80301.50, NULL, 1, '2026-12-19', 4, '2026-12-19 10:38:00', '2026-12-19 10:38:00', 'NOT_REQUIRED'),
(11, 'ORD-20261220-5421', 113274.00, 0.00, 113274.00, 0.00, 0.00, 0.00, 191736.50, NULL, 1, '2026-12-20', 4, '2026-12-20 11:10:52', '2026-12-20 11:10:52', 'NOT_REQUIRED'),
(12, 'ORD-20261222-1781', 112716.00, 0.00, 112716.00, 0.00, 0.00, 0.00, 305010.50, NULL, 1, '2026-12-22', 4, '2026-12-22 09:18:45', '2026-12-22 09:18:45', 'NOT_REQUIRED'),
(13, 'ORD-20261224-7534', 111555.00, 0.00, 111555.00, 0.00, 0.00, 0.00, 417726.50, NULL, 1, '2026-12-24', 4, '2026-12-24 10:58:55', '2026-12-24 10:58:55', 'NOT_REQUIRED'),
(14, 'ORD-20261226-5907', 111780.00, 0.00, 46919.00, 0.00, 0.00, 64861.00, 0.00, NULL, 1, '2026-12-26', 4, '2026-12-26 09:57:33', '2026-12-26 09:57:33', 'NOT_REQUIRED'),
(15, 'ORD-20261228-1577', 112270.50, 0.00, 0.00, 0.00, 0.00, 112270.50, 64861.00, NULL, 1, '2026-12-28', 1, '2026-12-28 09:44:32', '2026-12-28 09:44:32', 'NOT_REQUIRED'),
(16, 'ORD-20261230-5529', 108000.00, 0.00, 0.00, 0.00, 0.00, 108000.00, 177131.50, NULL, 1, '2026-12-30', 4, '2026-12-30 09:22:19', '2026-12-30 09:22:19', 'NOT_REQUIRED');

-- --------------------------------------------------------

--
-- Table structure for table `order_details`
--

CREATE TABLE `order_details` (
  `id` bigint UNSIGNED NOT NULL,
  `order_id` bigint UNSIGNED NOT NULL,
  `product_id` bigint UNSIGNED NOT NULL,
  `quantity` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  `price` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  `selling_price` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  `user_id` bigint UNSIGNED DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `stock_lifecycle_state` varchar(50) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'DEDUCTED_AT_INVOICE'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `order_details`
--

INSERT INTO `order_details` (`id`, `order_id`, `product_id`, `quantity`, `price`, `selling_price`, `user_id`, `created_at`, `updated_at`, `stock_lifecycle_state`) VALUES
(4, 3, 1, '11370', '0', '9.25', 4, '2026-12-05 09:28:06', '2026-12-05 09:28:06', 'DEDUCTED_AT_INVOICE'),
(5, 4, 1, '12000', '0', '9.6', 4, '2026-12-06 09:54:16', '2026-12-06 09:54:16', 'DEDUCTED_AT_INVOICE'),
(6, 5, 1, '11940', '0', '9.35', 4, '2026-12-08 10:01:35', '2026-12-08 10:01:35', 'DEDUCTED_AT_INVOICE'),
(7, 6, 1, '11910', '0', '9.35', 4, '2026-12-10 10:59:28', '2026-12-10 10:59:28', 'DEDUCTED_AT_INVOICE'),
(8, 7, 1, '11610', '0', '9.35', 4, '2026-12-12 08:28:40', '2026-12-12 08:28:40', 'DEDUCTED_AT_INVOICE'),
(9, 8, 1, '11640', '0', '9.55', 4, '2026-12-14 09:44:04', '2026-12-14 09:44:04', 'DEDUCTED_AT_INVOICE'),
(10, 9, 1, '12210', '0', '9.6', 4, '2026-12-16 09:20:02', '2026-12-16 09:20:02', 'DEDUCTED_AT_INVOICE'),
(11, 10, 1, '11730', '0', '9.5', 4, '2026-12-19 10:38:00', '2026-12-19 10:38:00', 'DEDUCTED_AT_INVOICE'),
(12, 11, 1, '12180', '0', '9.3', 4, '2026-12-20 11:10:52', '2026-12-20 11:10:52', 'DEDUCTED_AT_INVOICE'),
(13, 12, 1, '12120', '0', '9.3', 4, '2026-12-22 09:18:45', '2026-12-22 09:18:45', 'DEDUCTED_AT_INVOICE'),
(14, 13, 1, '12060', '0', '9.25', 4, '2026-12-24 10:58:55', '2026-12-24 10:58:55', 'DEDUCTED_AT_INVOICE'),
(15, 14, 1, '12150', '0', '9.2', 4, '2026-12-26 09:57:33', '2026-12-26 09:57:33', 'DEDUCTED_AT_INVOICE'),
(16, 15, 1, '12270', '0', '9.15', 1, '2026-12-28 09:44:32', '2026-12-28 09:44:32', 'DEDUCTED_AT_INVOICE'),
(17, 16, 1, '12000', '0', '9', 4, '2026-12-30 09:22:19', '2026-12-30 09:22:19', 'DEDUCTED_AT_INVOICE');

-- --------------------------------------------------------

--
-- Table structure for table `order_payment_details`
--

CREATE TABLE `order_payment_details` (
  `id` bigint UNSIGNED NOT NULL,
  `order_id` bigint UNSIGNED NOT NULL,
  `paid_amount` decimal(10,2) DEFAULT NULL,
  `discount_amount` decimal(10,2) DEFAULT NULL,
  `transaction_id` varchar(50) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `payment_method` varchar(50) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `due_collection_date` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `payment_status` varchar(50) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `user_id` bigint UNSIGNED NOT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `order_payment_details`
--

INSERT INTO `order_payment_details` (`id`, `order_id`, `paid_amount`, `discount_amount`, `transaction_id`, `payment_method`, `due_collection_date`, `payment_status`, `user_id`, `created_at`, `updated_at`) VALUES
(3, 3, 0.00, NULL, NULL, 'CASH', '2026-12-05', 'Due', 4, '2026-12-05 09:28:06', '2026-12-05 09:28:06'),
(4, 4, 0.00, NULL, NULL, 'CASH', '2026-12-06', 'Due', 4, '2026-12-06 09:54:16', '2026-12-06 09:54:16'),
(5, 5, 0.00, NULL, NULL, 'CASH', '2026-12-08', 'Due', 4, '2026-12-08 10:01:35', '2026-12-08 10:01:35'),
(6, 6, 0.00, NULL, NULL, 'CASH', '2026-12-10', 'Due', 4, '2026-12-10 10:59:28', '2026-12-10 10:59:28'),
(7, 7, 0.00, NULL, NULL, 'CASH', '2026-12-12', 'Due', 4, '2026-12-12 08:28:40', '2026-12-12 08:28:40'),
(8, 3, 105172.50, NULL, NULL, 'Cash', '2026-12-13', 'Paid', 4, '2026-12-13 10:03:28', '2026-12-13 10:03:28'),
(9, 4, 115200.00, NULL, NULL, 'Cash', '2026-12-13', 'Paid', 4, '2026-12-13 10:03:28', '2026-12-13 10:03:28'),
(10, 5, 111639.00, NULL, NULL, 'Cash', '2026-12-13', 'Paid', 4, '2026-12-13 10:03:28', '2026-12-13 10:03:28'),
(11, 6, 67988.50, NULL, NULL, 'Cash', '2026-12-13', 'Partial', 4, '2026-12-13 10:03:28', '2026-12-13 10:03:28'),
(12, 8, 0.00, NULL, NULL, 'CASH', '2026-12-14', 'Due', 4, '2026-12-14 09:44:04', '2026-12-14 09:44:04'),
(13, 9, 0.00, NULL, NULL, 'CASH', '2026-12-16', 'Due', 4, '2026-12-16 09:20:02', '2026-12-16 09:20:02'),
(14, 6, 43370.00, NULL, NULL, 'Cash', '2026-12-15', 'Paid', 4, '2026-12-16 09:21:32', '2026-12-16 09:21:32'),
(15, 7, 108553.50, NULL, NULL, 'Cash', '2026-12-15', 'Paid', 4, '2026-12-16 09:21:32', '2026-12-16 09:21:32'),
(16, 8, 111162.00, NULL, NULL, 'Cash', '2026-12-15', 'Paid', 4, '2026-12-16 09:21:32', '2026-12-16 09:21:32'),
(17, 9, 36914.50, NULL, NULL, 'Cash', '2026-12-15', 'Partial', 4, '2026-12-16 09:21:32', '2026-12-16 09:21:32'),
(18, 10, 0.00, NULL, NULL, 'CASH', '2026-12-19', 'Due', 4, '2026-12-19 10:38:00', '2026-12-19 10:38:00'),
(19, 11, 0.00, NULL, NULL, 'CASH', '2026-12-20', 'Due', 4, '2026-12-20 11:10:52', '2026-12-20 11:10:52'),
(20, 12, 0.00, NULL, NULL, 'CASH', '2026-12-22', 'Due', 4, '2026-12-22 09:18:46', '2026-12-22 09:18:46'),
(21, 13, 0.00, NULL, NULL, 'CASH', '2026-12-24', 'Due', 4, '2026-12-24 10:58:56', '2026-12-24 10:58:56'),
(22, 9, 80301.50, NULL, NULL, 'Cash', '2026-12-26', 'Paid', 4, '2026-12-26 03:21:48', '2026-12-26 03:21:48'),
(23, 10, 111435.00, NULL, NULL, 'Cash', '2026-12-26', 'Paid', 4, '2026-12-26 03:21:48', '2026-12-26 03:21:48'),
(24, 11, 113274.00, NULL, NULL, 'Cash', '2026-12-26', 'Paid', 4, '2026-12-26 03:21:48', '2026-12-26 03:21:48'),
(25, 12, 112716.00, NULL, NULL, 'Cash', '2026-12-26', 'Paid', 4, '2026-12-26 03:21:48', '2026-12-26 03:21:48'),
(26, 13, 111555.00, NULL, NULL, 'Cash', '2026-12-26', 'Paid', 4, '2026-12-26 03:21:48', '2026-12-26 03:21:48'),
(27, 14, 0.00, NULL, NULL, 'CASH', '2026-12-26', 'Due', 4, '2026-12-26 09:57:33', '2026-12-26 09:57:33'),
(28, 14, 46919.00, NULL, NULL, 'Cash', '2026-12-26', 'Partial', 4, '2026-12-26 10:00:59', '2026-12-26 10:00:59'),
(29, 15, 0.00, NULL, NULL, 'CASH', '2026-12-28', 'Due', 1, '2026-12-28 09:44:32', '2026-12-28 09:44:32'),
(30, 16, 0.00, NULL, NULL, 'CASH', '2026-12-30', 'Due', 4, '2026-12-30 09:22:19', '2026-12-30 09:22:19');

-- --------------------------------------------------------

--
-- Table structure for table `party_ledger_entries`
--

CREATE TABLE `party_ledger_entries` (
  `id` bigint UNSIGNED NOT NULL,
  `party_type` varchar(50) COLLATE utf8mb4_unicode_ci NOT NULL,
  `customer_id` bigint UNSIGNED DEFAULT NULL,
  `supplier_id` bigint UNSIGNED DEFAULT NULL,
  `business_unit_id` bigint UNSIGNED DEFAULT NULL,
  `transaction_type` varchar(50) COLLATE utf8mb4_unicode_ci NOT NULL,
  `reference_type` varchar(50) COLLATE utf8mb4_unicode_ci NOT NULL,
  `reference_id` bigint UNSIGNED DEFAULT NULL,
  `reference_no` varchar(100) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `debit` decimal(15,2) NOT NULL DEFAULT '0.00',
  `credit` decimal(15,2) NOT NULL DEFAULT '0.00',
  `balance` decimal(15,2) NOT NULL DEFAULT '0.00',
  `date` date NOT NULL DEFAULT (curdate()),
  `note` text COLLATE utf8mb4_unicode_ci,
  `user_id` bigint UNSIGNED NOT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `party_ledger_entries`
--

INSERT INTO `party_ledger_entries` (`id`, `party_type`, `customer_id`, `supplier_id`, `business_unit_id`, `transaction_type`, `reference_type`, `reference_id`, `reference_no`, `debit`, `credit`, `balance`, `date`, `note`, `user_id`, `created_at`) VALUES
(3, 'SUPPLIER', NULL, 1, NULL, 'ADJUSTMENT', 'EXCHANGE', NULL, 'EXC-20261203-1023', 0.00, 536000.00, 1365505.00, '2026-12-03', '[পণ্য বিনিময় ও সমন্বয়] ফিড: 200 বস্তা @ ৳2680 = ৳৫,৩৬,০০০', 4, '2026-12-03 04:41:54'),
(5, 'SUPPLIER', NULL, 1, NULL, 'PAYMENT', 'PURCHASE_PAYMENT', 2, 'BRAC BANK PLC', 1365505.00, 0.00, 0.00, '2026-12-03', 'সরবরাহকারী বকেয়া পরিশোধ (Bank)', 4, '2026-12-03 04:51:24'),
(6, 'CUSTOMER', 1, NULL, NULL, 'INVOICE', 'ORDER', 3, 'ORD-20261205-9525', 105172.50, 0.00, 105372.50, '2026-12-05', 'Order #ORD-20261205-9525', 4, '2026-12-05 09:28:06'),
(7, 'CUSTOMER', 1, NULL, NULL, 'INVOICE', 'ORDER', 4, 'ORD-20261206-3901', 115200.00, 0.00, 220372.50, '2026-12-06', 'Order #ORD-20261206-3901', 4, '2026-12-06 09:54:16'),
(8, 'CUSTOMER', 1, NULL, NULL, 'INVOICE', 'ORDER', 5, 'ORD-20261208-8196', 111639.00, 0.00, 332011.50, '2026-12-08', 'Order #ORD-20261208-8196', 4, '2026-12-08 10:01:35'),
(9, 'CUSTOMER', 1, NULL, NULL, 'INVOICE', 'ORDER', 6, 'ORD-20261210-7218', 111358.50, 0.00, 443370.00, '2026-12-10', 'Order #ORD-20261210-7218', 4, '2026-12-10 10:59:28'),
(10, 'CUSTOMER', 1, NULL, NULL, 'INVOICE', 'ORDER', 7, 'ORD-20261212-1808', 108553.50, 0.00, 551923.50, '2026-12-12', 'Order #ORD-20261212-1808', 4, '2026-12-12 08:28:40'),
(11, 'CUSTOMER', 1, NULL, NULL, 'PAYMENT', 'DUE_COLLECTION', 1, 'DUE-1', 0.00, 400000.00, 151923.50, '2026-12-13', 'বকেয়া আদায় (Cash) | Due collection from Imam Hasmi | ইনভয়েস: ORD-20261205-9525, ORD-20261206-3901, ORD-20261208-8196, ORD-20261210-7218', 4, '2026-12-13 10:03:28'),
(12, 'CUSTOMER', 1, NULL, NULL, 'INVOICE', 'ORDER', 8, 'ORD-20261214-7715', 111162.00, 0.00, 263085.50, '2026-12-14', 'Order #ORD-20261214-7715', 4, '2026-12-14 09:44:04'),
(13, 'CUSTOMER', 1, NULL, NULL, 'INVOICE', 'ORDER', 9, 'ORD-20261216-5550', 117216.00, 0.00, 380301.50, '2026-12-16', 'Order #ORD-20261216-5550', 4, '2026-12-16 09:20:02'),
(14, 'CUSTOMER', 1, NULL, NULL, 'PAYMENT', 'DUE_COLLECTION', 2, 'DUE-2', 0.00, 300000.00, 80301.50, '2026-12-15', 'বকেয়া আদায় (Cash) | ইনভয়েস: ORD-20261210-7218, ORD-20261212-1808, ORD-20261214-7715, ORD-20261216-5550', 4, '2026-12-16 09:21:32'),
(15, 'CUSTOMER', 1, NULL, NULL, 'INVOICE', 'ORDER', 10, 'ORD-20261219-2632', 111435.00, 0.00, 191736.50, '2026-12-19', 'Order #ORD-20261219-2632', 4, '2026-12-19 10:38:00'),
(16, 'CUSTOMER', 1, NULL, NULL, 'INVOICE', 'ORDER', 11, 'ORD-20261220-5421', 113274.00, 0.00, 305010.50, '2026-12-20', 'Order #ORD-20261220-5421', 4, '2026-12-20 11:10:52'),
(17, 'CUSTOMER', 1, NULL, NULL, 'INVOICE', 'ORDER', 12, 'ORD-20261222-1781', 112716.00, 0.00, 417726.50, '2026-12-22', 'Order #ORD-20261222-1781', 4, '2026-12-22 09:18:46'),
(18, 'CUSTOMER', 1, NULL, NULL, 'INVOICE', 'ORDER', 13, 'ORD-20261224-7534', 111555.00, 0.00, 529281.50, '2026-12-24', 'Order #ORD-20261224-7534', 4, '2026-12-24 10:58:56'),
(19, 'SUPPLIER', NULL, 1, 1, 'INVOICE', 'PURCHASE', 1, 'FEED-20261222-2119', 0.00, 576200.00, 576200.00, '2026-12-22', 'মুরগির ফিড ক্রয়: 215 বস্তা @ ৳2680/বস্তা (নগদ: ৳0)', 4, '2026-12-26 03:19:34'),
(20, 'SUPPLIER', NULL, 1, NULL, 'PAYMENT', 'PURCHASE_PAYMENT', 3, 'SUP-PAY-3', 529281.00, 0.00, 46919.00, '2026-12-26', 'সরবরাহকারী বকেয়া পরিশোধ (Cash) | ক্রয় মেমো: FEED-20261222-2119', 4, '2026-12-26 03:21:33'),
(21, 'CUSTOMER', 1, NULL, NULL, 'PAYMENT', 'DUE_COLLECTION', 3, 'DUE-3', 0.00, 529281.50, 0.00, '2026-12-26', 'বকেয়া আদায় (Cash) | Due collection from Imam Hasmi | ইনভয়েস: ORD-20261216-5550, ORD-20261219-2632, ORD-20261220-5421, ORD-20261222-1781, ORD-20261224-7534', 4, '2026-12-26 03:21:48'),
(22, 'CUSTOMER', 1, NULL, NULL, 'INVOICE', 'ORDER', 14, 'ORD-20261226-5907', 111780.00, 0.00, 111780.00, '2026-12-26', 'Order #ORD-20261226-5907', 4, '2026-12-26 09:57:33'),
(23, 'SUPPLIER', NULL, 1, NULL, 'PAYMENT', 'PURCHASE_PAYMENT', 4, 'SUP-PAY-4', 46919.00, 0.00, 0.00, '2026-12-26', 'সরবরাহকারী বকেয়া পরিশোধ (Cash) | ক্রয় মেমো: FEED-20261222-2119', 4, '2026-12-26 10:00:13'),
(24, 'CUSTOMER', 1, NULL, NULL, 'PAYMENT', 'DUE_COLLECTION', 4, 'DUE-4', 0.00, 46919.00, 64861.00, '2026-12-26', 'বকেয়া আদায় (Cash) | Due collection from Imam Hasmi | ইনভয়েস: ORD-20261226-5907', 4, '2026-12-26 10:00:59'),
(25, 'CUSTOMER', 1, NULL, NULL, 'INVOICE', 'ORDER', 15, 'ORD-20261228-1577', 112270.50, 0.00, 177131.50, '2026-12-28', 'Order #ORD-20261228-1577', 1, '2026-12-28 09:44:32'),
(26, 'CUSTOMER', 1, NULL, NULL, 'INVOICE', 'ORDER', 16, 'ORD-20261230-5529', 108000.00, 0.00, 285131.50, '2026-12-30', 'Order #ORD-20261230-5529', 4, '2026-12-30 09:22:19');

-- --------------------------------------------------------

--
-- Table structure for table `password_reset_tokens`
--

CREATE TABLE `password_reset_tokens` (
  `email` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  `token` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  `created_at` timestamp NULL DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------

--
-- Table structure for table `personal_access_tokens`
--

CREATE TABLE `personal_access_tokens` (
  `id` bigint UNSIGNED NOT NULL,
  `tokenable_type` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  `tokenable_id` bigint UNSIGNED NOT NULL,
  `name` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  `token` varchar(64) COLLATE utf8mb4_unicode_ci NOT NULL,
  `abilities` text COLLATE utf8mb4_unicode_ci,
  `last_used_at` timestamp NULL DEFAULT NULL,
  `expires_at` timestamp NULL DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------

--
-- Table structure for table `poultry_flocks`
--

CREATE TABLE `poultry_flocks` (
  `id` bigint UNSIGNED NOT NULL,
  `flock_code` varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL,
  `shed_name` varchar(150) COLLATE utf8mb4_unicode_ci NOT NULL,
  `breed` varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL,
  `initial_chicks_count` int NOT NULL DEFAULT '0',
  `current_birds_count` int NOT NULL DEFAULT '0',
  `housing_date` date NOT NULL DEFAULT (curdate()),
  `status` varchar(50) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'ACTIVE',
  `feed_consumed_kg` decimal(15,3) NOT NULL DEFAULT '0.000',
  `total_expenses` decimal(15,2) NOT NULL DEFAULT '0.00',
  `note` text COLLATE utf8mb4_unicode_ci,
  `user_id` bigint UNSIGNED NOT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `poultry_flocks`
--

INSERT INTO `poultry_flocks` (`id`, `flock_code`, `shed_name`, `breed`, `initial_chicks_count`, `current_birds_count`, `housing_date`, `status`, `feed_consumed_kg`, `total_expenses`, `note`, `user_id`, `created_at`, `updated_at`) VALUES
(1, 'FLK-20261201-3843', 'লেয়ার শেড ১', 'লেয়ার (ব্রাউন)', 6677, 6677, '2026-05-14', 'ACTIVE', 0.000, 0.00, 'খাবার: 105g/দিন | মাধ্যম: Cash', 4, '2026-12-01 08:13:19', '2026-12-01 08:13:19');

-- --------------------------------------------------------

--
-- Table structure for table `products`
--

CREATE TABLE `products` (
  `id` bigint UNSIGNED NOT NULL,
  `img_url` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `product_name` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  `quantity` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `cost_price` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  `sell_price` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  `status` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  `product_code` json NOT NULL,
  `brand_id` bigint UNSIGNED NOT NULL,
  `category_id` bigint UNSIGNED NOT NULL,
  `door_side` varchar(50) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `sub_category_id` bigint UNSIGNED DEFAULT NULL,
  `unit_id` bigint UNSIGNED DEFAULT NULL,
  `user_id` bigint UNSIGNED NOT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `tile_size` varchar(50) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `sqft_per_box` varchar(50) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `pcs_per_box` varchar(50) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `grade` varchar(50) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `surface_finish` varchar(50) COLLATE utf8mb4_unicode_ci DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `products`
--

INSERT INTO `products` (`id`, `img_url`, `product_name`, `quantity`, `cost_price`, `sell_price`, `status`, `product_code`, `brand_id`, `category_id`, `door_side`, `sub_category_id`, `unit_id`, `user_id`, `created_at`, `updated_at`, `tile_size`, `sqft_per_box`, `pcs_per_box`, `grade`, `surface_finish`) VALUES
(1, '/images/products/egg-large.svg', 'ডিম', '7610', '0.00', '12.00', 'active', '[\"EGG-GRADE-A\"]', 1, 2, NULL, NULL, 3, 4, '2026-12-01 08:20:40', '2026-12-01 08:20:40', NULL, NULL, NULL, NULL, 'EGG_UNIFIED'),
(2, '/images/products/fish-rui.svg', 'মাঝারি মাছ - pangash (boro pukur)', '1690', '0', '210', 'active', '[\"PRD-FSH-1-449\"]', 1, 3, '338 গ্রাম', NULL, 2, 3, '2026-12-02 10:19:02', '2026-12-02 10:19:02', NULL, NULL, NULL, NULL, 'FISH_BATCH:1'),
(3, NULL, 'মুরগির ফিড (Poultry Feed)', '215.000', '2680.00', '2680.00', 'active', '[\"FEED-POULTRY-01\"]', 1, 1, NULL, NULL, 1, 4, '2026-12-26 03:19:34', '2026-12-26 03:19:34', NULL, NULL, NULL, NULL, NULL);

-- --------------------------------------------------------

--
-- Table structure for table `product_returns`
--

CREATE TABLE `product_returns` (
  `id` bigint UNSIGNED NOT NULL,
  `amount` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  `discount_amount` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  `due_amount` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  `quantity` int NOT NULL DEFAULT '1',
  `date` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  `order_id` bigint UNSIGNED NOT NULL,
  `product_id` bigint UNSIGNED DEFAULT NULL,
  `customer_id` bigint UNSIGNED NOT NULL,
  `user_id` bigint UNSIGNED NOT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------

--
-- Table structure for table `purchases`
--

CREATE TABLE `purchases` (
  `id` bigint UNSIGNED NOT NULL,
  `purchase_id` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  `referance_no` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `paid_amount` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `due_amount` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `purchase_payable_amount` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `date` date DEFAULT NULL,
  `grand_subtotal` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `delivery_charge` decimal(10,2) DEFAULT '0.00',
  `return_adjustment_amount` decimal(10,2) NOT NULL DEFAULT '0.00',
  `attach_document` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `supplier_id` bigint UNSIGNED NOT NULL,
  `user_id` bigint UNSIGNED NOT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `purchases`
--

INSERT INTO `purchases` (`id`, `purchase_id`, `referance_no`, `paid_amount`, `due_amount`, `purchase_payable_amount`, `date`, `grand_subtotal`, `delivery_charge`, `return_adjustment_amount`, `attach_document`, `supplier_id`, `user_id`, `created_at`, `updated_at`) VALUES
(1, 'FEED-20261222-2119', 'মুরগির ফিড (215 বস্তা)', '576200', '0', '576200.00', '2026-12-22', '576200.00', 0.00, 0.00, NULL, 1, 4, '2026-12-26 03:19:34', '2026-12-26 03:19:34');

-- --------------------------------------------------------

--
-- Table structure for table `purchase_order_details`
--

CREATE TABLE `purchase_order_details` (
  `id` bigint UNSIGNED NOT NULL,
  `product_id` bigint UNSIGNED NOT NULL,
  `purchase_id` bigint UNSIGNED NOT NULL,
  `quantity` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  `cost_price` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  `subtotal` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  `user_id` bigint UNSIGNED NOT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `purchase_order_details`
--

INSERT INTO `purchase_order_details` (`id`, `product_id`, `purchase_id`, `quantity`, `cost_price`, `subtotal`, `user_id`, `created_at`, `updated_at`) VALUES
(1, 3, 1, '215.000', '2680.00', '576200.00', 4, '2026-12-26 03:19:34', '2026-12-26 03:19:34');

-- --------------------------------------------------------

--
-- Table structure for table `purchase_payment_details`
--

CREATE TABLE `purchase_payment_details` (
  `id` bigint UNSIGNED NOT NULL,
  `purchases_id` bigint UNSIGNED NOT NULL,
  `paid_amount` decimal(10,2) DEFAULT NULL,
  `discount_amount` decimal(10,2) DEFAULT NULL,
  `payment_method` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `payment_status` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `transaction_id` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `purchase_due_collection_date` date DEFAULT NULL,
  `purchase_order_details_id` bigint UNSIGNED DEFAULT NULL,
  `user_id` bigint UNSIGNED NOT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `purchase_payment_details`
--

INSERT INTO `purchase_payment_details` (`id`, `purchases_id`, `paid_amount`, `discount_amount`, `payment_method`, `payment_status`, `transaction_id`, `purchase_due_collection_date`, `purchase_order_details_id`, `user_id`, `created_at`, `updated_at`) VALUES
(1, 1, 529281.00, NULL, 'Cash', 'Partial', NULL, '2026-12-26', NULL, 4, '2026-12-26 03:21:33', '2026-12-26 03:21:33'),
(2, 1, 46919.00, NULL, 'Cash', 'Paid', NULL, '2026-12-26', NULL, 4, '2026-12-26 10:00:13', '2026-12-26 10:00:13');

-- --------------------------------------------------------

--
-- Table structure for table `purchase_returns`
--

CREATE TABLE `purchase_returns` (
  `id` bigint UNSIGNED NOT NULL,
  `purchase_id` bigint UNSIGNED NOT NULL,
  `supplier_id` bigint UNSIGNED NOT NULL,
  `product_id` bigint UNSIGNED NOT NULL,
  `user_id` bigint UNSIGNED NOT NULL,
  `amount` decimal(15,2) NOT NULL DEFAULT '0.00',
  `discount_amount` decimal(15,2) NOT NULL DEFAULT '0.00',
  `due_amount` decimal(15,2) NOT NULL DEFAULT '0.00',
  `quantity` int NOT NULL DEFAULT '0',
  `date` date NOT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------

--
-- Table structure for table `sessions`
--

CREATE TABLE `sessions` (
  `id` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  `user_id` bigint UNSIGNED DEFAULT NULL,
  `ip_address` varchar(45) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `user_agent` text COLLATE utf8mb4_unicode_ci,
  `payload` longtext COLLATE utf8mb4_unicode_ci NOT NULL,
  `last_activity` int NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------

--
-- Table structure for table `stock_movements`
--

CREATE TABLE `stock_movements` (
  `id` bigint UNSIGNED NOT NULL,
  `product_id` bigint UNSIGNED NOT NULL,
  `business_unit_id` bigint UNSIGNED DEFAULT NULL,
  `movement_type` varchar(50) COLLATE utf8mb4_unicode_ci NOT NULL,
  `quantity` decimal(15,3) NOT NULL,
  `unit_price` decimal(15,2) NOT NULL DEFAULT '0.00',
  `total_value` decimal(15,2) NOT NULL DEFAULT '0.00',
  `reference_type` varchar(50) COLLATE utf8mb4_unicode_ci NOT NULL,
  `reference_id` bigint UNSIGNED DEFAULT NULL,
  `reference_no` varchar(100) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `stock_after` decimal(15,3) NOT NULL,
  `date` date NOT NULL DEFAULT (curdate()),
  `note` text COLLATE utf8mb4_unicode_ci,
  `user_id` bigint UNSIGNED NOT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `stock_movements`
--

INSERT INTO `stock_movements` (`id`, `product_id`, `business_unit_id`, `movement_type`, `quantity`, `unit_price`, `total_value`, `reference_type`, `reference_id`, `reference_no`, `stock_after`, `date`, `note`, `user_id`, `created_at`) VALUES
(1, 1, 3, 'HARVEST_INWARD', 5700.000, 0.00, 0.00, 'EGG_COLLECTION', 1, 'EGG-20261201-2315', 5700.000, '2026-12-01', 'Egg Collection EGG-20261201-2315: 5700 pcs (190.00 trays) [Grade A (Large)]', 4, '2026-12-01 08:20:41'),
(2, 1, 3, 'HARVEST_INWARD', 5730.000, 0.00, 0.00, 'EGG_COLLECTION', 2, 'EGG-20261202-1138', 11430.000, '2026-12-02', 'Egg Collection EGG-20261202-1138: 5730 pcs (191.00 trays) [Grade A (Large)]', 4, '2026-12-02 09:32:06'),
(5, 1, 1, 'PURCHASE_INWARD', 20.000, 2680.00, 53600.00, 'PURCHASE', NULL, 'STK-FEED-1796209214571', 260.000, '2026-11-02', 'test | ইনপুট: 20 বস্তা (1000.00 কেজি / 20.00 বস্তা)', 3, '2026-12-02 10:00:15'),
(7, 1, 1, 'PURCHASE_INWARD', 200.000, 2680.00, 536000.00, 'PURCHASE', NULL, 'STK-FEED-1796276693217', 460.000, '2026-12-03', 'ফিড স্টক ইন: 200 বস্তা (10000.00 কেজি / 200.00 বস্তা)', 4, '2026-12-03 04:44:53'),
(8, 1, 3, 'HARVEST_INWARD', 11370.000, 12.00, 136440.00, 'EGG_COLLECTION', NULL, 'EGG-20261205-3231', 11830.000, '2026-12-04', 'ডিম সংগ্রহ: +11370 পিস', 4, '2026-12-05 09:26:57'),
(9, 1, 3, 'SALE_OUTWARD', 11370.000, 9.25, 105172.50, 'ORDER', 3, 'ORD-20261205-9525', 460.000, '2026-12-05', 'বিক্রয় মেমো #ORD-20261205-9525: 11370 Piece (11370 পিস)', 4, '2026-12-05 09:28:06'),
(11, 1, 3, 'HARVEST_INWARD', 5910.000, 12.00, 70920.00, 'EGG_COLLECTION', NULL, 'EGG-20261206-5377', 12100.000, '2026-12-06', 'ডিম সংগ্রহ: +5910 পিস', 4, '2026-12-06 09:53:15'),
(12, 1, 3, 'SALE_OUTWARD', 12000.000, 9.60, 115200.00, 'ORDER', 4, 'ORD-20261206-3901', 100.000, '2026-12-06', 'বিক্রয় মেমো #ORD-20261206-3901: 12000 Piece (12000 পিস)', 4, '2026-12-06 09:54:16'),
(14, 1, 3, 'HARVEST_INWARD', 5955.000, 12.00, 71460.00, 'EGG_COLLECTION', NULL, 'EGG-20261207-7831', 6055.000, '2026-12-07', 'ডিম সংগ্রহ: +5955 পিস', 4, '2026-12-07 09:19:14'),
(15, 1, 3, 'HARVEST_INWARD', 5940.000, 12.00, 71280.00, 'EGG_COLLECTION', NULL, 'EGG-20261208-6232', 11995.000, '2026-12-08', 'ডিম সংগ্রহ: +5940 পিস', 4, '2026-12-08 10:00:34'),
(16, 1, 3, 'SALE_OUTWARD', 11940.000, 9.35, 111639.00, 'ORDER', 5, 'ORD-20261208-8196', 55.000, '2026-12-08', 'বিক্রয় মেমো #ORD-20261208-8196: 11940 Piece (11940 পিস)', 4, '2026-12-08 10:01:35'),
(18, 1, 3, 'HARVEST_INWARD', 5985.000, 12.00, 71820.00, 'EGG_COLLECTION', NULL, 'EGG-20261209-5348', 6040.000, '2026-12-09', 'ডিম সংগ্রহ: +5985 পিস', 4, '2026-12-09 09:34:49'),
(19, 1, 3, 'HARVEST_INWARD', 5970.000, 12.00, 71640.00, 'EGG_COLLECTION', NULL, 'EGG-20261210-1242', 12010.000, '2026-12-10', 'ডিম সংগ্রহ: +5970 পিস', 4, '2026-12-10 10:58:39'),
(20, 1, 3, 'SALE_OUTWARD', 11910.000, 9.35, 111358.50, 'ORDER', 6, 'ORD-20261210-7218', 100.000, '2026-12-10', 'বিক্রয় মেমো #ORD-20261210-7218: 11910 Piece (11910 পিস)', 4, '2026-12-10 10:59:28'),
(22, 1, 3, 'HARVEST_INWARD', 5940.000, 12.00, 71280.00, 'EGG_COLLECTION', NULL, 'EGG-20261212-3633', 6040.000, '2026-12-11', 'ডিম সংগ্রহ: +5940 পিস', 4, '2026-12-12 08:26:46'),
(23, 1, 3, 'HARVEST_INWARD', 6030.000, 12.00, 72360.00, 'EGG_COLLECTION', NULL, 'EGG-20261212-6439', 12070.000, '2026-12-12', 'ডিম সংগ্রহ: +6030 পিস', 4, '2026-12-12 08:27:00'),
(24, 1, 3, 'SALE_OUTWARD', 11610.000, 9.35, 108553.50, 'ORDER', 7, 'ORD-20261212-1808', 460.000, '2026-12-12', 'বিক্রয় মেমো #ORD-20261212-1808: 11610 Piece (11610 পিস)', 4, '2026-12-12 08:28:40'),
(26, 1, 3, 'HARVEST_INWARD', 6000.000, 12.00, 72000.00, 'EGG_COLLECTION', NULL, 'EGG-20261214-8163', 6460.000, '2026-12-13', 'ডিম সংগ্রহ: +6000 পিস', 4, '2026-12-14 09:43:01'),
(27, 1, 3, 'HARVEST_INWARD', 5970.000, 12.00, 71640.00, 'EGG_COLLECTION', NULL, 'EGG-20261214-5576', 12430.000, '2026-12-14', 'ডিম সংগ্রহ: +5970 পিস', 4, '2026-12-14 09:43:17'),
(28, 1, 3, 'SALE_OUTWARD', 11640.000, 9.55, 111162.00, 'ORDER', 8, 'ORD-20261214-7715', 790.000, '2026-12-14', 'বিক্রয় মেমো #ORD-20261214-7715: 11640 Piece (11640 পিস)', 4, '2026-12-14 09:44:04'),
(30, 1, 3, 'HARVEST_INWARD', 5950.000, 12.00, 71400.00, 'EGG_COLLECTION', NULL, 'EGG-20261216-7341', 6740.000, '2026-12-15', 'ডিম সংগ্রহ: +5950 পিস', 4, '2026-12-16 09:19:05'),
(31, 1, 3, 'HARVEST_INWARD', 5970.000, 12.00, 71640.00, 'EGG_COLLECTION', NULL, 'EGG-20261216-5378', 12710.000, '2026-12-16', 'ডিম সংগ্রহ: +5970 পিস', 4, '2026-12-16 09:19:12'),
(32, 1, 3, 'SALE_OUTWARD', 12210.000, 9.60, 117216.00, 'ORDER', 9, 'ORD-20261216-5550', 500.000, '2026-12-16', 'বিক্রয় মেমো #ORD-20261216-5550: 12210 Piece (12210 পিস)', 4, '2026-12-16 09:20:02'),
(34, 1, 3, 'HARVEST_INWARD', 6000.000, 12.00, 72000.00, 'EGG_COLLECTION', NULL, 'EGG-20261219-1745', 6500.000, '2026-12-17', 'ডিম সংগ্রহ: +6000 পিস', 4, '2026-12-19 10:36:09'),
(35, 1, 3, 'HARVEST_INWARD', 6060.000, 12.00, 72720.00, 'EGG_COLLECTION', NULL, 'EGG-20261219-5898', 12560.000, '2026-12-18', 'ডিম সংগ্রহ: +6060 পিস', 4, '2026-12-19 10:36:32'),
(36, 1, 3, 'SALE_OUTWARD', 11730.000, 9.50, 111435.00, 'ORDER', 10, 'ORD-20261219-2632', 830.000, '2026-12-19', 'বিক্রয় মেমো #ORD-20261219-2632: 11730 Piece (11730 পিস)', 4, '2026-12-19 10:38:00'),
(38, 1, 3, 'HARVEST_INWARD', 6060.000, 12.00, 72720.00, 'EGG_COLLECTION', NULL, 'EGG-20261220-7940', 6890.000, '2026-12-19', 'ডিম সংগ্রহ: +6060 পিস', 4, '2026-12-20 11:09:31'),
(39, 1, 3, 'HARVEST_INWARD', 6030.000, 12.00, 72360.00, 'EGG_COLLECTION', NULL, 'EGG-20261220-5818', 12920.000, '2026-12-20', 'ডিম সংগ্রহ: +6030 পিস', 4, '2026-12-20 11:09:46'),
(40, 1, 3, 'SALE_OUTWARD', 12180.000, 9.30, 113274.00, 'ORDER', 11, 'ORD-20261220-5421', 740.000, '2026-12-20', 'বিক্রয় মেমো #ORD-20261220-5421: 12180 Piece (12180 পিস)', 4, '2026-12-20 11:10:52'),
(42, 1, 3, 'HARVEST_INWARD', 6030.000, 12.00, 72360.00, 'EGG_COLLECTION', NULL, 'EGG-20261222-6443', 6770.000, '2026-12-21', 'ডিম সংগ্রহ: +6030 পিস', 4, '2026-12-22 09:17:40'),
(43, 1, 3, 'HARVEST_INWARD', 6060.000, 12.00, 72720.00, 'EGG_COLLECTION', NULL, 'EGG-20261222-2859', 12830.000, '2026-12-22', 'ডিম সংগ্রহ: +6060 পিস', 4, '2026-12-22 09:18:06'),
(44, 1, 3, 'SALE_OUTWARD', 12120.000, 9.30, 112716.00, 'ORDER', 12, 'ORD-20261222-1781', 710.000, '2026-12-22', 'বিক্রয় মেমো #ORD-20261222-1781: 12120 Piece (12120 পিস)', 4, '2026-12-22 09:18:45'),
(46, 1, 3, 'HARVEST_INWARD', 6030.000, 12.00, 72360.00, 'EGG_COLLECTION', NULL, 'EGG-20261224-3228', 6740.000, '2026-12-23', 'ডিম সংগ্রহ: +6030 পিস', 4, '2026-12-24 10:56:16'),
(47, 1, 3, 'HARVEST_INWARD', 6060.000, 12.00, 72720.00, 'EGG_COLLECTION', NULL, 'EGG-20261224-7708', 12800.000, '2026-12-24', 'ডিম সংগ্রহ: +6060 পিস', 4, '2026-12-24 10:56:32'),
(48, 1, 3, 'SALE_OUTWARD', 12060.000, 9.25, 111555.00, 'ORDER', 13, 'ORD-20261224-7534', 740.000, '2026-12-24', 'বিক্রয় মেমো #ORD-20261224-7534: 12060 Piece (12060 পিস)', 4, '2026-12-24 10:58:55'),
(50, 1, 3, 'HARVEST_INWARD', 6030.000, 12.00, 72360.00, 'EGG_COLLECTION', NULL, 'EGG-20261226-2761', 6770.000, '2026-12-24', 'ডিম সংগ্রহ: +6030 পিস', 4, '2026-12-26 03:14:14'),
(51, 1, 3, 'HARVEST_INWARD', 6660.000, 12.00, 79920.00, 'EGG_COLLECTION', NULL, 'EGG-20261226-2639', 13430.000, '2026-12-25', 'ডিম সংগ্রহ: +6660 পিস', 4, '2026-12-26 03:15:38'),
(52, 3, 1, 'PURCHASE_INWARD', 215.000, 2680.00, 576200.00, 'PURCHASE', NULL, 'FEED-20261222-2119', 215.000, '2026-12-22', 'মুরগির ফিড স্টক ইন (Imam Hasmi): 215 বস্তা (10750.00 কেজি / 215.00 বস্তা)', 4, '2026-12-26 03:19:34'),
(53, 1, 3, 'SALE_OUTWARD', 12150.000, 9.20, 111780.00, 'ORDER', 14, 'ORD-20261226-5907', 1280.000, '2026-12-26', 'বিক্রয় মেমো #ORD-20261226-5907: 12150 Piece (12150 পিস)', 4, '2026-12-26 09:57:33'),
(55, 1, 3, 'HARVEST_INWARD', 6180.000, 12.00, 74160.00, 'EGG_COLLECTION', NULL, 'EGG-20261226-9535', 7460.000, '2026-12-26', 'ডিম সংগ্রহ: +6180 পিস', 4, '2026-12-26 10:02:09'),
(56, 1, 3, 'HARVEST_INWARD', 6150.000, 12.00, 73800.00, 'EGG_COLLECTION', NULL, 'EGG-20261227-2839', 13610.000, '2026-12-27', 'ডিম সংগ্রহ: +6150 পিস', 4, '2026-12-27 09:42:55'),
(57, 1, 3, 'HARVEST_INWARD', 6120.000, 12.00, 73440.00, 'EGG_COLLECTION', NULL, 'EGG-20261228-7809', 19730.000, '2026-12-28', 'ডিম সংগ্রহ: +6120 পিস', 4, '2026-12-28 09:42:16'),
(58, 1, 3, 'SALE_OUTWARD', 12270.000, 9.15, 112270.50, 'ORDER', 15, 'ORD-20261228-1577', 7460.000, '2026-12-28', 'বিক্রয় মেমো #ORD-20261228-1577: 12270 Piece (12270 পিস)', 1, '2026-12-28 09:44:32'),
(60, 1, 3, 'HARVEST_INWARD', 6030.000, 12.00, 72360.00, 'EGG_COLLECTION', NULL, 'EGG-20261229-3460', 13490.000, '2026-12-29', 'ডিম সংগ্রহ: +6030 পিস', 4, '2026-12-29 09:38:42'),
(61, 1, 3, 'HARVEST_INWARD', 6120.000, 12.00, 73440.00, 'EGG_COLLECTION', 3, 'EGG-20261230-2047', 19610.000, '2026-12-30', 'ডিম সংগ্রহ: +6120 পিস', 4, '2026-12-30 09:20:46'),
(62, 1, 3, 'SALE_OUTWARD', 12000.000, 9.00, 108000.00, 'ORDER', 16, 'ORD-20261230-5529', 7610.000, '2026-12-30', 'বিক্রয় মেমো #ORD-20261230-5529: 12000 Piece (12000 পিস)', 4, '2026-12-30 09:22:19');

-- --------------------------------------------------------

--
-- Table structure for table `sub_categories`
--

CREATE TABLE `sub_categories` (
  `id` bigint UNSIGNED NOT NULL,
  `sub_category_name` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  `status` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  `category_id` bigint UNSIGNED NOT NULL,
  `user_id` bigint UNSIGNED NOT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------

--
-- Table structure for table `suppliers`
--

CREATE TABLE `suppliers` (
  `id` bigint UNSIGNED NOT NULL,
  `supplier_id` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  `name` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  `company` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  `mobile` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  `address` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  `email` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `img_url` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `purchase_payable_amount` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `status` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  `user_id` bigint UNSIGNED NOT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `suppliers`
--

INSERT INTO `suppliers` (`id`, `supplier_id`, `name`, `company`, `mobile`, `address`, `email`, `img_url`, `purchase_payable_amount`, `status`, `user_id`, `created_at`, `updated_at`) VALUES
(1, 'SUPP-0001', 'Imam Hasmi', 'M/S IMAM HASMI', '1', '', NULL, NULL, '0', 'active', 4, '2026-12-01 04:02:59', '2026-12-01 04:02:59');

-- --------------------------------------------------------

--
-- Table structure for table `supplier_due_collections`
--

CREATE TABLE `supplier_due_collections` (
  `id` bigint UNSIGNED NOT NULL,
  `paid_amount` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `due_amount` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `discount_amount` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `purchase_payable_amount` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `payment_method` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `transaction_id` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `payment_status` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `due_collection_date` date DEFAULT NULL,
  `supplier_id` bigint UNSIGNED NOT NULL,
  `user_id` bigint UNSIGNED NOT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `supplier_due_collections`
--

INSERT INTO `supplier_due_collections` (`id`, `paid_amount`, `due_amount`, `discount_amount`, `purchase_payable_amount`, `payment_method`, `transaction_id`, `payment_status`, `due_collection_date`, `supplier_id`, `user_id`, `created_at`, `updated_at`) VALUES
(2, '1365505', '0', '0', '1365505', 'Bank', 'BRAC BANK PLC', 'Paid', '2026-12-03', 1, 4, '2026-12-03 04:51:24', '2026-12-03 04:51:24'),
(3, '529281', '46919', '0', '576200', 'Cash', NULL, 'Partial', '2026-12-26', 1, 4, '2026-12-26 03:21:33', '2026-12-26 03:21:33'),
(4, '46919', '0', '0', '46919', 'Cash', NULL, 'Paid', '2026-12-26', 1, 4, '2026-12-26 10:00:13', '2026-12-26 10:00:13');

-- --------------------------------------------------------

--
-- Table structure for table `thanas`
--

CREATE TABLE `thanas` (
  `id` bigint UNSIGNED NOT NULL,
  `Thana_name` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  `status` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  `district_id` bigint UNSIGNED NOT NULL,
  `upazila_id` bigint UNSIGNED NOT NULL,
  `user_id` bigint UNSIGNED NOT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------

--
-- Table structure for table `units`
--

CREATE TABLE `units` (
  `id` bigint UNSIGNED NOT NULL,
  `unit_name` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  `status` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  `user_id` bigint UNSIGNED NOT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `units`
--

INSERT INTO `units` (`id`, `unit_name`, `status`, `user_id`, `created_at`, `updated_at`) VALUES
(1, 'বস্তা (Bag)', 'active', 1, '2026-11-29 10:40:15', '2026-11-29 10:40:15'),
(2, 'কেজি (Kg)', 'active', 1, '2026-11-29 10:40:15', '2026-11-29 10:40:15'),
(3, 'পিস (Piece)', 'active', 1, '2026-11-29 10:40:15', '2026-11-29 10:40:15'),
(4, 'হালি (Hali)', 'active', 1, '2026-11-29 10:40:15', '2026-11-29 10:40:15'),
(5, 'খাঁচা / ট্রে (Tray)', 'active', 1, '2026-11-29 10:40:15', '2026-11-29 10:40:15');

-- --------------------------------------------------------

--
-- Table structure for table `unit_conversions`
--

CREATE TABLE `unit_conversions` (
  `id` bigint UNSIGNED NOT NULL,
  `from_unit_id` bigint UNSIGNED NOT NULL,
  `to_unit_id` bigint UNSIGNED NOT NULL,
  `conversion_rate` decimal(15,4) NOT NULL,
  `operator` varchar(20) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'MULTIPLY',
  `business_unit_id` bigint UNSIGNED DEFAULT NULL,
  `note` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `user_id` bigint UNSIGNED NOT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------

--
-- Table structure for table `upazilas`
--

CREATE TABLE `upazilas` (
  `id` bigint UNSIGNED NOT NULL,
  `upazila_name` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  `status` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  `district_id` bigint UNSIGNED NOT NULL,
  `user_id` bigint UNSIGNED NOT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------

--
-- Table structure for table `users`
--

CREATE TABLE `users` (
  `id` bigint UNSIGNED NOT NULL,
  `img_url` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `name` varchar(50) COLLATE utf8mb4_unicode_ci NOT NULL,
  `email` varchar(50) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `mobile` varchar(50) COLLATE utf8mb4_unicode_ci NOT NULL,
  `password` varchar(1000) COLLATE utf8mb4_unicode_ci NOT NULL,
  `otp` varchar(10) COLLATE utf8mb4_unicode_ci NOT NULL,
  `otp_expires_at` timestamp NULL DEFAULT NULL,
  `status` enum('pending','approved') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'pending',
  `role` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'users',
  `permissions` text COLLATE utf8mb4_unicode_ci,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `users`
--

INSERT INTO `users` (`id`, `img_url`, `name`, `email`, `mobile`, `password`, `otp`, `otp_expires_at`, `status`, `role`, `permissions`, `created_at`, `updated_at`) VALUES
(1, NULL, 'Arafat Hossain', 'admin1@arafatpoultry.com', '01711968720', '$2b$10$kWRjNcs1ezdKPjIUAk0QxesPs/vUEZGwt4RSU5gu1L9dHC7r7CwRu', '000000', NULL, 'approved', 'admin', '{\"dashboard\":true,\"sales-portal\":true,\"purchases\":true,\"poultry\":true,\"fish\":true,\"suppliers\":true,\"customers\":true,\"memo\":true,\"stock\":true,\"stock_eggs\":true,\"stock_fish\":true,\"stock_feed\":true,\"stock_chicken\":true,\"medications\":true,\"expenses\":true,\"reports\":true,\"reports_income_expense\":true,\"reports_sales\":true,\"reports_ledger\":true,\"settings\":true,\"settings_users\":false,\"settings_profile\":true}', '2026-11-17 18:33:02', '2026-11-17 18:33:02'),
(2, NULL, 'Arafat Hossain', 'admin2@arafatpoultry.com', '01744309335', '$2b$10$eTzQ/hxmTfFxBXxLWSirqe2h4RnKu03X5yUDrtZZXmyUfeehtJx26', '000000', NULL, 'approved', 'admin', '{\"dashboard\":true,\"sales-portal\":true,\"purchases\":true,\"poultry\":true,\"fish\":true,\"suppliers\":true,\"customers\":true,\"memo\":true,\"stock\":true,\"stock_eggs\":true,\"stock_fish\":true,\"stock_feed\":true,\"stock_chicken\":true,\"medications\":true,\"expenses\":true,\"reports\":true,\"reports_income_expense\":true,\"reports_sales\":true,\"reports_ledger\":true,\"settings\":true,\"settings_users\":false,\"settings_profile\":true}', '2026-11-17 18:35:02', '2026-11-17 18:35:02'),
(3, NULL, 'CodeNext IT', 'dev@arafatpoultry.com', '01788428280', '$2b$10$sq9JIb.B8Nbvn1OmQ3Do7uf6n9oAFIVAm07v2exClyVn1e3ghA7/.', '000000', NULL, 'approved', 'super_admin', '{\"dashboard\":true,\"sales-portal\":true,\"purchases\":true,\"poultry\":true,\"fish\":true,\"suppliers\":true,\"customers\":true,\"memo\":true,\"stock\":true,\"stock_eggs\":true,\"stock_fish\":true,\"stock_feed\":true,\"stock_chicken\":true,\"medications\":true,\"expenses\":true,\"reports\":true,\"reports_income_expense\":true,\"reports_sales\":true,\"reports_ledger\":true,\"settings\":true,\"settings_users\":true,\"settings_profile\":true}', '2026-11-17 18:44:27', '2026-11-17 18:44:27'),
(4, NULL, 'Mahti Mahmud Sayem', 'sayem@arafatpoultry.com', '01700000000', '$2b$10$aHGe0i14rOrIomr..bETQu7.qnXwPL6vD9UFgoN3z73A6bgvX.vsC', '000000', NULL, 'approved', 'manager', '{\"dashboard\":true,\"sales-portal\":true,\"purchases\":true,\"poultry\":true,\"fish\":true,\"suppliers\":true,\"customers\":true,\"memo\":true,\"stock\":true,\"stock_eggs\":true,\"stock_fish\":true,\"stock_feed\":true,\"stock_chicken\":true,\"medications\":true,\"expenses\":true,\"reports\":true,\"reports_income_expense\":false,\"reports_sales\":true,\"reports_ledger\":true,\"settings\":true,\"settings_users\":false,\"settings_profile\":true}', '2026-11-17 19:53:52', '2026-11-17 19:53:52'),
(5, NULL, 'Naeam', 'naeam@arafatpoultry.com', '01752176280', '$2b$10$zsz/ZOsJPkP5gKfad78hLuUEnlX4ZJAnz58rVlx1ku.3KfSnX2URO', '000000', NULL, 'approved', 'staff', '{\"dashboard\":true,\"sales-portal\":true,\"purchases\":false,\"poultry\":true,\"fish\":true,\"suppliers\":false,\"customers\":true,\"memo\":true,\"stock\":true,\"stock_eggs\":true,\"stock_fish\":true,\"stock_feed\":true,\"stock_chicken\":true,\"feed_egg_exchange\":false,\"medications\":true,\"expenses\":true,\"reports\":false,\"reports_income_expense\":false,\"reports_sales\":false,\"reports_ledger\":false,\"settings\":false,\"settings_users\":false,\"settings_profile\":true,\"settings_logs\":false}', '2026-12-29 16:32:28', '2026-12-29 16:32:28'),
(6, NULL, 'Badhon', 'badhon@arafatpoultry.com', '01701869090', '$2b$10$tDEiDFsfKw1KDuLW3DtByONT.LNTgqVpJxXXBEZhvqbIgXNGM0/Wa', '000000', NULL, 'approved', 'staff', '{\"dashboard\":true,\"sales-portal\":true,\"purchases\":false,\"poultry\":true,\"fish\":true,\"suppliers\":false,\"customers\":true,\"memo\":true,\"stock\":true,\"stock_eggs\":true,\"stock_fish\":true,\"stock_feed\":true,\"stock_chicken\":true,\"feed_egg_exchange\":false,\"medications\":true,\"expenses\":true,\"reports\":false,\"reports_income_expense\":false,\"reports_sales\":false,\"reports_ledger\":false,\"settings\":false,\"settings_users\":false,\"settings_profile\":true,\"settings_logs\":false}', '2026-12-29 16:32:59', '2026-12-29 16:32:59');

--
-- Indexes for dumped tables
--

--
-- Indexes for table `audit_logs`
--
ALTER TABLE `audit_logs`
  ADD PRIMARY KEY (`id`),
  ADD KEY `audit_logs_entity_type_entity_id_idx` (`entity_type`,`entity_id`),
  ADD KEY `audit_logs_user_id_idx` (`user_id`),
  ADD KEY `audit_logs_action_idx` (`action`);

--
-- Indexes for table `brands`
--
ALTER TABLE `brands`
  ADD PRIMARY KEY (`id`),
  ADD KEY `brands_user_id_foreign` (`user_id`);

--
-- Indexes for table `business_units`
--
ALTER TABLE `business_units`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `business_units_code_key` (`code`),
  ADD KEY `business_units_user_id_idx` (`user_id`);

--
-- Indexes for table `cache`
--
ALTER TABLE `cache`
  ADD PRIMARY KEY (`key`);

--
-- Indexes for table `cache_locks`
--
ALTER TABLE `cache_locks`
  ADD PRIMARY KEY (`key`);

--
-- Indexes for table `cancelled_tiles`
--
ALTER TABLE `cancelled_tiles`
  ADD PRIMARY KEY (`id`),
  ADD KEY `cancelled_tiles_order_id_idx` (`order_id`),
  ADD KEY `cancelled_tiles_created_at_idx` (`created_at`);

--
-- Indexes for table `categories`
--
ALTER TABLE `categories`
  ADD PRIMARY KEY (`id`),
  ADD KEY `categories_user_id_foreign` (`user_id`);

--
-- Indexes for table `challans`
--
ALTER TABLE `challans`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `challans_challan_no_unique` (`challan_no`),
  ADD UNIQUE KEY `challans_order_id_unique` (`order_id`),
  ADD KEY `challans_customer_id_foreign` (`customer_id`),
  ADD KEY `challans_user_id_foreign` (`user_id`);

--
-- Indexes for table `challan_items`
--
ALTER TABLE `challan_items`
  ADD PRIMARY KEY (`id`),
  ADD KEY `challan_items_challan_id_foreign` (`challan_id`),
  ADD KEY `challan_items_order_detail_id_foreign` (`order_detail_id`),
  ADD KEY `challan_items_product_id_foreign` (`product_id`);

--
-- Indexes for table `customers`
--
ALTER TABLE `customers`
  ADD PRIMARY KEY (`id`),
  ADD KEY `customers_district_id_foreign` (`district_id`),
  ADD KEY `customers_location_id_foreign` (`location_id`),
  ADD KEY `customers_thana_id_foreign` (`thana_id`),
  ADD KEY `customers_upazila_id_foreign` (`upazila_id`),
  ADD KEY `customers_user_id_foreign` (`user_id`);

--
-- Indexes for table `customer_payment_details`
--
ALTER TABLE `customer_payment_details`
  ADD PRIMARY KEY (`id`),
  ADD KEY `customer_payment_details_customer_id_foreign` (`customer_id`),
  ADD KEY `customer_payment_details_user_id_foreign` (`user_id`);

--
-- Indexes for table `districts`
--
ALTER TABLE `districts`
  ADD PRIMARY KEY (`id`),
  ADD KEY `districts_user_id_foreign` (`user_id`);

--
-- Indexes for table `egg_collections`
--
ALTER TABLE `egg_collections`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `egg_collections_collection_no_key` (`collection_no`),
  ADD KEY `egg_collections_flock_id_idx` (`flock_id`),
  ADD KEY `egg_collections_collection_date_idx` (`collection_date`),
  ADD KEY `egg_collections_user_id_idx` (`user_id`);

--
-- Indexes for table `egg_collection_grades`
--
ALTER TABLE `egg_collection_grades`
  ADD PRIMARY KEY (`id`),
  ADD KEY `egg_collection_grades_collection_id_idx` (`collection_id`),
  ADD KEY `egg_collection_grades_product_id_idx` (`product_id`),
  ADD KEY `egg_collection_grades_grade_name_idx` (`grade_name`);

--
-- Indexes for table `egg_regradings`
--
ALTER TABLE `egg_regradings`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `egg_regradings_regrade_no_key` (`regrade_no`),
  ADD KEY `egg_regradings_source_product_id_idx` (`source_product_id`),
  ADD KEY `egg_regradings_destination_product_id_idx` (`destination_product_id`),
  ADD KEY `egg_regradings_user_id_idx` (`user_id`);

--
-- Indexes for table `expenses`
--
ALTER TABLE `expenses`
  ADD PRIMARY KEY (`id`),
  ADD KEY `expenses_expense_type_id_foreign` (`expense_type_id`),
  ADD KEY `expenses_staff_id_foreign` (`staff_id`),
  ADD KEY `expenses_user_id_foreign` (`user_id`);

--
-- Indexes for table `expense_types`
--
ALTER TABLE `expense_types`
  ADD PRIMARY KEY (`id`),
  ADD KEY `expense_types_user_id_foreign` (`user_id`);

--
-- Indexes for table `failed_jobs`
--
ALTER TABLE `failed_jobs`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `failed_jobs_uuid_unique` (`uuid`);

--
-- Indexes for table `feed_products`
--
ALTER TABLE `feed_products`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `feed_products_product_id_key` (`product_id`),
  ADD KEY `feed_products_user_id_idx` (`user_id`),
  ADD KEY `feed_products_target_type_idx` (`target_type`);

--
-- Indexes for table `financial_accounts`
--
ALTER TABLE `financial_accounts`
  ADD PRIMARY KEY (`id`),
  ADD KEY `financial_accounts_user_id_idx` (`user_id`),
  ADD KEY `financial_accounts_account_type_idx` (`account_type`);

--
-- Indexes for table `financial_transactions`
--
ALTER TABLE `financial_transactions`
  ADD PRIMARY KEY (`id`),
  ADD KEY `financial_transactions_account_id_idx` (`account_id`),
  ADD KEY `financial_transactions_business_unit_id_idx` (`business_unit_id`),
  ADD KEY `financial_transactions_reference_type_reference_id_idx` (`reference_type`,`reference_id`),
  ADD KEY `financial_transactions_user_id_idx` (`user_id`);

--
-- Indexes for table `fish_batches`
--
ALTER TABLE `fish_batches`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `fish_batches_batch_no_key` (`batch_no`),
  ADD KEY `fish_batches_pond_id_idx` (`pond_id`),
  ADD KEY `fish_batches_species_id_idx` (`species_id`),
  ADD KEY `fish_batches_product_id_idx` (`product_id`),
  ADD KEY `fish_batches_status_idx` (`status`),
  ADD KEY `fish_batches_user_id_idx` (`user_id`);

--
-- Indexes for table `fish_harvests`
--
ALTER TABLE `fish_harvests`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `fish_harvests_harvest_no_key` (`harvest_no`),
  ADD KEY `fish_harvests_batch_id_idx` (`batch_id`),
  ADD KEY `fish_harvests_product_id_idx` (`product_id`),
  ADD KEY `fish_harvests_date_idx` (`date`),
  ADD KEY `fish_harvests_user_id_idx` (`user_id`);

--
-- Indexes for table `fish_mortalities`
--
ALTER TABLE `fish_mortalities`
  ADD PRIMARY KEY (`id`),
  ADD KEY `fish_mortalities_batch_id_idx` (`batch_id`),
  ADD KEY `fish_mortalities_date_idx` (`date`),
  ADD KEY `fish_mortalities_user_id_idx` (`user_id`);

--
-- Indexes for table `fish_ponds`
--
ALTER TABLE `fish_ponds`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `fish_ponds_pond_code_key` (`pond_code`),
  ADD KEY `fish_ponds_user_id_idx` (`user_id`),
  ADD KEY `fish_ponds_status_idx` (`status`);

--
-- Indexes for table `fish_samplings`
--
ALTER TABLE `fish_samplings`
  ADD PRIMARY KEY (`id`),
  ADD KEY `fish_samplings_batch_id_idx` (`batch_id`),
  ADD KEY `fish_samplings_sample_date_idx` (`sample_date`),
  ADD KEY `fish_samplings_user_id_idx` (`user_id`);

--
-- Indexes for table `fish_species`
--
ALTER TABLE `fish_species`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `fish_species_species_name_key` (`species_name`);

--
-- Indexes for table `internal_feed_issues`
--
ALTER TABLE `internal_feed_issues`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `internal_feed_issues_issue_no_key` (`issue_no`),
  ADD KEY `internal_feed_issues_product_id_idx` (`product_id`),
  ADD KEY `internal_feed_issues_source_business_unit_id_idx` (`source_business_unit_id`),
  ADD KEY `internal_feed_issues_destination_type_destination_id_idx` (`destination_type`,`destination_id`),
  ADD KEY `internal_feed_issues_user_id_idx` (`user_id`);

--
-- Indexes for table `jobs`
--
ALTER TABLE `jobs`
  ADD PRIMARY KEY (`id`),
  ADD KEY `jobs_queue_index` (`queue`);

--
-- Indexes for table `job_batches`
--
ALTER TABLE `job_batches`
  ADD PRIMARY KEY (`id`);

--
-- Indexes for table `locations`
--
ALTER TABLE `locations`
  ADD PRIMARY KEY (`id`),
  ADD KEY `locations_user_id_foreign` (`user_id`);

--
-- Indexes for table `migrations`
--
ALTER TABLE `migrations`
  ADD PRIMARY KEY (`id`);

--
-- Indexes for table `opening_balances`
--
ALTER TABLE `opening_balances`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `opening_balances_date_user_id_unique` (`date`,`user_id`),
  ADD KEY `opening_balances_user_id_foreign` (`user_id`);

--
-- Indexes for table `orders`
--
ALTER TABLE `orders`
  ADD PRIMARY KEY (`id`),
  ADD KEY `orders_customer_id_foreign` (`customer_id`),
  ADD KEY `orders_user_id_foreign` (`user_id`);

--
-- Indexes for table `order_details`
--
ALTER TABLE `order_details`
  ADD PRIMARY KEY (`id`),
  ADD KEY `order_details_order_id_foreign` (`order_id`),
  ADD KEY `order_details_product_id_foreign` (`product_id`),
  ADD KEY `order_details_user_id_foreign` (`user_id`);

--
-- Indexes for table `order_payment_details`
--
ALTER TABLE `order_payment_details`
  ADD PRIMARY KEY (`id`),
  ADD KEY `order_payment_details_order_id_foreign` (`order_id`),
  ADD KEY `order_payment_details_user_id_foreign` (`user_id`);

--
-- Indexes for table `party_ledger_entries`
--
ALTER TABLE `party_ledger_entries`
  ADD PRIMARY KEY (`id`),
  ADD KEY `party_ledger_entries_party_type_customer_id_idx` (`party_type`,`customer_id`),
  ADD KEY `party_ledger_entries_party_type_supplier_id_idx` (`party_type`,`supplier_id`),
  ADD KEY `party_ledger_entries_business_unit_id_idx` (`business_unit_id`),
  ADD KEY `party_ledger_entries_user_id_idx` (`user_id`),
  ADD KEY `party_ledger_entries_customer_id_fkey` (`customer_id`),
  ADD KEY `party_ledger_entries_supplier_id_fkey` (`supplier_id`);

--
-- Indexes for table `password_reset_tokens`
--
ALTER TABLE `password_reset_tokens`
  ADD PRIMARY KEY (`email`);

--
-- Indexes for table `personal_access_tokens`
--
ALTER TABLE `personal_access_tokens`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `personal_access_tokens_token_unique` (`token`),
  ADD KEY `personal_access_tokens_tokenable_type_tokenable_id_index` (`tokenable_type`,`tokenable_id`);

--
-- Indexes for table `poultry_flocks`
--
ALTER TABLE `poultry_flocks`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `poultry_flocks_flock_code_key` (`flock_code`),
  ADD KEY `poultry_flocks_user_id_idx` (`user_id`),
  ADD KEY `poultry_flocks_status_idx` (`status`);

--
-- Indexes for table `products`
--
ALTER TABLE `products`
  ADD PRIMARY KEY (`id`),
  ADD KEY `products_brand_id_foreign` (`brand_id`),
  ADD KEY `products_category_id_foreign` (`category_id`),
  ADD KEY `products_sub_category_id_foreign` (`sub_category_id`),
  ADD KEY `products_unit_id_foreign` (`unit_id`),
  ADD KEY `products_user_id_foreign` (`user_id`);

--
-- Indexes for table `product_returns`
--
ALTER TABLE `product_returns`
  ADD PRIMARY KEY (`id`),
  ADD KEY `product_returns_customer_id_foreign` (`customer_id`),
  ADD KEY `product_returns_order_id_foreign` (`order_id`),
  ADD KEY `product_returns_user_id_foreign` (`user_id`);

--
-- Indexes for table `purchases`
--
ALTER TABLE `purchases`
  ADD PRIMARY KEY (`id`),
  ADD KEY `purchases_supplier_id_foreign` (`supplier_id`),
  ADD KEY `purchases_user_id_foreign` (`user_id`);

--
-- Indexes for table `purchase_order_details`
--
ALTER TABLE `purchase_order_details`
  ADD PRIMARY KEY (`id`),
  ADD KEY `purchase_order_details_product_id_foreign` (`product_id`),
  ADD KEY `purchase_order_details_purchase_id_foreign` (`purchase_id`),
  ADD KEY `purchase_order_details_user_id_foreign` (`user_id`);

--
-- Indexes for table `purchase_payment_details`
--
ALTER TABLE `purchase_payment_details`
  ADD PRIMARY KEY (`id`),
  ADD KEY `purchase_payment_details_purchase_order_details_id_foreign` (`purchase_order_details_id`),
  ADD KEY `purchase_payment_details_purchases_id_foreign` (`purchases_id`),
  ADD KEY `purchase_payment_details_user_id_foreign` (`user_id`);

--
-- Indexes for table `purchase_returns`
--
ALTER TABLE `purchase_returns`
  ADD PRIMARY KEY (`id`),
  ADD KEY `purchase_returns_product_id_foreign` (`product_id`),
  ADD KEY `purchase_returns_purchase_id_foreign` (`purchase_id`),
  ADD KEY `purchase_returns_supplier_id_foreign` (`supplier_id`),
  ADD KEY `purchase_returns_user_id_foreign` (`user_id`);

--
-- Indexes for table `sessions`
--
ALTER TABLE `sessions`
  ADD PRIMARY KEY (`id`),
  ADD KEY `sessions_last_activity_index` (`last_activity`),
  ADD KEY `sessions_user_id_index` (`user_id`);

--
-- Indexes for table `stock_movements`
--
ALTER TABLE `stock_movements`
  ADD PRIMARY KEY (`id`),
  ADD KEY `stock_movements_product_id_idx` (`product_id`),
  ADD KEY `stock_movements_business_unit_id_idx` (`business_unit_id`),
  ADD KEY `stock_movements_movement_type_idx` (`movement_type`),
  ADD KEY `stock_movements_reference_type_reference_id_idx` (`reference_type`,`reference_id`),
  ADD KEY `stock_movements_user_id_idx` (`user_id`);

--
-- Indexes for table `sub_categories`
--
ALTER TABLE `sub_categories`
  ADD PRIMARY KEY (`id`),
  ADD KEY `sub_categories_category_id_foreign` (`category_id`),
  ADD KEY `sub_categories_user_id_foreign` (`user_id`);

--
-- Indexes for table `suppliers`
--
ALTER TABLE `suppliers`
  ADD PRIMARY KEY (`id`),
  ADD KEY `suppliers_user_id_foreign` (`user_id`);

--
-- Indexes for table `supplier_due_collections`
--
ALTER TABLE `supplier_due_collections`
  ADD PRIMARY KEY (`id`),
  ADD KEY `supplier_due_collections_supplier_id_foreign` (`supplier_id`),
  ADD KEY `supplier_due_collections_user_id_foreign` (`user_id`);

--
-- Indexes for table `thanas`
--
ALTER TABLE `thanas`
  ADD PRIMARY KEY (`id`),
  ADD KEY `thanas_district_id_foreign` (`district_id`),
  ADD KEY `thanas_upazila_id_foreign` (`upazila_id`),
  ADD KEY `thanas_user_id_foreign` (`user_id`);

--
-- Indexes for table `units`
--
ALTER TABLE `units`
  ADD PRIMARY KEY (`id`),
  ADD KEY `units_user_id_foreign` (`user_id`);

--
-- Indexes for table `unit_conversions`
--
ALTER TABLE `unit_conversions`
  ADD PRIMARY KEY (`id`),
  ADD KEY `unit_conversions_from_unit_id_idx` (`from_unit_id`),
  ADD KEY `unit_conversions_to_unit_id_idx` (`to_unit_id`),
  ADD KEY `unit_conversions_business_unit_id_idx` (`business_unit_id`),
  ADD KEY `unit_conversions_user_id_idx` (`user_id`);

--
-- Indexes for table `upazilas`
--
ALTER TABLE `upazilas`
  ADD PRIMARY KEY (`id`),
  ADD KEY `upazilas_district_id_foreign` (`district_id`),
  ADD KEY `upazilas_user_id_foreign` (`user_id`);

--
-- Indexes for table `users`
--
ALTER TABLE `users`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `users_email_unique` (`email`);

--
-- AUTO_INCREMENT for dumped tables
--

--
-- AUTO_INCREMENT for table `audit_logs`
--
ALTER TABLE `audit_logs`
  MODIFY `id` bigint UNSIGNED NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=152;

--
-- AUTO_INCREMENT for table `brands`
--
ALTER TABLE `brands`
  MODIFY `id` bigint UNSIGNED NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=2;

--
-- AUTO_INCREMENT for table `business_units`
--
ALTER TABLE `business_units`
  MODIFY `id` bigint UNSIGNED NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=6;

--
-- AUTO_INCREMENT for table `cancelled_tiles`
--
ALTER TABLE `cancelled_tiles`
  MODIFY `id` bigint UNSIGNED NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT for table `categories`
--
ALTER TABLE `categories`
  MODIFY `id` bigint UNSIGNED NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=5;

--
-- AUTO_INCREMENT for table `challans`
--
ALTER TABLE `challans`
  MODIFY `id` bigint UNSIGNED NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT for table `challan_items`
--
ALTER TABLE `challan_items`
  MODIFY `id` bigint UNSIGNED NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT for table `customers`
--
ALTER TABLE `customers`
  MODIFY `id` bigint UNSIGNED NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=2;

--
-- AUTO_INCREMENT for table `customer_payment_details`
--
ALTER TABLE `customer_payment_details`
  MODIFY `id` bigint UNSIGNED NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=5;

--
-- AUTO_INCREMENT for table `districts`
--
ALTER TABLE `districts`
  MODIFY `id` bigint UNSIGNED NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT for table `egg_collections`
--
ALTER TABLE `egg_collections`
  MODIFY `id` bigint UNSIGNED NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=4;

--
-- AUTO_INCREMENT for table `egg_collection_grades`
--
ALTER TABLE `egg_collection_grades`
  MODIFY `id` bigint UNSIGNED NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=4;

--
-- AUTO_INCREMENT for table `egg_regradings`
--
ALTER TABLE `egg_regradings`
  MODIFY `id` bigint UNSIGNED NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT for table `expenses`
--
ALTER TABLE `expenses`
  MODIFY `id` bigint UNSIGNED NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=3;

--
-- AUTO_INCREMENT for table `expense_types`
--
ALTER TABLE `expense_types`
  MODIFY `id` bigint UNSIGNED NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=18;

--
-- AUTO_INCREMENT for table `failed_jobs`
--
ALTER TABLE `failed_jobs`
  MODIFY `id` bigint UNSIGNED NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT for table `feed_products`
--
ALTER TABLE `feed_products`
  MODIFY `id` bigint UNSIGNED NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=2;

--
-- AUTO_INCREMENT for table `financial_accounts`
--
ALTER TABLE `financial_accounts`
  MODIFY `id` bigint UNSIGNED NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=5;

--
-- AUTO_INCREMENT for table `financial_transactions`
--
ALTER TABLE `financial_transactions`
  MODIFY `id` bigint UNSIGNED NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=13;

--
-- AUTO_INCREMENT for table `fish_batches`
--
ALTER TABLE `fish_batches`
  MODIFY `id` bigint UNSIGNED NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=2;

--
-- AUTO_INCREMENT for table `fish_harvests`
--
ALTER TABLE `fish_harvests`
  MODIFY `id` bigint UNSIGNED NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=2;

--
-- AUTO_INCREMENT for table `fish_mortalities`
--
ALTER TABLE `fish_mortalities`
  MODIFY `id` bigint UNSIGNED NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT for table `fish_ponds`
--
ALTER TABLE `fish_ponds`
  MODIFY `id` bigint UNSIGNED NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=2;

--
-- AUTO_INCREMENT for table `fish_samplings`
--
ALTER TABLE `fish_samplings`
  MODIFY `id` bigint UNSIGNED NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT for table `fish_species`
--
ALTER TABLE `fish_species`
  MODIFY `id` bigint UNSIGNED NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=6;

--
-- AUTO_INCREMENT for table `internal_feed_issues`
--
ALTER TABLE `internal_feed_issues`
  MODIFY `id` bigint UNSIGNED NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT for table `jobs`
--
ALTER TABLE `jobs`
  MODIFY `id` bigint UNSIGNED NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT for table `locations`
--
ALTER TABLE `locations`
  MODIFY `id` bigint UNSIGNED NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT for table `migrations`
--
ALTER TABLE `migrations`
  MODIFY `id` int UNSIGNED NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT for table `opening_balances`
--
ALTER TABLE `opening_balances`
  MODIFY `id` bigint UNSIGNED NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT for table `orders`
--
ALTER TABLE `orders`
  MODIFY `id` bigint UNSIGNED NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=17;

--
-- AUTO_INCREMENT for table `order_details`
--
ALTER TABLE `order_details`
  MODIFY `id` bigint UNSIGNED NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=18;

--
-- AUTO_INCREMENT for table `order_payment_details`
--
ALTER TABLE `order_payment_details`
  MODIFY `id` bigint UNSIGNED NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=31;

--
-- AUTO_INCREMENT for table `party_ledger_entries`
--
ALTER TABLE `party_ledger_entries`
  MODIFY `id` bigint UNSIGNED NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=27;

--
-- AUTO_INCREMENT for table `personal_access_tokens`
--
ALTER TABLE `personal_access_tokens`
  MODIFY `id` bigint UNSIGNED NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT for table `poultry_flocks`
--
ALTER TABLE `poultry_flocks`
  MODIFY `id` bigint UNSIGNED NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=2;

--
-- AUTO_INCREMENT for table `products`
--
ALTER TABLE `products`
  MODIFY `id` bigint UNSIGNED NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=4;

--
-- AUTO_INCREMENT for table `product_returns`
--
ALTER TABLE `product_returns`
  MODIFY `id` bigint UNSIGNED NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT for table `purchases`
--
ALTER TABLE `purchases`
  MODIFY `id` bigint UNSIGNED NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=2;

--
-- AUTO_INCREMENT for table `purchase_order_details`
--
ALTER TABLE `purchase_order_details`
  MODIFY `id` bigint UNSIGNED NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=2;

--
-- AUTO_INCREMENT for table `purchase_payment_details`
--
ALTER TABLE `purchase_payment_details`
  MODIFY `id` bigint UNSIGNED NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=3;

--
-- AUTO_INCREMENT for table `purchase_returns`
--
ALTER TABLE `purchase_returns`
  MODIFY `id` bigint UNSIGNED NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT for table `stock_movements`
--
ALTER TABLE `stock_movements`
  MODIFY `id` bigint UNSIGNED NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=63;

--
-- AUTO_INCREMENT for table `sub_categories`
--
ALTER TABLE `sub_categories`
  MODIFY `id` bigint UNSIGNED NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT for table `suppliers`
--
ALTER TABLE `suppliers`
  MODIFY `id` bigint UNSIGNED NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=2;

--
-- AUTO_INCREMENT for table `supplier_due_collections`
--
ALTER TABLE `supplier_due_collections`
  MODIFY `id` bigint UNSIGNED NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=5;

--
-- AUTO_INCREMENT for table `thanas`
--
ALTER TABLE `thanas`
  MODIFY `id` bigint UNSIGNED NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT for table `units`
--
ALTER TABLE `units`
  MODIFY `id` bigint UNSIGNED NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=6;

--
-- AUTO_INCREMENT for table `unit_conversions`
--
ALTER TABLE `unit_conversions`
  MODIFY `id` bigint UNSIGNED NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT for table `upazilas`
--
ALTER TABLE `upazilas`
  MODIFY `id` bigint UNSIGNED NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT for table `users`
--
ALTER TABLE `users`
  MODIFY `id` bigint UNSIGNED NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=7;

--
-- Constraints for dumped tables
--

--
-- Constraints for table `audit_logs`
--
ALTER TABLE `audit_logs`
  ADD CONSTRAINT `audit_logs_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE SET NULL ON UPDATE CASCADE;

--
-- Constraints for table `brands`
--
ALTER TABLE `brands`
  ADD CONSTRAINT `brands_user_id_foreign` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

--
-- Constraints for table `business_units`
--
ALTER TABLE `business_units`
  ADD CONSTRAINT `business_units_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

--
-- Constraints for table `categories`
--
ALTER TABLE `categories`
  ADD CONSTRAINT `categories_user_id_foreign` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

--
-- Constraints for table `challans`
--
ALTER TABLE `challans`
  ADD CONSTRAINT `challans_customer_id_foreign` FOREIGN KEY (`customer_id`) REFERENCES `customers` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT `challans_order_id_foreign` FOREIGN KEY (`order_id`) REFERENCES `orders` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT `challans_user_id_foreign` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

--
-- Constraints for table `challan_items`
--
ALTER TABLE `challan_items`
  ADD CONSTRAINT `challan_items_challan_id_foreign` FOREIGN KEY (`challan_id`) REFERENCES `challans` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT `challan_items_order_detail_id_foreign` FOREIGN KEY (`order_detail_id`) REFERENCES `order_details` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  ADD CONSTRAINT `challan_items_product_id_foreign` FOREIGN KEY (`product_id`) REFERENCES `products` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

--
-- Constraints for table `customers`
--
ALTER TABLE `customers`
  ADD CONSTRAINT `customers_district_id_foreign` FOREIGN KEY (`district_id`) REFERENCES `districts` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT `customers_location_id_foreign` FOREIGN KEY (`location_id`) REFERENCES `locations` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT `customers_thana_id_foreign` FOREIGN KEY (`thana_id`) REFERENCES `thanas` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT `customers_upazila_id_foreign` FOREIGN KEY (`upazila_id`) REFERENCES `upazilas` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT `customers_user_id_foreign` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

--
-- Constraints for table `customer_payment_details`
--
ALTER TABLE `customer_payment_details`
  ADD CONSTRAINT `customer_payment_details_customer_id_foreign` FOREIGN KEY (`customer_id`) REFERENCES `customers` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT `customer_payment_details_user_id_foreign` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

--
-- Constraints for table `districts`
--
ALTER TABLE `districts`
  ADD CONSTRAINT `districts_user_id_foreign` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

--
-- Constraints for table `egg_collections`
--
ALTER TABLE `egg_collections`
  ADD CONSTRAINT `egg_collections_flock_id_fkey` FOREIGN KEY (`flock_id`) REFERENCES `poultry_flocks` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT `egg_collections_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

--
-- Constraints for table `egg_collection_grades`
--
ALTER TABLE `egg_collection_grades`
  ADD CONSTRAINT `egg_collection_grades_collection_id_fkey` FOREIGN KEY (`collection_id`) REFERENCES `egg_collections` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT `egg_collection_grades_product_id_fkey` FOREIGN KEY (`product_id`) REFERENCES `products` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

--
-- Constraints for table `egg_regradings`
--
ALTER TABLE `egg_regradings`
  ADD CONSTRAINT `egg_regradings_destination_product_id_fkey` FOREIGN KEY (`destination_product_id`) REFERENCES `products` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT `egg_regradings_source_product_id_fkey` FOREIGN KEY (`source_product_id`) REFERENCES `products` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT `egg_regradings_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

--
-- Constraints for table `expenses`
--
ALTER TABLE `expenses`
  ADD CONSTRAINT `expenses_expense_type_id_foreign` FOREIGN KEY (`expense_type_id`) REFERENCES `expense_types` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT `expenses_staff_id_foreign` FOREIGN KEY (`staff_id`) REFERENCES `users` (`id`) ON DELETE SET NULL,
  ADD CONSTRAINT `expenses_user_id_foreign` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

--
-- Constraints for table `expense_types`
--
ALTER TABLE `expense_types`
  ADD CONSTRAINT `expense_types_user_id_foreign` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

--
-- Constraints for table `feed_products`
--
ALTER TABLE `feed_products`
  ADD CONSTRAINT `feed_products_product_id_fkey` FOREIGN KEY (`product_id`) REFERENCES `products` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT `feed_products_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

--
-- Constraints for table `financial_accounts`
--
ALTER TABLE `financial_accounts`
  ADD CONSTRAINT `financial_accounts_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

--
-- Constraints for table `financial_transactions`
--
ALTER TABLE `financial_transactions`
  ADD CONSTRAINT `financial_transactions_account_id_fkey` FOREIGN KEY (`account_id`) REFERENCES `financial_accounts` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT `financial_transactions_business_unit_id_fkey` FOREIGN KEY (`business_unit_id`) REFERENCES `business_units` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  ADD CONSTRAINT `financial_transactions_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

--
-- Constraints for table `fish_batches`
--
ALTER TABLE `fish_batches`
  ADD CONSTRAINT `fish_batches_pond_id_fkey` FOREIGN KEY (`pond_id`) REFERENCES `fish_ponds` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT `fish_batches_product_id_fkey` FOREIGN KEY (`product_id`) REFERENCES `products` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  ADD CONSTRAINT `fish_batches_species_id_fkey` FOREIGN KEY (`species_id`) REFERENCES `fish_species` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT `fish_batches_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

--
-- Constraints for table `fish_harvests`
--
ALTER TABLE `fish_harvests`
  ADD CONSTRAINT `fish_harvests_batch_id_fkey` FOREIGN KEY (`batch_id`) REFERENCES `fish_batches` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT `fish_harvests_product_id_fkey` FOREIGN KEY (`product_id`) REFERENCES `products` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT `fish_harvests_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

--
-- Constraints for table `fish_mortalities`
--
ALTER TABLE `fish_mortalities`
  ADD CONSTRAINT `fish_mortalities_batch_id_fkey` FOREIGN KEY (`batch_id`) REFERENCES `fish_batches` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT `fish_mortalities_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

--
-- Constraints for table `fish_ponds`
--
ALTER TABLE `fish_ponds`
  ADD CONSTRAINT `fish_ponds_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

--
-- Constraints for table `fish_samplings`
--
ALTER TABLE `fish_samplings`
  ADD CONSTRAINT `fish_samplings_batch_id_fkey` FOREIGN KEY (`batch_id`) REFERENCES `fish_batches` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT `fish_samplings_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

--
-- Constraints for table `internal_feed_issues`
--
ALTER TABLE `internal_feed_issues`
  ADD CONSTRAINT `internal_feed_issues_product_id_fkey` FOREIGN KEY (`product_id`) REFERENCES `products` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT `internal_feed_issues_source_business_unit_id_fkey` FOREIGN KEY (`source_business_unit_id`) REFERENCES `business_units` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT `internal_feed_issues_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

--
-- Constraints for table `locations`
--
ALTER TABLE `locations`
  ADD CONSTRAINT `locations_user_id_foreign` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

--
-- Constraints for table `opening_balances`
--
ALTER TABLE `opening_balances`
  ADD CONSTRAINT `opening_balances_user_id_foreign` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE;

--
-- Constraints for table `orders`
--
ALTER TABLE `orders`
  ADD CONSTRAINT `orders_customer_id_foreign` FOREIGN KEY (`customer_id`) REFERENCES `customers` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT `orders_user_id_foreign` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

--
-- Constraints for table `order_details`
--
ALTER TABLE `order_details`
  ADD CONSTRAINT `order_details_order_id_foreign` FOREIGN KEY (`order_id`) REFERENCES `orders` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT `order_details_product_id_foreign` FOREIGN KEY (`product_id`) REFERENCES `products` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT `order_details_user_id_foreign` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

--
-- Constraints for table `order_payment_details`
--
ALTER TABLE `order_payment_details`
  ADD CONSTRAINT `order_payment_details_order_id_foreign` FOREIGN KEY (`order_id`) REFERENCES `orders` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT `order_payment_details_user_id_foreign` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

--
-- Constraints for table `party_ledger_entries`
--
ALTER TABLE `party_ledger_entries`
  ADD CONSTRAINT `party_ledger_entries_business_unit_id_fkey` FOREIGN KEY (`business_unit_id`) REFERENCES `business_units` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  ADD CONSTRAINT `party_ledger_entries_customer_id_fkey` FOREIGN KEY (`customer_id`) REFERENCES `customers` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  ADD CONSTRAINT `party_ledger_entries_supplier_id_fkey` FOREIGN KEY (`supplier_id`) REFERENCES `suppliers` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  ADD CONSTRAINT `party_ledger_entries_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

--
-- Constraints for table `poultry_flocks`
--
ALTER TABLE `poultry_flocks`
  ADD CONSTRAINT `poultry_flocks_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

--
-- Constraints for table `products`
--
ALTER TABLE `products`
  ADD CONSTRAINT `products_brand_id_foreign` FOREIGN KEY (`brand_id`) REFERENCES `brands` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT `products_category_id_foreign` FOREIGN KEY (`category_id`) REFERENCES `categories` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT `products_sub_category_id_foreign` FOREIGN KEY (`sub_category_id`) REFERENCES `sub_categories` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT `products_unit_id_foreign` FOREIGN KEY (`unit_id`) REFERENCES `units` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT `products_user_id_foreign` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

--
-- Constraints for table `product_returns`
--
ALTER TABLE `product_returns`
  ADD CONSTRAINT `product_returns_customer_id_foreign` FOREIGN KEY (`customer_id`) REFERENCES `customers` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT `product_returns_order_id_foreign` FOREIGN KEY (`order_id`) REFERENCES `orders` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT `product_returns_user_id_foreign` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

--
-- Constraints for table `purchases`
--
ALTER TABLE `purchases`
  ADD CONSTRAINT `purchases_supplier_id_foreign` FOREIGN KEY (`supplier_id`) REFERENCES `suppliers` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT `purchases_user_id_foreign` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

--
-- Constraints for table `purchase_order_details`
--
ALTER TABLE `purchase_order_details`
  ADD CONSTRAINT `purchase_order_details_product_id_foreign` FOREIGN KEY (`product_id`) REFERENCES `products` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT `purchase_order_details_purchase_id_foreign` FOREIGN KEY (`purchase_id`) REFERENCES `purchases` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT `purchase_order_details_user_id_foreign` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

--
-- Constraints for table `purchase_payment_details`
--
ALTER TABLE `purchase_payment_details`
  ADD CONSTRAINT `purchase_payment_details_purchase_order_details_id_foreign` FOREIGN KEY (`purchase_order_details_id`) REFERENCES `purchase_order_details` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  ADD CONSTRAINT `purchase_payment_details_purchases_id_foreign` FOREIGN KEY (`purchases_id`) REFERENCES `purchases` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT `purchase_payment_details_user_id_foreign` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

--
-- Constraints for table `purchase_returns`
--
ALTER TABLE `purchase_returns`
  ADD CONSTRAINT `purchase_returns_product_id_foreign` FOREIGN KEY (`product_id`) REFERENCES `products` (`id`) ON DELETE CASCADE,
  ADD CONSTRAINT `purchase_returns_purchase_id_foreign` FOREIGN KEY (`purchase_id`) REFERENCES `purchases` (`id`) ON DELETE CASCADE,
  ADD CONSTRAINT `purchase_returns_supplier_id_foreign` FOREIGN KEY (`supplier_id`) REFERENCES `suppliers` (`id`) ON DELETE CASCADE,
  ADD CONSTRAINT `purchase_returns_user_id_foreign` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE;

--
-- Constraints for table `stock_movements`
--
ALTER TABLE `stock_movements`
  ADD CONSTRAINT `stock_movements_business_unit_id_fkey` FOREIGN KEY (`business_unit_id`) REFERENCES `business_units` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  ADD CONSTRAINT `stock_movements_product_id_fkey` FOREIGN KEY (`product_id`) REFERENCES `products` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT `stock_movements_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

--
-- Constraints for table `sub_categories`
--
ALTER TABLE `sub_categories`
  ADD CONSTRAINT `sub_categories_category_id_foreign` FOREIGN KEY (`category_id`) REFERENCES `categories` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT `sub_categories_user_id_foreign` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

--
-- Constraints for table `suppliers`
--
ALTER TABLE `suppliers`
  ADD CONSTRAINT `suppliers_user_id_foreign` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

--
-- Constraints for table `supplier_due_collections`
--
ALTER TABLE `supplier_due_collections`
  ADD CONSTRAINT `supplier_due_collections_supplier_id_foreign` FOREIGN KEY (`supplier_id`) REFERENCES `suppliers` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT `supplier_due_collections_user_id_foreign` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

--
-- Constraints for table `thanas`
--
ALTER TABLE `thanas`
  ADD CONSTRAINT `thanas_district_id_foreign` FOREIGN KEY (`district_id`) REFERENCES `districts` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT `thanas_upazila_id_foreign` FOREIGN KEY (`upazila_id`) REFERENCES `upazilas` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT `thanas_user_id_foreign` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

--
-- Constraints for table `units`
--
ALTER TABLE `units`
  ADD CONSTRAINT `units_user_id_foreign` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

--
-- Constraints for table `unit_conversions`
--
ALTER TABLE `unit_conversions`
  ADD CONSTRAINT `unit_conversions_business_unit_id_fkey` FOREIGN KEY (`business_unit_id`) REFERENCES `business_units` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  ADD CONSTRAINT `unit_conversions_from_unit_id_fkey` FOREIGN KEY (`from_unit_id`) REFERENCES `units` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT `unit_conversions_to_unit_id_fkey` FOREIGN KEY (`to_unit_id`) REFERENCES `units` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT `unit_conversions_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

--
-- Constraints for table `upazilas`
--
ALTER TABLE `upazilas`
  ADD CONSTRAINT `upazilas_district_id_foreign` FOREIGN KEY (`district_id`) REFERENCES `districts` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT `upazilas_user_id_foreign` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
COMMIT;

/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;
