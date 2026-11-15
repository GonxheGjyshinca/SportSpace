// Trainers page. API: GET /api/trainers
import { useEffect, useState } from 'react';
import { apiRequest } from '../api';
import { TrainerCard } from '../components/Cards';
import { Alert, EmptyState, Loading, PageHeader } from '../components/ui';

export default function TrainersPage() {
  const [trainers, setTrainers] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    apiRequest('/api/trainers')
      .then(setTrainers)
      .catch((problem) => setError(problem.message))
      .finally(() => setIsLoading(false));
  }, []);

  return (
    <div className="page">
      <PageHeader title="Trainers">Every session is one hour, one-to-one, and tailored to your level.</PageHeader>
      {isLoading ? (
        <Loading text="Loading trainers..." />
      ) : error ? (
        <Alert>{error}</Alert>
      ) : trainers.length === 0 ? (
        <EmptyState title="No trainers yet" text="Check back soon. New coaches are added by the SportSpace team." />
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 lg:gap-6">
          {trainers.map((trainer) => <TrainerCard key={trainer.id} trainer={trainer} />)}
        </div>
      )}
    </div>
  );
}
