CREATE DATABASE IF NOT EXISTS `my_chatgpt_web_gemini` DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

USE `my_chatgpt_web_gemini`;

-- 用户信息表
CREATE TABLE IF NOT EXISTS `users` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `name` VARCHAR(255),
  `email` VARCHAR(255) UNIQUE,
  `password` VARCHAR(255),
  `status` INT,
  `createTime` VARCHAR(255),
  `verifyTime` VARCHAR(255),
  `avatar` VARCHAR(255),
  `description` TEXT,
  `updateTime` VARCHAR(255),
  `roles` JSON,
  `remark` TEXT,
  `secretKey` VARCHAR(255),
  `useAmount` INT,
  `limit_switch` BOOLEAN,
  `advanced` JSON,
  `config` JSON
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 聊天室表
CREATE TABLE IF NOT EXISTS `chat_rooms` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `roomId` BIGINT,
  `userId` INT,
  `title` VARCHAR(255),
  `prompt` TEXT,
  `usingContext` BOOLEAN,
  `maxContextCount` INT,
  `status` INT DEFAULT 0,
  `chatModel` VARCHAR(255),
  `searchEnabled` BOOLEAN,
  `thinkEnabled` BOOLEAN
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 聊天信息表
CREATE TABLE IF NOT EXISTS `chats` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `roomId` BIGINT,
  `model` VARCHAR(255),
  `uuid` BIGINT,
  `dateTime` BIGINT,
  `prompt` TEXT,
  `images` JSON,
  `searchQuery` TEXT,
  `searchResults` JSON,
  `searchUsageTime` INT,
  `reasoning` TEXT,
  `response` TEXT,
  `status` INT DEFAULT 0,
  `options` JSON,
  `previousResponse` JSON
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 聊天使用情况表
CREATE TABLE IF NOT EXISTS `chat_usages` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `userId` INT,
  `roomId` BIGINT,
  `chatId` INT,
  `messageId` VARCHAR(255),
  `model` VARCHAR(255),
  `promptTokens` INT,
  `completionTokens` INT,
  `totalTokens` INT,
  `estimated` BOOLEAN,
  `dateTime` BIGINT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 礼品卡表
CREATE TABLE IF NOT EXISTS `gift_cards` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `cardno` VARCHAR(255) UNIQUE,
  `amount` INT,
  `redeemed` INT,
  `redeemed_by` VARCHAR(255),
  `redeemed_date` VARCHAR(255)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 配置表
CREATE TABLE IF NOT EXISTS `configs` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `timeoutMs` INT,
  `apiKey` VARCHAR(255),
  `apiDisableDebug` BOOLEAN,
  `accessToken` VARCHAR(255),
  `apiBaseUrl` VARCHAR(255),
  `reverseProxy` VARCHAR(255),
  `socksProxy` VARCHAR(255),
  `socksAuth` VARCHAR(255),
  `httpsProxy` VARCHAR(255),
  `siteConfig` JSON,
  `mailConfig` JSON,
  `auditConfig` JSON,
  `searchConfig` JSON,
  `advancedConfig` JSON,
  `announceConfig` JSON
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 密钥配置表
CREATE TABLE IF NOT EXISTS `key_configs` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `key` VARCHAR(255),
  `keyModel` VARCHAR(255),
  `chatModels` JSON,
  `userRoles` JSON,
  `status` INT,
  `remark` TEXT,
  `baseUrl` VARCHAR(255)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 内置提示词表
CREATE TABLE IF NOT EXISTS `built_in_prompts` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `title` VARCHAR(255),
  `value` TEXT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 用户提示词表
CREATE TABLE IF NOT EXISTS `user_prompts` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `userId` INT,
  `title` VARCHAR(255),
  `value` TEXT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
