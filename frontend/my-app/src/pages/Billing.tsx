import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import NavBar from './NavBar';
import './PageStyles.css';
import './Billing.css';
import axios from 'axios';
import { getToken } from '../utils/auth';
import API_URL from '../utils/config';
import CalendarTodayIcon from '@mui/icons-material/CalendarToday';
import ImageIcon from '@mui/icons-material/Image';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import CancelIcon from '@mui/icons-material/Cancel';
import ScheduleIcon from '@mui/icons-material/Schedule';
import UploadFileIcon from '@mui/icons-material/UploadFile';
import ReceiptIcon from '@mui/icons-material/Receipt';
import DescriptionIcon from '@mui/icons-material/Description';

interface ServiceFee {
  id: number;
  homeowner: number;
  bill_image?: string;
  receipt_image?: string;
  policy_image?: string;
  amount?: string;
  due_date?: string;
  status: 'unpaid' | 'paid' | 'delayed';
  month?: string;
  year?: number;
  notes?: string;
  created_at: string;
  updated_at: string;
}

const Billing: React.FC = () => {
  const navigate = useNavigate();
  const [serviceFees, setServiceFees] = useState<ServiceFee[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const [uploadingReceipt, setUploadingReceipt] = useState<number | null>(null);
  const [receiptFile, setReceiptFile] = useState<{ [key: number]: File | null }>({});
  const [fileInputKeys, setFileInputKeys] = useState<{ [key: number]: number }>({});
  const [isVerified, setIsVerified] = useState<boolean | null>(null);
  const [isAdmin, setIsAdmin] = useState<boolean>(false);
  const [visibleImages, setVisibleImages] = useState<{ [key: number]: { bill: boolean; policy: boolean; receipt: boolean } }>({});

  useEffect(() => {
    checkVerification();
  }, []);

  const checkVerification = async () => {
    try {
      const token = getToken();
      if (!token) {
        navigate('/login');
        return;
      }

      const response = await axios.get(`${API_URL}/profile/`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      const isStaff = response.data.is_staff || false;
      setIsAdmin(isStaff);

      // If user is admin, redirect them away from homeowner billing page
      if (isStaff) {
        navigate('/admin-service-fee');
        return;
      }

      const verified = response.data.profile?.is_verified || response.data.is_verified || false;
      setIsVerified(verified);

      if (!verified) {
        setError('You must be a verified homeowner to view billing information.');
        setLoading(false);
        return;
      }

      // If verified homeowner (not admin), fetch service fees
      await fetchServiceFees();
    } catch (err: any) {
      console.error('Error checking verification:', err);
      if (err.response?.status === 401) {
        navigate('/login');
      } else {
        setError('Failed to verify your account status. Please try again later.');
        setLoading(false);
      }
    }
  };

  const fetchServiceFees = async () => {
    try {
      setLoading(true);
      setError(null);
      const token = getToken();
      if (!token) {
        setError('You must be logged in to view your bills.');
        setLoading(false);
        return;
      }

      const response = await axios.get(`${API_URL}/service-fees/`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
        timeout: 10000,
      });

      const data = Array.isArray(response.data) ? response.data : (response.data.results || []);
      
      // Automatically mark bills as delayed if past due date
      const updatedData = data.map((fee: ServiceFee) => {
        if (fee.status === 'unpaid' && fee.due_date) {
          const dueDate = new Date(fee.due_date);
          const today = new Date();
          today.setHours(0, 0, 0, 0);
          dueDate.setHours(0, 0, 0, 0);
          
          if (dueDate < today) {
            return { ...fee, status: 'delayed' as const };
          }
        }
        return fee;
      });
      
      setServiceFees(updatedData);
    } catch (err: any) {
      console.error('Error fetching service fees:', err);
      if (err.code === 'ECONNABORTED') {
        setError('Request timed out. Please check your connection and try again.');
      } else if (err.response?.status === 401) {
        setError('You must be logged in to view your bills.');
      } else if (err.response?.status === 403) {
        setError('You do not have permission to view bills. Please ensure your account is verified.');
      } else if (err.response) {
        setError(err.response.data?.detail || `Server error (${err.response.status})`);
      } else {
        setError('Failed to load your bills. Please try again later.');
      }
    } finally {
      setLoading(false);
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'paid':
        return <CheckCircleIcon className="status-icon paid" />;
      case 'delayed':
        return <ScheduleIcon className="status-icon delayed" />;
      case 'unpaid':
        return <CancelIcon className="status-icon unpaid" />;
      default:
        return null;
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'paid':
        return '#4caf50';
      case 'delayed':
        return '#ff9800';
      case 'unpaid':
        return '#f44336';
      default:
        return '#757575';
    }
  };

  const toggleExpand = (id: number) => {
    const isExpanding = expandedId !== id;
    setExpandedId(isExpanding ? id : null);
    // When expanding, close all images for this service fee
    if (isExpanding) {
      setVisibleImages(prev => ({
        ...prev,
        [id]: { bill: false, policy: false, receipt: false }
      }));
    }
  };

  const toggleImageVisibility = (serviceFeeId: number, imageType: 'bill' | 'policy' | 'receipt') => {
    setVisibleImages(prev => {
      const current = prev[serviceFeeId];
      // If undefined, default to true (visible), then toggle
      const currentValue = current?.[imageType] ?? true;
      return {
        ...prev,
        [serviceFeeId]: {
          bill: imageType === 'bill' ? !currentValue : (current?.bill ?? true),
          policy: imageType === 'policy' ? !currentValue : (current?.policy ?? true),
          receipt: imageType === 'receipt' ? !currentValue : (current?.receipt ?? true)
        }
      };
    });
  };

  const handleReceiptFileChange = (serviceFeeId: number, e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      setReceiptFile({ ...receiptFile, [serviceFeeId]: file });
    } else {
      setReceiptFile({ ...receiptFile, [serviceFeeId]: null });
    }
  };

  const handleUploadReceipt = async (serviceFeeId: number) => {
    const file = receiptFile[serviceFeeId];
    if (!file) {
      alert('Please select a receipt image to upload.');
      return;
    }

    try {
      setUploadingReceipt(serviceFeeId);
      const token = getToken();
      if (!token) {
        setError('You must be logged in to upload receipts.');
        return;
      }

      const formData = new FormData();
      formData.append('receipt_image', file);

      await axios.patch(`${API_URL}/service-fees/${serviceFeeId}/`, formData, {
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'multipart/form-data',
        },
      });

      // Refresh the list
      fetchServiceFees();
      setReceiptFile({ ...receiptFile, [serviceFeeId]: null });
      setFileInputKeys({ ...fileInputKeys, [serviceFeeId]: (fileInputKeys[serviceFeeId] || 0) + 1 });
      alert('Receipt uploaded successfully!');
    } catch (err: any) {
      console.error('Error uploading receipt:', err);
      setError(err.response?.data?.detail || 'Failed to upload receipt. Please try again.');
    } finally {
      setUploadingReceipt(null);
    }
  };

  const formatCurrency = (amount: string | undefined) => {
    if (!amount) return 'N/A';
    return `₱${parseFloat(amount).toFixed(2)}`;
  };

  const formatDate = (dateString: string | undefined) => {
    if (!dateString) return 'N/A';
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
  };

  const unpaidCount = serviceFees.filter((fee) => fee.status === 'unpaid').length;
  const delayedCount = serviceFees.filter((fee) => fee.status === 'delayed').length;
  const paidCount = serviceFees.filter((fee) => fee.status === 'paid').length;

  return (
    <>
      <NavBar />
      <div className="page-container">
        <div className="page-content">
        <div className="billing-container">
          <div className="billing-header">
            <h1>My Billing</h1>
            <p className="billing-subtitle">View and manage your service fee bills</p>
          </div>

          {error && <div className="error-message">{error}</div>}

          {loading ? (
            <div className="loading-message">Loading your bills...</div>
          ) : serviceFees.length === 0 ? (
            <div className="empty-message">
              <p>No bills found.</p>
              <p className="empty-subtitle">Your service fee bills will appear here once they are uploaded by the administration.</p>
            </div>
          ) : (
            <>
              {/* Summary Cards */}
              <div className="billing-summary">
                <div className="summary-card unpaid">
                  <div className="summary-icon">
                    <CancelIcon />
                  </div>
                  <div className="summary-content">
                    <h3>{unpaidCount}</h3>
                    <p>Unpaid</p>
                  </div>
                </div>
                <div className="summary-card delayed">
                  <div className="summary-icon">
                    <ScheduleIcon />
                  </div>
                  <div className="summary-content">
                    <h3>{delayedCount}</h3>
                    <p>Delayed</p>
                  </div>
                </div>
                <div className="summary-card paid">
                  <div className="summary-icon">
                    <CheckCircleIcon />
                  </div>
                  <div className="summary-content">
                    <h3>{paidCount}</h3>
                    <p>Paid</p>
                  </div>
                </div>
              </div>

              {/* Bills Table */}
              <div className="table-container">
                <table className="bills-table">
                  <thead>
                    <tr>
                      <th>Period</th>
                      <th>Amount</th>
                      <th>Due Date</th>
                      <th>Status</th>
                      <th>Images</th>
                      <th>Receipt Upload</th>
                    </tr>
                  </thead>
                  <tbody>
                    {serviceFees.map((serviceFee) => (
                      <React.Fragment key={serviceFee.id}>
                        <tr 
                          className="bill-row"
                          onClick={() => toggleExpand(serviceFee.id)}
                        >
                          <td>{serviceFee.month || 'Monthly'} {serviceFee.year || ''}</td>
                          <td>{formatCurrency(serviceFee.amount)}</td>
                          <td>{formatDate(serviceFee.due_date)}</td>
                          <td>
                            <span
                              className="status-badge"
                              style={{ backgroundColor: getStatusColor(serviceFee.status) }}
                            >
                              {getStatusIcon(serviceFee.status)}
                              <span>{serviceFee.status.toUpperCase()}</span>
                            </span>
                          </td>
                          <td>
                            <div className="table-images">
                              {serviceFee.bill_image && (
                                <a href={serviceFee.bill_image} target="_blank" rel="noopener noreferrer" title="Bill Image">
                                  <ImageIcon style={{ fontSize: '18px', color: '#3b82f6' }} />
                                </a>
                              )}
                              {serviceFee.policy_image && (
                                <a href={serviceFee.policy_image} target="_blank" rel="noopener noreferrer" title="Policy Document">
                                  <DescriptionIcon style={{ fontSize: '18px', color: '#10b981' }} />
                                </a>
                              )}
                              {serviceFee.receipt_image && (
                                <a href={serviceFee.receipt_image} target="_blank" rel="noopener noreferrer" title="Receipt">
                                  <ReceiptIcon style={{ fontSize: '18px', color: '#f59e0b' }} />
                                </a>
                              )}
                              {!serviceFee.bill_image && !serviceFee.policy_image && !serviceFee.receipt_image && (
                                <span style={{ color: '#9ca3af', fontSize: '0.85rem' }}>None</span>
                              )}
                            </div>
                          </td>
                          <td>
                            {serviceFee.receipt_image ? (
                              <span style={{ color: '#10b981', fontSize: '0.85rem' }}>Uploaded</span>
                            ) : (
                              <label className="upload-receipt-button-small">
                                <UploadFileIcon style={{ fontSize: '16px' }} />
                                <input
                                  key={fileInputKeys[serviceFee.id] || 0}
                                  type="file"
                                  accept="image/*"
                                  onChange={(e) => {
                                    e.stopPropagation();
                                    handleReceiptFileChange(serviceFee.id, e);
                                  }}
                                  style={{ display: 'none' }}
                                />
                              </label>
                            )}
                          </td>
                        </tr>
                        {expandedId === serviceFee.id && (
                          <tr className="bill-details-row">
                            <td colSpan={6}>
                              <div className="bill-details-expanded">
                                {serviceFee.notes && (
                                  <div className="detail-item">
                                    <strong>Notes:</strong>
                                    <p>{serviceFee.notes}</p>
                                  </div>
                                )}
                                <div className="images-section">
                                  {serviceFee.bill_image && (
                                    <div className="bill-image-section">
                                      <h4 
                                        onClick={() => toggleImageVisibility(serviceFee.id, 'bill')}
                                        className="image-section-header"
                                      >
                                        <ImageIcon /> Bill Image
                                        <span className="toggle-icon">
                                          {(visibleImages[serviceFee.id]?.bill !== false) ? '−' : '+'}
                                        </span>
                                      </h4>
                                      {(visibleImages[serviceFee.id]?.bill !== false) && (
                                        <div className="bill-image-container">
                                          <a href={serviceFee.bill_image} target="_blank" rel="noopener noreferrer">
                                            <img src={serviceFee.bill_image} alt="Service Fee Bill" className="bill-image" />
                                          </a>
                                          <p className="image-hint">Click to view full size</p>
                                        </div>
                                      )}
                                    </div>
                                  )}
                                  {serviceFee.policy_image && (
                                    <div className="bill-image-section">
                                      <h4 
                                        onClick={() => toggleImageVisibility(serviceFee.id, 'policy')}
                                        className="image-section-header"
                                      >
                                        <ImageIcon /> Policy Document
                                        <span className="toggle-icon">
                                          {(visibleImages[serviceFee.id]?.policy !== false) ? '−' : '+'}
                                        </span>
                                      </h4>
                                      {(visibleImages[serviceFee.id]?.policy !== false) && (
                                        <div className="bill-image-container">
                                          <a href={serviceFee.policy_image} target="_blank" rel="noopener noreferrer">
                                            <img src={serviceFee.policy_image} alt="Policy Document" className="bill-image" />
                                          </a>
                                          <p className="image-hint">Click to view full size</p>
                                        </div>
                                      )}
                                    </div>
                                  )}
                                  <div className="bill-image-section">
                                    <h4 
                                      onClick={() => toggleImageVisibility(serviceFee.id, 'receipt')}
                                      className="image-section-header"
                                    >
                                      <ReceiptIcon /> Payment Receipt
                                      <span className="toggle-icon">
                                        {(visibleImages[serviceFee.id]?.receipt !== false) ? '−' : '+'}
                                      </span>
                                    </h4>
                                    {(visibleImages[serviceFee.id]?.receipt !== false) && (
                                      <div>
                                        {serviceFee.receipt_image ? (
                                          <div className="bill-image-container">
                                            <a href={serviceFee.receipt_image} target="_blank" rel="noopener noreferrer">
                                              <img src={serviceFee.receipt_image} alt="Payment Receipt" className="bill-image" />
                                            </a>
                                            <p className="image-hint">Click to view full size</p>
                                            <div className="receipt-upload-controls">
                                              <label className="upload-receipt-button">
                                                <UploadFileIcon /> Replace Receipt
                                                <input
                                                  key={fileInputKeys[serviceFee.id] || 0}
                                                  type="file"
                                                  accept="image/*"
                                                  onChange={(e) => handleReceiptFileChange(serviceFee.id, e)}
                                                  style={{ display: 'none' }}
                                                />
                                              </label>
                                              {receiptFile[serviceFee.id] && (
                                                <>
                                                  <button
                                                    type="button"
                                                    className="submit-receipt-button"
                                                    onClick={() => handleUploadReceipt(serviceFee.id)}
                                                    disabled={uploadingReceipt === serviceFee.id}
                                                  >
                                                    {uploadingReceipt === serviceFee.id ? 'Uploading...' : 'Upload Receipt'}
                                                  </button>
                                                  <button
                                                    type="button"
                                                    onClick={() => {
                                                      setReceiptFile({ ...receiptFile, [serviceFee.id]: null });
                                                      setFileInputKeys({ ...fileInputKeys, [serviceFee.id]: (fileInputKeys[serviceFee.id] || 0) + 1 });
                                                    }}
                                                    style={{ marginLeft: '10px', padding: '5px 10px', cursor: 'pointer' }}
                                                  >
                                                    Clear
                                                  </button>
                                                </>
                                              )}
                                            </div>
                                          </div>
                                        ) : (
                                          <div className="receipt-upload-area">
                                            <p>Upload your payment receipt here</p>
                                            <label className="upload-receipt-button">
                                              <UploadFileIcon /> Choose Receipt Image
                                              <input
                                                key={fileInputKeys[serviceFee.id] || 0}
                                                type="file"
                                                accept="image/*"
                                                onChange={(e) => handleReceiptFileChange(serviceFee.id, e)}
                                                style={{ display: 'none' }}
                                              />
                                            </label>
                                            {receiptFile[serviceFee.id] && (
                                              <div className="receipt-file-info">
                                                <p>Selected: {receiptFile[serviceFee.id]?.name}</p>
                                                <button
                                                  type="button"
                                                  className="submit-receipt-button"
                                                  onClick={() => handleUploadReceipt(serviceFee.id)}
                                                  disabled={uploadingReceipt === serviceFee.id}
                                                >
                                                  {uploadingReceipt === serviceFee.id ? 'Uploading...' : 'Upload Receipt'}
                                                </button>
                                                <button
                                                  type="button"
                                                  onClick={() => {
                                                    setReceiptFile({ ...receiptFile, [serviceFee.id]: null });
                                                    setFileInputKeys({ ...fileInputKeys, [serviceFee.id]: (fileInputKeys[serviceFee.id] || 0) + 1 });
                                                  }}
                                                  style={{ marginLeft: '10px', padding: '5px 10px', cursor: 'pointer' }}
                                                >
                                                  Clear
                                                </button>
                                              </div>
                                            )}
                                          </div>
                                        )}
                                      </div>
                                    )}
                                  </div>
                                </div>
                                <div className="bill-footer">
                                  <small>Created: {new Date(serviceFee.created_at).toLocaleString()}</small>
                                  {serviceFee.updated_at !== serviceFee.created_at && (
                                    <small>Updated: {new Date(serviceFee.updated_at).toLocaleString()}</small>
                                  )}
                                </div>
                              </div>
                            </td>
                          </tr>
                        )}
                        {receiptFile[serviceFee.id] && expandedId !== serviceFee.id && (
                          <tr className="receipt-upload-row">
                            <td colSpan={6}>
                              <div className="receipt-upload-inline">
                                <p>Selected: {receiptFile[serviceFee.id]?.name}</p>
                                <button
                                  type="button"
                                  className="submit-receipt-button"
                                  onClick={() => handleUploadReceipt(serviceFee.id)}
                                  disabled={uploadingReceipt === serviceFee.id}
                                >
                                  {uploadingReceipt === serviceFee.id ? 'Uploading...' : 'Upload Receipt'}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setReceiptFile({ ...receiptFile, [serviceFee.id]: null });
                                    setFileInputKeys({ ...fileInputKeys, [serviceFee.id]: (fileInputKeys[serviceFee.id] || 0) + 1 });
                                  }}
                                  style={{ marginLeft: '10px', padding: '5px 10px', cursor: 'pointer' }}
                                >
                                  Clear
                                </button>
                              </div>
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      </div>
      </div>
    </>
  );
};

export default Billing;

