/**
 * Mock data layer.
 *
 * This module produces typed fixtures in the API contract shape.
 * Every API route reads from these fixtures; the UI never touches
 * these helpers directly.
 *
 * All copy is neutral and archival; no lorem ipsum, no sensational framing.
 */

import type {
  DocumentCard,
  DocumentDetail,
  EntityCard,
  EntityDetail,
  HomeResponse,
  MentionExcerpt,
  SearchResponse,
  SearchResult,
  SearchFilterInput,
  TopicCard,
  TopicDetail,
  TimelineEvent,
  EntityResponse,
  TopicResponse,
  DocumentResponse,
  EditorialFootnote,
  ConfidenceLevel,
  CryptonymEntry,
  BibliographyIndex,
  CaseTimelineCategory,
  CaseTimelineEvent,
  CaseTimelineIndex,
  CooccurrenceGraph,
  CooccurrenceLink,
  CooccurrenceNode,
  CompareResponse,
  CitationEntry,
  CitationType,
  EstablishedFact,
  EstablishedFactConfidence,
  EstablishedFactsIndex,
  OpenQuestionsArticle,
  OpenQuestionsIndexResponse,
  OpenQuestionThread,
  OpenQuestionsTopicCard,
  OpenQuestionsTopicResponse,
  PhysicalEvidenceCard,
  PhysicalEvidenceCategory,
  PhysicalEvidenceDetail,
  PhysicalEvidenceIndex,
  DealeyPlazaResponse,
  DealeyPlazaWitness,
} from "./api-types";
import { canonicalizeAgencyLabel } from "./agency-aliases";
import { normalizeArchiveIdentifierQuery } from "./cost-controls";
import { ocrCoverageSentence } from "./corpus-coverage";
import { computeDealeyPlazaBounds } from "./dealey-plaza-bounds";
import { addMediaAssetsToCooccurrenceGraph } from "./media-graph";
import {
  DOCUMENT_TYPE_LABELS,
  formatReleaseSetLabel,
  normalizeDocumentType,
} from "./search-document-types";
import {
  denseSearchFacetYears,
  rankedFacetValues,
  searchFacetCountScope,
  searchFiltersForMode,
  SEARCH_FACET_YEAR_BOUNDS,
  withoutFacetGroup,
  type SearchFacetGroup,
} from "./search-facets";

// ----------------------------------------------------------------------------
// Entities
// ----------------------------------------------------------------------------

const ENTITY_TABLE: Record<string, EntityDetail> = {
  oswald: {
    slug: "oswald",
    name: "Lee Harvey Oswald",
    type: "person",
    aliases: ["Lee H. Oswald", "Oswald", "LHO", "Alek J. Hidell", "O. H. Lee"],
    born: "1939-10-18",
    died: "1963-11-24",
    activeYears: "1956–1963",
    headline:
      "Former Marine whose life, travels, and final days are the central thread of every JFK investigation.",
    summary:
      "U.S. Marine veteran, defector to the Soviet Union, and the sole person charged by the Dallas Police Department with the assassination of President Kennedy on November 22, 1963.",
    description:
      "Lee Harvey Oswald served in the U.S. Marine Corps from 1956 to 1959 before defecting to the Soviet Union, where he lived in Minsk until 1962. After returning to the United States with his wife Marina, he worked briefly in Dallas and New Orleans, undertook a trip to Mexico City in late September 1963, and was arrested at the Texas Theatre on November 22, 1963. Approximately 45 minutes after the assassination of President Kennedy, Dallas Police Officer J. D. Tippit was shot and killed on East 10th Street in Oak Cliff; Oswald was charged with both murders the same day. He was shot and killed two days later by Dallas nightclub owner Jack Ruby while being transferred between jails.",
    href: "/entity/oswald",
    documentCount: 412,
    mentionCount: 2834,
  },
  ruby: {
    slug: "ruby",
    name: "Jack Ruby",
    type: "person",
    aliases: ["Jacob Rubenstein", "Jack Rubenstein", "Jack L. Ruby"],
    born: "1911-04-25",
    died: "1967-01-03",
    activeYears: "1947–1967",
    summary:
      "Dallas nightclub owner who shot Lee Harvey Oswald in the basement of Dallas Police Headquarters on November 24, 1963.",
    description:
      "Jack Ruby owned the Carousel Club and the Vegas Club in Dallas, Texas. He had long-running contacts with Dallas Police officers and was the subject of extensive FBI and Warren Commission inquiry into his movements in the days surrounding the assassination. He was convicted of Oswald's murder in March 1964. On October 5, 1966 the Texas Court of Criminal Appeals reversed the conviction; before a retrial could be held, Ruby died on January 3, 1967 of a pulmonary embolism while being treated for lung cancer at Parkland Memorial Hospital.",
    href: "/entity/ruby",
    documentCount: 188,
    mentionCount: 612,
  },
  cia: {
    slug: "cia",
    name: "Central Intelligence Agency",
    type: "org",
    aliases: ["CIA", "Central Intelligence Agency", "the Agency"],
    activeYears: "1947–present",
    summary:
      "U.S. foreign-intelligence agency whose Mexico City station, counterintelligence staff, and Cuban operations feature heavily in the JFK file releases.",
    description:
      "The Central Intelligence Agency's operational interest in Oswald predated the assassination by several years and is documented across station cables, 201 personality files, and counterintelligence correspondence. Agency holdings released under the President John F. Kennedy Assassination Records Collection Act of 1992 include materials from the Mexico City, Miami, and Directorate of Plans files.",
    href: "/entity/cia",
    documentCount: 1247,
    mentionCount: 8912,
  },
  fbi: {
    slug: "fbi",
    name: "Federal Bureau of Investigation",
    type: "org",
    aliases: ["FBI", "Bureau", "Federal Bureau of Investigation"],
    activeYears: "1908–present",
    summary:
      "Lead domestic investigating agency in the immediate hours and years after the assassination; maintained voluminous files on Oswald and Ruby.",
    description:
      "The Federal Bureau of Investigation conducted the first federal investigation of the assassination and supplied the Warren Commission with the majority of its evidentiary record. FBI holdings in the JFK Collection include the Oswald HQ and Dallas Field Office files, the Ruby file, and interview reports (FD-302 forms) covering thousands of witnesses.",
    href: "/entity/fbi",
    documentCount: 1633,
    mentionCount: 11204,
  },
  "warren-commission": {
    slug: "warren-commission",
    name: "Warren Commission",
    type: "org",
    aliases: [
      "President's Commission on the Assassination of President Kennedy",
      "Warren Commission",
    ],
    activeYears: "1963–1964",
    summary:
      "Presidential commission chaired by Chief Justice Earl Warren that produced the first federal assassination report in September 1964.",
    description:
      "Established by Executive Order 11130 on November 29, 1963, the Commission heard testimony from 552 witnesses and published its 888-page report along with 26 volumes of hearings and exhibits. Its records, including staff memoranda and unpublished exhibits, form a core layer of the National Archives JFK Collection.",
    href: "/entity/warren-commission",
    documentCount: 864,
    mentionCount: 5401,
  },
  hsca: {
    slug: "hsca",
    name: "House Select Committee on Assassinations",
    type: "org",
    aliases: ["HSCA", "House Select Committee on Assassinations"],
    activeYears: "1976–1979",
    summary:
      "1976–1979 congressional inquiry that re-examined the Kennedy and King assassinations and published a 12-volume appendix of evidence.",
    description:
      "The House Select Committee on Assassinations reviewed the forensic, acoustic, medical, and intelligence record surrounding the Kennedy and King assassinations. Its final report concluded that President Kennedy was 'probably assassinated as a result of a conspiracy' and recommended further investigation by the Department of Justice; its working files were transferred to the National Archives in the 1990s.",
    href: "/entity/hsca",
    documentCount: 527,
    mentionCount: 3380,
  },
  angleton: {
    slug: "angleton",
    name: "James J. Angleton",
    type: "person",
    aliases: ["James Jesus Angleton", "Angleton"],
    born: "1917-12-09",
    died: "1987-05-11",
    activeYears: "1954–1974",
    summary:
      "Chief of CIA Counterintelligence Staff from 1954 to 1974; supervised handling of the Oswald 201 file.",
    description:
      "As Chief of CIA Counterintelligence (1954–1974), James Angleton oversaw the agency's long-running molehunt and had direct knowledge of the pre-assassination Oswald file. His name appears on routing slips and correspondence throughout the CIA's JFK releases.",
    href: "/entity/angleton",
    documentCount: 96,
    mentionCount: 402,
  },
  hoover: {
    slug: "hoover",
    name: "J. Edgar Hoover",
    type: "person",
    aliases: ["J. Edgar Hoover", "Hoover", "The Director"],
    born: "1895-01-01",
    died: "1972-05-02",
    activeYears: "1924–1972",
    summary:
      "FBI Director whose personal memoranda document the Bureau's hour-by-hour response to the assassination.",
    description:
      "J. Edgar Hoover directed the FBI from 1924 until his death. His initialed memoranda, phone transcripts, and briefing papers are a primary record of how the Bureau characterized Oswald, Ruby, and the Dallas investigation in the hours and days following November 22, 1963.",
    href: "/entity/hoover",
    documentCount: 142,
    mentionCount: 738,
  },
  "marina-oswald": {
    slug: "marina-oswald",
    name: "Marina N. Oswald",
    type: "person",
    aliases: ["Marina Oswald Porter", "Marina Nikolaevna Prusakova"],
    born: "1941-07-17",
    activeYears: "1961–present",
    summary:
      "Oswald's Soviet-born wife and a principal Warren Commission witness.",
    description:
      "Marina Oswald testified before the Warren Commission four times in 1964 and remained under FBI protective surveillance for months after the assassination. Her interview reports are indexed across the Dallas Field Office and Warren Commission files.",
    href: "/entity/marina-oswald",
    documentCount: 84,
    mentionCount: 512,
  },
  cubela: {
    slug: "cubela",
    name: "Rolando Cubela",
    type: "person",
    aliases: ["AMLASH", "AMLASH-1", "Rolando Cubela Secades"],
    born: "1932-09-09",
    activeYears: "1957–1979",
    summary:
      "Cuban revolutionary figure and CIA contact designated AMLASH-1 in declassified Cuba operations files.",
    description:
      "Rolando Cubela was a Cuban official involved in CIA contacts documented under the AMLASH cryptonym series during 1963. Those files were later reviewed by the Church Committee, HSCA, and ARRB.",
    href: "/entity/cubela",
    documentCount: 28,
    mentionCount: 94,
  },
  "win-scott": {
    slug: "win-scott",
    name: "Winston M. Scott",
    type: "person",
    aliases: ["Win Scott", "Winston Mackinley Scott"],
    born: "1909-03-30",
    died: "1971-04-26",
    activeYears: "1956–1969",
    summary:
      "CIA Chief of Station in Mexico City from 1956 to 1969, overseeing LIENVOY and LIEMPTY station operations.",
    description:
      "Winston Scott directed the CIA's Mexico City station during Lee Harvey Oswald's autumn 1963 visit. His station traffic and later investigative reviews anchor the Mexico City record.",
    href: "/entity/win-scott",
    documentCount: 64,
    mentionCount: 218,
  },
};

// ----------------------------------------------------------------------------
// Topics
// ----------------------------------------------------------------------------

const TOPIC_TABLE: Record<string, TopicDetail> = {
  "warren-commission": {
    slug: "warren-commission",
    title: "Warren Commission",
    eyebrow: "1963 – 1964",
    summary:
      "Presidential commission led by Chief Justice Earl Warren that produced the first federal report on the assassination.",
    description:
      "The President's Commission on the Assassination of President Kennedy published its 888-page report on September 24, 1964, together with 26 volumes of hearings and exhibits. Its working files include staff memoranda, interview summaries, and unpublished exhibits held at the National Archives.",
    documentCount: 864,
    href: "/topic/warren-commission",
    relatedSlugs: ["hsca", "fbi"],
  },
  hsca: {
    slug: "hsca",
    title: "House Select Committee on Assassinations",
    eyebrow: "1976 – 1979",
    summary:
      "Congressional re-investigation that examined acoustic, medical, and intelligence evidence a decade after the Warren Report.",
    description:
      "The House Select Committee on Assassinations issued a 686-page final report on March 29, 1979, alongside a 12-volume appendix. The Committee's working files, including counsel memoranda and staff interview notes, form one of the largest collections released under the JFK Records Act.",
    documentCount: 527,
    href: "/topic/hsca",
    relatedSlugs: ["warren-commission", "cia"],
  },
  "mexico-city": {
    slug: "mexico-city",
    title: "Mexico City",
    eyebrow: "September – October 1963",
    summary:
      "Oswald's documented visit to Mexico City and the CIA station's surveillance of the Cuban and Soviet embassies.",
    description:
      "Oswald traveled to Mexico City between approximately September 27 and October 2, 1963, visiting the Cuban consulate and the Soviet embassy. CIA Mexico City station cables, telephone intercept summaries, and photographic surveillance logs related to this trip are among the most studied materials in the JFK Collection.",
    documentCount: 318,
    href: "/topic/mexico-city",
    relatedSlugs: ["cia", "oswald"],
  },
  cia: {
    slug: "cia",
    title: "CIA Records",
    eyebrow: "1959 – 1992",
    summary:
      "Agency records spanning Oswald's 201 file, the Directorate of Plans, and the Mexico City and Miami stations.",
    description:
      "CIA holdings released under the JFK Records Act include the 201 personality file opened on Oswald in December 1960, operational traffic from the Mexico City and Miami stations, and a substantial body of counterintelligence correspondence. The agency has released material in stages between 1993 and the present.",
    documentCount: 1247,
    href: "/topic/cia",
    relatedSlugs: ["mexico-city", "hsca"],
    aiSummary: {
      text: "CIA records in the JFK Collection span Oswald's 201 personality file, Mexico City and Miami station traffic, and later counterintelligence reviews released between 1993 and 2025.",
      model: "mock-topic-summary",
      generatedAt: "2026-01-15T00:00:00.000Z",
      sourceDocCount: 12,
    },
    aiArticle: {
      text: "Researchers reading CIA holdings generally start with the chronological sequence of Oswald's 201 file alongside station cables from Mexico City. Cross-referencing release dates against committee reviews shows where redactions persisted over decades and where later releases added context.",
      model: "mock-topic-article",
      generatedAt: "2026-01-15T00:00:00.000Z",
      sourceDocCount: 12,
    },
  },
  fbi: {
    slug: "fbi",
    title: "FBI Records",
    eyebrow: "1959 – 1978",
    summary:
      "Bureau files comprising the Oswald HQ and Dallas Field Office investigations and the Ruby case.",
    description:
      "FBI holdings in the JFK Collection include the Headquarters and Dallas Field Office Oswald files (FBIHQ 105-82555 and DL 100-10461), the Ruby file, thousands of FD-302 witness interview reports, and the director's own teletype and memorandum traffic.",
    documentCount: 1633,
    href: "/topic/fbi",
    relatedSlugs: ["warren-commission", "cia"],
  },
};

// ----------------------------------------------------------------------------
// Documents
// ----------------------------------------------------------------------------

type DocumentSeed = DocumentDetail & {
  entities: string[];
  topics: string[];
};

