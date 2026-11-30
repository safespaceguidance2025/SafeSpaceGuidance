import { useEffect, useState } from "react";
import { API_BASE } from "../../UserContext";
import axios from "axios";
import { useQueryClient } from "@tanstack/react-query";

function AdminSession() {
  useEffect(() => {
    document.title = "Logbook Session History | SafeSpace";

    let mounted = true;
    (async () => {
      try {
        const years = await fetchYearExisting();
        if (!mounted) return;
        if (Array.isArray(years) && years.length) {
          const parsed = years
            .map((y) => Number(y))
            .filter((n) => !Number.isNaN(n))
            .sort((a, b) => b - a);
          setAvailableYears(parsed);
        }
        // also fetch total visitors for the stats banner
        try {
          await fetchTotalVisitors();
        } catch (e) {
          /* non-fatal */
        }
      } catch (e) {
        console.error("Error loading available years", e);
      }
    })();

    return () => {
      mounted = false;
    };
  }, []);

  const [query, setQuery] = useState("");
  const [col2Query, setCol2Query] = useState("");
  const [month, setMonth] = useState("All Months");
  const [monthCol2, setMonthCol2] = useState("All Months");
  const [dayCol2, setDayCol2] = useState("All Days");
  const [year, setYear] = useState(new Date().getFullYear());
  // right card (Visitor Frequency) controls
  const [monthRight, setMonthRight] = useState("All Months");
  const [yearRight, setYearRight] = useState(new Date().getFullYear());
  // control chart visibility: click/toggle only (no hover)
  const [chartVisible, setChartVisible] = useState(false);
  // Export modal state
  const [exportModalVisible, setExportModalVisible] = useState(false);
  const [exportScope, setExportScope] = useState("month"); // 'month' | 'year' | 'all'
  const [exportFormat, setExportFormat] = useState("csv"); // 'csv' | 'excel' | 'pdf'
  const [exportMonth, setExportMonth] = useState(month);
  const [exportYear, setExportYear] = useState(year);
  const [deleteAfterExport, setDeleteAfterExport] = useState(false);
  // available years from backend (fallback: current year)
  const [availableYears, setAvailableYears] = useState([
    new Date().getFullYear(),
  ]);
  // truncate confirmation state
  const [truncateConfirmVisible, setTruncateConfirmVisible] = useState(false);
  const [truncating, setTruncating] = useState(false);

  // Persisted banner state (survives reload) — read from localStorage if available
  const [truncateBanner, setTruncateBanner] = useState(() => {
    try {
      const raw = localStorage.getItem("truncateBanner");
      if (raw) return JSON.parse(raw);
    } catch (e) {
      /* ignore */
    }
    return { visible: false, timestamp: null, actor: null, message: null };
  });

  // Sync banner state to localStorage whenever it changes
  useEffect(() => {
    try {
      if (truncateBanner && truncateBanner.visible) {
        localStorage.setItem("truncateBanner", JSON.stringify(truncateBanner));
      } else {
        localStorage.removeItem("truncateBanner");
      }
    } catch (e) {
      /* ignore */
    }
  }, [truncateBanner]);
  const queryClient = useQueryClient();
  // export functionality removed

  const fetchYearExisting = async () => {
    try {
      const result = await axios.get(
        `${API_BASE}/visitor_logbook/fetch_available_years/`,
        {
          withCredentials: true,
        }
      );
      // backend returns { years: [...] }
      const years = result?.data?.years;
      console.log("Fetched years:", years);
      return Array.isArray(years) ? years : [];
    } catch (err) {
      console.error("Error fetching years:", err);
      return [];
    }
  };

  const [totalVisitors, setTotalVisitors] = useState(0);
  // liveTotalVisitors tracks only records present in Visitor_LogBook (no stored/truncated counts)
  const [liveTotalVisitors, setLiveTotalVisitors] = useState(0);

  const fetchTotalVisitors = async () => {
    try {
      // Only send `month` when a specific month is selected. For "All Months" we request per-year total.
      const monthNameToNumber = (name) => {
        if (!name) return null;
        const map = {
          January: 1,
          February: 2,
          March: 3,
          April: 4,
          May: 5,
          June: 6,
          July: 7,
          August: 8,
          September: 9,
          October: 10,
          November: 11,
          December: 12,
        };
        return map[name] ?? null;
      };

      const params = { year };
      const monthNum =
        month && month !== "All Months" ? monthNameToNumber(month) : null;
      if (monthNum) params.month = monthNum;

      const result = await axios.get(
        `${API_BASE}/visitor_logbook/fetch_total_visitors/`,
        { params, withCredentials: true }
      );
      let total = result?.data?.total ?? 0;

      // Add stored/truncated analytics on top of live total (covers earlier truncations)
      if (params.year) {
        try {
          const truncated = await fetchTruncatedMonthlyCounts(params.year);
          if (Array.isArray(truncated) && truncated.length) {
            if (params.month) {
              const found = truncated.find(
                (m) => Number(m.month) === Number(params.month)
              );
              const truncCount = found ? Number(found.count) : 0;
              total = Number(total || 0) + truncCount;
            } else {
              const truncSum = truncated.reduce(
                (s, m) => s + (Number(m.count) || 0),
                0
              );
              total = Number(total || 0) + truncSum;
            }
          }
        } catch (e) {
          console.debug(
            "No truncated analytics available for totalVisitors merge",
            e
          );
        }
      }

      setTotalVisitors(Number(total) || 0);
      console.log("Fetched total visitors:", total);
      return { total };
    } catch (err) {
      console.error("Error fetching visitors:", err);
      return [];
    }
  };

  // Fetch only live visitors (does not merge stored/truncated analytics)
  const fetchLiveTotalVisitors = async () => {
    try {
      const monthNameToNumber = (name) => {
        if (!name) return null;
        const map = {
          January: 1,
          February: 2,
          March: 3,
          April: 4,
          May: 5,
          June: 6,
          July: 7,
          August: 8,
          September: 9,
          October: 10,
          November: 11,
          December: 12,
        };
        return map[name] ?? null;
      };

      const params = { year };
      const monthNum =
        month && month !== "All Months" ? monthNameToNumber(month) : null;
      if (monthNum) params.month = monthNum;

      const result = await axios.get(
        `${API_BASE}/visitor_logbook/fetch_total_visitors/`,
        { params, withCredentials: true }
      );
      const total = result?.data?.total ?? 0;
      setLiveTotalVisitors(Number(total) || 0);
      return { total };
    } catch (err) {
      console.error("Error fetching live visitors:", err);
      setLiveTotalVisitors(0);
      return { total: 0 };
    }
  };

  const [totalVisitorsSec, setTotalVisitorsSec] = useState(0);

  const fetchTotalVisitorsSec = async () => {
    try {
      // Only send `month` when a specific month is selected. For "All Months" we request per-year total.
      const monthNameToNumber = (name) => {
        if (!name) return null;
        const map = {
          January: 1,
          February: 2,
          March: 3,
          April: 4,
          May: 5,
          June: 6,
          July: 7,
          August: 8,
          September: 9,
          October: 10,
          November: 11,
          December: 12,
        };
        return map[name] ?? null;
      };

      const params = { year: yearRight };
      // use the right card month control `monthRight`
      const monthNum =
        monthRight && monthRight !== "All Months"
          ? monthNameToNumber(monthRight)
          : null;
      if (monthNum) params.month = monthNum;

      const result = await axios.get(
        `${API_BASE}/visitor_logbook/fetch_total_visitors/`,
        { params, withCredentials: true }
      );
      let total = result?.data?.total ?? 0;

      // Merge stored/truncated analytics with live total
      if (params.year) {
        try {
          const truncated = await fetchTruncatedMonthlyCounts(params.year);
          if (Array.isArray(truncated) && truncated.length) {
            if (params.month) {
              const found = truncated.find(
                (m) => Number(m.month) === Number(params.month)
              );
              const truncCount = found ? Number(found.count) : 0;
              total = Number(total || 0) + truncCount;
            } else {
              const truncSum = truncated.reduce(
                (s, m) => s + (Number(m.count) || 0),
                0
              );
              total = Number(total || 0) + truncSum;
            }
          }
        } catch (e) {
          console.debug(
            "No truncated analytics available for totalVisitorsSec merge",
            e
          );
        }
      }

      setTotalVisitorsSec(Number(total) || 0);
      console.log("Fetched total visitors:", total);
      return { total };
    } catch (err) {
      console.error("Error fetching visitors:", err);
      return [];
    }
  };

  // Refresh total visitors when month or year changes
  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        await fetchTotalVisitors();
      } catch (e) {
        console.error("Error fetching total visitors on month/year change", e);
      }
    })();

    return () => {
      mounted = false;
    };
  }, [month, year]);

  // Refresh total visitors when month or year changes (right card)
  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        await fetchTotalVisitorsSec();
      } catch (e) {
        console.error("Error fetching total visitors on month/year change", e);
      }
    })();

    return () => {
      mounted = false;
    };
  }, [monthRight, yearRight]);

  // Fetch visitors LEFT when its filters or search change
  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        await fetchVisitorsLeft();
      } catch (e) {
        console.error("Error fetching visitors for visitor details", e);
      }
    })();

    return () => {
      mounted = false;
    };
  }, [monthCol2, dayCol2, year, query]);

  // Fetch visitors RIGHT when its search, month, or year changes
  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        await fetchVisitorsRight();
      } catch (e) {
        console.error("Error fetching visitors for visitor frequency", e);
      }
    })();

    return () => {
      mounted = false;
    };
  }, [col2Query, monthRight, yearRight]);

  // Fetch monthly counts whenever the selected year changes (runs on mount too)
  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        await fetchMonthlyCounts(year);
        await Promise.all([fetchVisitorsLeft(), fetchVisitorsRight()]);
      } catch (e) {
        console.error("Error loading monthly counts for year", e);
      }
    })();

    return () => {
      mounted = false;
    };
  }, [year]);

  // visitors loaded from backend — separate datasets per card so searches don't interfere
  const [visitorsLeft, setVisitorsLeft] = useState([]);
  const [visitorsRight, setVisitorsRight] = useState([]);
  const [visitorsLoadingLeft, setVisitorsLoadingLeft] = useState(false);
  const [visitorsLoadingRight, setVisitorsLoadingRight] = useState(false);
  const [visitorsErrorLeft, setVisitorsErrorLeft] = useState(null);
  const [visitorsErrorRight, setVisitorsErrorRight] = useState(null);
  // frequency data for right card
  const [frequencyData, setFrequencyData] = useState([]);

  const monthNameToNumber = (name) => {
    if (!name) return null;
    const map = {
      January: 1,
      February: 2,
      March: 3,
      April: 4,
      May: 5,
      June: 6,
      July: 7,
      August: 8,
      September: 9,
      October: 10,
      November: 11,
      December: 12,
    };
    return map[name] ?? null;
  };

  // Fetch visitors for the LEFT card (Visitor Details) — uses the left card's filters and search (`query`, `monthCol2`, `dayCol2`)
  const fetchVisitorsLeft = async () => {
    try {
      setVisitorsLoadingLeft(true);
      setVisitorsErrorLeft(null);
      const params = { year };
      const m =
        monthCol2 && monthCol2 !== "All Months"
          ? monthNameToNumber(monthCol2)
          : null;
      if (m) params.month = m;
      const d = dayCol2 && dayCol2 !== "All Days" ? Number(dayCol2) : null;
      if (d) params.day = d;
      if (query && query.trim()) params.q = query.trim();

      const res = await axios.get(
        `${API_BASE}/visitor_logbook/fetch_visitors/`,
        {
          params,
          withCredentials: true,
        }
      );
      setVisitorsLeft(res?.data?.visitors ?? []);
    } catch (err) {
      console.error("Error fetching visitors (left):", err);
      const errorMsg =
        err?.response?.data?.error || err?.message || "Error fetching visitors";
      setVisitorsErrorLeft(errorMsg);
      setVisitorsLeft([]);
    } finally {
      setVisitorsLoadingLeft(false);
    }
  };

  // Fetch visitor frequency for the RIGHT card — driven by its own search (`col2Query`) and right card controls
  const fetchVisitorsRight = async () => {
    try {
      setVisitorsLoadingRight(true);
      setVisitorsErrorRight(null);
      const params = { year: yearRight };
      // use the right card month control `monthRight`
      const m =
        monthRight && monthRight !== "All Months"
          ? monthNameToNumber(monthRight)
          : null;
      if (m) params.month = m;
      // right card has a simple search input; include it as q when present
      if (col2Query && col2Query.trim()) params.q = col2Query.trim();

      const res = await axios.get(
        `${API_BASE}/visitor_logbook/fetch_visitor_frequency/`,
        {
          params,
          withCredentials: true,
        }
      );
      setFrequencyData(res?.data?.frequency ?? []);
    } catch (err) {
      console.error("Error fetching visitor frequency:", err);
      const errorMsg =
        err?.response?.data?.error ||
        err?.message ||
        "Error fetching frequency data";
      setVisitorsErrorRight(errorMsg);
      setFrequencyData([]);
    } finally {
      setVisitorsLoadingRight(false);
    }
  };

  const filtered = visitorsLeft.filter((v) => {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return (
      (v.fullname || "").toLowerCase().includes(q) ||
      (v.program || "").toLowerCase().includes(q) ||
      (v.purpose || "").toLowerCase().includes(q) ||
      (v.description || "").toLowerCase().includes(q)
    );
  });

  const filteredCol2 = frequencyData;

  // month short names and initial sample counts (used as fallback)
  const MONTH_SHORTS = [
    "Jan",
    "Feb",
    "Mar",
    "Apr",
    "May",
    "Jun",
    "Jul",
    "Aug",
    "Sep",
    "Oct",
    "Nov",
    "Dec",
  ];
  const initialMonthsSample = [
    1020, 850, 1230, 980, 1400, 1700, 1500, 1320, 1100, 1250, 900, 1600,
  ];

  // monthsChartData is now state populated from backend when available
  const [monthsChartData, setMonthsChartData] = useState(
    MONTH_SHORTS.map((m, i) => ({ m, count: initialMonthsSample[i] || 0 }))
  );

  const fetchMonthlyCounts = async (yearParam = year) => {
    try {
      const res = await axios.get(
        `${API_BASE}/visitor_logbook/fetch_monthly_counts/`,
        {
          params: { year: yearParam },
          withCredentials: true,
        }
      );

      const liveMonths = res?.data?.months ?? [];

      // Always try to fetch stored/truncated counts too; we'll merge (sum) them per-month
      let truncated = [];
      try {
        truncated = await fetchTruncatedMonthlyCounts(yearParam);
      } catch (e) {
        truncated = [];
      }

      const mapped = MONTH_SHORTS.map((short, idx) => {
        const monthNum = idx + 1;
        const liveFound = liveMonths.find((m) => Number(m.month) === monthNum);
        const truncFound = Array.isArray(truncated)
          ? truncated.find((m) => Number(m.month) === monthNum)
          : null;
        const liveCount = liveFound ? Number(liveFound.count) : 0;
        const truncCount = truncFound ? Number(truncFound.count) : 0;
        // Sum stored (pre-truncate) + live (new entries after truncation)
        return { m: short, count: liveCount + truncCount };
      });

      setMonthsChartData(mapped);
      return mapped;
    } catch (err) {
      console.error("Error fetching monthly counts:", err);
      return MONTH_SHORTS.map((m, i) => ({
        m,
        count: initialMonthsSample[i] || 0,
      }));
    }
  };

  // Fetch stored/truncated monthly counts from backend
  const fetchTruncatedMonthlyCounts = async (yearParam = year) => {
    try {
      const res = await axios.get(
        `${API_BASE}/visitor_logbook/fetch_truncated_monthly_counts/`,
        {
          params: { year: yearParam },
          withCredentials: true,
        }
      );
      return res?.data?.months ?? [];
    } catch (err) {
      console.error("Error fetching truncated monthly counts:", err);
      return [];
    }
  };

  // Polling to keep admin dashboard reasonably fresh when new visitors are added
  useEffect(() => {
    let mounted = true;
    const tick = async () => {
      try {
        await fetchMonthlyCounts(year);
        await fetchTotalVisitors();
        await fetchTotalVisitorsSec();
        await fetchLiveTotalVisitors();
      } catch (e) {
        /* non-fatal */
      }
    };

    // Initial tick
    tick();

    const id = setInterval(() => {
      if (!mounted) return;
      tick();
    }, 15000); // every 15 seconds

    return () => {
      mounted = false;
      clearInterval(id);
    };
    // Recreate polling when year or month selections change
  }, [year, month, yearRight, monthRight]);

  // --------------------- Export helpers ---------------------
  const normalizeKey = (s) => (s || "").toString().trim().toLowerCase();

  const formatDateReadable = (iso) => {
    if (!iso) return "";
    try {
      const d = new Date(iso);
      if (Number.isNaN(d.getTime())) return iso;
      return d.toLocaleString();
    } catch (e) {
      return iso;
    }
  };

  const convertToCSV = (arr) => {
    if (!Array.isArray(arr) || arr.length === 0) return "";
    const keys = Object.keys(arr[0]);
    const escape = (v) => {
      if (v === null || v === undefined) return "";
      const s = typeof v === "object" ? JSON.stringify(v) : String(v);
      return `"${s.replace(/"/g, '""')}"`;
    };
    const header = keys.join(",");
    const rows = arr.map((row) => keys.map((k) => escape(row[k])).join(","));
    return `${header}\n${rows.join("\n")}`;
  };

  const buildHTMLForPrintable = (
    arr,
    title = "Export",
    headerColor = "#ecfdf5"
  ) => {
    const cols = arr && arr.length ? Object.keys(arr[0]) : [];
    const headerRow = cols
      .map(
        (c) =>
          `<th style="padding:10px 12px;border-bottom:1px solid #e6eef0;background:${headerColor};text-align:left;color:#064e3b;font-weight:600">${c}</th>`
      )
      .join("");
    const bodyRows = (arr || [])
      .map((r) => {
        const tds = cols
          .map(
            (c) =>
              `<td style="padding:10px 12px;border-bottom:1px solid #f1f5f9;color:#111">${
                r[c] === null || r[c] === undefined ? "" : String(r[c])
              }</td>`
          )
          .join("");
        return `<tr>${tds}</tr>`;
      })
      .join("");

    const total = Array.isArray(arr) ? arr.length : 0;

    return `<!doctype html>
<html>
  <head>
    <meta charset="utf-8">
    <title>${title}</title>
    <meta name="viewport" content="width=device-width,initial-scale=1">
    <style>
      :root{--accent:#10b981;--accent-dark:#047857;--muted:#6b7280}
      body{font-family:Inter,system-ui,-apple-system,Segoe UI,Roboto,'Helvetica Neue',Arial;margin:20px;color:#111;background:#fff}
      .card{background:#fff;border-radius:8px;box-shadow:0 6px 18px rgba(15,23,42,0.06);padding:18px;border:1px solid #eef2f6}
      h2{margin:0 0 10px 0;font-size:20px;color:var(--accent-dark)}
      .export-meta{margin-bottom:12px;color:var(--muted);font-size:14px}
      .count-badge{display:inline-block;background:var(--accent);color:#fff;padding:6px 10px;border-radius:999px;font-weight:700;margin-left:8px}
      table{border-collapse:collapse;width:100%;border-radius:6px;overflow:hidden}
      thead th{font-size:13px}
      tbody td{font-size:13px}
      tbody tr:nth-child(even){background:#fbfdfb}
      .note{margin-top:14px;color:#6b7280;font-size:12px}
    </style>
  </head>
  <body>
    <div class="card">
      <h2>${title}</h2>
      <div class="export-meta">Total visitors:<span class="count-badge">${total}</span></div>
      <div style="overflow:auto">
        <table>
          <thead>
            <tr>${headerRow}</tr>
          </thead>
          <tbody>
            ${bodyRows}
          </tbody>
        </table>
      </div>
      <div class="note">Use your browser's Print → Save as PDF to download as PDF.</div>
    </div>
  </body>
</html>`;
  };

  const downloadFile = (content, filename, mime = "text/csv") => {
    const blob = new Blob([content], { type: `${mime};charset=utf-8` });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  };

  const performExport = async () => {
    try {
      const params = {};
      if (exportScope === "month") {
        const m = monthNameToNumber(exportMonth);
        if (m) params.month = m;
        params.year = exportYear;
      } else if (exportScope === "year") {
        params.year = exportYear;
      }

      // fetch raw visitors
      let visitors = [];
      // helper to follow paginated results (supports DRF-style `results`+`next`, `visitors`+`next`, or simple array)
      const fetchAllVisitors = async (baseUrl, paramsObj) => {
        const accum = [];
        try {
          // initial request
          let url = baseUrl;
          let res = await axios.get(url, {
            params: paramsObj,
            withCredentials: true,
          });

          // helper to push array payloads
          const pushFromResponse = (r) => {
            if (!r || !r.data) return false;
            if (Array.isArray(r.data)) {
              accum.push(...r.data);
              return true;
            }
            if (Array.isArray(r.data.results)) {
              accum.push(...r.data.results);
              return true;
            }
            if (Array.isArray(r.data.visitors)) {
              accum.push(...r.data.visitors);
              return true;
            }
            return false;
          };

          // process first response
          pushFromResponse(res);

          // follow DRF-style `next` links if present
          let next = res?.data?.next ?? null;
          while (next) {
            res = await axios.get(next, { withCredentials: true });
            pushFromResponse(res);
            next = res?.data?.next ?? null;
          }

          return accum;
        } catch (e) {
          console.warn(
            "fetchAllVisitors failed, falling back to single request",
            e
          );
          try {
            const single = await axios.get(baseUrl, {
              params: paramsObj,
              withCredentials: true,
            });
            if (Array.isArray(single.data)) return single.data;
            if (Array.isArray(single.data.visitors))
              return single.data.visitors;
            if (Array.isArray(single.data.results)) return single.data.results;
            return [];
          } catch (ee) {
            console.error("fetchAllVisitors fallback also failed", ee);
            return [];
          }
        }
      };

      if (exportScope === "all") {
        visitors = await fetchAllVisitors(
          `${API_BASE}/visitor_logbook/fetch_visitors/`,
          params
        );
      } else {
        const visitorsRes = await axios.get(
          `${API_BASE}/visitor_logbook/fetch_visitors/`,
          {
            params,
            withCredentials: true,
          }
        );
        visitors = visitorsRes?.data?.visitors ?? visitorsRes?.data ?? [];
      }

      // fetch frequency and map by normalized fullname
      const freqRes = await axios.get(
        `${API_BASE}/visitor_logbook/fetch_visitor_frequency/`,
        {
          params: {
            year: params.year ?? undefined,
            month: params.month ?? undefined,
          },
          withCredentials: true,
        }
      );
      const freqs = freqRes?.data?.frequency ?? [];
      const freqMap = {};
      freqs.forEach((f) => {
        freqMap[normalizeKey(f.fullname || f.name || "")] = f;
      });

      // Build export rows with exact column order and headings required by user
      // Column order: (no header for id), Full Name, Program, Purpose of Visit, Description, Date and Time
      const exportedRows = visitors.map((v, i) => {
        return {
          "": i + 1, // no column name for id (empty string key produces empty header)
          "Full Name": v.fullname || "",
          Program: v.program.toUpperCase() || "",
          "Purpose of Visit": v.purpose || "",
          Description: v.description || "",
          "Date and Time": formatDateReadable(v.created_at),
        };
      });

      if (exportFormat === "csv" || exportFormat === "excel") {
        const csv = convertToCSV(exportedRows);
        const scopeLabel =
          exportScope === "all"
            ? "all"
            : exportScope === "year"
            ? `year-${exportYear}`
            : `month-${exportMonth}-${exportYear}`;
        const ext = exportFormat === "excel" ? "xlsx" : "csv";
        const filename = `visitors_${scopeLabel}.${ext}`;
        downloadFile(csv, filename, "text/csv");
      } else if (exportFormat === "pdf") {
        // When exporting a year as PDF, include the monthly line chart and per-month summary
        const scopeLabel =
          exportScope === "all"
            ? "All"
            : exportScope === "year"
            ? `${exportYear}`
            : `${exportMonth} ${exportYear}`;

        let monthsForYear = null;
        let yearsSummary = null;
        if (exportScope === "year") {
          try {
            // fetch monthly counts for the selected year (returns mapped [{m: 'Jan', count: n}, ...])
            monthsForYear = await fetchMonthlyCounts(exportYear);
          } catch (e) {
            console.warn("Could not fetch monthly counts for export:", e);
            monthsForYear = null;
          }
        }

        if (exportScope === "all") {
          try {
            const years = Array.isArray(availableYears)
              ? availableYears.slice().sort((a, b) => a - b)
              : [];
            // Fetch monthly counts for each year and compute totals
            const perYear = await Promise.all(
              years.map(async (y) => {
                try {
                  const months = await fetchMonthlyCounts(y);
                  const total = months.reduce(
                    (s, m) => s + (Number(m.count) || 0),
                    0
                  );
                  return { year: y, total, months };
                } catch (e) {
                  return { year: y, total: 0, months: [] };
                }
              })
            );
            yearsSummary = perYear;
          } catch (e) {
            console.warn("Could not build years summary for export:", e);
            yearsSummary = null;
          }
        }

        console.log("Export debug:", {
          scope: exportScope,
          exportYear,
          exportMonth,
          visitorsCount: (visitors || []).length,
          yearsSummary,
          monthsForYear,
        });

        // Build SVG chart string if we have monthly data
        const buildMonthsSVG = (months) => {
          if (!Array.isArray(months) || months.length === 0) return "";
          const viewW = 640;
          const viewH = 180;
          const marginLeft = 40;
          const marginRight = 20;
          const marginTop = 20;
          const marginBottom = 30;
          const w = viewW - marginLeft - marginRight;
          const h = viewH - marginTop - marginBottom;
          const counts = months.map((m) => Number(m.count) || 0);
          let max = Math.max(...counts);
          let min = Math.min(...counts);
          if (!Number.isFinite(max)) max = 1;
          if (!Number.isFinite(min)) min = 0;
          // ensure visible range
          if (max === min) {
            // expand range so line is visible
            max = max + 1;
            min = Math.max(0, min - 1);
          }
          const x = (i) => (i / (months.length - 1)) * w + marginLeft;
          const y = (v) => marginTop + (1 - (v - min) / (max - min || 1)) * h;

          const points = months
            .map((d, i) => `${x(i)},${y(Number(d.count) || 0)}`)
            .join(" ");
          const areaPathPoints = `${points} ${x(months.length - 1)},${
            marginTop + h
          } ${marginLeft},${marginTop + h}`;

          const labels = months
            .map(
              (d, i) =>
                `<text x="${x(i)}" y="${
                  viewH - 8
                }" font-size="11" fill="#6b7280" text-anchor="middle">${
                  d.m
                }</text>`
            )
            .join("");

          return `
            <svg viewBox="0 0 ${viewW} ${viewH}" width="100%" xmlns="http://www.w3.org/2000/svg">
              <defs>
                <linearGradient id="gline" x1="0" x2="1" y1="0" y2="0">
                  <stop offset="0%" stop-color="#10b981" stop-opacity="1" />
                  <stop offset="100%" stop-color="#047857" stop-opacity="1" />
                </linearGradient>
                <linearGradient id="garea" x1="0" x2="0" y1="0" y2="1">
                  <stop offset="0%" stop-color="#10b981" stop-opacity="0.25" />
                  <stop offset="100%" stop-color="#10b981" stop-opacity="0.04" />
                </linearGradient>
              </defs>
              <!-- grid lines -->
              ${[0, 1, 2, 3, 4]
                .map((i) => {
                  const yy = marginTop + (i / 4) * h;
                  return `<line x1="${marginLeft}" x2="${
                    marginLeft + w
                  }" y1="${yy}" y2="${yy}" stroke="#e5e7eb" stroke-width="1" stroke-dasharray="4,4" opacity="0.6"/>`;
                })
                .join("")}

              <!-- area -->
              <polyline points="${areaPathPoints}" fill="url(#garea)" stroke="none" />
              <!-- line -->
              <polyline points="${points}" fill="none" stroke="url(#gline)" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round" stroke-opacity="0.98" />
              <!-- points -->
              ${months
                .map(
                  (d, i) =>
                    `<circle cx="${x(i)}" cy="${y(
                      Number(d.count) || 0
                    )}" r="3.5" fill="#fff" stroke="#10b981" stroke-width="2" />`
                )
                .join("")}
              ${labels}
            </svg>
          `;
        };

        const buildYearsSVG = (yearsData) => {
          if (!Array.isArray(yearsData) || yearsData.length === 0) return "";
          const viewW = 640;
          const viewH = 180;
          const marginLeft = 40;
          const marginRight = 20;
          const marginTop = 20;
          const marginBottom = 30;
          const w = viewW - marginLeft - marginRight;
          const h = viewH - marginTop - marginBottom;
          const counts = yearsData.map((y) => Number(y.total) || 0);
          let max = Math.max(...counts);
          let min = Math.min(...counts);
          if (!Number.isFinite(max)) max = 1;
          if (!Number.isFinite(min)) min = 0;
          if (max === min) {
            max = max + 1;
            min = Math.max(0, min - 1);
          }
          const x = (i) => (i / (yearsData.length - 1)) * w + marginLeft;
          const y = (v) => marginTop + (1 - (v - min) / (max - min || 1)) * h;

          const points = yearsData
            .map((d, i) => `${x(i)},${y(Number(d.total) || 0)}`)
            .join(" ");
          const areaPathPoints = `${points} ${x(yearsData.length - 1)},${
            marginTop + h
          } ${marginLeft},${marginTop + h}`;

          const labels = yearsData
            .map(
              (d, i) =>
                `<text x="${x(i)}" y="${
                  viewH - 8
                }" font-size="11" fill="#6b7280" text-anchor="middle">${
                  d.year
                }</text>`
            )
            .join("");

          return `
            <svg viewBox="0 0 ${viewW} ${viewH}" width="100%" xmlns="http://www.w3.org/2000/svg">
              <defs>
                <linearGradient id="glineY" x1="0" x2="1" y1="0" y2="0">
                  <stop offset="0%" stop-color="#10b981" stop-opacity="1" />
                  <stop offset="100%" stop-color="#047857" stop-opacity="1" />
                </linearGradient>
                <linearGradient id="gareaY" x1="0" x2="0" y1="0" y2="1">
                  <stop offset="0%" stop-color="#10b981" stop-opacity="0.25" />
                  <stop offset="100%" stop-color="#10b981" stop-opacity="0.04" />
                </linearGradient>
              </defs>
              ${[0, 1, 2, 3, 4]
                .map((i) => {
                  const yy = marginTop + (i / 4) * h;
                  return `<line x1="${marginLeft}" x2="${
                    marginLeft + w
                  }" y1="${yy}" y2="${yy}" stroke="#e5e7eb" stroke-width="1" stroke-dasharray="4,4" opacity="0.6"/>`;
                })
                .join("")}
              <polyline points="${areaPathPoints}" fill="url(#gareaY)" stroke="none" />
              <polyline points="${points}" fill="none" stroke="url(#glineY)" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round" stroke-opacity="0.98" />
              ${yearsData
                .map(
                  (d, i) =>
                    `<circle cx="${x(i)}" cy="${y(
                      Number(d.total) || 0
                    )}" r="3.5" fill="#fff" stroke="#10b981" stroke-width="2" />`
                )
                .join("")}
              ${labels}
            </svg>
          `;
        };

        // Build monthly summary table HTML
        const buildMonthsSummaryTable = (months) => {
          if (!Array.isArray(months) || months.length === 0) return "";
          const rows = months
            .map(
              (m) =>
                `<tr><td style="padding:8px 12px;border-bottom:1px solid #eef2f6">${
                  m.m
                }</td><td style="padding:8px 12px;border-bottom:1px solid #eef2f6;text-align:right">${Number(
                  m.count
                ).toLocaleString()}</td></tr>`
            )
            .join("");
          return `
            <div style="margin-top:14px">
              <h4 style="margin:0 0 8px 0;color:#064e3b;font-size:15px">Monthly Totals (${exportYear})</h4>
              <div style="overflow:auto;margin-top:6px">
                <table style="width:100%;border-collapse:collapse">
                  <thead>
                    <tr>
                      <th style="text-align:left;padding:8px 12px;background:#f8feef;color:#047857;border-bottom:1px solid #e6eef0">Month</th>
                      <th style="text-align:right;padding:8px 12px;background:#f8feef;color:#047857;border-bottom:1px solid #e6eef0">Visitors</th>
                    </tr>
                  </thead>
                  <tbody>
                    ${rows}
                  </tbody>
                </table>
              </div>
            </div>
          `;
        };

        // Compose printable HTML including chart + summary + exported rows table
        const monthsSvg = monthsForYear ? buildMonthsSVG(monthsForYear) : "";
        const monthsSummaryHtml = monthsForYear
          ? buildMonthsSummaryTable(monthsForYear)
          : "";
        const yearsSummaryHtml = yearsSummary
          ? (function () {
              const rows = yearsSummary
                .map(
                  (y) =>
                    `<tr><td style="padding:8px 12px;border-bottom:1px solid #eef2f6">${
                      y.year
                    }</td><td style="padding:8px 12px;border-bottom:1px solid #eef2f6;text-align:right">${Number(
                      y.total
                    ).toLocaleString()}</td></tr>`
                )
                .join("");
              return `
            <div style="margin-top:14px">
              <h4 style="margin:0 0 8px 0;color:#064e3b;font-size:15px">Yearly Totals</h4>
              <div style="overflow:auto;margin-top:6px">
                <table style="width:100%;border-collapse:collapse">
                  <thead>
                    <tr>
                      <th style="text-align:left;padding:8px 12px;background:#f8feef;color:#047857;border-bottom:1px solid #e6eef0">Year</th>
                      <th style="text-align:right;padding:8px 12px;background:#f8feef;color:#047857;border-bottom:1px solid #e6eef0">Visitors</th>
                    </tr>
                  </thead>
                  <tbody>
                    ${rows}
                  </tbody>
                </table>
              </div>
            </div>
          `;
            })()
          : "";

        const tableCols =
          exportedRows && exportedRows.length
            ? Object.keys(exportedRows[0])
            : [];
        const headerRow = tableCols
          .map(
            (c) =>
              `<th style="padding:10px 12px;border-bottom:1px solid #e6eef0;background:#ecfdf5;text-align:left;color:#064e3b;font-weight:600">${c}</th>`
          )
          .join("");
        const bodyRows = (exportedRows || [])
          .map(
            (r) =>
              `<tr>${tableCols
                .map(
                  (c) =>
                    `<td style="padding:10px 12px;border-bottom:1px solid #f1f5f9;color:#111">${
                      r[c] === null || r[c] === undefined ? "" : String(r[c])
                    }</td>`
                )
                .join("")}</tr>`
          )
          .join("");

        const html = `<!doctype html>
