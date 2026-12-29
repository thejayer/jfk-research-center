import type {
  DocumentPreviewRef,
  StoryWalkthrough,
  TopicDossier,
  TopicSeedEntry,
} from "./story-contracts";
import type { JfkTrackId } from "./jfk-timeline-tracks";

/**
 * Verified JFK document preview references ($0 BigQuery).
 * Every ID exists verbatim in lib/mock-data.ts or sql/47_timeline_event_documents.sql.
 * All external URLs belong to JFK_OFFICIAL_ALLOWED_HOSTS.
 */
export const JFK_DOCUMENT_REFS: Record<string, DocumentPreviewRef> = {
  "ps-warren-report": {
    id: "ps-warren-report",
    title: "Warren Commission Final Report (Primary Source Anchor)",
    agency: "Warren Commission",
    date: "1964-09-24",
    dateLabel: "September 24, 1964",
    collectionName: "JFK Assassination Records Collection (RG 272)",
    sourceUrl: "https://www.archives.gov/research/jfk/warren-commission-report",
    documentType: "Report",
    hasExtractedText: true,
    mockResolvable: true,
    warehouseResolvable: true,
    previewExcerpt:
      "Primary-source catalog entry linked to the September 24, 1964 Warren Commission Report (888 pp., 26 companion volumes of hearings and exhibits). Referenced by sql/47_timeline_event_documents.sql and aliased to wc-report-1964 in mock mode.",
    citationNote: "RG 272 · Primary source alias linked from tl-1964-09-24-wc-report.",
  },
  "ps-arrb-report": {
    id: "ps-arrb-report",
    title: "Final Report of the Assassination Records Review Board",
    agency: "ARRB",
    date: "1998-09-30",
    dateLabel: "September 30, 1998",
    collectionName: "JFK Assassination Records Collection (RG 541)",
    sourceUrl: "https://www.archives.gov/research/jfk/review-board/report",
    documentType: "Report",
    hasExtractedText: true,
    mockResolvable: false,
    warehouseResolvable: true,
    previewExcerpt:
      "Concluding report of the five-member Assassination Records Review Board under the JFK Records Act (P.L. 102-526), documenting transfer and declassification of more than 4 million pages to the National Archives.",
    citationNote: "RG 541 · Primary source linked from tl-1998-09-30-arrb-report.",
  },
  "ps-church-book-v": {
    id: "ps-church-book-v",
    title: "Church Committee Final Report, Book V: Investigation of the Assassination",
    agency: "U.S. Senate Select Committee",
    date: "1976-04-23",
    dateLabel: "April 23, 1976",
    collectionName: "JFK Assassination Records Collection",
    sourceUrl: "https://www.maryferrell.org/showDoc.html?docId=1156",
    documentType: "Report",
    hasExtractedText: true,
    mockResolvable: false,
    warehouseResolvable: true,
    previewExcerpt:
      "Senate Select Committee Book V reviewing CIA and FBI performance during the 1963–1964 Kennedy assassination investigation, including information-sharing omissions regarding Mexico City and anti-Castro operations.",
    citationNote: "Book V · Primary source linked from tl-1976-04-23-church-report.",
  },
  "wc-report-1964": {
    id: "wc-report-1964",
    title: "Report of the President's Commission on the Assassination of President Kennedy",
    agency: "Warren Commission",
    date: "1964-09-24",
    dateLabel: "September 24, 1964",
    collectionName: "JFK Assassination Records Collection (RG 272)",
    sourceUrl: "https://catalog.archives.gov/id/193887",
    documentType: "Report",
    hasExtractedText: true,
    mockResolvable: true,
    warehouseResolvable: true,
    previewExcerpt:
      "The Commission has found no evidence that either Lee Harvey Oswald or Jack Ruby was part of any conspiracy, domestic or foreign, to assassinate President Kennedy.",
    citationNote: "NAID 193887 · Released in full (888 pages).",
  },
  "hsca-final-report": {
    id: "hsca-final-report",
    title: "Report of the Select Committee on Assassinations, U.S. House of Representatives",
    agency: "HSCA",
    date: "1979-03-29",
    dateLabel: "March 29, 1979",
    collectionName: "JFK Assassination Records Collection (RG 233)",
    sourceUrl: "https://catalog.archives.gov/id/7582727",
    documentType: "Report",
    hasExtractedText: true,
    mockResolvable: true,
    warehouseResolvable: false,
    previewExcerpt:
      "The Committee believes, on the basis of the evidence available to it, that President Kennedy was probably assassinated as a result of a conspiracy.",
    citationNote: "NAID 7582727 · Released in full (686 pages).",
  },
  "oswald-201-file-vol1": {
    id: "oswald-201-file-vol1",
    title: "Oswald 201 File, Volume I",
    agency: "CIA",
    date: "1960-12-09",
    dateLabel: "December 9, 1960",
    collectionName: "JFK Assassination Records Collection (RG 263)",
    sourceUrl: "https://catalog.archives.gov/id/104-10004-10156",
    documentType: "Textual Record",
    hasExtractedText: true,
    mockResolvable: true,
    warehouseResolvable: false,
    previewExcerpt:
      "Subject LEE HARVEY OSWALD, former U.S. Marine, is reported to have renounced his U.S. citizenship in Moscow on October 31, 1959. A 201 file is opened on this date.",
    citationNote: "NAID 104-10004-10156 · Released in part (2025 release set).",
  },
  "mexico-city-cable-oct8": {
    id: "mexico-city-cable-oct8",
    title: "Mexico City Station Cable: LHO Contact with Soviet Embassy",
    agency: "CIA",
    date: "1963-10-08",
    dateLabel: "October 8, 1963",
    collectionName: "JFK Assassination Records Collection (RG 263)",
    sourceUrl: "https://catalog.archives.gov/id/104-10015-10048",
    documentType: "Cable",
    hasExtractedText: true,
    mockResolvable: true,
    warehouseResolvable: false,
    previewExcerpt:
      "ON 1 OCTOBER 1963, AN AMERICAN MALE SPOKE BROKEN RUSSIAN, IDENTIFIED HIMSELF AS LEE OSWALD, STATED HE HAD BEEN AT SOVEMB ON 28 SEPT AND SPOKEN WITH CONSUL KOSTIKOV.",
    citationNote: "NAID 104-10015-10048 · 3 pages (2022 release set).",
  },
  "fbi-hoover-memo-nov24": {
    id: "fbi-hoover-memo-nov24",
    title: "Memorandum from Director Hoover: Assassination of President Kennedy",
    agency: "FBI",
    date: "1963-11-24",
    dateLabel: "November 24, 1963",
    collectionName: "JFK Assassination Records Collection (RG 65)",
    sourceUrl: "https://catalog.archives.gov/id/124-10055-10001",
    documentType: "Memorandum",
    hasExtractedText: true,
    mockResolvable: true,
    warehouseResolvable: false,
    previewExcerpt:
      "The thing I am concerned about, and so is Mr. Katzenbach, is having something issued so we can convince the public that Oswald is the real assassin.",
    citationNote: "NAID 124-10055-10001 · Released in full (2017–2018 release set).",
  },
  "oswald-marines-service-record": {
    id: "oswald-marines-service-record",
    title: "Lee Harvey Oswald U.S. Marine Corps Service Record Book",
    agency: "Department of Defense",
    date: "1959-09-11",
    dateLabel: "Issued September 11, 1959",
    collectionName: "Official Military Personnel Files (RG 127)",
    sourceUrl: "https://catalog.archives.gov/id/198511",
    documentType: "Textual Record",
    hasExtractedText: true,
    mockResolvable: true,
    warehouseResolvable: false,
    previewExcerpt:
      "OSWALD, LEE H. 1653230. Recruited 24 October 1956, San Diego, California. Trained in aviation electronics (MOS 6741). Assigned MCAS Atsugi, Japan, 12 September 1957.",
    citationNote: "NAID 198511 · 62 pages.",
  },
  "ruby-polygraph-transcript": {
    id: "ruby-polygraph-transcript",
    title: "Jack Ruby Polygraph Examination Transcript",
    agency: "FBI",
    date: "1964-07-18",
    dateLabel: "July 18, 1964",
    collectionName: "JFK Assassination Records Collection (RG 65)",
    sourceUrl: "https://catalog.archives.gov/id/124-10223-10008",
    documentType: "Testimony",
    hasExtractedText: true,
    mockResolvable: true,
    warehouseResolvable: false,
    previewExcerpt:
      "Q: Did you ever know Lee Harvey Oswald before November 22, 1963? A: No. Q: Did you shoot Oswald to silence him? A: No.",
    citationNote: "NAID 124-10223-10008 · Dallas County Jail examination.",
  },
  "marina-oswald-testimony-feb3": {
    id: "marina-oswald-testimony-feb3",
    title: "Testimony of Marina Oswald before the Warren Commission",
    agency: "Warren Commission",
    date: "1964-02-03",
    dateLabel: "February 3, 1964",
    collectionName: "JFK Assassination Records Collection (RG 272)",
    sourceUrl: "https://catalog.archives.gov/id/197323",
    documentType: "Testimony",
    hasExtractedText: true,
    mockResolvable: true,
    warehouseResolvable: false,
    previewExcerpt:
      "Mrs. OSWALD. I did not like the idea of him going to Mexico. He had told me he wanted to go to Cuba. I objected to this trip.",
    citationNote: "NAID 197323 · 203 pages.",
  },
  "dallas-police-fd302-dec3": {
    id: "dallas-police-fd302-dec3",
    title: "FD-302 Interview Report: Dallas Police Department Officer, December 3, 1963",
    agency: "FBI",
    date: "1963-12-03",
    dateLabel: "December 3, 1963",
    collectionName: "JFK Assassination Records Collection (RG 65)",
    sourceUrl: "https://catalog.archives.gov/id/124-10089-10234",
    documentType: "Memorandum",
    hasExtractedText: true,
    mockResolvable: true,
    warehouseResolvable: false,
    previewExcerpt:
      "Officer advised that RUBY was known to frequent Police Headquarters and had, on several occasions, brought sandwiches to officers working the night shift.",
    citationNote: "NAID 124-10089-10234 · Dallas Field Office FD-302.",
  },
  "angleton-memo-ci-routing": {
    id: "angleton-memo-ci-routing",
    title: "Counterintelligence Staff Memorandum on Oswald Routing",
    agency: "CIA",
    date: "1963-10-10",
    dateLabel: "October 10, 1963",
    collectionName: "JFK Assassination Records Collection (RG 263)",
    sourceUrl: "https://catalog.archives.gov/id/104-10067-10012",
    documentType: "Memorandum",
    hasExtractedText: true,
    mockResolvable: true,
    warehouseResolvable: false,
    previewExcerpt:
      "Attached cable from Mexico City station concerns an American male who identified himself as LEE OSWALD, reportedly in contact with Soviet consular officer KOSTIKOV. For CI/SIG review.",
    citationNote: "NAID 104-10067-10012 · Initialed by James J. Angleton.",
  },
  "hsca-acoustics-report": {
    id: "hsca-acoustics-report",
    title: "HSCA Report of the Acoustics Panel",
    agency: "HSCA",
    date: "1979-03-01",
    dateLabel: "March 1979",
    collectionName: "JFK Assassination Records Collection (RG 233)",
    sourceUrl: "https://catalog.archives.gov/id/7582729",
    documentType: "Report",
    hasExtractedText: true,
    mockResolvable: true,
    warehouseResolvable: false,
    previewExcerpt:
      "The acoustics panel concludes, with a probability of 95 percent or better, that there were four shots fired at the Presidential limousine in Dealey Plaza.",
    citationNote: "NAID 7582729 · HSCA Volume VIII.",
  },
  "arrb-oswald-walker": {
    id: "arrb-oswald-walker",
    title: "ARRB Staff Memorandum: Oswald and the Walker Shooting",
    agency: "ARRB",
    date: "1998-03-12",
    dateLabel: "March 12, 1998",
    collectionName: "JFK Assassination Records Collection (RG 541)",
    sourceUrl: "https://catalog.archives.gov/id/180-10110-10009",
    documentType: "Memorandum",
    hasExtractedText: true,
    mockResolvable: true,
    warehouseResolvable: false,
    previewExcerpt:
      "The photographic evidence, including the backyard photographs, the Walker residence reconnaissance photograph, and the note left for Marina Oswald, is reviewed in Part II.",
    citationNote: "NAID 180-10110-10009 · 14 pages.",
  },
  "secret-service-trip-report": {
    id: "secret-service-trip-report",
    title: "U.S. Secret Service Advance Report, Dallas, Texas",
    agency: "Secret Service",
    date: "1963-11-19",
    dateLabel: "November 19, 1963",
    collectionName: "JFK Assassination Records Collection (RG 87)",
    sourceUrl: "https://catalog.archives.gov/id/87671",
    documentType: "Report",
    hasExtractedText: true,
    mockResolvable: true,
    warehouseResolvable: false,
    previewExcerpt:
      "Motorcade will proceed from Love Field via Mockingbird Lane, Lemmon Avenue, Turtle Creek, Cedar Springs, Harwood, Main, Houston and Elm Streets to the Trade Mart.",
    citationNote: "NAID 87671 · Protective Research advance report.",
  },
  "state-dept-oswald-passport": {
    id: "state-dept-oswald-passport",
    title: "Department of State Passport File: Lee Harvey Oswald",
    agency: "Department of State",
    date: "1963-06-25",
    dateLabel: "Reissued June 25, 1963",
    collectionName: "JFK Assassination Records Collection (RG 59)",
    sourceUrl: "https://catalog.archives.gov/id/2110042",
    documentType: "Textual Record",
    hasExtractedText: true,
    mockResolvable: true,
    warehouseResolvable: false,
    previewExcerpt:
      "Passport issued to LEE HARVEY OSWALD on 25 June 1963 at New Orleans, Louisiana. Prior passport surrendered at Moscow, 9 July 1961.",
    citationNote: "NAID 2110042 · 78 pages.",
  },
  "nosenko-debriefing-summary": {
    id: "nosenko-debriefing-summary",
    title: "Summary of Nosenko Debriefing: Soviet KGB Handling of Oswald",
    agency: "CIA",
    date: "1968-02-14",
    dateLabel: "February 14, 1968",
    collectionName: "JFK Assassination Records Collection (RG 263)",
    sourceUrl: "https://catalog.archives.gov/id/104-10185-10144",
    documentType: "Memorandum",
    hasExtractedText: true,
    mockResolvable: true,
    warehouseResolvable: false,
    previewExcerpt:
      "Subject NOSENKO states the KGB had no operational interest in OSWALD during his Minsk residency and did not debrief him in any systematic fashion.",
    citationNote: "NAID 104-10185-10144 · Soviet Russia Division summary.",
  },
  "cuba-project-jmwave": {
    id: "cuba-project-jmwave",
    title: "JMWAVE Station Reporting on Cuban Exile Activity, Fall 1963",
    agency: "CIA",
    date: "1963-11-15",
    dateLabel: "November 15, 1963",
    collectionName: "JFK Assassination Records Collection (RG 263)",
    sourceUrl: "https://catalog.archives.gov/id/104-10172-10002",
    documentType: "Report",
    hasExtractedText: true,
    mockResolvable: true,
    warehouseResolvable: false,
    previewExcerpt:
      "During the reporting period, DRE leadership in Miami maintained contact with their New Orleans delegate, who reported an encounter with a subject named LEE OSWALD in August.",
    citationNote: "NAID 104-10172-10002 · CIA Miami station.",
  },
  "hsca-cia-liaison-file": {
    id: "hsca-cia-liaison-file",
    title: "HSCA – CIA Liaison File, Segregated Collection",
    agency: "HSCA",
    date: "1978-07-10",
    dateLabel: "July 10, 1978",
    collectionName: "JFK Assassination Records Collection (RG 233)",
    sourceUrl: "https://catalog.archives.gov/id/180-10143-10440",
    documentType: "Textual Record",
    hasExtractedText: true,
    mockResolvable: true,
    warehouseResolvable: false,
    previewExcerpt:
      "Staff access to CIA holdings is coordinated through the Office of Legislative Counsel on a need-to-know basis; all notes taken on CIA premises remain classified pending review.",
    citationNote: "NAID 180-10143-10440 · Segregated collection.",
  },
};

function pickDocRefs(
  ids: readonly string[],
): Record<string, DocumentPreviewRef> {
  const out: Record<string, DocumentPreviewRef> = {};
  for (const id of ids) {
    if (Object.hasOwn(JFK_DOCUMENT_REFS, id)) {
      out[id] = JFK_DOCUMENT_REFS[id]!;
    }
  }
  return out;
}

const UPDATED_AT = "2026-12-29";
const ARCHIVAL_SCOPE_NOTE =
  "Neutral archival synthesis built from checked-in record references ($0 live BigQuery). Appearance in a record is not an accusation; competing claims are attributed to their originating inquiries or researchers.";

/**
 * 25 published JFK dossiers:
 * - 11 core MVP topics matching SITEMAP_TOPIC_SLUGS
 * - 14 expanded dossiers matching SITEMAP_EXPANDED_TOPIC_SLUGS (0 seed remaining)
 */