const DOCUMENT_SEEDS: DocumentSeed[] = [
  {
    id: "wc-report-1964",
    naid: "193887",
    title: "Report of the President's Commission on the Assassination of President Kennedy",
    subtitle: "Warren Commission, Final Report",
    description:
      "The 888-page final report of the President's Commission on the Assassination of President Kennedy, submitted to President Lyndon B. Johnson on September 24, 1964. The report details the Commission's findings on the events of November 22, 1963, the background of Lee Harvey Oswald, and the subsequent investigation.",
    href: "/document/wc-report-1964",
    tags: ["Warren Commission", "Final Report", "1964"],
    agency: "Warren Commission",
    date: "1964-09-24",
    dateLabel: "September 24, 1964",
    documentType: "Report",
    recordGroup: "RG 272 — Records of the President's Commission on the Assassination of President Kennedy",
    collectionName: "JFK Assassination Records Collection",
    startDate: "1963-11-29",
    endDate: "1964-09-24",
    sourceUrl: "https://catalog.archives.gov/id/193887",
    digitalObjectUrl: "https://catalog.archives.gov/OpaAPI/media/193887/content",
    hasOcr: true,
    pageCount: 888,
    pagesReleased: 888,
    withholdingStatus: "Released in full",
    releaseSet: "primary-source",
    chunkCount: 842,
    ocrExcerpt:
      "The Commission has found no evidence that either Lee Harvey Oswald or Jack Ruby was part of any conspiracy, domestic or foreign, to assassinate President Kennedy.",
    citation: "NAID 193887 · Records of the President's Commission on the Assassination of President Kennedy (RG 272)",
    entities: ["oswald", "ruby", "warren-commission", "fbi", "cia"],
    topics: ["warren-commission", "fbi"],
  },
  {
    id: "hsca-final-report",
    naid: "7582727",
    title: "Report of the Select Committee on Assassinations, U.S. House of Representatives",
    subtitle: "HSCA, Final Report",
    description:
      "Final report of the House Select Committee on Assassinations, issued on March 29, 1979. The report re-examines the assassinations of President John F. Kennedy and Dr. Martin Luther King, Jr., including acoustic analysis of the Dallas police dictabelt recording.",
    href: "/document/hsca-final-report",
    tags: ["HSCA", "Final Report", "1979"],
    agency: "HSCA",
    date: "1979-03-29",
    dateLabel: "March 29, 1979",
    documentType: "Report",
    recordGroup: "RG 233 — Records of the U.S. House of Representatives",
    collectionName: "JFK Assassination Records Collection",
    startDate: "1976-09-17",
    endDate: "1979-03-29",
    sourceUrl: "https://catalog.archives.gov/id/7582727",
    hasOcr: true,
    pageCount: 686,
    pagesReleased: 686,
    withholdingStatus: "Released in full",
    releaseSet: "primary-source",
    chunkCount: 612,
    ocrExcerpt:
      "The Committee believes, on the basis of the evidence available to it, that President Kennedy was probably assassinated as a result of a conspiracy.",
    citation: "NAID 7582727 · Records of the U.S. House of Representatives (RG 233)",
    entities: ["hsca", "oswald", "cia", "fbi"],
    topics: ["hsca", "cia"],
  },
  {
    id: "oswald-201-file-vol1",
    naid: "104-10004-10156",
    title: "Oswald 201 File, Volume I",
    subtitle: "CIA Counterintelligence, Personality File",
    description:
      "First volume of the CIA 201 personality file on Lee Harvey Oswald, opened on December 9, 1960, following press reports of his defection attempt to the Soviet Union. Contains intake memoranda, routing sheets, and early correspondence with the Office of Security.",
    href: "/document/oswald-201-file-vol1",
    tags: ["CIA", "201 File", "Counterintelligence"],
    agency: "CIA",
    date: "1960-12-09",
    dateLabel: "December 9, 1960",
    documentType: "Textual Record",
    recordGroup: "RG 263 — Records of the Central Intelligence Agency",
    collectionName: "JFK Assassination Records Collection",
    startDate: "1960-10-31",
    endDate: "1962-06-13",
    sourceUrl: "https://catalog.archives.gov/id/104-10004-10156",
    hasOcr: true,
    pageCount: 124,
    pagesReleased: 120,
    withholdingStatus: "Released in part",
    releaseSet: "2025",
    chunkCount: 118,
    ocrExcerpt:
      "Subject LEE HARVEY OSWALD, former U.S. Marine, is reported to have renounced his U.S. citizenship in Moscow on October 31, 1959. A 201 file is opened on this date.",
    citation: "NAID 104-10004-10156 · Records of the Central Intelligence Agency (RG 263)",
    entities: ["oswald", "cia", "angleton"],
    topics: ["cia", "mexico-city"],
  },
  {
    id: "mexico-city-cable-oct8",
    naid: "104-10015-10048",
    title: "Mexico City Station Cable: LHO Contact with Soviet Embassy",
    subtitle: "CIA Station, Mexico City",
    description:
      "Outgoing cable from the CIA Mexico City station to CIA Headquarters dated October 8, 1963, reporting a visit by an American male identifying himself as LEE OSWALD to the Soviet embassy, and contact with consular officer Valery V. Kostikov.",
    href: "/document/mexico-city-cable-oct8",
    tags: ["Mexico City", "Soviet Embassy", "Cable"],
    agency: "CIA",
    date: "1963-10-08",
    dateLabel: "October 8, 1963",
    documentType: "Cable",
    recordGroup: "RG 263 — Records of the Central Intelligence Agency",
    collectionName: "JFK Assassination Records Collection",
    sourceUrl: "https://catalog.archives.gov/id/104-10015-10048",
    hasOcr: true,
    pageCount: 3,
    pagesReleased: 3,
    withholdingStatus: "Redacted",
    releaseSet: "2022",
    chunkCount: 3,
    ocrExcerpt:
      "ON 1 OCTOBER 1963, AN AMERICAN MALE SPOKE BROKEN RUSSIAN, IDENTIFIED HIMSELF AS LEE OSWALD, STATED HE HAD BEEN AT SOVEMB ON 28 SEPT AND SPOKEN WITH CONSUL KOSTIKOV.",
    citation: "NAID 104-10015-10048 · Records of the Central Intelligence Agency (RG 263)",
    entities: ["oswald", "cia"],
    topics: ["mexico-city", "cia"],
  },
  {
    id: "fbi-hoover-memo-nov24",
    naid: "124-10055-10001",
    title: "Memorandum from Director Hoover: Assassination of President Kennedy",
    subtitle: "FBI, Director's Office",
    description:
      "Internal FBI memorandum initialed by Director J. Edgar Hoover on November 24, 1963, summarizing the Bureau's investigative posture in the immediate aftermath of the assassination of President Kennedy and the shooting of Lee Harvey Oswald.",
    href: "/document/fbi-hoover-memo-nov24",
    tags: ["FBI", "Director", "November 24 1963"],
    agency: "FBI",
    date: "1963-11-24",
    dateLabel: "November 24, 1963",
    documentType: "Memorandum",
    recordGroup: "RG 65 — Records of the Federal Bureau of Investigation",
    collectionName: "JFK Assassination Records Collection",
    sourceUrl: "https://catalog.archives.gov/id/124-10055-10001",
    hasOcr: true,
    pageCount: 5,
    pagesReleased: 5,
    withholdingStatus: "Released in full",
    releaseSet: "2017-2018",
    chunkCount: 5,
    ocrExcerpt:
      "The thing I am concerned about, and so is Mr. Katzenbach, is having something issued so we can convince the public that Oswald is the real assassin.",
    citation: "NAID 124-10055-10001 · Records of the Federal Bureau of Investigation (RG 65)",
    entities: ["hoover", "oswald", "fbi"],
    topics: ["fbi", "warren-commission"],
  },
  {
    id: "oswald-marines-service-record",
    naid: "198511",
    title: "Lee Harvey Oswald U.S. Marine Corps Service Record Book",
    subtitle: "U.S. Marine Corps Personnel File",
    description:
      "Official service record book for Lee Harvey Oswald, 1956–1959, covering enlistment, aviation electronics training at Jacksonville and Biloxi, radar duties at MCAS El Toro and Atsugi (Japan), and administrative discharge in September 1959.",
    href: "/document/oswald-marines-service-record",
    tags: ["Oswald", "Military", "1956–1959"],
    agency: "Department of Defense",
    date: "1959-09-11",
    dateLabel: "Issued September 11, 1959",
    documentType: "Textual Record",
    recordGroup: "RG 127 — Records of the U.S. Marine Corps",
    collectionName: "Official Military Personnel Files",
    startDate: "1956-10-24",
    endDate: "1959-09-11",
    sourceUrl: "https://catalog.archives.gov/id/198511",
    hasOcr: true,
    pageCount: 62,
    chunkCount: 41,
    ocrExcerpt:
      "OSWALD, LEE H. 1653230. Recruited 24 October 1956, San Diego, California. Trained in aviation electronics (MOS 6741). Assigned MCAS Atsugi, Japan, 12 September 1957.",
    citation: "NAID 198511 · Records of the U.S. Marine Corps (RG 127)",
    entities: ["oswald"],
    topics: [],
  },
  {
    id: "ruby-polygraph-transcript",
    naid: "124-10223-10008",
    title: "Jack Ruby Polygraph Examination Transcript",
    subtitle: "FBI, Dallas Field Office",
    description:
      "Transcript of the polygraph examination of Jack Ruby conducted at the Dallas County Jail on July 18, 1964, in the presence of Warren Commission counsel Arlen Specter and J. Lee Rankin. The examination was conducted at Ruby's request.",
    href: "/document/ruby-polygraph-transcript",
    tags: ["Ruby", "Polygraph", "Warren Commission"],
    agency: "FBI",
    date: "1964-07-18",
    dateLabel: "July 18, 1964",
    documentType: "Testimony",
    recordGroup: "RG 65 — Records of the Federal Bureau of Investigation",
    collectionName: "JFK Assassination Records Collection",
    sourceUrl: "https://catalog.archives.gov/id/124-10223-10008",
    hasOcr: true,
    pageCount: 84,
    chunkCount: 76,
    ocrExcerpt:
      "Q: Did you ever know Lee Harvey Oswald before November 22, 1963? A: No. Q: Did you shoot Oswald to silence him? A: No.",
    citation: "NAID 124-10223-10008 · Records of the Federal Bureau of Investigation (RG 65)",
    entities: ["ruby", "oswald", "fbi", "warren-commission"],
    topics: ["fbi", "warren-commission"],
  },
  {
    id: "marina-oswald-testimony-feb3",
    naid: "197323",
    title: "Testimony of Marina Oswald before the Warren Commission",
    subtitle: "Warren Commission, Public Hearings",
    description:
      "Stenographic transcript of the testimony of Marina N. Oswald before the President's Commission on the Assassination of President Kennedy, session of February 3, 1964, at 200 Maryland Avenue NE, Washington, D.C.",
    href: "/document/marina-oswald-testimony-feb3",
    tags: ["Marina Oswald", "Testimony", "1964"],
    agency: "Warren Commission",
    date: "1964-02-03",
    dateLabel: "February 3, 1964",
    documentType: "Testimony",
    recordGroup: "RG 272 — Records of the President's Commission on the Assassination of President Kennedy",
    collectionName: "JFK Assassination Records Collection",
    sourceUrl: "https://catalog.archives.gov/id/197323",
    hasOcr: true,
    pageCount: 203,
    chunkCount: 186,
    ocrExcerpt:
      "Mrs. OSWALD. I did not like the idea of him going to Mexico. He had told me he wanted to go to Cuba. I objected to this trip.",
    citation: "NAID 197323 · Records of the President's Commission on the Assassination of President Kennedy (RG 272)",
    entities: ["marina-oswald", "oswald", "warren-commission"],
    topics: ["warren-commission", "mexico-city"],
  },
  {
    id: "dallas-police-fd302-dec3",
    naid: "124-10089-10234",
    title: "FD-302 Interview Report: Dallas Police Department Officer, December 3, 1963",
    subtitle: "FBI, Dallas Field Office",
    description:
      "Form FD-302 summarizing a December 3, 1963 interview with a Dallas Police Department officer regarding the basement transfer of Lee Harvey Oswald on November 24, 1963 and the presence of Jack Ruby in police headquarters that morning.",
    href: "/document/dallas-police-fd302-dec3",
    tags: ["Dallas Police", "FD-302", "Ruby"],
    agency: "FBI",
    date: "1963-12-03",
    dateLabel: "December 3, 1963",
    documentType: "Memorandum",
    recordGroup: "RG 65 — Records of the Federal Bureau of Investigation",
    collectionName: "JFK Assassination Records Collection",
    sourceUrl: "https://catalog.archives.gov/id/124-10089-10234",
    hasOcr: true,
    pageCount: 4,
    chunkCount: 4,
    ocrExcerpt:
      "Officer advised that RUBY was known to frequent Police Headquarters and had, on several occasions, brought sandwiches to officers working the night shift.",
    citation: "NAID 124-10089-10234 · Records of the Federal Bureau of Investigation (RG 65)",
    entities: ["ruby", "oswald", "fbi"],
    topics: ["fbi"],
  },
  {
    id: "angleton-memo-ci-routing",
    naid: "104-10067-10012",
    title: "Counterintelligence Staff Memorandum on Oswald Routing",
    subtitle: "CIA, Counterintelligence Staff",
    description:
      "Internal CIA Counterintelligence Staff memorandum dated October 10, 1963, transmitting Mexico City station cable traffic concerning a person identifying himself as Lee Oswald. Initialed by James J. Angleton.",
    href: "/document/angleton-memo-ci-routing",
    tags: ["Angleton", "CI", "Mexico City"],
    agency: "CIA",
    date: "1963-10-10",
    dateLabel: "October 10, 1963",
    documentType: "Memorandum",
    recordGroup: "RG 263 — Records of the Central Intelligence Agency",
    collectionName: "JFK Assassination Records Collection",
    sourceUrl: "https://catalog.archives.gov/id/104-10067-10012",
    hasOcr: true,
    pageCount: 7,
    chunkCount: 7,
    ocrExcerpt:
      "Attached cable from Mexico City station concerns an American male who identified himself as LEE OSWALD, reportedly in contact with Soviet consular officer KOSTIKOV. For CI/SIG review.",
    citation: "NAID 104-10067-10012 · Records of the Central Intelligence Agency (RG 263)",
    entities: ["angleton", "oswald", "cia"],
    topics: ["cia", "mexico-city"],
  },
  {
    id: "hsca-acoustics-report",
    naid: "7582729",
    title: "HSCA Report of the Acoustics Panel",
    subtitle: "HSCA, Volume VIII",
    description:
      "Report and findings of the Acoustics Panel of the House Select Committee on Assassinations, reviewing the Dallas Police Department dictabelt recording and concluding with a probability estimate regarding a shot from the grassy knoll.",
    href: "/document/hsca-acoustics-report",
    tags: ["HSCA", "Acoustics", "Dictabelt"],
    agency: "HSCA",
    date: "1979-03-01",
    dateLabel: "March 1979",
    documentType: "Report",
    recordGroup: "RG 233 — Records of the U.S. House of Representatives",
    collectionName: "JFK Assassination Records Collection",
    sourceUrl: "https://catalog.archives.gov/id/7582729",
    hasOcr: true,
    pageCount: 134,
    chunkCount: 121,
    ocrExcerpt:
      "The acoustics panel concludes, with a probability of 95 percent or better, that there were four shots fired at the Presidential limousine in Dealey Plaza.",
    citation: "NAID 7582729 · Records of the U.S. House of Representatives (RG 233)",
    entities: ["hsca"],
    topics: ["hsca"],
  },
  {
    id: "arrb-oswald-walker",
    naid: "180-10110-10009",
    title: "ARRB Staff Memorandum: Oswald and the Walker Shooting",
    subtitle: "Assassination Records Review Board",
    description:
      "Staff memorandum prepared by the Assassination Records Review Board in March 1998 reviewing the evidentiary record of the April 10, 1963 shooting at the residence of General Edwin Walker in Dallas, Texas.",
    href: "/document/arrb-oswald-walker",
    tags: ["ARRB", "Walker", "Dallas"],
    agency: "ARRB",
    date: "1998-03-12",
    dateLabel: "March 12, 1998",
    documentType: "Memorandum",
    recordGroup: "RG 541 — Records of the Assassination Records Review Board",
    collectionName: "JFK Assassination Records Collection",
    sourceUrl: "https://catalog.archives.gov/id/180-10110-10009",
    hasOcr: true,
    pageCount: 14,
    chunkCount: 12,
    ocrExcerpt:
      "The photographic evidence, including the backyard photographs, the Walker residence reconnaissance photograph, and the note left for Marina Oswald, is reviewed in Part II.",
    citation: "NAID 180-10110-10009 · Records of the Assassination Records Review Board (RG 541)",
    entities: ["oswald", "marina-oswald"],
    topics: [],
  },
  {
    id: "secret-service-trip-report",
    naid: "87671",
    title: "U.S. Secret Service Advance Report, Dallas, Texas",
    subtitle: "U.S. Secret Service, Protective Research",
    description:
      "Pre-travel advance report prepared by the U.S. Secret Service for the presidential visit to Dallas, Texas, on November 22, 1963, including motorcade route, security assignments, and known subjects in the Dallas area.",
    href: "/document/secret-service-trip-report",
    tags: ["Secret Service", "Dallas", "November 1963"],
    agency: "Secret Service",
    date: "1963-11-19",
    dateLabel: "November 19, 1963",
    documentType: "Report",
    recordGroup: "RG 87 — Records of the United States Secret Service",
    collectionName: "JFK Assassination Records Collection",
    sourceUrl: "https://catalog.archives.gov/id/87671",
    hasOcr: true,
    pageCount: 22,
    chunkCount: 18,
    ocrExcerpt:
      "Motorcade will proceed from Love Field via Mockingbird Lane, Lemmon Avenue, Turtle Creek, Cedar Springs, Harwood, Main, Houston and Elm Streets to the Trade Mart.",
    citation: "NAID 87671 · Records of the United States Secret Service (RG 87)",
    entities: [],
    topics: [],
  },
  {
    id: "state-dept-oswald-passport",
    naid: "2110042",
    title: "Department of State Passport File: Lee Harvey Oswald",
    subtitle: "Passport Office, Department of State",
    description:
      "Consolidated passport file for Lee Harvey Oswald, covering his original September 1959 passport application, his 1961 return arrangements from the Soviet Union, and the June 1963 passport reissuance.",
    href: "/document/state-dept-oswald-passport",
    tags: ["State Department", "Passport", "Travel"],
    agency: "Department of State",
    date: "1963-06-25",
    dateLabel: "Reissued June 25, 1963",
    documentType: "Textual Record",
    recordGroup: "RG 59 — General Records of the Department of State",
    collectionName: "JFK Assassination Records Collection",
    startDate: "1959-09-04",
    endDate: "1963-10-01",
    sourceUrl: "https://catalog.archives.gov/id/2110042",
    hasOcr: true,
    pageCount: 78,
    chunkCount: 62,
    ocrExcerpt:
      "Passport issued to LEE HARVEY OSWALD on 25 June 1963 at New Orleans, Louisiana. Prior passport surrendered at Moscow, 9 July 1961.",
    citation: "NAID 2110042 · General Records of the Department of State (RG 59)",
    entities: ["oswald"],
    topics: ["mexico-city"],
  },
  {
    id: "nosenko-debriefing-summary",
    naid: "104-10185-10144",
    title: "Summary of Nosenko Debriefing: Soviet KGB Handling of Oswald",
    subtitle: "CIA, Soviet Russia Division",
    description:
      "Summary of the Central Intelligence Agency's debriefing of Soviet defector Yuri I. Nosenko on the Committee for State Security (KGB) handling of Lee Harvey Oswald during his residency in the Soviet Union from 1959 to 1962.",
    href: "/document/nosenko-debriefing-summary",
    tags: ["Nosenko", "KGB", "Soviet Union"],
    agency: "CIA",
    date: "1968-02-14",
    dateLabel: "February 14, 1968",
    documentType: "Memorandum",
    recordGroup: "RG 263 — Records of the Central Intelligence Agency",
    collectionName: "JFK Assassination Records Collection",
    sourceUrl: "https://catalog.archives.gov/id/104-10185-10144",
    hasOcr: true,
    pageCount: 41,
    chunkCount: 36,
    ocrExcerpt:
      "Subject NOSENKO states the KGB had no operational interest in OSWALD during his Minsk residency and did not debrief him in any systematic fashion.",
    citation: "NAID 104-10185-10144 · Records of the Central Intelligence Agency (RG 263)",
    entities: ["oswald", "cia"],
    topics: ["cia"],
  },
  {
    id: "cuba-project-jmwave",
    naid: "104-10172-10002",
    title: "JMWAVE Station Reporting on Cuban Exile Activity, Fall 1963",
    subtitle: "CIA Station, Miami",
    description:
      "Weekly station reporting from the CIA Miami station (cryptonym JMWAVE) covering Cuban exile group activity from September through November 1963, including DRE, Alpha 66, and JURE.",
    href: "/document/cuba-project-jmwave",
    tags: ["Miami", "Cuba", "Exiles"],
    agency: "CIA",
    date: "1963-11-15",
    dateLabel: "November 15, 1963",
    documentType: "Report",
    recordGroup: "RG 263 — Records of the Central Intelligence Agency",
    collectionName: "JFK Assassination Records Collection",
    startDate: "1963-09-01",
    endDate: "1963-11-15",
    sourceUrl: "https://catalog.archives.gov/id/104-10172-10002",
    hasOcr: true,
    pageCount: 64,
    chunkCount: 58,
    ocrExcerpt:
      "During the reporting period, DRE leadership in Miami maintained contact with their New Orleans delegate, who reported an encounter with a subject named LEE OSWALD in August.",
    citation: "NAID 104-10172-10002 · Records of the Central Intelligence Agency (RG 263)",
    entities: ["cia", "oswald"],
    topics: ["cia"],
  },
  {
    id: "hsca-cia-liaison-file",
    naid: "180-10143-10440",
    title: "HSCA – CIA Liaison File, Segregated Collection",
    subtitle: "HSCA Investigative Records",
    description:
      "Segregated HSCA investigative file on the liaison arrangement between the House Select Committee and the Central Intelligence Agency, including access logs, custodial memoranda, and correspondence with the Agency's Office of Legislative Counsel.",
    href: "/document/hsca-cia-liaison-file",
    tags: ["HSCA", "CIA", "Liaison"],
    agency: "HSCA",
    date: "1978-07-10",
    dateLabel: "July 10, 1978",
    documentType: "Textual Record",
    recordGroup: "RG 233 — Records of the U.S. House of Representatives",
    collectionName: "JFK Assassination Records Collection",
    sourceUrl: "https://catalog.archives.gov/id/180-10143-10440",
    hasOcr: true,
    pageCount: 96,
    chunkCount: 88,
    ocrExcerpt:
      "Staff access to CIA holdings is coordinated through the Office of Legislative Counsel on a need-to-know basis; all notes taken on CIA premises remain classified pending review.",
    citation: "NAID 180-10143-10440 · Records of the U.S. House of Representatives (RG 233)",
    entities: ["hsca", "cia"],
    topics: ["hsca", "cia"],
  },
  {
    id: "oswald-backyard-photos",
    naid: "305138",
    title: "Photographic Exhibit: Backyard Photographs of Lee Harvey Oswald",
    subtitle: "Warren Commission, Photographic Exhibits",
    description:
      "Photographic exhibits introduced to the Warren Commission showing Lee Harvey Oswald holding a rifle and two socialist newspapers in the backyard of 214 West Neely Street, Dallas, Texas, dated to late March 1963.",
    href: "/document/oswald-backyard-photos",
    tags: ["Photograph", "Dallas", "Walker"],
    agency: "Warren Commission",
    date: "1963-03-31",
    dateLabel: "March 31, 1963 (approx.)",
    documentType: "Photograph",
    recordGroup: "RG 272 — Records of the President's Commission on the Assassination of President Kennedy",
    collectionName: "JFK Assassination Records Collection",
    sourceUrl: "https://catalog.archives.gov/id/305138",
    hasOcr: false,
    pageCount: 3,
    chunkCount: 0,
    ocrExcerpt: null,
    citation: "NAID 305138 · Records of the President's Commission on the Assassination of President Kennedy (RG 272)",
    entities: ["oswald", "marina-oswald"],
    topics: ["warren-commission"],
  },
];

