import { useEffect, useState } from 'react';

async function call(url, options) {
  const res = await fetch(url, options);
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body.error ?? `the server answered ${res.status}`);
  return body;
}

export default function Fib() {
  const [seen, setSeen] = useState([]);
  const [values, setValues] = useState({});
  const [index, setIndex] = useState('');
  const [error, setError] = useState('');

  const refresh = async () => {
    try {
      const [all, current] = await Promise.all([call('/api/values/all'), call('/api/values/current')]);
      setSeen(all.map((v) => v.number));
      setValues(current);
      setError('');
    } catch (err) {
      setError(err.message);
    }
  };

  // The worker answers later, so keep asking.
  useEffect(() => {
    refresh();
    const timer = setInterval(refresh, 2000);
    return () => clearInterval(timer);
  }, []);

  const submit = async (event) => {
    event.preventDefault();
    try {
      await call('/api/values', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ index }) });
      setIndex('');
      await refresh();
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div>
      <form onSubmit={submit}>
        <label>
          Enter your index (0 to 40):{' '}
          <input type="number" min="0" max="40" required value={index} onChange={(e) => setIndex(e.target.value)} />
        </label>{' '}
        <button>Submit</button>
      </form>
      {error && <p className="error" role="alert">Something went wrong: {error}</p>}

      <h3>Indexes I have seen:</h3>
      {seen.join(', ')}

      <h3>Calculated values:</h3>
      {Object.entries(values).map(([key, value]) => (
        <div key={key}>For index {key} I calculated {value}</div>
      ))}
    </div>
  );
}
