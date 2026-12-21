-- Fixed audit window, 3 pm CST Dec 20 through 3 pm CST Dec 21 (exclusive).
SELECT
  (SELECT value FROM UNNEST(labels) WHERE key = 'route') AS route,
  (SELECT value FROM UNNEST(labels) WHERE key = 'traffic_class') AS traffic,
  COUNT(*) AS jobs, COUNTIF(cache_hit) AS hits,
  SUM(total_bytes_billed) AS billed, COUNTIF(error_result IS NOT NULL) AS errors
FROM `jfk-vault.region-us.INFORMATION_SCHEMA.JOBS_BY_PROJECT`
WHERE creation_time >= TIMESTAMP('2026-12-20 21:00:00+00')
  AND creation_time < TIMESTAMP('2026-12-21 21:00:00+00')
  AND job_type = 'QUERY'
  AND EXISTS (SELECT 1 FROM UNNEST(labels)
              WHERE key = 'app' AND value = 'jfk_research_center')
GROUP BY 1, 2
ORDER BY billed DESC
LIMIT 250