// ----------------------------------------------------------------------------
// Mentions
// ----------------------------------------------------------------------------

type MentionSeed = MentionExcerpt & {
  entitySlugs: string[];
  topicSlugs: string[];
};

const MENTION_SEEDS: MentionSeed[] = [
  mkMention({
    id: "m-001",
    documentId: "wc-report-1964",
    excerpt:
      "Lee Harvey Oswald, acting alone and without advice or assistance, fired the shots that killed President Kennedy.",
    matchedTerms: ["Lee Harvey Oswald", "Oswald"],
    confidence: "high",
    source: "ocr",
    pageLabel: "p. 19",
    entitySlugs: ["oswald", "warren-commission"],
    topicSlugs: ["warren-commission"],
  }),
  mkMention({
    id: "m-002",
    documentId: "hsca-final-report",
    excerpt:
      "The Committee concludes that the scientific acoustical evidence establishes a high probability that two gunmen fired at President Kennedy.",
    matchedTerms: ["acoustical evidence", "two gunmen"],
    confidence: "high",
    source: "ocr",
    pageLabel: "p. 65",
    entitySlugs: ["hsca"],
    topicSlugs: ["hsca"],
  }),
  mkMention({
    id: "m-003",
    documentId: "oswald-201-file-vol1",
    excerpt:
      "A 201 file is opened on OSWALD, LEE HARVEY, following press reports of his defection attempt to the Soviet Union.",
    matchedTerms: ["Oswald", "201 file"],
    confidence: "high",
    source: "title",
    pageLabel: "cover sheet",
    entitySlugs: ["oswald", "cia", "angleton"],
    topicSlugs: ["cia"],
  }),
  mkMention({
    id: "m-004",
    documentId: "mexico-city-cable-oct8",
    excerpt:
      "AN AMERICAN MALE SPOKE BROKEN RUSSIAN, IDENTIFIED HIMSELF AS LEE OSWALD, STATED HE HAD BEEN AT SOVEMB ON 28 SEPT.",
    matchedTerms: ["Lee Oswald", "Oswald"],
    confidence: "high",
    source: "ocr",
    pageLabel: "p. 1",
    entitySlugs: ["oswald", "cia"],
    topicSlugs: ["mexico-city", "cia"],
  }),
  mkMention({
    id: "m-005",
    documentId: "mexico-city-cable-oct8",
    excerpt:
      "SPOKEN WITH CONSUL KOSTIKOV. CONSIDERED SENSITIVE CONTACT UNDER CI/SIG REVIEW.",
    matchedTerms: ["Kostikov"],
    confidence: "medium",
    source: "ocr",
    pageLabel: "p. 2",
    entitySlugs: ["cia"],
    topicSlugs: ["mexico-city", "cia"],
  }),
  mkMention({
    id: "m-006",
    documentId: "fbi-hoover-memo-nov24",
    excerpt:
      "The thing I am concerned about, and so is Mr. Katzenbach, is having something issued so we can convince the public that Oswald is the real assassin.",
    matchedTerms: ["Oswald", "Katzenbach"],
    confidence: "high",
    source: "ocr",
    pageLabel: "p. 1",
    entitySlugs: ["oswald", "hoover", "fbi"],
    topicSlugs: ["fbi", "warren-commission"],
  }),
  mkMention({
    id: "m-007",
    documentId: "oswald-marines-service-record",
    excerpt:
      "OSWALD, LEE H. Recruited 24 October 1956, San Diego, California. Aviation electronics, MOS 6741. MCAS Atsugi, Japan.",
    matchedTerms: ["Oswald"],
    confidence: "high",
    source: "title",
    pageLabel: "SRB §1",
    entitySlugs: ["oswald"],
    topicSlugs: [],
  }),
  mkMention({
    id: "m-008",
    documentId: "ruby-polygraph-transcript",
    excerpt:
      "Q: Did you ever know Lee Harvey Oswald before November 22, 1963? A: No. Q: Did you shoot Oswald to silence him? A: No.",
    matchedTerms: ["Ruby", "Oswald"],
    confidence: "high",
    source: "ocr",
    pageLabel: "p. 32",
    entitySlugs: ["ruby", "oswald"],
    topicSlugs: ["fbi", "warren-commission"],
  }),
  mkMention({
    id: "m-009",
    documentId: "marina-oswald-testimony-feb3",
    excerpt:
      "Mrs. OSWALD: I did not like the idea of him going to Mexico. He had told me he wanted to go to Cuba. I objected to this trip.",
    matchedTerms: ["Oswald", "Mexico"],
    confidence: "high",
    source: "ocr",
    pageLabel: "p. 41",
    entitySlugs: ["marina-oswald", "oswald"],
    topicSlugs: ["mexico-city", "warren-commission"],
  }),
  mkMention({
    id: "m-010",
    documentId: "dallas-police-fd302-dec3",
    excerpt:
      "RUBY was known to frequent Police Headquarters and had, on several occasions, brought sandwiches to officers working the night shift.",
    matchedTerms: ["Ruby"],
    confidence: "medium",
    source: "ocr",
    pageLabel: "FD-302 §2",
    entitySlugs: ["ruby"],
    topicSlugs: ["fbi"],
  }),
  mkMention({
    id: "m-011",
    documentId: "angleton-memo-ci-routing",
    excerpt:
      "Attached cable from Mexico City station concerns an American male who identified himself as LEE OSWALD, reportedly in contact with Soviet consular officer KOSTIKOV.",
    matchedTerms: ["Oswald", "Kostikov"],
    confidence: "high",
    source: "description",
    pageLabel: "p. 1",
    entitySlugs: ["angleton", "oswald", "cia"],
    topicSlugs: ["cia", "mexico-city"],
  }),
  mkMention({
    id: "m-012",
    documentId: "hsca-acoustics-report",
    excerpt:
      "With a probability of 95 percent or better, four shots were fired at the Presidential limousine in Dealey Plaza.",
    matchedTerms: ["four shots", "Dealey Plaza"],
    confidence: "medium",
    source: "ocr",
    pageLabel: "p. 46",
    entitySlugs: ["hsca"],
    topicSlugs: ["hsca"],
  }),
  mkMention({
    id: "m-013",
    documentId: "arrb-oswald-walker",
    excerpt:
      "The photographic evidence, including the backyard photographs and the note left for Marina Oswald, is reviewed in Part II.",
    matchedTerms: ["Oswald", "backyard photographs"],
    confidence: "medium",
    source: "ocr",
    pageLabel: "§II",
    entitySlugs: ["oswald", "marina-oswald"],
    topicSlugs: [],
  }),
  mkMention({
    id: "m-014",
    documentId: "secret-service-trip-report",
    excerpt:
      "Motorcade will proceed from Love Field via Mockingbird Lane, Lemmon Avenue, and Main Street to the Trade Mart.",
    matchedTerms: ["motorcade", "Love Field"],
    confidence: "low",
    source: "ocr",
    pageLabel: "p. 4",
    entitySlugs: [],
    topicSlugs: [],
  }),
  mkMention({
    id: "m-015",
    documentId: "state-dept-oswald-passport",
    excerpt:
      "Passport issued to LEE HARVEY OSWALD on 25 June 1963 at New Orleans, Louisiana. Prior passport surrendered at Moscow.",
    matchedTerms: ["Oswald", "passport"],
    confidence: "high",
    source: "title",
    pageLabel: "§A",
    entitySlugs: ["oswald"],
    topicSlugs: ["mexico-city"],
  }),
  mkMention({
    id: "m-016",
    documentId: "nosenko-debriefing-summary",
    excerpt:
      "NOSENKO states the KGB had no operational interest in OSWALD during his Minsk residency and did not debrief him in any systematic fashion.",
    matchedTerms: ["Oswald", "KGB"],
    confidence: "high",
    source: "ocr",
    pageLabel: "p. 14",
    entitySlugs: ["oswald", "cia"],
    topicSlugs: ["cia"],
  }),
  mkMention({
    id: "m-017",
    documentId: "cuba-project-jmwave",
    excerpt:
      "DRE leadership in Miami maintained contact with their New Orleans delegate, who reported an encounter with a subject named LEE OSWALD in August.",
    matchedTerms: ["Oswald", "DRE"],
    confidence: "medium",
    source: "ocr",
    pageLabel: "p. 12",
    entitySlugs: ["oswald", "cia"],
    topicSlugs: ["cia"],
  }),
  mkMention({
    id: "m-018",
    documentId: "hsca-cia-liaison-file",
    excerpt:
      "Staff access to CIA holdings is coordinated through the Office of Legislative Counsel on a need-to-know basis.",
    matchedTerms: ["HSCA", "CIA"],
    confidence: "low",
    source: "description",
    pageLabel: "§1",
    entitySlugs: ["hsca", "cia"],
    topicSlugs: ["hsca", "cia"],
  }),
  mkMention({
    id: "m-019",
    documentId: "wc-report-1964",
    excerpt:
      "The Commission has found no evidence that either Lee Harvey Oswald or Jack Ruby was part of any conspiracy, domestic or foreign, to assassinate President Kennedy.",
    matchedTerms: ["Oswald", "Ruby", "conspiracy"],
    confidence: "high",
    source: "ocr",
    pageLabel: "p. 21",
    entitySlugs: ["oswald", "ruby", "warren-commission"],
    topicSlugs: ["warren-commission"],
  }),
  mkMention({
    id: "m-020",
    documentId: "wc-report-1964",
    excerpt:
      "The shots were fired from the sixth floor window at the southeast corner of the Texas School Book Depository.",
    matchedTerms: ["Texas School Book Depository"],
    confidence: "medium",
    source: "ocr",
    pageLabel: "p. 61",
    entitySlugs: ["warren-commission"],
    topicSlugs: ["warren-commission"],
  }),
  mkMention({
    id: "m-021",
    documentId: "hsca-final-report",
    excerpt:
      "President Kennedy was probably assassinated as a result of a conspiracy. The Committee is unable to identify the other gunman or the extent of the conspiracy.",
    matchedTerms: ["conspiracy", "Kennedy"],
    confidence: "high",
    source: "ocr",
    pageLabel: "p. 1",
    entitySlugs: ["hsca"],
    topicSlugs: ["hsca"],
  }),
  mkMention({
    id: "m-022",
    documentId: "oswald-201-file-vol1",
    excerpt:
      "OSWALD is a former U.S. Marine with a Top Secret crypto clearance, last assigned MCAS Atsugi, Japan.",
    matchedTerms: ["Oswald", "Marine", "Atsugi"],
    confidence: "high",
    source: "ocr",
    pageLabel: "p. 4",
    entitySlugs: ["oswald", "cia"],
    topicSlugs: ["cia"],
  }),
  mkMention({
    id: "m-023",
    documentId: "mexico-city-cable-oct8",
    excerpt:
      "REQUEST HQ TRACES ON SUBJECT LEE OSWALD, DPOB APPROX 1939 USA, REPORTEDLY FORMER USMC.",
    matchedTerms: ["Lee Oswald", "USMC"],
    confidence: "high",
    source: "ocr",
    pageLabel: "p. 2",
    entitySlugs: ["oswald", "cia"],
    topicSlugs: ["mexico-city", "cia"],
  }),
  mkMention({
    id: "m-024",
    documentId: "fbi-hoover-memo-nov24",
    excerpt:
      "The President's Commission will need the Bureau's full investigative file on OSWALD at the earliest possible moment.",
    matchedTerms: ["Oswald", "Commission"],
    confidence: "high",
    source: "ocr",
    pageLabel: "p. 3",
    entitySlugs: ["hoover", "oswald", "fbi", "warren-commission"],
    topicSlugs: ["fbi", "warren-commission"],
  }),
  mkMention({
    id: "m-025",
    documentId: "marina-oswald-testimony-feb3",
    excerpt:
      "I knew he had a rifle. He kept it on the porch, wrapped in a blanket. He told me it was for protection.",
    matchedTerms: ["rifle"],
    confidence: "medium",
    source: "ocr",
    pageLabel: "p. 88",
    entitySlugs: ["marina-oswald", "oswald"],
    topicSlugs: ["warren-commission"],
  }),
  mkMention({
    id: "m-026",
    documentId: "ruby-polygraph-transcript",
    excerpt:
      "Q: Did you enter the Dallas Police basement with the intent to shoot Oswald? A: I acted on impulse.",
    matchedTerms: ["Ruby", "Oswald"],
    confidence: "high",
    source: "ocr",
    pageLabel: "p. 47",
    entitySlugs: ["ruby", "oswald"],
    topicSlugs: ["fbi", "warren-commission"],
  }),
  mkMention({
    id: "m-027",
    documentId: "angleton-memo-ci-routing",
    excerpt:
      "For CI/SIG review. Copies to DCI and CI/OPS. Subject is indexed at CIA/OS under case file 100-300-011.",
    matchedTerms: ["CI/SIG", "Angleton"],
    confidence: "medium",
    source: "ocr",
    pageLabel: "p. 3",
    entitySlugs: ["angleton", "cia"],
    topicSlugs: ["cia"],
  }),
  mkMention({
    id: "m-028",
    documentId: "cuba-project-jmwave",
    excerpt:
      "Station advises that pro-Castro leafleting by FPCC activist LEE OSWALD in New Orleans was reported in August.",
    matchedTerms: ["Oswald", "FPCC"],
    confidence: "medium",
    source: "ocr",
    pageLabel: "p. 30",
    entitySlugs: ["oswald", "cia"],
    topicSlugs: ["cia"],
  }),
  mkMention({
    id: "m-029",
    documentId: "dallas-police-fd302-dec3",
    excerpt:
      "Officer advised that several reporters were present in the basement when RUBY stepped forward and fired.",
    matchedTerms: ["Ruby"],
    confidence: "medium",
    source: "ocr",
    pageLabel: "FD-302 §3",
    entitySlugs: ["ruby"],
    topicSlugs: ["fbi"],
  }),
  mkMention({
    id: "m-030",
    documentId: "nosenko-debriefing-summary",
    excerpt:
      "The KGB file on OSWALD is stated by NOSENKO to consist of routine surveillance traffic and no operational tasking.",
    matchedTerms: ["Oswald", "KGB"],
    confidence: "medium",
    source: "ocr",
    pageLabel: "p. 22",
    entitySlugs: ["oswald", "cia"],
    topicSlugs: ["cia"],
  }),
  mkMention({
    id: "m-031",
    documentId: "state-dept-oswald-passport",
    excerpt:
      "1961 consular correspondence regarding repatriation of MRS. MARINA N. OSWALD and infant daughter from Moscow to New York.",
    matchedTerms: ["Oswald", "Moscow"],
    confidence: "medium",
    source: "ocr",
    pageLabel: "§B",
    entitySlugs: ["oswald", "marina-oswald"],
    topicSlugs: [],
  }),
  mkMention({
    id: "m-032",
    documentId: "hsca-cia-liaison-file",
    excerpt:
      "Committee staff logged 214 separate reading sessions at CIA's Ames Building during the course of the inquiry.",
    matchedTerms: ["CIA", "HSCA"],
    confidence: "low",
    source: "ocr",
    pageLabel: "§4",
    entitySlugs: ["hsca", "cia"],
    topicSlugs: ["hsca", "cia"],
  }),
];

