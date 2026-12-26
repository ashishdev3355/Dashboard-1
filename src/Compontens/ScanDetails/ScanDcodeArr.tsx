import React from 'react';
import RowAndTitle from '../..//ReusedCompontets/RowAndTitile';
import HeaderAndValue from '../..//ReusedCompontets/HeaderAndValue';
import {
  ModuleStatusItem,
  failureReasonLabel,
  moduleStatusClass,
  moduleStatusLabel,
  scanEndedLabel,
  systemsSummary,
} from './scanOutcome';

interface DecodedArrayItem {
  pid: string;
  data: string;
  decodedFaultArray: Record<string, string>;
  header: string;
  protocol: string;
  system: string;
}

interface ScanResItem {
  data: string;
  header: string;
  make: string;
  pid: string;
  protocol: string;
  system: string;
  // Live data rows: the parameter read with this command and the value the app showed
  parameterName?: string;
  decodedValue?: string;
}

interface VinResItem {
  pid: string;
  data: string;
  make?: string;
  header: string;
  protocol: string;
  system?: string;
}

interface ScanProps {
  ScanArray: ScanResItem[] | null;
  DecodeArray: DecodedArrayItem[] | null;
  VinArray?: VinResItem[] | null;
  vin?: string;
  start_time: string;
  end_time: string;
  license_plate: string;
  email: string;
  app_version: string;
  scan_ended: string;
  functiones: string;
  type: string;
  bluetooth_device?: string;
  module_status?: ModuleStatusItem[] | null;
  failure_reason?: string | null;
}

