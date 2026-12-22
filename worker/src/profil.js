// Fakta portofolio yang boleh dipakai AI. Satu-satunya sumber kebenaran: AI dilarang menambah fakta di luar ini.
// Samakan dengan index.html bila isi portofolio berubah.
export const PROFIL = {
  nama: "Muhammad Reza Ardhana",
  lokasi: "Pontianak, Indonesia",
  headline_sekarang: "Operational Data & Database Specialist, Mining Industry",
  ringkasan_sekarang: "Mining data professional turning FMS and timesheet records from a 500+ unit fleet into accurate, on-time operational reporting.",
  pengalaman: [
    {
      jabatan: "Operation Research Expert",
      perusahaan: "PT Pamapersada Nusantara (Mine Optimization Department)",
      periode: "Jul 2023 – present",
      poin: [
        "Central data hub consolidating FMS and timesheet data for 500+ units.",
        "Calculates and reports daily and monthly Working Hours (WH), Physical Availability (PA) and Utilization Availability (UA) for 500+ units.",
        "Validates timesheets against FMS records and resolves discrepancies.",
        "Redesigned the SQL Server database architecture and validation workflow; data input time per shift cut from about 10 hours to 3.5 hours (-65%).",
        "Built Python tools for data entry, cleaning and processing, and Power BI dashboards.",
        "Leads 30+ dispatchers, oversees the data input team, revised SOPs and work instructions for dispatch and data handling.",
        "HSE (K3L) compliance in daily operations."
      ]
    },
    {
      jabatan: "Mathematics Instructor",
      perusahaan: "CoLearn",
      periode: "Dec 2022 – Jul 2023",
      poin: ["Taught mathematics and problem solving to students."]
    }
  ],
  proyek: [
    { id: "database", judul: "Database & validation redesign", isi: "Redesigned the SQL Server database architecture and data validation workflow, now used in daily operations. Data input time per shift: about 10 h to 3.5 h.", alat: ["SQL Server", "Python", "validation workflow"] },
    { id: "dispatcher", judul: "Dispatcher performance monitoring", isi: "Internal web app that tracks each dispatcher's jobs and pending tasks and scores their timeliness; used by 30+ dispatchers. On-time completion about +40%.", alat: ["web app", "job tracking", "timeliness scoring"] },
    { id: "shift", judul: "Automated shift-change scheduling", isi: "Plans each haul truck's shift change from its FMS cycle time so units stop piling up at one point. Shift-change delay 30 min to 6 min.", alat: ["FMS data", "scheduling", "optimization"] },
    { id: "mttr", judul: "FMS maintenance monitoring", isi: "Work orders go straight from dispatch to the mechanics' portal; mean time to repair for FMS hardware from 4-6 h to under 1 h.", alat: ["maintenance system", "FMS infrastructure"] },
    { id: "simulation", judul: "Production simulation tool", isi: "Simulates a shift from loader and haul truck performance data to forecast production and identify bottlenecks.", alat: ["simulation", "forecasting"] }
  ],
  keterampilan: {
    database: ["SQL Server", "Database design", "CRUD", "Analytical queries"],
    spreadsheet: ["Microsoft Excel", "Pivot Table", "XLOOKUP / VLOOKUP", "SUMIFS"],
    otomasi: ["Python", "Data processing", "Automation tools"],
    pelaporan: ["Power BI", "Custom web dashboards"],
    sistem_tambang: ["Fleet Management System (FMS)", "FMS dispatch operations"],
    analitik: ["Production data analysis", "Linear programming"]
  },
  pendidikan: { gelar: "B.Sc. Mathematics", kampus: "IPB University, Bogor", tahun: "2018 – 2022", ipk: "3.85 / 4.00" },
  penghargaan: [
    "Third Prize, International Mathematics Competition (University College London)",
    "Bronze Medal, KNMIPA (National Mathematics and Natural Sciences Olympiad)",
    "President, Mathematics Student Association (IPB University)",
    "First-Level Mining Operations Supervisor Certification (POP)",
    "Data Analyst Fast Track Training (PT Pamapersada Nusantara, Aug 2023 – Mar 2024)"
  ],
  bahasa: ["Indonesian (native)", "English (professional)"]
};

export const ID_PROYEK = PROFIL.proyek.map(p => p.id);
