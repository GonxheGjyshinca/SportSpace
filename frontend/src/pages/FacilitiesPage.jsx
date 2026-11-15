// Facilities page: cards with a sport filter. API: GET /api/facilities?category=
import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router';
import { apiRequest } from '../api';
import { FacilityCard } from '../components/Cards';
import { Alert, EmptyState, Loading, PageHeader } from '../components/ui';

const FILTERS = [
  { value: '', label: 'All' },
  { value: 'swimming', label: 'Swimming' },
  { value: 'basketball', label: 'Basketball' },
  { value: 'football', label: 'Football' },
  { value: 'tennis', label: 'Tennis' }
];

export default function FacilitiesPage() {
  // The filter lives in the URL (?category=tennis) so it survives a refresh
  const [searchParams, setSearchParams] = useSearchParams();
  const category = searchParams.get('category') || '';

  const [facilities, setFacilities] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    setIsLoading(true);
    setError('');
    const url = category ? '/api/facilities?category=' + encodeURIComponent(category) : '/api/facilities';
    apiRequest(url)
      .then(setFacilities)
      .catch((problem) => setError(problem.message))
      .finally(() => setIsLoading(false));
  }, [category]);

  return (
    <div className="page">
      <PageHeader title="Facilities">Every price is for one hour. Pick a place to see which times are free.</PageHeader>

      <div className="no-scrollbar mb-7 flex gap-2 overflow-x-auto pb-1.5" role="group" aria-label="Filter by sport">
        {FILTERS.map((filter) => (
          <button
            key={filter.value}
            type="button"
            onClick={() => setSearchParams(filter.value ? { category: filter.value } : {})}
            className={
              'shrink-0 cursor-pointer rounded-full border-[1.5px] px-[18px] py-2 font-semibold transition ' +
              (filter.value === category ? 'border-teal bg-teal text-navy-950' : 'border-line text-muted hover:border-muted hover:text-ink')
            }
          >
            {filter.label}
          </button>
        ))}
      </div>

      {isLoading ? (
        <Loading text="Loading facilities..." />
      ) : error ? (
        <Alert>{error}</Alert>
      ) : facilities.length === 0 ? (
        <EmptyState title="Nothing here yet" text="There are no facilities in this category. Try another sport." />
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 lg:gap-6">
          {facilities.map((facility) => <FacilityCard key={facility.id} facility={facility} />)}
        </div>
      )}
    </div>
  );
}