function mkMention(m: {
  id: string;
  documentId: string;
  excerpt: string;
  matchedTerms: string[];
  confidence: ConfidenceLevel;
  source: MentionExcerpt["source"];
  pageLabel?: string;
  entitySlugs: string[];
  topicSlugs: string[];
}): MentionSeed {
  const doc = DOCUMENT_SEEDS.find((d) => d.id === m.documentId);
  return {
    id: m.id,
    documentId: m.documentId,
    documentTitle: doc?.title ?? m.documentId,
    documentHref: `/document/${m.documentId}`,
    excerpt: m.excerpt,
    matchedTerms: m.matchedTerms,
    confidence: m.confidence,
    source: m.source,
    pageLabel: m.pageLabel,
    entitySlugs: m.entitySlugs,
    topicSlugs: m.topicSlugs,
  };
}

// ----------------------------------------------------------------------------
// Timeline (Oswald)
// ----------------------------------------------------------------------------

const OSWALD_TIMELINE: TimelineEvent[] = [
  {
    id: "t-oswald-birth",
    date: "1939-10-18",
    dateLabel: "October 18, 1939",
    title: "Born in New Orleans, Louisiana",
    description:
      "Lee Harvey Oswald is born at Old French Hospital, New Orleans, to Marguerite Claverie Oswald.",
  },
  {
    id: "t-oswald-marines",
    date: "1956-10-24",
    dateLabel: "October 24, 1956",
    title: "Enlists in the U.S. Marine Corps",
    description:
      "Enlists in Dallas at age 17; reports to the Marine Corps Recruit Depot, San Diego, on October 26, 1956. Trains in aviation electronics and is later assigned as a radar operator at MCAS Atsugi, Japan.",
    relatedDocumentIds: ["oswald-marines-service-record"],
  },
  {
    id: "t-oswald-defection",
    date: "1959-10-31",
    dateLabel: "October 31, 1959",
    title: "Renounces U.S. citizenship in Moscow",
    description:
      "Appears at the U.S. Embassy in Moscow and declares his intent to renounce U.S. citizenship. The CIA opens a 201 personality file on Oswald in December 1960.",
    relatedDocumentIds: ["oswald-201-file-vol1", "state-dept-oswald-passport"],
  },
  {
    id: "t-oswald-minsk",
    date: "1960-01-07",
    dateLabel: "January 1960",
    title: "Resettled in Minsk, Byelorussian SSR",
    description:
      "Lives and works at the Gorizont radio and television factory in Minsk. Marries Marina N. Prusakova in April 1961.",
  },
  {
    id: "t-oswald-return",
    date: "1962-06-13",
    dateLabel: "June 13, 1962",
    title: "Returns to the United States",
    description:
      "Arrives in New York with Marina and infant daughter June; interviewed at Idlewild Airport by FBI. Settles first in Fort Worth, then Dallas.",
  },
  {
    id: "t-oswald-walker",
    date: "1963-04-10",
    dateLabel: "April 10, 1963",
    title: "Alleged shooting at General Walker's residence",
    description:
      "A rifle shot is fired through the dining-room window of Major General Edwin A. Walker's Dallas home. Warren Commission and ARRB records attribute the shot to Oswald.",
    relatedDocumentIds: ["arrb-oswald-walker"],
  },
  {
    id: "t-oswald-mexico",
    date: "1963-09-27",
    dateLabel: "September 27 – October 2, 1963",
    title: "Visits Mexico City",
    description:
      "Travels to Mexico City and visits the Cuban consulate and the Soviet embassy. CIA station cables record the contact; no visa is issued.",
    relatedDocumentIds: ["mexico-city-cable-oct8", "angleton-memo-ci-routing"],
  },
  {
    id: "t-oswald-assassination",
    date: "1963-11-22",
    dateLabel: "November 22, 1963",
    title: "Assassination of President Kennedy",
    description:
      "President Kennedy is fatally shot in Dealey Plaza, Dallas, at 12:30 p.m. local time. Oswald is arrested at the Texas Theatre at 1:50 p.m.",
    relatedDocumentIds: ["secret-service-trip-report"],
  },
  {
    id: "t-oswald-tippit",
    date: "1963-11-22",
    dateLabel: "November 22, 1963 (1:15 p.m.)",
    title: "Murder of Officer J. D. Tippit",
    description:
      "Dallas Police Officer J. D. Tippit is shot and killed at East 10th Street and Patton Avenue in Oak Cliff. Nine eyewitnesses later identify Oswald as the gunman in lineups or photo arrays; Oswald is charged the same day with both the Tippit and Kennedy murders.",
  },
  {
    id: "t-oswald-killed",
    date: "1963-11-24",
    dateLabel: "November 24, 1963",
    title: "Shot and killed by Jack Ruby",
    description:
      "During a jail transfer in the basement of Dallas Police Headquarters, Oswald is shot by Jack Ruby, a Dallas nightclub owner. He is pronounced dead at Parkland Hospital.",
    relatedDocumentIds: ["dallas-police-fd302-dec3", "ruby-polygraph-transcript"],
  },
];

const CASE_TIMELINE_CATEGORY_ORDER: CaseTimelineCategory[] = [
  "biographical",
  "operational",
  "investigation",
  "release",
  "death",
];

const CASE_TIMELINE_EVENTS: CaseTimelineEvent[] = [
  {
    id: "case-oswald-birth",
    date: "1939-10-18",
    timeLocal: null,
    title: "Lee Harvey Oswald is born",
    description:
      "Oswald is born in New Orleans, a biographical starting point for the case chronology.",
    category: "biographical",
    relatedEntityIds: ["oswald"],
    relatedTopicIds: [],
    sourceExternal: [],
    documentLinks: [],
    importance: 2,
  },
  {
    id: "case-oswald-defection",
    date: "1959-10-31",
    timeLocal: null,
    title: "Oswald appears at the U.S. Embassy in Moscow",
    description:
      "Oswald states his intent to renounce U.S. citizenship after arriving in the Soviet Union.",
    category: "biographical",
    relatedEntityIds: ["oswald"],
    relatedTopicIds: ["cia"],
    sourceExternal: [],
    documentLinks: [
      {
        documentId: "state-dept-oswald-passport",
        title: "Department of State Passport File: Lee Harvey Oswald",
        note: "Passport and consular correspondence context",
      },
    ],
    importance: 3,
  },
  {
    id: "case-cia-201-file",
    date: "1960-12-09",
    timeLocal: null,
    title: "CIA opens a 201 file on Oswald",
    description:
      "CIA personality-file handling begins after press reporting and agency routing about Oswald.",
    category: "operational",
    relatedEntityIds: ["oswald", "cia"],
    relatedTopicIds: ["cia"],
    sourceExternal: [],
    documentLinks: [
      {
        documentId: "oswald-201-file-vol1",
        title: "Oswald 201 File, Volume I",
        note: "CIA personality file volume",
      },
    ],
    importance: 4,
  },
  {
    id: "case-mexico-city-visit",
    date: "1963-09-27",
    timeLocal: null,
    title: "Oswald travels to Mexico City",
    description:
      "The Mexico City trip becomes a major documentary lane because of station reporting and later file descriptions.",
    category: "operational",
    relatedEntityIds: ["oswald", "cia"],
    relatedTopicIds: ["mexico-city", "cia"],
    sourceExternal: [],
    documentLinks: [
      {
        documentId: "mexico-city-cable-oct8",
        title: "Mexico City Station Cable: LHO Contact with Soviet Embassy",
        note: "Station cable reporting",
      },
    ],
    importance: 4,
  },
  {
    id: "case-motorcade",
    date: "1963-11-22",
    timeLocal: "12:30",
    title: "President Kennedy is shot in Dealey Plaza",
    description:
      "The motorcade passes through Dealey Plaza, where President Kennedy is fatally wounded.",
    category: "death",
    relatedEntityIds: ["oswald"],
    relatedTopicIds: ["warren-commission"],
    sourceExternal: [],
    documentLinks: [
      {
        documentId: "wc-report-1964",
        title: "Report of the President's Commission on the Assassination of President Kennedy",
        note: "Final report chronology",
      },
    ],
    importance: 5,
  },
  {
    id: "case-oswald-arrest",
    date: "1963-11-22",
    timeLocal: "13:50",
    title: "Oswald is arrested at the Texas Theatre",
    description:
      "Dallas police arrest Oswald after the Tippit shooting and theater search.",
    category: "investigation",
    relatedEntityIds: ["oswald"],
    relatedTopicIds: ["fbi", "warren-commission"],
    sourceExternal: [],
    documentLinks: [
      {
        documentId: "wc-report-1964",
        title: "Report of the President's Commission on the Assassination of President Kennedy",
        note: "Arrest chronology",
      },
    ],
    importance: 5,
  },
  {
    id: "case-ruby-shoots-oswald",
    date: "1963-11-24",
    timeLocal: "11:21",
    title: "Jack Ruby shoots Oswald",
    description:
      "Ruby shoots Oswald during the Dallas Police transfer, shifting the investigation into a second public event.",
    category: "death",
    relatedEntityIds: ["ruby", "oswald"],
    relatedTopicIds: ["fbi", "warren-commission"],
    sourceExternal: [],
    documentLinks: [
      {
        documentId: "ruby-polygraph-transcript",
        title: "Jack Ruby Polygraph Examination Transcript",
        note: "Ruby investigative record",
      },
    ],
    importance: 5,
  },
  {
    id: "case-warren-commission",
    date: "1963-11-29",
    timeLocal: null,
    title: "Warren Commission is established",
    description:
      "Executive Order 11130 creates the President's Commission on the Assassination of President Kennedy.",
    category: "investigation",
    relatedEntityIds: ["warren-commission"],
    relatedTopicIds: ["warren-commission"],
    sourceExternal: [],
    documentLinks: [
      {
        documentId: "wc-report-1964",
        title: "Report of the President's Commission on the Assassination of President Kennedy",
        note: "Commission report",
      },
    ],
    importance: 4,
  },
  {
    id: "case-hsca-report",
    date: "1979-03-29",
    timeLocal: null,
    title: "HSCA issues its final report",
    description:
      "The House Select Committee on Assassinations publishes its final report and conclusions.",
    category: "investigation",
    relatedEntityIds: ["hsca"],
    relatedTopicIds: ["hsca"],
    sourceExternal: [],
    documentLinks: [
      {
        documentId: "hsca-final-report",
        title: "Report of the Select Committee on Assassinations, U.S. House of Representatives",
        note: "HSCA final report",
      },
    ],
    importance: 4,
  },
  {
    id: "case-arrb",
    date: "1998-09-30",
    timeLocal: null,
    title: "ARRB completes its final report",
    description:
      "The Assassination Records Review Board concludes its declassification work and publishes its final report.",
    category: "release",
    relatedEntityIds: [],
    relatedTopicIds: [],
    sourceExternal: [],
    documentLinks: [
      {
        documentId: "arrb-oswald-walker",
        title: "ARRB Staff Memorandum: Oswald and the Walker Shooting",
        note: "ARRB staff work example",
      },
    ],
    importance: 3,
  },
  {
    id: "case-2025-release",
    date: "2025-03-18",
    timeLocal: null,
    title: "Additional JFK records are released",
    description:
      "A later release tranche adds newly opened records to the public collection.",
    category: "release",
    relatedEntityIds: [],
    relatedTopicIds: [],
    sourceExternal: [],
    documentLinks: [],
    importance: 3,
  },
];