export const JFK_TOPIC_DOSSIERS: ReadonlyArray<TopicDossier<JfkTrackId>> = [
  // ---- 11 Core Topics ----
  {
    slug: "warren-commission",
    title: "Warren Commission",
    eyebrow: "1963 – 1964",
    group: "Investigations",
    status: "published",
    summary:
      "Presidential commission chaired by Chief Justice Earl Warren that produced the first federal report and 26 volumes of hearings.",
    lead:
      "Established seven days after the assassination by Executive Order 11130, the Warren Commission relied primarily on FBI, Secret Service, and CIA investigative submissions rather than its own field staff.",
    scopeNote: ARCHIVAL_SCOPE_NOTE,
    updatedAt: UPDATED_AT,
    relatedTopicSlugs: ["hsca", "fbi", "single-bullet-and-ballistics", "parkland-and-bethesda"],
    relatedEntitySlugs: ["warren-commission", "earl-warren", "specter", "oswald", "marina-oswald"],
    featuredStorySlug: "mexico-city-to-arrb-releases",
    eventIds: [
      "tl-1963-11-29-wc-established",
      "tl-1964-02-03-wc-marina-testimony",
      "tl-1964-04-21-specter-autopsy-depositions",
      "tl-1964-09-24-wc-report",
      "tl-1964-11-23-wc-hearings-published",
    ],
    primaryTrackId: "investigation",
    chapters: [
      {
        id: "wc-mandate-and-agencies",
        number: 1,
        title: "Mandate, Staffing, and Agency Reliance",
        summary: "How Executive Order 11130 structured the inquiry around FBI and CIA inputs.",
        prose: [
          "President Lyndon B. Johnson signed Executive Order 11130 on November 29, 1963 [event:tl-1963-11-29-wc-established], creating the seven-member Commission to evaluate facts surrounding the assassination and the subsequent killing of Lee Harvey Oswald. Earlier that week, FBI Director J. Edgar Hoover recorded his concern about issuing a public finding quickly [doc:fbi-hoover-memo-nov24].",
          "Because the Commission lacked an independent field investigative bureau, staff counsel divided hearings into topic areas and relied on FBI FD-302 reports, CIA memoranda, and Secret Service advance files [doc:wc-report-1964].",
        ],
        keyTakeaways: [
          "Published September 24, 1964 [doc:ps-warren-report], followed by 26 hearing and exhibit volumes.",
          "Later reviews by the Church Committee [doc:ps-church-book-v] and HSCA [doc:hsca-final-report] examined what agencies withheld or delayed.",
        ],
        linkedEventIds: ["tl-1963-11-29-wc-established", "tl-1964-09-24-wc-report"],
        documentIds: ["wc-report-1964", "ps-warren-report", "fbi-hoover-memo-nov24"],
      },
      {
        id: "wc-hearings-and-conclusions",
        number: 2,
        title: "Key Testimony, Exhibits, and Core Findings",
        summary: "Marina Oswald's opening testimony, the single-bullet model, and the 1964 conclusion.",
        prose: [
          "Public hearings opened with Marina Oswald in February 1964 [event:tl-1964-02-03-wc-marina-testimony], covering Oswald's travel plans to Mexico City and objections to the trip [doc:marina-oswald-testimony-feb3]. Assistant counsel Arlen Specter deposed the Bethesda autopsy physicians in April 1964 [event:tl-1964-04-21-specter-autopsy-depositions].",
          "The final report concluded that Oswald acted alone in Dealey Plaza and that Jack Ruby acted independently in the Dallas Police basement [doc:wc-report-1964], drawing upon Ruby's July 1964 polygraph transcript [doc:ruby-polygraph-transcript] and Oswald's Marine Corps service record [doc:oswald-marines-service-record] among thousands of exhibits.",
        ],
        linkedEventIds: ["tl-1964-02-03-wc-marina-testimony", "tl-1964-11-23-wc-hearings-published"],
        documentIds: [
          "marina-oswald-testimony-feb3",
          "ruby-polygraph-transcript",
          "oswald-marines-service-record",
          "wc-report-1964",
        ],
      },
    ],
    openTensions: [
      {
        id: "wc-agency-withholdings",
        title: "Incomplete intelligence-agency disclosures in 1964",
        summary:
          "Subsequent Senate and House committees documented CIA-Mafia plots and routing logs that were not provided to the Commission during its ten-month inquiry.",
        status: "documented",
        documentIds: ["ps-church-book-v", "hsca-final-report"],
      },
    ],
    documentRefs: pickDocRefs([
      "wc-report-1964",
      "ps-warren-report",
      "fbi-hoover-memo-nov24",
      "marina-oswald-testimony-feb3",
      "ruby-polygraph-transcript",
      "oswald-marines-service-record",
      "ps-church-book-v",
      "hsca-final-report",
    ]),
  },
  {
    slug: "hsca",
    title: "House Select Committee on Assassinations",
    eyebrow: "1976 – 1979",
    group: "Investigations",
    status: "published",
    summary:
      "Congressional re-investigation examining acoustic, photographic, medical, and intelligence-liaison records.",
    lead:
      "Created by House Resolution 1540 in September 1976, the HSCA re-evaluated physical evidence and intelligence files with subpoena power and dedicated liaison files.",
    scopeNote: ARCHIVAL_SCOPE_NOTE,
    updatedAt: UPDATED_AT,
    relatedTopicSlugs: ["warren-commission", "acoustic-evidence-hsca", "cia", "conspiracy-hypotheses-matrix"],
    relatedEntitySlugs: ["hsca", "blakey", "cia", "marcello", "trafficante"],
    featuredStorySlug: "mexico-city-to-arrb-releases",
    eventIds: [
      "tl-1976-09-17-hsca-established",
      "tl-1978-12-29-hsca-acoustic",
      "tl-1979-03-29-hsca-report",
      "tl-1982-05-14-nas-ramsey",
    ],
    primaryTrackId: "investigation",
    chapters: [
      {
        id: "hsca-scope-liaison",
        number: 1,
        title: "Mandate and Segregated CIA Liaison",
        summary: "How committee investigators negotiated access to classified holdings.",
        prose: [
          "Following the Church Committee's 1976 report [doc:ps-church-book-v], the House established the HSCA [event:tl-1976-09-17-hsca-established] to review both the Kennedy and King assassinations. Committee access to CIA holdings operated under a dedicated Office of Legislative Counsel liaison agreement [doc:hsca-cia-liaison-file].",
          "The resulting segregated collection remained sealed until the JFK Records Act triggered staged review in the 1990s [doc:ps-arrb-report].",
        ],
        linkedEventIds: ["tl-1976-09-17-hsca-established"],
        documentIds: ["hsca-cia-liaison-file", "ps-church-book-v", "ps-arrb-report"],
      },
      {
        id: "hsca-acoustics-and-conclusion",
        number: 2,
        title: "The Probable Conspiracy Finding and 1982 Review",
        summary: "How the late dictabelt acoustics analysis shaped the March 1979 report.",
        prose: [
          "In December 1978, the Committee announced a tentative acoustic finding based on a Dallas Police dictabelt recording [event:tl-1978-12-29-hsca-acoustic], detailed in Volume VIII [doc:hsca-acoustics-report]. Relying heavily on that assessment, the March 1979 final report concluded Kennedy was 'probably assassinated as a result of a conspiracy' [doc:hsca-final-report] [event:tl-1979-03-29-hsca-report].",
          "At the same time, the Committee found no direct evidence tying the Soviet Union, Cuba, or organized-crime leaders to an order, and a 1982 National Academy of Sciences panel later disputed the dictabelt timing [event:tl-1982-05-14-nas-ramsey].",
        ],
        linkedEventIds: ["tl-1978-12-29-hsca-acoustic", "tl-1979-03-29-hsca-report", "tl-1982-05-14-nas-ramsey"],
        documentIds: ["hsca-acoustics-report", "hsca-final-report"],
      },
    ],
    openTensions: [
      {
        id: "hsca-dictabelt-dispute",
        title: "Dictabelt acoustic findings vs. 1982 NAS/Ramsey Panel",
        summary:
          "Peer-reviewed acoustic analyses continue to contest whether the open-mic impulse spikes occurred simultaneously with the assassination or roughly one minute later.",
        status: "open",
        documentIds: ["hsca-acoustics-report", "hsca-final-report"],
      },
    ],
    documentRefs: pickDocRefs([
      "hsca-final-report",
      "hsca-acoustics-report",
      "hsca-cia-liaison-file",
      "ps-church-book-v",
      "ps-arrb-report",
    ]),
  },
  {
    slug: "mexico-city",
    title: "Mexico City",
    eyebrow: "September – October 1963",
    group: "Places & Events",
    status: "published",
    summary:
      "Oswald's autumn 1963 visit to the Cuban Consulate and Soviet Embassy and the CIA station cables that followed.",
    lead:
      "Between September 27 and October 2, 1963, Lee Harvey Oswald visited Mexico City seeking transit permission toward Cuba. Station cables, counterintelligence routing, and later ARRB releases center on this six-day window.",
    scopeNote: ARCHIVAL_SCOPE_NOTE,
    updatedAt: UPDATED_AT,
    relatedTopicSlugs: ["cia", "cuba", "arrb-releases"],
    relatedEntitySlugs: ["oswald", "cia", "goodpasture", "duran", "win-scott", "kostikov", "jane-roman", "angleton"],
    featuredStorySlug: "mexico-city-to-arrb-releases",
    eventIds: [
      "tl-1963-09-27-oswald-mexico-city",
      "tl-1963-10-04-roman-reads-fbi-report",
      "tl-1963-10-10-roman-signs-cable",
    ],
    primaryTrackId: "operational",
    chapters: [
      {
        id: "mexico-embassy-contacts",
        number: 1,
        title: "Consulate Visits and Station Cable Traffic",
        summary: "What the October 8 station cable recorded about Oswald and Kostikov.",
        prose: [
          "Following his passport reissuance in June 1963 [doc:state-dept-oswald-passport], Oswald traveled to Mexico City in late September [event:tl-1963-09-27-oswald-mexico-city]. On October 8, 1963, the CIA Mexico City station cabled Headquarters reporting an American male identifying himself as Lee Oswald who contacted Soviet consular officer Valery V. Kostikov [doc:mexico-city-cable-oct8].",
          "Marina Oswald later testified before the Warren Commission that she had objected to the Mexico trip when Oswald discussed traveling onward to Cuba [doc:marina-oswald-testimony-feb3].",
        ],
        linkedEventIds: ["tl-1963-09-27-oswald-mexico-city"],
        documentIds: ["state-dept-oswald-passport", "mexico-city-cable-oct8", "marina-oswald-testimony-feb3"],
      },
      {
        id: "mexico-hq-routing",
        number: 2,
        title: "Headquarters Routing and Omitted FBI Reports",
        summary: "The October 4–10, 1963 routing gap documented in declassified memos.",
        prose: [
          "Counterintelligence Staff routing logs show Jane Roman read an FBI report describing Oswald's September 1963 New Orleans activities on October 4 [event:tl-1963-10-04-roman-reads-fbi-report]. Six days later, Roman signed the October 10 Headquarters response cable omitting those intervening FBI submissions [event:tl-1963-10-10-roman-signs-cable]; a companion CI routing memorandum initialed by James J. Angleton logged the underlying Mexico City cable for CI/SIG review [doc:angleton-memo-ci-routing].",
          "Researchers review the discrepancy alongside Oswald's 201 personality file [doc:oswald-201-file-vol1] to distinguish routine bureaucratic compartmentalization from intentional withholding.",
        ],
        linkedEventIds: ["tl-1963-10-04-roman-reads-fbi-report", "tl-1963-10-10-roman-signs-cable"],
        documentIds: ["angleton-memo-ci-routing", "oswald-201-file-vol1"],
      },
    ],
    openTensions: [
      {
        id: "mexico-audio-photo-gaps",
        title: "Missing contemporaneous audio tapes and photographs",
        summary:
          "Archival records note that surveillance tapes and photographic coverage from the period were recycled or misattributed, leaving researchers reliant on written transcripts and cables.",
        status: "open",
        documentIds: ["mexico-city-cable-oct8", "angleton-memo-ci-routing"],
      },
    ],
    documentRefs: pickDocRefs([
      "mexico-city-cable-oct8",
      "angleton-memo-ci-routing",
      "state-dept-oswald-passport",
      "marina-oswald-testimony-feb3",
      "oswald-201-file-vol1",
    ]),
  },
  {
    slug: "cia",
    title: "CIA Records",
    eyebrow: "1959 – 2025",
    group: "Agencies",
    status: "published",
    summary:
      "Agency holdings spanning Oswald's 201 file, Mexico City and JMWAVE traffic, Nosenko debriefings, and CI routing.",
    lead:
      "Released in stages from 1993 through the 2025 Executive Order 14176 waves, CIA records in RG 263 provide the primary paper trail for pre-assassination file handling and counterintelligence reviews.",
    scopeNote: ARCHIVAL_SCOPE_NOTE,
    updatedAt: UPDATED_AT,
    relatedTopicSlugs: ["mexico-city", "cuba", "mob-castro-plots", "arrb-releases"],
    relatedEntitySlugs: ["cia", "angleton", "win-scott", "goodpasture", "jane-roman", "oswald"],
    featuredStorySlug: "mexico-city-to-arrb-releases",
    eventIds: [
      "tl-1959-10-31-oswald-moscow",
      "tl-1963-10-10-roman-signs-cable",
      "tl-1963-11-22-amlash-paris",
      "tl-2025-03-18-release-6a",
    ],
    primaryTrackId: "operational",
    chapters: [
      {
        id: "cia-201-and-moscow",
        number: 1,
        title: "Opening of the 201 File and the Nosenko Review",
        summary: "Tracking Oswald from his 1959 Moscow visit through 1968 KGB debriefings.",
        prose: [
          "Following Oswald's October 1959 appearance at the U.S. Embassy in Moscow [event:tl-1959-10-31-oswald-moscow], the CIA opened a 201 personality file on December 9, 1960 [doc:oswald-201-file-vol1].",
          "Years later, the Agency's Soviet Russia Division summarized defector Yuri Nosenko's statements that the KGB held no operational interest in Oswald during his Minsk residency [doc:nosenko-debriefing-summary], a conclusion hotly debated inside Counterintelligence Staff.",
        ],
        linkedEventIds: ["tl-1959-10-31-oswald-moscow"],
        documentIds: ["oswald-201-file-vol1", "nosenko-debriefing-summary"],
      },
      {
        id: "cia-stations-and-liaison",
        number: 2,
        title: "Station Traffic and Oversight Liaison",
        summary: "Connecting Mexico City, JMWAVE Miami, and later HSCA access rules.",
        prose: [
          "Station traffic from both Mexico City [doc:mexico-city-cable-oct8] and JMWAVE in Miami [doc:cuba-project-jmwave] records references to Oswald before November 22, 1963. Headquarters counterintelligence routing [doc:angleton-memo-ci-routing] later became central to both the Church Committee [doc:ps-church-book-v] and HSCA liaison records [doc:hsca-cia-liaison-file].",
        ],
        linkedEventIds: ["tl-1963-10-10-roman-signs-cable", "tl-1963-11-22-amlash-paris"],
        documentIds: ["mexico-city-cable-oct8", "cuba-project-jmwave", "angleton-memo-ci-routing", "ps-church-book-v", "hsca-cia-liaison-file"],
      },
    ],
    openTensions: [
      {
        id: "cia-redaction-persistence",
        title: "Multi-decade redactions and late unredacted re-releases",
        summary:
          "Many CIA names, cryptonyms, and station operational details remained redacted until the 2022–2025 tranches [event:tl-2025-03-18-release-6a], requiring cross-checking across release editions.",
        status: "partially_resolved",
        documentIds: ["oswald-201-file-vol1", "hsca-cia-liaison-file"],
      },
    ],
    documentRefs: pickDocRefs([
      "oswald-201-file-vol1",
      "nosenko-debriefing-summary",
      "mexico-city-cable-oct8",
      "cuba-project-jmwave",
      "angleton-memo-ci-routing",
      "ps-church-book-v",
      "hsca-cia-liaison-file",
    ]),
  },
  {
    slug: "fbi",
    title: "FBI Records",
    eyebrow: "1959 – 1978",
    group: "Agencies",
    status: "published",
    summary:
      "Bureau files from Headquarters (105-82555) and Dallas Field Office (DL 100-10461), FD-302 interviews, and Ruby inquiries.",
    lead:
      "The FBI served as the primary domestic investigative engine after November 22, 1963, supplying thousands of FD-302 witness interviews alongside Director J. Edgar Hoover's internal policy memoranda.",
    scopeNote: ARCHIVAL_SCOPE_NOTE,
    updatedAt: UPDATED_AT,
    relatedTopicSlugs: ["warren-commission", "ruby-and-dallas-police", "tippit-murder"],
    relatedEntitySlugs: ["fbi", "hoover", "oswald", "ruby"],
    eventIds: ["tl-1962-06-13-oswald-returns", "tl-1963-11-24-ruby-shoots-oswald"],
    primaryTrackId: "investigation",
    chapters: [
      {
        id: "fbi-pre-and-post-dallas",
        number: 1,
        title: "Pre-Assassination Interviews and the November 24 Memo",
        summary: "From Oswald's 1962 return to Hoover's post-shooting posture.",
        prose: [
          "Bureau contact with Lee Harvey Oswald predated Dallas: agents interviewed him upon his June 1962 return from the Soviet Union [event:tl-1962-06-13-oswald-returns].",
          "Hours after Jack Ruby shot Oswald on November 24, 1963 [event:tl-1963-11-24-ruby-shoots-oswald], Director Hoover initialed a memorandum stressing the need to issue findings convincing the public of Oswald's responsibility [doc:fbi-hoover-memo-nov24].",
        ],
        linkedEventIds: ["tl-1962-06-13-oswald-returns", "tl-1963-11-24-ruby-shoots-oswald"],
        documentIds: ["fbi-hoover-memo-nov24"],
      },
      {
        id: "fbi-ruby-fd302",
        number: 2,
        title: "FD-302 Field Reports and Ruby Examination",
        summary: "How Bureau field interviews documented Dallas Police headquarters access.",
        prose: [
          "A December 3, 1963 FD-302 summarized a Dallas Police officer's account of Jack Ruby's familiarity with headquarters personnel [doc:dallas-police-fd302-dec3]. Later, on July 18, 1964, the FBI administered Ruby's requested polygraph examination in the presence of Warren Commission counsel [doc:ruby-polygraph-transcript].",
        ],
        documentIds: ["dallas-police-fd302-dec3", "ruby-polygraph-transcript", "wc-report-1964"],
      },
    ],
    openTensions: [
      {
        id: "fbi-hosty-note",
        title: "Pre-assassination Dallas field office handling",
        summary:
          "Church Committee Book V documented gaps in how internal Bureau memoranda and Dallas field file notes were communicated to the Warren Commission.",
        status: "documented",
        documentIds: ["fbi-hoover-memo-nov24", "ps-church-book-v"],
      },
    ],
    documentRefs: pickDocRefs([
      "fbi-hoover-memo-nov24",
      "dallas-police-fd302-dec3",
      "ruby-polygraph-transcript",
      "wc-report-1964",
      "ps-church-book-v",
    ]),
  },
  {
    slug: "cuba",
    title: "Cuba Operations & Policy",
    eyebrow: "1961 – 1963",
    group: "Places & Events",
    status: "published",
    summary:
      "Bay of Pigs, Cuban Missile Crisis, JMWAVE station reporting, and anti-Castro exile contacts through fall 1963.",
    lead:
      "U.S.–Cuba policy formed the primary operational backdrop of 1961–1963 intelligence files later swept into the JFK Collection under the 1992 Records Act.",
    scopeNote: ARCHIVAL_SCOPE_NOTE,
    updatedAt: UPDATED_AT,
    relatedTopicSlugs: ["cia", "mexico-city", "mob-castro-plots"],
    relatedEntitySlugs: ["cia", "cubela", "trafficante", "oswald"],
    eventIds: [
      "tl-1961-04-17-bay-of-pigs",
      "tl-1962-10-16-cuban-missile-crisis",
      "tl-1963-11-22-amlash-paris",
    ],
    primaryTrackId: "operational",
    chapters: [
      {
        id: "cuba-1961-1962",
        number: 1,
        title: "From Bay of Pigs to the Missile Crisis",
        summary: "How 1961–1962 crises expanded covert reporting lanes.",
        prose: [
          "The April 1961 Bay of Pigs invasion [event:tl-1961-04-17-bay-of-pigs] and October 1962 Cuban Missile Crisis [event:tl-1962-10-16-cuban-missile-crisis] reshaped CIA operations toward Cuba, establishing large Miami station holdings centered at JMWAVE.",
        ],
        linkedEventIds: ["tl-1961-04-17-bay-of-pigs", "tl-1962-10-16-cuban-missile-crisis"],
        documentIds: ["cuba-project-jmwave"],
      },
      {
        id: "cuba-fall-1963",
        number: 2,
        title: "Fall 1963 Exile Contacts and Paris AMLASH Meeting",
        summary: "Exile reporting in New Orleans and concurrent Paris contacts on November 22.",
        prose: [
          "JMWAVE reporting from fall 1963 noted that Miami DRE leadership kept contact with its New Orleans delegate, who reported an August encounter with Lee Oswald [doc:cuba-project-jmwave]. On November 22, 1963, a CIA case officer met Rolando Cubela (AMLASH-1) in Paris, a convergence later cataloged by the Church Committee [doc:ps-church-book-v] [event:tl-1963-11-22-amlash-paris].",
        ],
        linkedEventIds: ["tl-1963-11-22-amlash-paris"],
        documentIds: ["cuba-project-jmwave", "ps-church-book-v"],
      },
    ],
    openTensions: [
      {
        id: "cuba-overlap-interpretation",
        title: "Distinguishing contextual proximity from operational direction",
        summary:
          "Archival records establish overlapping timelines in 1963 but do not establish that Cuban government or exile leadership directed the assassination.",
        status: "documented",
        documentIds: ["cuba-project-jmwave", "hsca-final-report"],
      },
    ],
    documentRefs: pickDocRefs(["cuba-project-jmwave", "ps-church-book-v", "hsca-final-report"]),
  },
  {
    slug: "tippit-murder",
    title: "Tippit Murder & Oak Cliff",
    eyebrow: "November 22, 1963 · 1:15 – 1:50 p.m. CST",
    group: "Places & Events",
    status: "published",
    summary:
      "The Oak Cliff shooting of Officer J. D. Tippit, eyewitness accounts, and the Texas Theatre arrest.",
    lead:
      "Approximately 45 minutes after the Dealey Plaza shots, Dallas Police Officer J. D. Tippit was killed at East 10th Street and Patton Avenue in Oak Cliff, leading directly to the Texas Theatre arrest.",
    scopeNote: ARCHIVAL_SCOPE_NOTE,
    updatedAt: UPDATED_AT,
    relatedTopicSlugs: ["dealey-plaza", "ruby-and-dallas-police", "fbi"],
    relatedEntitySlugs: ["tippit", "oswald", "fbi"],
    featuredStorySlug: "dealey-plaza-1229-1235",
    eventIds: ["tl-1963-11-22-tippit", "tl-1963-11-22-theatre-arrest"],
    primaryTrackId: "operational",
    chapters: [
      {
        id: "tippit-shooting-sequence",
        number: 1,
        title: "Oak Cliff Timeline and Witness Identifications",
        summary: "From Patton Avenue around 1:15 p.m. CST to the police radio call.",
        prose: [
          "Warren Commission findings place the shooting of Officer J. D. Tippit near 1:15 p.m. CST [event:tl-1963-11-22-tippit], citing nine witnesses who identified Oswald in lineups or statements [doc:wc-report-1964].",
          "Within 35 minutes, Dallas Police surrounded and entered the Texas Theatre on West Jefferson Boulevard, arresting Oswald at approximately 1:50 p.m. CST [event:tl-1963-11-22-theatre-arrest].",
        ],
        linkedEventIds: ["tl-1963-11-22-tippit", "tl-1963-11-22-theatre-arrest"],
        documentIds: ["wc-report-1964", "fbi-hoover-memo-nov24"],
      },
      {
        id: "tippit-timing-checks",
        number: 2,
        title: "Timing Offsets and Evidence Chain",
        summary: "Comparing eyewitness clocks against DPD radio broadcasts.",
        prose: [
          "Researchers examine minor discrepancies between initial witness time estimates and the 1:16 p.m. CST radio broadcast, alongside physical shell-casing custody reviewed in later investigative summaries [doc:hsca-final-report].",
        ],
        documentIds: ["wc-report-1964", "hsca-final-report"],
      },
    ],
    openTensions: [
      {
        id: "tippit-clock-variance",
        title: "Witness clock estimates vs. DPD Channel 1 timestamps",
        summary:
          "Early witness statements diverged by several minutes from official radio logs, complicating exact movement-rate reconstructions between North Beckley Avenue and Patton Avenue.",
        status: "partially_resolved",
        documentIds: ["wc-report-1964"],
      },
    ],
    documentRefs: pickDocRefs(["wc-report-1964", "fbi-hoover-memo-nov24", "hsca-final-report"]),
  },
  {
    slug: "dealey-plaza",
    title: "Dealey Plaza",
    eyebrow: "November 22, 1963 · 12:30 p.m. CST",
    group: "Places & Events",
    status: "published",
    summary:
      "Site geometry, published motorcade route, Zapruder frame marks, and competing sightline hypotheses.",
    lead:
      "Dealey Plaza forms the spatial center of the November 22, 1963 assassination. Linking the Secret Service advance route, CE 883/884 survey tables, and Zapruder film timing frames every hypothesis tested on this site.",
    scopeNote: ARCHIVAL_SCOPE_NOTE,
    updatedAt: UPDATED_AT,
    relatedTopicSlugs: [
      "zapruder-and-photography",
      "single-bullet-and-ballistics",
      "acoustic-evidence-hsca",
      "conspiracy-hypotheses-matrix",
    ],
    relatedEntitySlugs: ["oswald", "connally", "zapruder", "warren-commission", "hsca"],
    featuredStorySlug: "dealey-plaza-1229-1235",
    eventIds: [
      "tl-1963-11-18-motorcade-published",
      "tl-1963-11-22-motorcade-departs",
      "tl-1963-11-22-shots-fired",
    ],
    primaryTrackId: "operational",
    chapters: [
      {
        id: "dp-route-and-advance",
        number: 1,
        title: "Published Route and Secret Service Advance",
        summary: "Main, Houston, and Elm Street turn finalized days before November 22.",
        prose: [
          "Dallas newspapers published the motorcade route on November 18–19 [event:tl-1963-11-18-motorcade-published], matching the Secret Service advance report directing cars onto Elm Street past the Texas School Book Depository [doc:secret-service-trip-report].",
          "The motorcade departed Love Field at 11:55 a.m. CST [event:tl-1963-11-22-motorcade-departs] and entered Dealey Plaza shortly before 12:30 p.m. CST [event:tl-1963-11-22-shots-fired].",
        ],
        linkedEventIds: ["tl-1963-11-18-motorcade-published", "tl-1963-11-22-motorcade-departs", "tl-1963-11-22-shots-fired"],
        documentIds: ["secret-service-trip-report", "wc-report-1964"],
      },
      {
        id: "dp-competing-sightlines",
        number: 2,
        title: "Comparing Baseline and Alternate Sightlines",
        summary: "Neutral geometry framing across TSBD, Dal-Tex, and grassy knoll lines.",
        prose: [
          "Commission Exhibit 884 tabulates the southeast sixth-floor TSBD window baseline [doc:wc-report-1964], whereas the HSCA acoustics panel evaluated a possible fourth impulse originating near the grassy knoll [doc:hsca-acoustics-report].",
          "Interactive trajectory presets in the Dealey Plaza trajectory sandbox model both official baseline coordinates and researcher-attributed hypotheses using identical math without endorsing any single claim.",
        ],
        documentIds: ["wc-report-1964", "hsca-acoustics-report", "hsca-final-report"],
      },
    ],
    openTensions: [
      {
        id: "dp-shot-origin-count",
        title: "Shot count, timing cadence, and origin hypotheses",
        summary:
          "Witness directional impressions split between the TSBD corner, the grassy knoll fence, and echoed plaza reflections. Acoustic and visual models remain actively compared.",
        status: "open",
        documentIds: ["wc-report-1964", "hsca-acoustics-report"],
      },
    ],
    documentRefs: pickDocRefs([
      "secret-service-trip-report",
      "wc-report-1964",
      "hsca-acoustics-report",
      "hsca-final-report",
    ]),
  },
  {
    slug: "church-committee",
    title: "Church Committee",
    eyebrow: "1975 – 1976",
    group: "Investigations",
    status: "published",
    summary:
      "Senate Select Committee Book V examining intelligence agency performance and withheld 1963 operational context.",
    lead:
      "Published April 23, 1976, Book V of the Church Committee final report established that intelligence agencies had omitted relevant internal reporting—most notably covert anti-Castro operations—from the Warren Commission's view.",
    scopeNote: ARCHIVAL_SCOPE_NOTE,
    updatedAt: UPDATED_AT,
    relatedTopicSlugs: ["cia", "fbi", "mob-castro-plots", "hsca"],
    relatedEntitySlugs: ["church-committee", "cia", "fbi", "giancana", "trafficante", "roselli"],
    eventIds: ["tl-1975-06-19-giancana-killed", "tl-1976-04-23-church-report"],
    primaryTrackId: "investigation",
    chapters: [
      {
        id: "church-book-v",
        number: 1,
        title: "Book V and Intelligence Agency Performance",
        summary: "Documenting how compartmentalization limited the 1964 inquiry.",
        prose: [
          "Book V [doc:ps-church-book-v] [event:tl-1976-04-23-church-report] reviewed FBI and CIA handling of Oswald pre-assassination files and concluded that neither agency supplied the Warren Commission with complete operational context regarding anti-Castro plots.",
        ],
        linkedEventIds: ["tl-1976-04-23-church-report"],
        documentIds: ["ps-church-book-v", "wc-report-1964"],
      },
      {
        id: "church-witness-deaths",
        number: 2,
        title: "1975 Hearings and Parallel Witness Events",
        summary: "Sam Giancana's 1975 killing and the transition to the HSCA.",
        prose: [
          "Shortly before scheduled testimony on CIA-Mafia plots, Sam Giancana was killed in Illinois [event:tl-1975-06-19-giancana-killed]. Unresolved questions raised by Book V helped drive creation of the HSCA later in 1976 [doc:hsca-final-report].",
        ],
        linkedEventIds: ["tl-1975-06-19-giancana-killed"],
        documentIds: ["ps-church-book-v", "hsca-final-report"],
      },
    ],
    openTensions: [
      {
        id: "church-follow-through",
        title: "Institutional accountability vs. substantive assassination links",
        summary:
          "Book V documented institutional omissions clearly while stating it did not possess direct evidence showing agency involvement in the assassination.",
        status: "documented",
        documentIds: ["ps-church-book-v"],
      },
    ],
    documentRefs: pickDocRefs(["ps-church-book-v", "wc-report-1964", "hsca-final-report"]),
  },
  {
    slug: "arrb-releases",
    title: "ARRB & Release Waves",
    eyebrow: "1992 – 2026",
    group: "Investigations",
    status: "published",
    summary:
      "The 1992 JFK Records Act, ARRB declassification board, and staged NARA releases through 2025–2026.",
    lead:
      "Signed October 26, 1992, the JFK Records Act shifted declassification presumptions toward public disclosure, producing millions of pages across the ARRB era and 2017–2026 National Archives waves.",
    scopeNote: ARCHIVAL_SCOPE_NOTE,
    updatedAt: UPDATED_AT,
    relatedTopicSlugs: ["cia", "mexico-city", "zapruder-and-photography"],
    relatedEntitySlugs: ["arrb", "zapruder", "goodpasture", "cia"],
    featuredStorySlug: "mexico-city-to-arrb-releases",
    eventIds: [
      "tl-1992-10-26-jfk-act",
      "tl-1997-04-24-zapruder-taken",
      "tl-1998-09-30-arrb-report",
      "tl-2017-07-24-release-1",
      "tl-2018-04-26-release-2",
      "tl-2021-12-15-release-3",
      "tl-2022-12-15-release-4",
      "tl-2023-06-27-release-5",
      "tl-2025-01-23-eo-14176",
      "tl-2025-03-18-release-6a",
      "tl-2026-01-30-release-7",
    ],
    primaryTrackId: "release",
    chapters: [
      {
        id: "arrb-statute-and-work",
        number: 1,
        title: "The JFK Records Act and ARRB Review (1992–1998)",
        summary: "Declaring records, acquiring Zapruder, and authoring staff memos.",
        prose: [
          "Public Law 102-526 [event:tl-1992-10-26-jfk-act] created an independent board empowered to review agency postponements. In 1997 the Board designated the original Zapruder film an assassination record [event:tl-1997-04-24-zapruder-taken], and staff produced targeted reviews such as the Walker shooting memorandum [doc:arrb-oswald-walker].",
          "The 1998 ARRB Final Report [doc:ps-arrb-report] [event:tl-1998-09-30-arrb-report] documented transfer of over 4 million pages to NARA.",
        ],
        linkedEventIds: ["tl-1992-10-26-jfk-act", "tl-1997-04-24-zapruder-taken", "tl-1998-09-30-arrb-report"],
        documentIds: ["ps-arrb-report", "arrb-oswald-walker"],
      },
      {
        id: "arrb-modern-waves",
        number: 2,
        title: "2017–2026 National Archives Release Waves",
        summary: "Staged drops covering previously postponed agency records.",
        prose: [
          "Following the 25-year statutory deadline, NARA released waves in 2017–2018 [event:tl-2018-04-26-release-2], December 2021 [event:tl-2021-12-15-release-3], December 2022 [event:tl-2022-12-15-release-4], and June 2023 [event:tl-2023-06-27-release-5].",
          "Executive Order 14176 [event:tl-2025-01-23-eo-14176] led to March 2025 re-releases [event:tl-2025-03-18-release-6a] of records including portions of Oswald's 201 file [doc:oswald-201-file-vol1], followed by a January 2026 drop [event:tl-2026-01-30-release-7] pending manifest ingestion.",
        ],
        linkedEventIds: ["tl-2025-01-23-eo-14176", "tl-2025-03-18-release-6a", "tl-2026-01-30-release-7"],
        documentIds: ["oswald-201-file-vol1", "mexico-city-cable-oct8"],
      },
    ],
    openTensions: [
      {
        id: "arrb-ingestion-lag",
        title: "Tracking unredacted re-releases across duplicate editions",
        summary:
          "Because newer waves frequently re-release earlier RIFs with fewer redactions, edition-by-edition comparison remains essential to avoid double-counting documents.",
        status: "open",
        documentIds: ["ps-arrb-report", "oswald-201-file-vol1"],
      },
    ],
    documentRefs: pickDocRefs([
      "ps-arrb-report",
      "arrb-oswald-walker",
      "oswald-201-file-vol1",
      "mexico-city-cable-oct8",
    ]),
  },
  {
    slug: "mob-castro-plots",
    title: "Organized Crime & Castro Plots",
    eyebrow: "1961 – 1979",
    group: "Investigations",
    status: "published",
    summary:
      "Documented CIA-Mafia plots targeting Fidel Castro and how Church and HSCA committees weighed organized-crime hypotheses.",
    lead:
      "Declassified files establish that CIA intermediaries met organized-crime figures including Sam Giancana, Santo Trafficante Jr., and Johnny Roselli in efforts targeting Fidel Castro. Both the Church Committee and HSCA examined whether those contacts intersected with Dallas.",
    scopeNote: ARCHIVAL_SCOPE_NOTE,
    updatedAt: UPDATED_AT,
    relatedTopicSlugs: ["church-committee", "cuba", "cia", "conspiracy-hypotheses-matrix"],
    relatedEntitySlugs: ["marcello", "trafficante", "giancana", "roselli", "cia", "hsca"],
    eventIds: [
      "tl-1961-03-12-fontainebleau-meeting",
      "tl-1975-06-19-giancana-killed",
      "tl-1976-04-23-church-report",
      "tl-1979-03-29-hsca-report",
    ],
    primaryTrackId: "operational",
    chapters: [
      {
        id: "mob-fontainebleau",
        number: 1,
        title: "The Fontainebleau Meeting and Church Committee Disclosures",
        summary: "What the 1961 Miami Beach meeting established in official files.",
        prose: [
          "Church Committee investigators documented the March 12, 1961 Fontainebleau Hotel meeting in Miami Beach involving CIA operatives and organized-crime figures [event:tl-1961-03-12-fontainebleau-meeting] [doc:ps-church-book-v].",
          "Those plots remained undisclosed to the Warren Commission in 1964, forming a core oversight finding twelve years later.",
        ],
        linkedEventIds: ["tl-1961-03-12-fontainebleau-meeting"],
        documentIds: ["ps-church-book-v", "wc-report-1964"],
      },
      {
        id: "mob-hsca-assessment",
        number: 2,
        title: "HSCA's Motive, Means, and Opportunity Distinction",
        summary: "How the 1979 report weighed circumstantial evidence without claiming direct proof.",
        prose: [
          "In 1979, the HSCA stated that Carlos Marcello and Santo Trafficante Jr. had motive, means, and opportunity to be involved, while explicitly concluding that it found no direct evidence tying either figure or any organized-crime syndicate to an assassination order [doc:hsca-final-report] [event:tl-1979-03-29-hsca-report].",
        ],
        linkedEventIds: ["tl-1979-03-29-hsca-report"],
        documentIds: ["hsca-final-report", "ps-church-book-v"],
      },
    ],
    openTensions: [
      {
        id: "mob-evidence-gap",
        title: "Absence of documentary order vs. documented contacts",
        summary:
          "Archival sources document anti-Castro plots and later witness killings, while lacking primary documentary evidence connecting organized-crime leadership to Dealey Plaza.",
        status: "open",
        documentIds: ["hsca-final-report", "ps-church-book-v"],
      },
    ],
    documentRefs: pickDocRefs(["ps-church-book-v", "wc-report-1964", "hsca-final-report"]),
  },

  // ---- 6 Newly Published Expanded Dossiers ----
  {
    slug: "parkland-and-bethesda",
    title: "Parkland & Bethesda Medical Record",
    eyebrow: "November 22, 1963 – 1998",
    group: "Forensics & Evidence",
    status: "published",
    summary:
      "Comparison of Parkland emergency treatment notes, Bethesda autopsy protocols, the Clark Panel, and ARRB medical depositions.",
    lead:
      "Medical documentation spans two institutions—Parkland Memorial Hospital in Dallas and Bethesda Naval Hospital in Maryland—plus decades of subsequent review panels evaluating wound observations, X-rays, and chain of custody.",
    scopeNote: ARCHIVAL_SCOPE_NOTE,
    updatedAt: UPDATED_AT,
    relatedTopicSlugs: ["single-bullet-and-ballistics", "warren-commission", "arrb-releases"],
    relatedEntitySlugs: ["specter", "warren-commission", "connally", "arrb"],
    featuredStorySlug: "dealey-plaza-1229-1235",
    eventIds: [
      "tl-1963-11-22-parkland-1pm",
      "tl-1964-04-21-specter-autopsy-depositions",
      "tl-1968-01-01-clark-panel",
      "tl-1998-09-30-arrb-report",
    ],
    primaryTrackId: "investigation",
    chapters: [
      {
        id: "medical-two-sites",
        number: 1,
        title: "Trauma Room 1 and the Bethesda Autopsy",
        summary: "How lifesaving emergency care preceded the formal forensic examination.",
        prose: [
          "President Kennedy was pronounced dead at Parkland Memorial Hospital at 1:00 p.m. CST [event:tl-1963-11-22-parkland-1pm]. Emergency physicians focused on airway stabilization via tracheostomy before the body was moved to Bethesda Naval Hospital.",
          "In April 1964, Warren Commission assistant counsel Arlen Specter deposed the Bethesda pathologists regarding wound locations and autopsy notes [event:tl-1964-04-21-specter-autopsy-depositions] [doc:wc-report-1964].",
        ],
        linkedEventIds: ["tl-1963-11-22-parkland-1pm", "tl-1964-04-21-specter-autopsy-depositions"],
        documentIds: ["wc-report-1964"],
      },
      {
        id: "medical-panels-arrb",
        number: 2,
        title: "Clark Panel, HSCA, and ARRB Depositions",
        summary: "Re-examining photographs, radiographs, and contemporaneous notes.",
        prose: [
          "The 1968 Clark Panel [event:tl-1968-01-01-clark-panel] and later HSCA forensic pathology panel reviewed the original autopsy photographs and X-rays, generally concurring with rear-entry conclusions while noting procedural deficiencies [doc:hsca-final-report].",
          "During the 1990s, the ARRB conducted additional medical witness depositions and documented missing original records in its final report [doc:ps-arrb-report] [event:tl-1998-09-30-arrb-report].",
        ],
        linkedEventIds: ["tl-1968-01-01-clark-panel", "tl-1998-09-30-arrb-report"],
        documentIds: ["hsca-final-report", "ps-arrb-report"],
      },
    ],
    openTensions: [
      {
        id: "medical-neck-wound-notes",
        title: "Emergency descriptions vs. post-autopsy classification",
        summary:
          "Several initial Parkland notes described the anterior throat wound as an entrance or did not inspect the back wound during resuscitation; Bethesda pathologists later classified it as an exit wound after examining radiographs.",
        status: "open",
        documentIds: ["wc-report-1964", "ps-arrb-report"],
      },
    ],
    documentRefs: pickDocRefs(["wc-report-1964", "hsca-final-report", "ps-arrb-report"]),
  },
  {
    slug: "zapruder-and-photography",
    title: "Zapruder Film & Photography",
    eyebrow: "1963 – 1998",
    group: "Forensics & Evidence",
    status: "published",
    summary:
      "The 8mm Zapruder film, CE 884 frame timing, Altgens/Moorman/Nix imagery, and the 1997 ARRB acquisition.",
    lead:
      "Amateur motion pictures and still photographs from Dealey Plaza provide the primary visual clock for reconstructing motorcade positions at nominal 18.3 frames per second.",
    scopeNote: ARCHIVAL_SCOPE_NOTE,
    updatedAt: UPDATED_AT,
    relatedTopicSlugs: ["dealey-plaza", "single-bullet-and-ballistics", "arrb-releases"],
    relatedEntitySlugs: ["zapruder", "arrb", "warren-commission"],
    featuredStorySlug: "dealey-plaza-1229-1235",
    eventIds: [
      "tl-1963-11-22-shots-fired",
      "tl-1963-11-23-backyard-photos",
      "tl-1997-04-24-zapruder-taken",
    ],
    primaryTrackId: "release",
    chapters: [
      {
        id: "zp-timing-clock",
        number: 1,
        title: "Frame Timing and CE 884 Coordinates",
        summary: "Using Z225 and Z313 station tabulations cautiously as navigation aids.",
        prose: [
          "Commission Exhibit 884 [doc:wc-report-1964] maps selected Zapruder frames—including Z225 and Z313—against distance and depression readings from the southeast sixth-floor TSBD bay [event:tl-1963-11-22-shots-fired].",
          "Because the film captures Elm Street at a nominal frame rate rather than a calibrated laboratory clock, researchers note uncertainty bands when converting frame deltas into elapsed seconds.",
        ],
        linkedEventIds: ["tl-1963-11-22-shots-fired"],
        documentIds: ["wc-report-1964"],
      },
      {
        id: "zp-arrb-acquisition",
        number: 2,
        title: "Photographic Authentication and 1997 Federal Acquisition",
        summary: "From CE-133 backyard photo reviews to acquiring the original 8mm reel.",
        prose: [
          "Alongside Dealey Plaza footage, investigators reviewed the CE-133 backyard photographs identified by Marina Oswald on November 23, 1963 [event:tl-1963-11-23-backyard-photos] and reassessed in ARRB staff work [doc:arrb-oswald-walker].",
          "On April 24, 1997, the ARRB formally declared the original Zapruder film an assassination record [event:tl-1997-04-24-zapruder-taken] [doc:ps-arrb-report].",
        ],
        linkedEventIds: ["tl-1963-11-23-backyard-photos", "tl-1997-04-24-zapruder-taken"],
        documentIds: ["arrb-oswald-walker", "ps-arrb-report"],
      },
    ],
    openTensions: [
      {
        id: "zp-frame-rate-and-reaction",
        title: "Camera speed variance and neuromuscular reaction windows",
        summary:
          "Analyses disagree over minor spring-drive speed fluctuations and exact reaction frames separating Z210–Z225 and subsequent shots.",
        status: "open",
        documentIds: ["wc-report-1964", "ps-arrb-report"],
      },
    ],
    documentRefs: pickDocRefs(["wc-report-1964", "arrb-oswald-walker", "ps-arrb-report"]),
  },
  {
    slug: "single-bullet-and-ballistics",
    title: "Single-Bullet Model & Ballistics",
    eyebrow: "1964 – 1979",
    group: "Forensics & Evidence",
    status: "published",
    summary:
      "Warren Commission Chapter III, Arlen Specter's single-bullet hypothesis, CE 399 custody, and competing trajectory angles.",
    lead:
      "Whether a single 6.5mm bullet could account for wounds to both President Kennedy and Governor Connally remains one of the central analytical comparisons between the Warren Commission Report and critical reconstructions.",
    scopeNote: ARCHIVAL_SCOPE_NOTE,
    updatedAt: UPDATED_AT,
    relatedTopicSlugs: ["parkland-and-bethesda", "dealey-plaza", "warren-commission", "conspiracy-hypotheses-matrix"],
    relatedEntitySlugs: ["specter", "connally", "warren-commission", "hsca"],
    featuredStorySlug: "dealey-plaza-1229-1235",
    eventIds: [
      "tl-1963-11-22-shots-fired",
      "tl-1964-04-21-specter-autopsy-depositions",
      "tl-1964-09-24-wc-report",
    ],
    primaryTrackId: "investigation",
    chapters: [
      {
        id: "sbm-origin",
        number: 1,
        title: "Origin of the Single-Bullet Conclusion",
        summary: "How timing constraints led Commission staff to test a shared trajectory.",
        prose: [
          "Following the April 1964 autopsy depositions [event:tl-1964-04-21-specter-autopsy-depositions], assistant counsel Arlen Specter drafted the Chapter III reconstruction linking the President's upper-back and throat wounds to Governor Connally's injuries [doc:wc-report-1964] [event:tl-1964-09-24-wc-report].",
          "The HSCA later evaluated jump-seat geometry using Zapruder film positions and broadly supported a modified single-bullet path around Z190–Z225 [doc:hsca-final-report].",
        ],
        linkedEventIds: ["tl-1964-04-21-specter-autopsy-depositions", "tl-1964-09-24-wc-report"],
        documentIds: ["wc-report-1964", "hsca-final-report"],
      },
      {
        id: "sbm-custody-and-angles",
        number: 2,
        title: "Exhibit Custody and Geometric Uncertainty",
        summary: "Reviewing CE 399 recovery notes alongside angular tolerance cones.",
        prose: [
          "Critics of the model question the condition of Exhibit CE 399, its Parkland stretcher chain of custody, and exact seating alignment [event:tl-1963-11-22-shots-fired]. The Dealey Plaza trajectory sandbox displays uncertainty cones around CE 884 tabulations so assumptions remain visible.",
        ],
        linkedEventIds: ["tl-1963-11-22-shots-fired"],
        documentIds: ["wc-report-1964", "ps-arrb-report"],
      },
    ],
    openTensions: [
      {
        id: "sbm-seat-alignment",
        title: "Jump-seat geometry and bullet-fragment mass debates",
        summary:
          "Independent engineers and forensic critics continue to publish differing 3D reconstructions of Connally's torso rotation and wrist-fragment weight.",
        status: "open",
        documentIds: ["wc-report-1964", "hsca-final-report"],
      },
    ],
    documentRefs: pickDocRefs(["wc-report-1964", "hsca-final-report", "ps-arrb-report"]),
  },
  {
    slug: "acoustic-evidence-hsca",
    title: "Acoustic Evidence & Dictabelt",
    eyebrow: "1978 – 1988",
    group: "Forensics & Evidence",
    status: "published",
    summary:
      "The Dallas Police dictabelt analysis, HSCA Volume VIII panel report, and the 1982 NAS/Ramsey rebuttal.",
    lead:
      "The HSCA's 'probable conspiracy' conclusion rested chiefly on acoustic impulse analysis of a Dallas Police Channel 1 dictabelt recording—a finding challenged four years later by the National Academy of Sciences.",
    scopeNote: ARCHIVAL_SCOPE_NOTE,
    updatedAt: UPDATED_AT,
    relatedTopicSlugs: ["hsca", "dealey-plaza", "conspiracy-hypotheses-matrix"],
    relatedEntitySlugs: ["hsca", "blakey"],
    featuredStorySlug: "dealey-plaza-1229-1235",
    eventIds: [
      "tl-1978-12-29-hsca-acoustic",
      "tl-1979-03-29-hsca-report",
      "tl-1982-05-14-nas-ramsey",
    ],
    primaryTrackId: "investigation",
    chapters: [
      {
        id: "ac-hsca-panel",
        number: 1,
        title: "HSCA Volume VIII Acoustic Finding",
        summary: "How impulse echoes were modeled against a Dealey Plaza test firing.",
        prose: [
          "On December 29, 1978, the HSCA announced tentative results from Bolt Beranek and Newman and Queens College analysts evaluating a stuck motorcycle microphone on DPD Channel 1 [event:tl-1978-12-29-hsca-acoustic].",
          "The published Volume VIII panel report estimated a 95 percent probability of four shots, including one from the grassy knoll [doc:hsca-acoustics-report], directly informing the Committee's 1979 final conclusion [doc:hsca-final-report] [event:tl-1979-03-29-hsca-report].",
        ],
        linkedEventIds: ["tl-1978-12-29-hsca-acoustic", "tl-1979-03-29-hsca-report"],
        documentIds: ["hsca-acoustics-report", "hsca-final-report"],
      },
      {
        id: "ac-ramsey-rebuttal",
        number: 2,
        title: "The 1982 NAS/Ramsey Panel Review",
        summary: "Crosstalk timing from Channel 2 and why DOJ declined to reopen.",
        prose: [
          "Chaired by physicist Norman Ramsey, the 1982 National Academy of Sciences committee concluded that cross-talk from Sheriff Decker's 'Hold everything secure' broadcast placed the disputed impulses roughly one minute after the assassination [event:tl-1982-05-14-nas-ramsey].",
          "Subsequent peer-reviewed papers have revisited the crosstalk calibration without producing unanimous scientific consensus.",
        ],
        linkedEventIds: ["tl-1982-05-14-nas-ramsey"],
        documentIds: ["hsca-acoustics-report"],
      },
    ],
    openTensions: [
      {
        id: "ac-crosstalk-debate",
        title: "Timing synchronization between DPD Channel 1 and Channel 2",
        summary:
          "The evidentiary weight of the dictabelt turns on whether overlaid radio phrases represent real-time recording or playback artifacts.",
        status: "open",
        documentIds: ["hsca-acoustics-report", "hsca-final-report"],
      },
    ],
    documentRefs: pickDocRefs(["hsca-acoustics-report", "hsca-final-report"]),
  },
  {
    slug: "ruby-and-dallas-police",
    title: "Jack Ruby & Dallas Police",
    eyebrow: "November 22, 1963 – 1967",
    group: "Places & Events",
    status: "published",
    summary:
      "Jack Ruby's headquarters access, the November 24 basement transfer shooting, FBI FD-302 interviews, and Ruby's 1964 polygraph.",
    lead:
      "When Jack Ruby shot Lee Harvey Oswald on live television at 11:21 a.m. CST on November 24, 1963, he ended any prospect of a criminal trial and opened enduring scrutiny of Dallas Police security and Ruby's associations.",
    scopeNote: ARCHIVAL_SCOPE_NOTE,
    updatedAt: UPDATED_AT,
    relatedTopicSlugs: ["fbi", "tippit-murder", "warren-commission", "mob-castro-plots"],
    relatedEntitySlugs: ["ruby", "oswald", "fbi", "hoover", "warren-commission"],
    featuredStorySlug: "dealey-plaza-1229-1235",
    eventIds: [
      "tl-1963-11-22-theatre-arrest",
      "tl-1963-11-24-ruby-shoots-oswald",
      "tl-1963-11-24-oswald-dies",
      "tl-1967-01-03-ruby-dies",
    ],
    primaryTrackId: "death",
    chapters: [
      {
        id: "ruby-basement-shooting",
        number: 1,
        title: "Custody, Transfer Delay, and the Basement Shooting",
        summary: "From Texas Theatre arrest to the 11:21 a.m. CST transfer.",
        prose: [
          "Following Oswald's arrest at the Texas Theatre [event:tl-1963-11-22-theatre-arrest], Dallas Police held him in headquarters amidst crowded press corridors. During the delayed Sunday transfer, Jack Ruby entered the basement and shot Oswald at 11:21 a.m. CST [event:tl-1963-11-24-ruby-shoots-oswald].",
          "Oswald died at Parkland Hospital less than two hours later [event:tl-1963-11-24-oswald-dies], prompting Director Hoover's memorandum emphasizing public issuance of investigative conclusions [doc:fbi-hoover-memo-nov24].",
        ],
        linkedEventIds: ["tl-1963-11-22-theatre-arrest", "tl-1963-11-24-ruby-shoots-oswald", "tl-1963-11-24-oswald-dies"],
        documentIds: ["fbi-hoover-memo-nov24", "wc-report-1964"],
      },
      {
        id: "ruby-interviews-polygraph",
        number: 2,
        title: "FD-302 Statements, Polygraph, and Reversed Conviction",
        summary: "What Ruby told federal examiners and how his legal case ended.",
        prose: [
          "FBI FD-302 interviews noted Ruby's regular presence at Dallas Police headquarters [doc:dallas-police-fd302-dec3]. On July 18, 1964, Ruby underwent a requested polygraph examination denying prior acquaintance with Oswald [doc:ruby-polygraph-transcript].",
          "After the Texas Court of Criminal Appeals reversed his conviction, Ruby died at Parkland Hospital in January 1967 awaiting retrial [event:tl-1967-01-03-ruby-dies].",
        ],
        linkedEventIds: ["tl-1967-01-03-ruby-dies"],
        documentIds: ["dallas-police-fd302-dec3", "ruby-polygraph-transcript"],
      },
    ],
    openTensions: [
      {
        id: "ruby-entry-timing",
        title: "Basement ramp access and pre-shooting timeline",
        summary:
          "Witness statements diverge on exactly when Ruby reached the Main Street ramp relative to Western Union timestamps and police repositioning.",
        status: "partially_resolved",
        documentIds: ["dallas-police-fd302-dec3", "ruby-polygraph-transcript"],
      },
    ],
    documentRefs: pickDocRefs([
      "fbi-hoover-memo-nov24",
      "dallas-police-fd302-dec3",
      "ruby-polygraph-transcript",
      "wc-report-1964",
    ]),
  },
  {
    slug: "conspiracy-hypotheses-matrix",
    title: "Competing Hypotheses Matrix",
    eyebrow: "Comparative Index · 1964 – 2026",
    group: "Forensics & Evidence",
    status: "published",
    summary:
      "Neutral side-by-side matrix cataloging the official lone-gunman baseline alongside researcher-attributed alternate models.",
    lead:
      "Rather than asserting a single verdict, this dossier catalogs the major historical and geometric hypotheses referenced across official inquiries and the Dealey Plaza trajectory sandbox, stating each hypothesis's primary source base and unresolved evidentiary gaps.",
    scopeNote: ARCHIVAL_SCOPE_NOTE,
    updatedAt: UPDATED_AT,
    relatedTopicSlugs: [
      "warren-commission",
      "hsca",
      "mob-castro-plots",
      "dealey-plaza",
      "acoustic-evidence-hsca",
    ],
    relatedEntitySlugs: ["warren-commission", "hsca", "oswald", "marcello", "trafficante", "cia"],
    featuredStorySlug: "dealey-plaza-1229-1235",
    eventIds: ["tl-1964-09-24-wc-report", "tl-1979-03-29-hsca-report", "tl-1982-05-14-nas-ramsey"],
    primaryTrackId: "investigation",
    chapters: [
      {
        id: "matrix-official-inquiries",
        number: 1,
        title: "Official Federal Findings Side by Side",
        summary: "Comparing the 1964 Warren Commission, 1976 Church Book V, and 1979 HSCA.",
        prose: [
          "The 1964 Warren Commission [doc:wc-report-1964] [event:tl-1964-09-24-wc-report] found no evidence of conspiracy. The 1976 Church Committee [doc:ps-church-book-v] documented intelligence-agency omissions without alleging agency orchestration.",
          "The 1979 HSCA [doc:hsca-final-report] [event:tl-1979-03-29-hsca-report] reached a 'probable conspiracy' finding grounded in the dictabelt report [doc:hsca-acoustics-report], later contested by the 1982 NAS panel [event:tl-1982-05-14-nas-ramsey].",
        ],
        linkedEventIds: ["tl-1964-09-24-wc-report", "tl-1979-03-29-hsca-report", "tl-1982-05-14-nas-ramsey"],
        documentIds: ["wc-report-1964", "ps-church-book-v", "hsca-final-report", "hsca-acoustics-report"],
      },
      {
        id: "matrix-trajectory-bundles",
        number: 2,
        title: "Attributed Dealey Plaza Trajectory Bundles",
        summary: "How competing geometric models map to the Dealey Plaza trajectory sandbox.",
        prose: [
          "The site's trajectory sandbox compares four attributed bundles using identical math: official-baseline (TSBD 6th-floor SE window), files-outfit (James Files knoll fence + Dal-Tex 2nd floor), fiester-plumlee (South Knoll + Dal-Tex + TSBD SE), and three-team-crossfire (TSBD SE + Dal-Tex + County Records roof + knoll fence).",
          "Inclusion in the matrix documents what a researcher or committee proposed; it does not validate uncorroborated claims or replace primary archival documents.",
        ],
        documentIds: ["wc-report-1964", "hsca-final-report"],
      },
    ],
    openTensions: [
      {
        id: "matrix-attribution-standard",
        title: "Separating corroborated records from post-hoc memoirs",
        summary:
          "Many alternate shooter accounts rely on late interviews or memoirs rather than contemporaneous 1963 records, requiring explicit source-tier labeling.",
        status: "documented",
        documentIds: ["wc-report-1964", "hsca-final-report", "ps-arrb-report"],
      },
    ],
    documentRefs: pickDocRefs([
      "wc-report-1964",
      "ps-church-book-v",
      "hsca-final-report",
      "hsca-acoustics-report",
      "ps-arrb-report",
    ]),
  },
  // ---- 8 Newly Promoted Dossiers (formerly seed topics) ----
  {
    slug: "oswald-defection-ussr",
    title: "Oswald Defection & USSR Residency",
    eyebrow: "1956 – 1968",
    group: "Biography & Travel",
    status: "published",
    summary:
      "Oswald's Marine Corps background, October 1959 Moscow embassy appearance, Minsk factory residency, State Department passport file, and June 1962 return.",
    lead:
      "Federal files spanning 1956 through 1968 trace Lee Harvey Oswald from Marine Corps aviation electronics training to his Moscow embassy statement, two-and-a-half years in Minsk, repatriation with Marina Oswald, and later counterintelligence debriefings.",
    scopeNote: ARCHIVAL_SCOPE_NOTE,
    updatedAt: UPDATED_AT,
    relatedTopicSlugs: ["cia", "cia-201-file-history", "fbi", "mexico-city"],
    relatedEntitySlugs: ["oswald", "marina-oswald", "cia", "fbi", "de-mohrenschildt"],
    featuredStorySlug: "oswald-1959-minsk-to-new-orleans-1963",
    eventIds: [
      "tl-1956-10-24-oswald-enlists",
      "tl-1959-10-31-oswald-moscow",
      "tl-1962-06-13-oswald-returns",
    ],
    primaryTrackId: "biographical",
    chapters: [
      {
        id: "ussr-marine-and-moscow",
        number: 1,
        title: "Marine Corps Background and Moscow Embassy Appearance",
        summary: "Tracking service record MOS 6741 through the October 31, 1959 consular visit.",
        prose: [
          "Lee Harvey Oswald enlisted in the U.S. Marine Corps in October 1956 [event:tl-1956-10-24-oswald-enlists]. His service record book logs service number 1653230, aviation electronics training under MOS 6741, and assignment to MCAS Atsugi, Japan, before his September 1959 separation [doc:oswald-marines-service-record].",
          "Weeks later, on October 31, 1959, Oswald appeared at the U.S. Embassy in Moscow and stated his intent to renounce U.S. citizenship [event:tl-1959-10-31-oswald-moscow]. Department of State passport records document the surrender of his prior passport in Moscow on July 9, 1961 [doc:state-dept-oswald-passport].",
        ],
        keyTakeaways: [
          "Military personnel files establish timeline and technical rating without indicating intelligence recruitment [doc:oswald-marines-service-record].",
          "Consular and passport records provide the primary dated anchor for the Moscow stay and repatriation correspondence [doc:state-dept-oswald-passport].",
        ],
        linkedEventIds: ["tl-1956-10-24-oswald-enlists", "tl-1959-10-31-oswald-moscow"],
        documentIds: ["oswald-marines-service-record", "state-dept-oswald-passport"],
      },
      {
        id: "ussr-minsk-and-return",
        number: 2,
        title: "Minsk Residency, Marriage, and June 1962 Return",
        summary:
          "Work at the Gorizont factory, marriage to Marina Prusakova, June 13–14 return, and June 26, 1962 Fort Worth FBI interview.",
        prose: [
          "Allowed to reside in the Belorussian SSR, Oswald worked at the Gorizont radio and television factory in Minsk and married Marina Nikolaevna Prusakova in April 1961. The family departed Europe, arrived in New York on June 13, 1962 [event:tl-1962-06-13-oswald-returns], reached Fort Worth on June 14, and Oswald underwent his first post-return FBI interview there on June 26, 1962 [doc:wc-report-1964].",
          "State Department files show a replacement passport was subsequently issued to Oswald on June 25, 1963, in New Orleans [doc:state-dept-oswald-passport]. Marina Oswald's February 1964 testimony later addressed the couple's post-return plans and her objections to foreign travel toward Cuba [doc:marina-oswald-testimony-feb3].",
        ],
        keyTakeaways: [
          "Repatriation documentation pairs State Department passport logs with the Warren Commission record of the June 13 New York arrival, June 14 Fort Worth arrival, and June 26, 1962 Fort Worth FBI interview [doc:state-dept-oswald-passport] [doc:wc-report-1964].",
          "Sworn Warren Commission testimony supplies domestic context that supplements consular and intelligence files [doc:marina-oswald-testimony-feb3].",
        ],
        linkedEventIds: ["tl-1962-06-13-oswald-returns"],
        documentIds: ["state-dept-oswald-passport", "marina-oswald-testimony-feb3", "wc-report-1964"],
      },
      {
        id: "ussr-nosenko-and-ci",
        number: 3,
        title: "Counterintelligence Intake and the Nosenko Debriefing",
        summary: "The December 1960 CIA 201 file opening and 1968 KGB handling summary.",
        prose: [
          "Following press coverage of the Moscow defection statement, the CIA opened Volume I of Oswald's 201 personality file on December 9, 1960 [doc:oswald-201-file-vol1], consolidating intake memoranda and Office of Security routing sheets.",
          "In a February 1968 Soviet Russia Division summary, CIA analysts recorded defector Yuri Nosenko's account stating the KGB held no operational interest in Oswald during his Minsk residency and conducted no systematic debriefing [doc:nosenko-debriefing-summary]. Later Senate oversight reviewed how Cold War counterintelligence debates shaped agency reporting [doc:ps-church-book-v].",
        ],
        keyTakeaways: [
          "The 201 file opening lagged the October 1959 Moscow embassy appearance by more than thirteen months [doc:oswald-201-file-vol1].",
          "Debriefing summaries capture reported KGB posture as interpreted inside CIA divisions rather than direct Soviet archives [doc:nosenko-debriefing-summary].",
        ],
        linkedEventIds: ["tl-1959-10-31-oswald-moscow"],
        documentIds: ["oswald-201-file-vol1", "nosenko-debriefing-summary", "ps-church-book-v"],
      },
    ],
    openTensions: [
      {
        id: "ussr-kgb-interest-dispute",
        title: "Internal CIA dispute over Nosenko's KGB assessment",
        summary:
          "Counterintelligence officers and Soviet Russia Division reviewers disagreed for years over whether Yuri Nosenko's statements accurately reflected KGB non-interest in Minsk [doc:nosenko-debriefing-summary].",
        status: "open",
        documentIds: ["nosenko-debriefing-summary", "oswald-201-file-vol1"],
      },
      {
        id: "ussr-passport-reissuance-review",
        title: "Consular repatriation handling vs. Cold War policy scrutiny",
        summary:
          "Archival reviewers compare standard 1961–1963 passport procedures against later questions raised over the speed of Oswald's return documentation and June 1963 reissuance [doc:state-dept-oswald-passport].",
        status: "documented",
        documentIds: ["state-dept-oswald-passport", "wc-report-1964"],
      },
      {
        id: "ussr-radar-training-context",
        title: "Technical scope of MCAS Atsugi radar training",
        summary:
          "Researchers weigh Oswald's MOS 6741 service record entries [doc:oswald-marines-service-record] against varying post-assassination claims about the sensitivity of material he observed in Japan.",
        status: "partially_resolved",
        documentIds: ["oswald-marines-service-record", "wc-report-1964"],
      },
    ],
    documentRefs: pickDocRefs([
      "oswald-marines-service-record",
      "state-dept-oswald-passport",
      "oswald-201-file-vol1",
      "nosenko-debriefing-summary",
      "marina-oswald-testimony-feb3",
      "wc-report-1964",
      "ps-church-book-v",
    ]),
  },
  {
    slug: "new-orleans-1963",
    title: "New Orleans, Summer 1963",
    eyebrow: "April – September 1963",
    group: "Biography & Travel",
    status: "published",
    summary:
      "Passport reissuance, 544 Camp Street leafleting, JMWAVE exile reporting, October CIA routing gaps, and later Garrison investigation files.",
    lead:
      "Between April and September 1963, Lee Harvey Oswald lived and worked in New Orleans, generating passport, police, FBI, and Cuban-exile reports that later intersected with Mexico City cables and New Orleans District Attorney Jim Garrison's 1967–1969 prosecution.",
    scopeNote: ARCHIVAL_SCOPE_NOTE,
    updatedAt: UPDATED_AT,
    relatedTopicSlugs: ["fair-play-for-cuba", "cuba", "fbi", "mexico-city", "mob-castro-plots"],
    relatedEntitySlugs: ["oswald", "garrison", "clay-shaw", "marcello", "cia", "fbi", "jane-roman"],
    featuredStorySlug: "oswald-1959-minsk-to-new-orleans-1963",
    eventIds: [
      "tl-1963-09-27-oswald-mexico-city",
      "tl-1963-10-04-roman-reads-fbi-report",
      "tl-1963-10-10-roman-signs-cable",
    ],
    primaryTrackId: "biographical",
    chapters: [
      {
        id: "nola-travel-and-exiles",
        number: 1,
        title: "Passport Reissuance, 544 Camp Street, and Exile Contacts",
        summary: "Contemporaneous summer 1963 records placing Oswald in New Orleans.",
        prose: [
          "Department of State records show a replacement U.S. passport was issued to Oswald in New Orleans on June 25, 1963 [doc:state-dept-oswald-passport]. During August 1963, street encounters involving pro-Castro handbills drew local police attention and entered anti-Castro exile reporting channels.",
          "A November 15, 1963 CIA JMWAVE station report noted that Miami DRE leadership maintained contact with its New Orleans delegate, who had reported an August encounter with Lee Oswald [doc:cuba-project-jmwave]. Marina Oswald's February 1964 testimony later addressed the period preceding his departure from New Orleans toward Mexico City [doc:marina-oswald-testimony-feb3].",
        ],
        keyTakeaways: [
          "Summer 1963 New Orleans activity produced independent State Department, police, and JMWAVE paper trails [doc:state-dept-oswald-passport] [doc:cuba-project-jmwave].",
          "Appearance of a New Orleans address or name in station reporting records reported contact rather than operational control.",
        ],
        linkedEventIds: ["tl-1963-09-27-oswald-mexico-city"],
        documentIds: ["state-dept-oswald-passport", "cuba-project-jmwave", "marina-oswald-testimony-feb3"],
      },
      {
        id: "nola-fbi-cia-routing",
        number: 2,
        title: "September FBI Reports and October CIA Routing",
        summary: "Tracing how New Orleans reporting crossed CIA desks prior to October 10.",
        prose: [
          "After Oswald traveled from New Orleans to Mexico City in late September [event:tl-1963-09-27-oswald-mexico-city], Counterintelligence routing logs record that Jane Roman read an FBI report describing Oswald's New Orleans activities on October 4, 1963 [event:tl-1963-10-04-roman-reads-fbi-report].",
          "Six days later, Roman signed the October 10 Headquarters response cable to Mexico City, omitting those intervening September FBI submissions from New Orleans [event:tl-1963-10-10-roman-signs-cable]; a companion CI routing memorandum initialed by James J. Angleton logged the underlying Mexico City cable for CI/SIG review [doc:angleton-memo-ci-routing].",
        ],
        keyTakeaways: [
          "Routing logs link New Orleans FBI reporting directly to the October 4–10 Headquarters cable sequence [event:tl-1963-10-04-roman-reads-fbi-report] [event:tl-1963-10-10-roman-signs-cable].",
          "Historians evaluate whether the omission reflects compartmentalized need-to-know handling or administrative oversight [doc:angleton-memo-ci-routing].",
        ],
        linkedEventIds: [
          "tl-1963-09-27-oswald-mexico-city",
          "tl-1963-10-04-roman-reads-fbi-report",
          "tl-1963-10-10-roman-signs-cable",
        ],
        documentIds: ["angleton-memo-ci-routing"],
      },
      {
        id: "nola-garrison-and-review",
        number: 3,
        title: "Later Garrison Prosecution and Federal Reviews",
        summary: "Distinguishing 1967–1969 Louisiana litigation from federal inquiry findings.",
        prose: [
          "Years after the Warren Commission report [doc:wc-report-1964], New Orleans District Attorney Jim Garrison opened a state inquiry in November 1966 and arrested businessman Clay Shaw in March 1967 on a conspiracy charge. Following the 1969 trial, a Louisiana jury acquitted Shaw in under one hour.",
          "In 1979 congressional testimony, former CIA Director Richard Helms acknowledged that Shaw had served as a contact for the CIA Domestic Contact Service during the 1950s and early 1960s, a point distinct from any assassination link. The HSCA reviewed Garrison's evidentiary record and concluded it did not substantiate a conspiracy finding against Shaw [doc:hsca-final-report], while later ARRB transfers expanded public access to related agency files [doc:ps-arrb-report].",
        ],
        keyTakeaways: [
          "Federal inquiries distinguished verified Domestic Contact Service records from uncorroborated conspiracy allegations [doc:hsca-final-report].",
          "ARRB transfers separated contemporaneous 1963 field reports from post-hoc 1967–1969 litigation narratives [doc:ps-arrb-report].",
        ],
        linkedEventIds: [],
        documentIds: ["wc-report-1964", "hsca-final-report", "ps-arrb-report"],
      },
    ],
    openTensions: [
      {
        id: "nola-camp-street-significance",
        title: "Purpose and origin of the 544 Camp Street address stamp",
        summary:
          "Archival records note the 544 Camp Street address appeared on select handbills alongside anti-Castro office tenants in the building, without establishing documented coordination between those groups and Oswald [doc:cuba-project-jmwave].",
        status: "open",
        documentIds: ["cuba-project-jmwave", "hsca-final-report"],
      },
      {
        id: "nola-october-cable-omission",
        title: "Omission of New Orleans FBI reports from the October 10 cable",
        summary:
          "Declassified routing sheets confirm the intervening September FBI submissions from New Orleans were reviewed on October 4 [event:tl-1963-10-04-roman-reads-fbi-report] yet omitted from Jane Roman's October 10 Headquarters response cable, while a companion CI routing memorandum initialed by James J. Angleton logged the underlying Mexico City cable for CI/SIG review [doc:angleton-memo-ci-routing].",
        status: "documented",
        documentIds: ["angleton-memo-ci-routing", "ps-arrb-report"],
      },
      {
        id: "nola-garrison-evidentiary-tier",
        title: "Weighting 1969 trial testimony against 1963 records",
        summary:
          "Researchers keep contested witness claims from the 1969 Clay Shaw prosecution separate from contemporaneous 1963 police, passport, and station documents [doc:wc-report-1964] [doc:hsca-final-report].",
        status: "documented",
        documentIds: ["wc-report-1964", "hsca-final-report"],
      },
    ],
    documentRefs: pickDocRefs([
      "state-dept-oswald-passport",
      "cuba-project-jmwave",
      "angleton-memo-ci-routing",
      "marina-oswald-testimony-feb3",
      "wc-report-1964",
      "hsca-final-report",
      "ps-arrb-report",
    ]),
  },
  {
    slug: "fair-play-for-cuba",
    title: "Fair Play for Cuba Committee",
    eyebrow: "1963",
    group: "Biography & Travel",
    status: "published",
    summary:
      "FPCC leafleting in New Orleans, anti-Castro exile encounters, FBI field reporting, and CIA routing before October 10, 1963.",
    lead:
      "Oswald's 1963 pro-Castro leafleting under the Fair Play for Cuba Committee banner became a recurring reference point across FBI reports, CIA station summaries, Mexico City consular inquiries, and Senate oversight reviews.",
    scopeNote: ARCHIVAL_SCOPE_NOTE,
    updatedAt: UPDATED_AT,
    relatedTopicSlugs: ["new-orleans-1963", "cuba", "fbi", "cia", "mexico-city"],
    relatedEntitySlugs: ["oswald", "cia", "fbi", "jane-roman", "angleton"],
    featuredStorySlug: "oswald-1959-minsk-to-new-orleans-1963",
    eventIds: [
      "tl-1963-09-27-oswald-mexico-city",
      "tl-1963-10-04-roman-reads-fbi-report",
      "tl-1963-10-10-roman-signs-cable",
    ],
    primaryTrackId: "operational",
    chapters: [
      {
        id: "fpcc-leafleting-and-public",
        number: 1,
        title: "New Orleans Leafleting and Public Appearances",
        summary: "Contemporaneous reporting of August 1963 street activity and correspondence.",
        prose: [
          "During August 1963, Lee Harvey Oswald distributed pro-Castro flyers in New Orleans identifying himself with the Fair Play for Cuba Committee. CIA JMWAVE station reporting dated November 15, 1963, later recorded that the DRE exile organization's New Orleans delegate reported an August encounter with Oswald [doc:cuba-project-jmwave].",
          "The Warren Commission examined printed handbills, postal correspondence, and local media appearances, concluding that the New Orleans FPCC chapter existed largely as an individual effort by Oswald rather than an organized branch directed from abroad [doc:wc-report-1964].",
        ],
        keyTakeaways: [
          "Exile reporting and public broadcast records created contemporaneous notice of Oswald's FPCC activity before Dallas [doc:cuba-project-jmwave].",
          "Warren Commission exhibits documented Oswald's correspondence claims without verifying active chapter membership [doc:wc-report-1964].",
        ],
        linkedEventIds: [],
        documentIds: ["cuba-project-jmwave", "wc-report-1964"],
      },
      {
        id: "fpcc-routing-gap",
        number: 2,
        title: "FBI Reporting and CIA Headquarters Routing",
        summary: "How September 1963 FPCC reports intersected with the October 8–10 cables.",
        prose: [
          "On October 8, 1963, the CIA Mexico City station dispatched its cable reporting that an American male identifying himself as Lee Oswald had contacted Soviet consular officer Valery V. Kostikov [doc:mexico-city-cable-oct8].",
          "Counterintelligence Staff routing logs establish that Jane Roman read an FBI report detailing Oswald's September 1963 New Orleans FPCC activity on October 4 [event:tl-1963-10-04-roman-reads-fbi-report]. Six days later, Roman signed the October 10 Headquarters response cable stating the Agency had last reported on Oswald in May 1962, omitting those intervening FBI submissions [event:tl-1963-10-10-roman-signs-cable]; a companion CI routing memorandum initialed by James J. Angleton logged the underlying Mexico City cable for CI/SIG review [doc:angleton-memo-ci-routing].",
        ],
        keyTakeaways: [
          "FPCC field reporting is the specific thread omitted between the October 4 routing entry and the October 10 Headquarters cable [event:tl-1963-10-04-roman-reads-fbi-report].",
          "The discrepancy later anchored historian and congressional scrutiny of CIA Counterintelligence Staff sharing practices [doc:angleton-memo-ci-routing].",
        ],
        linkedEventIds: ["tl-1963-10-04-roman-reads-fbi-report", "tl-1963-10-10-roman-signs-cable"],
        documentIds: ["mexico-city-cable-oct8", "angleton-memo-ci-routing"],
      },
      {
        id: "fpcc-mexico-and-oversight",
        number: 3,
        title: "Embassy Self-Identification and Congressional Review",
        summary: "Connecting stated Cuba travel goals to Senate Book V oversight findings.",
        prose: [
          "When Oswald visited Mexico City in late September 1963 [event:tl-1963-09-27-oswald-mexico-city], Marina Oswald later testified that he had expressed interest in traveling onward to Cuba and that she had objected to the trip [doc:marina-oswald-testimony-feb3].",
          "Senate Church Committee Book V examined how pre-assassination FBI reports on Oswald's public political activities were shared across agencies and withheld from complete Warren Commission visibility, documenting procedural gaps without alleging agency complicity in Dealey Plaza [doc:ps-church-book-v].",
        ],
        keyTakeaways: [
          "Domestic FPCC records, Mexico City travel testimony, and oversight reports form distinct evidentiary layers [doc:marina-oswald-testimony-feb3] [doc:ps-church-book-v].",
          "Congressional reviews focused on interagency information flow rather than treating leafleting as proof of conspiracy.",
        ],
        linkedEventIds: ["tl-1963-09-27-oswald-mexico-city"],
        documentIds: ["marina-oswald-testimony-feb3", "ps-church-book-v"],
      },
    ],
    openTensions: [
      {
        id: "fpcc-chapter-autonomy",
        title: "Unilateral street activity vs. national FPCC correspondence",
        summary:
          "Published records document letters sent to national FPCC offices alongside August 1963 New Orleans encounters [doc:cuba-project-jmwave], while leaving debate over whether Oswald acted entirely on his own initiative [doc:wc-report-1964].",
        status: "partially_resolved",
        documentIds: ["wc-report-1964", "cuba-project-jmwave"],
      },
      {
        id: "fpcc-interagency-routing-omission",
        title: "Bureaucratic compartmentalization vs. deliberate omission in October 1963",
        summary:
          "Why intervening September FBI submissions on New Orleans FPCC activity read on October 4 [event:tl-1963-10-04-roman-reads-fbi-report] were excluded from Jane Roman's October 10 Headquarters response cable—distinct from James J. Angleton's companion CI routing memorandum logging the Mexico City cable for CI/SIG review [doc:angleton-memo-ci-routing]—remains a central interpretive tension in Book V and later scholarship [doc:ps-church-book-v].",
        status: "open",
        documentIds: ["angleton-memo-ci-routing", "ps-church-book-v"],
      },
    ],
    documentRefs: pickDocRefs([
      "cuba-project-jmwave",
      "angleton-memo-ci-routing",
      "mexico-city-cable-oct8",
      "marina-oswald-testimony-feb3",
      "wc-report-1964",
      "ps-church-book-v",
    ]),
  },
  {
    slug: "secret-service-motorcade",
    title: "Secret Service & Motorcade Security",
    eyebrow: "November 1963",
    group: "Agencies",
    status: "published",
    summary:
      "RG 87 advance protective survey, published Love Field to Trade Mart route, Elm Street response, and post-assassination protective reforms.",
    lead:
      "U.S. Secret Service records in Record Group 87 document pre-trip route planning for Dallas, protective coordination during the November 22 motorcade and transition of office, and subsequent congressional critiques of threat-information sharing.",
    scopeNote: ARCHIVAL_SCOPE_NOTE,
    updatedAt: UPDATED_AT,
    relatedTopicSlugs: [
      "dealey-plaza",
      "warren-commission",
      "parkland-and-bethesda",
      "ruby-and-dallas-police",
    ],
    relatedEntitySlugs: ["warren-commission", "connally", "fbi", "hsca"],
    featuredStorySlug: "dealey-plaza-1229-1235",
    eventIds: [
      "tl-1963-11-18-motorcade-published",
      "tl-1963-11-22-air-force-one-dallas",
      "tl-1963-11-22-motorcade-departs",
      "tl-1963-11-22-shots-fired",
      "tl-1963-11-22-lbj-sworn",
    ],
    primaryTrackId: "operational",
    chapters: [
      {
        id: "ss-advance-and-route",
        number: 1,
        title: "Advance Protective Survey and Published Route",
        summary: "The November 19 advance report and public announcement ahead of arrival.",
        prose: [
          "The November 19, 1963 Secret Service Protective Research advance report (RG 87, NAID 87671) documented the planned Dallas motorcade path from Love Field via Mockingbird Lane, Lemmon Avenue, Turtle Creek, Cedar Springs, Harwood, Main, Houston, and Elm Streets to the Trade Mart [doc:secret-service-trip-report].",
          "Dallas newspapers published the planned route beginning November 18 [event:tl-1963-11-18-motorcade-published], ahead of Air Force One's landing at Love Field at 11:40 a.m. CST on November 22 [event:tl-1963-11-22-air-force-one-dallas].",
        ],
        keyTakeaways: [
          "The Main-to-Houston-to-Elm transition through Dealey Plaza appears verbatim in the pre-travel advance file [doc:secret-service-trip-report].",
          "Public route publication served crowd-viewing goals that later inquiries weighed against open-top vehicle exposure.",
        ],
        linkedEventIds: ["tl-1963-11-18-motorcade-published", "tl-1963-11-22-air-force-one-dallas"],
        documentIds: ["secret-service-trip-report"],
      },
      {
        id: "ss-elm-turn-response",
        number: 2,
        title: "Motorcade Departure, Dealey Plaza Turn, and Transition",
        summary: "From 11:55 a.m. CST departure through the 2:38 p.m. CST oath at Love Field.",
        prose: [
          "The presidential motorcade departed Love Field at 11:55 a.m. CST [event:tl-1963-11-22-motorcade-departs] and entered Dealey Plaza shortly before 12:30 p.m. CST [event:tl-1963-11-22-shots-fired]. Following the shots on Elm Street, the Secret Service lead detail accelerated beneath the Triple Underpass toward Parkland Memorial Hospital [doc:wc-report-1964].",
          "While emergency care proceeded at Parkland, protective personnel secured Vice President Lyndon B. Johnson and accompanied the transfer aboard Air Force One, where Judge Sarah T. Hughes administered the presidential oath at 2:38 p.m. CST [event:tl-1963-11-22-lbj-sworn].",
        ],
        keyTakeaways: [
          "Operational chronology links protective movement directly across Love Field, Dealey Plaza, Parkland, and Air Force One [event:tl-1963-11-22-motorcade-departs] [event:tl-1963-11-22-lbj-sworn].",
          "Official narrative summaries compile agent statements recorded in the days immediately following November 22 [doc:wc-report-1964].",
        ],
        linkedEventIds: [
          "tl-1963-11-22-motorcade-departs",
          "tl-1963-11-22-shots-fired",
          "tl-1963-11-22-lbj-sworn",
        ],
        documentIds: ["wc-report-1964", "secret-service-trip-report"],
      },
      {
        id: "ss-oversight-reforms",
        number: 3,
        title: "Post-Assassination Reviews and Record Retention",
        summary: "How federal committees assessed protective intelligence sharing and RG 87 holdings.",
        prose: [
          "The 1964 Warren Commission devoted extensive recommendations to modernizing the Protective Research Section and formalizing threat-liaison agreements between the FBI, CIA, and Secret Service [doc:wc-report-1964]. Both the Church Committee [doc:ps-church-book-v] and HSCA [doc:hsca-final-report] later examined whether pre-assassination files on individuals in Dallas met agency referral criteria.",
          "In the 1990s, the ARRB reviewed Secret Service record-retention practices and documented archival gaps alongside transferred protective files [doc:ps-arrb-report].",
        ],
        keyTakeaways: [
          "Three successive federal reviews identified interagency referral criteria as a systemic protective weakness [doc:wc-report-1964] [doc:ps-church-book-v] [doc:hsca-final-report].",
          "ARRB records distinguish surviving advance reports from later retention losses flagged in RG 87 [doc:ps-arrb-report].",
        ],
        linkedEventIds: [],
        documentIds: ["wc-report-1964", "ps-church-book-v", "hsca-final-report", "ps-arrb-report"],
      },
    ],
    openTensions: [
      {
        id: "ss-route-and-building-checks",
        title: "Open-top formation, turn speed, and overlooking window checks",
        summary:
          "Retroactive evaluations compare 1963 protective staffing norms against the sharp Elm Street turn and uninspected buildings documented in the advance report [doc:secret-service-trip-report] [doc:wc-report-1964].",
        status: "documented",
        documentIds: ["secret-service-trip-report", "wc-report-1964"],
      },
      {
        id: "ss-interagency-threat-sharing",
        title: "Thresholds for FBI and CIA referrals to Protective Research",
        summary:
          "Both Church Committee Book V and the HSCA documented narrow referral standards that kept pre-assassination intelligence records outside Secret Service watch lists [doc:ps-church-book-v] [doc:hsca-final-report].",
        status: "documented",
        documentIds: ["ps-church-book-v", "hsca-final-report"],
      },
      {
        id: "ss-record-retention-gaps",
        title: "Unpreserved Secret Service shift and advance files",
        summary:
          "Review Board correspondence highlighted records destroyed under routine schedules decades before the JFK Records Act, constraining complete reconstruction of internal pre-trip reviews [doc:ps-arrb-report].",
        status: "open",
        documentIds: ["ps-arrb-report", "secret-service-trip-report"],
      },
    ],
    documentRefs: pickDocRefs([
      "secret-service-trip-report",
      "wc-report-1964",
      "hsca-final-report",
      "ps-church-book-v",
      "ps-arrb-report",
    ]),
  },
  {
    slug: "cia-201-file-history",
    title: "CIA 201 File History",
    eyebrow: "1960 – 2025",
    group: "Agencies",
    status: "published",
    summary:
      "Volume-by-volume lifecycle of Oswald's RG 263 personality file, CI/SIG routing sheets, segregated HSCA liaison rules, and March 2025 unredactions.",
    lead:
      "The CIA 201 personality file on Lee Harvey Oswald spans more than six decades of filing actions, from December 1960 intake sheets and October 1963 cable routing to ARRB declassification and the March 2025 Executive Order 14176 re-releases.",
    scopeNote: ARCHIVAL_SCOPE_NOTE,
    updatedAt: UPDATED_AT,
    relatedTopicSlugs: [
      "cia",
      "mexico-city",
      "oswald-defection-ussr",
      "arrb-releases",
      "2017-2025-release-waves",
    ],
    relatedEntitySlugs: ["cia", "angleton", "jane-roman", "win-scott", "goodpasture", "oswald"],
    featuredStorySlug: "mexico-city-to-arrb-releases",
    eventIds: [
      "tl-1959-10-31-oswald-moscow",
      "tl-1963-10-04-roman-reads-fbi-report",
      "tl-1963-10-10-roman-signs-cable",
      "tl-2025-03-18-release-6a",
    ],
    primaryTrackId: "operational",
    chapters: [
      {
        id: "cia201-opening-dec1960",
        number: 1,
        title: "Opening Volume I and Personality File Criteria",
        summary: "December 9, 1960 creation date and early Office of Security links.",
        prose: [
          "Although Lee Harvey Oswald appeared at the U.S. Embassy in Moscow on October 31, 1959 [event:tl-1959-10-31-oswald-moscow], Volume I of his CIA 201 personality file was formally opened on December 9, 1960 [doc:oswald-201-file-vol1].",
          "That opening folder compiles intake memoranda, routing slips, and correspondence with the Office of Security, providing the baseline administrative record against which later 1963 routing actions are measured [doc:oswald-201-file-vol1].",
        ],
        keyTakeaways: [
          "Opening date and cross-office routing slips appear directly inside NAID 104-10004-10156 [doc:oswald-201-file-vol1].",
          "A 201 personality file serves as a central biographic registry entry and does not by itself denote an operational asset.",
        ],
        linkedEventIds: ["tl-1959-10-31-oswald-moscow"],
        documentIds: ["oswald-201-file-vol1"],
      },
      {
        id: "cia201-routing-1963",
        number: 2,
        title: "1963 Station Cables, CI/SIG Routing, and Nosenko",
        summary: "Mexico City traffic, Angleton-initialed routing, and 1968 debriefing records.",
        prose: [
          "Following the October 8, 1963 Mexico City station cable reporting contact with Soviet consular officer Valery V. Kostikov [doc:mexico-city-cable-oct8], Headquarters routing moved through Counterintelligence Staff desks. Logs record Jane Roman reading an FBI report on October 4 [event:tl-1963-10-04-roman-reads-fbi-report] and signing the October 10 response cable [event:tl-1963-10-10-roman-signs-cable], alongside the CI/SIG routing memorandum initialed by James J. Angleton [doc:angleton-memo-ci-routing].",
          "Later additions to CIA holdings included the February 1968 Soviet Russia Division summary of Yuri Nosenko's debriefing regarding Minsk residency [doc:nosenko-debriefing-summary], illustrating how Cold War counterintelligence files continued expanding years after 1963.",
        ],
        keyTakeaways: [
          "Comparing Mexico City cables with Headquarters routing slips exposes which prior reports accompanied outgoing traffic [doc:mexico-city-cable-oct8] [doc:angleton-memo-ci-routing].",
          "Post-assassination counterintelligence summaries reflect later analytical debates rather than contemporaneous 1963 knowledge [doc:nosenko-debriefing-summary].",
        ],
        linkedEventIds: ["tl-1963-10-04-roman-reads-fbi-report", "tl-1963-10-10-roman-signs-cable"],
        documentIds: ["mexico-city-cable-oct8", "angleton-memo-ci-routing", "nosenko-debriefing-summary"],
      },
      {
        id: "cia201-liaison-and-releases",
        number: 3,
        title: "Segregated HSCA Access and 2025 Unredactions",
        summary: "Congressional premises rules, ARRB transfer, and March 2025 EO 14176 re-releases.",
        prose: [
          "During the late 1970s, congressional access to CIA holdings—including Oswald 201 volumes—operated through the Office of Legislative Counsel under segregated collection rules requiring staff notes taken on CIA premises to remain classified pending review [doc:hsca-cia-liaison-file].",
          "Under the 1992 JFK Records Act, the ARRB supervised progressive release of RG 263 materials [doc:ps-arrb-report]. Decades later, the March 18, 2025 tranche under Executive Order 14176 [event:tl-2025-03-18-release-6a] re-released portions of Oswald's 201 file with fewer redactions [doc:oswald-201-file-vol1], making edition-by-edition comparison essential.",
        ],
        keyTakeaways: [
          "Segregated liaison agreements explain why congressional working notes lagged underlying file transfers [doc:hsca-cia-liaison-file].",
          "Modern release waves revise prior redaction blocks on existing Record Identification Numbers rather than exclusively adding new files [event:tl-2025-03-18-release-6a].",
        ],
        linkedEventIds: ["tl-2025-03-18-release-6a"],
        documentIds: ["hsca-cia-liaison-file", "ps-arrb-report", "oswald-201-file-vol1"],
      },
    ],
    openTensions: [
      {
        id: "cia201-opening-delay",
        title: "Thirteen-month gap before December 1960 file opening",
        summary:
          "Archival scholars continue examining routine administrative triggers versus special routing criteria to explain why Volume I opened in December 1960 rather than immediately after Moscow reporting in late 1959 [doc:oswald-201-file-vol1] [doc:ps-arrb-report].",
        status: "open",
        documentIds: ["oswald-201-file-vol1", "ps-arrb-report"],
      },
      {
        id: "cia201-routing-completeness",
        title: "Divergence between CI routing logs and outbound cable text",
        summary:
          "Jane Roman's October 10 reply cable to Mexico City omitted intervening September FBI submissions read on October 4 [event:tl-1963-10-04-roman-reads-fbi-report] [event:tl-1963-10-10-roman-signs-cable]—distinct from James J. Angleton's companion CI routing memorandum, which logged the October 8 Mexico City station cable for CI/SIG review [doc:angleton-memo-ci-routing] [doc:mexico-city-cable-oct8].",
        status: "documented",
        documentIds: ["angleton-memo-ci-routing", "mexico-city-cable-oct8"],
      },
      {
        id: "cia201-edition-redaction-diffs",
        title: "Reconciling redacted 1990s releases with 2025 editions",
        summary:
          "Tracking lifted names and cryptonyms across successive versions of Volume I and liaison notes avoids counting re-released RIFs as newly discovered records [doc:oswald-201-file-vol1] [doc:hsca-cia-liaison-file].",
        status: "partially_resolved",
        documentIds: ["oswald-201-file-vol1", "hsca-cia-liaison-file"],
      },
    ],
    documentRefs: pickDocRefs([
      "oswald-201-file-vol1",
      "mexico-city-cable-oct8",
      "angleton-memo-ci-routing",
      "nosenko-debriefing-summary",
      "hsca-cia-liaison-file",
      "ps-arrb-report",
    ]),
  },
  {
    slug: "fbi-dallas-field-office",
    title: "FBI Dallas Field Office",
    eyebrow: "1962 – 1964",
    group: "Agencies",
    status: "published",
    summary:
      "Dual HQ 105-82555 and DL 100-10461 filing, arrest weekend FD-302 surge, Hoover's November 24 memorandum, and Commission handoff.",
    lead:
      "The FBI Dallas Field Office assembled the immediate domestic evidentiary core following November 22, 1963, linking pre-assassination file DL 100-10461 with thousands of post-assassination FD-302 interview summaries transmitted to Washington.",
    scopeNote: ARCHIVAL_SCOPE_NOTE,
    updatedAt: UPDATED_AT,
    relatedTopicSlugs: [
      "fbi",
      "warren-commission",
      "tippit-murder",
      "ruby-and-dallas-police",
      "witness-testimony-index",
    ],
    relatedEntitySlugs: ["fbi", "hoover", "oswald", "ruby", "marina-oswald", "warren-commission"],
    featuredStorySlug: "dealey-plaza-1229-1235",
    eventIds: [
      "tl-1962-06-13-oswald-returns",
      "tl-1963-11-22-theatre-arrest",
      "tl-1963-11-24-ruby-shoots-oswald",
      "tl-1963-11-29-wc-established",
    ],
    primaryTrackId: "investigation",
    chapters: [
      {
        id: "fbi-dl-pre-assassination",
        number: 1,
        title: "Headquarters 105-82555 and Dallas File DL 100-10461",
        summary: "Pre-assassination Bureau indexing opened after June 1962.",
        prose: [
          "Bureau files on Lee Harvey Oswald were maintained under two core serial trees: Headquarters file 105-82555 and Dallas Field Office file DL 100-10461. Following Oswald's June 13, 1962 return to the United States [event:tl-1962-06-13-oswald-returns], agents conducted arrival and follow-up interviews while tracking changes of address across Fort Worth and Dallas [doc:wc-report-1964].",
          "Twelve years later, Senate Church Committee Book V examined how pre-assassination Dallas field office communications and internal memoranda were managed and summarized for federal investigators [doc:ps-church-book-v].",
        ],
        keyTakeaways: [
          "Distinguishing HQ 105-82555 from DL 100-10461 prevents conflating Washington summaries with field office intake serials [doc:wc-report-1964].",
          "Book V documented internal communication gaps without attributing operational involvement to the Bureau [doc:ps-church-book-v].",
        ],
        linkedEventIds: ["tl-1962-06-13-oswald-returns"],
        documentIds: ["wc-report-1964", "ps-church-book-v"],
      },
      {
        id: "fbi-dl-november-surge",
        number: 2,
        title: "Arrest Weekend, Hoover's Memo, and FD-302 Surge",
        summary: "Post-shooting directive and Dallas Police headquarters interviews.",
        prose: [
          "Following Oswald's arrest at the Texas Theatre on November 22 [event:tl-1963-11-22-theatre-arrest] and the Sunday basement shooting by Jack Ruby [event:tl-1963-11-24-ruby-shoots-oswald], FBI Director J. Edgar Hoover recorded a November 24 memorandum noting concern about issuing something to convince the public of Oswald's responsibility [doc:fbi-hoover-memo-nov24].",
          "Across late November and December 1963, Dallas Field Office agents produced a surge of FD-302 interview reports, including a December 3, 1963 interview documenting a Dallas Police officer's account of Jack Ruby's frequent visits to headquarters [doc:dallas-police-fd302-dec3].",
        ],
        keyTakeaways: [
          "Hoover's November 24 memo establishes immediate headquarters posture hours after Oswald died [doc:fbi-hoover-memo-nov24].",
          "FD-302 forms record agent summaries of witness statements rather than verbatim stenographic transcripts [doc:dallas-police-fd302-dec3].",
        ],
        linkedEventIds: ["tl-1963-11-22-theatre-arrest", "tl-1963-11-24-ruby-shoots-oswald"],
        documentIds: ["fbi-hoover-memo-nov24", "dallas-police-fd302-dec3"],
      },
      {
        id: "fbi-dl-commission-handoff",
        number: 3,
        title: "Transmission to the Warren Commission and Ruby Polygraph",
        summary: "Supplying investigative exhibits and administering the July 1964 examination.",
        prose: [
          "After Executive Order 11130 established the Warren Commission on November 29, 1963 [event:tl-1963-11-29-wc-established], the Commission relied chiefly on FBI reports forwarded from Dallas and Washington rather than operating its own field staff [doc:wc-report-1964].",
          "On July 18, 1964, Bureau examiners conducted Jack Ruby's requested polygraph examination at the Dallas County Jail, recording his denials of prior acquaintance with Oswald [doc:ruby-polygraph-transcript]. Subsequent ARRB indexing transferred additional RG 65 field holdings into the centralized collection [doc:ps-arrb-report].",
        ],
        keyTakeaways: [
          "Bureau field reports constituted the primary investigative input evaluated by Commission counsel in 1964 [doc:wc-report-1964].",
          "Archival review pairs the July 1964 polygraph transcript with context on examination conditions and evidentiary limits [doc:ruby-polygraph-transcript].",
        ],
        linkedEventIds: ["tl-1963-11-29-wc-established"],
        documentIds: ["wc-report-1964", "ruby-polygraph-transcript", "ps-arrb-report"],
      },
    ],
    openTensions: [
      {
        id: "fbi-dl-internal-note-disclosure",
        title: "Pre-assassination Dallas field notes withheld from the Commission",
        summary:
          "Church Committee Book V documented gaps in how internal Bureau memoranda and Dallas field file notes were communicated to the Warren Commission during 1964 [doc:ps-church-book-v] [doc:fbi-hoover-memo-nov24].",
        status: "documented",
        documentIds: ["ps-church-book-v", "fbi-hoover-memo-nov24"],
      },
      {
        id: "fbi-dl-fd302-summary-format",
        title: "Agent summary phrasing vs. contemporaneous interview notes",
        summary:
          "Because FD-302 reports condense oral interviews into typed prose, researchers compare phrasing against sworn depositions where underlying handwritten notes survive [doc:dallas-police-fd302-dec3] [doc:wc-report-1964].",
        status: "partially_resolved",
        documentIds: ["dallas-police-fd302-dec3", "wc-report-1964"],
      },
      {
        id: "fbi-dl-polygraph-interpretation",
        title: "Evidentiary weight of the July 1964 Ruby polygraph",
        summary:
          "Analysts note procedural limitations and Ruby's stated mental stress during the Dallas County Jail polygraph, treating the transcript as contextual record rather than conclusive proof [doc:ruby-polygraph-transcript] [doc:ps-arrb-report].",
        status: "open",
        documentIds: ["ruby-polygraph-transcript", "ps-arrb-report"],
      },
    ],
    documentRefs: pickDocRefs([
      "fbi-hoover-memo-nov24",
      "dallas-police-fd302-dec3",
      "ruby-polygraph-transcript",
      "wc-report-1964",
      "ps-church-book-v",
      "ps-arrb-report",
    ]),
  },
  {
    slug: "2017-2025-release-waves",
    title: "2017–2025 Release Waves",
    eyebrow: "2017 – 2026",
    group: "Releases & Method",
    status: "published",
    summary:
      "Page counts, release-set indexing, edition-to-edition unredactions, and pending ingestion across NARA waves from July 2017 through January 2026.",
    lead:
      "Following the 25-year statutory deadline under the 1992 JFK Records Act, the National Archives published staged release tranches in 2017–2018, 2021, 2022, 2023, March 2025, and January 2026, frequently re-releasing earlier Record Identification Numbers with fewer redactions.",
    scopeNote: ARCHIVAL_SCOPE_NOTE,
    updatedAt: UPDATED_AT,
    relatedTopicSlugs: ["arrb-releases", "cia", "cia-201-file-history", "fbi"],
    relatedEntitySlugs: ["arrb", "cia", "fbi", "oswald"],
    featuredStorySlug: "mexico-city-to-arrb-releases",
    eventIds: [
      "tl-1992-10-26-jfk-act",
      "tl-1998-09-30-arrb-report",
      "tl-2017-07-24-release-1",
      "tl-2018-04-26-release-2",
      "tl-2021-12-15-release-3",
      "tl-2022-12-15-release-4",
      "tl-2023-06-27-release-5",
      "tl-2025-01-23-eo-14176",
      "tl-2025-03-18-release-6a",
      "tl-2026-01-30-release-7",
    ],
    primaryTrackId: "release",
    chapters: [
      {
        id: "waves-2017-2018",
        number: 1,
        title: "Statutory Baseline and the 2017–2018 Release Cycle",
        summary: "From P.L. 102-526 and the 1998 ARRB report through April 2018.",
        prose: [
          "The JFK Records Act of October 26, 1992 [event:tl-1992-10-26-jfk-act] established a statutory presumption favoring public release and empowered the ARRB to transfer over 4 million pages to NARA before closing in September 1998 [event:tl-1998-09-30-arrb-report] [doc:ps-arrb-report].",
          "As the 25-year statutory clock arrived, NARA released 3,810 documents in July 2017 [event:tl-2017-07-24-release-1] followed by 19,045 additional records in April 2018 [event:tl-2018-04-26-release-2], a cycle that included full releases of key FBI memoranda such as Hoover's November 24 memo [doc:fbi-hoover-memo-nov24].",
        ],
        keyTakeaways: [
          "The 2017–2018 cycle accounts for more than 22,800 released document entries logged in the archive index [event:tl-2017-07-24-release-1] [event:tl-2018-04-26-release-2].",
          "Statutory deadlines trigger staggered agency re-reviews rather than a single monolithic upload [doc:ps-arrb-report].",
        ],
        linkedEventIds: [
          "tl-1992-10-26-jfk-act",
          "tl-1998-09-30-arrb-report",
          "tl-2017-07-24-release-1",
          "tl-2018-04-26-release-2",
        ],
        documentIds: ["ps-arrb-report", "fbi-hoover-memo-nov24"],
      },
      {
        id: "waves-2021-2023",
        number: 2,
        title: "The 2021, 2022, and 2023 Deferral Reviews",
        summary: "Staged drops covering postponed CIA and agency holdings.",
        prose: [
          "Following pandemic-era deferrals, NARA published 1,491 documents in December 2021 [event:tl-2021-12-15-release-3] and approximately 13,200 documents in December 2022 [event:tl-2022-12-15-release-4], spanning station cables including the October 8, 1963 Mexico City report [doc:mexico-city-cable-oct8].",
          "A subsequent June 27, 2023 wave [event:tl-2023-06-27-release-5] completed agency transparency reviews directed under the October 2022 presidential memorandum, leaving a smaller residual set of redacted passages subject to further certification.",
        ],
        keyTakeaways: [
          "Each wave retains a distinct release-set marker so researchers can trace when specific redactions lifted [event:tl-2021-12-15-release-3] [event:tl-2022-12-15-release-4].",
          "Many records in 2022–2023 correspond to previously known RG 263 cable files released in cleaner form [doc:mexico-city-cable-oct8].",
        ],
        linkedEventIds: [
          "tl-2021-12-15-release-3",
          "tl-2022-12-15-release-4",
          "tl-2023-06-27-release-5",
        ],
        documentIds: ["mexico-city-cable-oct8"],
      },
      {
        id: "waves-eo14176-2026",
        number: 3,
        title: "Executive Order 14176, March 2025, and January 2026",
        summary: "The 63,000-page March 2025 tranche and pending January 2026 manifest.",
        prose: [
          "Executive Order 14176, signed January 23, 2025 [event:tl-2025-01-23-eo-14176], directed a release plan for remaining withheld JFK-related records. On March 18, 2025, NARA published approximately 63,000 pages [event:tl-2025-03-18-release-6a], predominantly re-releases with lifted redactions including Oswald's 201 file, Volume I (indexed under the 2025 release set) [doc:oswald-201-file-vol1]; by contrast, earlier segregated HSCA–CIA liaison records illustrate the underlying classification rules reviewed across release waves [doc:hsca-cia-liaison-file].",
          "On January 30, 2026, NARA posted an additional 140 PDFs totaling 11,022 pages [event:tl-2026-01-30-release-7], recorded in the archive timeline as pending manifest reconciliation and corpus ingest.",
        ],
        keyTakeaways: [
          "March 2025 volume figures measure pages including re-released editions, not 63,000 wholly new records [event:tl-2025-03-18-release-6a].",
          "The January 2026 batch of 140 PDFs (11,022 pages) illustrates ongoing release-tracking lag [event:tl-2026-01-30-release-7].",
        ],
        linkedEventIds: [
          "tl-2025-01-23-eo-14176",
          "tl-2025-03-18-release-6a",
          "tl-2026-01-30-release-7",
        ],
        documentIds: ["oswald-201-file-vol1", "hsca-cia-liaison-file"],
      },
    ],
    openTensions: [
      {
        id: "waves-duplicate-rifs",
        title: "Deduplicating re-released RIFs across multiple waves",
        summary:
          "Summing raw document counts across 2017–2026 waves double-counts records re-issued with fewer redactions, requiring RIF-level edition tracking [doc:ps-arrb-report] [doc:oswald-201-file-vol1].",
        status: "open",
        documentIds: ["ps-arrb-report", "oswald-201-file-vol1"],
      },
      {
        id: "waves-ocr-quality-drift",
        title: "Scan legibility and text-extraction variance across PDF drops",
        summary:
          "Older carbon copies, faint cables, and unindexed re-scans reduce automated search recall, making visual PDF inspection necessary for exact names and cryptonyms [doc:mexico-city-cable-oct8] [doc:hsca-cia-liaison-file].",
        status: "partially_resolved",
        documentIds: ["mexico-city-cable-oct8", "hsca-cia-liaison-file"],
      },
      {
        id: "waves-manifest-ingest-lag",
        title: "Reconciling the January 2026 PDF drop against live manifests",
        summary:
          "Until manifest reconciliation completes for the 140 PDFs posted on January 30, 2026 [event:tl-2026-01-30-release-7], researchers must cross-check NARA postings directly against the ARRB transfer baseline [doc:ps-arrb-report] and indexed release sets such as the 2017–2018 Hoover memorandum entry [doc:fbi-hoover-memo-nov24].",
        status: "open",
        documentIds: ["ps-arrb-report", "fbi-hoover-memo-nov24"],
      },
    ],
    documentRefs: pickDocRefs([
      "ps-arrb-report",
      "oswald-201-file-vol1",
      "mexico-city-cable-oct8",
      "fbi-hoover-memo-nov24",
      "hsca-cia-liaison-file",
    ]),
  },
  {
    slug: "witness-testimony-index",
    title: "Witness Testimony Index",
    eyebrow: "1963 – 1998",
    group: "Releases & Method",
    status: "published",
    summary:
      "Cross-inquiry methodological guide linking 1963 police affidavits and FD-302 summaries, 552 Warren Commission witnesses, HSCA re-interviews, and ARRB depositions.",
    lead:
      "Witness accounts in the JFK Collection span four distinct record formats produced across thirty-five years: immediate 1963 affidavits, third-person FBI FD-302 summaries, sworn 1964 Warren Commission testimony, and later congressional or Review Board depositions.",
    scopeNote: ARCHIVAL_SCOPE_NOTE,
    updatedAt: UPDATED_AT,
    relatedTopicSlugs: [
      "dealey-plaza",
      "tippit-murder",
      "warren-commission",
      "hsca",
      "parkland-and-bethesda",
      "fbi-dallas-field-office",
    ],
    relatedEntitySlugs: [
      "marina-oswald",
      "connally",
      "zapruder",
      "ruby",
      "specter",
      "warren-commission",
      "hsca",
      "arrb",
    ],
    featuredStorySlug: "dealey-plaza-1229-1235",
    eventIds: [
      "tl-1963-11-22-shots-fired",
      "tl-1963-11-22-tippit",
      "tl-1963-11-23-backyard-photos",
      "tl-1964-02-03-wc-marina-testimony",
      "tl-1964-04-21-specter-autopsy-depositions",
      "tl-1964-11-23-wc-hearings-published",
      "tl-1979-03-29-hsca-report",
      "tl-1998-09-30-arrb-report",
    ],
    primaryTrackId: "investigation",
    chapters: [
      {
        id: "wti-1963-affidavits-fd302",
        number: 1,
        title: "1963 Affidavits, Lineups, and FD-302 Summaries",
        summary: "Evaluating the earliest post-assassination witness layer.",
        prose: [
          "The closest accounts in time to Dealey Plaza [event:tl-1963-11-22-shots-fired] and the Oak Cliff shooting of Officer J. D. Tippit [event:tl-1963-11-22-tippit] originated as handwritten Dallas Police affidavits, lineup sheets, and initial interviews, including Marina Oswald's November 23 review of the CE-133 backyard photographs [event:tl-1963-11-23-backyard-photos] [doc:arrb-oswald-walker].",
          "FBI field agents simultaneously compiled third-person FD-302 interview summaries—such as the December 3, 1963 Dallas Police officer statement concerning Jack Ruby's visits [doc:dallas-police-fd302-dec3]—which condense spoken dialogue rather than preserving verbatim questions and answers.",
        ],
        keyTakeaways: [
          "Earliest affidavits capture immediate impressions before extensive press coverage, though often under chaotic conditions.",
          "FD-302 forms are interpretive summaries and should be read alongside verbatim transcripts where available [doc:dallas-police-fd302-dec3].",
        ],
        linkedEventIds: [
          "tl-1963-11-22-shots-fired",
          "tl-1963-11-22-tippit",
          "tl-1963-11-23-backyard-photos",
        ],
        documentIds: ["dallas-police-fd302-dec3", "arrb-oswald-walker"],
      },
      {
        id: "wti-1964-warren-volumes",
        number: 2,
        title: "The 552 Warren Commission Witnesses and 26 Volumes",
        summary: "Sworn hearings, staff depositions, and GPO publication in November 1964.",
        prose: [
          "Sworn Warren Commission hearings opened with Marina Oswald on February 3, 1964 [event:tl-1964-02-03-wc-marina-testimony] [doc:marina-oswald-testimony-feb3]. Assistant counsel Arlen Specter subsequently deposed the Bethesda autopsy physicians in April 1964 [event:tl-1964-04-21-specter-autopsy-depositions], and Commission counsel attended Jack Ruby's July 1964 polygraph examination [doc:ruby-polygraph-transcript].",
          "Across ten months, the Commission heard testimony from 552 witnesses before the Government Printing Office issued 26 companion volumes of hearings and exhibits on November 23, 1964 [event:tl-1964-11-23-wc-hearings-published] [doc:wc-report-1964].",
        ],
        keyTakeaways: [
          "Sworn questioning adds cross-examination depth but occurred months after November 22 [doc:marina-oswald-testimony-feb3].",
          "Comparing the final report narrative against the underlying 26 hearing volumes reveals nuances compressed in summary chapters [doc:wc-report-1964].",
        ],
        linkedEventIds: [
          "tl-1964-02-03-wc-marina-testimony",
          "tl-1964-04-21-specter-autopsy-depositions",
          "tl-1964-11-23-wc-hearings-published",
        ],
        documentIds: ["marina-oswald-testimony-feb3", "ruby-polygraph-transcript", "wc-report-1964"],
      },
      {
        id: "wti-hsca-arrb-reinterviews",
        number: 3,
        title: "HSCA Re-Interviews and ARRB Depositions (1976–1998)",
        summary: "How later congressional and Review Board staff documented witness updates.",
        prose: [
          "Between 1976 and 1979, HSCA investigators re-interviewed Dealey Plaza witnesses, medical personnel, and former intelligence officials before publishing the Committee's March 1979 final report and companion appendices [event:tl-1979-03-29-hsca-report] [doc:hsca-final-report].",
          "During the 1990s, ARRB staff conducted sworn depositions—notably covering Bethesda medical documentation and photographic provenance reviewed in staff memoranda [doc:arrb-oswald-walker]—before closing with its September 1998 final report [event:tl-1998-09-30-arrb-report] [doc:ps-arrb-report].",
        ],
        keyTakeaways: [
          "Later inquiries gained access to declassified files unavailable to 1964 counsel [doc:hsca-final-report].",
          "Methodological best practice dates every assertion to its earliest recorded statement before weighing 1970s–1990s depositions [doc:ps-arrb-report].",
        ],
        linkedEventIds: ["tl-1979-03-29-hsca-report", "tl-1998-09-30-arrb-report"],
        documentIds: ["hsca-final-report", "arrb-oswald-walker", "ps-arrb-report"],
      },
    ],
    openTensions: [
      {
        id: "wti-affidavit-vs-deposition",
        title: "Differences between 1963 affidavits, FD-302 summaries, and 1964 testimony",
        summary:
          "Witness accounts occasionally shift in wording, timing precision, or emphasis between informal 1963 summaries [doc:dallas-police-fd302-dec3] and sworn 1964 transcripts [doc:marina-oswald-testimony-feb3] [doc:wc-report-1964].",
        status: "open",
        documentIds: ["dallas-police-fd302-dec3", "marina-oswald-testimony-feb3", "wc-report-1964"],
      },
      {
        id: "wti-acoustic-directional-reports",
        title: "Diverging Dealey Plaza perceptions of shot count and direction",
        summary:
          "Witnesses standing in different areas of Elm Street and Dealey Plaza reported varying shot counts and echo directions, producing interpretive divides across 1964 and 1979 inquiries [doc:wc-report-1964] [doc:hsca-final-report].",
        status: "open",
        documentIds: ["wc-report-1964", "hsca-final-report"],
      },
      {
        id: "wti-memory-decay-late-interviews",
        title: "Weighting contemporaneous notes against decades-later depositions",
        summary:
          "Review Board and HSCA investigators documented both newly recalled details and memory drift when questioning witnesses fifteen to thirty-five years after November 1963 [doc:hsca-final-report] [doc:ps-arrb-report].",
        status: "documented",
        documentIds: ["hsca-final-report", "ps-arrb-report"],
      },
    ],
    documentRefs: pickDocRefs([
      "marina-oswald-testimony-feb3",
      "dallas-police-fd302-dec3",
      "ruby-polygraph-transcript",
      "wc-report-1964",
      "hsca-final-report",
      "arrb-oswald-walker",
      "ps-arrb-report",
    ]),
  },
];

