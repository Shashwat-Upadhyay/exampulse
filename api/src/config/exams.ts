import type { ExamId } from "../types/domain";

export interface ExamConfig {
  id: ExamId;
  name: string;
  subtitle: string;
  enabled: boolean;
  subjects: string[];
  searchKeywords: string[];
  contentCategories: string[];
  syllabusMappings: Record<string, string[]>;
  importantDomains: string[];
  notificationCategories: string[];
}

export const EXAM_CONFIGS: Record<ExamId, ExamConfig> = {
  UPSC: {
    id: "UPSC",
    name: "UPSC CSE",
    subtitle: "Prelims & Mains GS",
    enabled: true,
    subjects: [
      "Economy",
      "Polity and Governance",
      "Environment",
      "Science and Technology",
      "International Relations",
      "History",
      "Government Schemes",
    ],
    searchKeywords: [
      "UPSC current affairs PIB",
      "India policy economy environment",
      "Supreme Court governance bill",
    ],
    contentCategories: [
      "National Policy",
      "Macroeconomy",
      "Ecology",
      "S&T",
      "Foreign Policy",
    ],
    syllabusMappings: {
      Economy: ["GS-III", "Indian Economy", "Budget & Monetary Policy"],
      "Polity and Governance": ["GS-II", "Constitution", "Governance"],
      Environment: ["GS-III", "Ecology & Biodiversity", "Climate"],
      "Science and Technology": ["GS-III", "ISRO & Space", "Digital Public Infra"],
      "International Relations": ["GS-II", "Bilateral & Multilateral", "MEA"],
      History: ["GS-I", "Art & Culture", "Modern Indian History"],
      "Government Schemes": ["GS-II", "Welfare Schemes", "PIB"],
    },
    importantDomains: [
      "pib.gov.in",
      "prsindia.org",
      "rbi.org.in",
      "mea.gov.in",
      "thehindu.com",
      "indianexpress.com",
    ],
    notificationCategories: ["UPSC CSE Notification", "PIB Releases", "Gazette"],
  },
  MPSC: {
    id: "MPSC",
    name: "MPSC Rajyaseva",
    subtitle: "Maharashtra & GS",
    enabled: true,
    subjects: [
      "Maharashtra Economy",
      "Maharashtra Government Schemes",
      "Maharashtra History",
      "Maharashtra Geography",
      "Indian Polity",
      "General Studies",
    ],
    searchKeywords: [
      "Maharashtra government cabinet decision",
      "MPSC Rajyaseva current affairs",
      "Maharashtra economy agriculture",
    ],
    contentCategories: [
      "Maharashtra Governance",
      "State Economy",
      "Regional Schemes",
      "Polity",
    ],
    syllabusMappings: {
      "Maharashtra Economy": ["MPSC GS-III", "State Budget", "Industry & Infra"],
      "Maharashtra Government Schemes": ["MPSC GS-II", "State Welfare", "Rural Dev"],
      "Maharashtra History": ["MPSC GS-I", "Social Reformers", "Freedom Struggle"],
      "Maharashtra Geography": ["MPSC GS-I", "River Basins", "Agro-Climatic Zones"],
      "Indian Polity": ["MPSC GS-II", "Panchayati Raj", "Constitutional Bodies"],
      "General Studies": ["MPSC Prelims", "Current Affairs", "Science"],
    },
    importantDomains: [
      "maharashtra.gov.in",
      "mpsc.gov.in",
      "pib.gov.in",
      "loksatta.com",
      "indianexpress.com",
    ],
    notificationCategories: ["MPSC Advertisements", "Maharashtra GRs", "State Budget"],
  },
  CA: {
    id: "CA",
    name: "CA (ICAI)",
    subtitle: "Tax, Audit & Corporate Law",
    enabled: false,
    subjects: [
      "ICAI announcements",
      "GST",
      "Income Tax",
      "Accounting Standards",
      "Auditing",
      "Corporate Laws",
    ],
    searchKeywords: [
      "ICAI announcement Ind AS",
      "GST Council CBIC notification",
      "MCA corporate law CBDT income tax",
    ],
    contentCategories: ["Taxation", "Accounting", "Auditing", "Corporate Compliance"],
    syllabusMappings: {
      "ICAI announcements": ["CA Final/Inter", "ICAI BOS", "Exam Updates"],
      GST: ["Indirect Tax", "CBIC Notifications", "GST Council"],
      "Income Tax": ["Direct Tax", "CBDT Circulars", "Finance Act"],
      "Accounting Standards": ["Ind AS", "FRRB", "NFRA"],
      Auditing: ["Standards on Auditing", "CARO", "NFRA"],
      "Corporate Laws": ["Companies Act 2013", "SEBI LODR", "IBC"],
    },
    importantDomains: [
      "icai.org",
      "cbic.gov.in",
      "incometaxindia.gov.in",
      "mca.gov.in",
      "sebi.gov.in",
    ],
    notificationCategories: ["ICAI Exam Alerts", "CBDT/CBIC Circulars", "MCA Updates"],
  },
  Banking: {
    id: "Banking",
    name: "Banking (IBPS/SBI)",
    subtitle: "Banking & Financial Awareness",
    enabled: true,
    subjects: [
      "Banking Awareness",
      "Financial Awareness",
      "RBI developments",
      "Monetary Policy",
      "Digital Banking",
      "Government Financial Schemes",
    ],
    searchKeywords: [
      "RBI circular digital banking UPI",
      "India banking financial awareness",
      "IBPS SBI financial inclusion scheme",
    ],
    contentCategories: ["Banking Ops", "Fintech & UPI", "Monetary Policy", "Schemes"],
    syllabusMappings: {
      "Banking Awareness": ["IBPS/SBI Mains", "Basel Norms", "PSB Reforms"],
      "Financial Awareness": ["Capital Markets", "SEBI", "Insurance"],
      "RBI developments": ["RBI Notifications", "Payments Vision", "PCA"],
      "Monetary Policy": ["MPC", "Repo & Liquidity", "Inflation"],
      "Digital Banking": ["NPCI", "UPI", "CBDC e-Rupee"],
      "Government Financial Schemes": ["PMJDY", "PMJJBY", "Mudra"],
    },
    importantDomains: [
      "rbi.org.in",
      "npci.org.in",
      "ibps.in",
      "pib.gov.in",
      "livemint.com",
    ],
    notificationCategories: ["IBPS/SBI Recruitment", "RBI Master Directions"],
  },
  NABARD: {
    id: "NABARD",
    name: "NABARD Grade A/B",
    subtitle: "ARD & Rural Development",
    enabled: false,
    subjects: [
      "Agriculture",
      "Rural Development",
      "Agricultural Finance",
      "Rural Schemes",
      "Food Security",
      "Cooperative Banking",
    ],
    searchKeywords: [
      "NABARD rural development agriculture finance",
      "MSP crop production food security India",
      "cooperative banking rural scheme PIB",
    ],
    contentCategories: ["ARD", "ESI", "Rural Credit", "Agri Schemes"],
    syllabusMappings: {
      Agriculture: ["NABARD ARD", "Cropping Systems", "Soil & Irrigation"],
      "Rural Development": ["Panchayati Raj", "MGNREGA", "PMAY-G"],
      "Agricultural Finance": ["KCC", "Priority Sector Lending", "RIDF"],
      "Rural Schemes": ["PM-KISAN", "PMFBY", "e-NAM"],
      "Food Security": ["PDS", "FCI", "Buffer Stock & MSP"],
      "Cooperative Banking": ["PACS", "NABARD Refinance", "State Co-ops"],
    },
    importantDomains: [
      "nabard.org",
      "agricoop.nic.in",
      "pib.gov.in",
      "rbi.org.in",
      "rural.nic.in",
    ],
    notificationCategories: ["NABARD Circulars", "Agri Ministry Releases"],
  },
  RBI: {
    id: "RBI",
    name: "RBI Grade A/B",
    subtitle: "ESI, Finance & Management",
    enabled: false,
    subjects: [
      "RBI Notifications",
      "Monetary Policy",
      "Financial Stability",
      "Banking Regulations",
      "Indian Economy",
      "Financial Markets",
    ],
    searchKeywords: [
      "RBI Financial Stability Report MPC",
      "RBI Grade B economic survey Indian economy",
      "SEBI RBI financial markets regulation",
    ],
    contentCategories: ["RBI Policy", "ESI", "FM", "Financial Stability"],
    syllabusMappings: {
      "RBI Notifications": ["Phase II FM", "Master Circulars", "FEMA"],
      "Monetary Policy": ["MPC Resolution", "WACR", "CPI Targeting"],
      "Financial Stability": ["FSR", "GNPA", "Systemic Risk"],
      "Banking Regulations": ["Basel III", "NBFC Norms", "Governance"],
      "Indian Economy": ["Phase II ESI", "GDP & Fiscal", "External Sector"],
      "Financial Markets": ["G-Sec", "Forex", "Corporate Bonds"],
    },
    importantDomains: [
      "rbi.org.in",
      "sebi.gov.in",
      "dea.gov.in",
      "pib.gov.in",
      "business-standard.com",
    ],
    notificationCategories: ["RBI Press Releases", "RBI Grade B Notices"],
  },
  CDS: {
    id: "CDS",
    name: "CDS (UPSC)",
    subtitle: "Defence, GS & Current Affairs",
    enabled: false,
    subjects: [
      "Defence",
      "Military Exercises",
      "International Relations",
      "Indian History",
      "Geography",
      "General Awareness",
    ],
    searchKeywords: [
      "India defence DRDO military exercise",
      "CDS current affairs bilateral naval exercise",
      "Ministry of Defence PIB procurement",
    ],
    contentCategories: ["Defence Tech", "Exercises", "Geopolitics", "GS"],
    syllabusMappings: {
      Defence: ["CDS GK", "DRDO", "Indigenization"],
      "Military Exercises": ["Bilateral Exercises", "Naval & Air Drills"],
      "International Relations": ["Strategic Partnerships", "Neighbourhood"],
      "Indian History": ["Modern India", "Freedom Movement"],
      Geography: ["Indian Physiography", "Passes & Ports"],
      "General Awareness": ["Awards", "Sports", "Summits"],
    },
    importantDomains: [
      "mod.gov.in",
      "pib.gov.in",
      "drdo.gov.in",
      "mea.gov.in",
      "upsc.gov.in",
    ],
    notificationCategories: ["UPSC CDS Notices", "MoD Releases"],
  },
  SSC: {
    id: "SSC",
    name: "SSC CGL/CHSL",
    subtitle: "Static GK & Current Affairs",
    enabled: true,
    subjects: [
      "General Awareness",
      "Government Schemes",
      "Science",
      "History",
      "Geography",
      "Important Appointments",
      "Recruitment Notifications",
    ],
    searchKeywords: [
      "SSC CGL current affairs appointments awards",
      "India government schemes science GK",
      "SSC recruitment notification exam calendar",
    ],
    contentCategories: ["Current GK", "Appointments", "Schemes", "Exam Alerts"],
    syllabusMappings: {
      "General Awareness": ["SSC Tier I/II", "Awards & Books", "Sports"],
      "Government Schemes": ["Central Schemes", "Launch Years & Ministries"],
      Science: ["Everyday Science", "ISRO Missions", "Health"],
      History: ["Ancient/Medieval/Modern", "Monuments"],
      Geography: ["Rivers", "National Parks", "States"],
      "Important Appointments": ["Constitutional Posts", "Heads of PSUs"],
      "Recruitment Notifications": ["SSC Calendar", "Exam Dates"],
    },
    importantDomains: [
      "ssc.gov.in",
      "pib.gov.in",
      "thehindu.com",
      "jagranjosh.com",
    ],
    notificationCategories: ["SSC Exam Calendar", "Official Notices"],
  },
};

export const EXAM_LIST = Object.values(EXAM_CONFIGS);
export const ACTIVE_EXAM_LIST = EXAM_LIST.filter((e) => e.enabled);

export function isExamEnabled(exam: ExamId): boolean {
  return Boolean(EXAM_CONFIGS[exam]?.enabled);
}

export function getSubjectsForExam(exam: ExamId): string[] {
  return EXAM_CONFIGS[exam]?.subjects ?? [];
}
