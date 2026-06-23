// ============================================================
// MarketBook — Onboarding Flow
// ============================================================

import { useState, useCallback } from 'react';
import { Mic, ArrowRight, BookOpen, Shield, KeyRound } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import './OnboardingFlow.css';

export default function OnboardingFlow() {
  const { requestOtp, verifyOtp } = useAuth();
  const [step, setStep] = useState(0);
  const [phone, setPhone] = useState('');
  const [name, setName] = useState('');
  const [market, setMarket] = useState('');
  const [otp, setOtp] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const handleRequestOtp = useCallback(async () => {
    if (!phone.trim() || !name.trim()) return;
    setIsLoading(true);
    try {
      await requestOtp(phone.trim());
      setStep(3); // Move to OTP verification step
    } catch (error) {
      console.error('[Onboarding] Failed to request OTP:', error);
      alert('Failed to send code. Please try again.');
    } finally {
      setIsLoading(false);
    }
  }, [phone, name, requestOtp]);

  const handleVerifyOtp = useCallback(async () => {
    if (!otp.trim()) return;
    setIsLoading(true);
    try {
      await verifyOtp(phone.trim(), otp.trim(), name.trim(), market.trim() || 'My Market');
    } catch (error) {
      console.error('[Onboarding] Login failed:', error);
      alert('Invalid code. Try 123456 for testing.');
    } finally {
      setIsLoading(false);
    }
  }, [phone, otp, name, market, verifyOtp]);

  const screens = [
    // Screen 1: Welcome
    <div key="welcome" className="onboarding__screen animate-fade-in-up">
      <div className="onboarding__hero">
        <div className="onboarding__logo">
          <div className="onboarding__logo-icon">
            <BookOpen size={40} />
          </div>
          <h1 className="onboarding__app-name">MarketBook</h1>
        </div>
        <p className="onboarding__tagline">Your market, your books.</p>
        <p className="onboarding__subtitle">
          Record sales and purchases with your voice. No typing needed.
        </p>
      </div>
      <div className="onboarding__features">
        <div className="onboarding__feature">
          <div className="onboarding__feature-icon onboarding__feature-icon--green">
            <Mic size={24} />
          </div>
          <div>
            <strong>Speak to record</strong>
            <span>Just tap, hold, and speak</span>
          </div>
        </div>
        <div className="onboarding__feature">
          <div className="onboarding__feature-icon onboarding__feature-icon--amber">
            <BookOpen size={24} />
          </div>
          <div>
            <strong>Automatic bookkeeping</strong>
            <span>We organise your records</span>
          </div>
        </div>
        <div className="onboarding__feature">
          <div className="onboarding__feature-icon onboarding__feature-icon--blue">
            <Shield size={24} />
          </div>
          <div>
            <strong>Works offline</strong>
            <span>No internet? No problem</span>
          </div>
        </div>
      </div>
      <button className="btn btn-primary btn-lg onboarding__cta" onClick={() => setStep(1)}>
        Get Started
        <ArrowRight size={20} />
      </button>
    </div>,

    // Screen 2: How it works
    <div key="howitworks" className="onboarding__screen animate-fade-in-up">
      <h2 className="onboarding__step-title">How it works</h2>
      <div className="onboarding__demo">
        <div className="onboarding__demo-step">
          <div className="onboarding__demo-number">1</div>
          <div className="onboarding__demo-content">
            <div className="onboarding__demo-fab-preview">
              <div className="onboarding__demo-fab">
                <Mic size={28} />
              </div>
            </div>
            <p><strong>Tap and hold</strong> the microphone button</p>
          </div>
        </div>
        <div className="onboarding__demo-connector" />
        <div className="onboarding__demo-step">
          <div className="onboarding__demo-number">2</div>
          <div className="onboarding__demo-content">
            <div className="onboarding__demo-wave wave-bars">
              {Array.from({ length: 7 }, (_, i) => (
                <div key={i} className="wave-bar" />
              ))}
            </div>
            <p><strong>Speak naturally</strong> — "I sell 2 cartons Indomie for 17 thousand naira"</p>
          </div>
        </div>
        <div className="onboarding__demo-connector" />
        <div className="onboarding__demo-step">
          <div className="onboarding__demo-number">3</div>
          <div className="onboarding__demo-content">
            <div className="onboarding__demo-entry">
              <span className="text-credit">+₦17,000</span>
              <span>2 cartons Indomie</span>
            </div>
            <p><strong>We do the rest</strong> — entry appears in your ledger</p>
          </div>
        </div>
      </div>
      <button className="btn btn-primary btn-lg onboarding__cta" onClick={() => setStep(2)}>
        Continue
        <ArrowRight size={20} />
      </button>
    </div>,

    // Screen 3: Setup (Phone Request)
    <div key="setup" className="onboarding__screen animate-fade-in-up">
      <h2 className="onboarding__step-title">Let's set up your book</h2>
      <p className="onboarding__step-subtitle">Tell us a little about yourself</p>

      <div className="onboarding__form">
        <label className="onboarding__field">
          <span>Your name</span>
          <input
            className="input"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Mama Ngozi"
            autoComplete="name"
          />
        </label>

        <label className="onboarding__field">
          <span>Phone number</span>
          <div className="onboarding__phone-input">
            <span className="onboarding__phone-prefix">+234</span>
            <input
              className="input"
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value.replace(/\D/g, ''))}
              placeholder="080 1234 5678"
              maxLength={11}
              autoComplete="tel"
            />
          </div>
        </label>

        <label className="onboarding__field">
          <span>Market name <span className="text-muted">(optional)</span></span>
          <input
            className="input"
            value={market}
            onChange={(e) => setMarket(e.target.value)}
            placeholder="e.g. Balogun Market"
          />
        </label>
      </div>

      <button
        className="btn btn-primary btn-lg onboarding__cta"
        onClick={handleRequestOtp}
        disabled={!phone.trim() || !name.trim() || isLoading}
      >
        {isLoading ? 'Sending Code...' : 'Get Verification Code'}
        {!isLoading && <ArrowRight size={20} />}
      </button>
    </div>,

    // Screen 4: Verify OTP
    <div key="verify" className="onboarding__screen animate-fade-in-up">
      <h2 className="onboarding__step-title">Verify your number</h2>
      <p className="onboarding__step-subtitle">We sent a 6-digit code to +234 {phone}</p>

      <div className="onboarding__form">
        <div style={{ display: 'flex', justifyContent: 'center', margin: '2rem 0' }}>
          <KeyRound size={48} style={{ color: 'var(--color-primary-400)' }} />
        </div>
        
        <label className="onboarding__field">
          <span style={{ textAlign: 'center' }}>Enter Verification Code</span>
          <input
            className="input"
            type="text"
            inputMode="numeric"
            value={otp}
            onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
            placeholder="• • • • • •"
            style={{ textAlign: 'center', fontSize: '24px', letterSpacing: '8px' }}
          />
        </label>
        <p style={{ textAlign: 'center', fontSize: '12px', color: 'var(--color-text-muted)', marginTop: '-8px' }}>
          (For testing, use code: 123456)
        </p>
      </div>

      <button
        className="btn btn-primary btn-lg onboarding__cta"
        onClick={handleVerifyOtp}
        disabled={otp.length < 6 || isLoading}
      >
        {isLoading ? 'Verifying...' : 'Start Recording'}
        {!isLoading && <ArrowRight size={20} />}
      </button>
    </div>,
  ];

  return (
    <div className="onboarding">
      {/* Progress dots */}
      <div className="onboarding__progress">
        {[0, 1, 2].map((i) => (
          <div
            key={i}
            className={`onboarding__dot ${i === Math.min(step, 2) ? 'onboarding__dot--active' : ''} ${i < Math.min(step, 2) ? 'onboarding__dot--done' : ''}`}
          />
        ))}
      </div>

      {screens[step]}
    </div>
  );
}
