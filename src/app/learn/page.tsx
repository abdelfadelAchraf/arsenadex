import { Workspace } from '@/components/workspace';

export default async function Learn({ searchParams }: { searchParams: Promise<{ demo?: string }> }) {
  const { demo } = await searchParams;
  return <Workspace initialDemo={demo === 'linear' || demo === 'graph' ? demo : null} />;
}
