import { PageHead } from '@/components/CharacterCard';
import LoadingView from '@/components/LoadingView';
import '../status.css';

export default function Loading() {
  return (
    <main className="view">
      <PageHead title="현황" />
      <LoadingView sum />
    </main>
  );
}
