import ProjectPage from '../../../../features/projects/ProjectPage';

export const metadata = { title: 'Project · Scholarly' };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  return <ProjectPage id={(await params).id} />;
}