/**
 * 0 planned `seed` roadmap topics remaining — all 25 taxonomy topics are published.
 * Export preserved as an empty array for consumer import compatibility.
 */
export const JFK_SEED_TOPICS: ReadonlyArray<TopicSeedEntry> = [];

/**
 * 3 Flagship Scrollytelling Walkthroughs.
 */
export const JFK_STORIES: ReadonlyArray<StoryWalkthrough<JfkTrackId>> = [
  {
    slug: "dealey-plaza-1229-1235",
    title: "Dealey Plaza: 12:29–12:35 CST",
    subtitle: "Minute-by-minute movement, sightlines, and competing hypotheses",
    eyebrow: "Flagship interactive walkthrough",
    summary:
      "Walk from the Love Field departure through the 12:30 p.m. CST shots on Elm Street, Parkland notification, and attributed trajectory bundles linking directly to the 3D sandbox and DallasView.",
    readTimeLabel: "8 min read · 7 steps",
    attributionNote:
      "Neutral archival walkthrough. Official findings and competing Dealey Plaza hypotheses are presented side by side with explicit attribution. Appearance in a record is not an accusation.",
    updatedAt: UPDATED_AT,
    relatedTopicSlugs: [
      "dealey-plaza",
      "zapruder-and-photography",
      "single-bullet-and-ballistics",
      "acoustic-evidence-hsca",
      "conspiracy-hypotheses-matrix",
    ],
    steps: [
      {
        id: "dp-step-1-route",
        stepNumber: 1,
        kicker: "11:55 a.m. CST · Advance route",
        title: "From Love Field toward Main, Houston, and Elm",
        prose: [
          "The presidential motorcade left Dallas Love Field at 11:55 a.m. CST [event:tl-1963-11-22-motorcade-departs] along a route published four days earlier [event:tl-1963-11-18-motorcade-published] and detailed in the Secret Service advance report [doc:secret-service-trip-report].",
          "To place Dealey Plaza in its full weekend sequence, cross-link these timestamps with the 72-hour Dallas view on the Timeline page.",
        ],
        citationIds: ["secret-service-trip-report"],
        eventIds: ["tl-1963-11-18-motorcade-published", "tl-1963-11-22-motorcade-departs"],
        stage: {
          kind: "timeline-focus",
          title: "Dallas morning sequence",
          caption: "Anchored CST entries leading into the Houston–Elm turn.",
          startDate: "1963-11-22",
          endDate: "1963-11-22",
          events: [
            {
              id: "tl-1963-11-22-air-force-one-dallas",
              date: "1963-11-22",
              timeLabel: "11:40 a.m. CST",
              title: "Air Force One lands at Love Field",
              trackId: "operational",
              label: "Arrival preceding motorcade assembly",
            },
            {
              id: "tl-1963-11-22-motorcade-departs",
              date: "1963-11-22",
              timeLabel: "11:55 a.m. CST",
              title: "Motorcade departs Love Field",
              trackId: "operational",
              label: "Published route via Main, Houston, and Elm",
            },
            {
              id: "tl-1963-11-22-shots-fired",
              date: "1963-11-22",
              timeLabel: "12:30 p.m. CST",
              title: "Shots fired in Dealey Plaza",
              trackId: "operational",
              label: "Elm Street window (approx. 12:29–12:31 CST)",
            },
          ],
        },
      },
      {
        id: "dp-step-2-official-baseline",
        stepNumber: 2,
        kicker: "12:30 p.m. CST · Official baseline",
        title: "TSBD 6th-floor SE window (CE 883/884 baseline)",
        prose: [
          "The Warren Commission Report tabulated two primary stations—Z225 (tsbd-window-generic) and Z313 (tsbd-window-lower-elm)—from the southeast sixth-floor bay of the Texas School Book Depository [doc:wc-report-1964] [event:tl-1963-11-22-shots-fired].",
          "The lightweight schematic on the right plots CE 884 baseline rays alongside attributed alternative origins without running WebGL or endorsing any single hypothesis.",
        ],
        citationIds: ["wc-report-1964"],
        eventIds: ["tl-1963-11-22-shots-fired"],
        stage: {
          kind: "dealey-plaza-schematic",
          title: "Schematic: Official baseline (TSBD SE)",
          caption:
            "Interactive 2D SVG sightline overview (not to survey scale). Open the 3D sandbox for CE 884 angles.",
          ariaTitle: "Dealey Plaza schematic showing official baseline ray from TSBD 6th-floor SE window",
          ariaDesc:
            "Diagram of Elm Street, Houston Street, TSBD building, Dal-Tex building, County Records building, and grassy knoll fence comparing official-baseline with attributed hypotheses.",
          activeBundleId: "official-baseline",
          activePresetId: "tsbd-window-generic",
          timestampLabel: "12:30 p.m. CST · Z225 / Z313",
          attributionNote:
            "Official baseline reflects CE 883/884 figures in Warren Commission Vol. 17. Alternate lines represent attributed hypotheses only.",
          lines: [
            {
              id: "line-tsbd-z225",
              bundleId: "official-baseline",
              presetId: "tsbd-window-generic",
              label: "TSBD SE → Z225 (tsbd-window-generic)",
              originLabel: "TSBD 6F SE",
              targetLabel: "Elm Z225",
              statusNote: "CE 884 baseline",
              attribution: "Warren Commission Vol. 17 (CE 884)",
              x1: 248,
              y1: 92,
              x2: 266,
              y2: 222,
              colorVar: "--cat-investigation",
            },
            {
              id: "line-tsbd-z313",
              bundleId: "official-baseline",
              presetId: "tsbd-window-lower-elm",
              label: "TSBD SE → Z313 (tsbd-window-lower-elm)",
              originLabel: "TSBD 6F SE",
              targetLabel: "Elm Z313",
              statusNote: "CE 884 / CE 902 readout",
              attribution: "Warren Commission Vol. 17–18",
              x1: 248,
              y1: 92,
              x2: 196,
              y2: 256,
              colorVar: "--accent",
              dashed: true,
            },
            {
              id: "line-files-knoll",
              bundleId: "files-outfit",
              presetId: "knoll-candidate-line",
              label: "Knoll Fence → Z313 (knoll-candidate-line)",
              originLabel: "Grassy Knoll",
              targetLabel: "Elm Z313",
              statusNote: "Attributed hypothesis",
              attribution: "James Files / Chicago Outfit bundle",
              x1: 120,
              y1: 136,
              x2: 196,
              y2: 256,
              colorVar: "--cat-operational",
              dashed: true,
            },
            {
              id: "line-daltex",
              bundleId: "fiester-plumlee",
              label: "Dal-Tex 2F → Z225",
              originLabel: "Dal-Tex 2F",
              targetLabel: "Elm Z225",
              statusNote: "Attributed hypothesis",
              attribution: "Fiester / Plumlee & crossfire bundles",
              x1: 416,
              y1: 112,
              x2: 266,
              y2: 222,
              colorVar: "--cat-release",
              dashed: true,
            },
            {
              id: "line-records",
              bundleId: "three-team-crossfire",
              label: "Records Bldg Roof → Z225",
              originLabel: "Records Roof",
              targetLabel: "Elm Z225",
              statusNote: "Attributed hypothesis",
              attribution: "Three-team crossfire bundle",
              x1: 438,
              y1: 230,
              x2: 266,
              y2: 222,
              colorVar: "--cat-biographical",
              dashed: true,
            },
          ],
        },
      },
      {
        id: "dp-step-3-knoll-acoustic",
        stepNumber: 3,
        kicker: "12:30 p.m. CST · Knoll & acoustics",
        title: "Grassy knoll candidate line and HSCA dictabelt",
        prose: [
          "During 1978–1979, the House Select Committee on Assassinations evaluated a Dallas Police dictabelt recording and concluded there was a high probability of a shot from the grassy knoll area [doc:hsca-acoustics-report] [doc:hsca-final-report].",
          "Four years later, the 1982 NAS/Ramsey Panel contested that acoustic synchronization [event:tl-1982-05-14-nas-ramsey]. This focused schematic compares the knoll-candidate-line and Dal-Tex rays from the files-outfit bundle alongside the official-baseline TSBD ray (see Step 2 for all four bundles).",
        ],
        citationIds: ["hsca-acoustics-report", "hsca-final-report"],
        eventIds: ["tl-1978-12-29-hsca-acoustic", "tl-1982-05-14-nas-ramsey"],
        stage: {
          kind: "dealey-plaza-schematic",
          title: "Schematic: Grassy knoll comparison (files-outfit)",
          caption:
            "Focused schematic showing the official-baseline TSBD ray alongside the files-outfit knoll and Dal-Tex rays. Compare all four bundles in Step 2 or the 3D sandbox.",
          ariaTitle: "Dealey Plaza schematic comparing knoll candidate line and Dal-Tex ray",
          ariaDesc:
            "Interactive diagram highlighting the James Files / Chicago Outfit attributed hypothesis bundle compared with the TSBD official baseline.",
          activeBundleId: "files-outfit",
          activePresetId: "knoll-candidate-line",
          timestampLabel: "12:30 p.m. CST · Z225–Z313",
          attributionNote:
            "The files-outfit bundle pairs a grassy knoll fence claim with a Dal-Tex 2nd-floor line for visual comparison only.",
          lines: [
            {
              id: "line-tsbd-z313-ref",
              bundleId: "official-baseline",
              presetId: "tsbd-window-lower-elm",
              label: "TSBD SE → Z313 (official-baseline)",
              originLabel: "TSBD 6F SE",
              targetLabel: "Elm Z313",
              statusNote: "CE 884 baseline",
              attribution: "Warren Commission Vol. 17",
              x1: 248,
              y1: 92,
              x2: 196,
              y2: 256,
              colorVar: "--cat-investigation",
            },
            {
              id: "line-files-active",
              bundleId: "files-outfit",
              presetId: "knoll-candidate-line",
              label: "Knoll Fence → Z313 (files-outfit)",
              originLabel: "Grassy Knoll",
              targetLabel: "Elm Z313",
              statusNote: "Attributed hypothesis",
              attribution: "James Files / Chicago Outfit bundle",
              x1: 120,
              y1: 136,
              x2: 196,
              y2: 256,
              colorVar: "--cat-operational",
              dashed: true,
            },
            {
              id: "line-daltex-active",
              bundleId: "files-outfit",
              label: "Dal-Tex 2F → Z225 (files-outfit)",
              originLabel: "Dal-Tex 2F",
              targetLabel: "Elm Z225",
              statusNote: "Attributed hypothesis",
              attribution: "Nicoletti / Dal-Tex hypothesis",
              x1: 416,
              y1: 112,
              x2: 266,
              y2: 222,
              colorVar: "--cat-release",
              dashed: true,
            },
          ],
        },
      },
      {
        id: "dp-step-4-crossfire-bundles",
        stepNumber: 4,
        kicker: "Attributed comparison",
        title: "Fiester/Plumlee and three-team crossfire hypotheses",
        prose: [
          "Other published reconstructions propose multi-origin geometries, modeled in the trajectory sandbox as fiester-plumlee (South Knoll, Dal-Tex, and TSBD SE) and three-team-crossfire (adding the County Records Building roof).",
          "Comparing all four bundles inside a single coordinate frame highlights where witness claims, physical elevation, and line-of-sight constraints agree or conflict.",
        ],
        citationIds: ["wc-report-1964", "hsca-final-report"],
        stage: {
          kind: "comparison-split",
          title: "Official inquiry vs. multi-origin bundles",
          caption: "Each line reflects explicit attribution, not endorsed fact.",
          left: {
            heading: "Official baseline (official-baseline)",
            items: [
              "TSBD 6th-floor SE window (CE 883/884).",
              "Three shots concluded by the 1964 Warren Commission [doc:wc-report-1964].",
              "Evaluated alongside CE 399 custody and Zapruder Z225/Z313 readouts.",
            ],
            sourceNote: "Warren Commission Report (1964)",
          },
          right: {
            heading: "Attributed alternate bundles",
            items: [
              "files-outfit: grassy knoll fence + Dal-Tex 2nd floor.",
              "fiester-plumlee: South Knoll + Dal-Tex + TSBD SE.",
              "three-team-crossfire: TSBD SE + Dal-Tex + County Records roof + knoll fence.",
            ],
            sourceNote: "HSCA acoustics & secondary researcher reconstructions",
          },
        },
      },
      {
        id: "dp-step-5-parkland",
        stepNumber: 5,
        kicker: "12:35 – 1:00 p.m. CST · Medical handoff",
        title: "Transit to Parkland and initial clinical notes",
        prose: [
          "Following the rapid departure under the Triple Underpass, the limousine reached Parkland Memorial Hospital minutes after the shots. President Kennedy was pronounced dead at 1:00 p.m. CST [event:tl-1963-11-22-parkland-1pm].",
          "Comparing Trauma Room 1 descriptions against the evening Bethesda autopsy report remains a core evidentiary review topic in the Parkland & Bethesda dossier.",
        ],
        citationIds: ["wc-report-1964", "ps-arrb-report"],
        eventIds: ["tl-1963-11-22-parkland-1pm"],
        stage: {
          kind: "document-excerpt",
          title: "Primary record baseline",
          caption: "Excerpt from the September 24, 1964 Warren Commission Report.",
          documentId: "wc-report-1964",
          attribution: "Warren Commission Report · NAID 193887",
          excerpt:
            "The Commission has found no evidence that either Lee Harvey Oswald or Jack Ruby was part of any conspiracy, domestic or foreign, to assassinate President Kennedy.",
        },
      },
      {
        id: "dp-step-6-oak-cliff",
        stepNumber: 6,
        kicker: "1:15 – 2:38 p.m. CST · Oak Cliff & Love Field",
        title: "Tippit shooting, Texas Theatre arrest, and oath",
        prose: [
          "At roughly 1:15 p.m. CST Officer J. D. Tippit was shot in Oak Cliff [event:tl-1963-11-22-tippit], followed by Oswald's arrest inside the Texas Theatre at 1:50 p.m. CST [event:tl-1963-11-22-theatre-arrest].",
          "At 2:38 p.m. CST Lyndon B. Johnson took the presidential oath aboard Air Force One at Love Field [event:tl-1963-11-22-lbj-sworn].",
        ],
        citationIds: ["fbi-hoover-memo-nov24"],
        eventIds: [
          "tl-1963-11-22-tippit",
          "tl-1963-11-22-theatre-arrest",
          "tl-1963-11-22-lbj-sworn",
        ],
        stage: {
          kind: "timeline-focus",
          title: "Dallas afternoon progression",
          caption: "Events from Oak Cliff through Love Field departure.",
          startDate: "1963-11-22",
          endDate: "1963-11-22",
          events: [
            {
              id: "tl-1963-11-22-tippit",
              date: "1963-11-22",
              timeLabel: "1:15 p.m. CST",
              title: "Murder of Officer J. D. Tippit",
              trackId: "operational",
              label: "East 10th & Patton Ave.",
            },
            {
              id: "tl-1963-11-22-theatre-arrest",
              date: "1963-11-22",
              timeLabel: "1:50 p.m. CST",
              title: "Oswald arrested at the Texas Theatre",
              trackId: "operational",
              label: "231 W. Jefferson Blvd.",
            },
            {
              id: "tl-1963-11-22-lbj-sworn",
              date: "1963-11-22",
              timeLabel: "2:38 p.m. CST",
              title: "Lyndon Johnson sworn in as President",
              trackId: "operational",
              label: "Air Force One, Love Field",
            },
          ],
        },
      },
      {
        id: "dp-step-7-sunday",
        stepNumber: 7,
        kicker: "November 24, 1963 · 11:21 a.m. CST",
        title: "Basement transfer and immediate public posture",
        prose: [
          "Two days later, Jack Ruby shot Oswald during the Dallas Police basement transfer [event:tl-1963-11-24-ruby-shoots-oswald], ending any criminal trial. FBI FD-302 statements documented Ruby's headquarters visits [doc:dallas-police-fd302-dec3], and Hoover wrote his November 24 memo hours later [doc:fbi-hoover-memo-nov24].",
          "Continue directly to the 72-hour Dallas view, the Dealey Plaza witness map, or the 3D trajectory sandbox.",
        ],
        citationIds: ["dallas-police-fd302-dec3", "fbi-hoover-memo-nov24", "ruby-polygraph-transcript"],
        eventIds: ["tl-1963-11-24-ruby-shoots-oswald", "tl-1963-11-24-oswald-dies"],
        stage: {
          kind: "entity-network",
          title: "Connected Dealey Plaza & Dallas entities",
          caption: "Jump to allowlisted entity dossiers across the archive.",
          nodes: [
            { id: "oswald", label: "Lee Harvey Oswald", role: "Principal figure", href: "/entity/oswald" },
            { id: "connally", label: "John Connally", role: "Motorcade witness", href: "/entity/connally" },
            { id: "zapruder", label: "Abraham Zapruder", role: "8mm film camera", href: "/entity/zapruder" },
            { id: "ruby", label: "Jack Ruby", role: "Nov 24 basement shooting", href: "/entity/ruby" },
          ],
          edges: [
            { from: "Zapruder film", to: "CE 884", label: "Frame station reference" },
            { from: "Dallas Police", to: "FBI FD-302", label: "Transfer custody statements" },
          ],
        },
      },
    ],
    documentRefs: pickDocRefs([
      "secret-service-trip-report",
      "wc-report-1964",
      "hsca-acoustics-report",
      "hsca-final-report",
      "ps-arrb-report",
      "fbi-hoover-memo-nov24",
      "dallas-police-fd302-dec3",
      "ruby-polygraph-transcript",
    ]),
  },
  {
    slug: "mexico-city-to-arrb-releases",
    title: "From Mexico City 1963 to the 2025 Release Waves",
    subtitle: "How six days of station cables became a sixty-year declassification trail",
    eyebrow: "Archival provenance walkthrough",
    summary:
      "Follow the documentary arc from Oswald's September 1963 Mexico City visit and CIA counterintelligence routing through the Church Committee, HSCA, ARRB, and the 2017–2026 National Archives releases.",
    readTimeLabel: "7 min read · 6 steps",
    attributionNote:
      "Archival provenance walkthrough built from verified NAID references and sql/22 release milestones. Redaction persistence is described without inferring covert motive.",
    updatedAt: UPDATED_AT,
    relatedTopicSlugs: ["mexico-city", "cia", "church-committee", "hsca", "arrb-releases"],
    steps: [
      {
        id: "mc-step-1-cables",
        stepNumber: 1,
        kicker: "September – October 1963",
        title: "Embassy contacts and the October 8 station cable",
        prose: [
          "During late September 1963, Oswald visited the Cuban Consulate and Soviet Embassy in Mexico City [event:tl-1963-09-27-oswald-mexico-city]. On October 8 the station dispatched its cable reporting contact with Valery V. Kostikov [doc:mexico-city-cable-oct8].",
          "The travel followed Oswald's June 1963 passport reissuance in New Orleans [doc:state-dept-oswald-passport].",
        ],
        citationIds: ["mexico-city-cable-oct8", "state-dept-oswald-passport"],
        eventIds: ["tl-1963-09-27-oswald-mexico-city"],
        stage: {
          kind: "document-excerpt",
          title: "October 8 station cable",
          caption: "CIA Station Mexico City to Headquarters (RG 263).",
          documentId: "mexico-city-cable-oct8",
          attribution: "NAID 104-10015-10048 · 2022 release set",
          excerpt:
            "ON 1 OCTOBER 1963, AN AMERICAN MALE SPOKE BROKEN RUSSIAN, IDENTIFIED HIMSELF AS LEE OSWALD, STATED HE HAD BEEN AT SOVEMB ON 28 SEPT AND SPOKEN WITH CONSUL KOSTIKOV.",
        },
      },
      {
        id: "mc-step-2-ci-routing",
        stepNumber: 2,
        kicker: "October 4–10, 1963",
        title: "Counterintelligence routing and omitted FBI reports",
        prose: [
          "Routing logs show Jane Roman read an FBI New Orleans report on October 4 [event:tl-1963-10-04-roman-reads-fbi-report]—six days before signing the HQ response cable to Mexico City [event:tl-1963-10-10-roman-signs-cable].",
          "The companion routing memorandum initialed by James J. Angleton [doc:angleton-memo-ci-routing] became a centerpiece of later interagency scrutiny.",
        ],
        citationIds: ["angleton-memo-ci-routing", "oswald-201-file-vol1"],
        eventIds: ["tl-1963-10-04-roman-reads-fbi-report", "tl-1963-10-10-roman-signs-cable"],
        stage: {
          kind: "entity-network",
          title: "October 1963 routing chain",
          caption: "Allowlisted agency and officer dossiers connected to the cable.",
          nodes: [
            { id: "win-scott", label: "Winston M. Scott", role: "Chief of Station, Mexico City", href: "/entity/win-scott" },
            { id: "goodpasture", label: "Anne Goodpasture", role: "Mexico City case officer", href: "/entity/goodpasture" },
            { id: "jane-roman", label: "Jane Roman", role: "CI/Liaison officer", href: "/entity/jane-roman" },
            { id: "angleton", label: "James J. Angleton", role: "Chief, CI Staff", href: "/entity/angleton" },
          ],
          edges: [
            { from: "Mexico City", to: "CI/SIG", label: "Oct 8 cable traffic" },
            { from: "FBI report", to: "Jane Roman", label: "Oct 4 report read; Oct 10 cable omission" },
          ],
        },
      },
      {
        id: "mc-step-3-warren-church",
        stepNumber: 3,
        title: "From Warren Commission summaries to Church Book V",
        kicker: "1964 – 1976",
        prose: [
          "The Warren Commission published its findings in 1964 [doc:wc-report-1964] [event:tl-1964-09-24-wc-report] without full access to CIA counterintelligence files or anti-Castro operations.",
          "Twelve years later, Senate Church Committee Book V [doc:ps-church-book-v] [event:tl-1976-04-23-church-report] documented those agency omissions formally.",
        ],
        citationIds: ["wc-report-1964", "ps-church-book-v"],
        eventIds: ["tl-1964-09-24-wc-report", "tl-1976-04-23-church-report"],
        stage: {
          kind: "spatial-diagram",
          title: "Record-custody lanes across inquiries",
          caption: "How agency records moved into congressional and National Archives review.",
          ariaTitle: "Schematic showing five JFK record-custody lanes converging on the National Archives Collection",
          ariaDesc:
            "Biographical, operational, investigation, release, and death tracks converge inside the JFK Assassination Records Collection.",
          lanes: [
            {
              id: "lane-bio",
              label: "Biographical & State Dept",
              host: "RG 59 / RG 127",
              detail: "Passport applications, Marine record, embassy appearances.",
              tone: "biographical",
            },
            {
              id: "lane-op",
              label: "Station & CI Traffic",
              host: "RG 263",
              detail: "201 file, Mexico City cables, JMWAVE reports, CI routing.",
              tone: "operational",
            },
            {
              id: "lane-inv",
              label: "Inquiries & Oversight",
              host: "RG 272 / RG 233",
              detail: "Warren Commission, Church Book V, HSCA liaison files.",
              tone: "investigation",
            },
            {
              id: "lane-rel",
              label: "Declassification Waves",
              host: "RG 541 / NARA",
              detail: "ARRB determinations and 2017–2026 release tranches.",
              tone: "release",
            },
          ],
          legend: [
            { label: "RG", meaning: "National Archives Record Group." },
            { label: "Edition diffs", meaning: "Later drops frequently re-release earlier RIFs with fewer redactions." },
          ],
        },
      },
      {
        id: "mc-step-4-hsca-liaison",
        stepNumber: 4,
        kicker: "1976 – 1979",
        title: "HSCA access rules and segregated collections",
        prose: [
          "Investigators for the House Select Committee worked inside CIA liaison constraints documented in the segregated liaison file [doc:hsca-cia-liaison-file].",
          "While the Committee issued its final report in March 1979 [doc:hsca-final-report] [event:tl-1979-03-29-hsca-report], large boxes of supporting notes remained classified for nearly two decades.",
        ],
        citationIds: ["hsca-cia-liaison-file", "hsca-final-report"],
        eventIds: ["tl-1979-03-29-hsca-report"],
        stage: {
          kind: "document-excerpt",
          title: "HSCA – CIA Liaison terms",
          caption: "Segregated investigative collection (RG 233).",
          documentId: "hsca-cia-liaison-file",
          attribution: "NAID 180-10143-10440",
          excerpt:
            "Staff access to CIA holdings is coordinated through the Office of Legislative Counsel on a need-to-know basis; all notes taken on CIA premises remain classified pending review.",
        },
      },
      {
        id: "mc-step-5-arrb",
        stepNumber: 5,
        kicker: "1992 – 1998",
        title: "The JFK Records Act and ARRB declassification",
        prose: [
          "Signed in October 1992 [event:tl-1992-10-26-jfk-act], the Act created the ARRB to test agency postponements against statutory harm criteria.",
          "By September 1998 [event:tl-1998-09-30-arrb-report], the Board documented over 4 million transferred pages in its Final Report [doc:ps-arrb-report].",
        ],
        citationIds: ["ps-arrb-report"],
        eventIds: ["tl-1992-10-26-jfk-act", "tl-1998-09-30-arrb-report"],
        stage: {
          kind: "comparison-split",
          title: "Pre-1992 vs. JFK Records Act posture",
          caption: "How statutory presumption changed archival access.",
          left: {
            heading: "Pre-1992 agency custody",
            items: [
              "Classified under agency-specific exemptions.",
              "Congressional notes held in segregated files.",
              "FOIA litigation required record-by-record suits.",
            ],
            sourceNote: "HSCA – CIA Liaison File (RG 233)",
          },
          right: {
            heading: "Post-1992 JFK Collection",
            items: [
              "Statutory presumption of immediate public disclosure.",
              "Independent Review Board required written postponement justification.",
              "Centralized indexing at NARA with Record Identification Numbers.",
            ],
            sourceNote: "ARRB Final Report (1998)",
          },
        },
      },
      {
        id: "mc-step-6-modern-waves",
        stepNumber: 6,
        kicker: "2017 – 2026",
        title: "Modern NARA release waves and edition tracking",
        prose: [
          "Successive releases arrived across 2017–2018 [event:tl-2018-04-26-release-2], 2021 [event:tl-2021-12-15-release-3], 2022 [event:tl-2022-12-15-release-4], and 2023 [event:tl-2023-06-27-release-5].",
          "Following Executive Order 14176 [event:tl-2025-01-23-eo-14176], NARA released roughly 63,000 pages in March 2025 [event:tl-2025-03-18-release-6a]—lifting redactions in files including Oswald's 201 file [doc:oswald-201-file-vol1]—and posted a January 2026 batch [event:tl-2026-01-30-release-7] awaiting manifest ingestion.",
        ],
        citationIds: ["oswald-201-file-vol1", "mexico-city-cable-oct8"],
        eventIds: [
          "tl-2018-04-26-release-2",
          "tl-2022-12-15-release-4",
          "tl-2025-01-23-eo-14176",
          "tl-2025-03-18-release-6a",
          "tl-2026-01-30-release-7",
        ],
        stage: {
          kind: "timeline-focus",
          title: "Modern release sequence (2017–2026)",
          caption: "Staged drops tracked inside the archive release catalog.",
          startDate: "2017-07-24",
          endDate: "2026-01-30",
          events: [
            {
              id: "tl-2018-04-26-release-2",
              date: "2018-04-26",
              title: "April 2018 wave (19,045 docs)",
              trackId: "release",
              label: "release_set='2017-2018'",
            },
            {
              id: "tl-2022-12-15-release-4",
              date: "2022-12-15",
              title: "December 2022 wave (~13,200 docs)",
              trackId: "release",
              label: "release_set='2022'",
            },
            {
              id: "tl-2025-03-18-release-6a",
              date: "2025-03-18",
              title: "March 18, 2025 EO 14176 wave (~63,000 pp.)",
              trackId: "release",
              label: "Unredacted re-releases",
            },
            {
              id: "tl-2026-01-30-release-7",
              date: "2026-01-30",
              title: "January 2026 wave (140 PDFs)",
              trackId: "release",
              label: "Pending manifest ingest",
            },
          ],
        },
      },
    ],
    documentRefs: pickDocRefs([
      "mexico-city-cable-oct8",
      "state-dept-oswald-passport",
      "angleton-memo-ci-routing",
      "oswald-201-file-vol1",
      "wc-report-1964",
      "ps-church-book-v",
      "hsca-cia-liaison-file",
      "hsca-final-report",
      "ps-arrb-report",
    ]),
  },
  {
    slug: "oswald-1959-minsk-to-new-orleans-1963",
    title: "Oswald, 1959–1963: Minsk to New Orleans",
    subtitle: "From Moscow and Minsk residency through repatriation, Dallas, and summer 1963 New Orleans records",
    eyebrow: "Biographical & routing walkthrough",
    summary:
      "Trace Lee Harvey Oswald's documented paper trail from his 1959 Marine discharge and Moscow embassy appearance through Minsk residency, the June 1962 return, summer 1963 New Orleans FPCC activity, and the September–October lead-in to Mexico City.",
    readTimeLabel: "7 min read · 6 steps",
    attributionNote:
      "Neutral archival walkthrough built from verified NAID references and canonical timeline records. Appearance in a record is not an accusation; competing interpretations are attributed to their originating inquiries.",
    updatedAt: UPDATED_AT,
    relatedTopicSlugs: [
      "oswald-defection-ussr",
      "cia-201-file-history",
      "new-orleans-1963",
      "fair-play-for-cuba",
      "mexico-city",
    ],
    steps: [
      {
        id: "omn-step-1-moscow",
        stepNumber: 1,
        kicker: "September – October 1959",
        title: "Marine discharge and the Moscow embassy appearance",
        prose: [
          "Lee Harvey Oswald enlisted in the U.S. Marine Corps in October 1956 [event:tl-1956-10-24-oswald-enlists], serving under MOS 6741 in aviation electronics at MCAS Atsugi before his September 11, 1959 release from active duty at MCAS El Toro to the reserve [doc:oswald-marines-service-record].",
          "On October 31, 1959, he appeared at the U.S. Embassy in Moscow and declared his intent to renounce U.S. citizenship [event:tl-1959-10-31-oswald-moscow]. State Department passport files anchor both his travel documentation and the later July 9, 1961 surrender of his prior passport in Moscow [doc:state-dept-oswald-passport].",
        ],
        citationIds: ["oswald-marines-service-record", "state-dept-oswald-passport"],
        eventIds: ["tl-1956-10-24-oswald-enlists", "tl-1959-10-31-oswald-moscow"],
        stage: {
          kind: "timeline-focus",
          title: "Military service to Moscow",
          caption: "Canonical timeline anchors preceding the Minsk residency period.",
          startDate: "1956-10-24",
          endDate: "1959-10-31",
          events: [
            {
              id: "tl-1956-10-24-oswald-enlists",
              date: "1956-10-24",
              title: "Oswald enlists in the U.S. Marine Corps",
              trackId: "biographical",
              label: "MOS 6741 aviation electronics (RG 127)",
            },
            {
              id: "tl-1959-10-31-oswald-moscow",
              date: "1959-10-31",
              title: "Oswald declares intent to defect",
              trackId: "biographical",
              label: "U.S. Embassy, Moscow",
            },
          ],
        },
      },
      {
        id: "omn-step-2-minsk-201",
        stepNumber: 2,
        kicker: "1960 – 1961 · Minsk & CIA registry",
        title: "Minsk residency and the December 1960 CIA 201 file",
        prose: [
          "Resettled in Minsk, Belorussian SSR, Oswald worked at the Gorizont radio and television factory and married Marina Nikolaevna Prusakova in April 1961, as later synthesized in the Warren Commission Report [doc:wc-report-1964].",
          "More than thirteen months after the Moscow embassy visit [event:tl-1959-10-31-oswald-moscow], the CIA opened Volume I of Oswald's 201 personality file on December 9, 1960 [doc:oswald-201-file-vol1]. Later, a 1968 Soviet Russia Division summary recorded defector Yuri Nosenko's statement that the KGB held no operational interest in Oswald during Minsk residency [doc:nosenko-debriefing-summary], an assessment debated within Counterintelligence Staff.",
        ],
        citationIds: [
          "oswald-201-file-vol1",
          "nosenko-debriefing-summary",
          "wc-report-1964",
        ],
        eventIds: ["tl-1959-10-31-oswald-moscow"],
        stage: {
          kind: "document-excerpt",
          title: "CIA 201 File, Volume I",
          caption: "Personality file opening entry (RG 263, 2025 release set).",
          documentId: "oswald-201-file-vol1",
          attribution: "NAID 104-10004-10156 · Released in part (2025 release set)",
          excerpt:
            "Subject LEE HARVEY OSWALD, former U.S. Marine, is reported to have renounced his U.S. citizenship in Moscow on October 31, 1959. A 201 file is opened on this date.",
        },
      },
      {
        id: "omn-step-3-return-texas",
        stepNumber: 3,
        kicker: "June 1962 – April 1963 · Repatriation & Dallas",
        title: "June 1962 return, Fort Worth FBI interview, and North Texas",
        prose: [
          "Oswald arrived in New York on June 13, 1962, with Marina and infant daughter June, reached Fort Worth on June 14, and underwent his first post-return FBI interview there on June 26, 1962 [event:tl-1962-06-13-oswald-returns] [doc:wc-report-1964].",
          "Subsequent domestic records in North Texas span the April 10, 1963 shooting at Major General Edwin A. Walker's residence [event:tl-1963-04-10-walker-shooting], reviewed alongside photographic evidence and notes in a 1998 ARRB staff memorandum [doc:arrb-oswald-walker], before the couple relocated to New Orleans later that spring.",
        ],
        citationIds: ["wc-report-1964", "arrb-oswald-walker"],
        eventIds: ["tl-1962-06-13-oswald-returns", "tl-1963-04-10-walker-shooting"],
        stage: {
          kind: "comparison-split",
          title: "Repatriation vs. spring 1963 Dallas records",
          caption: "Distinct investigative layers between June 1962 and April 1963.",
          left: {
            heading: "Repatriation record (June 1962)",
            items: [
              "Prior passport surrendered in Moscow on July 9, 1961 [doc:state-dept-oswald-passport].",
              "June 13, 1962 arrival in New York with Marina and daughter June [event:tl-1962-06-13-oswald-returns].",
              "Fort Worth arrival on June 14 and first post-return FBI interview on June 26, 1962 [doc:wc-report-1964].",
            ],
            sourceNote: "RG 59 Passport File & Warren Commission Report",
          },
          right: {
            heading: "Dallas spring record (April 1963)",
            items: [
              "April 10, 1963 rifle shot at Gen. Walker's residence [event:tl-1963-04-10-walker-shooting].",
              "Backyard photographs, reconnaissance photo, and note reviewed in 1998 [doc:arrb-oswald-walker].",
              "Relocation from North Texas to New Orleans later that spring [doc:wc-report-1964].",
            ],
            sourceNote: "ARRB Staff Memo (NAID 180-10110-10009)",
          },
        },
      },
      {
        id: "omn-step-4-new-orleans-fpcc",
        stepNumber: 4,
        kicker: "June – August 1963 · New Orleans",
        title: "Passport reissuance, FPCC leafleting, and exile reporting",
        prose: [
          "State Department records document a replacement passport issued to Oswald in New Orleans on June 25, 1963 [doc:state-dept-oswald-passport]. During August 1963, he distributed pro-Castro Fair Play for Cuba Committee handbills on New Orleans streets, prompting local police contact and local media appearances summarized by the Warren Commission [doc:wc-report-1964].",
          "A November 15, 1963 CIA JMWAVE station report recorded that Miami DRE exile leadership maintained contact with its New Orleans delegate, who reported an August encounter with Oswald [doc:cuba-project-jmwave]. The Commission concluded the local FPCC chapter operated largely as an individual effort, while noting unresolved questions over select handbill addresses.",
        ],
        citationIds: [
          "state-dept-oswald-passport",
          "cuba-project-jmwave",
          "wc-report-1964",
        ],
        stage: {
          kind: "document-excerpt",
          title: "Department of State Passport File",
          caption: "June 1963 New Orleans reissuance referencing prior Moscow surrender (RG 59).",
          documentId: "state-dept-oswald-passport",
          attribution: "NAID 2110042 · Department of State (RG 59)",
          excerpt:
            "Passport issued to LEE HARVEY OSWALD on 25 June 1963 at New Orleans, Louisiana. Prior passport surrendered at Moscow, 9 July 1961.",
        },
      },
      {
        id: "omn-step-5-mexico-lead-in",
        stepNumber: 5,
        kicker: "September 27 – October 10, 1963 · Boundary & routing",
        title: "Departure to Mexico City and the October 4–10 routing gap",
        prose: [
          "Leaving New Orleans in late September, Oswald visited the Cuban Consulate and Soviet Embassy in Mexico City [event:tl-1963-09-27-oswald-mexico-city]. Marina Oswald later testified to the Warren Commission that she objected to the trip when he discussed traveling onward to Cuba [doc:marina-oswald-testimony-feb3].",
          "On October 8, the Mexico City station cabled Headquarters reporting contact with Valery V. Kostikov [doc:mexico-city-cable-oct8]. Routing logs establish that Jane Roman read an FBI report on Oswald's New Orleans activities on October 4 [event:tl-1963-10-04-roman-reads-fbi-report], yet the October 10 reply cable she signed omitted those intervening September reports [event:tl-1963-10-10-roman-signs-cable]; a companion CI routing memorandum initialed by James J. Angleton logged the underlying Mexico City cable for CI/SIG review [doc:angleton-memo-ci-routing].",
        ],
        citationIds: [
          "marina-oswald-testimony-feb3",
          "mexico-city-cable-oct8",
          "angleton-memo-ci-routing",
        ],
        eventIds: [
          "tl-1963-09-27-oswald-mexico-city",
          "tl-1963-10-04-roman-reads-fbi-report",
          "tl-1963-10-10-roman-signs-cable",
        ],
        stage: {
          kind: "entity-network",
          title: "New Orleans to Mexico City routing network",
          caption: "Allowlisted principal and CIA Counterintelligence dossiers linked across late September and October 1963.",
          nodes: [
            { id: "oswald", label: "Lee Harvey Oswald", role: "Subject of travel & FPCC reports", href: "/entity/oswald" },
            { id: "marina-oswald", label: "Marina Oswald", role: "1964 travel testimony", href: "/entity/marina-oswald" },
            { id: "jane-roman", label: "Jane Roman", role: "CI/Liaison officer", href: "/entity/jane-roman" },
            { id: "angleton", label: "James J. Angleton", role: "Chief, CI Staff", href: "/entity/angleton" },
          ],
          edges: [
            { from: "New Orleans FBI", to: "Jane Roman", label: "Oct 4 report read; omitted Oct 10" },
            { from: "Mexico City", to: "CI/SIG", label: "Oct 8 cable & routing memo" },
          ],
        },
      },
      {
        id: "omn-step-6-oversight-layers",
        stepNumber: 6,
        kicker: "1964 – 1998 · Archival synthesis",
        title: "How later inquiries reviewed the 1959–1963 paper trail",
        prose: [
          "Across three decades of federal review, investigators reassessed the same 1959–1963 record layers under expanding disclosure rules: the 1964 Warren Commission synthesized FBI, State Department, and CIA submissions [doc:wc-report-1964], Senate Church Committee Book V documented interagency sharing omissions including New Orleans and Mexico City traffic [doc:ps-church-book-v], and the 1979 HSCA revisited exile and intelligence files alongside prior claims [doc:hsca-final-report].",
          "During the 1990s, the Assassination Records Review Board transferred underlying military, consular, and agency files to the National Archives [doc:ps-arrb-report]. Together, those four layers separate contemporaneous 1959–1963 records from later interpretive narratives before the story turns to Dealey Plaza or the 2025 release waves.",
        ],
        citationIds: [
          "wc-report-1964",
          "ps-church-book-v",
          "hsca-final-report",
          "ps-arrb-report",
        ],
        stage: {
          kind: "spatial-diagram",
          title: "1959–1963 record layers across federal inquiries",
          caption: "Military, consular, station, and oversight records separated by originating agency and release era.",
          ariaTitle: "Schematic showing four record layers covering Oswald from 1959 through 1963 and later federal reviews",
          ariaDesc:
            "Biographical, operational, investigation, and release lanes organize records from Moscow and Minsk through New Orleans, Mexico City, and the ARRB transfers.",
          lanes: [
            {
              id: "omn-lane-bio",
              label: "Military & Passport Files",
              host: "RG 127 / RG 59",
              detail: "Marine Corps service record (1956–1959), Moscow surrender, and June 1963 reissuance.",
              tone: "biographical",
            },
            {
              id: "omn-lane-op",
              label: "Station & CI Registry",
              host: "RG 263",
              detail: "Oswald 201 file, Nosenko Minsk debriefing summary, JMWAVE, and October 1963 cables.",
              tone: "operational",
            },
            {
              id: "omn-lane-inv",
              label: "Federal Inquiries",
              host: "RG 272 / RG 46 / RG 233",
              detail: "Warren Commission Report (1964), Church Book V (1976), and HSCA review (1979).",
              tone: "investigation",
            },
            {
              id: "omn-lane-rel",
              label: "ARRB & NARA Collection",
              host: "RG 541 / NARA",
              detail: "Staff memoranda, Walker photo review, and centralized public release transfers.",
              tone: "release",
            },
          ],
          legend: [
            { label: "Contemporaneous", meaning: "Created during 1956–1963 military, consular, or station actions." },
            { label: "Retrospective", meaning: "Synthesized later by the Warren Commission, Church Committee, HSCA, or ARRB." },
          ],
        },
      },
    ],
    documentRefs: pickDocRefs([
      "oswald-marines-service-record",
      "state-dept-oswald-passport",
      "oswald-201-file-vol1",
      "nosenko-debriefing-summary",
      "wc-report-1964",
      "arrb-oswald-walker",
      "cuba-project-jmwave",
      "marina-oswald-testimony-feb3",
      "mexico-city-cable-oct8",
      "angleton-memo-ci-routing",
      "ps-church-book-v",
      "hsca-final-report",
      "ps-arrb-report",
    ]),
  },
];

export function getJfkDossier(slug: string): TopicDossier<JfkTrackId> | null {
  return JFK_TOPIC_DOSSIERS.find((d) => d.slug === slug) ?? null;
}

export function getJfkStory(slug: string): StoryWalkthrough<JfkTrackId> | null {
  return JFK_STORIES.find((s) => s.slug === slug) ?? null;
}

export const JFK_EXPANDED_DOSSIERS: ReadonlyArray<TopicDossier<JfkTrackId>> =
  JFK_TOPIC_DOSSIERS.filter((d) =>
    [
      "parkland-and-bethesda",
      "zapruder-and-photography",
      "single-bullet-and-ballistics",
      "acoustic-evidence-hsca",
      "ruby-and-dallas-police",
      "conspiracy-hypotheses-matrix",
      "oswald-defection-ussr",
      "new-orleans-1963",
      "fair-play-for-cuba",
      "secret-service-motorcade",
      "cia-201-file-history",
      "fbi-dallas-field-office",
      "2017-2025-release-waves",
      "witness-testimony-index",
    ].includes(d.slug),
  );
