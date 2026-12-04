-- 给未配置改配项的云服务器补充默认拖动条
UPDATE products
   SET config_json = '[{"key":"bandwidth","label":"带宽升级","type":"range","min":30,"max":100,"step":10,"unit":"Mbps","price_cents":1000,"description":"每 10 Mbps 加价"},{"key":"traffic","label":"流量扩容","type":"range","min":1,"max":10,"step":1,"unit":"TB","price_cents":500,"description":"每 1 TB 加价"},{"key":"disk","label":"硬盘扩容","type":"range","min":80,"max":240,"step":40,"unit":"GB","price_cents":2000,"description":"每 40 GB 加价"}]'
 WHERE kind = 'cloud' AND (config_json IS NULL OR config_json = '[]' OR config_json = '');