const ScanDcodeArr: React.FC<ScanProps> = ({
  ScanArray,
  DecodeArray,
  VinArray,
  vin,
  start_time,
  end_time,
  license_plate,
  email,
  app_version,
  functiones,
  type,
  scan_ended,
  bluetooth_device,
  module_status,
  failure_reason
}) => {
  // Live data sessions: show which parameter each reply was for and its value
  const hasLiveValues = !!ScanArray?.some((item) => item.parameterName || item.decodedValue);
  const calculateDuration = () => {
    const start = new Date(start_time);
    const end = new Date(end_time);
    const diffInMs = end.getTime() - start.getTime();
    if (isNaN(diffInMs)) return 'N/A';
    const seconds = Math.floor(diffInMs / 1000);
    return `${seconds}s`;
  };

  return (
    <div className="w-screen h-screen overflow-auto p-8 bg-white text-sm">
      <h1 className="text-2xl font-bold mb-6">Scan Results & Decoded Faults</h1>

      {/* Scan Detail Section */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold mb-3">Scan Details</h2>
        <table className="table-auto border border-collapse w-full text-left">
          <tbody>
            <tr>
              <RowAndTitle title="Start Time" value={start_time} />
              <RowAndTitle title="End Time" value={end_time} />
            </tr>
            <tr>
              <RowAndTitle title="License Plate" value={license_plate} />
              <RowAndTitle title="Email" value={email} />
            </tr>
            <tr>
              <RowAndTitle title="App Version" value={app_version} />
              <RowAndTitle title="Bluetooth Device" value={bluetooth_device} />
            </tr>
            <tr>
              <RowAndTitle title="Function" value={functiones} />
              <RowAndTitle title="Type" value={type} />
            </tr>
            <tr>
              <RowAndTitle title="Scan Duration" value={calculateDuration()} />
              <RowAndTitle title="Scan Ended" value={scanEndedLabel(scan_ended)} />
            </tr>
            <tr>
              <RowAndTitle title="Row Count" value={ScanArray?.length || 0} />
              <RowAndTitle title="VIN" value={vin || 'N/A'} />
            </tr>
            <tr>
              <RowAndTitle title="Failure Reason" value={failureReasonLabel(failure_reason) ?? '-'} />
              <RowAndTitle title="Systems" value={systemsSummary(module_status) ?? 'Not recorded'} />
            </tr>
          </tbody>
        </table>
      </section>

      {/* Per-system status (app 1.2.21+) */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold mb-3">Systems</h2>
        {Array.isArray(module_status) && module_status.length > 0 ? (
          <table className="table-auto w-full border border-collapse text-left">
            <thead className="bg-gray-100">
              <tr>
                <HeaderAndValue header={true} Title="System" />
                <HeaderAndValue header={true} Title="Status" />
                <HeaderAndValue header={true} Title="Faults" />
              </tr>
            </thead>
            <tbody>
              {module_status.map((m, idx) => (
                <tr key={`${m.module}-${idx}`} className="hover:bg-gray-50">
                  <HeaderAndValue Title={m.module} />
                  <td className="border px-4 py-2">
                    <span className={`px-2 py-0.5 rounded text-xs font-medium ${moduleStatusClass(m.status)}`}>
                      {moduleStatusLabel(m.status)}
                    </span>
                  </td>
                  <HeaderAndValue Title={m.status === 'communicated' ? m.faults ?? 0 : '-'} />
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p className="text-gray-500 italic">Not recorded for this scan (app older than 1.2.21, or not a full scan).</p>
        )}
      </section>

      {/* Decoded Fault Codes Section */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold mb-3">Decoded Fault Codes</h2>
        {DecodeArray && DecodeArray.length > 0 ? (
          <table className="table-auto w-full border border-collapse text-left">
            <thead className="bg-gray-100">
              <tr>
                <HeaderAndValue header={true} Title="System" />
                <HeaderAndValue header={true} Title="PID" />
                <HeaderAndValue header={true} Title="Data" />
                <HeaderAndValue header={true} Title="Protocol" />
                <HeaderAndValue header={true} Title="Header" />
                <HeaderAndValue header={true} Title="Decoded Faults" />
              </tr>
            </thead>
            <tbody>
              {DecodeArray.map((decoded, idx) => (
                <tr key={idx} className="hover:bg-gray-50">
                  <HeaderAndValue Title={decoded.system} />
                  <HeaderAndValue Title={decoded.pid} />
                  <HeaderAndValue Title={decoded.data} />
                  <HeaderAndValue Title={decoded.protocol} />
                  <HeaderAndValue Title={decoded.header} />
                  <td className="border px-4 py-2">
                    <ul className="list-disc pl-5">
                      {Object.entries(decoded.decodedFaultArray).map(([code, status]) => (
                        <li key={code}>
                          {code}: {status}
                        </li>
                      ))}
                    </ul>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p className="text-gray-500 italic">No decoded fault data available.</p>
        )}
      </section>

      {/* VIN Response Results Section */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold mb-3">VIN Response Results</h2>
        {VinArray && VinArray.length > 0 ? (
          <table className="table-auto w-full border border-collapse text-left">
            <thead className="bg-gray-100">
              <tr>
                <HeaderAndValue header={true} Title="PID" />
                <HeaderAndValue header={true} Title="Data" />
                <HeaderAndValue header={true} Title="Header" />
                <HeaderAndValue header={true} Title="Protocol" />
                <HeaderAndValue header={true} Title="Make" />
              </tr>
            </thead>
            <tbody>
              {VinArray.map((item, index) => (
                <tr key={index} className="hover:bg-gray-50">
                  <HeaderAndValue Title={item.pid || 'N/A'} />
                  <HeaderAndValue Title={item.data || 'N/A'} />
                  <HeaderAndValue Title={item.header || 'N/A'} />
                  <HeaderAndValue Title={item.protocol || 'N/A'} />
                  <HeaderAndValue Title={item.make || 'N/A'} />
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p className="text-gray-500 italic">No VIN response data available.</p>
        )}
      </section>

      {/* Raw Scan Results Section */}
      <section>
        <h2 className="text-xl font-semibold mb-3">Raw Scan Results</h2>
        {ScanArray && ScanArray.length > 0 ? (
          <table className="table-auto w-full border border-collapse text-left">
            <thead className="bg-gray-100">
              <tr>
                <HeaderAndValue header={true} Title="System" />
                <HeaderAndValue header={true} Title="PID" />
                <HeaderAndValue header={true} Title="Data" />
                {hasLiveValues && <HeaderAndValue header={true} Title="Parameter" />}
                {hasLiveValues && <HeaderAndValue header={true} Title="Value" />}
                <HeaderAndValue header={true} Title="Header" />
                <HeaderAndValue header={true} Title="Protocol" />
                <HeaderAndValue header={true} Title="Make" />
              </tr>
            </thead>
            <tbody>
              {ScanArray.map((item, index) => (
                <tr key={index} className="hover:bg-gray-50">
                  <HeaderAndValue Title={item.system} />
                  <HeaderAndValue Title={item.pid} />
                  <HeaderAndValue Title={item.data} />
                  {hasLiveValues && <HeaderAndValue Title={item.parameterName ?? ''} />}
                  {hasLiveValues && <HeaderAndValue Title={item.decodedValue ?? ''} />}
                  <HeaderAndValue Title={item.header} />
                  <HeaderAndValue Title={item.protocol} />
                  <HeaderAndValue Title={item.make} />
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p className="text-gray-500 italic">No scan data available.</p>
        )}
      </section>
    </div>
  );
};

export default ScanDcodeArr;
