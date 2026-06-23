// ============================================================
// MarketBook — Profile View
// ============================================================

import { useState, useEffect, useCallback } from 'react';
import { User, Phone, MapPin, TrendingUp, LogOut, Package, ArrowRight, ShieldCheck, Loader2 } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import './ProfileView.css';

interface DashboardData {
  currentScore: number;
  scoreHistory: any[];
  activeOffers: any[];
  activeLoans: any[];
}

export default function ProfileView() {
  const { merchant, token, logout } = useAuth();
  const [data, setData] = useState<DashboardData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isAccepting, setIsAccepting] = useState<string | null>(null);

  const fetchDashboard = useCallback(async () => {
    try {
      const res = await fetch('/api/credit/dashboard', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) {
        const json = await res.json();
        setData(json);
      }
    } catch (e) {
      console.error('Failed to fetch dashboard', e);
    } finally {
      setIsLoading(false);
    }
  }, [token]);

  useEffect(() => {
    fetchDashboard();
  }, [fetchDashboard]);

  const handleAcceptOffer = async (offerId: string) => {
    setIsAccepting(offerId);
    try {
      const res = await fetch(`/api/credit/offers/${offerId}/accept`, {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) {
        await fetchDashboard();
      }
    } catch (e) {
      console.error('Failed to accept offer', e);
    } finally {
      setIsAccepting(null);
    }
  };

  const handleMockRepayment = async (loanId: string, amountDue: string) => {
    try {
      const res = await fetch(`/api/credit/loans/${loanId}/repay`, {
        method: 'POST',
        headers: { 
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ amount: amountDue })
      });
      if (res.ok) {
        await fetchDashboard();
        alert('Loan repaid successfully!');
      }
    } catch (e) {
      console.error('Failed to repay loan', e);
    }
  };

  if (!merchant) return null;

  const scorePercentage = data ? Math.max(0, Math.min(100, ((data.currentScore - 300) / 550) * 100)) : 0;
  
  // Calculate stroke-dashoffset for the SVG circle
  // Circle circumference is 2 * pi * r = 2 * 3.14 * 40 = 251.2
  const circumference = 251.2;
  const strokeOffset = circumference - (scorePercentage / 100) * circumference;

  let scoreColor = 'var(--color-primary-500)';
  if (data && data.currentScore < 500) scoreColor = 'var(--color-danger)';
  else if (data && data.currentScore < 600) scoreColor = 'var(--color-warning)';

  return (
    <div className="profile-view">
      {/* Profile header */}
      <div className="profile-view__header">
        <div className="profile-view__avatar">
          <User size={32} />
        </div>
        <h2 className="profile-view__name">{merchant.display_name}</h2>
        <div className="profile-view__info">
          <span><Phone size={14} /> {merchant.phone}</span>
          <span><MapPin size={14} /> {merchant.market_name}</span>
        </div>
      </div>

      {isLoading ? (
        <div style={{ display: 'flex', justifyContent: 'center', padding: '2rem' }}>
          <Loader2 className="animate-spin text-muted" />
        </div>
      ) : (
        <>
          {/* Real Credit Score */}
          <div className="profile-view__card">
            <div className="profile-view__card-header">
              <TrendingUp size={20} />
              <h3>Credit Score</h3>
            </div>
            <div className="profile-view__card-body" style={{ alignItems: 'center' }}>
              <div className="score-chart">
                <svg width="100" height="100" viewBox="0 0 100 100" className="score-chart__svg">
                  <circle cx="50" cy="50" r="40" className="score-chart__bg" />
                  <circle 
                    cx="50" 
                    cy="50" 
                    r="40" 
                    className="score-chart__progress" 
                    style={{ 
                      strokeDasharray: circumference, 
                      strokeDashoffset: strokeOffset,
                      stroke: scoreColor 
                    }} 
                  />
                </svg>
                <div className="score-chart__value" style={{ color: scoreColor }}>
                  {data?.currentScore || 0}
                </div>
              </div>
              <p className="profile-view__card-desc" style={{ textAlign: 'center', marginTop: '1rem' }}>
                {data!.currentScore >= 600 
                  ? "Great job! You have unlocked inventory financing." 
                  : "Keep recording transactions daily to boost your score above 600."}
              </p>
            </div>
          </div>

          {/* Active Loans */}
          {data?.activeLoans && data.activeLoans.length > 0 && (
            <div className="profile-view__card">
              <div className="profile-view__card-header">
                <ShieldCheck size={20} className="text-primary" />
                <h3>Active Loans</h3>
              </div>
              <div className="profile-view__card-body">
                {data.activeLoans.map(loan => (
                  <div key={loan.id} className="bnpl-offer-card" style={{ borderLeftColor: 'var(--color-primary-400)' }}>
                    <div className="bnpl-offer-card__header">
                      <strong>Active Financing</strong>
                      <span className="bnpl-offer-card__tag">Due in {Math.ceil((new Date(loan.dueDate).getTime() - Date.now()) / (1000 * 60 * 60 * 24))} days</span>
                    </div>
                    <div className="bnpl-offer-card__details">
                      <div className="bnpl-offer-card__detail">
                        <span>Total Due</span>
                        <strong>₦{Number(loan.amountDue).toLocaleString()}</strong>
                      </div>
                      <div className="bnpl-offer-card__detail">
                        <span>Paid</span>
                        <strong className="text-credit">₦{Number(loan.amountPaid).toLocaleString()}</strong>
                      </div>
                    </div>
                    <button 
                      className="btn btn-outline" 
                      style={{ width: '100%', marginTop: '12px' }}
                      onClick={() => handleMockRepayment(loan.id, String(Number(loan.amountDue) - Number(loan.amountPaid)))}
                    >
                      Pay Remaining Balance (Mock)
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* BNPL Offers */}
          <div className="profile-view__card">
            <div className="profile-view__card-header">
              <Package size={20} />
              <h3>Stock on Credit (BNPL)</h3>
            </div>
            <div className="profile-view__card-body">
              {data?.activeOffers && data.activeOffers.length > 0 ? (
                <div className="bnpl-offers-list">
                  {data.activeOffers.map(offer => (
                    <div key={offer.id} className="bnpl-offer-card">
                      <div className="bnpl-offer-card__header">
                        <strong>Restock: {offer.quantity} {offer.item}</strong>
                        <span className="bnpl-offer-card__tag">{offer.termDays} Days</span>
                      </div>
                      <div className="bnpl-offer-card__details">
                        <div className="bnpl-offer-card__detail">
                          <span>Total Cost</span>
                          <strong>₦{Number(offer.totalAmount).toLocaleString()}</strong>
                        </div>
                        <div className="bnpl-offer-card__detail">
                          <span>Pay Later</span>
                          <strong>0% Interest</strong>
                        </div>
                      </div>
                      <button 
                        className="btn btn-primary" 
                        style={{ width: '100%', marginTop: '12px' }}
                        onClick={() => handleAcceptOffer(offer.id)}
                        disabled={isAccepting === offer.id}
                      >
                        {isAccepting === offer.id ? <Loader2 className="animate-spin" size={16} /> : 'Accept & Restock Now'}
                      </button>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="profile-view__card-desc">
                  No active restock offers right now. Record more debit (purchase) transactions to get tailored stock financing.
                </p>
              )}
            </div>
          </div>
        </>
      )}

      {/* Logout */}
      <button className="btn btn-ghost profile-view__logout" onClick={logout}>
        <LogOut size={18} />
        Sign Out
      </button>

      <p className="profile-view__version">MarketBook v0.3.0 — Phase 3</p>
    </div>
  );
}
