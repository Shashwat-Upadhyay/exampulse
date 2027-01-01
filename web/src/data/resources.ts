import type { ExamId } from "../types/brief";

export interface ExamResourceLink {
  id: string;
  title: string;
  description: string;
  url: string;
  category: "Official & PYQs" | "Study Material" | "Current Affairs & Policy";
  exams: ExamId[];
  sourceLabel: string;
}

export const FREE_EXAM_RESOURCES: ExamResourceLink[] = [
  {
    id: "upsc-pyq",
    title: "UPSC Previous Year Question Papers",
    description:
      "Official archive of UPSC Civil Services Prelims and Mains question papers.",
    url: "https://upsc.gov.in/examinations/previous-question-papers",
    category: "Official & PYQs",
    exams: ["UPSC"],
    sourceLabel: "upsc.gov.in",
  },
  {
    id: "ncert-books",
    title: "NCERT Official Textbooks (Class VI–XII)",
    description:
      "Free official PDF textbooks for History, Geography, Polity, Economy, and Science.",
    url: "https://ncert.nic.in/textbook.php",
    category: "Study Material",
    exams: ["UPSC", "MPSC", "SSC"],
    sourceLabel: "ncert.nic.in",
  },
  {
    id: "pib-releases",
    title: "Press Information Bureau (PIB)",
    description:
      "Primary Government of India press releases, Cabinet approvals, and scheme updates.",
    url: "https://pib.gov.in",
    category: "Current Affairs & Policy",
    exams: ["UPSC", "MPSC", "SSC", "Banking"],
    sourceLabel: "pib.gov.in",
  },
  {
    id: "prs-india",
    title: "PRS Legislative Research",
    description:
      "Bill summaries, parliamentary committee reports, and legislative tracking.",
    url: "https://prsindia.org",
    category: "Current Affairs & Policy",
    exams: ["UPSC", "MPSC"],
    sourceLabel: "prsindia.org",
  },
  {
    id: "india-budget",
    title: "Union Budget & Economic Survey",
    description:
      "Official budget documents, fiscal indicators, and Economic Survey chapters.",
    url: "https://www.indiabudget.gov.in",
    category: "Current Affairs & Policy",
    exams: ["UPSC", "Banking", "SSC"],
    sourceLabel: "indiabudget.gov.in",
  },
  {
    id: "mpsc-portal",
    title: "MPSC Official Portal & Question Papers",
    description:
      "Official MPSC Rajyaseva notifications, syllabus, and previous question papers.",
    url: "https://mpsc.gov.in",
    category: "Official & PYQs",
    exams: ["MPSC"],
    sourceLabel: "mpsc.gov.in",
  },
  {
    id: "ebalbharati",
    title: "Balbharati State Board Textbooks",
    description:
      "Free Maharashtra State Board textbooks essential for MPSC History and Geography.",
    url: "https://books.ebalbharati.in",
    category: "Study Material",
    exams: ["MPSC"],
    sourceLabel: "books.ebalbharati.in",
  },
  {
    id: "mahasamvad",
    title: "Maharashtra Govt Information (MahaSamvad)",
    description:
      "Official Maharashtra state cabinet decisions, welfare schemes, and policy updates.",
    url: "https://mahasamvad.in",
    category: "Current Affairs & Policy",
    exams: ["MPSC"],
    sourceLabel: "mahasamvad.in",
  },
  {
    id: "rbi-notifications",
    title: "RBI Press Releases & Monetary Policy",
    description:
      "Official Reserve Bank of India policy rates, circulars, and regulatory updates.",
    url: "https://www.rbi.org.in",
    category: "Current Affairs & Policy",
    exams: ["Banking", "UPSC"],
    sourceLabel: "rbi.org.in",
  },
  {
    id: "ibps-portal",
    title: "IBPS Official Recruitment Portal",
    description:
      "Official IBPS PO, Clerk, and RRB notifications, exam calendars, and notices.",
    url: "https://www.ibps.in",
    category: "Official & PYQs",
    exams: ["Banking"],
    sourceLabel: "ibps.in",
  },
  {
    id: "ssc-portal",
    title: "SSC Official Portal & Exam Notices",
    description:
      "Staff Selection Commission CGL, CHSL, and MTS official notices and answer keys.",
    url: "https://ssc.gov.in",
    category: "Official & PYQs",
    exams: ["SSC"],
    sourceLabel: "ssc.gov.in",
  },
  {
    id: "india-gov-schemes",
    title: "National Portal of India — Schemes",
    description:
      "Central government welfare schemes, ministries, and official citizen services.",
    url: "https://www.india.gov.in",
    category: "Current Affairs & Policy",
    exams: ["UPSC", "MPSC", "SSC", "Banking"],
    sourceLabel: "india.gov.in",
  },
];
