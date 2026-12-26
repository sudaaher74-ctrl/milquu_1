import { useNavigate } from 'react-router-dom';
import { Screen, StepBar, TopBar, ActionBar, Icon } from '../ui';
import { RHYTHMS, DELIVERY_SLOTS } from '../catalogue';
import { WEEKDAY_INITIALS } from '../dates';
import { useDaily } from '../DailyContext';

export default function PlanRhythm() {
  const navigate = useNavigate();
  const { rhythm, setRhythm, rhythmDef, rhythmDays, slot, setSlot, slotDef, planActive, address } = useDaily();

  const handleContinue = () => {
    if (planActive) {
      navigate('/app/plan');
      return;
    }
    const hasAddress = Boolean(address?.line1 && address?.area);
    if (!hasAddress) {
      navigate('/app/start/address', { state: { from: '/app/start/review' } });
    } else {
      navigate('/app/start/review');
    }
  };

  // Editing an existing plan saves each change immediately (setRhythm/setSlot
  // PUT straight to the server) — there is no draft left to confirm, so this
  // screen is the whole flow rather than step 2 of signing up.
  return (
    <Screen>
      {planActive ? (
        <TopBar title="Rhythm and slot" to="/app/plan" />
      ) : (
        <StepBar step={2} to="/app/plan" />
      )}

      <div className="mq-body" style={{ paddingTop: 22, gap: 20 }}>
        <h2>How often, and when?</h2>

        <div className="mq-col" style={{ gap: 10 }}>
          <span className="mq-label">Rhythm</span>
          <div className="mq-row" style={{ gap: 8 }} role="radiogroup" aria-label="Delivery rhythm">
            {RHYTHMS.map((r) => (
              <button
                key={r.key}
                type="button"
                role="radio"
                aria-checked={rhythm === r.key}
                className={`mq-chip mq-chip-flex${rhythm === r.key ? ' mq-chip-on' : ''}`}
                onClick={() => setRhythm(r.key)}
              >
                {r.label}
              </button>
            ))}
          </div>
          {/* The week strip reads out the rhythm rather than being set directly. */}
          <div className="mq-row" style={{ gap: 7, marginTop: 4 }} aria-label={`Delivering ${rhythmDef?.long || 'plan'}`}>
            {WEEKDAY_INITIALS.map((initial, i) => {
              // The strip starts on Monday; the days are numbered from Sunday.
              const on = rhythmDays ? rhythmDays.includes((i + 1) % 7) : i % 2 === 0;
              return (
                <span
                  key={`${initial}-${i}`}
                  aria-hidden="true"
                  style={{
                    flex: 1, textAlign: 'center', fontSize: 13, fontWeight: 700,
                    borderRadius: 999, padding: '11px 0',
                    background: on ? 'var(--mq-sage-200)' : 'var(--mq-tint)',
                    color: on ? 'var(--mq-sage-800)' : 'var(--mq-neutral-600)',
                  }}
                >
                  {initial}
                </span>
              );
            })}
          </div>
        </div>

        <div className="mq-col" style={{ gap: 10 }}>
          <span className="mq-label">Morning slot</span>
          {DELIVERY_SLOTS.map((s) => (
            <button
              key={s.key}
              type="button"
              role="radio"
              aria-checked={slot === s.key}
              className={`mq-pick${slot === s.key ? ' mq-pick-on' : ''}`}
              onClick={() => setSlot(s.key)}
            >
              <div className="mq-col" style={{ flex: 1 }}>
                <span style={{ fontSize: 16, fontWeight: 700 }}>{s.label}</span>
                <span className="mq-sub">{s.note}</span>
              </div>
              {s.badge && <span className="mq-pill">{s.badge}</span>}
            </button>
          ))}
        </div>

        <div className="mq-note">
          <Icon name="clock" color="#6b5313" />
          <span style={{ flex: 1 }}>
            Change tomorrow’s crate until 9 pm tonight. Skip any day, any time.
          </span>
        </div>
      </div>

      <div className="mq-fill" />

      <ActionBar summary={{ title: rhythmDef?.long || 'Your rhythm', note: slotDef?.label || 'Morning' }}>
        {planActive ? (
          <button type="button" className="mq-btn mq-btn-md" onClick={() => navigate('/app/plan')}>
            Done
          </button>
        ) : (
          <button type="button" className="mq-btn mq-btn-md" onClick={handleContinue}>
            Continue
          </button>
        )}
      </ActionBar>
    </Screen>
  );
}
