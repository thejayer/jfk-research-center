// Print a single SELECT for the research integrity preview. No client, credentials
// or write mode. Extract the checked-in transforms rather than duplicating them.
import { readFileSync } from "node:fs";

function sql(name) {
  return readFileSync(new URL("../sql/" + name + ".sql", import.meta.url), "utf8")
    .replace(/\r\n/g, "\n")
    .replace(/^\s*--.*$/gm, "");
}

function between(input, start, end = ";") {
  const parts = input.split(start);
  if (parts.length !== 2 || !parts[1].includes(end)) {
    throw new Error("Review the changed SQL around " + start);
  }
  return parts[1].split(end)[0].trim();
}

const history = sql("10a_document_versions");
const current = sql("10_curated_jfk_records");
const reports = sql("18_primary_sources");
const date = between(history, "function manifest_date(s string) as (", "\n);");
const versions = between(history, "jfk_curated.document_versions as")
  .replace(/manifest_date\((release_date|doc_date)\)/g,
    (_, field) => "(" + date.replaceAll("trim(s)", "trim(" + field + ")") + ")");

// SQL/11 precedes the report inserts. Do not include primary records in its
// description fallback. The two insert guards see empty report sets on rebuild.
const steps = {
  candidate_versions: versions,
  _versions_ordered: between(current, "temp table _versions_ordered as")
    .replace("jfk_curated.document_versions", "candidate_versions"),
  archive: between(current, "temp table _new_records as"),
  source_map: between(sql("05_abbyy_to_nara_map"), "table jfk_staging.abbyy_to_nara_map as"),
  rebuilt: between(sql("11_curated_jfk_text_chunks"), "temp table _new_chunks as")
    .replaceAll("jfk_curated.jfk_records", "archive")
    .replaceAll("jfk_staging.abbyy_to_nara_map", "source_map"),
  all_records: "select * from archive union all " +
    between(reports, "withholding_status, release_history\n)", "where d.doc_id not in"),
  candidate_chunks: "select * from rebuilt union all " +
    between(reports, "source_type, abbyy_doc_id\n)", "where not exists"),
  candidate_meta: between(sql("35_search_ocr_pages"), "cluster by document_id\nas\n"),
  candidate_pages: between(sql("35_search_ocr_pages"), "options (require_partition_filter = true)\nas\n"),
  candidate_cards: between(sql("34_search_ocr_card_excerpts"), "excerpts`\nas\n"),
  candidate_tokens: between(sql("33_search_ocr_access"), "cluster by token\nas\n"),
};

const summary = sql("93_research_integrity").trim().replace(/^with /i, "")
  .replaceAll("jfk_curated.jfk_records", "all_records")
  .replaceAll("jfk_curated.document_versions", "candidate_versions")
  .replaceAll("jfk_curated.jfk_text_chunks", "candidate_chunks")
  .replaceAll("jfk_curated.search_ocr_page_meta", "candidate_meta")
  .replaceAll("jfk_curated.search_ocr_pages", "candidate_pages")
  .replaceAll("jfk_curated.search_ocr_card_excerpts", "candidate_cards")
  .replaceAll("jfk_curated.search_ocr_document_tokens", "candidate_tokens");
const query = "with " + Object.entries(steps)
  .map(([name, body]) => name + " as (\n" + body + "\n)")
  .join(",\n") + ",\n" + summary;
const preview = query.replaceAll("`jfk-vault.jfk_curated.jfk_text_chunks`", "candidate_chunks");
if (/;[\s\S]*\S|\bjfk_curated\.|manifest_date\(|\b(create|insert|update|drop|delete|merge|truncate|execute|call)\b/i.test(preview)) {
  throw new Error("Expected a single read-only preview using raw and staging inputs");
}
process.stdout.write(preview + "\n");
