-- Preserve both published editions before replacing any reader table.
-- Check the source before first capture. On retries verify the permanent copy.
if not exists (
  select 1 from jfk_curated.INFORMATION_SCHEMA.TABLES
  where table_name = 'ocr_citation_archive'
) then
  create temp table original_pages as
  select document_id, chunk_id, chunk_order, chunk_text, page_label, doc_shard,
         prev_chunk_order, next_chunk_order
  from jfk_curated.search_ocr_pages
  where doc_shard in (12, 227)
    and document_id in ('104-10004-10143', '104-10326-10014')
    and source_type = 'abbyy_ocr';

  assert (
    select count(*) = 11 and to_hex(sha256(string_agg(to_json_string(struct(
      document_id, chunk_id, chunk_order, chunk_text, page_label, doc_shard,
      prev_chunk_order, next_chunk_order
    )), '\n' order by document_id, chunk_order))) = 'a45a30690334c14ad8814ec42f1fda86fb082b776b1839cf6ab272f5140c12a7'
    from original_pages
  ) as 'Missing or altered historical citations. Restore the verified archive before rebuilding';

  create table if not exists jfk_curated.ocr_citation_archive as
  select * from original_pages;
end if;

assert (
  select count(*) = 11 and to_hex(sha256(string_agg(to_json_string(struct(
    document_id, chunk_id, chunk_order, chunk_text, page_label, doc_shard,
    prev_chunk_order, next_chunk_order
  )), '\n' order by document_id, chunk_order))) = 'a45a30690334c14ad8814ec42f1fda86fb082b776b1839cf6ab272f5140c12a7'
  from jfk_curated.ocr_citation_archive
) as 'Missing or altered historical citations. Restore the verified archive before rebuilding';
