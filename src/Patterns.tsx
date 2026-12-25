import { useEffect, useState } from 'react';
import axios from 'axios';

type Day = { date: string; pain: number; bloating: number; sleep_hours: number };
type Result = { status: string; days: Day[]; labels: number[] };

const average = (days: Day[], key: 'pain' | 'bloating' | 'sleep_hours') => (days.reduce((sum, d) => sum + d[key], 0) / days.length).toFixed(1);

export function Patterns({ timezone, version }: { timezone: string; version: number }) {
  const [result, setResult] = useState<Result | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let current = true;
    setResult(null);
    setFailed(false);
    axios.get<Result>('/api/v1/analytics/patterns', { params: { zone: timezone } })
      .then(r => { if (current) setResult(r.data); })
      .catch(() => { if (current) setFailed(true); });
    return () => { current = false; };
  }, [timezone, version]);

  const groups = result?.status === 'complete' ? [0, 1, 2].map(n => result.days.filter((_, i) => result.labels[i] === n)).filter(g => g.length) : [];

  return <section className="mb-6 rounded-2xl border border-[#e6ebe8] bg-white p-5 lg:p-6">
    <h2 className="font-semibold">Groups of similar days</h2>
    {failed ? <p role="alert" className="mt-3 text-sm text-red-700">Analysis is unavailable. Refresh to try again.</p>
      : !result ? <p role="status" className="mt-3 text-sm text-slate-600">Analysing your diary…</p>
      : !groups.length ? <p className="mt-3 text-sm leading-6 text-slate-600">You have {result.days.length} complete days. Grouping needs at least 14, with some variation. A complete day has a pain or discomfort entry, a bloating entry and a sleep entry.</p>
      : <div className="mt-4 grid gap-3 md:grid-cols-3">{groups.map((g, i) => <div key={i} className="rounded-xl bg-[#f2f6ef] p-4 text-sm leading-7"><h3 className="font-semibold">Group {i + 1}: {g.length} {g.length === 1 ? 'day' : 'days'}</h3><p>Average pain {average(g, 'pain')}/10</p><p>Average bloating {average(g, 'bloating')}/10</p><p>Average sleep {average(g, 'sleep_hours')} hours</p></div>)}</div>}
    <p className="mt-4 text-xs leading-5 text-slate-600">Uses all your complete days (up to 366). This is exploratory grouping, not a diagnosis, proven trigger or treatment advice.</p>
  </section>;
}
