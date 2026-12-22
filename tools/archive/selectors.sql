WITH candidate AS (
 SELECT m.release_set AS batch, m.record_num AS id, TRIM(m.title) AS title, TRIM(m.originator) AS agency, m.formerly_withheld AS prior
 FROM `jfk-vault.jfk_raw.nara_manifest` m JOIN `jfk-vault.jfk_curated.jfk_records` d ON d.document_id=m.record_num
 WHERE REGEXP_CONTAINS(m.record_num,r'^\d{3}-\d{5}-\d{5}$')
 AND REGEXP_CONTAINS(TRIM(m.title),r"^[a-zA-Z0-9 .,'()/:;-]{15,130}$")
 AND NOT REGEXP_CONTAINS(UPPER(m.title),r'UNTITLED|RESTRICT|WITHHELD|REDACT|SENSITIVE|PRIVATE|UNKNOWN|NO TITLE|WITHHOLD|CLASSIFIED|PERSONAL|ADDRESS|PHONE|AGENT|CONFIDENTIAL|SOCIAL SECURITY|DOB|IDENTITY|DATE OF BIRTH|PROTECTED|POSTPON|[0-9]{6}')
 AND REGEXP_CONTAINS(TRIM(m.originator),r'^[A-Za-z .()-]{2,50}$')
 AND m.formerly_withheld IN ('Redact','Release','In Full')
 AND NOT REGEXP_CONTAINS(UPPER(COALESCE(d.title,'')),r'WITHHELD|RESTRICTED|SENSITIVE ORIGINAL')
 AND d.withholding_status NOT IN ('Withhold','Withheld','Missing')
), ranked AS (
 SELECT DISTINCT batch,id,title,agency FROM candidate
 QUALIFY DENSE_RANK() OVER (PARTITION BY id ORDER BY batch DESC)=1
), eligible AS (
 SELECT * FROM ranked QUALIFY COUNT(*) OVER(PARTITION BY id)=1
)
, pins AS (
  SELECT LOWER(TO_HEX(SHA256(CONCAT(TO_JSON_STRING(STRUCT(agency AS agency, ARRAY<STRING>[] AS chunks, id AS id, id AS naid, title AS title, CONCAT('https://researchjfk.ai/document/',id) AS url)), '\n')))) AS pin
  FROM eligible
), numbered AS (
  SELECT ROW_NUMBER() OVER(ORDER BY pin) - 1 AS n,pin FROM pins
)
SELECT DIV(n,100) AS part, STRING_AGG(SUBSTR(pin,1,10),'' ORDER BY pin) AS selectors,
LOWER(TO_HEX(SHA256(STRING_AGG(pin,'' ORDER BY pin)))) AS seal
FROM numbered GROUP BY part ORDER BY part
