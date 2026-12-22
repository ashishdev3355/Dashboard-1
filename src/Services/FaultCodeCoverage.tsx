import React, { useEffect, useState } from "react";
import * as XLSX from "xlsx";
import { getAuthHeader } from "../auth";

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL;

type MissingFilter = "all" | "description" | "generic" | "causes" | "solutions" | "name_mismatch";
type Tab = "coverage" | "top";

interface LibraryCounts {
  described: number;
  causes: number;
  solutions: number;
}

interface SeenCounts {
  codes: number;
  sightings: number;
  generic_only: number;
  no_description: number;
  no_causes: number;
  no_solutions: number;
  name_mismatch: number;
}

interface MakeRow {
  make_key: string;
  make: string;
  library: LibraryCounts;
  seen: SeenCounts;
}

interface Summary {
  updated_at: string;
  generic: LibraryCounts;
  totals: SeenCounts;
  makes: MakeRow[];
}

interface CoverageCode {
  make_key: string;
  make: string;
  dtc: string;
  description: string | null;
  description_source: "own" | "generic" | "none";
  has_causes: boolean;
  has_solutions: boolean;
  scans: number;
  vehicles: number;
  name_mismatch_scans: number;
  first_seen: string | null;
  last_seen: string | null;
}

interface CodeList {
  codes: CoverageCode[];
  total?: number;
}

interface Selection {
  make?: MakeRow;
  missing: MissingFilter;
}

const SEEN_COLUMNS: { key: keyof SeenCounts; label: string; missing: MissingFilter }[] = [
  { key: "codes", label: "Codes seen", missing: "all" },
  { key: "no_description", label: "No description", missing: "description" },
  { key: "generic_only", label: "Generic only", missing: "generic" },
  { key: "no_causes", label: "No causes", missing: "causes" },
  { key: "no_solutions", label: "No solutions", missing: "solutions" },
  { key: "name_mismatch", label: "Name mismatch", missing: "name_mismatch" },
];

const SOURCE_BADGES: Record<CoverageCode["description_source"], { label: string; className: string }> = {
  own: { label: "Make's own", className: "bg-green-100 text-green-800" },
  generic: { label: "Generic", className: "bg-yellow-100 text-yellow-800" },
  none: { label: "Missing", className: "bg-red-100 text-red-800" },
};

const inputClass = "border border-gray-300 rounded px-3 py-2";
const cellClass = "p-2 border-b";

const formatDate = (value: string | null) =>
  value
    ? new Date(`${value}T00:00:00`).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })
    : "-";