<html>
  <head>
    <meta charset="utf-8">
    <title>Guidance Evening Office - CTU Main - Log Visitors Export (${scopeLabel})</title>
    <meta name="viewport" content="width=device-width,initial-scale=1">
    <style>
      :root{--accent:#10b981;--accent-dark:#047857;--muted:#6b7280}
      body{font-family:Inter,system-ui,-apple-system,Segoe UI,Roboto,'Helvetica Neue',Arial;margin:20px;color:#111;background:#fff}
      .card{background:#fff;border-radius:8px;box-shadow:0 6px 18px rgba(15,23,42,0.06);padding:18px;border:1px solid #eef2f6}
      h2{margin:0 0 10px 0;font-size:20px;color:var(--accent-dark)}
      .export-meta{margin-bottom:12px;color:var(--muted);font-size:14px}
      .count-badge{display:inline-block;background:var(--accent);color:#fff;padding:6px 10px;border-radius:999px;font-weight:700;margin-left:8px}
      table{border-collapse:collapse;width:100%;border-radius:6px;overflow:hidden}
      thead th{font-size:13px}
      tbody td{font-size:13px}
      tbody tr:nth-child(even){background:#fbfdfb}
      .note{margin-top:14px;color:#6b7280;font-size:12px}
      .chart-wrap{margin-top:14px}
    </style>
  </head>
  <body>
    <div class="card">
      <h2>Guidance Evening Office - CTU Main</h2>
      <div class="export-meta">Export: <strong>${scopeLabel}</strong> · Total rows: <span class="count-badge">${
          (exportedRows || []).length
        }</span></div>

      ${yearsSummaryHtml}
      ${monthsSvg ? `<div class="chart-wrap">${monthsSvg}</div>` : ""}
      ${monthsSummaryHtml}

      <div style="overflow:auto;margin-top:18px">
        <table>
          <thead>
            <tr>${headerRow}</tr>
          </thead>
          <tbody>
            ${bodyRows}
          </tbody>
        </table>
      </div>
      <div class="note">Use your browser's Print → Save as PDF to download as PDF.</div>
    </div>
  </body>
</html>`;

        // Instead of opening a new window with printable HTML, generate
        // a Word-compatible document (HTML-in-DOC) and trigger download.
        // Word will open HTML documents saved with `.doc` and preserve styling.
        try {
          const filenameDoc = `visitors_${scopeLabel}.doc`;
          downloadFile(html, filenameDoc, "application/msword");
        } catch (e) {
          console.error("Failed to generate Word document for export:", e);
          alert(
            "Export failed: unable to generate Word document. Check console for details."
          );
          return;
        }
      }
      // After export completed, invalidate relevant query caches so data refreshes
      try {
        queryClient.invalidateQueries(["visitors"]);
        queryClient.invalidateQueries(["visitorsLeft"]);
        queryClient.invalidateQueries(["visitorsRight"]);
        queryClient.invalidateQueries(["monthlyCounts"]);
        queryClient.invalidateQueries(["totalVisitors"]);
        queryClient.invalidateQueries(["totalVisitorsSec"]);
        queryClient.invalidateQueries(["availableYears"]);
      } catch (e) {
        console.debug("Failed to invalidate queries after export", e);
      }

      // If user opted to delete after export, open the confirmation modal.
      if (deleteAfterExport) {
        setExportModalVisible(false);
        setTruncateConfirmVisible(true);
      } else {
        setExportModalVisible(false);
      }
    } catch (err) {
      console.error("Export failed", err);
      alert("Export failed. Check console for details.");
    }
  };

  // Handler to truncate the visitor logbook (with confirmation)
  const handleTruncate = async () => {
    try {
      setTruncating(true);
      const res = await axios.delete(
        `${API_BASE}/visitor_logbook/truncate_visitor_logbook/`,
        {
          withCredentials: true,
        }
      );

      console.debug("truncate response:", res);

      // If backend returned a successful HTTP response (2xx), treat as success
      if (res && res.status >= 200 && res.status < 300) {
        // Refresh lists/counts from backend to keep UI consistent
        try {
          await Promise.all([
            fetchVisitorsLeft(),
            fetchVisitorsRight(),
            fetchMonthlyCounts(year),
            fetchTotalVisitors(),
            fetchTotalVisitorsSec(),
            fetchLiveTotalVisitors(),
          ]);
        } catch (e) {
          // non-fatal refresh error
          console.warn("Error refreshing data after truncate:", e);
        }

        // Invalidate caches so UI updates
        try {
          queryClient.invalidateQueries(["visitors"]);
          queryClient.invalidateQueries(["visitorsLeft"]);
          queryClient.invalidateQueries(["visitorsRight"]);
          queryClient.invalidateQueries(["monthlyCounts"]);
          queryClient.invalidateQueries(["totalVisitors"]);
          queryClient.invalidateQueries(["totalVisitorsSec"]);
          queryClient.invalidateQueries(["availableYears"]);
        } catch (e) {
          console.debug("Failed to invalidate queries after truncate", e);
        }

        setTruncateConfirmVisible(false);
        // Show an informational banner instead of a blocking alert
        setTruncateBanner({
          visible: true,
          timestamp:
            (res && res.data && res.data.timestamp) || new Date().toISOString(),
          actor:
            (res &&
              res.data &&
              (res.data.performed_by || res.data.user || res.data.actor)) ||
            null,
          message:
            (res && res.data && (res.data.message || res.data.detail)) ||
            "Data was truncated - next export available next week.",
        });

        // Persist banner until manually dismissed (no auto-hide)

        return;
      }

      // If we reach here, backend did not indicate success
      const msg =
        (res && res.data && (res.data.message || res.data.error)) ||
        "Failed to delete data.";
      alert(msg);
    } catch (err) {
      console.error("Failed to truncate visitor logbook:", err);
      const resp = err?.response;
      if (resp && resp.data) {
        const msg =
          resp.data.message || resp.data.error || JSON.stringify(resp.data);
        alert(`Failed to delete data: ${msg}`);
      } else if (err?.message) {
        alert(`Failed to delete data: ${err.message}`);
      } else {
        alert("Failed to delete data. Check console for details.");
      }
    } finally {
      setTruncating(false);
    }
  };

  function LineChart({ data, selectedMonth }) {
    const [hoveredPoint, setHoveredPoint] = useState(null);

    const viewW = 640;
    const viewH = 180;
    const margin = { top: 20, right: 20, bottom: 30, left: 40 };
    const w = viewW - margin.left - margin.right;
    const h = viewH - margin.top - margin.bottom;

    const counts = data.map((d) => d.count);
    const max = Math.max(...counts);
    const min = Math.min(...counts);

    const x = (i) => (i / (data.length - 1)) * w + margin.left;
    const y = (v) => margin.top + (1 - (v - min) / (max - min || 1)) * h;

    const pathD = data
      .map((d, i) => `${i === 0 ? "M" : "L"} ${x(i)} ${y(d.count)}`)
      .join(" ");

    // Create area path for gradient fill
    const areaD = `${pathD} L ${x(data.length - 1)} ${margin.top + h} L ${
      margin.left
    } ${margin.top + h} Z`;

    return (
      <svg
        viewBox={`0 0 ${viewW} ${viewH}`}
        className="w-full"
        style={{ filter: "drop-shadow(0 2px 8px rgba(0,0,0,0.05))" }}
      >
        <defs>
          <linearGradient id="lineGrad" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#10b981" stopOpacity="1" />
            <stop offset="50%" stopColor="#059669" stopOpacity="1" />
            <stop offset="100%" stopColor="#047857" stopOpacity="1" />
          </linearGradient>
          <linearGradient id="areaGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#10b981" stopOpacity="0.3" />
            <stop offset="100%" stopColor="#10b981" stopOpacity="0.05" />
          </linearGradient>
          <filter id="glow">
            <feGaussianBlur stdDeviation="2" result="coloredBlur" />
            <feMerge>
              <feMergeNode in="coloredBlur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        {/* grid lines */}
        {Array.from({ length: 5 }).map((_, i) => {
          const yy = margin.top + (i / 4) * h;
          return (
            <line
              key={i}
              x1={margin.left}
              x2={margin.left + w}
              y1={yy}
              y2={yy}
              stroke="#e5e7eb"
              strokeWidth="1"
              strokeDasharray="4,4"
              opacity="0.5"
            />
          );
        })}

        {/* area fill */}
        <path d={areaD} fill="url(#areaGrad)" />

        {/* line */}
        <path
          d={pathD}
          fill="none"
          stroke="url(#lineGrad)"
          strokeWidth={3}
          strokeLinejoin="round"
          strokeLinecap="round"
          filter="url(#glow)"
        />

        {/* points */}
        {data.map((d, i) => {
          const isSelected = selectedMonth === d.m;
          const isHovered = hoveredPoint && hoveredPoint.month === d.m;
          return (
            <g key={d.m}>
              {/* Outer glow circle */}
              {(isSelected || isHovered) && (
                <circle
                  cx={x(i)}
                  cy={y(d.count)}
                  r={isHovered ? 10 : 8}
                  fill="#10b981"
                  opacity="0.2"
                  style={{ transition: "all 0.2s ease" }}
                />
              )}
              {/* Main point */}
              <circle
                cx={x(i)}
                cy={y(d.count)}
                r={isHovered ? 5 : isSelected ? 4.5 : 3.5}
                fill="#ffffff"
                stroke={isSelected ? "#047857" : "#10b981"}
                strokeWidth={isHovered ? 3 : 2.5}
                onMouseEnter={() =>
                  setHoveredPoint({
                    month: d.m,
                    count: d.count,
                    x: x(i),
                    y: y(d.count),
                  })
                }
                onMouseLeave={() => setHoveredPoint(null)}
                style={{ cursor: "pointer", transition: "all 0.2s ease" }}
              />
            </g>
          );
        })}

        {/* tooltip */}
        {hoveredPoint && (
          <g>
            {(() => {
              const tooltipBelow = hoveredPoint.y < 40;
              const rectY = tooltipBelow
                ? hoveredPoint.y + 10
                : hoveredPoint.y - 35;
              const text1Y = tooltipBelow
                ? hoveredPoint.y + 23
                : hoveredPoint.y - 22;
              const text2Y = tooltipBelow
                ? hoveredPoint.y + 33
                : hoveredPoint.y - 12;

              return (
                <>
                  {/* Tooltip shadow */}
                  <rect
                    x={hoveredPoint.x - 35}
                    y={rectY + 2}
                    width="70"
                    height="34"
                    rx="6"
                    fill="#000000"
                    opacity="0.1"
                  />
                  {/* Tooltip background */}
                  <rect
                    x={hoveredPoint.x - 35}
                    y={rectY}
                    width="70"
                    height="34"
                    rx="6"
                    fill="#047857"
                    opacity="0.98"
                  />
                  {/* Month label */}
                  <text
                    x={hoveredPoint.x}
                    y={text1Y}
                    fontSize={11}
                    fill="#d1fae5"
                    textAnchor="middle"
                    fontWeight="500"
                    letterSpacing="0.5"
                  >
                    {hoveredPoint.month}
                  </text>
                  {/* Count value */}
                  <text
                    x={hoveredPoint.x}
                    y={text2Y}
                    fontSize={13}
                    fill="#ffffff"
                    textAnchor="middle"
                    fontWeight="700"
                  >
                    {hoveredPoint.count.toLocaleString()}
                  </text>
                </>
              );
            })()}
          </g>
        )}

        {/* x labels */}
        {data.map((d, i) => (
          <text
            key={d.m}
            x={x(i)}
            y={viewH - 8}
            fontSize={11}
            fill={selectedMonth === d.m ? "#047857" : "#6b7280"}
            textAnchor="middle"
            fontWeight={selectedMonth === d.m ? "600" : "400"}
          >
            {d.m}
          </text>
        ))}
      </svg>
    );
  }

  return (
    <div className="min-h-screen py-10 px-4 sm:px-6 lg:px-8 font-['Poppins'] text-gray-900">
      <div className="max-w-7xl mx-auto">
        <div className="mb-8 flex flex-col md:flex-row items-center md:justify-between gap-3">
          <div className="w-full md:w-auto text-center md:text-left">
            <h1 className="text-2xl sm:text-3xl font-bold mb-1 bg-gradient-to-r from-green-600 to-emerald-600 bg-clip-text text-transparent">
              Logbook Session History
            </h1>
            <p className="text-sm text-gray-600 max-w-2xl">
              Track, view, and manage visitor session records and analytics.
            </p>
          </div>
          <div className="w-full md:w-auto flex flex-col md:flex-row items-center gap-3">
            {/* Delete action moved into Export modal as an opt-in checkbox */}

            <button
              type="button"
              onClick={() => {
                setExportModalVisible(true);
                setExportMonth(month);
                setExportYear(year);
                setDeleteAfterExport(false);
              }}
              title="Export visitor data"
              className="w-full md:w-auto inline-flex items-center justify-center gap-2 bg-gradient-to-r from-green-500 to-emerald-500 hover:from-green-600 hover:to-emerald-600 text-white font-semibold py-2 px-4 rounded-xl shadow-lg transition-all duration-200"
            >
              <svg
                className="w-5 h-5"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
                aria-hidden
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4"
                />
              </svg>
              <span className="text-sm">Export Data</span>
            </button>
          </div>
        </div>
        {/* Truncate banner — styled like ExportNotificationBanner */}
        <div
          className={`mb-6 rounded-lg shadow-sm border p-4 ${
            truncateBanner && truncateBanner.timestamp
              ? "bg-yellow-50 border-yellow-300"
              : "bg-gray-50 border-gray-200"
          }`}
        >
          <div className="flex items-start gap-3">
            <div className="flex-shrink-0">
              <svg
                className={`${
                  truncateBanner && truncateBanner.timestamp
                    ? "w-6 h-6 text-yellow-600"
                    : "w-6 h-6 text-gray-600"
                }`}
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                {truncateBanner && truncateBanner.timestamp ? (
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
                  />
                ) : (
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"
                  />
                )}
              </svg>
            </div>

            <div className="flex-1">
              <h3 className="text-sm font-semibold text-gray-900 mb-1">
                {truncateBanner && truncateBanner.timestamp
                  ? "Data Exported and Truncated"
                  : "Export / Truncate Status"}
              </h3>
              <p className="text-xs text-gray-700">
                {truncateBanner && truncateBanner.message
                  ? truncateBanner.message
                  : "No exports or truncations have been performed yet."}
              </p>
              {truncateBanner && truncateBanner.timestamp && (
                <div className="mt-2 text-xs text-slate-600">
                  Last export:{" "}
                  {new Date(truncateBanner.timestamp).toLocaleString()}
                  {truncateBanner.actor ? ` by ${truncateBanner.actor}` : ""}
                </div>
              )}
            </div>

            {/* intentionally no dismiss control — banner is persistent */}
          </div>
        </div>
      </div>

      {/* page container to align cards and visitor table */}
      <div className="max-w-7xl mx-auto">
        {/* top controls removed — month/year selects live beside the search inside Visitor Details card */}

        {/* Top stats */}
        <div className="grid grid-cols-1 md:grid-cols-1 gap-4 mb-6">
          <div className="bg-white border border-gray-100 shadow-md p-5 rounded-lg">
            <div className="flex items-center justify-between">
              <div className="text-sm font-semibold">Monthly Breakdown</div>
            </div>

            <div className="mt-4">
              <div className="text-xs text-slate-400">SELECT MONTH</div>
              <div className="flex items-center gap-3 mt-2">
                <select
                  className="select select-bordered w-full sm:w-40 text-sm bg-white text-gray-900 border-2 border-green-200 rounded-xl focus:ring-2 focus:ring-green-400"
                  value={month}
                  onChange={(e) => setMonth(e.target.value)}
                >
                  <option>All Months</option>
                  <option>January</option>
                  <option>February</option>
                  <option>March</option>
                  <option>April</option>
                  <option>May</option>
                  <option>June</option>
                  <option>July</option>
                  <option>August</option>
                  <option>September</option>
                  <option>October</option>
                  <option>November</option>
                  <option>December</option>
                </select>

                <select
                  className="select select-bordered w-full sm:w-28 text-sm bg-white text-gray-900 border-2 border-green-200 rounded-xl focus:ring-2 focus:ring-green-400"
                  value={year}
                  onChange={(e) => setYear(Number(e.target.value))}
                  aria-label="Select year"
                >
                  {availableYears.map((y) => (
                    <option key={y} value={y}>
                      {y}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="mt-4 bg-gradient-to-r from-slate-50 to-white p-4 rounded-lg">
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-xs text-slate-400">
                    Month: {month} {year}
                  </div>
                  {/* show total (from API) for All Months, otherwise show selected-month sample count */}
                  {(() => {
                    const short =
                      month && month !== "All Months"
                        ? month.slice(0, 3)
                        : null;
                    const sel = short ? 0 : null;
                    const value = sel ? sel.count : totalVisitors;
                    const formatted = Number(value).toLocaleString();
                    return (
                      <div className="text-2xl font-bold mt-1">
                        {formatted} Recorded Visitors
                      </div>
                    );
                  })()}
                </div>
                <div
                  role="button"
                  tabIndex={0}
                  aria-pressed={chartVisible}
                  // no hover handlers — toggle only on click/keyboard
                  onClick={() => setChartVisible((v) => !v)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      setChartVisible((v) => !v);
                    }
                  }}
                  className={`w-10 h-10 rounded-lg shadow flex items-center justify-center cursor-pointer transition-colors duration-150 ease-in-out transform ${
                    chartVisible
                      ? "bg-emerald-50 text-emerald-600 scale-95 ring-1 ring-emerald-100"
                      : "bg-white text-slate-400"
                  }`}
                  aria-label="Toggle monthly chart"
                >
                  <svg
                    width="16"
                    height="16"
                    viewBox="0 0 24 24"
                    fill="none"
                    xmlns="http://www.w3.org/2000/svg"
                    aria-hidden
                  >
                    <path
                      d="M3 17L9 11L13 15L21 7"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                    <path
                      d="M21 7V11H17"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </div>
              </div>

              {/* show chart when hovered or toggled visible by click */}
              {chartVisible && (
                <div className="mt-4">
                  <LineChart
                    data={monthsChartData}
                    selectedMonth={
                      month && month !== "All Months" ? month.slice(0, 3) : null
                    }
                  />
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Visitor table */}
          <div className="bg-white border border-gray-100 shadow-md p-4 rounded-lg">
            <div className="px-4 py-4">
              <div className="flex items-start justify-between mb-3">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-lg bg-emerald-100 flex items-center justify-center text-emerald-600">
                    <svg
                      width="18"
                      height="18"
                      viewBox="0 0 24 24"
                      fill="none"
                      xmlns="http://www.w3.org/2000/svg"
                    >
                      <path
                        d="M12 2C6.477 2 2 6.477 2 12s4.477 10 10 10 10-4.477 10-10S17.523 2 12 2z"
                        stroke="#059669"
                        strokeWidth="0"
                        fill="#bbf7d0"
                      />
                      <path
                        d="M8 12l2 2 4-4"
                        stroke="#047857"
                        strokeWidth="1.6"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        fill="none"
                      />
                    </svg>
                  </div>
                  <div>
                    <h3 className="font-semibold">Visitor Details</h3>
                    <div className="text-sm text-slate-400">
                      {(() => {
                        // build a friendly date label for the secondary filters
                        if (monthCol2 && monthCol2 !== "All Months") {
                          if (dayCol2 && dayCol2 !== "All Days") {
                            return `${monthCol2} ${dayCol2}, ${year} · ${totalVisitorsSec} visitors`;
                          }
                          return `${monthCol2} ${year} · ${totalVisitorsSec} visitors`;
                        }
                        return `${year} · ${totalVisitorsSec} visitors`;
                      })()}
                    </div>
                  </div>
                </div>
              </div>

              {/* Search with month/year selects beside it on wider screens */}
              <div className="mb-4">
                <div className="bg-slate-50 p-3 rounded-md">
                  <div className="flex flex-col md:flex-row items-center gap-4">
                    <input
                      type="text"
                      placeholder="Search by name, program, or purpose..."
                      className="input input-bordered w-full md:flex-1 bg-white text-gray-900 border-2 border-green-200 rounded-xl focus:ring-2 focus:ring-green-400"
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                    />
                  </div>
                  <div className="flex items-center justify-center gap-3 w-full">
                    <div className="bg-slate-50 p-3 rounded-md">
                      <select
                        className="select select-bordered w-full sm:w-36 bg-white text-gray-900 border-2 border-green-200 rounded-xl focus:ring-2 focus:ring-green-400"
                        value={monthCol2}
                        onChange={(e) => setMonthCol2(e.target.value)}
                      >
                        <option>All Months</option>
                        <option>January</option>
                        <option>February</option>
                        <option>March</option>
                        <option>April</option>
                        <option>May</option>
                        <option>June</option>
                        <option>July</option>
                        <option>August</option>
                        <option>September</option>
                        <option>October</option>
                        <option>November</option>
                        <option>December</option>
                      </select>
                    </div>
                    <div className="bg-slate-50 p-3 rounded-md">
                      <select
                        className="select select-bordered w-full sm:w-24 bg-white text-gray-900 border-2 border-green-200 rounded-xl focus:ring-2 focus:ring-green-400"
                        value={dayCol2}
                        onChange={(e) => setDayCol2(e.target.value)}
                      >
                        <option>All Days</option>
                        {Array.from({ length: 31 }).map((_, i) => (
                          <option key={i + 1} value={String(i + 1)}>
                            {i + 1}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="bg-slate-50 p-3 rounded-md">
                      <select
                        className="select select-bordered w-full sm:w-24 bg-white text-gray-900 border-2 border-green-200 rounded-xl focus:ring-2 focus:ring-green-400"
                        value={year}
                        onChange={(e) => setYear(Number(e.target.value))}
                      >
                        {availableYears.map((y) => (
                          <option key={y} value={y}>
                            {y}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>
              </div>

              <div className="overflow-x-auto">
                {filtered.length === 0 ? (
                  <div className="bg-slate-50 rounded-lg p-8 text-center">
                    <svg
                      className="w-16 h-16 mx-auto text-slate-300 mb-3"
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={1.5}
                        d="M20 13V6a2 2 0 00-2-2H6a2 2 0 00-2 2v7m16 0v5a2 2 0 01-2 2H6a2 2 0 01-2-2v-5m16 0h-2.586a1 1 0 00-.707.293l-2.414 2.414a1 1 0 01-.707.293h-3.172a1 1 0 01-.707-.293l-2.414-2.414A1 1 0 006.586 13H4"
                      />
                    </svg>
                    <h3 className="font-semibold text-slate-600 mb-1">
                      No Data Available
                    </h3>
                    <p className="text-sm text-slate-500">
                      No visitor records found for the selected filters.
                    </p>
                  </div>
                ) : (
                  <table className="min-w-full divide-y divide-gray-200">
                    <thead className="bg-gray-50">
                      <tr>
                        <th className="px-4 sm:px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Name
                        </th>
                        <th className="px-4 sm:px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider hidden sm:table-cell">
                          Program
                        </th>
                        <th className="px-4 sm:px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Purpose
                        </th>
                        <th className="px-4 sm:px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider hidden md:table-cell">
                          Date / Time
                        </th>
                        <th className="px-4 sm:px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider hidden sm:table-cell">
                          Description
                        </th>
                      </tr>
                    </thead>
                    <tbody className="bg-white divide-y divide-gray-100">
                      {filtered.slice(0, 30).map((v) => (
                        <tr key={v.id}>
                          <td className="px-4 sm:px-6 py-4 whitespace-normal md:whitespace-nowrap text-sm font-medium text-gray-900 max-w-xs md:max-w-none break-words">
                            <div className="flex items-center gap-3">
                              <div className="w-10 h-10 rounded-full bg-emerald-600 text-white flex items-center justify-center">
                                {(v.fullname || "").charAt(0)}
                              </div>
                              <div className="truncate">{v.fullname}</div>
                            </div>
                          </td>
                          <td className="px-4 sm:px-6 py-4 whitespace-normal md:whitespace-nowrap text-sm text-gray-700 max-w-xs md:max-w-none break-words hidden sm:table-cell">
                            {v.program.toUpperCase()}
                          </td>
                          <td className="px-4 sm:px-6 py-4 whitespace-normal md:whitespace-nowrap text-sm text-gray-700 max-w-xs md:max-w-none break-words">
                            {v.purpose}
                          </td>
                          <td className="px-4 sm:px-6 py-4 whitespace-normal md:whitespace-nowrap text-sm text-gray-700 hidden md:table-cell">
                            {v.created_at
                              ? new Date(v.created_at).toLocaleString()
                              : ""}
                          </td>
                          <td
                            className="px-4 sm:px-6 py-4 whitespace-normal md:whitespace-nowrap text-sm text-gray-700 max-w-[24rem] truncate hidden sm:table-cell"
                            title={v.description}
                          >
                            {v.description}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            </div>
          </div>

          {/* Visitor Frequency */}
          <div className="bg-white border border-gray-100 shadow-md p-4 rounded-lg">
            <div className="px-4 py-4">
              <div className="flex items-start justify-between mb-3">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-lg bg-emerald-100 flex items-center justify-center text-emerald-600">
                    <svg
                      width="18"
                      height="18"
                      viewBox="0 0 24 24"
                      fill="none"
                      xmlns="http://www.w3.org/2000/svg"
                    >
                      <path
                        d="M12 2C6.477 2 2 6.477 2 12s4.477 10 10 10 10-4.477 10-10S17.523 2 12 2z"
                        stroke="#059669"
                        strokeWidth="0"
                        fill="#bbf7d0"
                      />
                      <path
                        d="M8 12l2 2 4-4"
                        stroke="#047857"
                        strokeWidth="1.6"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        fill="none"
                      />
                    </svg>
                  </div>
                  <div>
                    <h3 className="font-semibold">Visitor Frequency</h3>
                    <div className="text-sm text-slate-400">
                      {(() => {
                        // build a friendly date label for the right card filters
                        if (monthRight && monthRight !== "All Months") {
                          return `${monthRight} ${yearRight} · ${totalVisitorsSec} visitors`;
                        }
                        return `${yearRight} · ${totalVisitorsSec} visitors`;
                      })()}
                    </div>
                  </div>
                </div>
              </div>

              {/* Search with month/year selects beside it on wider screens */}
              <div className="mb-4">
                <div className="bg-slate-50 p-3 rounded-md">
                  <div className="flex flex-col md:flex-row items-center gap-4">
                    <input
                      type="text"
                      placeholder="Search by name, program, or purpose..."
                      className="input input-bordered w-full md:flex-1 bg-white text-gray-900 border-2 border-green-200 rounded-xl focus:ring-2 focus:ring-green-400"
                      value={col2Query}
                      onChange={(e) => setCol2Query(e.target.value)}
                    />
                  </div>
                  <div className="flex items-center justify-center gap-3 w-full">
                    <div className="bg-slate-50 p-3 rounded-md">
                      <select
                        className="select select-bordered w-full sm:w-36 bg-white text-gray-900 border-2 border-green-200 rounded-xl focus:ring-2 focus:ring-green-400"
                        value={monthRight}
                        onChange={(e) => setMonthRight(e.target.value)}
                      >
                        <option>All Months</option>
                        <option>January</option>
                        <option>February</option>
                        <option>March</option>
                        <option>April</option>
                        <option>May</option>
                        <option>June</option>
                        <option>July</option>
                        <option>August</option>
                        <option>September</option>
                        <option>October</option>
                        <option>November</option>
                        <option>December</option>
                      </select>
                    </div>
                    <div className="bg-slate-50 p-3 rounded-md">
                      <select
                        className="select select-bordered w-full sm:w-24 bg-white text-gray-900 border-2 border-green-200 rounded-xl focus:ring-2 focus:ring-green-400"
                        value={yearRight}
                        onChange={(e) => setYearRight(Number(e.target.value))}
                      >
                        {availableYears.map((y) => (
                          <option key={y} value={y}>
                            {y}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>
              </div>

              <div className="overflow-x-auto">
                {filteredCol2.length === 0 ? (
                  <div className="bg-slate-50 rounded-lg p-8 text-center">
                    <svg
                      className="w-16 h-16 mx-auto text-slate-300 mb-3"
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={1.5}
                        d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z"
                      />
                    </svg>
                    <h3 className="font-semibold text-slate-600 mb-1">
                      No Data Available
                    </h3>
                    <p className="text-sm text-slate-500">
                      No visitor frequency data found for the selected filters.
                    </p>
                  </div>
                ) : (
                  <table className="min-w-full divide-y divide-gray-200">
                    <thead className="bg-gray-50">
                      <tr>
                        <th className="px-4 sm:px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Name
                        </th>
                        <th className="px-4 sm:px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Visit Frequency
                        </th>
                        <th className="px-4 sm:px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider hidden md:table-cell">
                          Frequent Reason
                        </th>
                      </tr>
                    </thead>
                    <tbody className="bg-white divide-y divide-gray-100">
                      {filteredCol2.slice(0, 30).map((v, idx) => (
                        <tr key={`${v.fullname || "visitor"}-${idx}`}>
                          <td className="px-4 sm:px-6 py-4 whitespace-normal md:whitespace-nowrap text-sm font-medium text-gray-900 max-w-xs md:max-w-none break-words">
                            <div className="flex items-center gap-3">
                              <div className="w-10 h-10 rounded-full bg-emerald-600 text-white flex items-center justify-center text-sm font-bold">
                                {(v.fullname || "").charAt(0).toUpperCase()}
                              </div>
                              <div className="flex flex-col min-w-0">
                                <div className="truncate font-medium">
                                  {v.fullname
                                    .toLowerCase()
                                    .charAt(0)
                                    .toUpperCase() +
                                    v.fullname.toLowerCase().slice(1)}
                                </div>
                                <div className="text-xs text-slate-500 truncate">
                                  {v.program.toUpperCase()}
                                </div>
                              </div>
                            </div>
                          </td>
                          <td className="px-4 sm:px-6 py-4 whitespace-normal md:whitespace-nowrap text-sm text-gray-700 text-center">
                            <div className="text-sm text-slate-600 font-semibold">
                              {v.visit_count}{" "}
                              {v.visit_count === 1 ? "visit" : "visits"}
                            </div>
                          </td>
                          <td className="px-4 sm:px-6 py-4 whitespace-normal md:whitespace-nowrap text-sm text-gray-700 text-center hidden md:table-cell">
                            <div className="text-sm text-slate-600 font-semibold">
                              {v.most_frequent_purpose}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Export Modal */}
      {exportModalVisible && (
        <div className="fixed inset-0 bg-black/30 backdrop-blur-sm flex items-center justify-center z-50">
          <div className="bg-white rounded-2xl shadow-2xl p-8 max-w-md w-full mx-4">
            <h3 className="text-2xl font-bold text-gray-900 mb-2">
              Export Visitors
            </h3>
            <p className="text-sm text-gray-600 mb-6">
              Choose scope and file format for the export.
            </p>

            <div className="mb-6">
              <div className="text-sm font-medium mb-3">Scope</div>
              <div className="flex items-center gap-6">
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="radio"
                    name="scope"
                    checked={exportScope === "month"}
                    onChange={() => setExportScope("month")}
                    className="w-4 h-4"
                  />
                  <span className="text-sm text-gray-700">By Month</span>
                </label>
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="radio"
                    name="scope"
                    checked={exportScope === "year"}
                    onChange={() => setExportScope("year")}
                    className="w-4 h-4"
                  />
                  <span className="text-sm text-gray-700">By Year</span>
                </label>
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="radio"
                    name="scope"
                    checked={exportScope === "all"}
                    onChange={() => setExportScope("all")}
                    className="w-4 h-4"
                  />
                  <span className="text-sm text-gray-700">Entire Data</span>
                </label>
              </div>
            </div>

            {(exportScope === "month" || exportScope === "year") && (
              <div className="mb-6 flex items-center gap-4">
                {exportScope === "month" && (
                  <select
                    className="w-full sm:w-36 px-4 py-2 border border-gray-300 rounded-lg"
                    value={exportMonth}
                    onChange={(e) => setExportMonth(e.target.value)}
                  >
                    <option>January</option>
                    <option>February</option>
                    <option>March</option>
                    <option>April</option>
                    <option>May</option>
                    <option>June</option>
                    <option>July</option>
                    <option>August</option>
                    <option>September</option>
                    <option>October</option>
                    <option>November</option>
                    <option>December</option>
                  </select>
                )}
                <select
                  className="w-36 px-4 py-2 border border-gray-300 rounded-lg"
                  value={exportYear}
                  onChange={(e) => setExportYear(Number(e.target.value))}
                >
                  {availableYears.map((y) => (
                    <option key={y} value={y}>
                      {y}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="mb-6">
              <div className="text-sm font-medium mb-3">Format</div>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setExportFormat("pdf")}
                  className={`px-4 py-2 rounded-md text-sm font-medium ${
                    exportFormat === "pdf"
                      ? "bg-green-600 text-white"
                      : "bg-gray-50 text-gray-700"
                  }`}
                >
                  PDF
                </button>
                <button
                  type="button"
                  onClick={() => setExportFormat("csv")}
                  className={`px-4 py-2 rounded-md text-sm font-medium ${
                    exportFormat === "csv"
                      ? "bg-green-600 text-white"
                      : "bg-gray-50 text-gray-700"
                  }`}
                >
                  CSV
                </button>
                <button
                  type="button"
                  onClick={() => setExportFormat("excel")}
                  className={`px-4 py-2 rounded-md text-sm font-medium ${
                    exportFormat === "excel"
                      ? "bg-green-600 text-white"
                      : "bg-gray-50 text-gray-700"
                  }`}
                >
                  Excel
                </button>
              </div>
            </div>

            <div className="mb-4 flex items-start gap-3">
              <input
                id="delete-after-export"
                type="checkbox"
                checked={deleteAfterExport}
                onChange={(e) => setDeleteAfterExport(e.target.checked)}
                disabled={liveTotalVisitors === 0}
                className="w-4 h-4 mt-1"
              />
              <label
                htmlFor="delete-after-export"
                className={`text-sm ${
                  liveTotalVisitors === 0 ? "text-slate-400" : "text-gray-700"
                }`}
                title={
                  liveTotalVisitors === 0
                    ? "No visitor records to delete"
                    : undefined
                }
              >
                Also delete all visitor logbook data after exporting
                <div className="text-xs text-slate-400">
                  This will prompt for confirmation after the export completes.
                </div>
              </label>
            </div>
            <div className="flex flex-col md:flex-row items-center justify-end gap-4">
              <button
                type="button"
                onClick={() => setExportModalVisible(false)}
                className="w-full md:w-auto inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-gray-100 text-gray-700 text-sm font-semibold hover:bg-gray-200"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={performExport}
                className="w-full md:w-auto inline-flex items-center justify-center gap-2 bg-gradient-to-r from-green-500 to-emerald-500 hover:from-green-600 hover:to-emerald-600 text-white font-semibold py-2 px-4 rounded-xl shadow-lg transition-all duration-200"
              >
                Export
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Truncate confirmation modal */}
      {truncateConfirmVisible && (
        <div className="fixed inset-0 bg-black/30 backdrop-blur-sm flex items-center justify-center z-50">
          <div className="bg-white rounded-2xl shadow-2xl p-6 max-w-md w-full mx-4">
            <h3 className="text-2xl font-bold text-gray-900 mb-2">
              Confirm Delete All Data
            </h3>
            <p className="text-sm text-gray-600 mb-6">
              This will permanently delete all visitor logbook entries. This
              action cannot be undone. Are you sure you want to continue?
            </p>

            <div className="flex flex-col md:flex-row items-center justify-end gap-4">
              <button
                type="button"
                onClick={() => setTruncateConfirmVisible(false)}
                className="w-full md:w-auto inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-gray-100 text-gray-700 text-sm font-semibold hover:bg-gray-200"
              >
                Cancel
              </button>

              <button
                type="button"
                onClick={handleTruncate}
                disabled={truncating || liveTotalVisitors === 0}
                title={
                  liveTotalVisitors === 0
                    ? "No visitor records to delete"
                    : undefined
                }
                className={`w-full md:w-auto inline-flex items-center justify-center gap-2 text-white font-semibold py-2 px-4 rounded-xl shadow-lg disabled:opacity-60 ${
                  liveTotalVisitors === 0
                    ? "bg-red-300 cursor-not-allowed"
                    : "bg-red-600 hover:bg-red-700"
                }`}
              >
                {truncating ? "Deleting..." : "Delete All Data"}
              </button>
            </div>
            {liveTotalVisitors === 0 && (
              <div className="mt-3 text-xs text-slate-500">
                There are no visitor records to delete.
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default AdminSession;