// ----------------------------------------------------------------------------
// Access helpers
// ----------------------------------------------------------------------------

export function listEntities(): EntityDetail[] {
  return Object.values(ENTITY_TABLE);
}

export function getEntity(slug: string): EntityDetail | null {
  return ENTITY_TABLE[slug] ?? null;
}

export function entityToCard(e: EntityDetail): EntityCard {
  return {
    slug: e.slug,
    name: e.name,
    type: e.type,
    summary: e.summary,
    documentCount: e.documentCount,
    mentionCount: e.mentionCount,
    href: e.href,
    aliases: e.aliases,
  };
}

export function listTopics(): TopicDetail[] {
  return Object.values(TOPIC_TABLE);
}

export function getTopic(slug: string): TopicDetail | null {
  return TOPIC_TABLE[slug] ?? null;
}

export function topicToCard(t: TopicDetail): TopicCard {
  return {
    slug: t.slug,
    title: t.title,
    summary: t.summary,
    documentCount: t.documentCount,
    href: t.href,
    eyebrow: t.eyebrow,
  };
}

export function listDocuments(): DocumentSeed[] {
  return DOCUMENT_SEEDS;
}

const MOCK_DOCUMENT_ID_ALIASES: Record<string, string> = {
  "ps-warren-report": "wc-report-1964",
};

export function getDocument(id: string): DocumentSeed | null {
  const normalized = id.trim();
  const aliased = MOCK_DOCUMENT_ID_ALIASES[normalized.toLowerCase()] ?? normalized;
  return (
    DOCUMENT_SEEDS.find((d) => d.id === aliased) ??
    DOCUMENT_SEEDS.find((d) => d.naid === aliased) ??
    null
  );
}

export function documentToCard(d: DocumentSeed | DocumentDetail): DocumentCard {
  return {
    id: d.id,
    naid: d.naid,
    title: d.title,
    subtitle: d.subtitle ?? null,
    snippet: d.ocrExcerpt ?? d.description?.slice(0, 220) ?? null,
    href: d.href,
    tags: d.tags,
    agency: d.agency ?? null,
    date: d.date ?? null,
    dateLabel: d.dateLabel ?? null,
    documentType: d.documentType ?? null,
    releaseSet: d.releaseSet ?? null,
    hasOcr: d.hasOcr,
  };
}

export function listMentions(): MentionSeed[] {
  return MENTION_SEEDS;
}

// ----------------------------------------------------------------------------
// Composite responses
// ----------------------------------------------------------------------------

export function buildHomeResponse(): HomeResponse {
  const featuredEntitySlugs = ["oswald", "ruby", "cia", "fbi", "warren-commission", "hsca"];
  const featuredTopicSlugs = ["warren-commission", "hsca", "mexico-city", "cia", "fbi"];

  const totalDocs = 14302;
  const totalMentions = 186421;

  const recent = [...DOCUMENT_SEEDS]
    .sort((a, b) => (b.date ?? "").localeCompare(a.date ?? ""))
    .slice(0, 6)
    .map(documentToCard);

  return {
    stats: {
      documentCount: totalDocs,
      mentionCount: totalMentions,
      entityCount: Object.keys(ENTITY_TABLE).length,
      topicCount: Object.keys(TOPIC_TABLE).length,
    },
    featuredEntities: featuredEntitySlugs
      .map((s) => ENTITY_TABLE[s])
      .filter(Boolean)
      .map(entityToCard),
    featuredTopics: featuredTopicSlugs
      .map((s) => TOPIC_TABLE[s])
      .filter(Boolean)
      .map(topicToCard),
    recentDocuments: recent,
    corpusManifest: {
      totalRecords: totalDocs,
      recordsWithOcr: 2162,
      ocrPassages: 112445,
      latestIndexedReleaseDate: "2025-03-18",
      releasesIndexed: ["2017-2018", "2021", "2022", "2023", "2025"],
      releasesPending: ["2026"],
      recordsByRelease: {
        "2017-2018": 36576,
        "2021": 1491,
        "2022": 13177,
        "2023": 2677,
        "2025": 2162,
        "2026": 0,
      },
      recordsWith2025Ocr: 2162,
      coverageNote: ocrCoverageSentence({
        totalRecords: totalDocs,
        recordsWithOcr: 2162,
        releasesIndexed: ["2017-2018", "2021", "2022", "2023", "2025"],
        releasesPending: ["2026"],
      }),
    },
  };
}

export function buildEntityCooccurrence({
  yearFrom = 1950,
  yearTo = 2005,
  minCount = 2,
}: {
  yearFrom?: number;
  yearTo?: number;
  minCount?: number;
} = {}): CooccurrenceGraph {
  const lo = Math.max(1950, Math.min(yearFrom, yearTo));
  const hi = Math.min(2005, Math.max(yearFrom, yearTo));
  const pairCounts = new Map<
    string,
    {
      source: string;
      target: string;
      count: number;
      documentIds: Set<string>;
    }
  >();

  for (const doc of DOCUMENT_SEEDS) {
    const year = doc.date ? Number.parseInt(doc.date.slice(0, 4), 10) : null;
    if (year === null || Number.isNaN(year) || year < lo || year > hi) {
      continue;
    }

    const entityIds = [...new Set(doc.entities)]
      .filter((entityId) => Boolean(ENTITY_TABLE[entityId]))
      .sort();

    for (let i = 0; i < entityIds.length; i += 1) {
      for (let j = i + 1; j < entityIds.length; j += 1) {
        const source = entityIds[i];
        const target = entityIds[j];
        if (!source || !target) continue;
        const key = `${source}--${target}`;
        const current = pairCounts.get(key);
        if (current) {
          current.count += 1;
          current.documentIds.add(doc.id);
        } else {
          pairCounts.set(key, {
            source,
            target,
            count: 1,
            documentIds: new Set([doc.id]),
          });
        }
      }
    }
  }

  const links: CooccurrenceLink[] = [...pairCounts.values()]
    .filter((pair) => pair.count >= minCount)
    .map((pair) => ({
      source: pair.source,
      target: pair.target,
      count: pair.count,
      documents: [...pair.documentIds]
        .map((documentId) => DOCUMENT_SEEDS.find((doc) => doc.id === documentId))
        .filter((doc): doc is DocumentSeed => Boolean(doc))
        .sort(
          (a, b) =>
            (b.startDate ?? b.date ?? "").localeCompare(
              a.startDate ?? a.date ?? "",
            ) ||
            a.title.localeCompare(b.title),
        )
        .slice(0, 4)
        .map(documentToCard),
    }))
    .sort(
      (a, b) =>
        b.count - a.count ||
        a.source.localeCompare(b.source) ||
        a.target.localeCompare(b.target),
    );

  const peersById = new Map<string, Set<string>>();
  for (const link of links) {
    if (!peersById.has(link.source)) peersById.set(link.source, new Set());
    if (!peersById.has(link.target)) peersById.set(link.target, new Set());
    peersById.get(link.source)!.add(link.target);
    peersById.get(link.target)!.add(link.source);
  }

  const nodes: CooccurrenceNode[] = [...peersById.entries()]
    .map(([
      entityId,
      peers,
    ]): CooccurrenceNode | null => {
      const entity = ENTITY_TABLE[entityId];
      if (!entity) return null;
      return {
        id: entity.slug,
        name: entity.name,
        type: entity.type,
        degree: peers.size,
      };
    })
    .filter((node): node is CooccurrenceNode => node !== null)
    .sort((a, b) => b.degree - a.degree || a.name.localeCompare(b.name));

  return addMediaAssetsToCooccurrenceGraph(
    {
      nodes,
      links,
      yearBounds: { min: 1950, max: 2005 },
      appliedRange: { yearFrom: lo, yearTo: hi },
    },
    {
      entityNodes: Object.values(ENTITY_TABLE).map((entity) => ({
        id: entity.slug,
        name: entity.name,
        type: entity.type,
      })),
      topicLabels: Object.fromEntries(
        Object.entries(TOPIC_TABLE).map(([slug, topic]) => [slug, topic.title]),
      ),
    },
  );
}

/** Mock-only slug: complete oswald payload with sql/52 marked missing. */
export const MOCK_DEGRADED_ENTITY_SLUG = "degraded-sql52";

export function buildEntityResponse(slug: string): EntityResponse | null {
  const sourceSlug = slug === MOCK_DEGRADED_ENTITY_SLUG ? "oswald" : slug;
  const entity = getEntity(sourceSlug);
  if (!entity) return null;

  const topDocuments = DOCUMENT_SEEDS.filter((d) => d.entities.includes(sourceSlug))
    .slice(0, 8)
    .map(documentToCard);

  const mentions = MENTION_SEEDS.filter((m) =>
    m.entitySlugs.includes(sourceSlug),
  ).slice(0, 10);

  const relatedTopicSet = new Set<string>();
  for (const d of DOCUMENT_SEEDS.filter((d) => d.entities.includes(sourceSlug))) {
    d.topics.forEach((t) => relatedTopicSet.add(t));
  }
  const relatedTopics = Array.from(relatedTopicSet)
    .map((s) => TOPIC_TABLE[s])
    .filter(Boolean)
    .slice(0, 6)
    .map(topicToCard);

  const relatedEntitySet = new Set<string>();
  for (const d of DOCUMENT_SEEDS.filter((d) => d.entities.includes(sourceSlug))) {
    d.entities.forEach((e) => {
      if (e !== sourceSlug) relatedEntitySet.add(e);
    });
  }
  const relatedEntities = Array.from(relatedEntitySet)
    .map((s) => ENTITY_TABLE[s])
    .filter(Boolean)
    .slice(0, 6)
    .map(entityToCard);

  const timeline = sourceSlug === "oswald" ? OSWALD_TIMELINE : [];
  const degraded = slug === MOCK_DEGRADED_ENTITY_SLUG;

  return {
    entity,
    timeline,
    relatedTopics: degraded ? [] : relatedTopics,
    relatedEntities,
    topDocuments,
    mentionExcerpts: mentions,
    sources: [],
    facts: [],
    ...(degraded ? { topicCountsUnavailable: true } : {}),
  };
}

export function buildCaseTimelineIndex(): CaseTimelineIndex {
  const events = [...CASE_TIMELINE_EVENTS].sort((a, b) =>
    a.date === b.date
      ? (a.timeLocal ?? "").localeCompare(b.timeLocal ?? "")
      : a.date.localeCompare(b.date),
  );

  const categoryCounts = new Map<CaseTimelineCategory, number>();
  const decadeCounts = new Map<string, number>();
  for (const event of events) {
    categoryCounts.set(
      event.category,
      (categoryCounts.get(event.category) ?? 0) + 1,
    );
    const year = Number.parseInt(event.date.slice(0, 4), 10);
    if (!Number.isNaN(year)) {
      const decade = `${Math.floor(year / 10) * 10}s`;
      decadeCounts.set(decade, (decadeCounts.get(decade) ?? 0) + 1);
    }
  }

  return {
    events,
    countsByCategory: CASE_TIMELINE_CATEGORY_ORDER.filter((category) =>
      categoryCounts.has(category),
    ).map((category) => ({
      category,
      count: categoryCounts.get(category) ?? 0,
    })),
    countsByDecade: Array.from(decadeCounts.entries())
      .map(([decade, count]) => ({ decade, count }))
      .sort((a, b) => a.decade.localeCompare(b.decade)),
  };
}

export function buildTopicResponse(slug: string): TopicResponse | null {
  const topic = getTopic(slug);
  if (!topic) return null;

  const docs = DOCUMENT_SEEDS.filter((d) => d.topics.includes(slug));
  const topDocuments = docs.slice(0, 8).map(documentToCard);

  const mentions = MENTION_SEEDS.filter((m) => m.topicSlugs.includes(slug)).slice(
    0,
    8,
  );

  const relatedEntitySet = new Set<string>();
  for (const d of docs) {
    d.entities.forEach((e) => relatedEntitySet.add(e));
  }
  const relatedEntities = Array.from(relatedEntitySet)
    .map((s) => ENTITY_TABLE[s])
    .filter(Boolean)
    .slice(0, 6)
    .map(entityToCard);

  return {
    topic,
    relatedEntities,
    topDocuments,
    mentionExcerpts: mentions,
    releaseAddenda: [],
  };
}

export function buildDocumentResponse(id: string): DocumentResponse | null {
  const doc = getDocument(id);
  if (!doc) return null;
  const canonicalId = doc.id;

  const mentions = MENTION_SEEDS.filter((m) => m.documentId === canonicalId);

  const relatedEntities = doc.entities
    .map((s) => ENTITY_TABLE[s])
    .filter(Boolean)
    .slice(0, 8)
    .map(entityToCard);

  const relatedDocuments = DOCUMENT_SEEDS.filter(
    (d) =>
      d.id !== canonicalId &&
      (d.topics.some((t) => doc.topics.includes(t)) ||
        d.entities.some((e) => doc.entities.includes(e))),
  )
    .slice(0, 6)
    .map(documentToCard);

  const relatedTopics = doc.topics
    .map((slug) => TOPIC_TABLE[slug])
    .filter(Boolean)
    .map(topicToCard);

  const { entities: _e, topics: _t, ...rest } = doc;
  // The mock OCR API serves a single chunk. Use its source label when a seed
  // identifies this exact passage. Public previews strip the page entirely.
  const pageLabel = mentions.find(
    (m) => m.source === "ocr" && m.excerpt === doc.ocrExcerpt && m.pageLabel,
  )?.pageLabel;
  return {
    document: pageLabel && doc.ocrExcerpt
      ? { ...rest, ocrPages: [{ pageLabel, text: doc.ocrExcerpt, chunkOrder: 1 }],
          ocrFirstChunkOrder: 1, ocrLastChunkOrder: 1 }
      : rest,
    mentions,
    relatedTopics,
    relatedEntities,
    relatedDocuments,
  };
}

const compareSeedDocument = getDocument("oswald-201-file-vol1");
if (!compareSeedDocument) {
  throw new Error(
    "Missing compare fixture seed in DOCUMENT_SEEDS: oswald-201-file-vol1",
  );
}

const COMPARE_FIXTURES: Record<string, CompareResponse> = {
  "oswald-201-file-vol1": {
    record: documentToCard(compareSeedDocument),
    canonicalKey: {
      label: "RIF / NAID",
      value: "104-10004-10156",
    },
    versions: [
      {
        id: "oswald-201-file-vol1-1993",
        releaseSet: "1993",
        releaseLabel: "ARRB early release",
        releaseDate: "1993-08-23",
        sourceUrl: "https://catalog.archives.gov/id/104-10004-10156",
        pageCount: 117,
        ocrAvailable: false,
        checksum: null,
        status: "baseline",
        summary:
          "Baseline catalog entry is present, but per-page OCR is not available in the mock corpus.",
        notableChanges: [
          "Catalog metadata establishes the record key and CIA file context.",
          "Text comparison is blocked until this release has OCR or extracted page text.",
        ],
        ocrExcerpt: null,
      },
      {
        id: "oswald-201-file-vol1-2017",
        releaseSet: "2017-2018",
        releaseLabel: "2017-2018 NARA tranche",
        releaseDate: "2017-10-26",
        sourceUrl: "https://catalog.archives.gov/id/104-10004-10156",
        pageCount: 124,
        ocrAvailable: false,
        checksum: null,
        status: "missing_ocr",
        summary:
          "Mock metadata indicates a later posting, but release-specific OCR has not been ingested.",
        notableChanges: [
          "Page count differs from the baseline fixture, which should be verified against source PDFs.",
          "No text diff is computed until per-release OCR is present.",
        ],
        ocrExcerpt: null,
      },
      {
        id: "oswald-201-file-vol1-2025",
        releaseSet: "2025",
        releaseLabel: "2025 ABBYY OCR source",
        releaseDate: "2025-03-18",
        sourceUrl: "https://catalog.archives.gov/id/104-10004-10156",
        pageCount: 124,
        ocrAvailable: true,
        checksum: "mock-sha256:0f3b7f5f4e1f",
        status: "changed",
        summary:
          "ABBYY OCR supplies the first mock text layer for this record, allowing future diffs against earlier extracted text.",
        notableChanges: [
          "OCR excerpt includes the opening of the Oswald 201 personality file.",
          "The current mock can compare metadata readiness, not pixel-level redaction boxes.",
        ],
        ocrExcerpt:
          "Subject LEE HARVEY OSWALD, former U.S. Marine, is reported to have renounced his U.S. citizenship in Moscow on October 31, 1959.",
      },
    ],
    metrics: [
      {
        label: "Versions modeled",
        value: "3",
        note: "Mock fixture spans early catalog metadata, 2017-2018 posting, and 2025 OCR source.",
      },
      {
        label: "OCR-ready versions",
        value: "1",
        note: "Only the 2025 mock version has extracted text today.",
      },
      {
        label: "Diff confidence",
        value: "Foundation",
        note: "Ready for API/UI contract review; not a production redaction finding.",
      },
    ],
    limitations: [
      "Earlier release PDFs need per-release OCR before text-level differences can be computed.",
      "Visual redaction comparison requires source PDF images, page alignment, and bounding boxes.",
      "Page-count differences in this mock should be treated as a prompt for source verification, not a finding.",
    ],
    nextSteps: [
      "Add a warehouse table or view that groups record versions by RIF / NAID and release set.",
      "Ingest per-release OCR text and checksums so text diffs can be generated deterministically.",
      "Add visual page alignment only after source PDF provenance is stable.",
    ],
  },
};