const fetchCoverage = async <T,>(path: string, params: Record<string, string>, signal: AbortSignal): Promise<T> => {
  const query = new URLSearchParams(Object.entries(params).filter(([, value]) => value !== ""));
  const response = await fetch(`${API_BASE_URL}api/admin/fault-coverage/${path}?${query}`, {
    headers: getAuthHeader(),
    signal,
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || "Could not load fault code coverage");
  return data;
};

// Loads whenever the path or parameters change; a null path loads nothing
function useCoverage<T>(path: string | null, params: Record<string, string>) {
  const [state, setState] = useState<{ data: T | null; loading: boolean; error: string }>({
    data: null,
    loading: false,
    error: "",
  });
  const paramsKey = JSON.stringify(params);

  useEffect(() => {
    if (!path) {
      setState({ data: null, loading: false, error: "" });
      return;
    }
    const controller = new AbortController();
    setState({ data: null, loading: true, error: "" });
    fetchCoverage<T>(path, JSON.parse(paramsKey), controller.signal)
      .then((data) => setState({ data, loading: false, error: "" }))
      .catch((error) => {
        if (controller.signal.aborted) return;
        setState({ data: null, loading: false, error: error instanceof Error ? error.message : "Could not load" });
      });
    return () => controller.abort();
  }, [path, paramsKey]);

  return state;
}

const exportCodes = (codes: CoverageCode[], name: string) => {
  const sheet = XLSX.utils.json_to_sheet(
    codes.map((code) => ({
      Make: code.make,
      Code: code.dtc,
      Description: code.description ?? "",
      "Description source": SOURCE_BADGES[code.description_source].label,
      Causes: code.has_causes ? "Yes" : "No",
      Solutions: code.has_solutions ? "Yes" : "No",
      Vehicles: code.vehicles,
      Scans: code.scans,
      "First seen": code.first_seen ?? "",
      "Last seen": code.last_seen ?? "",
    }))
  );
  const book = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(book, sheet, "Fault codes");
  const fileName = name.replace(/[^A-Za-z0-9]+/g, "_");
  XLSX.writeFile(book, `Fault_Codes_${fileName}_${new Date().toISOString().split("T")[0]}.xlsx`);
};

const YesNo = ({ value }: { value: boolean }) => (
  <span className={value ? "text-green-700" : "text-red-600"}>{value ? "Yes" : "No"}</span>
);

const CodeTable = ({ codes, showMake, ranked }: { codes: CoverageCode[]; showMake?: boolean; ranked?: boolean }) => (
  <div className="overflow-x-auto">
    <table className="min-w-full border border-gray-200 text-sm">
      <thead className="bg-gray-100 text-left">
        <tr>
          {ranked && <th className={cellClass}>#</th>}
          {showMake && <th className={cellClass}>Make</th>}
          <th className={cellClass}>Code</th>
          <th className={cellClass}>Description</th>
          <th className={cellClass}>Source</th>
          <th className={cellClass}>Causes</th>
          <th className={cellClass}>Solutions</th>
          <th className={cellClass}>Vehicles</th>
          <th className={cellClass}>Scans</th>
          <th className={cellClass}>First seen</th>
          <th className={cellClass}>Last seen</th>
        </tr>
      </thead>
      <tbody>
        {codes.map((code, index) => {
          const badge = SOURCE_BADGES[code.description_source];
          return (
            <tr key={`${code.make_key}|${code.dtc}`} className="hover:bg-gray-50">
              {ranked && <td className={cellClass}>{index + 1}</td>}
              {showMake && <td className={cellClass}>{code.make}</td>}
              <td className={`${cellClass} font-mono font-semibold`}>{code.dtc}</td>
              <td className={`${cellClass} max-w-md`}>
                {code.description ?? "-"}
                {code.name_mismatch_scans > 0 && (
                  <span className="block text-xs text-orange-700">
                    Not found in {code.name_mismatch_scans} {code.name_mismatch_scans === 1 ? "scan" : "scans"}: our
                    library spells the make differently
                  </span>
                )}
              </td>
              <td className={cellClass}>
                <span className={`px-2 py-1 rounded-full text-xs font-medium whitespace-nowrap ${badge.className}`}>
                  {badge.label}
                </span>
              </td>
              <td className={cellClass}><YesNo value={code.has_causes} /></td>
              <td className={cellClass}><YesNo value={code.has_solutions} /></td>
              <td className={cellClass}>{code.vehicles}</td>
              <td className={cellClass}>{code.scans}</td>
              <td className={`${cellClass} whitespace-nowrap`}>{formatDate(code.first_seen)}</td>
              <td className={`${cellClass} whitespace-nowrap`}>{formatDate(code.last_seen)}</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  </div>
);

const ExportButton = ({ codes, name }: { codes: CoverageCode[]; name: string }) => (
  <button
    type="button"
    onClick={() => exportCodes(codes, name)}
    disabled={codes.length === 0}
    className="bg-green-600 text-white rounded px-4 py-2 disabled:opacity-50"
  >
    Export to Excel
  </button>
);

const FaultCodeCoverage: React.FC = () => {
  const [tab, setTab] = useState<Tab>("coverage");
  const [makeKey, setMakeKey] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [selection, setSelection] = useState<Selection | null>(null);

  const dates = { from, to };
  const summary = useCoverage<Summary>("summary", dates);
  const details = useCoverage<CodeList>(tab === "coverage" && selection ? "codes" : null, {
    ...dates,
    make: selection?.make?.make_key ?? "",
    missing: selection?.missing ?? "",
  });
  const top = useCoverage<CodeList>(tab === "top" && makeKey ? "top" : null, { ...dates, make: makeKey });

  // Keep the last list of makes while new dates load, so the picker doesn't empty
  const [makeOptions, setMakeOptions] = useState<MakeRow[]>([]);
  useEffect(() => {
    if (summary.data) setMakeOptions([...summary.data.makes].sort((a, b) => a.make.localeCompare(b.make)));
  }, [summary.data]);

  const makeName = makeOptions.find((row) => row.make_key === makeKey)?.make ?? "";
  const rows = summary.data?.makes.filter((row) => !makeKey || row.make_key === makeKey) ?? [];
  const detailLabel = SEEN_COLUMNS.find((column) => column.missing === selection?.missing)?.label ?? "";
  const detailTitle = `${selection?.make?.make ?? "All makes"}: ${detailLabel}`;

  const changeTab = (next: Tab) => {
    setTab(next);
    setSelection(null);
  };

  const seenCells = (seen: SeenCounts, make?: MakeRow) =>
    SEEN_COLUMNS.map((column) => (
      <td key={column.key} className={cellClass}>
        {seen[column.key] > 0 ? (
          <button
            type="button"
            onClick={() => setSelection({ make, missing: column.missing })}
            className="text-blue-600 hover:underline"
          >
            {seen[column.key]}
          </button>
        ) : (
          <span className="text-gray-400">0</span>
        )}
      </td>
    ));

  const libraryCells = (library: LibraryCounts) => (
    <>
      <td className={cellClass}>{library.described}</td>
      <td className={cellClass}>{library.causes}</td>
      <td className={cellClass}>{library.solutions}</td>
    </>
  );

  return (
    <div className="p-6 lg:pl-14">
      <h1 className="text-2xl font-bold text-gray-800 mb-1">Fault Code Coverage</h1>
      <p className="text-gray-600 mb-6">
        Which fault codes we can explain, and which ones customers' cars show that we can't.
      </p>

      <div className="flex gap-2 mb-4">
        {([["coverage", "Coverage by make"], ["top", "Top 50 codes"]] as [Tab, string][]).map(([value, label]) => (
          <button
            key={value}
            type="button"
            onClick={() => changeTab(value)}
            className={`rounded px-4 py-2 ${tab === value ? "bg-blue-600 text-white" : "bg-gray-200 text-gray-700"}`}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="flex flex-wrap items-end gap-4 mb-6">
        <label className="text-sm text-gray-700">
          Make
          <select
            value={makeKey}
            onChange={(event) => {
              setMakeKey(event.target.value);
              setSelection(null);
            }}
            className={`${inputClass} block mt-1`}
          >
            <option value="">{tab === "top" ? "Choose a make" : "All makes"}</option>
            {makeOptions.map((row) => (
              <option key={row.make_key} value={row.make_key}>{row.make}</option>
            ))}
          </select>
        </label>
        <label className="text-sm text-gray-700">
          Scans from
          <input
            type="date"
            value={from}
            max={to || undefined}
            onChange={(event) => setFrom(event.target.value)}
            className={`${inputClass} block mt-1`}
          />
        </label>
        <label className="text-sm text-gray-700">
          Scans to
          <input
            type="date"
            value={to}
            min={from || undefined}
            onChange={(event) => setTo(event.target.value)}
            className={`${inputClass} block mt-1`}
          />
        </label>
        {summary.data && (
          <p className="text-sm text-gray-500 pb-2">
            Updated {new Date(summary.data.updated_at).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })},
            refreshes every 5 minutes
          </p>
        )}
      </div>

      {summary.error && <p className="text-red-600 mb-4">{summary.error}</p>}
      {summary.loading && <p className="text-gray-600 mb-4">Loading...</p>}

      {tab === "coverage" && selection && (
        <div>
          <div className="flex flex-wrap items-center gap-4 mb-4">
            <button type="button" onClick={() => setSelection(null)} className="text-blue-600 hover:underline">
              &larr; Back
            </button>
            <h2 className="font-semibold text-gray-800">
              {detailTitle}{details.data && ` (${details.data.codes.length})`}
            </h2>
            <ExportButton codes={details.data?.codes ?? []} name={detailTitle} />
          </div>
          {details.loading && <p className="text-gray-600">Loading...</p>}
          {details.error && <p className="text-red-600">{details.error}</p>}
          {details.data && details.data.codes.length === 0 && (
            <p className="text-gray-600">No codes match for these dates.</p>
          )}
          {details.data && details.data.codes.length > 0 && (
            <CodeTable codes={details.data.codes} showMake={!selection.make} />
          )}
        </div>
      )}

      {tab === "coverage" && !selection && summary.data && (
        <>
          <div className="overflow-x-auto">
            <table className="min-w-full border border-gray-200 text-sm">
              <thead className="bg-gray-100 text-left">
                <tr>
                  <th className={cellClass} rowSpan={2}>Make</th>
                  <th className={`${cellClass} border-l`} colSpan={3}>Codes in our library with</th>
                  <th className={`${cellClass} border-l`} colSpan={SEEN_COLUMNS.length}>Codes seen in customer scans</th>
                </tr>
                <tr>
                  <th className={`${cellClass} border-l`}>Description</th>
                  <th className={cellClass}>Causes</th>
                  <th className={cellClass}>Solutions</th>
                  {SEEN_COLUMNS.map((column, index) => (
                    <th key={column.key} className={`${cellClass} ${index === 0 ? "border-l" : ""}`}>{column.label}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {!makeKey && (
                  <>
                    <tr className="bg-blue-50 font-semibold">
                      <td className={cellClass}>All makes</td>
                      <td className={cellClass} colSpan={3} />
                      {seenCells(summary.data.totals)}
                    </tr>
                    <tr>
                      <td className={cellClass}>Generic (all makes)</td>
                      {libraryCells(summary.data.generic)}
                      <td className={cellClass} colSpan={SEEN_COLUMNS.length} />
                    </tr>
                  </>
                )}
                {rows.map((row) => (
                  <tr key={row.make_key} className="hover:bg-gray-50">
                    <td className={cellClass}>{row.make}</td>
                    {libraryCells(row.library)}
                    {seenCells(row.seen, row)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <ul className="text-sm text-gray-500 mt-4 list-disc pl-5">
            <li>Click a number to see the codes and export them.</li>
            <li>Generic only: customers see a general description, not one written for that make.</li>
            <li>Name mismatch: we have a description, but our library and the scan spell the make differently, so customers don't see it.</li>
            <li>The dates only change the scan columns. Your own test account is left out.</li>
          </ul>
        </>
      )}

      {tab === "top" && (
        <div>
          {!makeKey && <p className="text-gray-600">Choose a make to see its most frequent fault codes.</p>}
          {top.loading && <p className="text-gray-600">Loading...</p>}
          {top.error && <p className="text-red-600">{top.error}</p>}
          {top.data && (
            <>
              <div className="flex flex-wrap items-center gap-4 mb-4">
                <h2 className="font-semibold text-gray-800">
                  {makeName}: showing {top.data.codes.length} of {top.data.total} codes seen
                </h2>
                <ExportButton codes={top.data.codes} name={`${makeName} top codes`} />
              </div>
              {top.data.codes.length > 0 && <CodeTable codes={top.data.codes} ranked />}
              <p className="text-sm text-gray-500 mt-4">
                Ranked by vehicles, then scans. Vehicles are estimated, because most scans have no VIN or number plate.
              </p>
            </>
          )}
        </div>
      )}
    </div>
  );
};

export default FaultCodeCoverage;
