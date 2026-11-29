-- --------------------------------------------------------
-- Host:                         127.0.0.1
-- Server version:               8.4.3 - MySQL Community Server - GPL
-- Server OS:                    Win64
-- HeidiSQL Version:             12.8.0.6908
-- --------------------------------------------------------

/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;
/*!40101 SET NAMES utf8 */;
/*!50503 SET NAMES utf8mb4 */;
/*!40103 SET @OLD_TIME_ZONE=@@TIME_ZONE */;
/*!40103 SET TIME_ZONE='+00:00' */;
/*!40014 SET @OLD_FOREIGN_KEY_CHECKS=@@FOREIGN_KEY_CHECKS, FOREIGN_KEY_CHECKS=0 */;
/*!40101 SET @OLD_SQL_MODE=@@SQL_MODE, SQL_MODE='NO_AUTO_VALUE_ON_ZERO' */;
/*!40111 SET @OLD_SQL_NOTES=@@SQL_NOTES, SQL_NOTES=0 */;

-- Dumping structure for table arafat_poultry_db.audit_logs
CREATE TABLE IF NOT EXISTS `audit_logs` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `user_id` bigint unsigned DEFAULT NULL,
  `action` varchar(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `entity_type` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `entity_id` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `old_values` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  `new_values` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  `ip_address` varchar(45) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `user_agent` text CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `audit_logs_entity_type_entity_id_idx` (`entity_type`,`entity_id`),
  KEY `audit_logs_user_id_idx` (`user_id`),
  KEY `audit_logs_action_idx` (`action`),
  CONSTRAINT `audit_logs_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=94 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Dumping data for table arafat_poultry_db.audit_logs: ~74 rows (approximately)
INSERT INTO `audit_logs` (`id`, `user_id`, `action`, `entity_type`, `entity_id`, `old_values`, `new_values`, `ip_address`, `user_agent`, `created_at`) VALUES
	(1, 1, 'CREATE', 'USER', '1', NULL, '{"name":"Arafat Hossain","email":"admin1@arafatpoultry.com","mobile":"01711968720","role":"admin","status":"pending","source":"self_signup"}', '103.81.29.29', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/157.0.0.0 Safari/537.36', '2026-11-17 18:33:02'),
	(2, 2, 'CREATE', 'USER', '2', NULL, '{"name":"Arafat Hossain","email":"admin2@arafatpoultry.com","mobile":"01744309335","role":"admin","status":"pending","source":"self_signup"}', '103.81.29.24', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/157.0.0.0 Safari/537.36', '2026-11-17 18:35:02'),
	(3, 3, 'LOGIN', 'Auth & Sessions', NULL, NULL, '{"description":"User \\"CodeNext IT\\" logged into management dashboard."}', '103.81.29.76', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36', '2026-11-18 04:32:30'),
	(4, 3, 'DELETE', 'Products', NULL, NULL, '{"description":"Deleted product \\"CP Grower Feed 50kg\\"."}', '103.81.29.84', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36', '2026-11-18 04:32:30'),
	(5, 3, 'UPDATE', 'POS / Sales', NULL, NULL, '{"description":"Cancelled 1 pending feed item on invoice \\"ORD-20261116-3397\\" (Amount: ৳ 84.00)."}', '103.81.29.88', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36', '2026-11-18 04:32:30'),
	(6, 1, 'DUE_COLLECTION', 'Customers & Dues', NULL, NULL, '{"description":"Collected customer due: ৳ 500.00 from \\"Khandaker Shanto\\" (CUST-0207). Remaining Due: ৳ 43,250.00. Method: Cash."}', '103.81.29.88', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36', '2026-11-18 04:32:30'),
	(7, 1, 'LOGIN', 'Auth & Sessions', NULL, NULL, '{"description":"User \\"Arafat Hossain\\" authenticated via password login."}', '103.81.29.78', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36', '2026-11-18 04:32:30'),
	(8, 2, 'CREATE', 'Purchases', NULL, NULL, '{"description":"Recorded new purchase inward \\"PUR-20261028-8822\\" from CP Bangladesh (Total: ৳ 2,48,000.00)."}', '103.81.29.82', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36', '2026-11-18 04:32:30'),
	(9, 1, 'CREATE', 'Poultry Shed', NULL, NULL, '{"description":"Added 500 new Sonali chicks to Shed-1 (Flock FLK-2026-01)."}', '103.81.29.81', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36', '2026-11-18 04:32:30'),
	(10, 3, 'UPDATE', 'Users & Roles', NULL, NULL, '{"description":"Updated permissions and role presets for user \\"Arafat Hossain\\"."}', '103.81.29.58', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36', '2026-11-18 04:32:30'),
	(11, 2, 'CREATE', 'Fisheries', NULL, NULL, '{"description":"Recorded sampling weight (avg 420g) for Pangas Pond-02."}', '103.81.29.60', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36', '2026-11-18 04:32:30'),
	(12, 1, 'LOGOUT', 'Auth & Sessions', NULL, NULL, '{"description":"User \\"Arafat Hossain\\" logged out from session."}', '103.81.29.41', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36', '2026-11-18 04:32:30'),
	(13, 3, 'LOGIN', 'Auth & Sessions', NULL, NULL, '{"description":"User \\"CodeNext IT\\" (dev@arafatpoultry.com) logged in successfully with role \\"super_admin\\""}', '::1', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/157.0.0.0 Safari/537.36', '2026-11-18 04:40:45'),
	(14, 3, 'CREATE', 'Customers', '1', NULL, '{"description":"Created customer \\"Khandaker Shanto\\" (CUST-0001, Mobile: 01326530330, Initial Due: ৳ 0)"}', '::1', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/157.0.0.0 Safari/537.36', '2026-11-18 05:37:31'),
	(15, 3, 'UPDATE', 'Customers', '1', NULL, '{"description":"Updated customer \\"Khandaker Shanto\\" (CUST-0001, Mobile: 01326530330, Due: ৳ 5000)"}', '::1', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/157.0.0.0 Safari/537.36', '2026-11-18 05:37:39'),
	(16, 3, 'DUE_COLLECTION', 'Suppliers', '2', NULL, '{"description":"Paid supplier due ৳ 50 to \\"shanto gg\\". Remaining Payable: ৳ 400. Method: Cash."}', '::1', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/157.0.0.0 Safari/537.36', '2026-11-18 05:38:42'),
	(17, 3, 'CREATE', 'Suppliers', '2', NULL, '{"description":"Created supplier \\"shanto\\" (ghjghj, SUPP-0002, Mobile: 01326530330, Initial Payable: ৳ 500)"}', '::1', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/157.0.0.0 Safari/537.36', '2026-11-18 05:38:57'),
	(18, 3, 'UPDATE', 'Suppliers', '2', NULL, '{"description":"Updated supplier \\"shanto new\\" (ghjghj, Mobile: 01326530330, Payable: ৳ 500)"}', '::1', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/157.0.0.0 Safari/537.36', '2026-11-18 05:39:05'),
	(19, 3, 'CREATE', 'POULTRY_FLOCK', '1', NULL, '{"flock_code":"FLK-20261118-3596","shed_name":"shade 1","breed":"murgii","initial_count":5000}', NULL, NULL, '2026-11-18 05:40:32'),
	(20, 3, 'CREATE', 'Poultry & Sheds', NULL, NULL, '{"description":"Created poultry shed flock \\"shade 1\\" (murgii, 5000 birds)"}', '::1', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/157.0.0.0 Safari/537.36', '2026-11-18 05:40:32'),
	(21, 3, 'LOGOUT', 'Auth & Sessions', NULL, NULL, '{"description":"User \\"CodeNext IT\\" (dev@arafatpoultry.com) logged out"}', '::1', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/157.0.0.0 Safari/537.36', '2026-11-18 05:41:25'),
	(22, 4, 'LOGIN', 'Auth & Sessions', NULL, NULL, '{"description":"User \\"Mahti Mahmud Sayem\\" (sayem@arafatpoultry.com) logged in successfully with role \\"manager\\""}', '::1', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/157.0.0.0 Safari/537.36', '2026-11-18 05:41:30'),
	(23, 4, 'LOGOUT', 'Auth & Sessions', NULL, NULL, '{"description":"User \\"Mahti Mahmud Sayem\\" (sayem@arafatpoultry.com) logged out"}', '::1', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/157.0.0.0 Safari/537.36', '2026-11-18 05:41:49'),
	(24, 3, 'LOGIN', 'Auth & Sessions', NULL, NULL, '{"description":"User \\"CodeNext IT\\" (dev@arafatpoultry.com) logged in successfully with role \\"super_admin\\""}', '::1', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/157.0.0.0 Safari/537.36', '2026-11-18 05:41:52'),
	(25, 3, 'DUE_COLLECTION', 'Customers & Dues', '1', NULL, '{"description":"Collected customer due: ৳ 500 from \\"Khandaker Shanto\\" (CUST-0001). Remaining Due: ৳ 4500. Method: Cash."}', '::1', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/157.0.0.0 Safari/537.36', '2026-11-18 05:55:12'),
	(26, 4, 'LOGOUT', 'Auth & Sessions', NULL, NULL, '{"description":"User \\"Mahti Mahmud Sayem\\" (sayem@arafatpoultry.com) logged out"}', '::1', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/157.0.0.0 Safari/537.36', '2026-11-21 04:16:29'),
	(27, 1, 'LOGIN', 'Auth & Sessions', NULL, NULL, '{"description":"User \\"Arafat Hossain\\" (admin1@arafatpoultry.com) logged in successfully with role \\"admin\\""}', '::1', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/157.0.0.0 Safari/537.36', '2026-11-21 04:17:05'),
	(28, 1, 'LOGOUT', 'Auth & Sessions', NULL, NULL, '{"description":"User \\"Arafat Hossain\\" (admin1@arafatpoultry.com) logged out"}', '::1', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/157.0.0.0 Safari/537.36', '2026-11-21 04:17:23'),
	(29, 3, 'LOGIN', 'Auth & Sessions', NULL, NULL, '{"description":"User \\"CodeNext IT\\" (dev@arafatpoultry.com) logged in successfully with role \\"super_admin\\""}', '::1', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/157.0.0.0 Safari/537.36', '2026-11-21 04:18:09'),
	(30, 3, 'LOGOUT', 'Auth & Sessions', NULL, NULL, '{"description":"User \\"CodeNext IT\\" (dev@arafatpoultry.com) logged out"}', '::1', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/157.0.0.0 Safari/537.36', '2026-11-21 04:19:07'),
	(31, 1, 'LOGIN', 'Auth & Sessions', NULL, NULL, '{"description":"User \\"Arafat Hossain\\" (admin1@arafatpoultry.com) logged in successfully with role \\"admin\\""}', '::1', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/157.0.0.0 Safari/537.36', '2026-11-21 04:19:12'),
	(32, 1, 'LOGOUT', 'Auth & Sessions', NULL, NULL, '{"description":"User \\"Arafat Hossain\\" (admin1@arafatpoultry.com) logged out"}', '::1', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/157.0.0.0 Safari/537.36', '2026-11-21 04:19:31'),
	(33, 3, 'LOGIN', 'Auth & Sessions', NULL, NULL, '{"description":"User \\"CodeNext IT\\" (dev@arafatpoultry.com) logged in successfully with role \\"super_admin\\""}', '::1', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/157.0.0.0 Safari/537.36', '2026-11-21 04:19:39'),
	(34, 3, 'CREATE', 'Products', '9', NULL, '{"description":"Created product \\"xsxdf\\" (Code: PRD-0009, Stock: 100, Buy: ৳ 400, Sell: ৳ 500)"}', '::1', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/157.0.0.0 Safari/537.36', '2026-11-21 05:48:09'),
	(35, 3, 'LOGIN', 'Auth & Sessions', NULL, NULL, '{"description":"User \\"CodeNext IT\\" (dev@arafatpoultry.com) logged in successfully with role \\"super_admin\\""}', '::1', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/157.0.0.0 Safari/537.36', '2026-11-22 23:11:11'),
	(36, 1, 'CREATE', 'EGG_COLLECTION', '4', NULL, '{"collection_no":"EGG-20261123-3814","total_collected":6020,"rejected":5,"accepted":6015,"cost_per_egg":0}', NULL, NULL, '2026-11-22 23:35:23'),
	(37, 1, 'CREATE', 'Poultry & Egg', NULL, NULL, '{"description":"Recorded daily egg collection: 6020 eggs (Breakage: 5) for Flock #1"}', '::1', 'node', '2026-11-22 23:35:23'),
	(38, 3, 'CREATE', 'EGG_COLLECTION', '5', NULL, '{"collection_no":"EGG-20261123-9713","total_collected":1500,"rejected":30,"accepted":1470,"cost_per_egg":0}', NULL, NULL, '2026-11-22 23:51:17'),
	(39, 3, 'CREATE', 'Poultry & Egg', NULL, NULL, '{"description":"Recorded daily egg collection: 1500 eggs (Breakage: 30) for Flock #2"}', '::1', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/157.0.0.0 Safari/537.36', '2026-11-22 23:51:17'),
	(40, 3, 'CREATE', 'Products', '11', NULL, '{"description":"Created product \\"boro dim\\" (Code: PRD-0011, Stock: 10, Buy: ৳ 5, Sell: ৳ 8)"}', '::1', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/157.0.0.0 Safari/537.36', '2026-11-22 23:52:41'),
	(41, 3, 'CREATE', 'Purchases', '4', NULL, '{"description":"Recorded purchase inward \\"PUR-20261123-9565\\" for ৳ 60 (Paid: ৳ 30, Due: ৳ 30)","purchase_id":"PUR-20261123-9565","total":60,"paid":30,"supplier_id":"3"}', NULL, NULL, '2026-11-22 23:53:55'),
	(42, 3, 'CREATE', 'Purchases', '5', NULL, '{"description":"Recorded purchase inward \\"PUR-20261123-8517\\" for ৳ 19 (Paid: ৳ 0, Due: ৳ 19)","purchase_id":"PUR-20261123-8517","total":19,"paid":0,"supplier_id":"1"}', NULL, NULL, '2026-11-23 00:12:42'),
	(43, 3, 'LOGIN', 'Auth & Sessions', NULL, NULL, '{"description":"User \\"CodeNext IT\\" (dev@arafatpoultry.com) logged in successfully with role \\"super_admin\\""}', '::1', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/157.0.0.0 Safari/537.36', '2026-11-24 00:18:14'),
	(44, 3, 'CREATE', 'Products', '12', NULL, '{"description":"Created product \\"dim\\" (Code: PRD-0012, Stock: 10, Buy: ৳ 5, Sell: ৳ 8)"}', '::1', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/157.0.0.0 Safari/537.36', '2026-11-24 00:41:18'),
	(45, 3, 'CREATE', 'Purchases', '6', NULL, '{"description":"Recorded purchase inward \\"PUR-20261124-3403\\" for ৳ 2,500 (Paid: ৳ 0, Due: ৳ 2,500)","purchase_id":"PUR-20261124-3403","total":2500,"paid":0,"supplier_id":"2"}', NULL, NULL, '2026-11-24 00:42:07'),
	(46, 3, 'CREATE', 'Products', '13', NULL, '{"description":"Created product \\"boro lal dim\\" (Code: PRD-0013, Stock: 100, Buy: ৳ 10, Sell: ৳ 12)"}', '::1', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/157.0.0.0 Safari/537.36', '2026-11-24 01:33:07'),
	(47, 3, 'CREATE', 'Purchases', '7', NULL, '{"description":"Recorded purchase inward \\"PUR-20261124-1932\\" for ৳ 10 (Paid: ৳ 0, Due: ৳ 10)","purchase_id":"PUR-20261124-1932","total":10,"paid":0,"supplier_id":"3"}', NULL, NULL, '2026-11-24 01:33:28'),
	(48, 3, 'CREATE', 'FISH_HARVEST', '1', NULL, '{"harvest_no":"HRV-20261124-3117","fish_count":1000,"weight_kg":850,"cost_allocated":18041.23711340206,"cost_per_kg":21.224984839296543}', NULL, NULL, '2026-11-24 01:45:41'),
	(49, 3, 'HARVEST', 'Fish Farming', NULL, NULL, '{"description":"Recorded fish harvest: 850 kg (1000 fish) from Batch #3 into inventory"}', '::1', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/157.0.0.0 Safari/537.36', '2026-11-24 01:45:41'),
	(50, 3, 'CREATE', 'FISH_POND', '4', NULL, '{"pond_code":"POND-4","pond_name":"choto oukur"}', NULL, NULL, '2026-11-24 01:50:57'),
	(51, 3, 'CREATE', 'Fish Farming', '4', NULL, '{"description":"Created fish pond \\"choto oukur\\" (POND-4, Area: 40 decimal, Depth: 6 ft)"}', '::1', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/157.0.0.0 Safari/537.36', '2026-11-24 01:50:57'),
	(52, 3, 'CREATE', 'FISH_BATCH', '4', NULL, '{"batch_no":"BATCH-P4-202611-605","count":1000,"unit_cost":50,"total_cost":50000}', NULL, NULL, '2026-11-24 01:54:43'),
	(53, 3, 'CREATE', 'Fish Farming', '4', NULL, '{"description":"Created fish batch (BATCH-P4-202611-605): 1000 fingerlings in Pond #4 (Unit Cost: ৳ 50)"}', '::1', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/157.0.0.0 Safari/537.36', '2026-11-24 01:54:43'),
	(54, 3, 'CREATE', 'FISH_HARVEST', '2', NULL, '{"harvest_no":"HRV-20261124-1981","fish_count":100,"weight_kg":850,"cost_allocated":5000,"cost_per_kg":5.882352941176471}', NULL, NULL, '2026-11-24 01:59:07'),
	(55, 3, 'HARVEST', 'Fish Farming', NULL, NULL, '{"description":"Recorded fish harvest: 850 kg (100 fish) from Batch #4 into inventory"}', '::1', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/157.0.0.0 Safari/537.36', '2026-11-24 01:59:07'),
	(56, 3, 'CREATE', 'EGG_COLLECTION', '6', NULL, '{"collection_no":"EGG-20261124-9583","total_collected":1500,"rejected":30,"accepted":1470,"cost_per_egg":0}', NULL, NULL, '2026-11-24 04:11:22'),
	(57, 3, 'CREATE', 'Poultry & Egg', NULL, NULL, '{"description":"Recorded daily egg collection: 1500 eggs (Breakage: 30) for Flock #3"}', '::1', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/157.0.0.0 Safari/537.36', '2026-11-24 04:11:22'),
	(58, 3, 'CREATE', 'EGG_COLLECTION', '7', NULL, '{"collection_no":"EGG-20261124-7326","total_collected":1500,"rejected":30,"accepted":1470,"cost_per_egg":0}', NULL, NULL, '2026-11-24 04:44:19'),
	(59, 3, 'CREATE', 'Poultry & Egg', NULL, NULL, '{"description":"Recorded daily egg collection: 1500 eggs (Breakage: 30) for Flock #2"}', '::1', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/157.0.0.0 Safari/537.36', '2026-11-24 04:44:19'),
	(60, 3, 'CREATE', 'POS / Sales', '4', NULL, '{"description":"Created sales invoice \\"ORD-20261124-1197\\" for ৳ 67.5 (Paid: ৳ 0, Due: ৳ 67.5)","order_no":"ORD-20261124-1197","total":67.5,"paid":0,"customer_id":3}', NULL, NULL, '2026-11-24 04:48:16'),
	(61, 3, 'CREATE', 'POS / Sales', '5', NULL, '{"description":"Created sales invoice \\"ORD-20261124-4109\\" for ৳ 13.5 (Paid: ৳ 0, Due: ৳ 13.5)","order_no":"ORD-20261124-4109","total":13.5,"paid":0,"customer_id":3}', NULL, NULL, '2026-11-24 04:58:22'),
	(62, 3, 'CREATE', 'Products', '15', NULL, '{"description":"Created product \\"murgi\\" (Code: PRD-0015, Stock: 100, Buy: ৳ 0, Sell: ৳ 700)"}', '::1', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/157.0.0.0 Safari/537.36', '2026-11-24 05:40:54'),
	(63, 3, 'CREATE', 'Products', '16', NULL, '{"description":"Created product \\"sada dim\\" (Code: PRD-0016, Stock: 500, Buy: ৳ 0, Sell: ৳ 10)"}', '::1', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/157.0.0.0 Safari/537.36', '2026-11-24 06:13:19'),
	(64, 3, 'CREATE', 'Purchases', '8', NULL, '{"description":"Recorded purchase inward \\"PUR-20261125-6830\\" for ৳ 32 (Paid: ৳ 0, Due: ৳ 32)","purchase_id":"PUR-20261125-6830","total":32,"paid":0,"supplier_id":"2"}', NULL, NULL, '2026-11-24 23:29:14'),
	(65, 3, 'LOGIN', 'Auth & Sessions', NULL, NULL, '{"description":"User \\"CodeNext IT\\" (dev@arafatpoultry.com) logged in successfully with role \\"super_admin\\""}', '::1', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36', '2026-11-25 00:56:04'),
	(66, 3, 'LOGIN', 'Auth & Sessions', NULL, NULL, '{"description":"User \\"CodeNext IT\\" (dev@arafatpoultry.com) logged in successfully with role \\"super_admin\\""}', '::1', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36', '2026-11-25 00:56:08'),
	(67, 3, 'CREATE', 'Suppliers', '4', NULL, '{"description":"Created supplier \\"shanto\\" (test, SUPP-0004, Mobile: 01326530330, Initial Payable: ৳ 0)"}', '::1', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36', '2026-11-25 01:02:20'),
	(68, 3, 'CREATE', 'INTERNAL_FEED_ISSUE', '1', NULL, '{"issue_no":"ISS-20261125-4808","destination":"শেড #৩ - প্যারেন্ট স্টক ও বাচ্চা","bags":0.2,"total_kg":10,"cost":0}', NULL, NULL, '2026-11-25 01:32:32'),
	(69, 3, 'ISSUE', 'Feed Management', 'ISS-20261125-4808', NULL, '{"description":"Issued 0.2 bags of feed (10 kg, cost: ৳ 0) to শেড #৩ - প্যারেন্ট স্টক ও বাচ্চা"}', '::1', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36', '2026-11-25 01:32:32'),
	(70, 3, 'UPDATE', 'Suppliers', '4', NULL, '{"description":"Updated supplier \\"shanto\\" (test, Mobile: 01326530330, Payable: ৳ 500)"}', '::1', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36', '2026-11-25 01:36:56'),
	(71, 3, 'CREATE', 'POULTRY_FLOCK', '4', NULL, '{"flock_code":"FLK-20261125-4502","shed_name":"লেয়ার শেড ১","breed":"লেয়ার (ব্রাউন)","initial_count":1000}', NULL, NULL, '2026-11-25 01:46:32'),
	(72, 3, 'CREATE', 'Poultry & Sheds', NULL, NULL, '{"description":"Created poultry shed flock \\"লেয়ার শেড ১\\" (লেয়ার (ব্রাউন), 1000 birds)"}', '::1', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36', '2026-11-25 01:46:32'),
	(73, 3, 'UPDATE', 'POULTRY_MORTALITY', '4', '{"current_birds":1000}', '{"mortality_count":10,"remaining_birds":990,"reason":"স্বাভাবিক দুর্বলতা (Natural weakness)"}', NULL, NULL, '2026-11-25 01:47:35'),
	(74, 3, 'ADJUST', 'Poultry & Sheds', NULL, NULL, '{"description":"Recorded mortality of 10 birds in Flock #4 (Reason: স্বাভাবিক দুর্বলতা (Natural weakness))"}', '::1', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36', '2026-11-25 01:47:35'),
	(75, 3, 'LOGIN', 'Auth & Sessions', NULL, NULL, '{"description":"User \\"CodeNext IT\\" (dev@arafatpoultry.com) logged in successfully with role \\"super_admin\\""}', '::1', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36', '2026-11-28 23:11:41'),
	(76, 3, 'UPDATE', 'POULTRY_MORTALITY', '2', '{"current_birds":1400}', '{"mortality_count":100,"remaining_birds":1300,"reason":"স্বাভাবিক দুর্বলতা (Natural weakness)"}', NULL, NULL, '2026-11-28 23:36:48'),
	(77, 3, 'ADJUST', 'Poultry & Sheds', NULL, NULL, '{"description":"Recorded mortality of 100 birds in Flock #2 (Reason: স্বাভাবিক দুর্বলতা (Natural weakness))"}', '::1', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36', '2026-11-28 23:36:48'),
	(78, 3, 'CREATE', 'INTERNAL_FEED_ISSUE', '2', NULL, '{"issue_no":"ISS-20261129-3099","destination":"লেয়ার শেড ১","bags":10,"total_kg":500,"cost":0}', NULL, NULL, '2026-11-28 23:52:38'),
	(79, 3, 'ISSUE', 'Feed Management', 'ISS-20261129-3099', NULL, '{"description":"Issued 10 bags of feed (500 kg, cost: ৳ 0) to লেয়ার শেড ১"}', '::1', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36', '2026-11-28 23:52:38'),
	(80, 3, 'CREATE', 'INTERNAL_FEED_ISSUE', '3', NULL, '{"issue_no":"ISS-20261129-1184","destination":"লেয়ার শেড ১","bags":0.2,"total_kg":10,"cost":0}', NULL, NULL, '2026-11-28 23:52:55'),
	(81, 3, 'ISSUE', 'Feed Management', 'ISS-20261129-1184', NULL, '{"description":"Issued 0.2 bags of feed (10 kg, cost: ৳ 0) to লেয়ার শেড ১"}', '::1', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36', '2026-11-28 23:52:55'),
	(82, 3, 'CREATE', 'INTERNAL_FEED_ISSUE', '4', NULL, '{"issue_no":"ISS-20261129-7728","destination":"লেয়ার শেড ১","bags":10,"total_kg":500,"cost":0}', NULL, NULL, '2026-11-28 23:53:09'),
	(83, 3, 'ISSUE', 'Feed Management', 'ISS-20261129-7728', NULL, '{"description":"Issued 10 bags of feed (500 kg, cost: ৳ 0) to লেয়ার শেড ১"}', '::1', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36', '2026-11-28 23:53:09'),
	(84, 3, 'CREATE', 'POS / Sales', '6', NULL, '{"description":"Created sales invoice \\"ORD-20261129-4514\\" for ৳ 1,050 (Paid: ৳ 50, Due: ৳ 1000)","order_no":"ORD-20261129-4514","total":1050,"paid":50,"customer_id":3}', NULL, NULL, '2026-11-29 00:20:53'),
	(85, 3, 'CREATE', 'POS / Sales', '7', NULL, '{"description":"Created sales invoice \\"ORD-20261129-5252\\" for ৳ 54 (Paid: ৳ 4, Due: ৳ 50)","order_no":"ORD-20261129-5252","total":54,"paid":4,"customer_id":3}', NULL, NULL, '2026-11-29 00:25:07'),
	(86, 3, 'CREATE', 'POS / Sales', '8', NULL, '{"description":"Created sales invoice \\"ORD-20261129-5980\\" for ৳ 1,000 (Paid: ৳ 100, Due: ৳ 900)","order_no":"ORD-20261129-5980","total":1000,"paid":100,"customer_id":3}', NULL, NULL, '2026-11-29 00:26:51'),
	(87, 3, 'CREATE', 'POS / Sales', '9', NULL, '{"description":"Created sales invoice \\"ORD-20261129-8078\\" for ৳ 2,600 (Paid: ৳ 0, Due: ৳ 2600)","order_no":"ORD-20261129-8078","total":2600,"paid":0,"customer_id":3}', NULL, NULL, '2026-11-29 00:32:44'),
	(88, 3, 'UPDATE', 'FISH_BATCH', '3', NULL, '{"expenseCategory":"চুন ও পুকুর পরিচর্যা","amount":1500,"new_accumulated_other_expenses":1500}', NULL, NULL, '2026-11-29 00:37:41'),
	(89, 3, 'CREATE', 'Fish Farming', NULL, NULL, '{"description":"Recorded pond/fish expense of ৳ 1,500 (চুন ও পুকুর পরিচর্যা) for Batch #3"}', '::1', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36', '2026-11-29 00:37:41'),
	(90, 3, 'ADJUST', 'POS / Sales', 'EXC-20261129-2322', NULL, '{"description":"Feed & Egg Multi-Settlement (EXC-20261129-2322) with SUPPLIER: Total settlement ৳ 730 (Remaining: ৳ 9,270)"}', '::1', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36', '2026-11-29 00:58:46'),
	(91, 3, 'ADJUST', 'POS / Sales', 'EXC-20261129-8868', NULL, '{"description":"Feed & Egg Multi-Settlement (EXC-20261129-8868) with CUSTOMER: Total settlement ৳ 730 (Remaining: ৳ 9,270)"}', '::1', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36', '2026-11-29 00:59:54'),
	(92, 3, 'UPDATE', 'FISH_BATCH', '3', NULL, '{"expenseId":4,"expenseCategory":"পুকুর ইজারা/ভাড়া","amount":1500,"note":null,"new_accumulated_other_expenses":3000}', NULL, NULL, '2026-11-29 01:36:55'),
	(93, 3, 'CREATE', 'Fish Farming', NULL, NULL, '{"description":"Recorded pond/fish expense of ৳ 1,500 (পুকুর ইজারা/ভাড়া) for Batch #3"}', '::1', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36', '2026-11-29 01:36:55');

-- Dumping structure for table arafat_poultry_db.brands
CREATE TABLE IF NOT EXISTS `brands` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `name` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `logo` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `status` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `user_id` bigint unsigned NOT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `brands_user_id_foreign` (`user_id`),
  CONSTRAINT `brands_user_id_foreign` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=4 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Dumping data for table arafat_poultry_db.brands: ~2 rows (approximately)
INSERT INTO `brands` (`id`, `name`, `logo`, `status`, `user_id`, `created_at`, `updated_at`) VALUES
	(1, 'কাজী ফার্মস (Kazi Farms)', NULL, 'active', 1, '2026-11-21 04:37:20', '2026-11-21 04:37:20'),
	(2, 'নারিশ পোল্ট্রি (Nourish Feed)', NULL, 'active', 1, '2026-11-21 04:37:20', '2026-11-21 04:37:20'),
	(3, 'আফতাব ফিড (Aftab Feed)', NULL, 'active', 1, '2026-11-21 04:37:20', '2026-11-21 04:37:20');

-- Dumping structure for table arafat_poultry_db.business_units
CREATE TABLE IF NOT EXISTS `business_units` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `code` varchar(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `name` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `status` varchar(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'active',
  `user_id` bigint unsigned NOT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `business_units_code_key` (`code`),
  KEY `business_units_user_id_idx` (`user_id`),
  CONSTRAINT `business_units_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=5 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Dumping data for table arafat_poultry_db.business_units: ~4 rows (approximately)
INSERT INTO `business_units` (`id`, `code`, `name`, `status`, `user_id`, `created_at`, `updated_at`) VALUES
	(1, 'POULTRY', 'পোল্ট্রি ও লেয়ার ফার্ম (Poultry & Layer Operations)', 'active', 1, '2026-11-24 04:12:30', '2026-11-24 04:12:30'),
	(2, 'FISH', 'পুকুরে মাছ চাষ (Own-Pond Fish Farming)', 'active', 1, '2026-11-24 04:12:37', '2026-11-24 04:12:37'),
	(3, 'FEED', 'পোল্ট্রি ও মাছের খাদ্য ব্যবসা (Poultry Feed Trading)', 'active', 1, '2026-11-24 04:12:37', '2026-11-24 04:12:37'),
	(4, 'GENERAL', 'সাধারণ ও কেন্দ্রীয় পরিচালনা (General Operations)', 'active', 1, '2026-11-24 04:12:37', '2026-11-24 04:12:37');

-- Dumping structure for table arafat_poultry_db.cache
CREATE TABLE IF NOT EXISTS `cache` (
  `key` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `value` mediumtext CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `expiration` int NOT NULL,
  PRIMARY KEY (`key`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Dumping data for table arafat_poultry_db.cache: ~1 rows (approximately)
INSERT INTO `cache` (`key`, `value`, `expiration`) VALUES
	('medication_schedules_v1', '[{"id":1,"medicine_name":"রানিখেত ভ্যাকসিন (RDV / Lasota)","target_type":"POULTRY","target_name":"শেড #১ (লেয়ার শেড)","disease":"রানিখেত রোগ প্রতিরোধ","dosage":"১ ফোঁটা চোখে অথবা প্রতি ১০০০ পাখির জন্য ১০ লিটার ঠান্ডা পানিতে","frequency":"MONTHLY","time_of_day":"MORNING","status":"SCHEDULED","last_applied_date":"2026-10-15","next_due_date":"2026-11-15","note":"ভ্যাকসিন তৈরির ২ ঘণ্টার মধ্যে পানি শেষ করতে হবে। ক্লোরিনমুক্ত পানিতে মিশাতে হবে।","created_at":"2026-11-18T10:45:16.329Z"},{"id":2,"medicine_name":"গামবোরো ভ্যাকসিন (IBDV Intermediate Plus)","target_type":"POULTRY","target_name":"শেড #৩ (বাচ্চা শেড)","disease":"গামবোরো রোগ প্রতিরোধ","dosage":"১ ফোঁটা চোখে ড্রপার দিয়ে","frequency":"WEEKLY","time_of_day":"MORNING","status":"SCHEDULED","last_applied_date":"2026-10-25","next_due_date":"2026-11-05","note":"বাচ্চার ১০ম ও ১৮তম দিনে বুস্টার ডোজ প্রয়োগ করতে হবে।","created_at":"2026-11-18T10:45:16.329Z"},{"id":3,"medicine_name":"ভিটামিন ও অ্যামাইনো এসিড (ACI Vitamino Plus)","target_type":"POULTRY","target_name":"সকল শেড (মুরগি ও বাচ্চা)","disease":"গ্রোথ ও ডিম উৎপাদন বৃদ্ধি","dosage":"১ মিলি প্রতি ২ লিটার খাবার পানিতে","frequency":"DAILY","time_of_day":"NOON","status":"ACTIVE","last_applied_date":"2026-11-03","next_due_date":"2026-11-04","note":"দুপুরের নরমাল খাবার পানির সাথে ৫-৬ ঘণ্টা খেতে দিতে হবে।","created_at":"2026-11-18T10:45:16.329Z"},{"id":4,"medicine_name":"পুকুর শোধন চুন ও জিওলাইট (Agro Lime & Zeolite)","target_type":"FISH","target_name":"পুকুর #১ ও #২ (তেলাপিয়া ও রুই)","disease":"পানির পিএইচ (pH) নিয়ন্ত্রণ ও গ্যাস শোধন","dosage":"১ কেজি চুন + ৫০০ গ্রাম জিওলাইট প্রতি শতাংশে","frequency":"MONTHLY","time_of_day":"MORNING","status":"SCHEDULED","last_applied_date":"2026-10-10","next_due_date":"2026-11-10","note":"চুন ভিজিয়ে ঠান্ডা করে সকাল ৯টায় পুরো পুকুরে ছিটিয়ে দিতে হবে।","created_at":"2026-11-18T10:45:16.329Z"},{"id":5,"medicine_name":"অক্সিজেন পাউডার / অক্সিফ্লো (Oxyflow)","target_type":"FISH","target_name":"পুকুর #১ (লাইভ ফিশ স্টক)","disease":"পানিতে তাৎক্ষণিক দ্রবীভূত অক্সিজেন বৃদ্ধি","dosage":"২০০ গ্রাম প্রতি শতাংশে","frequency":"DAILY","time_of_day":"NIGHT","status":"ACTIVE","last_applied_date":"2026-11-02","next_due_date":"2026-11-03","note":"মেঘলা দিনে বা ভোররাতে মাছ ভেসে উঠলে প্রয়োগ করতে হবে।","created_at":"2026-11-18T10:45:16.329Z"}]', 2147483647),
	('STAGE_AGE_CONFIG_FISH', '{"stage1MaxDays":44,"stage2MaxDays":119}', 2147483647),
	('STAGE_AGE_CONFIG_POULTRY', '{"stage1MaxDays":44,"stage2MaxDays":119}', 2147483647);

-- Dumping structure for table arafat_poultry_db.cache_locks
CREATE TABLE IF NOT EXISTS `cache_locks` (
  `key` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `owner` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `expiration` int NOT NULL,
  PRIMARY KEY (`key`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Dumping data for table arafat_poultry_db.cache_locks: ~0 rows (approximately)

-- Dumping structure for table arafat_poultry_db.cancelled_tiles
CREATE TABLE IF NOT EXISTS `cancelled_tiles` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `order_id` bigint unsigned NOT NULL,
  `order_no` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `customer_id` bigint unsigned DEFAULT NULL,
  `customer_name` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `customer_mobile` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `items_data` json NOT NULL,
  `total_amount` decimal(10,2) NOT NULL DEFAULT '0.00',
  `total_items` decimal(10,2) NOT NULL DEFAULT '0.00',
  `reason` text CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  `cancelled_by` bigint unsigned DEFAULT NULL,
  `cancelled_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `cancelled_tiles_order_id_idx` (`order_id`),
  KEY `cancelled_tiles_created_at_idx` (`created_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Dumping data for table arafat_poultry_db.cancelled_tiles: ~0 rows (approximately)

-- Dumping structure for table arafat_poultry_db.categories
CREATE TABLE IF NOT EXISTS `categories` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `category_name` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `img_url` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `status` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `user_id` bigint unsigned NOT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `categories_user_id_foreign` (`user_id`),
  CONSTRAINT `categories_user_id_foreign` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=5 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Dumping data for table arafat_poultry_db.categories: ~4 rows (approximately)
INSERT INTO `categories` (`id`, `category_name`, `img_url`, `status`, `user_id`, `created_at`, `updated_at`) VALUES
	(1, 'পোল্ট্রি ফিড (Feed)', NULL, 'active', 1, '2026-11-21 04:37:20', '2026-11-21 04:37:20'),
	(2, 'ডিম (Poultry Eggs)', NULL, 'active', 1, '2026-11-21 04:37:20', '2026-11-21 04:37:20'),
	(3, 'মাছ (Fisheries)', NULL, 'active', 1, '2026-11-21 04:37:20', '2026-11-21 04:37:20'),
	(4, 'মুরগি ও বাচ্চা (Poultry)', NULL, 'active', 1, '2026-11-21 04:37:20', '2026-11-21 04:37:20');

-- Dumping structure for table arafat_poultry_db.challans
CREATE TABLE IF NOT EXISTS `challans` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `challan_no` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `order_id` bigint unsigned NOT NULL,
  `customer_id` bigint unsigned NOT NULL,
  `challan_date` date NOT NULL DEFAULT (curdate()),
  `delivery_address` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `driver_name` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `driver_phone` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `vehicle_no` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `status` varchar(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'DELIVERED',
  `note` text CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  `user_id` bigint unsigned NOT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `challans_challan_no_unique` (`challan_no`),
  UNIQUE KEY `challans_order_id_unique` (`order_id`),
  KEY `challans_customer_id_foreign` (`customer_id`),
  KEY `challans_user_id_foreign` (`user_id`),
  CONSTRAINT `challans_customer_id_foreign` FOREIGN KEY (`customer_id`) REFERENCES `customers` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `challans_order_id_foreign` FOREIGN KEY (`order_id`) REFERENCES `orders` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `challans_user_id_foreign` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Dumping data for table arafat_poultry_db.challans: ~0 rows (approximately)

-- Dumping structure for table arafat_poultry_db.challan_items
CREATE TABLE IF NOT EXISTS `challan_items` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `challan_id` bigint unsigned NOT NULL,
  `order_detail_id` bigint unsigned DEFAULT NULL,
  `product_id` bigint unsigned NOT NULL,
  `product_name` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `product_code` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `quantity` decimal(12,2) NOT NULL,
  `unit` varchar(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `challan_items_challan_id_foreign` (`challan_id`),
  KEY `challan_items_order_detail_id_foreign` (`order_detail_id`),
  KEY `challan_items_product_id_foreign` (`product_id`),
  CONSTRAINT `challan_items_challan_id_foreign` FOREIGN KEY (`challan_id`) REFERENCES `challans` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `challan_items_order_detail_id_foreign` FOREIGN KEY (`order_detail_id`) REFERENCES `order_details` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `challan_items_product_id_foreign` FOREIGN KEY (`product_id`) REFERENCES `products` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Dumping data for table arafat_poultry_db.challan_items: ~0 rows (approximately)

-- Dumping structure for table arafat_poultry_db.customers
CREATE TABLE IF NOT EXISTS `customers` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `customer_id` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `customer_name` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `address_details` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `date` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `mobile` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `email` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `img_url` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `nid` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `previous_due_amount` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `district_id` bigint unsigned DEFAULT NULL,
  `upazila_id` bigint unsigned DEFAULT NULL,
  `thana_id` bigint unsigned DEFAULT NULL,
  `user_id` bigint unsigned NOT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `location_id` bigint unsigned DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `customers_district_id_foreign` (`district_id`),
  KEY `customers_location_id_foreign` (`location_id`),
  KEY `customers_thana_id_foreign` (`thana_id`),
  KEY `customers_upazila_id_foreign` (`upazila_id`),
  KEY `customers_user_id_foreign` (`user_id`),
  CONSTRAINT `customers_district_id_foreign` FOREIGN KEY (`district_id`) REFERENCES `districts` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `customers_location_id_foreign` FOREIGN KEY (`location_id`) REFERENCES `locations` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `customers_thana_id_foreign` FOREIGN KEY (`thana_id`) REFERENCES `thanas` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `customers_upazila_id_foreign` FOREIGN KEY (`upazila_id`) REFERENCES `upazilas` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `customers_user_id_foreign` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=4 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Dumping data for table arafat_poultry_db.customers: ~3 rows (approximately)
INSERT INTO `customers` (`id`, `customer_id`, `customer_name`, `address_details`, `date`, `mobile`, `email`, `img_url`, `nid`, `previous_due_amount`, `district_id`, `upazila_id`, `thana_id`, `user_id`, `created_at`, `updated_at`, `location_id`) VALUES
	(1, 'CUST-0001', 'Khandaker Shanto', 'Tikori,Najirpur,pabna', NULL, '01326530330', 'shanto.cnits@gmail.com', NULL, '456464', '13770', NULL, NULL, NULL, 3, '2026-11-18 05:37:31', '2026-11-18 05:37:31', NULL),
	(2, 'CUST-0002', 'রহমান পোল্ট্রি অ্যান্ড ডেইরি', 'কাটাখালী, রাজশাহী', NULL, '01722889900', NULL, NULL, NULL, '12500', NULL, NULL, NULL, 1, '2026-11-21 04:42:55', '2026-11-21 04:42:55', NULL),
	(3, 'CUST-0003', 'আল-মদিনা এগ্রো ট্রেডার্স', 'যাত্রাবাড়ী আড়ৎ, ঢাকা', NULL, '01911445566', NULL, NULL, NULL, '12431', NULL, NULL, NULL, 1, '2026-11-21 04:42:55', '2026-11-21 04:42:55', NULL);

-- Dumping structure for table arafat_poultry_db.customer_payment_details
CREATE TABLE IF NOT EXISTS `customer_payment_details` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `paid_amount` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `discount_amount` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `due_amount` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `previous_due_amount` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `due_collection_date` date DEFAULT NULL,
  `payment_method` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `transaction_id` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `payment_status` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `customer_id` bigint unsigned NOT NULL,
  `user_id` bigint unsigned NOT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `customer_payment_details_customer_id_foreign` (`customer_id`),
  KEY `customer_payment_details_user_id_foreign` (`user_id`),
  CONSTRAINT `customer_payment_details_customer_id_foreign` FOREIGN KEY (`customer_id`) REFERENCES `customers` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `customer_payment_details_user_id_foreign` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=2 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Dumping data for table arafat_poultry_db.customer_payment_details: ~0 rows (approximately)
INSERT INTO `customer_payment_details` (`id`, `paid_amount`, `discount_amount`, `due_amount`, `previous_due_amount`, `due_collection_date`, `payment_method`, `transaction_id`, `payment_status`, `customer_id`, `user_id`, `created_at`, `updated_at`) VALUES
	(1, '500', '0', '4500', '5000', '2026-11-18', 'Cash', NULL, 'Partial', 1, 3, '2026-11-18 05:55:12', '2026-11-18 05:55:12');

-- Dumping structure for table arafat_poultry_db.districts
CREATE TABLE IF NOT EXISTS `districts` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `district_name` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `status` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `user_id` bigint unsigned NOT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `districts_user_id_foreign` (`user_id`),
  CONSTRAINT `districts_user_id_foreign` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Dumping data for table arafat_poultry_db.districts: ~0 rows (approximately)

-- Dumping structure for table arafat_poultry_db.egg_collections
CREATE TABLE IF NOT EXISTS `egg_collections` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `collection_no` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `flock_id` bigint unsigned NOT NULL,
  `collection_date` date NOT NULL DEFAULT (curdate()),
  `total_collected` int NOT NULL DEFAULT '0',
  `rejected_breakage` int NOT NULL DEFAULT '0',
  `accepted_quantity` int NOT NULL DEFAULT '0',
  `allocated_expenses` decimal(15,2) NOT NULL DEFAULT '0.00',
  `cost_per_accepted_egg` decimal(10,4) NOT NULL DEFAULT '0.0000',
  `status` varchar(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'COMPLETED',
  `note` text CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  `user_id` bigint unsigned NOT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `egg_collections_collection_no_key` (`collection_no`),
  KEY `egg_collections_flock_id_idx` (`flock_id`),
  KEY `egg_collections_collection_date_idx` (`collection_date`),
  KEY `egg_collections_user_id_idx` (`user_id`),
  CONSTRAINT `egg_collections_flock_id_fkey` FOREIGN KEY (`flock_id`) REFERENCES `poultry_flocks` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `egg_collections_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=8 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Dumping data for table arafat_poultry_db.egg_collections: ~7 rows (approximately)
INSERT INTO `egg_collections` (`id`, `collection_no`, `flock_id`, `collection_date`, `total_collected`, `rejected_breakage`, `accepted_quantity`, `allocated_expenses`, `cost_per_accepted_egg`, `status`, `note`, `user_id`, `created_at`, `updated_at`) VALUES
	(1, 'EGG-COL-001', 1, '2026-11-21', 2150, 15, 2135, 3200.00, 1.5000, 'COMPLETED', NULL, 1, '2026-11-21 04:45:37', '2026-11-21 04:45:37'),
	(2, 'EGG-COL-002', 1, '2026-11-20', 2180, 12, 2168, 3200.00, 1.4800, 'COMPLETED', NULL, 1, '2026-11-21 04:45:37', '2026-11-21 04:45:37'),
	(3, 'EGG-COL-003', 3, '2026-11-21', 600, 5, 595, 1200.00, 2.0200, 'COMPLETED', NULL, 1, '2026-11-21 04:45:37', '2026-11-21 04:45:37'),
	(4, 'EGG-20261123-3814', 1, '2026-11-22', 6020, 5, 6015, 0.00, 0.0000, 'COMPLETED', 'টেস্ট ডিম সংগ্রহ', 1, '2026-11-22 23:35:23', '2026-11-22 23:35:23'),
	(5, 'EGG-20261123-9713', 2, '2026-11-23', 1500, 30, 1470, 0.00, 0.0000, 'COMPLETED', 'xdfsxdf | নষ্ট/ফাটা: 30 টি', 3, '2026-11-22 23:51:17', '2026-11-22 23:51:17'),
	(6, 'EGG-20261124-9583', 3, '2026-11-24', 1500, 30, 1470, 0.00, 0.0000, 'COMPLETED', 'hhhhh | নষ্ট/ফাটা: 30 টি', 3, '2026-11-24 04:11:22', '2026-11-24 04:11:22'),
	(7, 'EGG-20261124-7326', 2, '2026-11-24', 1496, 30, 1436, 0.00, 0.0000, 'COMPLETED', 'নষ্ট/ফাটা ডিম: 30 টি', 3, '2026-11-24 04:44:19', '2026-11-24 04:44:19');

-- Dumping structure for table arafat_poultry_db.egg_collection_grades
CREATE TABLE IF NOT EXISTS `egg_collection_grades` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `collection_id` bigint unsigned NOT NULL,
  `product_id` bigint unsigned NOT NULL,
  `grade_name` varchar(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `quantity_pieces` int NOT NULL DEFAULT '0',
  `tray_capacity` int NOT NULL DEFAULT '30',
  `trays_equivalent` decimal(10,2) NOT NULL DEFAULT '0.00',
  `unit_cost` decimal(10,4) NOT NULL DEFAULT '0.0000',
  `total_cost` decimal(15,2) NOT NULL DEFAULT '0.00',
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `egg_collection_grades_collection_id_idx` (`collection_id`),
  KEY `egg_collection_grades_product_id_idx` (`product_id`),
  KEY `egg_collection_grades_grade_name_idx` (`grade_name`),
  CONSTRAINT `egg_collection_grades_collection_id_fkey` FOREIGN KEY (`collection_id`) REFERENCES `egg_collections` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `egg_collection_grades_product_id_fkey` FOREIGN KEY (`product_id`) REFERENCES `products` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=9 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Dumping data for table arafat_poultry_db.egg_collection_grades: ~8 rows (approximately)
INSERT INTO `egg_collection_grades` (`id`, `collection_id`, `product_id`, `grade_name`, `quantity_pieces`, `tray_capacity`, `trays_equivalent`, `unit_cost`, `total_cost`, `created_at`) VALUES
	(1, 4, 4, 'Grade A (Large)', 6000, 30, 200.00, 0.0000, 0.00, '2026-11-22 23:35:23'),
	(2, 4, 10, 'Grade B (Medium)', 15, 30, 0.50, 0.0000, 0.00, '2026-11-22 23:35:23'),
	(3, 5, 4, 'Grade A (Large)', 1000, 30, 33.33, 0.0000, 0.00, '2026-11-22 23:51:17'),
	(4, 5, 5, 'Grade B (Medium)', 470, 30, 15.67, 0.0000, 0.00, '2026-11-22 23:51:17'),
	(5, 6, 4, 'Grade A (Large)', 1000, 30, 33.33, 0.0000, 0.00, '2026-11-24 04:11:22'),
	(6, 6, 5, 'Grade B (Medium)', 470, 30, 15.67, 0.0000, 0.00, '2026-11-24 04:11:22'),
	(7, 7, 4, 'Grade A (Large)', 996, 30, 33.20, 0.0000, 0.00, '2026-11-24 04:44:19'),
	(8, 7, 5, 'Grade B (Medium)', 470, 30, 15.67, 0.0000, 0.00, '2026-11-24 04:44:19');

-- Dumping structure for table arafat_poultry_db.egg_regradings
CREATE TABLE IF NOT EXISTS `egg_regradings` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `regrade_no` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `source_product_id` bigint unsigned NOT NULL,
  `destination_product_id` bigint unsigned NOT NULL,
  `quantity_pieces` int NOT NULL DEFAULT '0',
  `date` date NOT NULL DEFAULT (curdate()),
  `note` text CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  `user_id` bigint unsigned NOT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `egg_regradings_regrade_no_key` (`regrade_no`),
  KEY `egg_regradings_source_product_id_idx` (`source_product_id`),
  KEY `egg_regradings_destination_product_id_idx` (`destination_product_id`),
  KEY `egg_regradings_user_id_idx` (`user_id`),
  CONSTRAINT `egg_regradings_destination_product_id_fkey` FOREIGN KEY (`destination_product_id`) REFERENCES `products` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `egg_regradings_source_product_id_fkey` FOREIGN KEY (`source_product_id`) REFERENCES `products` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `egg_regradings_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Dumping data for table arafat_poultry_db.egg_regradings: ~0 rows (approximately)

-- Dumping structure for table arafat_poultry_db.expenses
CREATE TABLE IF NOT EXISTS `expenses` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `expense_type_id` bigint unsigned NOT NULL,
  `staff_id` bigint unsigned DEFAULT NULL,
  `expense_amount` decimal(10,2) NOT NULL,
  `expense_details` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  `date` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `user_id` bigint unsigned NOT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `expenses_expense_type_id_foreign` (`expense_type_id`),
  KEY `expenses_staff_id_foreign` (`staff_id`),
  KEY `expenses_user_id_foreign` (`user_id`),
  CONSTRAINT `expenses_expense_type_id_foreign` FOREIGN KEY (`expense_type_id`) REFERENCES `expense_types` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `expenses_staff_id_foreign` FOREIGN KEY (`staff_id`) REFERENCES `users` (`id`) ON DELETE SET NULL,
  CONSTRAINT `expenses_user_id_foreign` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=5 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Dumping data for table arafat_poultry_db.expenses: ~2 rows (approximately)
INSERT INTO `expenses` (`id`, `expense_type_id`, `staff_id`, `expense_amount`, `expense_details`, `date`, `user_id`, `created_at`, `updated_at`) VALUES
	(1, 1, NULL, 8500.00, 'লেয়ার শেডের ৩ জন কর্মচারীর সাপ্তাহিক মজুরি', '2026-11-21', 1, '2026-11-21 04:44:19', '2026-11-21 04:44:19'),
	(2, 2, NULL, 4200.00, 'জেনারেটরের ডিজেল ক্রয় ও বৈদ্যুতিক বিল', '2026-11-21', 1, '2026-11-21 04:44:19', '2026-11-21 04:44:19'),
	(3, 3, NULL, 2800.00, 'শেড ও খাঁচা ধোয়ার পটাশ এবং জীবাণুনাশক স্প্রে ক্রয়', '2026-11-21', 1, '2026-11-21 04:44:19', '2026-11-21 04:44:19'),
	(4, 4, NULL, 1500.00, 'পুকুর: পুকুর #৩ (পশ্চিমপাড়া পাঙ্গাস পুকুর) | ব্যাচ: FB-2026-003 (থাই পাঙ্গাস (Striped Catfish)) | খাত: পুকুর ইজারা/ভাড়া | মাধ্যম: Cash [POND:3][BATCH:3]', '2026-11-29', 3, '2026-11-29 01:36:55', '2026-11-29 01:36:55');

-- Dumping structure for table arafat_poultry_db.expense_types
CREATE TABLE IF NOT EXISTS `expense_types` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `type_name` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `status` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `user_id` bigint unsigned NOT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `expense_types_user_id_foreign` (`user_id`),
  CONSTRAINT `expense_types_user_id_foreign` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=5 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Dumping data for table arafat_poultry_db.expense_types: ~2 rows (approximately)
INSERT INTO `expense_types` (`id`, `type_name`, `status`, `user_id`, `created_at`, `updated_at`) VALUES
	(1, 'শ্রমিক ও খামার কর্মচারীদের বেতন', 'active', 1, '2026-11-21 04:42:55', '2026-11-21 04:42:55'),
	(2, 'বিদ্যুৎ ও জেনারেটর জ্বালানি', 'active', 1, '2026-11-21 04:42:55', '2026-11-21 04:42:55'),
	(3, 'শেড জীবাণুমুক্তকরণ ও বায়োসিকিউরিটি', 'active', 1, '2026-11-21 04:42:55', '2026-11-21 04:42:55'),
	(4, 'পুকুর ইজারা/ভাড়া', 'active', 3, '2026-11-29 01:36:55', '2026-11-29 01:36:55');

-- Dumping structure for table arafat_poultry_db.failed_jobs
CREATE TABLE IF NOT EXISTS `failed_jobs` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `uuid` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `connection` text CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `queue` text CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `payload` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `exception` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `failed_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `failed_jobs_uuid_unique` (`uuid`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Dumping data for table arafat_poultry_db.failed_jobs: ~0 rows (approximately)

-- Dumping structure for table arafat_poultry_db.feed_products
CREATE TABLE IF NOT EXISTS `feed_products` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `product_id` bigint unsigned NOT NULL,
  `feed_type` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `target_type` varchar(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `bag_weight_kg` decimal(8,2) NOT NULL DEFAULT '50.00',
  `manufacturer` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `protein_percent` decimal(5,2) DEFAULT NULL,
  `batch_no` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `expiry_date` date DEFAULT NULL,
  `user_id` bigint unsigned NOT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `feed_products_product_id_key` (`product_id`),
  KEY `feed_products_user_id_idx` (`user_id`),
  KEY `feed_products_target_type_idx` (`target_type`),
  CONSTRAINT `feed_products_product_id_fkey` FOREIGN KEY (`product_id`) REFERENCES `products` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `feed_products_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Dumping data for table arafat_poultry_db.feed_products: ~0 rows (approximately)

-- Dumping structure for table arafat_poultry_db.financial_accounts
CREATE TABLE IF NOT EXISTS `financial_accounts` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `account_name` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `account_type` varchar(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `account_number` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `bank_name` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `branch_name` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `balance` decimal(15,2) NOT NULL DEFAULT '0.00',
  `status` varchar(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'active',
  `user_id` bigint unsigned NOT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `financial_accounts_user_id_idx` (`user_id`),
  KEY `financial_accounts_account_type_idx` (`account_type`),
  CONSTRAINT `financial_accounts_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Dumping data for table arafat_poultry_db.financial_accounts: ~0 rows (approximately)

-- Dumping structure for table arafat_poultry_db.financial_transactions
CREATE TABLE IF NOT EXISTS `financial_transactions` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `account_id` bigint unsigned NOT NULL,
  `business_unit_id` bigint unsigned DEFAULT NULL,
  `transaction_type` varchar(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `amount` decimal(15,2) NOT NULL,
  `reference_type` varchar(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `reference_id` bigint unsigned DEFAULT NULL,
  `reference_no` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `balance_after` decimal(15,2) NOT NULL,
  `date` date NOT NULL DEFAULT (curdate()),
  `note` text CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  `user_id` bigint unsigned NOT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `financial_transactions_account_id_idx` (`account_id`),
  KEY `financial_transactions_business_unit_id_idx` (`business_unit_id`),
  KEY `financial_transactions_reference_type_reference_id_idx` (`reference_type`,`reference_id`),
  KEY `financial_transactions_user_id_idx` (`user_id`),
  CONSTRAINT `financial_transactions_account_id_fkey` FOREIGN KEY (`account_id`) REFERENCES `financial_accounts` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `financial_transactions_business_unit_id_fkey` FOREIGN KEY (`business_unit_id`) REFERENCES `business_units` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `financial_transactions_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Dumping data for table arafat_poultry_db.financial_transactions: ~0 rows (approximately)

-- Dumping structure for table arafat_poultry_db.fish_batches
CREATE TABLE IF NOT EXISTS `fish_batches` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `batch_no` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `pond_id` bigint unsigned NOT NULL,
  `species_id` bigint unsigned NOT NULL,
  `product_id` bigint unsigned DEFAULT NULL,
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
  `status` varchar(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'ACTIVE',
  `note` text CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  `user_id` bigint unsigned NOT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `fish_batches_batch_no_key` (`batch_no`),
  KEY `fish_batches_pond_id_idx` (`pond_id`),
  KEY `fish_batches_species_id_idx` (`species_id`),
  KEY `fish_batches_product_id_idx` (`product_id`),
  KEY `fish_batches_status_idx` (`status`),
  KEY `fish_batches_user_id_idx` (`user_id`),
  CONSTRAINT `fish_batches_pond_id_fkey` FOREIGN KEY (`pond_id`) REFERENCES `fish_ponds` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `fish_batches_product_id_fkey` FOREIGN KEY (`product_id`) REFERENCES `products` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `fish_batches_species_id_fkey` FOREIGN KEY (`species_id`) REFERENCES `fish_species` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `fish_batches_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=5 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Dumping data for table arafat_poultry_db.fish_batches: ~4 rows (approximately)
INSERT INTO `fish_batches` (`id`, `batch_no`, `pond_id`, `species_id`, `product_id`, `stocking_date`, `fingerling_count`, `fingerling_unit_cost`, `fingerling_total_cost`, `total_mortality_count`, `current_fish_count`, `latest_avg_weight_g`, `estimated_biomass_kg`, `accumulated_feed_cost`, `accumulated_other_expenses`, `total_harvested_count`, `total_harvested_kg`, `total_harvested_cost`, `status`, `note`, `user_id`, `created_at`, `updated_at`) VALUES
	(1, 'FB-2026-001', 1, 1, NULL, '2026-04-15', 8000, 8.12, 65000.00, 0, 8000, 650.00, 5037.500, 145000.00, 0.00, 0, 0.000, 0.00, 'ACTIVE', NULL, 1, '2026-11-21 04:45:37', '2026-11-21 04:45:37'),
	(2, 'FB-2026-002', 2, 2, NULL, '2026-07-01', 15000, 3.00, 45000.00, 0, 15000, 280.00, 4060.000, 95000.00, 0.00, 0, 0.000, 0.00, 'ACTIVE', NULL, 1, '2026-11-21 04:45:37', '2026-11-21 04:45:37'),
	(3, 'FB-2026-003', 3, 3, NULL, '2026-06-20', 10000, 5.50, 55000.00, 0, 8986, 450.00, 12328.792, 120000.00, 3000.00, 1014, 870.000, 18041.24, 'PARTIALLY_HARVESTED', NULL, 1, '2026-11-21 04:45:37', '2026-11-21 04:45:37'),
	(4, 'BATCH-P4-202611-605', 4, 2, NULL, '2026-11-24', 1000, 50.00, 50000.00, 0, 900, 0.00, 0.000, 0.00, 0.00, 100, 850.000, 5000.00, 'PARTIALLY_HARVESTED', NULL, 3, '2026-11-24 01:54:43', '2026-11-24 01:54:43');

-- Dumping structure for table arafat_poultry_db.fish_harvests
CREATE TABLE IF NOT EXISTS `fish_harvests` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `harvest_no` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `batch_id` bigint unsigned NOT NULL,
  `product_id` bigint unsigned NOT NULL,
  `harvest_type` varchar(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'PARTIAL',
  `fish_count` int NOT NULL DEFAULT '0',
  `total_weight_kg` decimal(15,3) NOT NULL DEFAULT '0.000',
  `avg_weight_kg` decimal(8,3) NOT NULL DEFAULT '0.000',
  `cost_allocated` decimal(15,2) NOT NULL DEFAULT '0.00',
  `cost_per_kg` decimal(10,2) NOT NULL DEFAULT '0.00',
  `date` date NOT NULL DEFAULT (curdate()),
  `note` text CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  `user_id` bigint unsigned NOT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `fish_harvests_harvest_no_key` (`harvest_no`),
  KEY `fish_harvests_batch_id_idx` (`batch_id`),
  KEY `fish_harvests_product_id_idx` (`product_id`),
  KEY `fish_harvests_date_idx` (`date`),
  KEY `fish_harvests_user_id_idx` (`user_id`),
  CONSTRAINT `fish_harvests_batch_id_fkey` FOREIGN KEY (`batch_id`) REFERENCES `fish_batches` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `fish_harvests_product_id_fkey` FOREIGN KEY (`product_id`) REFERENCES `products` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `fish_harvests_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=3 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Dumping data for table arafat_poultry_db.fish_harvests: ~2 rows (approximately)
INSERT INTO `fish_harvests` (`id`, `harvest_no`, `batch_id`, `product_id`, `harvest_type`, `fish_count`, `total_weight_kg`, `avg_weight_kg`, `cost_allocated`, `cost_per_kg`, `date`, `note`, `user_id`, `created_at`) VALUES
	(1, 'HRV-20261124-3117', 3, 6, 'PARTIAL', 1000, 850.000, 0.850, 18041.24, 21.22, '2026-11-24', NULL, 3, '2026-11-24 01:45:41'),
	(2, 'HRV-20261124-1981', 4, 7, 'PARTIAL', 100, 850.000, 8.500, 5000.00, 5.88, '2026-11-24', NULL, 3, '2026-11-24 01:59:07');

-- Dumping structure for table arafat_poultry_db.fish_mortalities
CREATE TABLE IF NOT EXISTS `fish_mortalities` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `batch_id` bigint unsigned NOT NULL,
  `mortality_count` int NOT NULL DEFAULT '0',
  `date` date NOT NULL DEFAULT (curdate()),
  `reason` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `user_id` bigint unsigned NOT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `fish_mortalities_batch_id_idx` (`batch_id`),
  KEY `fish_mortalities_date_idx` (`date`),
  KEY `fish_mortalities_user_id_idx` (`user_id`),
  CONSTRAINT `fish_mortalities_batch_id_fkey` FOREIGN KEY (`batch_id`) REFERENCES `fish_batches` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fish_mortalities_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Dumping data for table arafat_poultry_db.fish_mortalities: ~0 rows (approximately)

-- Dumping structure for table arafat_poultry_db.fish_ponds
CREATE TABLE IF NOT EXISTS `fish_ponds` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `pond_code` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `pond_name` varchar(150) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `area_decimal` decimal(8,2) NOT NULL DEFAULT '0.00',
  `water_depth_feet` decimal(5,2) NOT NULL DEFAULT '5.00',
  `location` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `status` varchar(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'ACTIVE',
  `note` text CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  `user_id` bigint unsigned NOT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `fish_ponds_pond_code_key` (`pond_code`),
  KEY `fish_ponds_user_id_idx` (`user_id`),
  KEY `fish_ponds_status_idx` (`status`),
  CONSTRAINT `fish_ponds_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=5 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Dumping data for table arafat_poultry_db.fish_ponds: ~2 rows (approximately)
INSERT INTO `fish_ponds` (`id`, `pond_code`, `pond_name`, `area_decimal`, `water_depth_feet`, `location`, `status`, `note`, `user_id`, `created_at`, `updated_at`) VALUES
	(1, 'POND-001', 'পুকুর #১ (উত্তরপাড়া কার্প প্রজেক্ট)', 80.00, 6.50, 'উত্তর খামার চত্বর', 'ACTIVE', NULL, 1, '2026-11-21 04:45:37', '2026-11-21 04:45:37'),
	(2, 'POND-002', 'পুকুর #২ (দক্ষিণপাড়া তেলাপিয়া চাষ)', 65.00, 5.50, 'দক্ষিণ খামার চত্বর', 'ACTIVE', NULL, 1, '2026-11-21 04:45:37', '2026-11-21 04:45:37'),
	(3, 'POND-003', 'পুকুর #৩ (পশ্চিমপাড়া পাঙ্গাস পুকুর)', 100.00, 7.00, 'পশ্চিম মাঠ সীমানা', 'ACTIVE', NULL, 1, '2026-11-21 04:45:37', '2026-11-21 04:45:37'),
	(4, 'POND-4', 'choto oukur', 40.00, 6.00, 'sdfsdf', 'ACTIVE', NULL, 3, '2026-11-24 01:50:57', '2026-11-24 01:50:57');

-- Dumping structure for table arafat_poultry_db.fish_samplings
CREATE TABLE IF NOT EXISTS `fish_samplings` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `batch_id` bigint unsigned NOT NULL,
  `sample_date` date NOT NULL DEFAULT (curdate()),
  `sample_count` int NOT NULL DEFAULT '0',
  `sample_weight_kg` decimal(10,3) NOT NULL DEFAULT '0.000',
  `avg_weight_g` decimal(10,2) NOT NULL DEFAULT '0.00',
  `estimated_biomass_kg` decimal(15,3) NOT NULL DEFAULT '0.000',
  `note` text CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  `user_id` bigint unsigned NOT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `fish_samplings_batch_id_idx` (`batch_id`),
  KEY `fish_samplings_sample_date_idx` (`sample_date`),
  KEY `fish_samplings_user_id_idx` (`user_id`),
  CONSTRAINT `fish_samplings_batch_id_fkey` FOREIGN KEY (`batch_id`) REFERENCES `fish_batches` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fish_samplings_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Dumping data for table arafat_poultry_db.fish_samplings: ~0 rows (approximately)

-- Dumping structure for table arafat_poultry_db.fish_species
CREATE TABLE IF NOT EXISTS `fish_species` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `species_name` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `scientific_name` varchar(150) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `default_culture_days` int NOT NULL DEFAULT '180',
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `fish_species_species_name_key` (`species_name`)
) ENGINE=InnoDB AUTO_INCREMENT=4 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Dumping data for table arafat_poultry_db.fish_species: ~2 rows (approximately)
INSERT INTO `fish_species` (`id`, `species_name`, `scientific_name`, `default_culture_days`, `created_at`, `updated_at`) VALUES
	(1, 'রুই ও কাতলা (Indian Major Carp)', 'Labeo rohita / Gibelion catla', 180, '2026-11-21 04:45:37', '2026-11-21 04:45:37'),
	(2, 'মনোসেক্স তেলাপিয়া (GIFT Tilapia)', 'Oreochromis niloticus', 180, '2026-11-21 04:45:37', '2026-11-21 04:45:37'),
	(3, 'থাই পাঙ্গাস (Striped Catfish)', 'Pangasianodon hypophthalmus', 180, '2026-11-21 04:45:37', '2026-11-21 04:45:37');

-- Dumping structure for table arafat_poultry_db.internal_feed_issues
CREATE TABLE IF NOT EXISTS `internal_feed_issues` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `issue_no` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `product_id` bigint unsigned NOT NULL,
  `source_business_unit_id` bigint unsigned NOT NULL,
  `destination_type` varchar(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `destination_id` bigint unsigned DEFAULT NULL,
  `destination_name` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `bags` decimal(10,2) NOT NULL DEFAULT '0.00',
  `bag_weight_kg` decimal(8,2) NOT NULL DEFAULT '50.00',
  `total_kg` decimal(15,3) NOT NULL,
  `unit_cost_per_kg` decimal(15,2) NOT NULL,
  `total_cost` decimal(15,2) NOT NULL,
  `date` date NOT NULL DEFAULT (curdate()),
  `note` text CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  `user_id` bigint unsigned NOT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `internal_feed_issues_issue_no_key` (`issue_no`),
  KEY `internal_feed_issues_product_id_idx` (`product_id`),
  KEY `internal_feed_issues_source_business_unit_id_idx` (`source_business_unit_id`),
  KEY `internal_feed_issues_destination_type_destination_id_idx` (`destination_type`,`destination_id`),
  KEY `internal_feed_issues_user_id_idx` (`user_id`),
  CONSTRAINT `internal_feed_issues_product_id_fkey` FOREIGN KEY (`product_id`) REFERENCES `products` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `internal_feed_issues_source_business_unit_id_fkey` FOREIGN KEY (`source_business_unit_id`) REFERENCES `business_units` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `internal_feed_issues_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=5 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Dumping data for table arafat_poultry_db.internal_feed_issues: ~0 rows (approximately)
INSERT INTO `internal_feed_issues` (`id`, `issue_no`, `product_id`, `source_business_unit_id`, `destination_type`, `destination_id`, `destination_name`, `bags`, `bag_weight_kg`, `total_kg`, `unit_cost_per_kg`, `total_cost`, `date`, `note`, `user_id`, `created_at`) VALUES
	(1, 'ISS-20261125-4808', 16, 3, 'POULTRY_FARM', 3, 'শেড #৩ - প্যারেন্ট স্টক ও বাচ্চা', 0.20, 50.00, 10.000, 0.00, 0.00, '2026-11-25', 'সময়: সকাল (Morning) | ইনপুট: 10 কেজি', 3, '2026-11-25 01:32:32'),
	(2, 'ISS-20261129-3099', 19, 3, 'POULTRY_FARM', 4, 'লেয়ার শেড ১', 10.00, 50.00, 500.000, 0.00, 0.00, '2026-11-29', 'সময়: সকাল (Morning) | ইনপুট: 10 বস্তা', 3, '2026-11-28 23:52:38'),
	(3, 'ISS-20261129-1184', 19, 3, 'POULTRY_FARM', 4, 'লেয়ার শেড ১', 0.20, 50.00, 10.000, 0.00, 0.00, '2026-11-29', 'সময়: সকাল (Morning) | ইনপুট: 10 কেজি', 3, '2026-11-28 23:52:55'),
	(4, 'ISS-20261129-7728', 19, 3, 'POULTRY_FARM', 4, 'লেয়ার শেড ১', 10.00, 50.00, 500.000, 0.00, 0.00, '2026-11-29', 'সময়: সকাল (Morning) | ইনপুট: 10 বস্তা', 3, '2026-11-28 23:53:09');

-- Dumping structure for table arafat_poultry_db.jobs
CREATE TABLE IF NOT EXISTS `jobs` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `queue` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `payload` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `attempts` tinyint unsigned NOT NULL,
  `reserved_at` int unsigned DEFAULT NULL,
  `available_at` int unsigned NOT NULL,
  `created_at` int unsigned NOT NULL,
  PRIMARY KEY (`id`),
  KEY `jobs_queue_index` (`queue`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Dumping data for table arafat_poultry_db.jobs: ~0 rows (approximately)

-- Dumping structure for table arafat_poultry_db.job_batches
CREATE TABLE IF NOT EXISTS `job_batches` (
  `id` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `name` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `total_jobs` int NOT NULL,
  `pending_jobs` int NOT NULL,
  `failed_jobs` int NOT NULL,
  `failed_job_ids` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `options` mediumtext CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  `cancelled_at` int DEFAULT NULL,
  `created_at` int NOT NULL,
  `finished_at` int DEFAULT NULL,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Dumping data for table arafat_poultry_db.job_batches: ~0 rows (approximately)

-- Dumping structure for table arafat_poultry_db.locations
CREATE TABLE IF NOT EXISTS `locations` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `name` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `status` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `user_id` bigint unsigned NOT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `locations_user_id_foreign` (`user_id`),
  CONSTRAINT `locations_user_id_foreign` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Dumping data for table arafat_poultry_db.locations: ~0 rows (approximately)

-- Dumping structure for table arafat_poultry_db.migrations
CREATE TABLE IF NOT EXISTS `migrations` (
  `id` int unsigned NOT NULL AUTO_INCREMENT,
  `migration` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `batch` int NOT NULL,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Dumping data for table arafat_poultry_db.migrations: ~0 rows (approximately)

-- Dumping structure for table arafat_poultry_db.opening_balances
CREATE TABLE IF NOT EXISTS `opening_balances` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `amount` decimal(15,2) NOT NULL DEFAULT '0.00',
  `date` date NOT NULL,
  `note` text CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  `user_id` bigint unsigned NOT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `opening_balances_date_user_id_unique` (`date`,`user_id`),
  KEY `opening_balances_user_id_foreign` (`user_id`),
  CONSTRAINT `opening_balances_user_id_foreign` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Dumping data for table arafat_poultry_db.opening_balances: ~0 rows (approximately)

-- Dumping structure for table arafat_poultry_db.orders
CREATE TABLE IF NOT EXISTS `orders` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `order_no` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `sub_total` decimal(10,2) DEFAULT NULL,
  `return_adjustment_amount` decimal(10,2) NOT NULL DEFAULT '0.00',
  `paid_amount` decimal(10,2) DEFAULT NULL,
  `delivery_charge` decimal(10,2) DEFAULT '0.00',
  `discount_amount` decimal(10,2) DEFAULT NULL,
  `due_amount` decimal(10,2) DEFAULT NULL,
  `previous_due_amount` decimal(10,2) DEFAULT NULL,
  `order_note` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  `customer_id` bigint unsigned DEFAULT NULL,
  `invoice_date` date DEFAULT NULL,
  `user_id` bigint unsigned NOT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `challan_status` varchar(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'NOT_REQUIRED',
  PRIMARY KEY (`id`),
  KEY `orders_customer_id_foreign` (`customer_id`),
  KEY `orders_user_id_foreign` (`user_id`),
  CONSTRAINT `orders_customer_id_foreign` FOREIGN KEY (`customer_id`) REFERENCES `customers` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `orders_user_id_foreign` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=10 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Dumping data for table arafat_poultry_db.orders: ~5 rows (approximately)
INSERT INTO `orders` (`id`, `order_no`, `sub_total`, `return_adjustment_amount`, `paid_amount`, `delivery_charge`, `discount_amount`, `due_amount`, `previous_due_amount`, `order_note`, `customer_id`, `invoice_date`, `user_id`, `created_at`, `updated_at`, `challan_status`) VALUES
	(1, 'INV-0001', 14400.00, 0.00, 10000.00, 0.00, 400.00, 4000.00, NULL, NULL, 1, '2026-11-21', 1, '2026-11-21 04:44:19', '2026-11-21 04:44:19', 'NOT_REQUIRED'),
	(2, 'INV-0002', 17250.00, 0.00, 17000.00, 0.00, 250.00, 0.00, NULL, NULL, 2, '2026-11-21', 1, '2026-11-21 04:44:19', '2026-11-21 04:44:19', 'NOT_REQUIRED'),
	(3, 'INV-0003', 28000.00, 0.00, 20000.00, 0.00, 500.00, 7500.00, NULL, NULL, 3, '2026-11-21', 1, '2026-11-21 04:44:19', '2026-11-21 04:44:19', 'NOT_REQUIRED'),
	(4, 'ORD-20261124-1197', 67.50, 0.00, 0.00, 0.00, 0.00, 67.50, 7800.00, NULL, 3, '2026-11-24', 3, '2026-11-24 04:48:16', '2026-11-24 04:48:16', 'NOT_REQUIRED'),
	(5, 'ORD-20261124-4109', 13.50, 0.00, 0.00, 0.00, 0.00, 13.50, 7800.00, NULL, 3, '2026-11-24', 3, '2026-11-24 04:58:22', '2026-11-24 04:58:22', 'NOT_REQUIRED'),
	(6, 'ORD-20261129-4514', 1100.00, 0.00, 50.00, 0.00, 50.00, 1000.00, 7881.00, 'dfdfgdfg', 3, '2026-11-29', 3, '2026-11-29 00:20:53', '2026-11-29 00:20:53', 'NOT_REQUIRED'),
	(7, 'ORD-20261129-5252', 54.00, 0.00, 4.00, 0.00, 0.00, 50.00, 7881.00, NULL, 3, '2026-11-29', 3, '2026-11-29 00:25:07', '2026-11-29 00:25:07', 'NOT_REQUIRED'),
	(8, 'ORD-20261129-5980', 1000.00, 0.00, 100.00, 0.00, 0.00, 900.00, 7881.00, NULL, 3, '2026-11-29', 3, '2026-11-29 00:26:51', '2026-11-29 00:26:51', 'NOT_REQUIRED'),
	(9, 'ORD-20261129-8078', 2600.00, 0.00, 0.00, 0.00, 0.00, 2600.00, 9831.00, NULL, 3, '2026-11-29', 3, '2026-11-29 00:32:44', '2026-11-29 00:32:44', 'NOT_REQUIRED');

-- Dumping structure for table arafat_poultry_db.order_details
CREATE TABLE IF NOT EXISTS `order_details` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `order_id` bigint unsigned NOT NULL,
  `product_id` bigint unsigned NOT NULL,
  `quantity` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `price` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `selling_price` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `user_id` bigint unsigned DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `stock_lifecycle_state` varchar(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'DEDUCTED_AT_INVOICE',
  PRIMARY KEY (`id`),
  KEY `order_details_order_id_foreign` (`order_id`),
  KEY `order_details_product_id_foreign` (`product_id`),
  KEY `order_details_user_id_foreign` (`user_id`),
  CONSTRAINT `order_details_order_id_foreign` FOREIGN KEY (`order_id`) REFERENCES `orders` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `order_details_product_id_foreign` FOREIGN KEY (`product_id`) REFERENCES `products` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `order_details_user_id_foreign` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=10 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Dumping data for table arafat_poultry_db.order_details: ~5 rows (approximately)
INSERT INTO `order_details` (`id`, `order_id`, `product_id`, `quantity`, `price`, `selling_price`, `user_id`, `created_at`, `updated_at`, `stock_lifecycle_state`) VALUES
	(1, 1, 4, '1200', '12.00', '12.00', 1, '2026-11-21 04:44:19', '2026-11-21 04:44:19', 'DEDUCTED_AT_INVOICE'),
	(2, 2, 2, '5', '3450', '3450', 1, '2026-11-21 04:44:19', '2026-11-21 04:44:19', 'DEDUCTED_AT_INVOICE'),
	(3, 3, 6, '100', '280', '280', 1, '2026-11-21 04:44:19', '2026-11-21 04:44:19', 'DEDUCTED_AT_INVOICE'),
	(4, 4, 14, '5', '0', '13.5', 3, '2026-11-24 04:48:16', '2026-11-24 04:48:16', 'DEDUCTED_AT_INVOICE'),
	(5, 5, 14, '1', '0', '13.5', 3, '2026-11-24 04:58:22', '2026-11-24 04:58:22', 'DEDUCTED_AT_INVOICE'),
	(6, 6, 20, '5', '0', '220', 3, '2026-11-29 00:20:53', '2026-11-29 00:20:53', 'DEDUCTED_AT_INVOICE'),
	(7, 7, 4, '1', '0', '54', 3, '2026-11-29 00:25:07', '2026-11-29 00:25:07', 'DEDUCTED_AT_INVOICE'),
	(8, 8, 21, '10', '0', '100', 3, '2026-11-29 00:26:51', '2026-11-29 00:26:51', 'DEDUCTED_AT_INVOICE'),
	(9, 9, 21, '10', '0', '260', 3, '2026-11-29 00:32:44', '2026-11-29 00:32:44', 'DEDUCTED_AT_INVOICE');

-- Dumping structure for table arafat_poultry_db.order_payment_details
CREATE TABLE IF NOT EXISTS `order_payment_details` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `order_id` bigint unsigned NOT NULL,
  `paid_amount` decimal(10,2) DEFAULT NULL,
  `discount_amount` decimal(10,2) DEFAULT NULL,
  `transaction_id` varchar(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `payment_method` varchar(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `due_collection_date` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `payment_status` varchar(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `user_id` bigint unsigned NOT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `order_payment_details_order_id_foreign` (`order_id`),
  KEY `order_payment_details_user_id_foreign` (`user_id`),
  CONSTRAINT `order_payment_details_order_id_foreign` FOREIGN KEY (`order_id`) REFERENCES `orders` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `order_payment_details_user_id_foreign` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=10 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Dumping data for table arafat_poultry_db.order_payment_details: ~5 rows (approximately)
INSERT INTO `order_payment_details` (`id`, `order_id`, `paid_amount`, `discount_amount`, `transaction_id`, `payment_method`, `due_collection_date`, `payment_status`, `user_id`, `created_at`, `updated_at`) VALUES
	(1, 1, 10000.00, NULL, NULL, 'Cash', NULL, 'partial', 1, '2026-11-21 04:44:19', '2026-11-21 04:44:19'),
	(2, 2, 17000.00, NULL, NULL, 'Bank', NULL, 'paid', 1, '2026-11-21 04:44:19', '2026-11-21 04:44:19'),
	(3, 3, 20000.00, NULL, NULL, 'Cash', NULL, 'partial', 1, '2026-11-21 04:44:19', '2026-11-21 04:44:19'),
	(4, 4, 0.00, NULL, NULL, 'CASH', '2026-11-24', 'Due', 3, '2026-11-24 04:48:16', '2026-11-24 04:48:16'),
	(5, 5, 0.00, NULL, NULL, 'CASH', '2026-11-24', 'Due', 3, '2026-11-24 04:58:22', '2026-11-24 04:58:22'),
	(6, 6, 50.00, NULL, NULL, 'CASH', '2026-11-29', 'Due', 3, '2026-11-29 00:20:53', '2026-11-29 00:20:53'),
	(7, 7, 4.00, NULL, NULL, 'CASH', '2026-11-29', 'Due', 3, '2026-11-29 00:25:07', '2026-11-29 00:25:07'),
	(8, 8, 100.00, NULL, NULL, 'CASH', '2026-11-29', 'Due', 3, '2026-11-29 00:26:51', '2026-11-29 00:26:51'),
	(9, 9, 0.00, NULL, NULL, 'CASH', '2026-11-29', 'Due', 3, '2026-11-29 00:32:44', '2026-11-29 00:32:44');

-- Dumping structure for table arafat_poultry_db.party_ledger_entries
CREATE TABLE IF NOT EXISTS `party_ledger_entries` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `party_type` varchar(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `customer_id` bigint unsigned DEFAULT NULL,
  `supplier_id` bigint unsigned DEFAULT NULL,
  `business_unit_id` bigint unsigned DEFAULT NULL,
  `transaction_type` varchar(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `reference_type` varchar(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `reference_id` bigint unsigned DEFAULT NULL,
  `reference_no` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `debit` decimal(15,2) NOT NULL DEFAULT '0.00',
  `credit` decimal(15,2) NOT NULL DEFAULT '0.00',
  `balance` decimal(15,2) NOT NULL DEFAULT '0.00',
  `date` date NOT NULL DEFAULT (curdate()),
  `note` text CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  `user_id` bigint unsigned NOT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `party_ledger_entries_party_type_customer_id_idx` (`party_type`,`customer_id`),
  KEY `party_ledger_entries_party_type_supplier_id_idx` (`party_type`,`supplier_id`),
  KEY `party_ledger_entries_business_unit_id_idx` (`business_unit_id`),
  KEY `party_ledger_entries_user_id_idx` (`user_id`),
  KEY `party_ledger_entries_customer_id_fkey` (`customer_id`),
  KEY `party_ledger_entries_supplier_id_fkey` (`supplier_id`),
  CONSTRAINT `party_ledger_entries_business_unit_id_fkey` FOREIGN KEY (`business_unit_id`) REFERENCES `business_units` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `party_ledger_entries_customer_id_fkey` FOREIGN KEY (`customer_id`) REFERENCES `customers` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `party_ledger_entries_supplier_id_fkey` FOREIGN KEY (`supplier_id`) REFERENCES `suppliers` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `party_ledger_entries_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=14 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Dumping data for table arafat_poultry_db.party_ledger_entries: ~6 rows (approximately)
INSERT INTO `party_ledger_entries` (`id`, `party_type`, `customer_id`, `supplier_id`, `business_unit_id`, `transaction_type`, `reference_type`, `reference_id`, `reference_no`, `debit`, `credit`, `balance`, `date`, `note`, `user_id`, `created_at`) VALUES
	(1, 'SUPPLIER', NULL, 3, NULL, 'INVOICE', 'PURCHASE', 4, 'PUR-20261123-9565', 30.00, 60.00, 15030.00, '2026-11-23', 'Purchase Bill #PUR-20261123-9565', 3, '2026-11-22 23:53:55'),
	(2, 'SUPPLIER', NULL, 1, NULL, 'INVOICE', 'PURCHASE', 5, 'PUR-20261123-8517', 0.00, 19.00, 419.00, '2026-11-23', 'Purchase Bill #PUR-20261123-8517', 3, '2026-11-23 00:12:42'),
	(3, 'SUPPLIER', NULL, 2, NULL, 'INVOICE', 'PURCHASE', 6, 'PUR-20261124-3403', 0.00, 2500.00, 3000.00, '2026-11-24', 'Purchase Bill #PUR-20261124-3403', 3, '2026-11-24 00:42:07'),
	(4, 'SUPPLIER', NULL, 3, NULL, 'INVOICE', 'PURCHASE', 7, 'PUR-20261124-1932', 0.00, 10.00, 15040.00, '2026-11-24', 'Purchase Bill #PUR-20261124-1932', 3, '2026-11-24 01:33:28'),
	(5, 'CUSTOMER', 3, NULL, NULL, 'INVOICE', 'ORDER', 4, 'ORD-20261124-1197', 67.50, 0.00, 7867.50, '2026-11-24', 'Order #ORD-20261124-1197', 3, '2026-11-24 04:48:16'),
	(6, 'CUSTOMER', 3, NULL, NULL, 'INVOICE', 'ORDER', 5, 'ORD-20261124-4109', 13.50, 0.00, 7881.00, '2026-11-24', 'Order #ORD-20261124-4109', 3, '2026-11-24 04:58:22'),
	(7, 'SUPPLIER', NULL, 2, NULL, 'INVOICE', 'PURCHASE', 8, 'PUR-20261125-6830', 0.00, 32.00, 3032.00, '2026-11-25', 'Purchase Bill #PUR-20261125-6830', 3, '2026-11-24 23:29:14'),
	(8, 'CUSTOMER', 3, NULL, NULL, 'INVOICE', 'ORDER', 6, 'ORD-20261129-4514', 1050.00, 50.00, 8881.00, '2026-11-29', 'Order #ORD-20261129-4514', 3, '2026-11-29 00:20:53'),
	(9, 'CUSTOMER', 3, NULL, NULL, 'INVOICE', 'ORDER', 7, 'ORD-20261129-5252', 54.00, 4.00, 8931.00, '2026-11-29', 'Order #ORD-20261129-5252', 3, '2026-11-29 00:25:07'),
	(10, 'CUSTOMER', 3, NULL, NULL, 'INVOICE', 'ORDER', 8, 'ORD-20261129-5980', 1000.00, 100.00, 9831.00, '2026-11-29', 'Order #ORD-20261129-5980', 3, '2026-11-29 00:26:51'),
	(11, 'CUSTOMER', 3, NULL, NULL, 'INVOICE', 'ORDER', 9, 'ORD-20261129-8078', 2600.00, 0.00, 12431.00, '2026-11-29', 'Order #ORD-20261129-8078', 3, '2026-11-29 00:32:44'),
	(12, 'SUPPLIER', NULL, 4, NULL, 'ADJUSTMENT', 'EXCHANGE', NULL, 'EXC-20261129-2322', 730.00, 10000.00, 9770.00, '2026-11-29', '[পণ্য বিনিময় ও সমন্বয়] ফিড: 10 বস্তা @ ৳1000 = ৳১০,০০০ | বিনিময় সমন্বয়: ডিম 20 পিস (5 halis) @ ৳11.5/পিস = ৳২৩০ + নগদ/পেমেন্ট (Cash): ৳৫০০ (মোট: ৳৭৩০)', 3, '2026-11-29 00:58:46'),
	(13, 'CUSTOMER', 1, NULL, NULL, 'ADJUSTMENT', 'EXCHANGE', NULL, 'EXC-20261129-8868', 10000.00, 730.00, 13770.00, '2026-11-29', '[পণ্য বিনিময় ও সমন্বয়] ফিড: 10 বস্তা @ ৳1000 = ৳১০,০০০ | বিনিময় সমন্বয়: ডিম 20 পিস (5 halis) @ ৳11.5/পিস = ৳২৩০ + নগদ/পেমেন্ট (Cash): ৳৫০০ (মোট: ৳৭৩০)', 3, '2026-11-29 00:59:54');

-- Dumping structure for table arafat_poultry_db.password_reset_tokens
CREATE TABLE IF NOT EXISTS `password_reset_tokens` (
  `email` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `token` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`email`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Dumping data for table arafat_poultry_db.password_reset_tokens: ~0 rows (approximately)

-- Dumping structure for table arafat_poultry_db.personal_access_tokens
CREATE TABLE IF NOT EXISTS `personal_access_tokens` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `tokenable_type` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `tokenable_id` bigint unsigned NOT NULL,
  `name` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `token` varchar(64) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `abilities` text CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  `last_used_at` timestamp NULL DEFAULT NULL,
  `expires_at` timestamp NULL DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `personal_access_tokens_token_unique` (`token`),
  KEY `personal_access_tokens_tokenable_type_tokenable_id_index` (`tokenable_type`,`tokenable_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Dumping data for table arafat_poultry_db.personal_access_tokens: ~0 rows (approximately)

-- Dumping structure for table arafat_poultry_db.poultry_flocks
CREATE TABLE IF NOT EXISTS `poultry_flocks` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `flock_code` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `shed_name` varchar(150) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `breed` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `initial_chicks_count` int NOT NULL DEFAULT '0',
  `current_birds_count` int NOT NULL DEFAULT '0',
  `housing_date` date NOT NULL DEFAULT (curdate()),
  `status` varchar(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'ACTIVE',
  `feed_consumed_kg` decimal(15,3) NOT NULL DEFAULT '0.000',
  `total_expenses` decimal(15,2) NOT NULL DEFAULT '0.00',
  `note` text CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  `user_id` bigint unsigned NOT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `poultry_flocks_flock_code_key` (`flock_code`),
  KEY `poultry_flocks_user_id_idx` (`user_id`),
  KEY `poultry_flocks_status_idx` (`status`),
  CONSTRAINT `poultry_flocks_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=5 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Dumping data for table arafat_poultry_db.poultry_flocks: ~4 rows (approximately)
INSERT INTO `poultry_flocks` (`id`, `flock_code`, `shed_name`, `breed`, `initial_chicks_count`, `current_birds_count`, `housing_date`, `status`, `feed_consumed_kg`, `total_expenses`, `note`, `user_id`, `created_at`, `updated_at`) VALUES
	(1, 'FLK-20261118-3596', 'shade 1', 'murgii', 5000, 5000, '2026-11-18', 'ACTIVE', 0.000, 0.00, 'fdgdfg | ওজন: 45g | খাবার: 120g/দিন', 3, '2026-11-18 05:40:32', '2026-11-18 05:40:32'),
	(2, 'FLK-2026-002', 'শেড #২ - ব্রয়লার কমার্শিয়াল ব্যাচ-৪', 'কব্ব ৫০০ (Cobb 500)', 1200, 1100, '2026-10-01', 'ACTIVE', 0.000, 0.00, 'ওজন: 45g | খাবার: 120g/দিন | মাধ্যম: Cash', 1, '2026-11-21 04:45:37', '2026-11-21 04:45:37'),
	(3, 'FLK-2026-003', 'শেড #৩ - প্যারেন্ট স্টক ও বাচ্চা', 'ফাউমি দেশি ব্রিড', 800, 795, '2026-06-15', 'ACTIVE', 10.000, 0.00, NULL, 1, '2026-11-21 04:45:37', '2026-11-21 04:45:37'),
	(4, 'FLK-20261125-4502', 'লেয়ার শেড ১', 'লেয়ার (ব্রাউন)', 1000, 990, '2026-11-25', 'ACTIVE', 1010.000, 0.00, 'ওজন: 50g | খাবার: 120g/দিন', 3, '2026-11-25 01:46:32', '2026-11-25 01:46:32');

-- Dumping structure for table arafat_poultry_db.products
CREATE TABLE IF NOT EXISTS `products` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `img_url` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `product_name` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `quantity` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `cost_price` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `sell_price` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `status` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `product_code` json NOT NULL,
  `brand_id` bigint unsigned NOT NULL,
  `category_id` bigint unsigned NOT NULL,
  `door_side` varchar(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `sub_category_id` bigint unsigned DEFAULT NULL,
  `unit_id` bigint unsigned DEFAULT NULL,
  `user_id` bigint unsigned NOT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `tile_size` varchar(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `sqft_per_box` varchar(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `pcs_per_box` varchar(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `grade` varchar(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `surface_finish` varchar(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `products_brand_id_foreign` (`brand_id`),
  KEY `products_category_id_foreign` (`category_id`),
  KEY `products_sub_category_id_foreign` (`sub_category_id`),
  KEY `products_unit_id_foreign` (`unit_id`),
  KEY `products_user_id_foreign` (`user_id`),
  CONSTRAINT `products_brand_id_foreign` FOREIGN KEY (`brand_id`) REFERENCES `brands` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `products_category_id_foreign` FOREIGN KEY (`category_id`) REFERENCES `categories` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `products_sub_category_id_foreign` FOREIGN KEY (`sub_category_id`) REFERENCES `sub_categories` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `products_unit_id_foreign` FOREIGN KEY (`unit_id`) REFERENCES `units` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `products_user_id_foreign` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=22 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Dumping data for table arafat_poultry_db.products: ~17 rows (approximately)
INSERT INTO `products` (`id`, `img_url`, `product_name`, `quantity`, `cost_price`, `sell_price`, `status`, `product_code`, `brand_id`, `category_id`, `door_side`, `sub_category_id`, `unit_id`, `user_id`, `created_at`, `updated_at`, `tile_size`, `sqft_per_box`, `pcs_per_box`, `grade`, `surface_finish`) VALUES
	(2, NULL, 'বয়লার স্টার্টার ফিড (৫০ কেজি বস্তা)', '150', '3200', '3450', 'active', '["FEED-001"]', 1, 1, NULL, NULL, 1, 1, '2026-11-21 04:37:20', '2026-11-21 04:37:20', NULL, NULL, NULL, NULL, NULL),
	(3, NULL, 'লেয়ার লেয়ার-১ ফিড (৫০ কেজি বস্তা)', '200', '2950', '3200', 'active', '["FEED-002"]', 2, 1, NULL, NULL, 1, 1, '2026-11-21 04:37:20', '2026-11-21 04:37:20', NULL, NULL, NULL, NULL, NULL),
	(4, NULL, 'ফার্মের লাল ডিম (গ্রেড-এ)', '13496', '10.50', '12.00', 'active', '["EGG-001"]', 1, 2, NULL, NULL, 3, 1, '2026-11-21 04:37:20', '2026-11-21 04:37:20', NULL, NULL, NULL, NULL, NULL),
	(5, NULL, 'দেশি হাঁসের ডিম', '3210', '13.00', '15.00', 'active', '["EGG-002"]', 3, 2, NULL, NULL, 3, 1, '2026-11-21 04:37:20', '2026-11-21 04:37:20', NULL, NULL, NULL, NULL, NULL),
	(6, NULL, 'জীবন্ত রুই মাছ (১.৫ - ২ কেজি সাইজ)', '1200', '21.22', '280', 'active', '["FISH-001"]', 1, 3, NULL, NULL, 2, 1, '2026-11-21 04:37:20', '2026-11-21 04:37:20', NULL, NULL, NULL, NULL, NULL),
	(7, NULL, 'তাজা মনোসেক্স তেলাপিয়া মাছ', '1350', '5.88', '180', 'active', '["FISH-002"]', 2, 3, NULL, NULL, 2, 1, '2026-11-21 04:37:20', '2026-11-21 04:37:20', NULL, NULL, NULL, NULL, NULL),
	(8, NULL, 'সোনালী একদিনের ক্লাসিক বাচ্চা', '1001', '32', '38', 'active', '["CHK-001"]', 3, 4, NULL, NULL, 3, 1, '2026-11-21 04:37:20', '2026-11-21 04:37:20', NULL, NULL, NULL, NULL, NULL),
	(9, NULL, 'xsxdf', '100', '400', '500', 'active', '["PRD-0009"]', 1, 2, NULL, NULL, 3, 3, '2026-11-21 05:48:09', '2026-11-21 05:48:09', NULL, NULL, NULL, NULL, NULL),
	(10, NULL, 'ফার্মের সাদা ডিম (গ্রেড-বি)', '2517', '9.5', '11.00', 'active', '["EGG-003"]', 1, 2, NULL, NULL, 3, 1, '2026-11-22 23:30:40', '2026-11-22 23:30:40', NULL, NULL, NULL, NULL, NULL),
	(11, NULL, 'boro dim', '20', '5', '8', 'active', '["PRD-0011"]', 3, 2, NULL, NULL, 3, 3, '2026-11-22 23:52:41', '2026-11-22 23:52:41', NULL, NULL, NULL, NULL, NULL),
	(12, NULL, 'dim', '510', '5', '8', 'active', '["PRD-0012"]', 3, 2, NULL, NULL, 3, 3, '2026-11-24 00:41:18', '2026-11-24 00:41:18', NULL, NULL, NULL, NULL, NULL),
	(13, NULL, 'boro lal dim', '101', '10', '12', 'active', '["PRD-0013"]', 1, 2, NULL, NULL, 3, 3, '2026-11-24 01:33:07', '2026-11-24 01:33:07', NULL, NULL, NULL, NULL, NULL),
	(14, NULL, 'ফার্মের তাজা লাল ডিম (বড়) - শেড #২ - ব্রয়লার কমার্শিয়াল ব্যাচ-৪ (FLK-2026-002)', '24', '0', '13.5', 'active', '["PRD-EGG-8274"]', 1, 2, NULL, NULL, 3, 3, '2026-11-24 04:46:25', '2026-11-24 04:46:25', NULL, NULL, NULL, NULL, NULL),
	(15, '/images/products/chicken-medium.svg', 'murgi', '100', '0', '700', 'active', '["PRD-0015"]', 1, 4, NULL, NULL, 3, 3, '2026-11-24 05:40:54', '2026-11-24 05:40:54', NULL, NULL, NULL, NULL, NULL),
	(16, '/images/products/egg-large.svg', 'sada dim', '499.8', '0', '10', 'active', '["PRD-0016"]', 1, 2, NULL, NULL, 3, 3, '2026-11-24 06:13:19', '2026-11-24 06:13:19', NULL, NULL, NULL, NULL, NULL),
	(17, NULL, 'জীবন্ত ব্রয়লার মুরগি (শেড #৩ - প্যারেন্ট স্টক ও বাচ্চা)', '50', '0', '220', 'active', '["PRD-CHK-8531"]', 1, 4, NULL, NULL, 3, 3, '2026-11-25 01:33:44', '2026-11-25 01:33:44', NULL, NULL, NULL, NULL, NULL),
	(18, NULL, 'জীবন্ত ব্রয়লার মুরগি (শেড #২ - ব্রয়লার কমার্শিয়াল ব্যাচ-৪)', '75', '0', '220', 'active', '["PRD-CHK-2125"]', 1, 4, NULL, NULL, 3, 3, '2026-11-25 01:34:46', '2026-11-25 01:34:46', NULL, NULL, NULL, NULL, NULL),
	(19, NULL, 'sada murgi', '19.8', '0', '220', 'active', '["PRD-CHK-5138"]', 1, 4, NULL, NULL, 3, 3, '2026-11-25 01:35:41', '2026-11-25 01:35:41', NULL, NULL, NULL, NULL, NULL),
	(20, '/images/products/chicken-large.svg', 'বড় মুরগি - ফাউমি দেশি ব্রিড (শেড #৩ - প্যারেন্ট স্টক ও বাচ্চা)', '795', '0', '220', 'active', '["PRD-CHK-3-859"]', 1, 2, '1.62 কেজি', NULL, 3, 3, '2026-11-29 00:20:53', '2026-11-29 00:20:53', NULL, NULL, NULL, 'LARGE', 'FLOCK:3'),
	(21, '/images/products/fish-rui.svg', 'বড় মাছ - থাই পাঙ্গাস (Striped Catfish) (পুকুর #৩ (পশ্চিমপাড়া পাঙ্গাস পুকুর))', '12328.792', '0', '100', 'active', '["PRD-FSH-3-634"]', 1, 3, '1.37 কেজি', NULL, 2, 3, '2026-11-29 00:26:51', '2026-11-29 00:26:51', NULL, NULL, NULL, NULL, 'FISH_BATCH:3');

-- Dumping structure for table arafat_poultry_db.product_returns
CREATE TABLE IF NOT EXISTS `product_returns` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `amount` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `discount_amount` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `due_amount` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `quantity` int NOT NULL DEFAULT '1',
  `date` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `order_id` bigint unsigned NOT NULL,
  `product_id` bigint unsigned DEFAULT NULL,
  `customer_id` bigint unsigned NOT NULL,
  `user_id` bigint unsigned NOT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `product_returns_customer_id_foreign` (`customer_id`),
  KEY `product_returns_order_id_foreign` (`order_id`),
  KEY `product_returns_user_id_foreign` (`user_id`),
  CONSTRAINT `product_returns_customer_id_foreign` FOREIGN KEY (`customer_id`) REFERENCES `customers` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `product_returns_order_id_foreign` FOREIGN KEY (`order_id`) REFERENCES `orders` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `product_returns_user_id_foreign` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Dumping data for table arafat_poultry_db.product_returns: ~0 rows (approximately)

-- Dumping structure for table arafat_poultry_db.purchases
CREATE TABLE IF NOT EXISTS `purchases` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `purchase_id` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `referance_no` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `paid_amount` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `due_amount` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `purchase_payable_amount` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `date` date DEFAULT NULL,
  `grand_subtotal` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `delivery_charge` decimal(10,2) DEFAULT '0.00',
  `return_adjustment_amount` decimal(10,2) NOT NULL DEFAULT '0.00',
  `attach_document` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `supplier_id` bigint unsigned NOT NULL,
  `user_id` bigint unsigned NOT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `purchases_supplier_id_foreign` (`supplier_id`),
  KEY `purchases_user_id_foreign` (`user_id`),
  CONSTRAINT `purchases_supplier_id_foreign` FOREIGN KEY (`supplier_id`) REFERENCES `suppliers` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `purchases_user_id_foreign` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=9 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Dumping data for table arafat_poultry_db.purchases: ~7 rows (approximately)
INSERT INTO `purchases` (`id`, `purchase_id`, `referance_no`, `paid_amount`, `due_amount`, `purchase_payable_amount`, `date`, `grand_subtotal`, `delivery_charge`, `return_adjustment_amount`, `attach_document`, `supplier_id`, `user_id`, `created_at`, `updated_at`) VALUES
	(1, 'PUR-0001', 'MEMO-KF-1092', '50000', '15500', '65500', '2026-11-21', '64000', 1500.00, 0.00, NULL, 1, 1, '2026-11-21 04:44:19', '2026-11-21 04:44:19'),
	(2, 'PUR-0002', 'MEMO-AF-8841', '30300', '0', '30300', '2026-11-21', '29500', 800.00, 0.00, NULL, 2, 1, '2026-11-21 04:44:19', '2026-11-21 04:44:19'),
	(3, 'PUR-0003', 'MEMO-PG-4019', '25000', '8000', '33000', '2026-11-21', '32000', 1000.00, 0.00, NULL, 3, 1, '2026-11-21 04:44:19', '2026-11-21 04:44:19'),
	(4, 'PUR-20261123-9565', '43435', '30', '30', '15030', '2026-11-23', '50', 10.00, 0.00, NULL, 3, 3, '2026-11-22 23:53:55', '2026-11-22 23:53:55'),
	(5, 'PUR-20261123-8517', '4545', '0', '19', '419', '2026-11-23', '19', 0.00, 0.00, NULL, 1, 3, '2026-11-23 00:12:42', '2026-11-23 00:12:42'),
	(6, 'PUR-20261124-3403', NULL, '0', '2500', '3000', '2026-11-24', '2500', 0.00, 0.00, NULL, 2, 3, '2026-11-24 00:42:07', '2026-11-24 00:42:07'),
	(7, 'PUR-20261124-1932', NULL, '0', '10', '15040', '2026-11-24', '10', 0.00, 0.00, NULL, 3, 3, '2026-11-24 01:33:28', '2026-11-24 01:33:28'),
	(8, 'PUR-20261125-6830', '343', '0', '32', '3032', '2026-11-25', '32', 0.00, 0.00, NULL, 2, 3, '2026-11-24 23:29:14', '2026-11-24 23:29:14');

-- Dumping structure for table arafat_poultry_db.purchase_order_details
CREATE TABLE IF NOT EXISTS `purchase_order_details` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `product_id` bigint unsigned NOT NULL,
  `purchase_id` bigint unsigned NOT NULL,
  `quantity` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `cost_price` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `subtotal` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `user_id` bigint unsigned NOT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `purchase_order_details_product_id_foreign` (`product_id`),
  KEY `purchase_order_details_purchase_id_foreign` (`purchase_id`),
  KEY `purchase_order_details_user_id_foreign` (`user_id`),
  CONSTRAINT `purchase_order_details_product_id_foreign` FOREIGN KEY (`product_id`) REFERENCES `products` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `purchase_order_details_purchase_id_foreign` FOREIGN KEY (`purchase_id`) REFERENCES `purchases` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `purchase_order_details_user_id_foreign` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=9 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Dumping data for table arafat_poultry_db.purchase_order_details: ~7 rows (approximately)
INSERT INTO `purchase_order_details` (`id`, `product_id`, `purchase_id`, `quantity`, `cost_price`, `subtotal`, `user_id`, `created_at`, `updated_at`) VALUES
	(1, 2, 1, '20', '3200', '64000', 1, '2026-11-21 04:44:19', '2026-11-21 04:44:19'),
	(2, 3, 2, '10', '2950', '29500', 1, '2026-11-21 04:44:19', '2026-11-21 04:44:19'),
	(3, 2, 3, '1000', '32', '32000', 1, '2026-11-21 04:44:19', '2026-11-21 04:44:19'),
	(4, 11, 4, '10', '5', '50', 3, '2026-11-22 23:53:55', '2026-11-22 23:53:55'),
	(5, 10, 5, '2', '9.5', '19', 3, '2026-11-23 00:12:42', '2026-11-23 00:12:42'),
	(6, 12, 6, '500', '5', '2500', 3, '2026-11-24 00:42:07', '2026-11-24 00:42:07'),
	(7, 13, 7, '1', '10', '10', 3, '2026-11-24 01:33:28', '2026-11-24 01:33:28'),
	(8, 8, 8, '1', '32', '32', 3, '2026-11-24 23:29:14', '2026-11-24 23:29:14');

-- Dumping structure for table arafat_poultry_db.purchase_payment_details
CREATE TABLE IF NOT EXISTS `purchase_payment_details` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `purchases_id` bigint unsigned NOT NULL,
  `paid_amount` decimal(10,2) DEFAULT NULL,
  `discount_amount` decimal(10,2) DEFAULT NULL,
  `payment_method` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `payment_status` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `transaction_id` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `purchase_due_collection_date` date DEFAULT NULL,
  `purchase_order_details_id` bigint unsigned DEFAULT NULL,
  `user_id` bigint unsigned NOT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `purchase_payment_details_purchase_order_details_id_foreign` (`purchase_order_details_id`),
  KEY `purchase_payment_details_purchases_id_foreign` (`purchases_id`),
  KEY `purchase_payment_details_user_id_foreign` (`user_id`),
  CONSTRAINT `purchase_payment_details_purchase_order_details_id_foreign` FOREIGN KEY (`purchase_order_details_id`) REFERENCES `purchase_order_details` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `purchase_payment_details_purchases_id_foreign` FOREIGN KEY (`purchases_id`) REFERENCES `purchases` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `purchase_payment_details_user_id_foreign` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=9 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Dumping data for table arafat_poultry_db.purchase_payment_details: ~7 rows (approximately)
INSERT INTO `purchase_payment_details` (`id`, `purchases_id`, `paid_amount`, `discount_amount`, `payment_method`, `payment_status`, `transaction_id`, `purchase_due_collection_date`, `purchase_order_details_id`, `user_id`, `created_at`, `updated_at`) VALUES
	(1, 1, 50000.00, NULL, 'Bank', 'partial', NULL, NULL, NULL, 1, '2026-11-21 04:44:19', '2026-11-21 04:44:19'),
	(2, 2, 30300.00, NULL, 'Cash', 'paid', NULL, NULL, NULL, 1, '2026-11-21 04:44:19', '2026-11-21 04:44:19'),
	(3, 3, 25000.00, NULL, 'bKash', 'partial', NULL, NULL, NULL, 1, '2026-11-21 04:44:19', '2026-11-21 04:44:19'),
	(4, 4, 30.00, NULL, 'Cash', 'Partial', NULL, '2026-11-23', NULL, 3, '2026-11-22 23:53:55', '2026-11-22 23:53:55'),
	(5, 5, 0.00, NULL, 'Cash', 'Due', NULL, '2026-11-23', NULL, 3, '2026-11-23 00:12:42', '2026-11-23 00:12:42'),
	(6, 6, 0.00, NULL, 'Cash', 'Due', NULL, '2026-11-24', NULL, 3, '2026-11-24 00:42:07', '2026-11-24 00:42:07'),
	(7, 7, 0.00, NULL, 'Cash', 'Due', NULL, '2026-11-24', NULL, 3, '2026-11-24 01:33:28', '2026-11-24 01:33:28'),
	(8, 8, 0.00, NULL, 'Cash', 'Due', NULL, '2026-11-25', NULL, 3, '2026-11-24 23:29:14', '2026-11-24 23:29:14');

-- Dumping structure for table arafat_poultry_db.purchase_returns
CREATE TABLE IF NOT EXISTS `purchase_returns` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `purchase_id` bigint unsigned NOT NULL,
  `supplier_id` bigint unsigned NOT NULL,
  `product_id` bigint unsigned NOT NULL,
  `user_id` bigint unsigned NOT NULL,
  `amount` decimal(15,2) NOT NULL DEFAULT '0.00',
  `discount_amount` decimal(15,2) NOT NULL DEFAULT '0.00',
  `due_amount` decimal(15,2) NOT NULL DEFAULT '0.00',
  `quantity` int NOT NULL DEFAULT '0',
  `date` date NOT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `purchase_returns_product_id_foreign` (`product_id`),
  KEY `purchase_returns_purchase_id_foreign` (`purchase_id`),
  KEY `purchase_returns_supplier_id_foreign` (`supplier_id`),
  KEY `purchase_returns_user_id_foreign` (`user_id`),
  CONSTRAINT `purchase_returns_product_id_foreign` FOREIGN KEY (`product_id`) REFERENCES `products` (`id`) ON DELETE CASCADE,
  CONSTRAINT `purchase_returns_purchase_id_foreign` FOREIGN KEY (`purchase_id`) REFERENCES `purchases` (`id`) ON DELETE CASCADE,
  CONSTRAINT `purchase_returns_supplier_id_foreign` FOREIGN KEY (`supplier_id`) REFERENCES `suppliers` (`id`) ON DELETE CASCADE,
  CONSTRAINT `purchase_returns_user_id_foreign` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Dumping data for table arafat_poultry_db.purchase_returns: ~0 rows (approximately)

-- Dumping structure for table arafat_poultry_db.sessions
CREATE TABLE IF NOT EXISTS `sessions` (
  `id` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `user_id` bigint unsigned DEFAULT NULL,
  `ip_address` varchar(45) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `user_agent` text CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  `payload` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `last_activity` int NOT NULL,
  PRIMARY KEY (`id`),
  KEY `sessions_last_activity_index` (`last_activity`),
  KEY `sessions_user_id_index` (`user_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Dumping data for table arafat_poultry_db.sessions: ~0 rows (approximately)

-- Dumping structure for table arafat_poultry_db.stock_movements
CREATE TABLE IF NOT EXISTS `stock_movements` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `product_id` bigint unsigned NOT NULL,
  `business_unit_id` bigint unsigned DEFAULT NULL,
  `movement_type` varchar(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `quantity` decimal(15,3) NOT NULL,
  `unit_price` decimal(15,2) NOT NULL DEFAULT '0.00',
  `total_value` decimal(15,2) NOT NULL DEFAULT '0.00',
  `reference_type` varchar(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `reference_id` bigint unsigned DEFAULT NULL,
  `reference_no` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `stock_after` decimal(15,3) NOT NULL,
  `date` date NOT NULL DEFAULT (curdate()),
  `note` text CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  `user_id` bigint unsigned NOT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `stock_movements_product_id_idx` (`product_id`),
  KEY `stock_movements_business_unit_id_idx` (`business_unit_id`),
  KEY `stock_movements_movement_type_idx` (`movement_type`),
  KEY `stock_movements_reference_type_reference_id_idx` (`reference_type`,`reference_id`),
  KEY `stock_movements_user_id_idx` (`user_id`),
  CONSTRAINT `stock_movements_business_unit_id_fkey` FOREIGN KEY (`business_unit_id`) REFERENCES `business_units` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `stock_movements_product_id_fkey` FOREIGN KEY (`product_id`) REFERENCES `products` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `stock_movements_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=30 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Dumping data for table arafat_poultry_db.stock_movements: ~21 rows (approximately)
INSERT INTO `stock_movements` (`id`, `product_id`, `business_unit_id`, `movement_type`, `quantity`, `unit_price`, `total_value`, `reference_type`, `reference_id`, `reference_no`, `stock_after`, `date`, `note`, `user_id`, `created_at`) VALUES
	(1, 4, NULL, 'HARVEST_INWARD', 6000.000, 0.00, 0.00, 'EGG_COLLECTION', 4, 'EGG-20261123-3814', 10500.000, '2026-11-22', 'Egg Collection EGG-20261123-3814: 6000 pcs (200.00 trays) [Grade A (Large)]', 1, '2026-11-22 23:35:23'),
	(2, 10, NULL, 'HARVEST_INWARD', 15.000, 0.00, 0.00, 'EGG_COLLECTION', 4, 'EGG-20261123-3814', 2515.000, '2026-11-22', 'Egg Collection EGG-20261123-3814: 15 pcs (0.50 trays) [Grade B (Medium)]', 1, '2026-11-22 23:35:23'),
	(3, 4, NULL, 'HARVEST_INWARD', 1000.000, 0.00, 0.00, 'EGG_COLLECTION', 5, 'EGG-20261123-9713', 11500.000, '2026-11-23', 'Egg Collection EGG-20261123-9713: 1000 pcs (33.33 trays) [Grade A (Large)]', 3, '2026-11-22 23:51:17'),
	(4, 5, NULL, 'HARVEST_INWARD', 470.000, 0.00, 0.00, 'EGG_COLLECTION', 5, 'EGG-20261123-9713', 2270.000, '2026-11-23', 'Egg Collection EGG-20261123-9713: 470 pcs (15.67 trays) [Grade B (Medium)]', 3, '2026-11-22 23:51:17'),
	(5, 11, NULL, 'PURCHASE_INWARD', 10.000, 5.00, 50.00, 'PURCHASE', 4, 'PUR-20261123-9565', 20.000, '2026-11-23', 'Purchase Inward Bill #PUR-20261123-9565', 3, '2026-11-22 23:53:55'),
	(6, 10, NULL, 'PURCHASE_INWARD', 2.000, 9.50, 19.00, 'PURCHASE', 5, 'PUR-20261123-8517', 2517.000, '2026-11-23', 'Purchase Inward Bill #PUR-20261123-8517', 3, '2026-11-23 00:12:42'),
	(7, 12, NULL, 'PURCHASE_INWARD', 500.000, 5.00, 2500.00, 'PURCHASE', 6, 'PUR-20261124-3403', 510.000, '2026-11-24', 'Purchase Inward Bill #PUR-20261124-3403', 3, '2026-11-24 00:42:07'),
	(8, 13, NULL, 'PURCHASE_INWARD', 1.000, 10.00, 10.00, 'PURCHASE', 7, 'PUR-20261124-1932', 101.000, '2026-11-24', 'Purchase Inward Bill #PUR-20261124-1932', 3, '2026-11-24 01:33:28'),
	(9, 6, NULL, 'HARVEST_INWARD', 850.000, 21.22, 18041.24, 'HARVEST', 1, 'HRV-20261124-3117', 1200.000, '2026-11-24', 'Fish Harvest HRV-20261124-3117: 850 kg (1000 pcs, avg 0.85 kg/pc) @ ৳21.22/kg', 3, '2026-11-24 01:45:41'),
	(10, 7, NULL, 'HARVEST_INWARD', 850.000, 5.88, 5000.00, 'HARVEST', 2, 'HRV-20261124-1981', 1350.000, '2026-11-24', 'Fish Harvest HRV-20261124-1981: 850 kg (100 pcs, avg 8.50 kg/pc) @ ৳5.88/kg', 3, '2026-11-24 01:59:07'),
	(11, 4, NULL, 'HARVEST_INWARD', 1000.000, 0.00, 0.00, 'EGG_COLLECTION', 6, 'EGG-20261124-9583', 12500.000, '2026-11-24', 'Egg Collection EGG-20261124-9583: 1000 pcs (33.33 trays) [Grade A (Large)]', 3, '2026-11-24 04:11:22'),
	(12, 5, NULL, 'HARVEST_INWARD', 470.000, 0.00, 0.00, 'EGG_COLLECTION', 6, 'EGG-20261124-9583', 2740.000, '2026-11-24', 'Egg Collection EGG-20261124-9583: 470 pcs (15.67 trays) [Grade B (Medium)]', 3, '2026-11-24 04:11:22'),
	(13, 4, NULL, 'HARVEST_INWARD', 1000.000, 0.00, 0.00, 'EGG_COLLECTION', 7, 'EGG-20261124-7326', 13500.000, '2026-11-24', 'Egg Collection EGG-20261124-7326: 1000 pcs (33.33 trays) [Grade A (Large)]', 3, '2026-11-24 04:44:19'),
	(14, 5, NULL, 'HARVEST_INWARD', 470.000, 0.00, 0.00, 'EGG_COLLECTION', 7, 'EGG-20261124-7326', 3210.000, '2026-11-24', 'Egg Collection EGG-20261124-7326: 470 pcs (15.67 trays) [Grade B (Medium)]', 3, '2026-11-24 04:44:19'),
	(15, 14, 1, 'STOCK_CONVERSION_INWARD', 30.000, 0.00, 0.00, 'STOCK_TO_PRODUCT_CONVERSION', NULL, 'CNV-1795517184872', 30.000, '2026-11-24', 'খামার স্টক হতে বিক্রয়যোগ্য পণ্যে রূপান্তর: 30 Pcs (ফার্মের তাজা লাল ডিম (বড়) - শেড #২ - ব্রয়লার কমার্শিয়াল ব্যাচ-৪ (FLK-2026-002))', 3, '2026-11-24 04:46:25'),
	(16, 14, NULL, 'SALE_OUTWARD', 5.000, 13.50, 67.50, 'ORDER', 4, 'ORD-20261124-1197', 25.000, '2026-11-24', 'POS Sale Order #ORD-20261124-1197', 3, '2026-11-24 04:48:16'),
	(17, 14, NULL, 'SALE_OUTWARD', 1.000, 13.50, 13.50, 'ORDER', 5, 'ORD-20261124-4109', 24.000, '2026-11-24', 'POS Sale Order #ORD-20261124-4109', 3, '2026-11-24 04:58:22'),
	(18, 8, NULL, 'PURCHASE_INWARD', 1.000, 32.00, 32.00, 'PURCHASE', 8, 'PUR-20261125-6830', 1001.000, '2026-11-25', 'Purchase Inward Bill #PUR-20261125-6830', 3, '2026-11-24 23:29:14'),
	(19, 16, 3, 'INTERNAL_ISSUE_OUTWARD', 0.200, 0.00, 0.00, 'INTERNAL_TRANSFER', NULL, 'ISS-20261125-4808', 499.800, '2026-11-25', 'Internal Issue: 0.2 bags (10 kg) issued to শেড #৩ - প্যারেন্ট স্টক ও বাচ্চা', 3, '2026-11-25 01:32:32'),
	(20, 17, 1, 'STOCK_CONVERSION_INWARD', 50.000, 0.00, 0.00, 'STOCK_TO_PRODUCT_CONVERSION', NULL, 'CNV-1795592024158', 50.000, '2026-11-25', 'খামার স্টক হতে বিক্রয়যোগ্য পণ্যে রূপান্তর: 50 Pcs (জীবন্ত ব্রয়লার মুরগি (শেড #৩ - প্যারেন্ট স্টক ও বাচ্চা))', 3, '2026-11-25 01:33:44'),
	(21, 18, 1, 'STOCK_CONVERSION_INWARD', 75.000, 0.00, 0.00, 'STOCK_TO_PRODUCT_CONVERSION', NULL, 'CNV-1795592085914', 75.000, '2026-11-25', 'খামার স্টক হতে বিক্রয়যোগ্য পণ্যে রূপান্তর: 75 Pcs (জীবন্ত ব্রয়লার মুরগি (শেড #২ - ব্রয়লার কমার্শিয়াল ব্যাচ-৪))', 3, '2026-11-25 01:34:46'),
	(22, 19, 1, 'STOCK_CONVERSION_INWARD', 40.000, 0.00, 0.00, 'STOCK_TO_PRODUCT_CONVERSION', NULL, 'CNV-1795592140602', 40.000, '2026-11-25', 'খামার স্টক হতে বিক্রয়যোগ্য পণ্যে রূপান্তর: 40 Pcs (sada murgi)', 3, '2026-11-25 01:35:41'),
	(23, 19, 3, 'INTERNAL_ISSUE_OUTWARD', 10.000, 0.00, 0.00, 'INTERNAL_TRANSFER', NULL, 'ISS-20261129-3099', 30.000, '2026-11-29', 'Internal Issue: 10 bags (500 kg) issued to লেয়ার শেড ১', 3, '2026-11-28 23:52:38'),
	(24, 19, 3, 'INTERNAL_ISSUE_OUTWARD', 0.200, 0.00, 0.00, 'INTERNAL_TRANSFER', NULL, 'ISS-20261129-1184', 29.800, '2026-11-29', 'Internal Issue: 0.2 bags (10 kg) issued to লেয়ার শেড ১', 3, '2026-11-28 23:52:55'),
	(25, 19, 3, 'INTERNAL_ISSUE_OUTWARD', 10.000, 0.00, 0.00, 'INTERNAL_TRANSFER', NULL, 'ISS-20261129-7728', 19.800, '2026-11-29', 'Internal Issue: 10 bags (500 kg) issued to লেয়ার শেড ১', 3, '2026-11-28 23:53:09'),
	(26, 20, NULL, 'SALE_OUTWARD', 5.000, 220.00, 1100.00, 'ORDER', 6, 'ORD-20261129-4514', 795.000, '2026-11-29', 'POS Sale Order #ORD-20261129-4514 (5 Piece)', 3, '2026-11-29 00:20:53'),
	(27, 4, NULL, 'SALE_OUTWARD', 4.000, 54.00, 216.00, 'ORDER', 7, 'ORD-20261129-5252', 13496.000, '2026-11-29', 'POS Sale Order #ORD-20261129-5252 (1 Hali)', 3, '2026-11-29 00:25:07'),
	(28, 21, NULL, 'SALE_OUTWARD', 10.000, 100.00, 1000.00, 'ORDER', 8, 'ORD-20261129-5980', 12338.000, '2026-11-29', 'POS Sale Order #ORD-20261129-5980 (10 Kg)', 3, '2026-11-29 00:26:51'),
	(29, 21, NULL, 'SALE_OUTWARD', 10.000, 260.00, 2600.00, 'ORDER', 9, 'ORD-20261129-8078', 12328.396, '2026-11-29', 'POS Sale Order #ORD-20261129-8078 (10 Kg)', 3, '2026-11-29 00:32:44');

-- Dumping structure for table arafat_poultry_db.sub_categories
CREATE TABLE IF NOT EXISTS `sub_categories` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `sub_category_name` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `status` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `category_id` bigint unsigned NOT NULL,
  `user_id` bigint unsigned NOT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `sub_categories_category_id_foreign` (`category_id`),
  KEY `sub_categories_user_id_foreign` (`user_id`),
  CONSTRAINT `sub_categories_category_id_foreign` FOREIGN KEY (`category_id`) REFERENCES `categories` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `sub_categories_user_id_foreign` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Dumping data for table arafat_poultry_db.sub_categories: ~0 rows (approximately)

-- Dumping structure for table arafat_poultry_db.suppliers
CREATE TABLE IF NOT EXISTS `suppliers` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `supplier_id` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `name` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `company` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `mobile` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `address` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `email` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `img_url` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `purchase_payable_amount` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `status` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `user_id` bigint unsigned NOT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `suppliers_user_id_foreign` (`user_id`),
  CONSTRAINT `suppliers_user_id_foreign` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=5 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Dumping data for table arafat_poultry_db.suppliers: ~4 rows (approximately)
INSERT INTO `suppliers` (`id`, `supplier_id`, `name`, `company`, `mobile`, `address`, `email`, `img_url`, `purchase_payable_amount`, `status`, `user_id`, `created_at`, `updated_at`) VALUES
	(1, 'SUPP-0001', 'shanto gg', 'dfgdfg', '01326530330', 'pb', 'shanto.cnits@gmail.com', NULL, '419', 'active', 3, '2026-11-18 04:43:39', '2026-11-18 04:43:39'),
	(2, 'SUPP-0002', 'shanto new', 'ghjghj', '01326530330', 'Tikori,Najirpur,pabna', 'shanto.cnits@gmail.com', NULL, '3032', 'active', 3, '2026-11-18 05:38:57', '2026-11-18 05:38:57'),
	(3, 'SUPP-0003', 'প্যারাগন পোল্ট্রি ফিড সাপ্লায়ার', 'প্যারাগন গ্রুপ', '01911556677', 'ভালুকা, ময়মনসিংহ', NULL, NULL, '15040', 'active', 1, '2026-11-21 04:42:55', '2026-11-21 04:42:55'),
	(4, 'SUPP-0004', 'shanto', 'test', '01326530330', 'Tikori,Najirpur,pabna', 'shanto.cnits@gmail.com', NULL, '9770', 'active', 3, '2026-11-25 01:02:20', '2026-11-25 01:02:20');

-- Dumping structure for table arafat_poultry_db.supplier_due_collections
CREATE TABLE IF NOT EXISTS `supplier_due_collections` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `paid_amount` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `due_amount` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `discount_amount` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `purchase_payable_amount` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `payment_method` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `transaction_id` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `payment_status` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `due_collection_date` date DEFAULT NULL,
  `supplier_id` bigint unsigned NOT NULL,
  `user_id` bigint unsigned NOT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `supplier_due_collections_supplier_id_foreign` (`supplier_id`),
  KEY `supplier_due_collections_user_id_foreign` (`user_id`),
  CONSTRAINT `supplier_due_collections_supplier_id_foreign` FOREIGN KEY (`supplier_id`) REFERENCES `suppliers` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `supplier_due_collections_user_id_foreign` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=3 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Dumping data for table arafat_poultry_db.supplier_due_collections: ~0 rows (approximately)
INSERT INTO `supplier_due_collections` (`id`, `paid_amount`, `due_amount`, `discount_amount`, `purchase_payable_amount`, `payment_method`, `transaction_id`, `payment_status`, `due_collection_date`, `supplier_id`, `user_id`, `created_at`, `updated_at`) VALUES
	(1, '50', '450', '0', '500', 'Cash', NULL, 'Partial', '2026-11-18', 1, 3, '2026-11-18 04:44:06', '2026-11-18 04:44:06'),
	(2, '50', '400', '0', '450', 'Cash', NULL, 'Partial', '2026-11-18', 1, 3, '2026-11-18 05:38:42', '2026-11-18 05:38:42');

-- Dumping structure for table arafat_poultry_db.thanas
CREATE TABLE IF NOT EXISTS `thanas` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `Thana_name` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `status` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `district_id` bigint unsigned NOT NULL,
  `upazila_id` bigint unsigned NOT NULL,
  `user_id` bigint unsigned NOT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `thanas_district_id_foreign` (`district_id`),
  KEY `thanas_upazila_id_foreign` (`upazila_id`),
  KEY `thanas_user_id_foreign` (`user_id`),
  CONSTRAINT `thanas_district_id_foreign` FOREIGN KEY (`district_id`) REFERENCES `districts` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `thanas_upazila_id_foreign` FOREIGN KEY (`upazila_id`) REFERENCES `upazilas` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `thanas_user_id_foreign` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Dumping data for table arafat_poultry_db.thanas: ~0 rows (approximately)

-- Dumping structure for table arafat_poultry_db.units
CREATE TABLE IF NOT EXISTS `units` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `unit_name` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `status` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `user_id` bigint unsigned NOT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `units_user_id_foreign` (`user_id`),
  CONSTRAINT `units_user_id_foreign` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=6 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Dumping data for table arafat_poultry_db.units: ~5 rows (approximately)
INSERT INTO `units` (`id`, `unit_name`, `status`, `user_id`, `created_at`, `updated_at`) VALUES
	(1, 'বস্তা (Bag)', 'active', 1, '2026-11-21 04:37:20', '2026-11-21 04:37:20'),
	(2, 'কেজি (Kg)', 'active', 1, '2026-11-21 04:37:20', '2026-11-21 04:37:20'),
	(3, 'পিস (Piece)', 'active', 1, '2026-11-21 04:37:20', '2026-11-21 04:37:20'),
	(4, 'হালি (Hali)', 'active', 1, '2026-11-21 04:37:20', '2026-11-21 04:37:20'),
	(5, 'খাঁচা / ট্রে (Tray)', 'active', 1, '2026-11-21 04:37:20', '2026-11-21 04:37:20');

-- Dumping structure for table arafat_poultry_db.unit_conversions
CREATE TABLE IF NOT EXISTS `unit_conversions` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `from_unit_id` bigint unsigned NOT NULL,
  `to_unit_id` bigint unsigned NOT NULL,
  `conversion_rate` decimal(15,4) NOT NULL,
  `operator` varchar(20) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'MULTIPLY',
  `business_unit_id` bigint unsigned DEFAULT NULL,
  `note` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `user_id` bigint unsigned NOT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `unit_conversions_from_unit_id_idx` (`from_unit_id`),
  KEY `unit_conversions_to_unit_id_idx` (`to_unit_id`),
  KEY `unit_conversions_business_unit_id_idx` (`business_unit_id`),
  KEY `unit_conversions_user_id_idx` (`user_id`),
  CONSTRAINT `unit_conversions_business_unit_id_fkey` FOREIGN KEY (`business_unit_id`) REFERENCES `business_units` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `unit_conversions_from_unit_id_fkey` FOREIGN KEY (`from_unit_id`) REFERENCES `units` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `unit_conversions_to_unit_id_fkey` FOREIGN KEY (`to_unit_id`) REFERENCES `units` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `unit_conversions_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Dumping data for table arafat_poultry_db.unit_conversions: ~0 rows (approximately)

-- Dumping structure for table arafat_poultry_db.upazilas
CREATE TABLE IF NOT EXISTS `upazilas` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `upazila_name` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `status` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `district_id` bigint unsigned NOT NULL,
  `user_id` bigint unsigned NOT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `upazilas_district_id_foreign` (`district_id`),
  KEY `upazilas_user_id_foreign` (`user_id`),
  CONSTRAINT `upazilas_district_id_foreign` FOREIGN KEY (`district_id`) REFERENCES `districts` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `upazilas_user_id_foreign` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Dumping data for table arafat_poultry_db.upazilas: ~0 rows (approximately)

-- Dumping structure for table arafat_poultry_db.users
CREATE TABLE IF NOT EXISTS `users` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `img_url` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `name` varchar(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `email` varchar(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `mobile` varchar(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `password` varchar(1000) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `otp` varchar(10) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `otp_expires_at` timestamp NULL DEFAULT NULL,
  `status` enum('pending','approved') CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'pending',
  `role` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'users',
  `permissions` text CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `users_email_unique` (`email`)
) ENGINE=InnoDB AUTO_INCREMENT=9 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Dumping data for table arafat_poultry_db.users: ~7 rows (approximately)
INSERT INTO `users` (`id`, `img_url`, `name`, `email`, `mobile`, `password`, `otp`, `otp_expires_at`, `status`, `role`, `permissions`, `created_at`, `updated_at`) VALUES
	(1, '/uploads/avatars/avatar-1-1794984415803.png', 'Arafat Hossain', 'admin1@arafatpoultry.com', '01711968720', '$2b$10$64Ncv61UEXNhn2yQs0eQVuTHg2BdAUce3Ss85j9OyrTd07HyYbFt.', '000000', NULL, 'approved', 'admin', '{"dashboard":true,"sales-portal":true,"purchases":true,"poultry":true,"fish":true,"suppliers":true,"customers":true,"memo":true,"stock":true,"stock_eggs":true,"stock_fish":true,"stock_feed":true,"stock_chicken":true,"medications":true,"expenses":true,"reports":true,"reports_income_expense":true,"reports_sales":true,"reports_ledger":true,"settings":true,"settings_users":false,"settings_profile":true}', '2026-11-17 18:33:02', '2026-11-17 18:33:02'),
	(2, '/uploads/avatars/avatar-2-1794993500500.jpeg', 'Arafat Hossain', 'admin2@arafatpoultry.com', '01744309335', '$2b$10$3vZo7QvMGIfhUJ6gYpzMWOeLVuOQgoI4VY97PpL2E/5q0dOM9gvwa', '000000', NULL, 'approved', 'admin', '{"dashboard":true,"sales-portal":true,"purchases":true,"poultry":true,"fish":true,"suppliers":true,"customers":true,"memo":true,"stock":true,"stock_eggs":true,"stock_fish":true,"stock_feed":true,"stock_chicken":true,"medications":true,"expenses":true,"reports":true,"reports_income_expense":true,"reports_sales":true,"reports_ledger":true,"settings":true,"settings_users":false,"settings_profile":true}', '2026-11-17 18:35:02', '2026-11-17 18:35:02'),
	(3, '/uploads/avatars/avatar-1-1794984415803.png', 'CodeNext IT', 'dev@arafatpoultry.com', '01788428280', '$2b$10$cFj0Ss6Q630wXezLrX/LWeA3miuwptiMeKMxrj2DraHnAuySjKlUy', '000000', NULL, 'approved', 'super_admin', '{"dashboard":true,"sales-portal":true,"purchases":true,"poultry":true,"fish":true,"suppliers":true,"customers":true,"memo":true,"stock":true,"stock_eggs":true,"stock_fish":true,"stock_feed":true,"stock_chicken":true,"medications":true,"expenses":true,"reports":true,"reports_income_expense":true,"reports_sales":true,"reports_ledger":true,"settings":true,"settings_users":true,"settings_profile":true}', '2026-11-17 18:44:27', '2026-11-17 18:44:27'),
	(4, '/uploads/avatars/avatar-4-1794991635896.png', 'Mahti Mahmud Sayem', 'sayem@arafatpoultry.com', '01700000000', '$2b$10$vJuSmqy4OJdRHd8jj/s5FeaiI0hgIuhY1IyrvDFszrcRotRmR9F7.', '000000', NULL, 'approved', 'manager', '{"dashboard":true,"sales-portal":true,"purchases":true,"poultry":true,"fish":true,"suppliers":true,"customers":true,"memo":true,"stock":true,"stock_eggs":true,"stock_fish":true,"stock_feed":true,"stock_chicken":true,"medications":true,"expenses":true,"reports":true,"reports_income_expense":true,"reports_sales":true,"reports_ledger":true,"settings":true,"settings_users":false,"settings_profile":true}', '2026-11-18 02:22:00', '2026-11-18 02:22:00'),
	(5, NULL, 'Developer', 'dev@runatraders.com', '01788428280', '$2b$10$JSMZd64LjmANAROW3dQGtuH.3po5n0mUX38aaAVCzqLzVlGxMD6di', '000000', NULL, 'approved', 'super_admin', NULL, '2026-11-21 01:21:30', '2026-11-21 01:21:30'),
	(6, NULL, 'মো: রফিকুল ইসলাম', 'rafiq.staff@arafatpoultry.com', '01733112233', '$2b$10$seTa/6tqSmz4RRJSjBIrvuiBdwn8sc/R40vkPXbW8lQ1R8DGifSBG', '000000', NULL, 'approved', 'staff', NULL, '2026-11-21 04:45:38', '2026-11-21 04:45:38'),
	(7, NULL, 'আব্দুল করিম', 'karim.staff@arafatpoultry.com', '01844223344', '$2b$10$seTa/6tqSmz4RRJSjBIrvuiBdwn8sc/R40vkPXbW8lQ1R8DGifSBG', '000000', NULL, 'approved', 'staff', NULL, '2026-11-21 04:45:38', '2026-11-21 04:45:38'),
	(8, NULL, 'সুজন মিয়া', 'sujon.staff@arafatpoultry.com', '01955334455', '$2b$10$seTa/6tqSmz4RRJSjBIrvuiBdwn8sc/R40vkPXbW8lQ1R8DGifSBG', '000000', NULL, 'approved', 'staff', NULL, '2026-11-21 04:45:38', '2026-11-21 04:45:38');

/*!40103 SET TIME_ZONE=IFNULL(@OLD_TIME_ZONE, 'system') */;
/*!40101 SET SQL_MODE=IFNULL(@OLD_SQL_MODE, '') */;
/*!40014 SET FOREIGN_KEY_CHECKS=IFNULL(@OLD_FOREIGN_KEY_CHECKS, 1) */;
/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40111 SET SQL_NOTES=IFNULL(@OLD_SQL_NOTES, 1) */;