export function buildCompareResponse(recordId: string): CompareResponse | null {
  const fixture = COMPARE_FIXTURES[recordId];
  return fixture ? structuredClone(fixture) : null;
}

// ----------------------------------------------------------------------------
// Search
// ----------------------------------------------------------------------------

export function buildSearchResponse({
  query,
  mode,
  filters: appliedFilters = {},
  limit = 50,
  offset = 0,
}: {
  query: string;
  mode: "document" | "mention" | "semantic";
  filters?: SearchFilterInput;
  limit?: number;
  offset?: number;
}): SearchResponse {
  const q = query.trim().toLowerCase();
  const effectiveFilters = searchFiltersForMode(mode, appliedFilters);
  const facets = buildMockSearchFacets(q, effectiveFilters);

  let results: SearchResult[] = [];

  // An unfiltered empty query is an invitation to search, not a request to
  // enumerate the corpus. Facets still describe the corpus in that state.
  if (mode === "document" && (q || hasMockSearchFilters(effectiveFilters))) {
    const matches = DOCUMENT_SEEDS.filter((d) =>
      matchesDocument(d, q, effectiveFilters.phrase) && matchesDocumentFilters(d, q, effectiveFilters),
    );
    const phrase = effectiveFilters.phrase;
    const effectiveSort = effectiveFilters.sort ?? phrase?.sort ?? "relevance";
    if (phrase || effectiveSort !== "relevance") {
      matches.sort((a, b) => {
        if (q && phrase && effectiveSort === "relevance") {
          const rank = (d: DocumentSeed) => confidenceForDoc(d, q, phrase) === "high" ? 0 : 1;
          if (rank(a) !== rank(b)) return rank(a) - rank(b);
        }
        const ad = a.startDate ?? a.date, bd = b.startDate ?? b.date;
        if (!!ad !== !!bd) return ad ? -1 : 1;
        return (ad ?? "").localeCompare(bd ?? "") * (effectiveSort === "oldest" ? 1 : -1)
          || a.id.localeCompare(b.id);
      });
    }
    results = matches.slice(offset, offset + limit).map<SearchResult>((d) => ({
      kind: "document",
      document: phrase ? { ...documentToCard(d), snippet: d.description ?? null } : documentToCard(d),
      mentionCount: phrase ? 0 : MENTION_SEEDS.filter((m) => m.documentId === d.id).length,
      confidence: confidenceForDoc(d, q, phrase),
    }));
  } else {
    const matches = MENTION_SEEDS.filter((m) =>
      q.length > 0 &&
      matchesMention(m, q) &&
      matchesMentionFilters(m, q, effectiveFilters),
    );
    results = matches.slice(offset, offset + limit).map<SearchResult>((m) => ({
      kind: "mention",
      mention: m,
    }));
  }

  return {
    query: q,
    mode,
    total:
      mode === "document"
        ? q || hasMockSearchFilters(effectiveFilters)
          ? DOCUMENT_SEEDS.filter((d) =>
              matchesDocument(d, q, effectiveFilters.phrase) && matchesDocumentFilters(d, q, effectiveFilters),
            ).length
          : 0
        : MENTION_SEEDS.filter((m) =>
            q.length > 0 &&
            matchesMention(m, q) &&
            matchesMentionFilters(m, q, effectiveFilters),
          ).length,
    filters: facets,
    results,
  };
}

function buildMockSearchFacets(
  query: string,
  filters: SearchFilterInput,
): SearchResponse["filters"] {
  const countDocuments = (group: SearchFacetGroup) =>
    DOCUMENT_SEEDS.filter(
      (document) =>
        matchesDocument(document, query, filters.phrase) &&
        matchesDocumentFilters(
          document,
          query,
          withoutFacetGroup(filters, group),
        ),
    );

  const agencyCounts = countBy(
    countDocuments("agency"),
    (document) => (document.agency ? canonicalizeAgencyLabel(document.agency) : null),
  );
  const yearCounts = countBy(
    countDocuments("year"),
    (document) => {
      const year = documentYear(document);
      return year !== null &&
        year >= SEARCH_FACET_YEAR_BOUNDS.min &&
        year <= SEARCH_FACET_YEAR_BOUNDS.max
        ? String(year)
        : null;
    },
  );
  const entityCounts = countMany(
    countDocuments("entity"),
    (document) => document.entities,
  );
  const topicCounts = countMany(
    countDocuments("topic"),
    (document) => document.topics,
  );
  const releaseSetCounts = countBy(
    countDocuments("releaseSet"),
    (document) => document.releaseSet ?? null,
  );
  const releaseSets = rankedFacetValues(releaseSetCounts, filters.releaseSets ?? []);
  const releaseSetLabels = Object.fromEntries(
    releaseSets.map((value) => [value, formatReleaseSetLabel(value)]),
  );
  const documentTypeCounts = countBy(
    countDocuments("documentType"),
    (document) => normalizeDocumentType(document.documentType),
  );
  const documentTypes = rankedFacetValues(documentTypeCounts, filters.documentTypes ?? []);
  const confidenceCounts = query
    ? countBy(
        countDocuments("confidence"),
        (document) => confidenceForDoc(document, query, filters.phrase),
      )
    : {};

  return {
    countScope: searchFacetCountScope(query, filters),
    years: denseSearchFacetYears(),
    yearCounts,
    yearBounds: SEARCH_FACET_YEAR_BOUNDS,
    agencies: rankedFacetValues(
      agencyCounts,
      (filters.agencies ?? []).map(canonicalizeAgencyLabel).filter(Boolean),
    ),
    agencyCounts,
    topics: rankedFacetValues(topicCounts, filters.topics ?? []),
    topicLabels: Object.fromEntries(
      Object.entries(TOPIC_TABLE).map(([slug, topic]) => [slug, topic.title]),
    ),
    topicCounts,
    entities: rankedFacetValues(entityCounts, filters.entities ?? []),
    entityLabels: Object.fromEntries(
      Object.entries(ENTITY_TABLE).map(([id, entity]) => [id, entity.name]),
    ),
    entityCounts,
    releaseSets,
    releaseSetLabels,
    releaseSetCounts,
    documentTypes,
    documentTypeLabels: { ...DOCUMENT_TYPE_LABELS },
    documentTypeCounts,
    confidence: rankedFacetValues(
      confidenceCounts,
      filters.confidence ?? [],
    ) as ConfidenceLevel[],
    confidenceCounts,
  };
}

function countBy<T>(
  values: T[],
  readValue: (value: T) => string | null,
): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const value of values) {
    const key = readValue(value);
    if (key) counts[key] = (counts[key] ?? 0) + 1;
  }
  return counts;
}

function countMany<T>(
  values: T[],
  readValues: (value: T) => readonly string[],
): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const value of values) {
    for (const key of new Set(readValues(value))) {
      counts[key] = (counts[key] ?? 0) + 1;
    }
  }
  return counts;
}

function hasMockSearchFilters(filters: SearchFilterInput): boolean {
  return searchFacetCountScope("", filters) === "query";
}

// ----------------------------------------------------------------------------
// Reference surfaces
// ----------------------------------------------------------------------------

const CITATION_SEEDS: CitationEntry[] = [
  {
    id: "WC-REPORT",
    type: "WC",
    bluebook: "President's Comm'n on the Assassination of President Kennedy, Report (1964).",
    chicago:
      "President's Commission on the Assassination of President Kennedy. Report. Washington, DC: Government Printing Office, 1964.",
    apa: "President's Commission on the Assassination of President Kennedy. (1964). Report.",
    url: "https://www.archives.gov/research/jfk/warren-commission-report",
    author: "President's Commission on the Assassination of President Kennedy",
    title: "Warren Commission Report",
    publisher: "Government Printing Office",
    year: 1964,
  },
  {
    id: "hsca-report",
    type: "HSCA",
    bluebook: "H.R. Select Comm. on Assassinations, Final Report, H.R. Rep. No. 95-1828 (1979).",
    chicago:
      "House Select Committee on Assassinations. Final Report. Washington, DC: Government Printing Office, 1979.",
    apa: "House Select Committee on Assassinations. (1979). Final report.",
    url: "https://www.archives.gov/research/jfk/select-committee-report",
    author: "House Select Committee on Assassinations",
    title: "HSCA Final Report",
    publisher: "Government Printing Office",
    year: 1979,
  },
  {
    id: "arrb-final-report",
    type: "ARRB",
    bluebook: "Assassination Records Review Bd., Final Report (1998).",
    chicago:
      "Assassination Records Review Board. Final Report. Washington, DC: Government Printing Office, 1998.",
    apa: "Assassination Records Review Board. (1998). Final report.",
    url: "https://www.archives.gov/research/jfk/review-board",
    author: "Assassination Records Review Board",
    title: "ARRB Final Report",
    publisher: "Government Printing Office",
    year: 1998,
  },
  {
    id: "church-book-v",
    type: "CHURCH",
    bluebook: "S. Select Comm. to Study Governmental Operations, Book V: The Investigation of the Assassination of President J.F.K. (1976).",
    chicago:
      "Senate Select Committee to Study Governmental Operations. Book V: The Investigation of the Assassination of President John F. Kennedy. 1976.",
    apa: "Senate Select Committee to Study Governmental Operations. (1976). Book V.",
    url: "https://www.intelligence.senate.gov/sites/default/files/94755_V.pdf",
    author: "Church Committee",
    title: "Book V: The Investigation of the Assassination of President John F. Kennedy",
    publisher: "U.S. Senate",
    year: 1976,
  },
  {
    id: "nara-jfk-collection",
    type: "NARA",
    bluebook: "National Archives, President John F. Kennedy Assassination Records Collection.",
    chicago:
      "National Archives. President John F. Kennedy Assassination Records Collection.",
    apa: "National Archives. (n.d.). President John F. Kennedy Assassination Records Collection.",
    url: "https://www.archives.gov/research/jfk",
    author: "National Archives",
    title: "President John F. Kennedy Assassination Records Collection",
    publisher: "National Archives",
    year: null,
  },
  {
    id: "naid-193887",
    type: "NAID",
    bluebook: "National Archives Identifier 193887.",
    chicago: "National Archives Identifier 193887.",
    apa: "National Archives Identifier 193887.",
    url: "https://catalog.archives.gov/id/193887",
    author: "National Archives",
    title: "Records of the President's Commission on the Assassination of President Kennedy",
    publisher: "National Archives",
    year: null,
  },
];

const CITATION_TYPE_ORDER: CitationType[] = [
  "WC",
  "HSCA",
  "ARRB",
  "CHURCH",
  "REPORT",
  "NARA",
  "BOOK",
  "JOURNAL",
  "NEWS",
  "NAID",
];

export function buildBibliographyIndex(): BibliographyIndex {
  return {
    citations: CITATION_SEEDS,
    countsByType: CITATION_TYPE_ORDER.map((type) => ({
      type,
      count: CITATION_SEEDS.filter((c) => c.type === type).length,
    })).filter((c) => c.count > 0),
  };
}

const ESTABLISHED_FACT_SEEDS: EstablishedFact[] = [
  {
    id: "oswald-employed-tsbd",
    topicId: "warren-commission",
    topicTitle: "Warren Commission",
    topicHref: "/topic/warren-commission",
    claim: "Lee Harvey Oswald was employed at the Texas School Book Depository on November 22, 1963.",
    longForm:
      "Employment records and witness testimony place Oswald at the Texas School Book Depository during the period immediately before the assassination.",
    supportingNaids: ["193887"],
    supportingCitations: ["WC-REPORT"],
    category: "chronology",
    confidence: "Settled",
  },
  {
    id: "ruby-shot-oswald",
    topicId: "warren-commission",
    topicTitle: "Warren Commission",
    topicHref: "/topic/warren-commission",
    claim: "Jack Ruby shot Lee Harvey Oswald during the Dallas Police transfer.",
    longForm:
      "Ruby's shooting of Oswald was witnessed publicly, filmed, prosecuted in Texas court, and examined by federal investigators.",
    supportingNaids: ["124-10223-10008"],
    supportingCitations: ["WC-REPORT"],
    category: "legal",
    confidence: "Settled",
  },
  {
    id: "hsca-probable-conspiracy",
    topicId: "hsca",
    topicTitle: "HSCA",
    topicHref: "/topic/hsca",
    claim: "The HSCA concluded that President Kennedy was probably assassinated as a result of a conspiracy.",
    longForm:
      "The committee's final report adopted that conclusion while leaving the identity and structure of any conspiracy unresolved.",
    supportingNaids: ["7582727"],
    supportingCitations: ["hsca-report"],
    category: "documentary",
    confidence: "Well-supported",
  },
  {
    id: "acoustic-record",
    topicId: "hsca",
    topicTitle: "HSCA",
    topicHref: "/topic/hsca",
    claim: "The HSCA acoustic evidence remains contested within the official record.",
    longForm:
      "The HSCA relied on acoustic analysis, while later official and technical reviews challenged the timing and evidentiary value of the recording.",
    supportingNaids: ["7582729"],
    supportingCitations: ["hsca-report"],
    category: "ballistic",
    confidence: "Contested",
  },
];

const CONFIDENCE_ORDER: EstablishedFactConfidence[] = [
  "Settled",
  "Well-supported",
  "Contested",
];

export function buildEstablishedFactsIndex(): EstablishedFactsIndex {
  const topicMap = new Map<string, { title: string | null; count: number }>();
  for (const fact of ESTABLISHED_FACT_SEEDS) {
    const current = topicMap.get(fact.topicId) ?? { title: fact.topicTitle, count: 0 };
    current.count += 1;
    topicMap.set(fact.topicId, current);
  }

  return {
    facts: ESTABLISHED_FACT_SEEDS,
    countsByConfidence: CONFIDENCE_ORDER.map((confidence) => ({
      confidence,
      count: ESTABLISHED_FACT_SEEDS.filter((fact) => fact.confidence === confidence)
        .length,
    })),
    countsByTopic: Array.from(topicMap.entries())
      .map(([topicId, value]) => ({
        topicId,
        topicTitle: value.title,
        count: value.count,
      }))
      .sort((a, b) => b.count - a.count),
  };
}

const EVIDENCE_SEEDS: PhysicalEvidenceCard[] = [
  {
    id: "ce-399",
    category: "ballistic",
    shortName: "Commission Exhibit 399",
    href: "/evidence/ce-399",
    shortDescription:
      "Bullet recovered at Parkland Hospital and examined in the Warren Commission and later forensic reviews.",
    imageUrl: null,
    imageCredit: null,
    imageAlt: null,
  },
  {
    id: "carcano-rifle",
    category: "firearm",
    shortName: "Mannlicher-Carcano rifle",
    href: "/evidence/carcano-rifle",
    shortDescription:
      "Rifle recovered from the Texas School Book Depository and entered as a central firearms exhibit.",
    imageUrl: null,
    imageCredit: null,
    imageAlt: null,
  },
  {
    id: "zapruder-film",
    category: "photographic",
    shortName: "Zapruder film",
    href: "/evidence/zapruder-film",
    shortDescription:
      "Amateur film of the assassination used by medical, photographic, and trajectory reviewers.",
    imageUrl: null,
    imageCredit: null,
    imageAlt: null,
  },
  {
    id: "connally-clothing",
    category: "clothing",
    shortName: "Governor Connally clothing",
    href: "/evidence/connally-clothing",
    shortDescription:
      "Clothing evidence examined for wound paths, damage patterns, and physical trace context.",
    imageUrl: null,
    imageCredit: null,
    imageAlt: null,
  },
];

