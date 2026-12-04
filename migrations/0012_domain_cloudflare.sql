-- 二级域名 Cloudflare DNS 自动解析配置
ALTER TABLE domain_zones ADD COLUMN cf_zone_id TEXT;
ALTER TABLE domain_zones ADD COLUMN cf_api_token TEXT;
ALTER TABLE domain_zones ADD COLUMN dns_type TEXT NOT NULL DEFAULT 'A';
ALTER TABLE domain_zones ADD COLUMN dns_content TEXT;
ALTER TABLE domain_zones ADD COLUMN dns_proxied INTEGER NOT NULL DEFAULT 0;
ALTER TABLE domain_registrations ADD COLUMN cf_record_id TEXT;
