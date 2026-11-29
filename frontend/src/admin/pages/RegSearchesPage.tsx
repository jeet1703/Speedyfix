import { useEffect, useState } from 'react';
import { adminApi, errorMessage } from '../adminApi';
import { AdminLayout } from '../AdminLayout';
import { when } from '../components';
import type { RegSearchRow } from '../types';
import { TableSkeleton } from '../../components/Skeleton';

/**
 * /admin/reg-searches : plates shoppers checked in the last 40 days, newest first. A search shows who made it only when
 * they were signed in; the rest are anonymous. Searches are deleted after 40 days, as the privacy policy says.
 */
export function RegSearchesPage() {
  const [rows, setRows] = useState<RegSearchRow[] | null>(null);
  const [error, setError] = useState('');
  const [q, setQ] = useState('');

  useEffect(() => {
    adminApi.regSearches().then(setRows).catch((err) => setError(errorMessage(err, 'The searches didn’t load. Try again.')));
  }, []);

  const words = q.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const shown = (rows ?? []).filter((r) => {
    const text = [r.registration, r.registration?.replace(/\s/g, ''), r.vehicle, r.customerName, r.customerEmail].join(' ').toLowerCase();
    return words.every((w) => text.includes(w));
  });

  return (
    <AdminLayout title="Reg Searches">
      {error && <p className="notice notice--error" role="alert">{error}</p>}
      <section className="card" aria-label="Reg searches">
        <div className="card__head card__head--wrap">
          <p className="admin-muted">
            {rows ? `${rows.length} ${rows.length === 1 ? 'search' : 'searches'} in the last 40 days.` : ''} The shopper is shown when they were signed in.
          </p>
          <div className="admin-search">
            <label className="sr-only" htmlFor="reg-search">Search reg searches</label>
            <input id="reg-search" className="input" type="search" placeholder="Search by plate, vehicle or customer"
              value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
        </div>
        {!rows && !error && <TableSkeleton columns={5} />}
        {rows && shown.length === 0 && <p className="admin-muted">{rows.length === 0 ? 'No one has checked a plate yet.' : 'No searches match.'}</p>}
        {shown.length > 0 && (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th scope="col">When</th>
                  <th scope="col">Plate</th>
                  <th scope="col">Vehicle</th>
                  <th scope="col">Parts in stock</th>
                  <th scope="col">Shopper</th>
                </tr>
              </thead>
              <tbody>
                {shown.map((r, i) => (
                  <tr key={`${r.at}-${i}`}>
                    <td>{when(r.at)}</td>
                    <td className="mono">{r.registration ?? <span className="admin-muted">Not kept</span>}</td>
                    <td>{r.vehicle ?? <span className="admin-muted">Not recognised</span>}</td>
                    <td>{r.matched ? 'Yes' : <span className="admin-muted">None fit</span>}</td>
                    <td>
                      {r.customerEmail
                        ? <>{r.customerName}<span className="table__sub"><a href={`mailto:${r.customerEmail}`}>{r.customerEmail}</a></span></>
                        : <span className="admin-muted">Not signed in</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </AdminLayout>
  );
}