const EVIDENCE_CATEGORY_ORDER: PhysicalEvidenceCategory[] = [
  "ballistic",
  "firearm",
  "photographic",
  "medical",
  "documentary",
  "clothing",
  "environmental",
];

export function buildPhysicalEvidenceIndex(): PhysicalEvidenceIndex {
  return {
    items: EVIDENCE_SEEDS,
    categories: EVIDENCE_CATEGORY_ORDER.map((category) => ({
      category,
      count: EVIDENCE_SEEDS.filter((item) => item.category === category).length,
    })).filter((category) => category.count > 0),
  };
}

const EVIDENCE_DETAIL_SEEDS: PhysicalEvidenceDetail[] = [
  {
    ...EVIDENCE_SEEDS[0],
    longDescription:
      "Commission Exhibit 399 is the bullet recovered at Parkland Hospital and later associated with the wounds to President Kennedy and Governor Connally. The item is central to the ballistic record because it links hospital recovery, FBI laboratory review, Warren Commission exhibits, and later committee re-examination.",
    chainOfCustody: [
      {
        stepOrder: 1,
        date: "1963-11-22",
        custodian: "Parkland Hospital",
        action:
          "Recovered in the hospital setting after the motorcade arrived from Dealey Plaza.",
      },
      {
        stepOrder: 2,
        date: "1963-11-22",
        custodian: "Secret Service",
        action:
          "Transferred through federal custody for laboratory and investigative handling.",
      },
      {
        stepOrder: 3,
        date: "1964-03-16",
        custodian: "Warren Commission",
        action:
          "Entered into the Commission exhibit record for testimony and forensic review.",
      },
    ],
    referencedNaids: ["193887"],
    referencedWcTestimony: [
      { volume: 3, witness: "Robert A. Frazier", page: 428 },
      { volume: 5, witness: "Commander James J. Humes", page: 74 },
    ],
    relatedEntities: ["warren-commission", "hsca"]
      .map((slug) => ENTITY_TABLE[slug])
      .filter((entity): entity is EntityDetail => !!entity)
      .map(entityToCard),
    canonicalCopyUrl: "https://catalog.archives.gov/id/305144",
    canonicalCopyHost: "National Archives",
  },
  {
    ...EVIDENCE_SEEDS[1],
    longDescription:
      "The Mannlicher-Carcano rifle recovered from the Texas School Book Depository is the principal firearm evidence in the official record. The weapon appears across Dallas Police, FBI, Warren Commission, and HSCA materials that examine ownership, recovery, fingerprints, and ballistic comparison.",
    chainOfCustody: [
      {
        stepOrder: 1,
        date: "1963-11-22",
        custodian: "Dallas Police Department",
        action:
          "Recovered from the sixth floor of the Texas School Book Depository.",
      },
      {
        stepOrder: 2,
        date: "1963-11-22",
        custodian: "FBI Laboratory",
        action:
          "Transferred for firearms comparison, print processing, and related laboratory work.",
      },
    ],
    referencedNaids: ["193887", "124-10055-10001"],
    referencedWcTestimony: [
      { volume: 3, witness: "J. C. Day", page: 249 },
      { volume: 3, witness: "Robert A. Frazier", page: 390 },
    ],
    relatedEntities: ["oswald", "warren-commission", "fbi"]
      .map((slug) => ENTITY_TABLE[slug])
      .filter((entity): entity is EntityDetail => !!entity)
      .map(entityToCard),
    canonicalCopyUrl: null,
    canonicalCopyHost: null,
  },
  {
    ...EVIDENCE_SEEDS[2],
    longDescription:
      "The Zapruder film is the best-known motion-picture record of the assassination. Investigators used it to study timing, wound sequence, limousine movement, and witness placement, while later review boards addressed preservation and public access.",
    chainOfCustody: [
      {
        stepOrder: 1,
        date: "1963-11-22",
        custodian: "Abraham Zapruder",
        action:
          "Film exposed from a position near the north pergola in Dealey Plaza.",
      },
      {
        stepOrder: 2,
        date: "1963-11-22",
        custodian: "Life magazine",
        action:
          "Copies and publication rights entered a private media chain before later archival handling.",
      },
      {
        stepOrder: 3,
        date: "1999-08-02",
        custodian: "National Archives",
        action:
          "The original film was accessioned into the JFK Assassination Records Collection.",
      },
    ],
    referencedNaids: ["180-10110-10009"],
    referencedWcTestimony: [],
    relatedEntities: ["warren-commission", "hsca"]
      .map((slug) => ENTITY_TABLE[slug])
      .filter((entity): entity is EntityDetail => !!entity)
      .map(entityToCard),
    canonicalCopyUrl: null,
    canonicalCopyHost: null,
  },
  {
    ...EVIDENCE_SEEDS[3],
    longDescription:
      "Governor Connally's clothing appears in the physical evidence record because investigators examined damage patterns, wound alignment, and trace context against the medical and ballistic findings.",
    chainOfCustody: [
      {
        stepOrder: 1,
        date: "1963-11-22",
        custodian: "Parkland Hospital",
        action:
          "Clothing removed during emergency medical treatment after the shooting.",
      },
      {
        stepOrder: 2,
        date: "1964-04-21",
        custodian: "Warren Commission",
        action:
          "Referenced during testimony and exhibit review concerning wound paths.",
      },
    ],
    referencedNaids: ["193887"],
    referencedWcTestimony: [
      { volume: 6, witness: "Governor John B. Connally", page: 129 },
    ],
    relatedEntities: ["warren-commission", "hsca"]
      .map((slug) => ENTITY_TABLE[slug])
      .filter((entity): entity is EntityDetail => !!entity)
      .map(entityToCard),
    canonicalCopyUrl: null,
    canonicalCopyHost: null,
  },
];

export function buildPhysicalEvidenceItem(
  id: string,
): PhysicalEvidenceDetail | null {
  const normalized = id.trim().toUpperCase();
  return (
    EVIDENCE_DETAIL_SEEDS.find((item) => item.id.toUpperCase() === normalized) ??
    null
  );
}

type DealeyWitnessSeed = readonly [
  string,
  string,
  number,
  number,
  string,
  string,
  number | null,
  string | null,
  number | null,
  number | null,
  string | null,
];

const DEALEY_PLAZA_WITNESS_SEEDS: DealeyWitnessSeed[] = [
  [
    "brennan-howard",
    "Howard Brennan",
    32.77925,
    -96.80876,
    "South side of Elm Street, opposite the TSBD",
    "Steamfitter watching the motorcade from a low concrete wall on the south side of Elm. Reported looking up after the first shot and seeing a man with a rifle in the southeast corner window of the 6th floor of the Texas School Book Depository.",
    3,
    "Texas School Book Depository",
    3,
    140,
    "Civilian witness",
  ],
  [
    "euins-amos",
    "Amos Lee Euins",
    32.77915,
    -96.80871,
    "South side of Elm Street, near the pergola",
    "Fifteen-year-old observer who, after the first shot, looked up and reported seeing a rifle barrel withdraw from the same southeast 6th-floor window of the TSBD.",
    3,
    "Texas School Book Depository",
    2,
    201,
    "Civilian witness",
  ],
  [
    "zapruder-abraham",
    "Abraham Zapruder",
    32.77931,
    -96.8087,
    "Concrete pergola, north side of Elm Street",
    "Filmed the motorcade with an 8mm Bell & Howell camera from atop the pergola. His 26-second color film became the principal visual record of the assassination.",
    3,
    "Could not determine",
    7,
    569,
    "Civilian witness (filmed)",
  ],
  [
    "nix-orville",
    "Orville Nix",
    32.7791,
    -96.80892,
    "South side of Main Street, opposite the grassy knoll",
    "Filmed the motorcade with an 8mm color camera. His film captures the limousine after the head shot and the area in front of the stockade fence.",
    null,
    "Could not determine",
    null,
    null,
    "Civilian witness (filmed)",
  ],
  [
    "moorman-mary",
    "Mary Moorman",
    32.77918,
    -96.80897,
    "South curb of Elm Street near the Z-313 position",
    "Took a Polaroid photograph at approximately the moment of the fatal head shot, capturing the limousine and the grassy knoll behind it.",
    null,
    "Grassy knoll / stockade fence",
    null,
    null,
    "Civilian witness (photographed)",
  ],
  [
    "hill-jean",
    "Jean Hill",
    32.77919,
    -96.80895,
    "South curb of Elm Street, with Mary Moorman",
    "Standing next to Mary Moorman on the south curb. Reported hearing four to six shots and perceived shots coming from the area of the stockade fence on the grassy knoll.",
    5,
    "Grassy knoll / stockade fence",
    6,
    205,
    "Civilian witness",
  ],
  [
    "newman-bill",
    "Bill Newman",
    32.77942,
    -96.80889,
    "North curb of Elm Street, near the stockade fence",
    "Standing with his family on the north curb of Elm. Threw himself and his children to the ground at the third shot; reported the shots sounded as if they came from directly behind him on the grassy knoll.",
    3,
    "Grassy knoll / stockade fence",
    null,
    null,
    "Civilian witness",
  ],
  [
    "holland-sm",
    "S. M. Holland",
    32.77985,
    -96.8095,
    "Triple Underpass, atop the railroad bridge",
    "Union Terminal signal supervisor watching from the railroad overpass. Reported hearing four shots and seeing a puff of smoke under the trees behind the stockade fence on the grassy knoll.",
    4,
    "Grassy knoll / stockade fence",
    6,
    239,
    "Railroad employee",
  ],
  [
    "bowers-lee",
    "Lee Bowers",
    32.77975,
    -96.8091,
    "Union Terminal railroad tower, behind the grassy knoll",
    "Watched the area behind the stockade fence from the elevated railroad signal tower. Reported seeing two unfamiliar men behind the fence in the minutes before the shooting and a flash of light or movement at the time of the shots.",
    null,
    "Could not determine",
    6,
    284,
    "Railroad employee",
  ],
  [
    "brehm-charles",
    "Charles Brehm",
    32.7793,
    -96.80905,
    "North curb of Elm Street, very near the limousine",
    "Standing on the north curb a few feet from the limousine at the moment of the fatal shot. Reported the appearance of a brain tissue arc rearward and to the left.",
    3,
    "Could not determine",
    null,
    null,
    "Civilian witness",
  ],
  [
    "tague-james",
    "James Tague",
    32.7801,
    -96.8095,
    "Triple Underpass, south curb of Main Street",
    "Standing under the south side of the Triple Underpass. Wounded slightly on the cheek by a bullet fragment or curb spall, the only confirmed injury outside the limousine.",
    3,
    "Could not determine",
    7,
    552,
    "Civilian witness",
  ],
  [
    "kellerman-roy",
    "Roy Kellerman",
    32.77926,
    -96.80906,
    "Front-passenger seat of the presidential limousine",
    "Secret Service Special Agent in Charge in the front passenger seat. Reported hearing what he initially thought was a firecracker, then ordered the driver to accelerate after the head shot.",
    3,
    "Could not determine",
    2,
    75,
    "Secret Service",
  ],
  [
    "greer-william",
    "William Greer",
    32.77926,
    -96.80906,
    "Driver of the presidential limousine",
    "Secret Service driver of SS-100-X. Reported hearing the shots and accelerating to the Stemmons Freeway en route to Parkland Memorial Hospital.",
    null,
    "Could not determine",
    2,
    117,
    "Secret Service",
  ],
  [
    "hill-clint",
    "Clint Hill",
    32.77926,
    -96.80906,
    "Running board of the Secret Service follow-up car",
    "Secret Service agent assigned to Mrs. Kennedy. Sprinted forward and climbed onto the rear of the limousine after the second shot, shielding the President and First Lady en route to Parkland.",
    null,
    "Could not determine",
    2,
    132,
    "Secret Service",
  ],
  [
    "williams-bonnie-ray",
    "Bonnie Ray Williams",
    32.77957,
    -96.80831,
    "5th floor of the TSBD, directly below the sniper window",
    "TSBD employee eating his lunch on the 5th floor. Reported hearing three shots from directly above and shell casings hitting the floor overhead.",
    3,
    "Texas School Book Depository",
    3,
    161,
    "TSBD employee",
  ],
  [
    "norman-harold",
    "Harold Norman",
    32.77957,
    -96.80831,
    "5th floor of the TSBD, directly below the sniper window",
    "TSBD employee on the 5th floor with Bonnie Ray Williams and James Jarman. Reported hearing the bolt action of a rifle and three shell casings strike the floor above his head.",
    3,
    "Texas School Book Depository",
    3,
    186,
    "TSBD employee",
  ],
  [
    "jarman-james",
    "James Jarman Jr.",
    32.77957,
    -96.80831,
    "5th floor of the TSBD, directly below the sniper window",
    "TSBD employee on the 5th floor with Williams and Norman. Corroborated their accounts of three shots and overhead noise.",
    3,
    "Texas School Book Depository",
    3,
    198,
    "TSBD employee",
  ],
  [
    "oswald-lee",
    "Lee Harvey Oswald",
    32.77963,
    -96.80825,
    "TSBD 2nd-floor lunchroom (per his own statement and Officer Baker)",
    "Per his statement to police and the testimony of motorcycle officer Marrion Baker, Oswald was in the 2nd-floor lunchroom of the TSBD shortly after the shots were fired, where Baker confronted him.",
    null,
    "Could not determine",
    null,
    null,
    "TSBD employee (defendant)",
  ],
  [
    "baker-marrion",
    "Marrion L. Baker",
    32.77963,
    -96.80825,
    "TSBD 2nd-floor lunchroom (entered from outside)",
    "Dallas Police motorcycle officer who, hearing the shots, ran into the TSBD with Roy Truly. Encountered Oswald in the 2nd-floor lunchroom approximately 90 seconds after the shots.",
    3,
    "Texas School Book Depository",
    3,
    242,
    "Dallas Police",
  ],
  [
    "truly-roy",
    "Roy Truly",
    32.77963,
    -96.80825,
    "TSBD entrance, running upstairs with Officer Baker",
    "Texas School Book Depository superintendent who ran into the building with Officer Baker after the shots; identified Oswald in the 2nd-floor lunchroom as a TSBD employee.",
    3,
    "Texas School Book Depository",
    3,
    226,
    "TSBD employee",
  ],
];

export function buildDealeyPlazaResponse(): DealeyPlazaResponse {
  const witnesses: DealeyPlazaWitness[] = DEALEY_PLAZA_WITNESS_SEEDS.map(
    ([
      witnessId,
      name,
      positionLat,
      positionLng,
      positionDescription,
      statementSummary,
      heardShots,
      shotOriginPerceived,
      wcTestimonyVolume,
      wcTestimonyPage,
      role,
    ]) => ({
      witnessId,
      name,
      positionLat,
      positionLng,
      positionDescription,
      statementSummary,
      heardShots,
      shotOriginPerceived,
      wcTestimonyVolume,
      wcTestimonyPage,
      sourceNaids: [],
      role,
    }),
  );
  return {
    witnesses,
    bounds: computeDealeyPlazaBounds(witnesses),
  };
}

// ----------------------------------------------------------------------------
// Open questions
// ----------------------------------------------------------------------------

const OPEN_QUESTIONS_GENERATED_AT = "2026-01-15T00:00:00.000Z";

const GLOBAL_OPEN_QUESTIONS_ARTICLE: OpenQuestionsArticle = {
  text:
    "Across the mock corpus, the strongest unresolved threads are not single dramatic claims. They are smaller record tensions: agency timing, mismatched descriptions, and documents that point to files not shown in the same release set. The open-questions layer keeps those tensions separate from established facts so readers can see where the archive still asks for more context. [doc:wc-report-1964]\n\nSeveral patterns recur across the topic records. Mexico City materials raise questions about cable timing and station handling, while HSCA materials revisit forensic and acoustic interpretations after the Warren Commission record. The site treats those as research leads, not conclusions. [doc:mexico-city-cable-oct8] [doc:hsca-final-report]",
  model: "mock-open-questions",
  generatedAt: OPEN_QUESTIONS_GENERATED_AT,
  sourceDocCount: 18,
};

