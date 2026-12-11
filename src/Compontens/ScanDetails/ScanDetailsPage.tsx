import { useLocation, useNavigate } from "react-router-dom";
import { useEffect } from "react";
import ScanDcodeArr from "./ScanDcodeArr";


const ScanDetailPage = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const { ScanArray, DecodeArray, VinArray, vin, start_time, end_time, license_plate, email, App_version, scan_ended, functiones, type, bluetooth_device, module_status, failure_reason } = location.state || {};

  useEffect(() => {
    console.log('🔵 Details page mounted');
    sessionStorage.setItem('activePage', 'detailsPage');
    
    // Clear the navigation flag after mounting
    setTimeout(() => {
      const wasNavigating = sessionStorage.getItem('navigatingToDetails');
      console.log('Clearing navigatingToDetails flag, was:', wasNavigating);
      sessionStorage.removeItem('navigatingToDetails');
    }, 100);
    
    return () => {
      console.log('🔴 Details page unmounting - returning to scan page');
      // CRITICAL: Set flag to indicate we're returning to scan page
      sessionStorage.setItem('returningToScanPage', 'true');
      sessionStorage.setItem('activePage', 'scanDetailPage');
    };
  }, []);

  const handleBackClick = () => {
    // Set flag before navigating back
    sessionStorage.setItem('returningToScanPage', 'true');
    navigate(-1);
  };

  return (
    <div className="p-4 ml-7">
      <button
        onClick={handleBackClick}
        className="mb-4 bg-gray-300 px-4 py-2 rounded"
      >
        ⬅ Back
      </button>

      <h1 className="text-xl font-bold mb-2 ml-6">Scan Decode Details</h1>

      <ScanDcodeArr 
        ScanArray={ScanArray} 
        DecodeArray={DecodeArray} 
        VinArray={VinArray}
        vin={vin}
        start_time={start_time} 
        end_time={end_time}
        license_plate={license_plate} 
        email={email} 
        app_version={App_version} 
        scan_ended={scan_ended} 
        functiones={functiones} 
        type={type} 
        bluetooth_device={bluetooth_device} 
        module_status={module_status}
        failure_reason={failure_reason}
      />
    </div>
  );
};

export default ScanDetailPage;