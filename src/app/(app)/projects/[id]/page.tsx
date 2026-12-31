import ProjectPage from '../../../../features/projects/ProjectPage';

export const metadata = { title: 'Project', robots: { index: false, follow: false } }; // app screen: kept out of search results

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  return <ProjectPage id={(await params).id} />;
}