const OPEN_QUESTION_THREADS: Record<string, OpenQuestionThread[]> = {
  "warren-commission": [
    {
      id: "oq-wc-1",
      question:
        "Which witness statements were summarized differently between early FBI reports and later Commission presentation?",
      summary:
        "The topic records include early investigative summaries and later evidentiary framing, creating a useful comparison path for how witness accounts were stabilized.",
      tensionType: "contradiction",
      supportingDocIds: ["wc-report-1964", "fbi-hoover-memo-nov24"],
      status: "open",
      resolutionText: null,
      resolutionCitationIds: [],
    },
    {
      id: "oq-wc-2",
      question:
        "Which Commission exhibits still depend on external custody descriptions rather than direct item-level records?",
      summary:
        "The chain from exhibit entry to archival description is not equally explicit for every physical item.",
      tensionType: "gap",
      supportingDocIds: ["wc-report-1964", "oswald-backyard-photos"],
      status: "partially_resolved",
      resolutionText:
        "Some exhibit paths are clarified by later ARRB and NARA metadata, but the mock corpus leaves several item-level transfers as research leads.",
      resolutionCitationIds: ["arrb-final-report"],
    },
  ],
  hsca: [
    {
      id: "oq-hsca-1",
      question:
        "How should readers reconcile the HSCA acoustic conclusion with later official technical criticism?",
      summary:
        "The HSCA final report and subsequent technical reviews do not carry the same evidentiary confidence about the Dallas police recording.",
      tensionType: "contradiction",
      supportingDocIds: ["hsca-final-report", "hsca-acoustics-report"],
      status: "open",
      resolutionText: null,
      resolutionCitationIds: [],
    },
    {
      id: "oq-hsca-2",
      question:
        "Which HSCA working files still point to CIA liaison material without a directly paired release document?",
      summary:
        "Committee access files describe agency coordination, but some referenced working material requires cross-release tracing.",
      tensionType: "unexplained_reference",
      supportingDocIds: ["hsca-cia-liaison-file"],
      status: "open",
      resolutionText: null,
      resolutionCitationIds: [],
    },
  ],
  cia: [
    {
      id: "oq-cia-1",
      question:
        "Why did some Oswald-related cable descriptions lag behind station reporting from Mexico City?",
      summary:
        "The mock corpus preserves both LIENVOY cable context and later file descriptions, leaving timing and routing as the core research issue.",
      tensionType: "timing",
      supportingDocIds: ["oswald-201-file-vol1", "mexico-city-cable-oct8"],
      status: "open",
      resolutionText: null,
      resolutionCitationIds: [],
    },
    {
      id: "oq-cia-2",
      question:
        "Which CI routing notes on AMLASH and related files were routine handling and which changed later access to Oswald material?",
      summary:
        "Counterintelligence handling notes referencing ODENVY and AMLASH-1 are meaningful only when compared against surrounding file movement.",
      tensionType: "pattern",
      supportingDocIds: ["angleton-memo-ci-routing", "nosenko-debriefing-summary"],
      status: "partially_resolved",
      resolutionText:
        "The mock data can show repeated routing patterns, but not every implied file movement has a paired document.",
      resolutionCitationIds: ["nara-jfk-collection"],
    },
  ],
};

const OPEN_QUESTIONS_ARTICLES: Record<string, OpenQuestionsArticle> = {
  "warren-commission": {
    text:
      "The Warren Commission records are strongest when they can pair testimony, exhibits, and staff work papers. The open questions begin where those layers do not line up cleanly. In the mock corpus, witness-summary differences and exhibit custody descriptions are the clearest examples. [doc:wc-report-1964]\n\nThis topic page should be read as a research map. It does not overturn established findings; it identifies where the record asks the next researcher to compare earlier investigative notes with later presentation. [doc:fbi-hoover-memo-nov24]",
    model: "mock-open-questions",
    generatedAt: OPEN_QUESTIONS_GENERATED_AT,
    sourceDocCount: 8,
  },
  hsca: {
    text:
      "The HSCA reopened parts of the record that the Warren Commission had already organized. Its open questions are therefore comparative: what changed after access to new technical panels, later interviews, and agency files? [doc:hsca-final-report]\n\nThe acoustic record is the most visible tension in this mock topic, but the working-file references matter too. They show how committee process can become part of the evidence trail. [doc:hsca-acoustics-report] [doc:hsca-cia-liaison-file]",
    model: "mock-open-questions",
    generatedAt: OPEN_QUESTIONS_GENERATED_AT,
    sourceDocCount: 6,
  },
  cia: {
    text:
      "CIA-related open questions in the mock corpus center on routing, timing, and the difference between what a cable says and how later files describe it. The Mexico City material is the anchor because it gives readers a concrete path through those issues. [doc:mexico-city-cable-oct8]\n\nThe point is not to collapse file handling into theory. It is to show where document movement, delayed description, and counterintelligence routing deserve side-by-side reading. [doc:angleton-memo-ci-routing]",
    model: "mock-open-questions",
    generatedAt: OPEN_QUESTIONS_GENERATED_AT,
    sourceDocCount: 7,
  },
};

const OPEN_QUESTION_FOOTNOTES: EditorialFootnote[] = [
  {
    id: "oq-method-note",
    tag: "method",
    title: "Open questions are not findings",
    body:
      "This surface distinguishes research leads from established facts. A thread can be useful even when it does not support a single conclusion.",
    sourceCitation: "JFK Research Center editorial policy",
  },
];

const OPEN_QUESTION_CRYPTONYMS: CryptonymEntry[] = [
  {
    cryptonym: "AMLASH",
    meaning: "CIA operation involving Cuban official Rolando Cubela.",
    status: "declassified",
    firstPublicSource: "Church Committee / ARRB releases",
    sourceCitationId: "nara-jfk-collection",
    relatedEntityIds: ["cia", "cubela"],
    notes: "AM digraph denotes Cuba-related CIA operations.",
  },
  {
    cryptonym: "AMLASH-1",
    meaning: "Operational cryptonym assigned to Rolando Cubela.",
    status: "declassified",
    firstPublicSource: "CIA Inspector General Report (1967, declassified)",
    sourceCitationId: "nara-jfk-collection",
    relatedEntityIds: ["cia", "cubela"],
    notes: "Numbered suffix identifies an individual agent or contact within the AMLASH series.",
  },
  {
    cryptonym: "GPFLOOR",
    meaning: "Post-assassination CIA cryptonym for Lee Harvey Oswald.",
    status: "declassified",
    firstPublicSource: "ARRB CIA cryptonym releases",
    sourceCitationId: "nara-jfk-collection",
    relatedEntityIds: ["oswald", "cia"],
    notes: "Used in headquarters and station cable traffic following November 22, 1963.",
  },
  {
    cryptonym: "GPIDEAL",
    meaning: "CIA cryptonym used for President John F. Kennedy.",
    status: "declassified",
    firstPublicSource: "ARRB CIA cryptonym releases",
    sourceCitationId: "nara-jfk-collection",
    relatedEntityIds: ["cia"],
    notes: "Appears in post-assassination investigative correspondence.",
  },
  {
    cryptonym: "HTLINGUAL",
    meaning: "CIA mail-opening program operating from 1952 to 1973.",
    status: "declassified",
    firstPublicSource: "Rockefeller Commission & Church Committee reports",
    sourceCitationId: "nara-jfk-collection",
    relatedEntityIds: ["cia"],
    notes: "Monitored international mail through New York City.",
  },
  {
    cryptonym: "KUBARK",
    meaning: "CIA cryptonym designating the Central Intelligence Agency itself.",
    status: "declassified",
    firstPublicSource: "Declassified CIA internal manuals and cables",
    sourceCitationId: "nara-jfk-collection",
    relatedEntityIds: ["cia"],
    notes: "KU digraph designates CIA headquarters components.",
  },
  {
    cryptonym: "LCFLUTTER",
    meaning: "CIA polygraph interrogation testing program.",
    status: "declassified",
    firstPublicSource: "ARRB releases",
    sourceCitationId: "nara-jfk-collection",
    relatedEntityIds: ["cia"],
    notes: "Referenced in source vetting and defector debriefing records.",
  },
  {
    cryptonym: "LICOZY",
    meaning: "Partially declassified Mexico City station cryptonym.",
    status: "partial",
    firstPublicSource: "JFK Records Act releases",
    sourceCitationId: "nara-jfk-collection",
    relatedEntityIds: ["cia"],
    notes: "Public record identifies the station context while certain operational details remain restricted.",
  },
  {
    cryptonym: "LIEMPTY",
    meaning: "CIA photographic surveillance operation in Mexico City.",
    status: "declassified",
    firstPublicSource: "HSCA Mexico City records / ARRB releases",
    sourceCitationId: "nara-jfk-collection",
    relatedEntityIds: ["cia", "win-scott"],
    notes: "Monitored entrances to the Soviet and Cuban diplomatic compounds.",
  },
  {
    cryptonym: "LIENVOY",
    meaning: "Joint CIA-Mexican telephone tap operation in Mexico City.",
    status: "declassified",
    firstPublicSource: "HSCA Lopez Report / ARRB releases",
    sourceCitationId: "nara-jfk-collection",
    relatedEntityIds: ["cia", "win-scott"],
    notes: "Recorded calls involving diplomatic missions in Mexico City during 1963.",
  },
  {
    cryptonym: "ODENVY",
    meaning: "CIA cryptonym for the Federal Bureau of Investigation (FBI).",
    status: "declassified",
    firstPublicSource: "Declassified CIA cable releases",
    sourceCitationId: "nara-jfk-collection",
    relatedEntityIds: ["fbi", "hoover"],
    notes: "OD digraph identifies U.S. government departments and agencies.",
  },
  {
    cryptonym: "PBRUMEN",
    meaning: "CIA digraph and cryptonym referring to Cuba.",
    status: "declassified",
    firstPublicSource: "ARRB CIA cryptonym releases",
    sourceCitationId: "nara-jfk-collection",
    relatedEntityIds: ["cia"],
    notes: "Replaced earlier Cuba country designations in the early 1960s.",
  },
  {
    cryptonym: "ZRRIFLE",
    meaning: "CIA executive-action capability project managed inside Headquarters.",
    status: "declassified",
    firstPublicSource: "Church Committee Interim Report (1975)",
    sourceCitationId: "nara-jfk-collection",
    relatedEntityIds: ["cia"],
    notes: "Reviewed by the Church Committee and HSCA in connection with overseas plots.",
  },
];

export function buildCryptonymGlossary(): CryptonymEntry[] {
  return OPEN_QUESTION_CRYPTONYMS.map((entry) => ({
    ...entry,
    relatedEntityIds: [...entry.relatedEntityIds],
  }));
}

function openQuestionTopicCard(slug: string): OpenQuestionsTopicCard {
  const topic = TOPIC_TABLE[slug]!;
  const threads = OPEN_QUESTION_THREADS[slug] ?? [];
  const articleSummary =
    OPEN_QUESTIONS_ARTICLES[slug]?.text
      .split(/\n{2,}/)[0]
      ?.replace(/\s*\[doc:[^\]]+\]/g, "") ?? topic.summary;
  const tensionCounts: Record<string, number> = {};
  for (const thread of threads) {
    const key = thread.tensionType ?? "other";
    tensionCounts[key] = (tensionCounts[key] ?? 0) + 1;
  }
  return {
    slug,
    title: topic.title,
    eyebrow: topic.eyebrow,
    summary: articleSummary,
    href: `/open-questions/${slug}`,
    questionCount: threads.length,
    sourceDocCount: OPEN_QUESTIONS_ARTICLES[slug]?.sourceDocCount ?? topic.documentCount,
    tensionCounts,
  };
}

export function buildOpenQuestionsIndex(): OpenQuestionsIndexResponse {
  const slugs = Object.keys(OPEN_QUESTION_THREADS);
  return {
    global: GLOBAL_OPEN_QUESTIONS_ARTICLE,
    topics: slugs.map(openQuestionTopicCard),
  };
}

export function buildOpenQuestionsTopic(
  slug: string,
): OpenQuestionsTopicResponse | null {
  const topic = TOPIC_TABLE[slug];
  const threads = OPEN_QUESTION_THREADS[slug] ?? [];
  const article = OPEN_QUESTIONS_ARTICLES[slug] ?? null;
  if (!topic || (!article && threads.length === 0)) return null;

  return {
    slug,
    title: topic.title,
    eyebrow: topic.eyebrow,
    topicHref: `/topic/${slug}`,
    article,
    questionCount: threads.length,
    threads,
    editorialFootnotes: OPEN_QUESTION_FOOTNOTES,
    cryptonyms: OPEN_QUESTION_CRYPTONYMS,
  };
}

function matchesArchiveIdentifier(d: DocumentSeed, q: string): boolean {
  const identifier = normalizeArchiveIdentifierQuery(q);
  if (!identifier) return false;
  return (
    d.id.toLowerCase() === identifier.toLowerCase() ||
    d.naid.toLowerCase() === identifier.toLowerCase()
  );
}

function matchesDocument(d: DocumentSeed, q: string, phrase?: SearchFilterInput["phrase"]): boolean {
  if (!q) return true;
  if (phrase) return (phrase.field !== "description" && d.title.toLowerCase().includes(q))
    || (phrase.field !== "title" && (d.description ?? "").toLowerCase().includes(q));
  if (matchesArchiveIdentifier(d, q)) return true;
  const hay = [
    d.title,
    d.subtitle ?? "",
    d.description ?? "",
    d.ocrExcerpt ?? "",
    d.tags.join(" "),
    d.agency ?? "",
  ]
    .join(" ")
    .toLowerCase();
  return hay.includes(q);
}

function confidenceForDoc(d: DocumentSeed, q: string, phrase?: SearchFilterInput["phrase"]): ConfidenceLevel {
  if (phrase?.field === "description") return "medium";
  if (!q) return "medium";
  if (!phrase && matchesArchiveIdentifier(d, q)) return "high";
  const title = d.title.toLowerCase();
  const desc = (d.description ?? "").toLowerCase();
  const ocr = (d.ocrExcerpt ?? "").toLowerCase();
  if (title.includes(q)) return "high";
  if (desc.includes(q)) return "medium";
  if (ocr.includes(q)) return "low";
  return "low";
}

function matchesMention(m: MentionSeed, q: string): boolean {
  return (
    m.excerpt.toLowerCase().includes(q) ||
    m.matchedTerms.some((t) => t.toLowerCase().includes(q))
  );
}

function documentYear(d: DocumentSeed): number | null {
  const value = d.startDate ?? d.date ?? d.endDate;
  if (!value) return null;
  const year = Number(value.slice(0, 4));
  return Number.isFinite(year) ? year : null;
}

function matchesDocumentFilters(
  d: DocumentSeed,
  q: string,
  filters: SearchFilterInput,
): boolean {
  if (filters.agencies?.length) {
    const selected = new Set(filters.agencies.map(canonicalizeAgencyLabel));
    const docAgency = d.agency ? canonicalizeAgencyLabel(d.agency) : "";
    if (!docAgency || !selected.has(docAgency)) {
      return false;
    }
  }

  const year = documentYear(d);
  if (typeof filters.yearFrom === "number" && (year === null || year < filters.yearFrom)) {
    return false;
  }
  if (typeof filters.yearTo === "number" && (year === null || year > filters.yearTo)) {
    return false;
  }

  if (filters.entities?.length && !(filters.graphMatch
    ? filters.entities.every((id) => d.entities.includes(id))
    : filters.entities.some((id) => d.entities.includes(id)))) {
    return false;
  }
  if (filters.topics?.length && !d.topics.some((t) => filters.topics!.includes(t))) {
    return false;
  }
  if (
    filters.releaseSets?.length &&
    (!d.releaseSet || !filters.releaseSets.includes(d.releaseSet))
  ) {
    return false;
  }
  if (filters.documentTypes?.length) {
    const normalized = normalizeDocumentType(d.documentType);
    if (!normalized || !filters.documentTypes.includes(normalized)) {
      return false;
    }
  }

  if (filters.confidence?.length) {
    if (!q || !filters.confidence.includes(confidenceForDoc(d, q, filters.phrase))) {
      return false;
    }
  }

  return true;
}

function matchesMentionFilters(
  m: MentionSeed,
  q: string,
  filters: SearchFilterInput,
): boolean {
  const doc = getDocument(m.documentId);
  if (!doc || !matchesDocumentFilters(doc, q, filters)) return false;

  if (filters.confidence?.length && !filters.confidence.includes(m.confidence)) {
    return false;
  }

  return true;
}
